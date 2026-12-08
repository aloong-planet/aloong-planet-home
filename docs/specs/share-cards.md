# Link previews

## Problem Statement

Readers sharing a homepage, a Blog index or a post need a preview that identifies the page their link opens.

## Solution

The site includes Open Graph metadata and an X card type in the HTML it serves. The service displaying the link determines how to render the card.

## Functional Requirements

### share-cards::REQ-001 Homepage previews (direct acceptance)

Each homepage publishes `website` as `og:type` and `Aloong Planet` as `og:site_name`. Its `og:url` is its canonical address. Its `og:title` and `og:description` match the title and description in that page's language. It publishes the site's share image (share-cards::REQ-004) in `og:image` and requests `summary_large_image` in `twitter:card`.

### share-cards::REQ-002 Post previews (direct acceptance)

Each post publishes `article` as `og:type` and `Aloong Planet` as `og:site_name`. Its `og:url` is its canonical address. Its `og:title` and `og:description` are the post's Chinese title and summary. It publishes its date in `article:published_time`, its cover's absolute URL in `og:image`, and `summary_large_image` in `twitter:card`.

### share-cards::REQ-003 Blog index previews (direct acceptance)

Each Blog index publishes `website` as `og:type` and `Aloong Planet` as `og:site_name`. Its `og:url` is its canonical address. Its `og:title` and `og:description` match the title and description in that page's language. It publishes the site's share image (share-cards::REQ-004) in `og:image` and requests `summary_large_image` in `twitter:card`.

### share-cards::REQ-004 The site's share image (direct acceptance)

The site's share image is one PNG, 1200 by 630 pixels, served at `https://aloongplanet.com/assets/share-card.png` and the same for both languages. It shows the portrait and the sitting dog on the page's light ground, with the homepage's greeting and the site's name.
