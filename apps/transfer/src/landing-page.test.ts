// The landing page, rendered as delivered: the header's link back to the aloong planet homepage
// (transfer-site::REQ-001/AC-01) and the download section (transfer-site::REQ-002).
//
// Gap: transfer-site::REQ-001/AC-02, transfer-site::REQ-001/AC-03 and transfer-site::QR-001/AC-02
// (sizes, colours, gaps, hover and the narrow-window layout), and transfer-site::QR-001/AC-01 for
// the download section's states, are not tested here. They are computed styles and geometry, which
// only a browser can read, and this suite runs none. The width check (packages/site-check) is a
// browser check, and it holds app-sites::QR-001/AC-01 for the pages as delivered, but it opens each
// page at rest and reads the document's width alone: it has no per-site state hook (item 4 of its
// header) to put the download section into each of its states, and it reads no card's rectangle.
// These can be tested when it has the hook and the reading. The one computed style read here is
// whether a part of the download section has a box at all (display), on the built page with its
// stylesheets; sizes and positions are not, so neither is it tested that nothing moves when the R2 state replaces the
// waiting one (transfer-site::REQ-002/AC-10) or the totals appear (transfer-site::REQ-002/AC-11): only the heights the two
// lines hold for that are read.
//
// Gap: the scripts in Download.astro that hand the browser's own fetch to initDownload and
// showDownloadStatistics run only in a browser, so these tests call the two with a stand-in network
// instead. Whether the built page's scripts (two inline module scripts in the build) reach them is tested nowhere in this
// repository; it can be when the width check has the state hook above, which opens the built page. The
// same holds for the browser following the address a held click opens (transfer-site::REQ-002/AC-08):
// the cases record that address through a stand-in.
//
// Gap: transfer-site failure A3 (the pointer is written only after the release's files are on the
// download host) belongs to the release workflow of the app's repository, aloong-planet/transfer
// (.github/workflows/build.yml there), not to the site: its upload step puts the installers on R2
// first and latest.json last. It can be tested once a test can run that step against a stand-in
// bucket and see that a failed installer upload leaves latest.json unwritten; this suite has no
// such runner.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { Window } from 'happy-dom'
import { afterAll, beforeAll, describe, expect, inject, test, vi } from 'vitest'
import { initDownload } from './download-section'
import { showDownloadStatistics } from './download-statistics'
import latestSample from './fixtures/latest.json'
import releasesSample from './fixtures/github-releases.json'
import type { Fetch } from './releases'
import EnLanding from './pages/en/index.astro'
import EnPrivacy from './pages/en/privacy.astro'
import ZhLanding from './pages/index.astro'
import ZhPrivacy from './pages/privacy.astro'

type Page = Parameters<AstroContainer['renderToString']>[0]

let container: AstroContainer
const window = new Window()
const openWindows: Window[] = []
const delivered = new Map<Page, string>()

beforeAll(async () => {
  container = await AstroContainer.create()
})

afterAll(async () => {
  await Promise.all([window, ...openWindows].map((w) => w.happyDOM.close()))
})

/** The document of a browser window that has been delivered the page's HTML and runs none of its scripts */
async function openPage(page: Page): Promise<Document> {
  let html = delivered.get(page)
  if (html === undefined) {
    html = await container.renderToString(page)
    delivered.set(page, html)
  }
  const opened = new Window({ settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } })
  opened.document.write(html)
  openWindows.push(opened)
  // happy-dom stands in for the browser here; its types do not claim to be the DOM library's, which the site's code is typed against
  return opened.document as unknown as Document
}

async function renderHeader(page: Parameters<AstroContainer['renderToString']>[0]) {
  const html = await container.renderToString(page)
  const doc = new window.DOMParser().parseFromString(html, 'text/html')
  const headers = doc.querySelectorAll('header')
  expect(headers.length, 'one site header').toBe(1)
  return headers[0]
}

