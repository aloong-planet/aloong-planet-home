export const feeds = {
  OpenAI: 'https://openai.com/news/rss.xml',
  Anthropic: 'https://www.anthropic.com/news',
  'Google AI': 'https://blog.google/innovation-and-ai/technology/ai/rss/',
  'TechCrunch AI': 'https://techcrunch.com/category/artificial-intelligence/feed/',
  'The Verge AI': 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
  'Simon Willison': 'https://simonwillison.net/atom/everything/'
} as const;
export type Source = keyof typeof feeds;

// Apply the same boundary on ingestion, publication, corrections and reads of stored data.
export function articleUrl(source: string, raw: string): string | undefined {
  if (!Object.hasOwn(feeds, source) || raw.length > 2048) return;
  const base = new URL(feeds[source as Source]);
  let url: URL;
  try { url = new URL(raw, source === 'Anthropic' ? base.href : undefined); } catch { return; }
  if (!url || url.protocol !== 'https:' || url.origin !== base.origin || url.username || url.password ||
      url.pathname === '/' || url.pathname === base.pathname) return;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|fbclid$|gclid$|mc_[ce]id$)/i.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}

export function validDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0,10) === day;
}
