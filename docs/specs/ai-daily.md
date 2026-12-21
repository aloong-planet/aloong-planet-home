# AI Daily

> Related: [ADR-0003, AI Daily on Cloudflare](../adr/0003-ai-daily-on-cloudflare.md)

## Problem Statement

A reader wants to catch up on developments in AI, check the reporting behind each claim and return to past issues. The owner decides when to generate and needs readers to see the latest accepted version even while the workstation is offline.

## Solution

AI Daily publishes completed issues from Nebula with a digest, analysis and links to the original reporting. Readers can start on the homepage or browse by date.

## User Stories

### ai-daily::US-001 Scan the latest issue

As a visitor I can judge whether to read the latest issue from the homepage.

- ai-daily::US-001/AC-01: The AI 日报 / AI Daily section links to the archive and features the greatest published issue date with its number, date, story count, headline, summary and link to the full issue. No page displays the publication schedule.
- ai-daily::US-001/AC-02: The English homepage gives the headline, summary and additional headlines in English. “All issues in Chinese” and “Read in Chinese” identify the destinations.
- ai-daily::US-001/AC-03: Up to two more headlines in reading order show their story numbers and sources and link to those stories. They sit to the right of the lead above 700px and below it otherwise. No empty secondary column or heading appears.
- ai-daily::US-001/AC-04: Without a readable issue the homepage keeps the archive link and the other sections. It supplies no substitute news.

### ai-daily::US-002 Browse by date

As a reader I can find an earlier issue without searching the Blog.

- ai-daily::US-002/AC-01: The archive groups issues newest first by year and month with a count for each month, a small orbital illustration at the top and a latest label on the first issue only.
- ai-daily::US-002/AC-02: Each compact row opens the issue and shows its day, weekday, headline, summary, up to two additional headlines, number and story count. Above 700px the secondary headlines include source labels. The footer links home and discloses AI compilation from public reporting.
- ai-daily::US-002/AC-03: Before the first issue, the archive shows an empty state with a link home and is excluded from indexing.

### ai-daily::US-003 Check the evidence

As a reader I can follow a story from the digest to its source.

- ai-daily::US-003/AC-01: The issue opens with a link to the archive, issue number, date, headline, introduction, story count and the disclosure “AI 根据公开报道整理”.
- ai-daily::US-003/AC-02: The topic directory lists nonempty groups with counts and links that clear the fixed header. With scripting it marks the current group on scroll. When several topics share the final scroll position, a visible fragment target identifies the selected group. Above 1060px it stays beside the text. Otherwise it follows the introduction in two columns.
- ai-daily::US-003/AC-03: Each numbered story shows its headline, factual account, separate 观察 paragraph and a link naming each source. Short bulletins carry the 快讯 label. 接下来关注 closes the editorial text with one or two concrete questions.
- ai-daily::US-003/AC-04: Readers can return to the top, archive or homepage and open adjacent published issues by date. Only existing neighbors appear.
- ai-daily::US-003/AC-05: An issue with cover data labels its lead 30 秒导读 and offers an expandable, downloadable cover. The 1410 × 600 cyan-on-black SVG keeps the issue number, date and up to three complete headlines in the center square. The sides show up to two further headlines, keywords and a figure or question. The download contains escaped text and fixed artwork without scripts or linked resources.
- ai-daily::US-003/AC-06: In that format, numbered source links correspond to 原始报道 after the closing questions. Entries in reading order show the source, original headline and Beijing publication date where available. The Article metadata lists each citation URL.

## Functional Requirements

### ai-daily::REQ-002 Publish on completion

- ai-daily::REQ-002/AC-01: Publish automatically when a complete, validated issue contains one to eight distinct stories. A short issue uses only available stories. Citations identify the public reporting supplied with the story.
- ai-daily::REQ-002/AC-02: Missing or rejected input or a failed edition write leaves published issues and their dates intact. No partial edition becomes visible.
- ai-daily::REQ-002/AC-03: Issue numbers start at one and advance once per first publication. Skipped dates consume no number. Story and topic counts reflect the published content.

