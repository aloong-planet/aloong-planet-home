// The page's download script end to end (justsnap-site::REQ-001, REQ-011, CON-003, failures A2, A3, A4, A7, E1): the
// served page, a fake fetch standing in for the network (the pointer as JustSnap's mirror script writes it, GitHub's
// real-shaped list, the statistics file), and the state the page ends in. Which URLs were asked for is asserted: CON-003
// makes the two reads, and the download count's beside them, the requirement.
//
// Keeping the visitor's place when a state lands while they are scrolled (failure A5) is checked below with stubbed
// rectangles, since jsdom has no layout. Not covered: that a real browser's layout moves the way the stub says it does,
// and that nothing but the hero's button changes size when the state from R2 lands (justsnap-site::REQ-002/AC-05). Not
// covered either: that the browser follows the address a held click opens, since jsdom does not navigate; the cases
// record the address instead. A test for these needs a real browser in this package's CI job.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { beforeAll, describe, expect, inject, test, vi } from 'vitest'
import { ui } from '../src/i18n/ui'
import type { Fetch } from '../src/releases'
import { initDownload } from '../src/scripts/download'

const POINTER_URL = 'https://dl.justsnap.aloongplanet.com/latest.json'
const RELEASES_API = 'https://api.github.com/repos/aloong-planet/justsnap/releases?per_page=100'
const COUNT_URL = 'https://dl.justsnap.aloongplanet.com/stats/downloads.json'
const POINTER = readFileSync(new URL('./fixtures/pointer.json', import.meta.url), 'utf8')
const RELEASES = JSON.parse(readFileSync(new URL('./fixtures/github-releases.json', import.meta.url), 'utf8')) as { prerelease: boolean }[]
/** The statistics file as the collection writes it, its summary given */
const statistics = (total: number, github: number, r2: number, extra: Record<string, unknown> = {}): string =>
  JSON.stringify({
    schemaVersion: 1,
    updatedAt: '2026-12-16T09:47:12.000Z',
    r2Cursor: '2026-12-16T09:00:00Z',
    r2Gaps: [],
    summary: { total, sources: { github, r2 } },
    github: { assets: { 889432811: { name: 'JustSnap-0.4.4-mac-arm64.dmg', downloads: github } } },
    r2: { objects: {} },
    ...extra
  })
const html: Record<'zh' | 'en', string> = { zh: '', en: '' }

beforeAll(() => {
  const outDir = inject('builtSite')
  html.zh = readFileSync(join(outDir, 'index.html'), 'utf8')
  html.en = readFileSync(join(outDir, 'en/index.html'), 'utf8')
})

const page = (locale: 'zh' | 'en'): Document => new JSDOM(html[locale]).window.document
const heroText = (doc: Document): string => (doc.querySelector('.hero .dl a.btn')?.textContent ?? '').replace(/\s+/g, ' ').trim()

/** A network that answers each URL as given, never answers a pending one, and fails anything else; it records what was asked */
function network(answers: Record<string, [number, string] | 'fail' | 'pending'>): Fetch & { urls: string[] } {
  const urls: string[] = []
  const fetch = (url: string): Promise<Response> => {
    urls.push(url)
    const a = answers[url]
    if (a === 'pending') return new Promise(() => undefined)
    if (!a || a === 'fail') return Promise.reject(new TypeError('Failed to fetch'))
    return Promise.resolve(new Response(a[1], { status: a[0], headers: { 'content-type': 'application/json' } }))
  }
  return Object.assign(fetch, { urls })
}

test('a readable pointer: the state from R2, and GitHub is never asked', async () => {
  const doc = page('en')
  const net = network({ [POINTER_URL]: [200, POINTER], [RELEASES_API]: [200, JSON.stringify(RELEASES)] })
  expect(await initDownload(doc, net)).toEqual({
    kind: 'formal-r2',
    version: '0.2.0',
    url: 'https://dl.justsnap.aloongplanet.com/releases/v0.2.0/JustSnap-0.2.0-mac-arm64.dmg'
  })
  expect(heroText(doc)).toBe('Download JustSnap 0.2.0')
  expect(net.urls).toEqual([COUNT_URL, POINTER_URL])
})

test('no pointer yet: GitHub’s latest release, in the page’s language, asked after the pointer', async () => {
  const doc = page('zh')
  const net = network({ [POINTER_URL]: [404, '<html></html>'], [RELEASES_API]: [200, JSON.stringify(RELEASES)] })
  expect(await initDownload(doc, net)).toEqual({ kind: 'formal-github', version: '1.2.1', dmg: true })
  // The Chinese page's own copy, not the English page's (the copy itself is checked against the prototype)
  expect(heroText(doc)).toBe(ui.zh.download.formal.hero.replace('{version}', '1.2.1'))
  expect(net.urls).toEqual([COUNT_URL, POINTER_URL, RELEASES_API])
})

test('a pointer older than GitHub’s newest release still wins: the mirror may lag (failure A4)', async () => {
  const doc = page('en')
  const older = POINTER.replaceAll('0.2.0', '0.1.0')
  const net = network({ [POINTER_URL]: [200, older], [RELEASES_API]: [200, JSON.stringify(RELEASES)] })
  expect(await initDownload(doc, net)).toMatchObject({ kind: 'formal-r2', version: '0.1.0' })
  expect(heroText(doc)).toBe('Download JustSnap 0.1.0')
})

