import {ORIGIN} from '../public/ui.js';
import {escapeHtml as text} from '../public/html.js';

export const SITE_NAME = 'Aloong Planet';
/** The site's share image (share-cards::REQ-004), for a page that has no picture of its own. build.mjs ships it. */
export const SHARE_IMAGE = `${ORIGIN}/assets/share-card.png`;
/** The site icon and the Apple touch icon every page names (home-search::REQ-006/AC-02, home-search::REQ-006/AC-03). */
export const ICONS = '<link rel="icon" href="/favicon.png" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">';

/**
 * What a page tells a site that shows a link to it as a card (Open Graph, which X reads too): its picture, shown as the large card.
 * @param {{type: string, title: string, description: string, url: string, image: string}} page
 */
export const shareTags = ({type, title, description, url, image}) => [
  `<meta property="og:site_name" content="${SITE_NAME}">`,
  `<meta property="og:type" content="${type}">`,
  `<meta property="og:title" content="${text(title)}">`,
  `<meta property="og:description" content="${text(description)}">`,
  `<meta property="og:url" content="${url}">`,
  `<meta property="og:image" content="${image}">`,
  `<meta name="twitter:card" content="summary_large_image">`,
];

/**
 * A block of schema.org data for a page's head. Each `<` is written as its JSON escape, which reads back as the same character,
 * so no text in the data can end the script element.
 * @param {Record<string, unknown>} data
 */
export const structuredData = data => `<script type="application/ld+json">${JSON.stringify({'@context': 'https://schema.org', ...data}).replaceAll('<', '\\u003c')}</script>`;