### ai-daily::REQ-003 One public edition per date

- ai-daily::REQ-003/AC-01: Replaying an accepted delivery or submitting identical content with a larger sequence leaves the public revision and timestamps unchanged. The latter advances the accepted sequence.
- ai-daily::REQ-003/AC-02: A correction must name the current revision, change the validated body and advance the modification time. It appends a revision, displays the correction note below the introduction and updates the modification time in the issue metadata and sitemap. The address, issue number, original publication time and previous revisions survive. A stale or unchanged submission has no effect.
- ai-daily::REQ-003/AC-03: A public read after publication or correction sees the current revision across the homepage, archive, issue and sitemap without a site build.
- ai-daily::REQ-003/AC-04: A higher sequence with changed content appends one new revision for the same Beijing date. Keep the original publication time, issue number and address, advance the modification time and clear the current correction note. This also applies to an existing issue receiving its first delivery.
- ai-daily::REQ-003/AC-05: Reject a lower sequence or equal sequence with different content. Concurrent deliveries leave the highest accepted sequence in force.

### ai-daily::REQ-004 Receive a completed issue

- ai-daily::REQ-004/AC-01: Only an authenticated request meeting the [delivery contract](#delivery-contract) may publish through the site. Reject unknown fields at every level.
- ai-daily::REQ-004/AC-02: Respond with the stored identity and revision only after the edition and its delivery record commit together.
- ai-daily::REQ-004/AC-03: Website builds and releases neither run nor install a news generator, model binding or schedule.

## Constraints

### ai-daily::CON-001 Publication and reading

- ai-daily::CON-001/AC-01: [ADR-0003](../adr/0003-ai-daily-on-cloudflare.md) applies. Only the two homepages, archive, issues and daily sitemap read editions for public requests. These routes accept GET and HEAD and return 405 for other methods. Production, local and preview data stay separate.
- ai-daily::CON-001/AC-02: Reader requests cannot trigger collection, inference, edition writes or publication retries. Untrusted content cannot choose a fetch target or supply executable markup.
- ai-daily::CON-001/AC-03: Each story URL must meet the [citation rules](#citation-rules). It opens in a separate tab without opener or referrer access. Internal links stay in the current tab.

## Failure modes and boundaries

- A delayed push for an earlier day follows ai-daily::US-001/AC-01 and ai-daily::REQ-003. A lost response can be retried under ai-daily::REQ-003/AC-01. A correction is a separate operation under ai-daily::REQ-003/AC-02.
- Malformed or absent issue dates follow [not-found::REQ-001](not-found.md). Read failures and unknown content formats give the affected daily resource a temporary 503 with indexing disabled and a Retry-After value of 300 seconds. Homepage fallback follows ai-daily::US-001/AC-04.
- At every reading surface, story data is plain text. Embedded markup cannot load images, local files, frames, scripts or styles, create forms or turn pasted, dropped or embedded text into controls. Link behavior follows ai-daily::CON-001/AC-03. Long words wrap on phones.
- With scripting off, [home-search::REQ-008](home-search.md) applies.

## Implementation Decisions

### Delivery contract

POST to `https://aloongplanet.com/api/ai-daily/publish` with no query. The body is uncompressed UTF-8 JSON, up to 98,304 bytes inclusive, with Content-Type `application/json`. Sign the four parts below in order, separated by one LF, without an added trailing newline.

1. `POST`
2. `/api/ai-daily/publish`
3. The `x-sent-at` header, 13 decimal digits of Unix time in milliseconds within 300,000 ms of receipt in either direction.
4. The exact request body bytes.

The `x-signature` header is the lowercase hex HMAC-SHA256. Use the UTF-8 text of `AI_DAILY_PUSH_KEY`, 64 lowercase hexadecimal characters, as the key.

| JSON field | Required value |
|---|---|
| day | An editions.day value no later than the current Beijing date |
| seq | Positive safe integer up to 9007199254740991. Compare per day. An absent delivery record starts at zero. |
| body | Decoded edition body in [published data](#published-data). Supply trimmed text, no HTML tags or English placeholders named titleEn, summaryEn or headlineEn. |

Success returns JSON with status, day, seq, number, revision, published, modified and path (`/ai-daily/` followed by day). First publication returns 201 with `published`. For ai-daily::REQ-003/AC-04 return 200 with `updated`. For ai-daily::REQ-003/AC-01 return 200 with `duplicate` for a replay or `unchanged` for a larger sequence.

Return 404 for a different origin, a query or missing configuration, 405 for other methods, 415 for unsupported encoding or media type, 401 for bad authentication or time, 413 for an absent or oversized body, 422 for invalid data, 409 for ai-daily::REQ-003/AC-05 and 503 for storage failure. Responses are noncacheable and carry a noindex directive.

### Citation rules

Use canonical HTTPS URLs with a non-root path, no credentials, nonstandard port, fragment or tracking parameters (utm_ prefix, fbclid, gclid, mc_cid, mc_eid). Incoming query keys must exclude token, secret, signature, password and API key names, and the keys key and auth, ignoring case.

These labels bind to the exact origins below and exclude the listed feed or index path.

| Source key | Address | Format |
|---|---|---|
| OpenAI | https://openai.com/news/rss.xml | RSS |
| Anthropic | https://www.anthropic.com/news | News listing |
| Google AI | https://blog.google/innovation-and-ai/technology/ai/rss/ | RSS |
| TechCrunch AI | https://techcrunch.com/category/artificial-intelligence/feed/ | RSS |
| The Verge AI | https://www.theverge.com/rss/ai-artificial-intelligence/index.xml | Atom |
| Simon Willison | https://simonwillison.net/atom/everything/ | Atom |

X AI identifies a numeric status link on x.com or twitter.com, optionally with www. Other labels must be the exact public DNS hostname with an alphabetic suffix. IP addresses, local and reserved names are ineligible. The receiver never fetches a citation.

### Published data

Text limits below are inclusive UTF-16 unit counts. Required copy must be nonblank and contain no control characters, format characters or unpaired surrogates. Chinese fields require a Han character. English fields require a Latin letter from A to Z in either case and exclude Han characters.

| Stored field | Type and meaning |
|---|---|
| editions.day, revision | Beijing YYYY-MM-DD text and positive integer revision, together unique. The greatest revision for a day is public. |
| number, published, modified, correction | Positive integer issue number, UTC ISO timestamps of first publication and current revision, and a Chinese note of up to 300 units, empty on first publication. Modification cannot predate publication. |
| body | JSON text with integer version 1, Chinese title (120), summary (320), intro (700) and closing (600), English titleEn (200) and summaryEn (560), and ordered groups. |
| groups | Nonempty array of objects with distinct Chinese label (32) and nonempty ordered stories. See ai-daily::REQ-002/AC-01 for the total. |
| stories | Each object has Chinese headline (160), text (900) and note (500), English headlineEn (240), source key (80), normalized url (2,048, also the input limit) and originalTitle (500). Chinese headlines and URLs must each be unique within an issue. |
| Optional story fields | published is a UTC ISO timestamp. also is an array of up to two further source, url, originalTitle and published records using the same citation limits. brief is a boolean. Missing fields imply no source date, additional citations or bulletin marker respectively. |
| Optional body.cover | Chinese question (30), topics array of three or four strings (10 each), and nullable stat with a value (8) and Chinese label (24). Absence keeps the plain issue presentation. |
| daily_deliveries.day, sequence, digest | One row per delivered date, containing the highest accepted sequence and lowercase SHA-256 hex of the normalized body JSON in storage order. |
| runs | Historical generation records retain text fields id, day, scheduled, finished, outcome and sources, and integer selected. Reading and publishing ignore these records. |

## Out of Scope

- Local drafts and publishing to other platforms belong to the private editorial workflow.
- Full English editions fall outside the English homepage summary.
- Search ranking and inclusion decisions belong to search providers.