describe('site header', () => {
  test.each([
    { page: 'Chinese landing page', component: ZhLanding, ownHome: '/', planetHome: 'https://aloongplanet.com/' },
    { page: 'Chinese privacy page', component: ZhPrivacy, ownHome: '/', planetHome: 'https://aloongplanet.com/' },
    { page: 'English landing page', component: EnLanding, ownHome: '/en', planetHome: 'https://aloongplanet.com/en/' },
    { page: 'English privacy page', component: EnPrivacy, ownHome: '/en', planetHome: 'https://aloongplanet.com/en/' },
  ])(
    'the $page starts with the aloong planet link to the homepage in its language, a separator hidden from assistive technology, then the brand',
    async ({ component, ownHome, planetHome }) => {
      const header = await renderHeader(component)
      const [homepage, brand] = header.querySelectorAll('a')

      expect(homepage.textContent?.trim()).toBe('aloong planet')
      expect(homepage.getAttribute('href')).toBe(planetHome)
      // Opens in the current tab, unlike the header's GitHub link.
      expect(homepage.hasAttribute('target')).toBe(false)

      expect(brand.textContent?.trim()).toBe('Transfer')
      expect(brand.querySelector('img')).not.toBeNull()
      expect(brand.getAttribute('href')).toBe(ownHome)

      const separators = [...header.querySelectorAll('*')].filter(
        (el) => el.children.length === 0 && el.textContent?.trim() === '/',
      )
      expect(separators).toHaveLength(1)
      const [separator] = separators
      expect(separator.closest('a')).toBeNull()
      expect(separator.closest('[aria-hidden="true"]')).not.toBeNull()
      // In reading order, and neither inside the other.
      expect(homepage.compareDocumentPosition(separator)).toBe(window.Node.DOCUMENT_POSITION_FOLLOWING)
      expect(separator.compareDocumentPosition(brand)).toBe(window.Node.DOCUMENT_POSITION_FOLLOWING)
    },
  )
})

const RELEASES_LATEST = 'https://github.com/aloong-planet/transfer/releases/latest'

/** The text a visitor whose browser runs scripts can read in a node: nothing from an element marked hidden, a style, a script or a `noscript` */
function visibleText(node: Node): string {
  if (node.nodeType === window.Node.TEXT_NODE) return node.textContent ?? ''
  if (node.nodeType !== window.Node.ELEMENT_NODE) return ''
  const element = node as Element
  if (element.hasAttribute('hidden') || ['STYLE', 'SCRIPT', 'NOSCRIPT'].includes(element.tagName)) return ''
  return [...element.childNodes].map(visibleText).join(' ')
}
const words = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** The links that visitor can follow in a node: those with no hidden element and no `noscript` around them and somewhere to go */
const shownLinks = (node: Element): Element[] => [...node.querySelectorAll('a[href]')].filter((a) => !a.closest('[hidden], noscript'))

// app-sites::REQ-002/AC-02: a page reads the same after the site moved to a newer Astro. A line break written between text
// and an inline element is a space in the page, which the Astro the site was written for kept and the compiler of the newer
// one trims unless the site's configuration keeps the whitespace as written (compressHTML in astro.config.mjs). The
// sentences are the ones the old build delivered, spaces included: the one before the full stop of the English link is
// the link's own padding.
describe('the privacy pages keep the spaces written between text and inline elements', () => {
  test.each([
    { page: 'Chinese', component: ZhPrivacy, marker: '不会离开局域网', sentence: '这些信息仅用于发现与建立连接, 不会离开局域网,也不会被发送给我们。' },
    { page: 'English', component: EnPrivacy, marker: 'Reach us through', sentence: 'Questions? Reach us through GitHub Issues .' },
  ])('the $page page: a line break before an inline element reads as a space', async ({ component, marker, sentence }) => {
    const document = await openPage(component)
    const paragraph = [...document.querySelectorAll('p')].find((p) => p.textContent?.includes(marker))
    expect(paragraph, `a paragraph with ${marker}`).toBeDefined()
    expect(paragraph!.textContent!.replace(/\s+/g, ' ').trim()).toContain(sentence)
  })
})

