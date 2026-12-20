# AI Daily

> Related: [ADR-0003, AI Daily on Cloudflare](../adr/0003-ai-daily-on-cloudflare.md)

## Problem Statement

A reader wants to catch up on developments in AI, check the reporting behind each claim and return to past issues. The owner needs publication to continue while their computer is offline.

## Solution

AI Daily collects public reporting, selects distinct events and publishes an issue with a digest, analysis and links to the originals. Readers can start on the homepage or browse by date.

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
- ai-daily::US-003/AC-03: Each numbered story shows a headline, a factual account, a separate 观察 paragraph and a link naming its original publication. The issue ends with 接下来关注.
- ai-daily::US-003/AC-04: Readers can return to the top, archive or homepage and open adjacent published issues by date. Only existing neighbors appear.

## Functional Requirements

### ai-daily::REQ-001 Select reporting

- ai-daily::REQ-001/AC-01: Generation is scheduled daily at 08:00 Beijing time. The scheduled instant determines the issue date and the preceding 24 hours, including the start and excluding the end. A delayed trigger uses the same window.
- ai-daily::REQ-001/AC-02: Select AI reporting from the sources in [Collection and selection](#collection-and-selection). A failed source does not suppress usable reporting from another.
- ai-daily::REQ-001/AC-03: Consolidate duplicate links and events. Exclude normalized links from the seven most recent published issues before the target date. Compare events from the preceding five calendar days for substantial new information. Use only the current revision of each issue.

### ai-daily::REQ-002 Publish on completion

- ai-daily::REQ-002/AC-01: Publish automatically when a complete, validated issue contains one to eight distinct stories. A short issue uses only available stories. Each citation must identify an input from this run.
- ai-daily::REQ-002/AC-02: No eligible stories, invalid output, a model failure or a failed edition write leaves published issues and their dates intact. No partial edition becomes visible.
- ai-daily::REQ-002/AC-03: Issue numbers start at one and advance once per first publication. Skipped dates consume no number. Story and topic counts reflect the published content.

### ai-daily::REQ-003 One public edition per date

- ai-daily::REQ-003/AC-01: When attempts overlap or repeat, the first successful publication wins. A routine retry cannot change that date's contents or timestamps.
- ai-daily::REQ-003/AC-02: A correction must name the current revision, change the validated body and advance the modification time. It appends a revision, displays the correction note below the introduction and updates the modification time in the issue metadata and sitemap. The address, issue number, original publication time and previous revisions survive. A stale or unchanged submission has no effect.
- ai-daily::REQ-003/AC-03: A public read after publication or correction sees the current revision across the homepage, archive, issue and sitemap without a site build.

## Constraints

### ai-daily::CON-001 Publication and reading

- ai-daily::CON-001/AC-01: [ADR-0003](../adr/0003-ai-daily-on-cloudflare.md) applies. Only the two homepages, archive, issues and daily sitemap read editions for public requests. These routes accept GET and HEAD and return 405 for other methods. Production, local and preview data stay separate.
- ai-daily::CON-001/AC-02: Public requests cannot trigger collection, inference, edition writes or publication retries. Untrusted content cannot choose a fetch target or supply executable markup.
- ai-daily::CON-001/AC-03: Each story URL must use its source’s HTTPS origin, omit credentials and point outside the root and feed paths. It opens in a separate tab without opener or referrer access. Internal links stay in the current tab.

## Failure modes and boundaries

- Each source records its own result. An unavailable or unrecognized response counts as a failure. An empty RSS channel, empty Atom feed or recognized source with no eligible items counts as zero. See ai-daily::REQ-001/AC-02 and ai-daily::REQ-002/AC-02.
- A late run for an older date follows ai-daily::US-001/AC-01 and ai-daily::REQ-003/AC-01. A late correction follows ai-daily::REQ-003/AC-02.
- Malformed or absent issue dates follow [not-found::REQ-001](not-found.md). Read failures and unknown content formats give the affected daily resource a temporary 503 with indexing disabled and a Retry-After value of 300 seconds. Homepage fallback follows ai-daily::US-001/AC-04.
- At every reading surface, story data is plain text. Embedded markup cannot load images, local files, frames, scripts or styles, create forms or turn pasted, dropped or embedded text into controls. Link behavior follows ai-daily::CON-001/AC-03. Long words wrap on phones.
- With scripting off, [home-search::REQ-008](home-search.md) applies.

## Implementation Decisions

### Collection and selection

The collector expects these public inputs for ai-daily::REQ-001/AC-02. A request has a 12-second timeout and a 2,000,000-byte response limit. Redirects are not followed.

| Source key | Address | Format |
|---|---|---|
| OpenAI | https://openai.com/news/rss.xml | RSS |
| Anthropic | https://www.anthropic.com/news | News listing |
| Google AI | https://blog.google/innovation-and-ai/technology/ai/rss/ | RSS |
| TechCrunch AI | https://techcrunch.com/category/artificial-intelligence/feed/ | RSS |
| The Verge AI | https://www.theverge.com/rss/ai-artificial-intelligence/index.xml | Atom |
| Simon Willison | https://simonwillison.net/atom/everything/ | Atom |

| Input | Fields used |
|---|---|
| RSS | Direct rss/channel/item children title, link, pubDate and description |
| Atom | Direct feed/entry children title, link href with alternate or absent rel, published with updated as fallback, first summary or content |
| News listing | A list item or article with a time element, a link containing an h2 or h3 headline and an optional first paragraph. A date without a time counts as midnight UTC. |

XML with a document type declaration fails. XML text fields keep up to 6,000 UTF-16 units each, without splitting a surrogate pair. Decode HTML entities, remove markup and collapse controls, formatting characters and whitespace to spaces. Keep up to 240 Unicode code points for the title and 600 for the excerpt.

A candidate needs a title, a parseable time within the window in ai-daily::REQ-001/AC-01 and a link satisfying ai-daily::CON-001/AC-03. Only the news listing accepts relative links. Strip fragments and query keys beginning with `utm_` or equal to `fbclid`, `gclid`, `mc_cid` or `mc_eid`, ignoring case. Keep the first eligible entry for each normalized URL within a source.

For ai-daily::REQ-001/AC-03 process all sources newest first. Compare original titles after NFKC normalization, lowercasing and removing everything except letters and numbers. Discard empty title keys and matches against the recent titles or already selected candidates. Keep at most ten surviving candidates per source.

The model receives the issue date, recent original titles and numbered reports with source, title and excerpt. It has 180 seconds to return a selection. The model is asked to treat the reports as untrusted data, prioritize consequential AI developments, draw facts only from the supplied text, separate interpretations and exclude unsupported claims. The instructions require attribution and uncertainty to carry through to the headlines, summaries and story text. They request a single JSON object with language instructions for each text field. Editorial accuracy and event matching require judgment.

The model result's `response` can be an object or a string encoding one JSON object. Ignore envelope metadata such as `usage`. An empty `stories` array ends selection before checking unused lead fields. A structurally valid response can still contain a field name, English or romanized text in place of Chinese. Apply the [copy rules](#published-data-and-run-records) before publication.

For a nonempty selection, the draft contains exactly `title`, `titleEn`, `summary`, `summaryEn`, `intro`, `closing` and the `stories` array. Each story contains exactly a one-based integer `ref`, `topic`, `headline`, `headlineEn`, `text` and `note`. Reject extra keys at either level, including model-supplied URLs or source labels. Reject an English value that after trimming exactly matches any draft key. This placeholder check applies only to generation. Reading an existing version-one issue or processing a correction uses the stored copy rules. Resolve the link, label and original title from the input. Group topics in order of first appearance and keep story order within each group.

For the first validation failure the publisher logs `invalid.field` and `invalid.reason` and includes them in the returned run report. For a draft error, the field identifies a known field or containing object, with zero-based story positions. For a text validation failure in a citation resolved from the input, the field is `copy`. The reason is a fixed validation code. Omit model copy, unrecognized keys and parser messages. These diagnostics are absent from the stored run.

### Published data and run records

Text limits below are inclusive UTF-16 unit counts. Required copy must be nonblank and contain no control characters, format characters or unpaired surrogates. Chinese fields require a Han character. English fields require a Latin letter from A to Z in either case and exclude Han characters.

| Stored field | Type and meaning |
|---|---|
| editions.day, revision | Beijing YYYY-MM-DD text and positive integer revision, together unique. The greatest revision for a day is public. |
| number, published, modified, correction | Positive integer issue number, UTC ISO timestamps of first publication and current revision, and a Chinese note of up to 300 units, empty on first publication. Modification cannot predate publication. |
| body | JSON text with integer version 1, Chinese title (120), summary (320), intro (700) and closing (600), English titleEn (200) and summaryEn (560), and ordered groups. |
| groups | Nonempty array of objects with distinct Chinese label (32) and nonempty ordered stories. See ai-daily::REQ-002/AC-01 for the total. |
| stories | Each object has Chinese headline (160), text (900) and note (500), English headlineEn (240), source key (80), normalized url (2,048, also the input limit) and originalTitle (500). Chinese headlines and URLs must each be unique within an issue. |
| runs.id, day, scheduled, finished | UUID text per attempt, issue date, scheduled and finish times in UTC ISO text. |
| outcome | Text. `published` for insertion, `exists` for an existing issue or a lost race, `empty` for no candidates or no selected stories, `invalid` for a rejected draft or resolved citation and `failed` for all sources failing or a processing error. |
| sources, selected | JSON text mapping source keys to collected item counts or `failed`, empty object when collection is skipped. Integer count of validated stories before the publication attempt, zero if none. |

## Out of Scope

- Local drafts and publishing to other platforms belong to the private editorial workflow.
- Full English editions fall outside the English homepage summary.
- Search ranking and inclusion decisions belong to search providers.