const lineText = (doc: Document): string | null | undefined => doc.querySelector('.dlbox .ver')?.textContent
const LIST_LINE = "Version details can't be loaded right now — download from GitHub"

test('neither source readable: the list state', async () => {
  const doc = page('en')
  const net = network({ [POINTER_URL]: 'fail', [RELEASES_API]: 'fail' })
  expect(await initDownload(doc, net)).toEqual({ kind: 'list' })
  expect([heroText(doc), lineText(doc)]).toEqual(['Download JustSnap from GitHub', LIST_LINE])
  expect(net.urls).toEqual([COUNT_URL, POINTER_URL, RELEASES_API])
})

test('only pre-releases on GitHub: nothing to offer, the list state (failure A7)', async () => {
  const doc = page('en')
  const net = network({ [POINTER_URL]: [404, '<html></html>'], [RELEASES_API]: [200, JSON.stringify(RELEASES.filter((r) => r.prerelease))] })
  expect(await initDownload(doc, net)).toEqual({ kind: 'list' })
  expect([heroText(doc), lineText(doc)]).toEqual(['Download JustSnap from GitHub', LIST_LINE])
})

// justsnap-site::REQ-001/AC-07
describe('a click on a download button before the state is decided', () => {
  const HERO = '.hero .dl a.btn'
  const ROW = '.dlbox .row a.primary'

  test('a plain click waits, and any other click goes its normal way', () => {
    const doc = page('en')
    void initDownload(doc, network({ [POINTER_URL]: 'pending' }), () => undefined)
    const held = (selector: string, init: MouseEventInit = {}): boolean => {
      const target = doc.querySelector(selector) ?? expect.unreachable(`no ${selector}`)
      // The normal way is a link's own; it is stopped at the window, past the page's handling, and only recorded
      let prevented = false
      const record = (event: Event): void => {
        prevented = event.defaultPrevented
        event.preventDefault()
      }
      const win = doc.defaultView!
      win.addEventListener('click', record, { once: true })
      target.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
      return prevented
    }
    expect(held(`${HERO} svg`)).toBe(true)
    expect(held(ROW)).toBe(true)
    for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) expect(held(HERO, { [key]: true }), key).toBe(false)
    expect(held(HERO, { button: 1 }), 'the middle button').toBe(false)
    expect(held('.hero .dl .more')).toBe(false)
    expect(held('.dlbox .row a:not(.primary)')).toBe(false)
  })

  const R2_DMG = 'https://dl.justsnap.aloongplanet.com/releases/v0.2.0/JustSnap-0.2.0-mac-arm64.dmg'
  const GITHUB_DMG = 'https://github.com/aloong-planet/justsnap/releases/download/v1.2.1/JustSnap-1.2.1-mac-arm64.dmg'
  const GITHUB = { [POINTER_URL]: 'fail', [RELEASES_API]: [200, JSON.stringify(RELEASES)] } satisfies Parameters<typeof network>[0]
  test.each<[string, string[], Parameters<typeof network>[0], string[]]>([
    ['the hero’s button, the release on R2', [HERO], { [POINTER_URL]: [200, POINTER] }, [R2_DMG]],
    ['the row’s button, the release on GitHub', [ROW], GITHUB, [GITHUB_DMG]],
    ['the hero’s button, neither source readable', [HERO], {}, ['https://github.com/aloong-planet/justsnap/releases']],
    ['both buttons: the download starts once', [HERO, ROW, ROW], { [POINTER_URL]: [200, POINTER] }, [R2_DMG]],
    ['no click: nothing opens', [], { [POINTER_URL]: [200, POINTER] }, []]
  ])('%s', async (_, clicks, reads, expected) => {
    const doc = page('en')
    const opened: string[] = []
    const landing = initDownload(doc, network(reads), (url) => void opened.push(url))
    for (const selector of clicks) {
      const button = doc.querySelector<HTMLElement>(selector) ?? expect.unreachable(`no ${selector}`)
      button.click()
      expect(button.getAttribute('aria-busy')).toBe('true')
    }
    expect(opened).toEqual([])
    await landing
    expect(opened).toEqual(expected)
    // A download leaves the visitor on the page, so no button may stay busy
    expect(doc.querySelectorAll('[aria-busy]')).toHaveLength(0)
  })
})

// Keeping the visitor's place when a state lands after the page is shown (failure A5). jsdom has no layout, so the
// rectangles are stubbed, as in language-switch.test.ts: the header ends at 56, and the next section moves by
// `shift` once the hero shows a release (its version in the hero button's text is how the stub knows).
function scrolledPage(heroBottom: number, shift: number): { doc: Document; scrolls: ScrollToOptions[] } {
  const doc = page('en')
  const rect = (top: number, bottom = top): (() => DOMRect) => () => ({ top, bottom }) as DOMRect
  doc.querySelector('.hdr')!.getBoundingClientRect = rect(0, 56)
  doc.querySelector('.hero .dl')!.getBoundingClientRect = rect(heroBottom - 100, heroBottom)
  doc.getElementById('features')!.getBoundingClientRect = () => ({ top: heroText(doc).includes('0.2.0') ? 800 + shift : 800 }) as DOMRect
  const scrolls: ScrollToOptions[] = []
  doc.defaultView!.scrollBy = ((options: ScrollToOptions) => void scrolls.push(options)) as typeof scrollBy
  return { doc, scrolls }
}

