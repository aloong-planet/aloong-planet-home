# AI Daily operations

[Release procedure](deployment.md) · [Reader and publication requirements](../specs/ai-daily.md) · [Architecture](../adr/0003-ai-daily-on-cloudflare.md) · [Validation postmortem](ai-daily-validation.md)

## Prepare the site

1. Match the account in `apps/home/deployment.config.json` and reuse the dedicated D1 database `aloong-planet-ai-daily`. Keep production bindings out of local and preview deployments. Never initialize or clear the visitor database to test the news feed.
2. In the production Pages project `aloong-planet-home`, set the encrypted secret `AI_DAILY_PUSH_KEY` to the same randomly generated 64 lowercase hexadecimal characters held by the local sender. Use the production environment only. Do not expose it to the browser, command arguments, logs or the repository. The signing key is separate from the Cloudflare deployment token.
3. Follow [deployment](deployment.md). The release resolves the D1 ID by name into `apps/home/.wrangler/daily-release/wrangler.jsonc` and applies additive migrations before the Pages upload. Migration 0002 adds only the delivery cursor. No old issue needs a cursor to remain visible.
4. Verify the old standalone publisher has no Cron Triggers. A Pages upload cannot disable a previously installed schedule. Retire the old script separately when authorized. Keep the **D1 database of the same name**. Do not rerun a historical release that installs the schedule. The current release does not deploy any news Worker or require Workers AI or Worker edit permissions.
5. Before enabling the sender, check the deployed production URL below with GET. Expect 405 and an Allow header naming POST. A JSON 404 with error `disabled` means the key, binding or target URL needs attention. This checks configuration only. A push needs a matching signature.

## Verify locally

Run `pnpm check` in `apps/home/` and `pnpm --filter @aloong-planet/site-check run test` at the repository root. The tests use a disposable key and database to exercise the [delivery contract](../specs/ai-daily.md#delivery-contract), populated pages and sitemap. For a separate local preview, apply `pnpm db:local` and use the existing dev server. The publish route intentionally declines localhost and preview hostnames.

## Check a publication

A completed local issue goes to `https://aloongplanet.com/api/ai-daily/publish`. The receipt identifies the public date, number, revision and path. Run this read-only query in the **AI Daily** D1 console to compare the latest deliveries with published content.

```sql
SELECT e.day, e.number, e.revision, e.published, e.modified, d.sequence
FROM current_editions e LEFT JOIN daily_deliveries d USING(day)
ORDER BY e.day DESC LIMIT 10;
```

- Check `/`, `/en/`, `/ai-daily`, the receipt path and `/sitemap-ai-daily.xml`. Compare the English digest, Chinese issue and source links. A backdated delivery does not replace a newer homepage date.
- A lost receipt can be retried with the same body and sequence and a fresh signature. For 401 check the key and clocks. For 409 compare the sender's sequence with D1 before generating again. Do not reset the cursor or clone the sender database into a second active workstation.
- For 413 or 422 check payload size, translations, unique links and public fields against the contract. Keep raw drafts and excerpts private. For 503 check the binding and migrations. The website never asks a model to repair copy.
- If the homepage loses its latest issue and the archive returns 503, inspect stored format and D1 availability. A missing issue returns 404. An empty healthy archive returns 200 with indexing disabled.

## Correct an issue

Retrieve `day`, `revision` and `body` from `current_editions` for the affected date. In a private file outside the repository save a JSON object with `day`, `expected` (the integer revision), `reason` (a public Chinese correction note) and `body` (the complete corrected JSON object, decoded from the stored text). Preserve the version and check every source and both languages.

From `apps/home/` generate the statement offline with `pnpm --silent run daily:correction /path/to/fix.json`. This prints one SQL statement with quoted text. Review the input, date and expected revision before applying that statement in the authenticated AI Daily D1 console. A successful insertion returns one row with the date, next revision and modification time. Zero rows means nothing changed. Re-read the current record before retrying. Check the updated homepage, archive, issue, note and sitemap. Earlier revisions remain available in `editions`.

A later changed delivery for this date supersedes the corrected version. Coordinate the local source with any manual correction. Replaying the last accepted sequence does not undo the correction.

## Pause or recover

Disable the sender before rotating the secret. Removing the production secret and activating that change disables the write endpoint while reading remains available. Inspect pending local work before re-enabling it. Use a Pages rollback for a rendering regression. Recover content with an appended correction, preserving all revisions, delivery cursors and both databases.
