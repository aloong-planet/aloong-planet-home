# Search discovery on the personal site

## Problem Statement

Search engines need the public addresses of Aloong’s work and writing, including posts that have left the homepage. Readers searching in Chinese or English need a description of the Blog in their language.

## Solution

The site publishes a sitemap and describes the Blog in each language’s page metadata.

## Functional Requirements

### home-search::REQ-001 Discover the site's pages

- home-search::REQ-001/AC-01: `/sitemap.xml` is an XML sitemap containing exactly one absolute `https://aloongplanet.com` URL for each Chinese and English homepage and Blog index and each published post. Each entry contains only its canonical location. Publishing or removing a post updates this inventory with the site.
- home-search::REQ-001/AC-02: `/robots.txt` advertises the absolute sitemap address.

### home-search::REQ-002 Identify the Blog in search

- home-search::REQ-002/AC-01: Each Blog index declares its own absolute canonical address in its HTML head.
- home-search::REQ-002/AC-02: Each Blog index supplies its introduction in the page's language as its HTML meta description.

## Failure modes and boundaries

For an English listing that opens a Chinese article, home-search::REQ-001/AC-01 includes the published article once at its Chinese address. Error pages, API endpoints, assets and application subdomains are outside the inventory.