// app-sites::REQ-004/AC-01: the screenshot and the icon change only by the pull request that the asset command of the app's
// repository (`pnpm site:assets` in aloong-planet/transfer) opens, and it writes these two files: public/screenshots/main.png
// and public/favicon.svg. A page that read another path would leave the command sending a file that nothing shows.
describe('the pages read the screenshot and the icon at the paths the asset command writes', () => {
  test.each([
    { page: 'Chinese landing page', component: ZhLanding },
    { page: 'English landing page', component: EnLanding },
  ])('the $page shows /screenshots/main.png', async ({ component }) => {
    const document = await openPage(component)
    expect([...document.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toContain('/screenshots/main.png')
  })

  test.each([
    { page: 'Chinese landing page', component: ZhLanding },
    { page: 'English landing page', component: EnLanding },
    { page: 'Chinese privacy page', component: ZhPrivacy },
    { page: 'English privacy page', component: EnPrivacy },
  ])('the $page names /favicon.svg as its icon', async ({ component }) => {
    const document = await openPage(component)
    expect(document.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/favicon.svg')
  })

  test.each(['screenshots/main.png', 'favicon.svg'])('the package has public/%s, the file the command writes', (path) => {
    expect(existsSync(fileURLToPath(new URL(`../public/${path}`, import.meta.url)))).toBe(true)
  })
})

describe('the download section as delivered', () => {
  test.each([
    {
      page: 'Chinese',
      component: ZhLanding,
      shown:
        '下载 Transfer macOS Apple 芯片 (Apple Silicon) 下载 GitHub Intel 芯片 下载 GitHub 通用版 (不确定就选这个) 下载 GitHub ' +
        'Windows 安装版 (Setup) 下载 GitHub 免安装版 (Portable) 下载 GitHub',
    },
    {
      page: 'English',
      component: EnLanding,
      shown:
        'Download Transfer macOS Apple Silicon Download GitHub Intel Download GitHub Universal (pick this if unsure) Download GitHub ' +
        'Windows Installer (Setup) Download GitHub Portable Download GitHub',
    },
  ])(
    'the $page landing page is in the waiting state: the five rows, no version, and buttons that lead to the releases if the script never runs (transfer-site::REQ-002/AC-04, transfer-site::REQ-002/AC-09, transfer-site::REQ-002/AC-10)',
    async ({ component, shown }) => {
      const document = await openPage(component)
      const section = document.querySelector('#download')!

      expect(words(visibleText(section))).toBe(shown)
      expect(rowLinks(section).map(([, href, target]) => [href, target])).toEqual(Array(10).fill([RELEASES_LATEST, '_blank']))
      // Nothing in the delivered section, hidden or not, names a version or points at a file
      expect(section.innerHTML).not.toMatch(/\d+\.\d+\.\d+/)
      expect(section.innerHTML).not.toContain('/releases/download/')
    },
  )

  test('the script, once it runs, changes nothing of it but where the download buttons lead: to this section, where the state then lands', async () => {
    const document = await openPage(EnLanding)
    const section = document.querySelector('#download')!
    const expected = (await openPage(EnLanding)).querySelector('#download')!
    for (const a of expected.querySelectorAll('[data-download-link="primary"]')) {
      a.setAttribute('href', '#download')
      a.removeAttribute('target')
      a.removeAttribute('rel')
    }
    void initDownload(document, () => new Promise(() => undefined))
    expect(section.outerHTML).toBe(expected.outerHTML)
  })
})

/** What the download host answers for a file it does not have: a 404 with an HTML page */
const NOT_FOUND_PAGE = '<!doctype html>\n<html lang="en"><head><title>Not Found</title></head><body></body></html>\n'
const POINTER_URL = 'https://dl.aloongplanet.com/latest.json'
const RELEASES_API = 'https://api.github.com/repos/aloong-planet/transfer/releases?per_page=100'
/** Where a page rendered in development, as these are, reads the download totals */
const STATISTICS_URL = '/__download-statistics'

/** The pointer as the release workflow writes it, for another version */
const pointerFor = (version: string): string => JSON.stringify(latestSample).replaceAll('1.2.3', version)

/** A network that answers each URL as given and fails any other; it records the URLs asked */
function network(answers: Record<string, [number, string]>): Fetch & { asked: string[] } {
  const asked: string[] = []
  const fetch: Fetch = (url) => {
    asked.push(url)
    const answer = answers[url]
    return answer ? Promise.resolve(new Response(answer[1], { status: answer[0] })) : Promise.reject(new TypeError('Failed to fetch'))
  }
  return Object.assign(fetch, { asked })
}

/** The links of the download section's rows as a visitor sees them: label, address and whether it opens a new tab */
const rowLinks = (section: Element): [string, string | null, string | null][] =>
  shownLinks(section).map((a) => [words(a.textContent ?? ''), a.getAttribute('href'), a.getAttribute('target')])

describe('the download section once a read has given a release', () => {
  test('the pointer names a version the build has never seen: that version and its files, from the download host and from GitHub (transfer-site::REQ-002/AC-01, transfer-site::REQ-002/AC-05)', async () => {
    const document = await openPage(EnLanding)
    const net = network({ [POINTER_URL]: [200, pointerFor('9.9.9')], [RELEASES_API]: [200, JSON.stringify(releasesSample)] })

    expect(await initDownload(document, net)).toEqual({ kind: 'r2', version: '9.9.9' })

    const section = document.querySelector('#download')!
    expect(words(visibleText(section))).toBe(
      'Download Transfer Current version: v9.9.9 ' +
        'macOS Apple Silicon Download GitHub Intel Download GitHub Universal (pick this if unsure) Download GitHub ' +
        'Windows Installer (Setup) Download GitHub Portable Download GitHub',
    )
    const download = 'https://dl.aloongplanet.com/releases/v9.9.9/'
    const github = 'https://github.com/aloong-planet/transfer/releases/download/v9.9.9/'
    const files = [
      'Transfer-9.9.9-mac-arm64.dmg',
      'Transfer-9.9.9-mac-x64.dmg',
      'Transfer-9.9.9-mac-universal.dmg',
      'Transfer-9.9.9-win-setup.exe',
      'Transfer-9.9.9-win-portable.exe',
    ]
    // The download host's file opens in place, GitHub's in a new tab
    expect(rowLinks(section)).toEqual(
      files.flatMap((file) => [
        ['Download', download + file, null],
        ['GitHub', github + file, '_blank'],
      ]),
    )
    // The pointer was enough: GitHub was never asked
    expect(net.asked).toEqual([POINTER_URL])
  })

  test('no pointer yet: the newest formal release on GitHub, each file with the one button to GitHub (transfer-site::REQ-002/AC-02)', async () => {
    const document = await openPage(EnLanding)
    const net = network({ [POINTER_URL]: [404, NOT_FOUND_PAGE], [RELEASES_API]: [200, JSON.stringify(releasesSample)] })

    expect(await initDownload(document, net)).toEqual({ kind: 'github', version: '1.2.3' })

    const section = document.querySelector('#download')!
    expect(words(visibleText(section))).toBe(
      'Download Transfer Current version: v1.2.3 ' +
        'macOS Apple Silicon Download Intel Download Universal (pick this if unsure) Download ' +
        'Windows Installer (Setup) Download Portable Download',
    )
    const github = 'https://github.com/aloong-planet/transfer/releases/download/v1.2.3/'
    expect(rowLinks(section)).toEqual(
      [
        'Transfer-1.2.3-mac-arm64.dmg',
        'Transfer-1.2.3-mac-x64.dmg',
        'Transfer-1.2.3-mac-universal.dmg',
        'Transfer-1.2.3-win-setup.exe',
        'Transfer-1.2.3-win-portable.exe',
      ].map((file) => ['Download', github + file, '_blank']),
    )
    // GitHub is asked only after the pointer has failed
    expect(net.asked).toEqual([POINTER_URL, RELEASES_API])
  })

  // Visitors a guess about where the visitor is would tell apart: a browser language and a time zone that agree on a
  // place, and that disagree (a VPN, a trip)
  const visitors = [
    { language: 'zh-CN', timeZone: 'Asia/Shanghai' },
    { language: 'en-US', timeZone: 'America/New_York' },
    { language: 'ja-JP', timeZone: 'Asia/Tokyo' },
    { language: 'zh-CN', timeZone: 'America/Los_Angeles' },
    { language: 'en-US', timeZone: 'Asia/Shanghai' },
  ]

  /** Runs `body` as a visitor whose browser says it speaks `language` and is in `timeZone` */
  async function asVisitor<T>({ language, timeZone }: (typeof visitors)[number], body: () => Promise<T>): Promise<T> {
    const zone = process.env.TZ
    vi.stubGlobal('navigator', { language, languages: [language] })
    process.env.TZ = timeZone
    try {
      return await body()
    } finally {
      vi.unstubAllGlobals()
      if (zone === undefined) delete process.env.TZ
      else process.env.TZ = zone
    }
  }

  test.each([
    ['R2', () => network({ [POINTER_URL]: [200, pointerFor('9.9.9')] }), 10],
    ['GitHub', () => network({ [POINTER_URL]: [404, NOT_FOUND_PAGE], [RELEASES_API]: [200, JSON.stringify(releasesSample)] }), 5],
  ])(
    'every visitor is offered the same sources, on the Chinese and the English page, in the %s state, and the page stays where it is (transfer-site::REQ-002/AC-06)',
    async (_, answers, linkCount) => {
      const offered: (string | null)[][][] = []
      for (const visitor of visitors) {
        for (const page of [ZhLanding, EnLanding]) {
          const document = await openPage(page)
          const address = document.location.href
          await asVisitor(visitor, () => initDownload(document, answers()))
          expect(document.location.href, `${visitor.language} in ${visitor.timeZone}: the address`).toBe(address)
          offered.push(rowLinks(document.querySelector('#download')!).map(([, href, target]) => [href, target]))
        }
      }
      expect(offered).toHaveLength(visitors.length * 2)
      expect(offered[0]).toHaveLength(linkCount)
      for (const each of offered) expect(each).toEqual(offered[0])
    },
  )

  test.each([
    { why: 'neither place can be read', page: 'English', component: EnLanding, shown: 'Download Transfer Download on GitHub', net: network({}) },
    {
      why: 'the pointer is not usable and GitHub has no formal release',
      page: 'Chinese',
      component: ZhLanding,
      shown: '下载 Transfer 前往 GitHub 下载',
      net: network({ [POINTER_URL]: [200, pointerFor('1.2')], [RELEASES_API]: [200, JSON.stringify(releasesSample.filter((r) => r.prerelease))] }),
    },
  ])('$why: the list state, its title and one button to GitHub, on the $page page (transfer-site::REQ-002/AC-03)', async ({ component, shown, net }) => {
    const document = await openPage(component)

    expect(await initDownload(document, net)).toEqual({ kind: 'list' })

    const section = document.querySelector('#download')!
    expect(words(visibleText(section))).toBe(shown)
    expect(rowLinks(section).map(([, href, target]) => [href, target])).toEqual([[RELEASES_LATEST, '_blank']])
    expect(net.asked).toEqual([POINTER_URL, RELEASES_API])
  })
})

// transfer-site::REQ-002/AC-08
describe('a click on a row’s download button before the state is decided', () => {
  const button = (document: Document, row: string, link = 'primary'): HTMLAnchorElement =>
    document.querySelector<HTMLAnchorElement>(`[data-download-row="${row}"] [data-download-link="${link}"]`) ?? expect.unreachable(`no ${link} button in ${row}`)

  test('a plain click waits, and any other click goes its normal way', async () => {
    const document = await openPage(EnLanding)
    void initDownload(document, () => new Promise(() => undefined), () => undefined)
    const held = (target: Element, init: MouseEventInit = {}): boolean => {
      // The normal way is a link's own; it is stopped at the window, past the page's handling, and only recorded
      let prevented = false
      const record = (event: Event): void => {
        prevented = event.defaultPrevented
        event.preventDefault()
      }
      const view = document.defaultView!
      view.addEventListener('click', record, { once: true })
      target.dispatchEvent(new view.MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
      return prevented
    }
    expect(held(button(document, 'mac-arm64'))).toBe(true)
    expect(held(button(document, 'win-portable'))).toBe(true)
    for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) expect(held(button(document, 'mac-arm64'), { [key]: true }), key).toBe(false)
    expect(held(button(document, 'mac-arm64'), { button: 1 }), 'the middle button').toBe(false)
    expect(held(button(document, 'mac-arm64', 'secondary'))).toBe(false)
  })

  const R2 = { [POINTER_URL]: [200, pointerFor('9.9.9')] } satisfies Parameters<typeof network>[0]
  const GITHUB = { [RELEASES_API]: [200, JSON.stringify(releasesSample)] } satisfies Parameters<typeof network>[0]
  const ON_R2 = 'https://dl.aloongplanet.com/releases/v9.9.9/'
  test.each<[string, string[], Parameters<typeof network>[0], string[]]>([
    ['the release on R2: that row’s file', ['win-setup'], R2, [`${ON_R2}Transfer-9.9.9-win-setup.exe`]],
    ['the release on GitHub: that row’s file there', ['mac-x64'], GITHUB, ['https://github.com/aloong-planet/transfer/releases/download/v1.2.3/Transfer-1.2.3-mac-x64.dmg']],
    ['neither place can be read: the releases on GitHub', ['mac-arm64'], {}, [RELEASES_LATEST]],
    ['one row, then another: only the file of the last', ['mac-arm64', 'mac-universal'], R2, [`${ON_R2}Transfer-9.9.9-mac-universal.dmg`]],
    ['no click: nothing opens', [], R2, []],
  ])('%s', async (_, rows, reads, expected) => {
    const document = await openPage(EnLanding)
    const opened: string[] = []
    const landing = initDownload(document, network(reads), (url) => void opened.push(url))
    for (const row of rows) {
      button(document, row).click()
      // The one button whose file is waited for, and no other, is marked busy
      expect([...document.querySelectorAll('[aria-busy]')].map((el) => [el.closest('[data-download-row]')?.getAttribute('data-download-row'), el.getAttribute('aria-busy')])).toEqual([[row, 'true']])
    }
    expect(opened).toEqual([])
    await landing
    expect(opened).toEqual(expected)
    // A download leaves the visitor on the page, so no button may stay busy
    expect(document.querySelectorAll('[aria-busy]')).toHaveLength(0)
  })
})

// transfer-site::REQ-002/AC-11
describe('the line with the download totals', () => {
  const totals = (summary: object): string => JSON.stringify({ schemaVersion: 1, updatedAt: '2026-12-28T01:00:01.364Z', summary })
  test.each<[string, string, Parameters<typeof network>[0], string]>([
    ['the totals are read', 'en', { [STATISTICS_URL]: [200, totals({ total: 975.79, macos: 626.18, windows: 349.61, sources: { github: 444, r2: 531.79 } })] }, 'Downloads so far: 975 · macOS 626 · Windows 349'],
    ['the totals are read', 'zh', { [STATISTICS_URL]: [200, totals({ total: 975.79, macos: 626.18, windows: 349.61, sources: { github: 444, r2: 531.79 } })] }, '当前已有 975 次下载 · macOS 626 · Windows 349'],
    ['the totals cannot be read', 'en', {}, ''],
    ['the totals do not add up', 'en', { [STATISTICS_URL]: [200, totals({ total: 975, macos: 1, windows: 2 })] }, ''],
  ])('%s (%s page): %#', async (_, locale, answers, expected) => {
    const document = await openPage(locale === 'zh' ? ZhLanding : EnLanding)
    const line = document.querySelector('[data-download-statistics]')!
    expect(words(visibleText(line))).toBe('')
    await showDownloadStatistics(document, network(answers))
    expect(words(visibleText(line))).toBe(expected)
  })
})

// Which parts of the download section a visitor gets a box for, on the page as `astro build` writes it. The delivered
// markup and the states both rely on `hidden`, and the buttons and the rows' grid set their own display, which the
// section's stylesheet has to override: a section that carries the right attributes but not the rule looks wrong
// while every attribute test above stays green. The Container renders no stylesheets, so these read the site as built
// once for the whole run (test/build-site.ts).
describe('the download section as the built page lays it out', () => {
  /** The built English landing page in a browser window that applies its stylesheets and runs none of its scripts */
  function openBuilt(width = 1280): Document {
    const builtSite = inject('builtSite')
    const html = readFileSync(join(builtSite, 'en', 'index.html'), 'utf8')
    const linked = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g)].map(([, href]) => readFileSync(join(builtSite, href), 'utf8'))
    const opened = new Window({ width, settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } })
    opened.document.write(html.replace(/<link rel="stylesheet"[^>]*>/g, ''))
    const stylesheet = opened.document.createElement('style')
    stylesheet.textContent = linked.join('\n')
    opened.document.head.appendChild(stylesheet)
    openWindows.push(opened)
    return opened.document as unknown as Document
  }

  /** Whether the element is laid out: neither it nor anything around it is `display: none` */
  function hasBox(element: Element): boolean {
    for (let node: Element | null = element; node; node = node.parentElement) {
      if (node.ownerDocument.defaultView!.getComputedStyle(node).display === 'none') return false
    }
    return true
  }

  /** Where the laid-out links among `selector` lead, and in which tab */
  const shownLinksIn = (document: Document, selector: string): (string | null)[][] =>
    [...document.querySelectorAll(selector)].filter(hasBox).map((a) => [a.getAttribute('href'), a.getAttribute('target')])
  const boxes = (document: Document, selector: string): boolean[] => [...document.querySelectorAll(selector)].map(hasBox)
  const five = (has: boolean): boolean[] => Array<boolean>(5).fill(has)

  const GITHUB = () => network({ [POINTER_URL]: [404, NOT_FOUND_PAGE], [RELEASES_API]: [200, JSON.stringify(releasesSample)] })
  const R2 = () => network({ [POINTER_URL]: [200, pointerFor('9.9.9')] })
  test.each([
    { state: 'as delivered, before any read', ac: 'transfer-site::REQ-002/AC-10', scripts: true, net: null, list: 0, line: true, version: false, rows: true, secondary: true },
    { state: 'without scripts, the list state', ac: 'transfer-site::REQ-002/AC-07', scripts: false, net: null, list: 1, line: false, version: false, rows: false, secondary: false },
    { state: 'the list state', ac: 'transfer-site::REQ-002/AC-03', scripts: true, net: () => network({}), list: 1, line: false, version: false, rows: false, secondary: false },
    { state: 'the GitHub state', ac: 'transfer-site::REQ-002/AC-02', scripts: true, net: GITHUB, list: 0, line: true, version: true, rows: true, secondary: false },
    { state: 'the R2 state', ac: 'transfer-site::REQ-002/AC-01', scripts: true, net: R2, list: 0, line: true, version: true, rows: true, secondary: true },
  ])('$state: only the parts that state shows have a box ($ac)', async ({ scripts, net, list, line, version, rows, secondary }) => {
    const document = openBuilt()
    // A browser that runs scripts shows nothing of a `noscript`, and applies none of its styles
    if (scripts) for (const el of document.querySelectorAll('noscript')) el.remove()
    if (net) await initDownload(document, net())

    expect({
      list: shownLinksIn(document, '.dl-list a'),
      line: boxes(document, '[data-download-version]'),
      // The totals have their own read, so whatever the state their line is there, empty (transfer-site::REQ-002/AC-11)
      totals: [...boxes(document, '[data-download-statistics]'), ...boxes(document, '[data-download-total]')],
      version: boxes(document, '[data-download-version-value]'),
      rows: boxes(document, '[data-download-rows]'),
      primary: boxes(document, '[data-download-link="primary"]'),
      secondary: boxes(document, '[data-download-link="secondary"]'),
    }).toEqual({
      list: Array(list).fill([RELEASES_LATEST, '_blank']),
      line: [line],
      totals: [scripts, false],
      version: [version],
      rows: [rows],
      primary: five(rows),
      secondary: five(secondary),
    })
  })

  // The totals' line is the longer one: on a phone it breaks into two
  test.each([
    { selector: '[data-download-version]', ac: 'transfer-site::REQ-002/AC-10', width: 400, lines: 1 },
    { selector: '[data-download-statistics]', ac: 'transfer-site::REQ-002/AC-11', width: 1280, lines: 1 },
    { selector: '[data-download-statistics]', ac: 'transfer-site::REQ-002/AC-11', width: 400, lines: 2 },
  ])('$selector holds the height of its text while it is empty, $lines line(s) in a window $width wide ($ac)', ({ selector, width, lines }) => {
    const document = openBuilt(width)
    const style = document.defaultView!.getComputedStyle(document.querySelector(selector)!)
    expect(parseFloat(style.minHeight) / parseFloat(style.fontSize)).toBeCloseTo(1.6 * lines, 2)
  })

  test('a held button is drawn dimmed (transfer-site::REQ-002/AC-08)', () => {
    const document = openBuilt()
    for (const el of document.querySelectorAll('noscript')) el.remove()
    const style = (selector: string) => document.defaultView!.getComputedStyle(document.querySelector(selector)!)
    const primary = document.querySelector('[data-download-link="primary"]')!
    expect(Number(style('[data-download-link="primary"]').opacity || 1)).toBe(1)
    primary.setAttribute('aria-busy', 'true')
    expect(Number(style('[data-download-link="primary"]').opacity)).toBeLessThan(1)
  })
})

