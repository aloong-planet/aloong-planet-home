import { readJson, type Fetch } from './releases'

export interface DownloadSummary {
  total: number
  macos: number
  windows: number
}

function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function parseDownloadSummary(value: unknown): DownloadSummary | null {
  if (!value || typeof value !== 'object') return null
  const document = value as Record<string, unknown>
  if (document.schemaVersion !== 1 || !document.summary || typeof document.summary !== 'object') {
    return null
  }
  const summary = document.summary as Record<string, unknown>
  if (
    !isNonNegativeFinite(summary.total)
    || !isNonNegativeFinite(summary.macos)
    || !isNonNegativeFinite(summary.windows)
    || Math.abs(summary.total - summary.macos - summary.windows) > 1e-6
  ) return null
  return {
    total: Math.floor(summary.total),
    macos: Math.floor(summary.macos),
    windows: Math.floor(summary.windows),
  }
}

/** Reads the download totals and shows them in their line, which stays empty when there are none to show (transfer-site::REQ-002/AC-11) */
export async function showDownloadStatistics(doc: Document, fetch: Fetch): Promise<void> {
  const line = doc.querySelector<HTMLElement>('[data-download-statistics]')
  const text = line?.querySelector('[data-download-statistics-text]')
  if (!line?.dataset.url || !text) return
  const summary = parseDownloadSummary(await readJson(fetch, line.dataset.url))
  if (!summary) return
  for (const key of ['total', 'macos', 'windows'] as const) {
    const figure = text.querySelector(`[data-download-${key}]`)
    if (figure) figure.textContent = summary[key].toLocaleString()
  }
  text.removeAttribute('hidden')
}
