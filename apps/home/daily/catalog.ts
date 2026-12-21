const feeds = {
  OpenAI: 'https://openai.com/news/rss.xml',
  Anthropic: 'https://www.anthropic.com/news',
  'Google AI': 'https://blog.google/innovation-and-ai/technology/ai/rss/',
  'TechCrunch AI': 'https://techcrunch.com/category/artificial-intelligence/feed/',
  'The Verge AI': 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
  'Simon Willison': 'https://simonwillison.net/atom/everything/'
} as const;
type Source = keyof typeof feeds;

// Known labels are pinned to their publisher. Other sources must display their
// actual public hostname. The website never downloads the linked content.
export function articleUrl(source: string, raw: string): string | undefined {
  if (raw.length>2048 || !raw.startsWith('https://') || !URL.canParse(raw)) return;
  const url=new URL(raw);
  const host=url.hostname;
  if (url.username || url.password || url.port || url.pathname==='/') return;
  if (Object.hasOwn(feeds,source)) {
    const base=new URL(feeds[source as Source]);
    if (url.origin!==base.origin || url.pathname===base.pathname) return;
  } else if (source==='X AI') {
    if (!['x.com','twitter.com','www.x.com','www.twitter.com'].includes(host) ||
        !/^\/(?:[\w]+|i\/web)\/status\/\d+\/?$/.test(url.pathname)) return;
  } else if (source!==host || !host.includes('.') || !/\.[a-z]{2,63}$/.test(host) ||
      /\.(localhost|local|localdomain|internal|lan|home|arpa|onion|test|invalid|example)$/.test(host) ||
      !host.split('.').every(s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s))) return;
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