// Keeping the visitor's place when a state lands after the page is shown (transfer-site failure A4). happy-dom has no
// layout, so the rectangles are stubbed: the header ends at 64, and the download section's bottom edge moves by `shift`
// once the version is shown (that is how the stub knows the state has landed). Not covered: that a real browser's
// layout moves the way the stub says it does.
describe('a state that lands after the page is shown', () => {
  const HEADER_BOTTOM = 64

  async function scrolledPage(sectionBottom: number, shift: number) {
    const document = await openPage(EnLanding)
    const landed = (): boolean => document.querySelector('[data-download-version-value]')!.textContent !== ''
    const rect = (top: number, bottom: number) => () => ({ top, bottom }) as DOMRect
    document.querySelector('header')!.getBoundingClientRect = rect(0, HEADER_BOTTOM)
    document.querySelector('#download')!.getBoundingClientRect = () =>
      ({ top: sectionBottom - 400, bottom: landed() ? sectionBottom + shift : sectionBottom }) as DOMRect
    const scrolls: unknown[] = []
    document.defaultView!.scrollBy = ((options: unknown) => void scrolls.push(options)) as typeof scrollBy
    await initDownload(document, network({ [POINTER_URL]: [200, pointerFor('9.9.9')] }))
    return scrolls
  }

  test.each([
    ['above the part of the page the visitor is looking at, and taller', 40, 30, [{ top: 30, behavior: 'instant' }]],
    ['above it, and shorter: the scroll goes the other way', 40, -25, [{ top: -25, behavior: 'instant' }]],
    ['hidden under the header, its bottom edge exactly on the header’s', HEADER_BOTTOM, 30, [{ top: 30, behavior: 'instant' }]],
    ['in view: it changes in place', HEADER_BOTTOM + 1, 30, []],
    ['above it, but moving nothing', 40, 0, []],
  ])('the download section %s', async (_, sectionBottom, shift, expected) => {
    expect(await scrolledPage(sectionBottom, shift)).toEqual(expected)
  })
})
