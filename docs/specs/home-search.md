# Search discovery on the personal site

## Problem Statement

Search engines need the public addresses of Aloong’s work and writing, including posts that have left the homepage. A reader looking at a search result, a browser tab or a phone’s home screen needs the site’s icon, and one looking at a search result needs the site’s name and a title that says what the homepage is. Readers searching in Chinese or English need a description of the Blog in their language.

## Solution

The site publishes sitemaps, names itself and describes each post in structured data, titles each homepage with what the site holds and each Blog page in its own language, gives every page the site’s icon, and describes the Blog in each language’s page metadata.

## Functional Requirements

### home-search::REQ-001 Discover the site's pages

- home-search::REQ-001/AC-01: `/sitemap.xml` is an XML sitemap containing exactly one absolute `https://aloongplanet.com` URL for each Chinese and English homepage and Blog page and each published post. Each entry contains only its canonical location. Publishing or removing a post updates this inventory with the site.
- home-search::REQ-001/AC-02: The site's `/robots.txt` lists `Sitemap: https://aloongplanet.com/sitemap.xml` and `Sitemap: https://aloongplanet.com/sitemap-ai-daily.xml` with no other directives.

### home-search::REQ-002 Identify the Blog in search

- home-search::REQ-002/AC-01: Each Blog page declares its own absolute canonical address in its HTML head.
- home-search::REQ-002/AC-02: Each Blog page supplies its introduction in the page's language as its HTML meta description.

### home-search::REQ-003 Name the site in search (direct acceptance)

The homepage at the root of the domain declares, as JSON-LD in its HTML head, a schema.org `WebSite` whose `name` is `Aloong Planet` and whose `url` is `https://aloongplanet.com/`. No other page declares a `WebSite`.

### home-search::REQ-004 Describe each post to search (direct acceptance)

Each post declares, as JSON-LD in its HTML head, a schema.org `BlogPosting`. Its `headline` is the post's title, its `image` the absolute URL of the post's cover, its `datePublished` the post's date, and its `author` a `Person` named `Aloong` whose `url` is `https://aloongplanet.com/`.

### home-search::REQ-005 Homepage titles (direct acceptance)

The Chinese homepage's title is `Aloong Planet · Aloong 的独立作品与技术博客`. The English homepage's title is `Aloong Planet · Apps, agent tools and notes by Aloong`.

### home-search::REQ-006 Site icon

- home-search::REQ-006/AC-01: The site's icon is a picture of the Earth seen over Asia and lit from the upper left: blue ocean, green land with pale deserts, white polar ice and white clouds, inside a thin pale blue glow. The planet with its glow spans the picture from edge to edge.
- home-search::REQ-006/AC-02: Every page names exactly one icon, `/favicon.png`: a square PNG, 192 pixels on each side, with the planet on a transparent ground.
- home-search::REQ-006/AC-03: Every page names exactly one Apple touch icon, `/apple-touch-icon.png`: a square PNG, 180 pixels on each side, with the planet 148 pixels across at the centre of an opaque white ground.
- home-search::REQ-006/AC-04: `/favicon.ico` holds the planet on a transparent ground at 16, 32 and 48 pixels on each side. No page names it.

### home-search::REQ-007 Blog page titles (direct acceptance)

The Chinese Blog page's title is `博客 · Aloong Planet`. The English Blog page's title is `Blog · Aloong Planet`.

### home-search::REQ-008 AI Daily discovery

- home-search::REQ-008/AC-01: The delivered HTML contains the latest homepage digest when available, the archive entries and the issue text on their respective pages. All reading, source and navigation links within the digest use ordinary anchors without requiring scripting.
- home-search::REQ-008/AC-02: Each public AI Daily page has one heading at level one and one absolute canonical address at https://aloongplanet.com. Its title and description identify the archive or the specific issue by its date, headline and summary.
- home-search::REQ-008/AC-03: Each issue supplies a single JSON-LD Article describing the displayed headline, summary, canonical URL, Chinese language, publisher Aloong Planet, original publication and modification times. External text cannot break the data block.
- home-search::REQ-008/AC-04: `/sitemap-ai-daily.xml` lists each published issue once with its canonical URL and actual last modification and includes the archive when populated. No other addresses appear.

## Failure modes and boundaries

For the destination of a post link on an English listing, see [site-languages::REQ-005](site-languages.md). Error pages, API endpoints, assets and application subdomains are outside the inventory.

A post title that contains HTML characters or quotation marks reaches the post's structured data unchanged, and the data stays one block that parses as JSON (home-search::REQ-004).
