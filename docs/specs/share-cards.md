# Link previews

## Problem Statement

Readers sharing a homepage or post need a preview that identifies the page their link opens.

## Solution

The site includes share metadata in the HTML it serves. The service displaying the link determines how to render the card.

## Functional Requirements

### share-cards::REQ-001 Homepage previews (direct acceptance)

Each homepage declares a `website` card for Aloong Planet with its own canonical address, title and description in that page's language. It requests the `summary` card without specifying an image.

### share-cards::REQ-002 Post previews (direct acceptance)

Each post declares an `article` card for Aloong Planet with its canonical address, Chinese title and summary, publication date and the absolute URL of its cover. It requests the `summary_large_image` card.
