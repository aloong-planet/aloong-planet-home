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

- ai-daily::REQ-001/AC-01: Generation starts daily at 08:00 Beijing time. The scheduled instant determines the issue date and the preceding 24 hours, including the start and excluding the end. A delayed trigger uses the same window.
- ai-daily::REQ-001/AC-02: Select AI reporting from OpenAI News, Anthropic News, Google AI, TechCrunch AI, The Verge AI and Simon Willison. A failed source does not suppress usable reporting from another.
- ai-daily::REQ-001/AC-03: Consolidate duplicate links and events. Exclude normalized links used in the preceding seven issue dates and compare events from the preceding five calendar days for substantial new information.

### ai-daily::REQ-002 Publish on completion

- ai-daily::REQ-002/AC-01: Publish automatically when a complete, validated issue contains one to eight distinct stories. A short issue uses only available stories. Each citation must identify an input from this run.
- ai-daily::REQ-002/AC-02: No eligible stories, invalid output, a model failure or a failed write leaves published issues and their dates intact. No partial edition becomes visible.
- ai-daily::REQ-002/AC-03: Issue numbers start at one and advance once per first publication. Skipped dates consume no number. Story and topic counts reflect the published content.

### ai-daily::REQ-003 One public edition per date

- ai-daily::REQ-003/AC-01: When attempts overlap or repeat, the first successful publication wins. A routine retry cannot change that date's contents or timestamps.
- ai-daily::REQ-003/AC-02: An explicit correction naming the current revision appends a validated revision with a public correction note and modification time. The address, issue number, original publication time and previous revisions survive. A stale correction has no effect.
- ai-daily::REQ-003/AC-03: A public read after publication or correction sees the current revision across the homepage, archive, issue and sitemap without a site build.

## Constraints

### ai-daily::CON-001 Publication and reading

- ai-daily::CON-001/AC-01: [ADR-0003](../adr/0003-ai-daily-on-cloudflare.md) applies. Only the two homepages, archive, issues and daily sitemap use the edition store. Production, local and preview data stay separate.
- ai-daily::CON-001/AC-02: Public requests cannot trigger collection, inference, writes or retries. Untrusted content cannot choose a fetch target or supply executable markup.
- ai-daily::CON-001/AC-03: Every external story link is a verified HTTPS URL on its source's host. It opens in a separate tab without opener or referrer access. Internal links stay in the current tab.

## Failure modes and boundaries

- An unavailable or malformed feed and one without current items have distinct run outcomes. See ai-daily::REQ-001/AC-02 and ai-daily::REQ-002/AC-02.
- A late run for an older date follows ai-daily::US-001/AC-01 and ai-daily::REQ-003/AC-01. A late correction follows ai-daily::REQ-003/AC-02.
- Malformed or absent issue dates follow [not-found::REQ-001](not-found.md). Read failures and unknown content formats give the affected daily resource a temporary 503 with indexing disabled. Homepage fallback follows ai-daily::US-001/AC-04.
- At every reading surface, story data is plain text. Markup cannot load images, local files, frames, scripts or styles, create forms or turn pasted, dropped or embedded text into controls. Link behavior follows ai-daily::CON-001/AC-03. Overlong input is bounded before generation and long words wrap on phones.
- With scripting off, [home-search::REQ-008](home-search.md) applies.

## Implementation Decisions

| Input | Fields used |
|---|---|
| RSS | item title, link, pubDate and description |
| Atom | entry title, alternate link href, published or updated, summary or content |
| Anthropic news listing | News article link, headline and date. A date without a time is eligible on the preceding UTC calendar day. |

The publisher removes fragments and tracking parameters before link comparison. It selects events with the model using titles and text excerpts, with the newest items first within each source. References resolve by input number. Source labels and URLs come from the collector. The publisher asks for facts supported by the cited report, separates interpretation and excludes unsupported allegations.

| Stored field | Type and meaning |
|---|---|
| editions.day, revision | Beijing YYYY-MM-DD text and positive integer revision, together unique. The greatest revision for a day is public. |
| number, published, modified, correction | Positive integer issue number, UTC ISO timestamps of first publication and current revision, and a text note empty on first publication. |
| body | JSON text. Version 1 has integer version, Chinese title, summary, intro and closing, English titleEn and summaryEn, and ordered groups. |
| groups | Array of objects with label and ordered stories. Story strings are headline, headlineEn, text, note, source, url and originalTitle. |
| runs | Per-attempt id, day, scheduled and finished UTC times, outcome, source results and selected count. |

Unsupported versions fail closed. Source history uses current editions only.

## Out of Scope

- Local drafts and publishing to other platforms belong to the private editorial workflow.
- Full English editions fall outside the English homepage summary.
- Search ranking and inclusion decisions belong to search providers.
