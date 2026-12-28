// The download section's script (transfer-site::REQ-002): reads the latest-release pointer and, only when it cannot offer
// a release, GitHub's releases; decides which state the section is in; and shows it in place over the waiting state the
// page was delivered in (transfer-site::REQ-002/AC-04), holding a click on a row's download button until then
// (transfer-site::REQ-002/AC-08). Waiting is a state of its own because "not read yet" is not "cannot be read": a page
// that shows the list state for both offers GitHub, then takes it back for the download host.
//
// Whatever reaches the page here is a version the readers validated (transfer-site failure E1): the links are built from
// it and the hosts fixed in download-config.ts, and the text set is the version with a `v`, never an answer's own words.
import { RELEASES_LATEST_URL, sources, VARIANTS, type Variant } from './download-config'
import { readGitHub, readPointer, type Fetch } from './releases'

export type DownloadState = { kind: 'r2'; version: string } | { kind: 'github'; version: string } | { kind: 'list' }

/** What the section shows: the state the reads decided, or the waiting state until they have */
type ShownState = DownloadState | { kind: 'waiting' }

interface Link {
  href: string
  /** GitHub's links open in a new tab; the file on the download host downloads in place */
  newTab: boolean
}

/** The links of one variant's row: the primary button, and the secondary one when the state shows two */
function linksFor(state: ShownState, variant: Variant): { primary: Link; secondary: Link | null } {
  const releases: Link = { href: RELEASES_LATEST_URL, newTab: true }
  // A click on the primary button is held; followed all the same (in a new tab, say), it leads to this section, where
  // the state then lands
  if (state.kind === 'waiting') return { primary: { href: '#download', newTab: false }, secondary: releases }
  // The rows are hidden in the list state, and a click held on one opens what the section offers instead
  if (state.kind === 'list') return { primary: releases, secondary: null }
  const { r2, github } = sources(variant.fileName(state.version), state.version)
  return state.kind === 'r2'
    ? { primary: { href: r2, newTab: false }, secondary: { href: github, newTab: true } }
    : { primary: { href: github, newTab: true }, secondary: null }
}

function setLink(anchor: Element, link: Link | null): void {
  anchor.toggleAttribute('hidden', link === null)
  if (!link) return
  anchor.setAttribute('href', link.href)
  if (link.newTab) {
    anchor.setAttribute('target', '_blank')
    anchor.setAttribute('rel', 'noopener')
  } else {
    anchor.removeAttribute('target')
    anchor.removeAttribute('rel')
  }
}

/** Shows a state in place of the one before it: the version line and the five rows, or the list button */
function applyState(doc: Document, state: ShownState): void {
  const line = doc.querySelector('[data-download-version]')
  const version = doc.querySelector('[data-download-version-text]')
  const versionValue = doc.querySelector('[data-download-version-value]')
  const rows = doc.querySelector('[data-download-rows]')
  const list = doc.querySelector('[data-download-list]')
  const buttons = VARIANTS.map((variant) => {
    const row = doc.querySelector(`[data-download-row="${variant.id}"]`)
    return {
      links: linksFor(state, variant),
      primary: row?.querySelector('[data-download-link="primary"]'),
      secondary: row?.querySelector('[data-download-link="secondary"]'),
    }
  })
  // A page missing any of its parts is left as delivered, never half changed
  if (!line || !version || !versionValue || !rows || !list || buttons.some((b) => !b.primary || !b.secondary)) return

  const release = 'version' in state ? state.version : null
  versionValue.textContent = release === null ? '' : `v${release}`
  for (const { links, primary, secondary } of buttons) {
    setLink(primary!, links.primary)
    setLink(secondary!, links.secondary)
  }
  // The line keeps its height without the version in it, and goes only with the rows
  version.toggleAttribute('hidden', release === null)
  line.toggleAttribute('hidden', state.kind === 'list')
  rows.toggleAttribute('hidden', state.kind === 'list')
  list.toggleAttribute('hidden', state.kind !== 'list')
}

/**
 * Makes a change to the download section without moving what the visitor is looking at, when the section is above
 * the part of the page they are looking at (transfer-site failure A4): the state lands after the page is shown, and
 * the section's height depends on the state, so the content below it moves. The part they are looking at starts
 * below the sticky header, so a section hidden under the header counts as above. Some browsers keep the place
 * themselves (scroll anchoring) and some do not; what the change moved is measured afterwards and scrolled away
 * if it is still there, so this works either way. While the section is in view, it changes in view.
 */
function keepPlace(doc: Document, change: () => void): void {
  const section = doc.getElementById('download')
  if (!section) return change()
  const viewTop = doc.querySelector('header')?.getBoundingClientRect().bottom ?? 0
  const before = section.getBoundingClientRect().bottom
  change()
  const moved = section.getBoundingClientRect().bottom - before
  if (before <= viewTop && moved !== 0) doc.defaultView?.scrollBy({ top: moved, behavior: 'instant' })
}

/**
 * Holds a plain click on a row's download button, the button marked busy, until the function it returns is called; that
 * one then opens what the button leads to by then. Each row has its own file and the browser follows one address at a
 * time, so a click on another row's button takes the first one's place. `open` opens it in this tab, whatever the state:
 * the click is over by then, and a browser may refuse a new tab no click asks for. Any other click keeps its normal link
 * behaviour.
 */
function holdClicks(doc: Document, open: (url: string) => void): () => void {
  let pressed: HTMLAnchorElement | null = null
  const hold = (event: MouseEvent): void => {
    const button = (event.target as Element | null)?.closest<HTMLAnchorElement>('[data-download-link="primary"]')
    if (!button || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    pressed?.removeAttribute('aria-busy')
    button.setAttribute('aria-busy', 'true')
    pressed = button
  }
  doc.addEventListener('click', hold)
  return () => {
    doc.removeEventListener('click', hold)
    pressed?.removeAttribute('aria-busy')
    if (pressed) open(pressed.href)
  }
}

/**
 * Reads what the page can offer and shows it; resolves to the state the section ends in. `open` leaves for an address in
 * this tab: the browser's own way, unless a test stands in for it.
 *
 * The state alone decides which sources are shown (transfer-site::REQ-002/AC-06): nothing here looks at the browser's
 * language, time zone or any other sign of where the visitor is, because such a guess about a region is unreliable
 * and a VPN upsets it.
 */
export async function initDownload(
  doc: Document,
  fetch: Fetch,
  open: (url: string) => void = (url) => doc.defaultView?.location.assign(url),
): Promise<DownloadState> {
  const releaseClicks = holdClicks(doc, open)
  applyState(doc, { kind: 'waiting' })
  const pointer = await readPointer(fetch)
  const github = pointer === null ? await readGitHub(fetch) : null
  const state: DownloadState = pointer
    ? { kind: 'r2', version: pointer }
    : github
      ? { kind: 'github', version: github }
      : { kind: 'list' }
  keepPlace(doc, () => applyState(doc, state))
  releaseClicks()
  return state
}
