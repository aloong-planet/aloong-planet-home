# Link previews

## Problem Statement

Readers sharing a homepage or post need a preview that identifies the page their link opens.

## Solution

The site includes Open Graph metadata and an X card type in the HTML it serves. The service displaying the link determines how to render the card.

## Functional Requirements

### share-cards::REQ-001 Homepage previews (direct acceptance)

Each homepage publishes `website` as `og:type` and `Aloong Planet` as `og:site_name`. Its `og:url` is its canonical address. Its `og:title` and `og:description` match the title and description in that page's language. It requests `summary` in `twitter:card` and specifies no image.

### share-cards::REQ-002 Post previews (direct acceptance)

Each post publishes `article` as `og:type` and `Aloong Planet` as `og:site_name`. Its `og:url` is its canonical address. Its `og:title` and `og:description` are the post's Chinese title and summary. It publishes its date in `article:published_time`, its cover's absolute URL in `og:image`, and `summary_large_image` in `twitter:card`.
