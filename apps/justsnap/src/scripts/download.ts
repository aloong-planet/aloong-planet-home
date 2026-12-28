// The page's download script (justsnap-site::REQ-001): reads the pointer and, only when it cannot offer a release
// from R2, GitHub's releases; decides the state; and shows it in place over the waiting state the page was served in
// (failure A5), holding a click on a download button until then (justsnap-site::REQ-001/AC-07). Beside them it reads the
// download count, which the download never waits for (justsnap-site::REQ-011/AC-03).
import { decide, view, type DownloadState, type ShownState } from '../download'
import { countText, readCount } from '../download-count'
import { LOCALES, ui, type Locale } from '../i18n/ui'
import { readGitHub, readPointer, type Fetch } from '../releases'
import { applyView } from './apply-download'

const localeOf = (doc: Document): Locale => LOCALES.find((l) => ui[l].htmlLang === doc.documentElement.lang) ?? 'zh'

/**
 * Makes a change to the hero without moving what the visitor is looking at, when the hero's download block is above
 * their view (a place restored after a language switch, say): the state lands after the page is shown, and that
 * block's height depends on the state (failure A5). Their view starts below the sticky header, so a block hidden
 * under it counts as above. Some browsers keep the place themselves (scroll anchoring), but not always; what is left
 * after the change is measured and scrolled away, so it works either way. While the block is in view, it changes in
 * view.
 */
function keepPlace(doc: Document, change: () => void): void {
  const block = doc.querySelector('.hero .dl')
  const next = doc.getElementById('features')
  if (!block || !next) return change()
  const viewTop = doc.querySelector('.hdr')?.getBoundingClientRect().bottom ?? 0
  const above = block.getBoundingClientRect().bottom <= viewTop
  const before = next.getBoundingClientRect().top
  change()
  const shift = next.getBoundingClientRect().top - before
  if (above && shift !== 0) doc.defaultView?.scrollBy({ top: shift, behavior: 'instant' })
}

/** Fills the count's line, as text, once its read brings a count; it stays empty otherwise (justsnap-site::REQ-011/AC-02) */
async function showCount(doc: Document, fetch: Fetch): Promise<void> {
  const count = await readCount(fetch)
  const line = doc.querySelector('#download [data-download-count]')
  if (count !== null && line) line.textContent = countText(count, localeOf(doc))
}

/** The buttons that start the download: the hero's, and the row's first. In every state both lead to the same place */
const DOWNLOAD_BUTTONS = '.hero .dl a.btn, .dlbox .row a.primary'

/**
 * Holds a plain click on a download button, the button marked busy, until the function it returns is called; that one
 * then opens what the hero's button leads to by then. `open` opens it in this tab, whatever the state: the click is over
 * by then, and a browser may refuse a new tab no click asks for. Any other click keeps its normal link behaviour.
 */
function holdClicks(doc: Document, open: (url: string) => void): () => void {
  const pressed = new Set<Element>()
  const hold = (event: MouseEvent): void => {
    const button = (event.target as Element | null)?.closest(DOWNLOAD_BUTTONS)
    if (!button || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    button.setAttribute('aria-busy', 'true')
    pressed.add(button)
  }
  doc.addEventListener('click', hold)
  return () => {
    doc.removeEventListener('click', hold)
    for (const button of pressed) button.removeAttribute('aria-busy')
    const href = doc.querySelector<HTMLAnchorElement>('.hero .dl a.btn')?.href
    if (pressed.size > 0 && href) open(href)
  }
}

/** `open` leaves for an address in this tab: the browser's own way, unless a test stands in for it */
export async function initDownload(
  doc: Document,
  fetch: Fetch,
  open: (url: string) => void = (url) => doc.defaultView?.location.assign(url)
): Promise<DownloadState> {
  // Started first and never waited for: whether it succeeds, fails or is still pending, the download is the same
  showCount(doc, fetch).catch(() => undefined)
  const show = (state: ShownState): void => applyView(doc, view(state, localeOf(doc)))
  const releaseClicks = holdClicks(doc, open)
  show({ kind: 'waiting' })
  const pointer = await readPointer(fetch)
  const github = pointer.kind === 'formal' ? undefined : await readGitHub(fetch)
  const state = decide(pointer, github)
  keepPlace(doc, () => show(state))
  releaseClicks()
  return state
}
