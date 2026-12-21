# AI Daily operations

[Release procedure](deployment.md) · [Reader and publication requirements](../specs/ai-daily.md) · [Architecture](../adr/0003-ai-daily-on-cloudflare.md) · [Validation postmortem](ai-daily-validation.md)

## Prepare the first release

1. Check the Cloudflare account against `apps/home/deployment.config.json`. Confirm that the existing Worker named `aloong-planet-ai-daily` is this publisher. The [scoped deployment policy](deployment.md#github-automation) targets an existing Worker. Initial creation of a missing Worker falls outside this release procedure. Confirm the account can run the selected Workers AI model and the scheduled handler within the approved budget. The publisher uses `@cf/deepseek-ai/deepseek-v4.1-flash-1214`. Check CPU and inference consumption on the first run. Do not enable paid services as part of a routine deployment.
2. Provision a dedicated D1 database named `aloong-planet-ai-daily` in that account once. An authorized operator can use `pnpm --filter @aloong-planet/home exec wrangler d1 create aloong-planet-ai-daily` from the repository root. Keep the committed configuration unchanged. Reuse the same database on subsequent releases. Never use the visitor database for editions.
3. Verify that the deployment identity can list Pages projects and D1 databases, apply migrations, upload Pages and deploy Worker scripts, schedules and the Workers AI binding. Keep the token in the deployment environment or its GitHub Actions secret. The Pages/D1-only login is insufficient for a publisher release.
4. Follow [deployment](deployment.md). The release resolves the D1 ID by name and fails before migrations if it cannot identify one separate database. Generated files live under `apps/home/.wrangler/daily-release/`. The committed local ID is a placeholder. Neither preview deployments nor local tests should have production bindings.

## Verify locally

From `apps/home/`, run `pnpm db:local`, `pnpm build` and `pnpm dev` if a preview is not already running. An empty archive is expected on a new database. `pnpm test` exercises the scheduled entry, persistence and reading with local data and controlled model responses. `pnpm daily:check` bundles the scheduled Worker without deploying or running inference. From the repository root, `pnpm --filter @aloong-planet/site-check run test` includes the populated browser cases. Never invoke a real AI binding as a disposable fixture.

## Check a publication

The Worker has no public route. Its trigger `0 0 * * *` starts collection at 00:00 UTC (08:00 Beijing). Completion time varies. The two homepages and the Chinese archive, issue and sitemap read the current editions directly. Publication does not require a rebuild.

Inspect the Worker's invocation logs and run this query in the **AI Daily** D1 console.

```sql
SELECT day, scheduled, finished, outcome, sources, selected
FROM runs ORDER BY finished DESC LIMIT 10;
```

- `published` records the first successful release. Inspect `/`, `/en/`, `/ai-daily`, `/ai-daily/YYYY-MM-DD` and `/sitemap-ai-daily.xml`. Check the citations and compare the English digest with the Chinese issue.
- `exists` leaves that day's publication unchanged. `empty` means there was no eligible selection. Neither consumes a new number.
- For `invalid`, match the date to the Worker log. The publisher returns and logs `invalid.field` and `invalid.reason` when validation still fails after any permitted retries. These diagnostics stay out of the D1 `runs` table. The log omits the model text, unknown keys and parser messages. A path such as `stories[0].note` uses a zero-based position within the draft. It differs from a one-based report reference.
- `zh` and `en` identify a language mismatch. `placeholder` identifies a field name in English copy. `copy` covers missing, blank, oversized or otherwise invalid text. `extra` identifies the object with unexpected keys. `reference`, `count` and `duplicate` concern the selection. Check the JSON syntax for `json` and the object shape for `record`. For `format`, check the response and the resolved source data. When both the field and reason are `copy`, check the resolved citation, including the length of the URL after normalization. See the [draft contract](../specs/ai-daily.md#collection-and-selection).
- `style` flags prohibited or repetitive copy. `length` identifies a field outside its editorial range. `order` indicates a headline or digest that lacks the expected overlap with the selected story. Check the [writing rules](../specs/ai-daily.md#writing-and-validation) and compare the text with the original sources before issuing a correction. A selected feed count does not guarantee that the full article was accessible.
- For `failed` inspect source availability, runtime limits, inference and D1. A failed read or write of the run log itself may leave only Worker logs. Verify `current_editions` before acting. An individual source marked `failed` may coexist with a valid issue from other sources.
- If the homepage loses its latest issue and the archive returns 503, inspect D1 bindings, migrations and stored format. A missing issue returns 404. An empty healthy archive returns 200 with indexing disabled.

## Correct an issue

Retrieve `day`, `revision` and `body` from `current_editions` for the affected date. In a private file outside the repository save a JSON object with `day`, `expected` (the integer revision), `reason` (a public Chinese correction note) and `body` (the complete corrected JSON object, decoded from the stored text). Preserve the version and check every source and both languages.

From `apps/home/` generate the statement offline with `pnpm --silent run daily:correction /path/to/fix.json`. This prints one SQL statement with quoted text. Review the input, date and expected revision before applying that statement in the authenticated AI Daily D1 console. A successful insertion returns one row with the date, next revision and modification time. Zero rows means nothing changed. Re-read the current record before retrying. Check the updated homepage, archive, issue, note and sitemap. Earlier revisions remain available in `editions`.

## Pause or recover

Disable the scheduled trigger to pause new publications. A later publisher deployment reinstates the configured schedule. Restore a known-good Worker version for generation failures. For a page regression use the Pages rollback procedure separately. If Pages verification fails, the release stops before the Worker deployment. If the Worker upload fails, the verified pages can still display stored issues. Correct an erroneous issue with a new revision, including when restoring content from an older revision. Preserve both databases throughout recovery.
