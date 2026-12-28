// The download before its state is decided, in a browser, in each language: what the page shows while its reads have not
// answered, that the state from R2 lands without moving anything, what a click made meanwhile opens, and what a visitor
// without scripts gets instead (agentshed-site::REQ-001/AC-04, AC-06, AC-07, agentshed-site::REQ-002/AC-08, Failure A7).
// A case holds the pointer read back (the harness's `hold`), looks, and lets it land. The labels are read as the browser
// draws them, so a `noscript`'s content counts only where the browser shows it.
//
// The page before its script has run is not driven here: the browser runs a module script before it reports the document
// loaded. Its served markup is checked in `test/built-site.test.ts`.
import { afterAll, beforeAll, describe, inject, test, vi } from 'vitest'
import { LOCALES, PAGE_PATH, type Locale } from '../src/i18n/ui'
import { hold, launch, ORIGIN, visit, type Answer, type Browser, type Visit } from './support/browser'
import { COUNT_URL, POINTER, POINTER_URL, RELEASES_API } from './support/stand-ins'

let browser: Browser
beforeAll(async () => {
  browser = await launch()
})
afterAll(async () => {
  await browser?.close()
})

const RELEASE_LIST = 'https://github.com/aloong-planet/agentshed/releases'
const DMG = 'https://dl.agentshed.aloongplanet.com/releases/v0.2.0/Agentshed-0.2.0-mac-arm64.dmg'

const open = (locale: Locale, width: number, reads: Record<string, Answer>): Visit => ({
  path: PAGE_PATH[locale],
  width,
  colorScheme: 'light',
  reads: { [COUNT_URL]: 'fail', ...reads }
})
const pointerRead = () => hold('the pointer read', (url) => url === POINTER_URL)

// A wait inside a case gives up well inside the case's own limit, because the run's timeout names nothing
const WAIT = 5_000
const CASE_LIMIT = WAIT * 3 + 10_000
// Subpixel layout: an edge this close counts as on the line
const TOLERANCE = 0.5

interface Shown {
  hero: string
  every: string
  line: string
  row: string[]
  /** Where the hero's button and the row's buttons lead */
  hrefs: (string | null)[]
}
/** The download as the browser draws it; runs in the page */
function shown(): Shown {
  const drawn = (el: Element | null | undefined): string => (el instanceof HTMLElement && el.checkVisibility() ? el.innerText.replace(/\s+/g, ' ').trim() : '')
  const hero = document.querySelector('.hero .cta a.btn')
  const row = [...document.querySelectorAll('#download .dl-actions a')].filter((a) => a.checkVisibility())
  return {
    hero: drawn(hero),
    every: drawn(document.querySelector('.hero .cta .alt')),
    line: drawn(document.querySelector('#download h2 + p')),
    row: row.map(drawn),
    hrefs: [hero, ...row].map((a) => a?.getAttribute('href') ?? null)
  }
}

// The copy is written out, not taken from the dictionary; the Chinese by code point, as in `test/built-site.test.ts`
const COPY = {
  en: {
    waiting: { hero: 'Download Agentshed', every: 'See every version on GitHub', line: '', row: ['Download', 'GitHub'] },
    formal: { hero: 'Download Agentshed 0.2.0', line: 'Current version 0.2.0' },
    list: {
      hero: 'Download Agentshed from GitHub',
      every: '',
      line: 'Version details can’t be loaded right now — download from GitHub',
      row: ['Download from GitHub']
    }
  },
  zh: {
    waiting: {
      hero: '\u4e0b\u8f7d Agentshed',
      every: '\u5728 GitHub \u67e5\u770b\u6240\u6709\u7248\u672c',
      line: '',
      row: ['\u4e0b\u8f7d', 'GitHub']
    },
    formal: { hero: '\u4e0b\u8f7d Agentshed 0.2.0', line: '\u5f53\u524d\u7248\u672c 0.2.0' },
    list: {
      hero: '\u524d\u5f80 GitHub \u4e0b\u8f7d Agentshed',
      every: '',
      line: '\u6682\u65f6\u8bfb\u4e0d\u5230\u7248\u672c\u4fe1\u606f\uff0c\u53ef\u524d\u5f80 GitHub \u4e0b\u8f7d',
      row: ['\u524d\u5f80 GitHub \u4e0b\u8f7d']
    }
  }
}