const onR2 = network({ [POINTER_URL]: [200, POINTER] })

test('a state that lands while the hero’s download block is above the view scrolls by what it moved the page', async () => {
  const { doc, scrolls } = scrolledPage(40, 30)
  await initDownload(doc, onR2)
  expect(scrolls).toEqual([{ top: 30, behavior: 'instant' }])
})

test('the same, when the state makes the block shorter: the scroll goes the other way', async () => {
  const { doc, scrolls } = scrolledPage(40, -25)
  await initDownload(doc, onR2)
  expect(scrolls).toEqual([{ top: -25, behavior: 'instant' }])
})

test('a state that lands while the block is in view changes it in place, with no scrolling', async () => {
  const { doc, scrolls } = scrolledPage(300, 30)
  await initDownload(doc, onR2)
  expect(scrolls).toEqual([])
})

test('a state that moves nothing needs no scrolling even when the block is above the view', async () => {
  const { doc, scrolls } = scrolledPage(40, 0)
  await initDownload(doc, onR2)
  expect(scrolls).toEqual([])
})

const countLine = (doc: Document): Element => doc.querySelector('#download [data-download-count]') ?? expect.unreachable('no count line')

describe('the download count', () => {
  test.each([
    ['en', 'Downloads so far: 1,234,567'],
    ['zh', '当前已有 1,234,567 次下载']
  ] as const)('%s: a valid file fills the line below the card, in the page’s language', async (locale, line) => {
    const doc = page(locale)
    const net = network({ [COUNT_URL]: [200, statistics(1234567.75, 1234560, 7.75)], [POINTER_URL]: [200, POINTER] })
    await initDownload(doc, net)
    await vi.waitFor(() => expect(countLine(doc).textContent).toBe(line))
  })

  // Failure E1: only the validated total reaches the page, as text
  test('markup in the file never reaches the page: the line holds the number as text and nothing else', async () => {
    const doc = page('en')
    const markup = '<img src=x onerror="document.title=1">'
    const net = network({ [COUNT_URL]: [200, statistics(7, 7, 0, { updatedAt: markup, note: markup })], [POINTER_URL]: [200, POINTER] })
    await initDownload(doc, net)
    await vi.waitFor(() => expect(countLine(doc).textContent).toBe('Downloads so far: 7'))
    expect(countLine(doc).children).toHaveLength(0)
    expect(doc.querySelectorAll('img[src="x"]')).toHaveLength(0)
  })

  // justsnap-site::REQ-011/AC-02 on the page: the line is written only once a read brings a count
  test('the line stays empty when the read fails, and while it has not answered', async () => {
    const lineAfter = async (count: [number, string] | 'fail' | 'pending'): Promise<string | null> => {
      const doc = page('en')
      await initDownload(doc, network({ [COUNT_URL]: count, [POINTER_URL]: [200, POINTER] }))
      // The fake network answers at once, so a read that lands has landed by then: the valid file shows it
      await new Promise((resolve) => setTimeout(resolve, 50))
      return countLine(doc).textContent
    }
    expect(await lineAfter([200, statistics(3, 3, 0)])).toBe('Downloads so far: 3')
    expect(await lineAfter('fail')).toBe('')
    expect(await lineAfter('pending')).toBe('')
  })

  // justsnap-site::REQ-011/AC-03: in each state the reads decide, the count read succeeding, failing or never answering
  // leaves the state and every part of the page the state writes as they are without it
  const states: [string, Record<string, [number, string] | 'fail'>][] = [
    ['formal-r2', { [POINTER_URL]: [200, POINTER] }],
    ['formal-github', { [POINTER_URL]: [404, '<html></html>'], [RELEASES_API]: [200, JSON.stringify(RELEASES)] }],
    ['list', { [POINTER_URL]: 'fail', [RELEASES_API]: 'fail' }]
  ]
  const written = (doc: Document): string[] =>
    ['.hero .dl', '#download .dlbox'].map((selector) => doc.querySelector(selector)?.outerHTML ?? '')
  test.each(states)('%s: the count read never changes or delays the download', async (kind, reads) => {
    const outcomes = []
    const counts: ([number, string] | 'fail' | 'pending')[] = [[200, statistics(3, 3, 0)], 'fail', 'pending']
    for (const count of counts) {
      const doc = page('en')
      const state = await initDownload(doc, network({ ...reads, [COUNT_URL]: count }))
      outcomes.push({ state, written: written(doc) })
    }
    expect(outcomes[0].state.kind).toBe(kind)
    expect(outcomes[1]).toEqual(outcomes[0])
    expect(outcomes[2]).toEqual(outcomes[0])
  })
})
