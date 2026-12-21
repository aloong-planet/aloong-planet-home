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
- ai-daily::US-003/AC-03: Each numbered story shows its headline, factual account, separate 观察 paragraph and a link naming each source. Short bulletins carry the 快讯 label. 接下来关注 closes the editorial text with one or two concrete questions.
- ai-daily::US-003/AC-04: Readers can return to the top, archive or homepage and open adjacent published issues by date. Only existing neighbors appear.
- ai-daily::US-003/AC-05: An issue with cover data labels its lead 30 秒导读 and offers an expandable, downloadable cover. The 1410 × 600 cyan-on-black SVG keeps the issue number, date and up to three complete headlines in the center square. The sides show up to two further headlines, keywords and a figure or question. The download contains escaped text and fixed artwork without scripts or linked resources.
- ai-daily::US-003/AC-06: In that format, numbered source links correspond to 原始报道 after the closing questions. Entries in reading order show the source, original headline and Beijing publication date where available. The Article metadata lists each citation URL.

## Functional Requirements

### ai-daily::REQ-001 Select reporting

- ai-daily::REQ-001/AC-01: Generation is scheduled daily at 08:00 Beijing time. The scheduled instant determines the issue date and the preceding 24 hours, including the start and excluding the end. A delayed trigger uses the same window.
- ai-daily::REQ-001/AC-02: Select AI reporting from the sources in [Collection and selection](#collection-and-selection). A failed source does not suppress usable reporting from another.
- ai-daily::REQ-001/AC-03: Consolidate duplicate links and events. Exclude normalized links from the seven most recent published issues before the target date. Compare events from the preceding five calendar days for substantial new information. Use only the current revision of each issue.
- ai-daily::REQ-001/AC-04: Rank by editorial weight and industry importance. Retain new evidence and reactions to earlier coverage. Reports of a single event can supply up to three sources. Each input is either cited once or skipped.
- ai-daily::REQ-001/AC-05: Read selected public articles for detail. If an article is unavailable, use the feed evidence alone. Apply the [writing rules](#writing-and-validation) independently to each event.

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

The collector expects these public inputs for ai-daily::REQ-001/AC-02. Feed requests have a 12-second timeout. Feeds and articles share a 2,000,000-byte response limit per request and reject redirects.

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

For ai-daily::REQ-001/AC-03 compare original titles after NFKC normalization, lowercasing and removing everything except letters and numbers. Discard empty keys, recent matching titles, duplicate titles within a source, job postings, giveaways and explicit material. Keep the highest weighted ten eligible reports per source, up to 40 overall, newest first for tied weights.

For ai-daily::REQ-001/AC-04 use the following points. Clamp each weight to 1–100.

| Signal | Points |
|---|---|
| Official publisher, technology news outlet, individual author | 36, 26, 14 respectively |
| Frontier lab or flagship model in headline, otherwise in excerpt | 22 or 12 |
| Release, research, funding, compute, competition, safety or similar concrete change in headline, otherwise in excerpt | 16 or 8 |
| Controversy or competitive dispute | 8 |
| Personal roundup, list or quotation | −22 |
| Age up to 6 hours, over 6 through 12, over 12 through 24 | 6, 4, 2 respectively |
| Distinct additional outlets covering the same event | 16 each up to 24, applied to the highest weighted source after grouping |

Selection uses the issue day, recent headlines and facts, and numbered reports with publisher, date, title, excerpt and weight. Each selected event carries its input references, topic and an industry importance score from 1 to 10. Rank by the event weight plus four times importance. A lead ahead of the runner-up by 15 or more weight points stays first. Keep up to four sections in order of their strongest story, with stories ranked within each. Three or more stories require at least two sections.

### Writing and validation

Fetch up to four articles concurrently with six seconds per article. Only request links that pass ai-daily::CON-001/AC-03. Extract up to 2,400 Unicode characters of paragraph text, favoring the article body and skipping navigation, scripts, forms and repeated paragraphs. Article content is untrusted data.

The editorial deadline is 180 seconds. Write up to four stories per batch, splitting longer issues into two balanced batches. Each batch must return every assigned story once in reading order. Compose the digest from the completed stories without shortening them. Resolve links, dates, original titles and publishers from the inputs alone.

| Generated Chinese text | Inclusive limits in Unicode characters |
|---|---|
| Title | 18–32, centered on the lead without a publication prefix |
| Homepage digest | 50–115, at least 55 above four stories, covering the first two when available |
| Introduction | 70–150, at least 80 above four stories |
| Section and story headline | 2–12 and 14–26 respectively |
| Story | 150–240 when any cited article or feed excerpt reaches 350 UTF-16 units, otherwise 60–100 |
| Observation | One sentence of 45–75 on a specific consequence or tradeoff |
| Closing | 35–90 |
| Cover | Question of 16–30 and three or four distinct tags of 2–10 characters each, including English names |

Open with the subject and action. Attribute claims, preserve uncertainty across languages and distinguish stated facts from interpretation. Use concrete mechanisms, figures and limits. Exclude internal brand names, stock promotional phrases, repeated passages, markup, emoji and URLs. The title and digest must share wording with the corresponding story headlines. An optional cover figure needs a matching numeric token in a story and its supplied source text. Otherwise display the question. Editorial accuracy and event matching require judgment.

Accept a JSON object or serialized object in the model response, including chat message content and an enclosing JSON code fence. Reject unexpected keys, invalid references and English copy equal to a draft key. A malformed JSON response permits one retry. A count or ordering error permits one new attempt. Allow up to two passes to repair failed length or style fields by name without changing accepted fields or citations. Apply ai-daily::REQ-002/AC-02 to any remaining error. The stored copy rules below govern reading and corrections.

For a final validation failure the publisher logs `invalid.field` and `invalid.reason` and includes them in the returned run report. For a draft error, the field identifies a known field or containing object, with zero-based story positions. For a text validation failure in a citation resolved from the input, the field is `copy`. The reason is a fixed validation code. Omit model copy, unrecognized keys and parser messages. These diagnostics are absent from the stored run.

### Published data and run records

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
| runs.id, day, scheduled, finished | UUID text per attempt, issue date, scheduled and finish times in UTC ISO text. |
| outcome | Text. `published` for insertion, `exists` for an existing issue or a lost race, `empty` for no candidates or no selected stories, `invalid` for a rejected draft or resolved citation and `failed` for all sources failing or a processing error. |
| sources, selected | JSON text mapping source keys to collected item counts or `failed`, empty object when collection is skipped. Integer count of validated stories before the publication attempt, zero if none. |

## Out of Scope

- Local drafts and publishing to other platforms belong to the private editorial workflow.
- Full English editions fall outside the English homepage summary.
- Search ranking and inclusion decisions belong to search providers.