/** Where each element of the page lies but the hero's button, whose label gains the version; runs in the page */
function places(): string[] {
  const button = document.querySelector('.hero .cta a.btn')
  return [...document.body.querySelectorAll('*')]
    .filter((el) => el !== button && !button?.contains(el) && el.checkVisibility())
    .map((el) => {
      const r = el.getBoundingClientRect()
      const box = [r.left + scrollX, r.top + scrollY, r.width, r.height].map((v) => v.toFixed(1)).join(' ')
      return `${el.tagName.toLowerCase()}${[...el.classList].map((c) => `.${c}`).join('')}: ${box}`
    })
}
/** The places that differ by more than subpixel layout */
const moved = (before: string[], after: string[]): string[] =>
  Array.from({ length: Math.max(before.length, after.length) }, (_, i) => [before[i] ?? 'nothing', after[i] ?? 'nothing'] as const)
    .filter(([b, a]) => {
      if (b === a) return false
      const [nameB, boxB = ''] = b.split(': ')
      const [nameA, boxA = ''] = a.split(': ')
      const to = boxA.split(' ').map(Number)
      return nameB !== nameA || boxB.split(' ').some((v, k) => !(Math.abs(Number(v) - (to[k] ?? NaN)) <= TOLERANCE))
    })
    .map(([b, a]) => `${b} -> ${a}`)

describe('while the reads have not answered the page is in the waiting state, and the formal state lands without moving anything', () => {
  const cases = LOCALES.flatMap((locale) => [1280, 400].map((width) => ({ name: `${locale}/${width}`, locale, width })))
  test.for(cases)('$name', { timeout: CASE_LIMIT }, async ({ locale, width }, { expect }) => {
    const pointer = pointerRead()
    await visit(browser, inject('builtSite'), { ...open(locale, width, { [POINTER_URL]: [200, POINTER] }), holds: [pointer] }, async (page) => {
      await pointer.reached(WAIT)
      expect(await page.evaluate(shown)).toEqual({ ...COPY[locale].waiting, hrefs: ['#download', '#download', RELEASE_LIST] })
      const before = await page.evaluate(places)
      pointer.release()
      await vi.waitFor(async () => expect(await page.evaluate(shown)).toMatchObject({ ...COPY[locale].formal, hrefs: [DMG, DMG, expect.any(String)] }), { timeout: WAIT })
      expect(before.length, 'elements measured').toBeGreaterThan(20)
      expect(moved(before, await page.evaluate(places)), 'what moved when the state landed').toEqual([])
    })
  })
})

// agentshed-site::REQ-001/AC-07
describe('a click on a download button before the state is decided opens what the state leads to, in the same tab', () => {
  // What the address the click ends at answers: any page will do, the case only looks at where it is
  const ARRIVED: Answer = [200, '{}']
  const R2: Record<string, Answer> = { [POINTER_URL]: [200, POINTER] }
  const NEITHER: Record<string, Answer> = { [POINTER_URL]: 'fail', [RELEASES_API]: 'fail' }
  const HERO = '.hero .cta a.btn'
  const cases = [
    { name: "the hero's button, the release on R2", button: HERO, reads: R2, opens: DMG },
    { name: "the row's button, the release on R2", button: '#download .dl-actions a.btn-primary', reads: R2, opens: DMG },
    { name: "the hero's button, neither source readable", button: HERO, reads: NEITHER, opens: RELEASE_LIST }
  ]
  test.for(cases)('$name', { timeout: CASE_LIMIT }, async ({ button, reads, opens }, { expect }) => {
    const pointer = pointerRead()
    const requests: string[] = []
    const start = open('en', 1280, { ...reads, [opens]: ARRIVED })
    await visit(browser, inject('builtSite'), { ...start, holds: [pointer], requests }, async (page) => {
      await pointer.reached(WAIT)
      /** Whether the button is marked busy and drawn dimmed; runs in the page */
      const held = () =>
        page.evaluate((selector) => {
          const el = document.querySelector(selector)
          return el && { busy: el.getAttribute('aria-busy') === 'true', dimmed: Number(getComputedStyle(el).opacity) < 1 }
        }, button)
      expect(await held()).toEqual({ busy: false, dimmed: false })
      await page.click(button, { timeout: WAIT })
      expect(await held()).toEqual({ busy: true, dimmed: true })
      // Still here, the address without the button's own fragment, and nothing opened
      expect(page.url()).toBe(ORIGIN + PAGE_PATH.en)
      expect(requests).not.toContain(opens)
      pointer.release()
      await page.waitForURL(opens, { timeout: WAIT })
    })
  })
})

// agentshed-site::REQ-001/AC-06
describe('without scripts the page is in the list state, and every download button leads to the release list', () => {
  test.for(LOCALES)('%s', { timeout: CASE_LIMIT }, async (locale, { expect }) => {
    const now = await visit(browser, inject('builtSite'), { ...open(locale, 1280, {}), scripts: false }, (page) => page.evaluate(shown))
    expect(now).toEqual({ ...COPY[locale].list, hrefs: [RELEASE_LIST, RELEASE_LIST] })
  })
})
