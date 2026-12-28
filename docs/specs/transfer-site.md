# Transfer's site

> Related: [ADR-0001](../adr/0001-app-websites-in-this-repository.md) · [app-sites](app-sites.md) ·
> Transfer's [landing-page-deploy][tr-landing-page-deploy] (the same page built for two hosts)

## Problem Statement
A visitor on Transfer's website has no way to reach the author's homepage, where the author's other apps and tools are listed. Visitors also open the website on narrow phones, where a page wider than the screen has to be scrolled sideways. Releases follow one another, and a visitor who wants to download Transfer has to be offered the current formal release each time, without anyone editing the website.

## Solution
The header's left end reads "aloong planet / Transfer", and "aloong planet" opens the homepage. Every page fits the width of a phone's screen. The download section offers the current formal release, read in the visitor's browser when the page opens, so publishing a release needs no website change. Until that read answers, the section already lists the files to download, without a version.

## Functional Requirements

### transfer-site::REQ-001 Back to the aloong planet homepage

- transfer-site::REQ-001/AC-01: On every page of the website (the landing page and the privacy page, in both languages), the header's left end shows, in order, "aloong planet", the separator "/" and the brand (icon and name). "aloong planet" is a link that opens the homepage in the page's language, in the current tab: `https://aloongplanet.com/` from the Chinese pages and `https://aloongplanet.com/en/` from the English pages. The "/" is not a link and assistive technology does not read it; the brand keeps its link to the page's own home. Both languages show "aloong planet", untranslated.
- transfer-site::REQ-001/AC-02: "aloong planet" and "/" take the size and grey of the header's navigation links, with 10px between each of the three ("aloong planet", "/", the brand); in the narrow window of transfer-site::REQ-001/AC-03, "aloong planet" and "/" are 4px apart. Hovering "aloong planet" turns it the navigation links' hover colour, without an underline.
- transfer-site::REQ-001/AC-03: In a window 400px wide or narrower, "aloong planet /" shrinks to 11px, with a line height 1.3 times that size, on its own line 1px above the brand's line; the header keeps its height and the language switch stays at the right.

### transfer-site::REQ-002 Which download the section offers

- transfer-site::REQ-002/AC-01: **R2 state.** When the visitor's browser reads a usable latest-release pointer (see Implementation Decisions), the download section shows the version line ("Current version", then `v` and the pointer's version) and five rows: macOS for Apple Silicon, for Intel and Universal; Windows installer and portable. Each row has two buttons: the file on the download host, which downloads in place, and the same file on GitHub, which opens in a new tab.
- transfer-site::REQ-002/AC-02: **GitHub state.** When the pointer gives no usable release and GitHub gives one (see Implementation Decisions), the section shows the version line with that release's version and the same five rows, each with one button: the file on GitHub, which opens in a new tab.
- transfer-site::REQ-002/AC-03: **List state.** When neither gives a usable release, the section shows no version line and no rows, only one button, "Download on GitHub" ("前往 GitHub 下载" on the Chinese page), which opens `https://github.com/aloong-planet/transfer/releases/latest` in a new tab.
- transfer-site::REQ-002/AC-04: The section is in the waiting state as delivered, and stays in it until the reads have decided one of the states above.
- transfer-site::REQ-002/AC-05: Publishing a release, of any version, needs no edit to or redeploy of the website: the version and every file link the section shows come from the reads.
- transfer-site::REQ-002/AC-06: Which sources the section shows depends only on its state. The page never chooses or hides a source, and never redirects, by where it guesses the visitor to be (browser language, time zone or the like); the Chinese page and the English page offer the same sources in each state.
- transfer-site::REQ-002/AC-07: For a visitor who does not run scripts, the section is in the list state.
- transfer-site::REQ-002/AC-08: In the waiting state a plain click on a row's Download button is held: the button dims, and once the state is decided the page opens, in the same tab, what that row's button then leads to; in the list state, that is the address of transfer-site::REQ-002/AC-03. A click on another row's button takes the place of the one held before. A click with a modifier key or another mouse button is not held and follows the button's address, this page's download section.
- transfer-site::REQ-002/AC-09: Until the page's script runs, and when it never does, the Download buttons of the waiting state lead to the address of transfer-site::REQ-002/AC-03, in a new tab.
- transfer-site::REQ-002/AC-10: **Waiting state.** The section shows the five rows of transfer-site::REQ-002/AC-01, each with its two buttons, Download and GitHub, the latter opening the address of transfer-site::REQ-002/AC-03 in a new tab. The version line is empty with its space held. When the R2 state replaces it, nothing moves or changes size.
- transfer-site::REQ-002/AC-11: The line with the download totals ("Downloads so far", "当前已有 N 次下载" on the Chinese page), above the rows, is empty with its space held until the totals are read, and stays empty when they cannot be. When its text appears, nothing else on the page moves or changes size in a window 320px wide or wider. For a visitor who does not run scripts the line takes no space.

## Quality Requirements

### transfer-site::QR-001 Narrow windows

Applies to: every page of the website (the landing page and the privacy page), in both languages, and the landing page's download section in each state of transfer-site::REQ-002.

- transfer-site::QR-001/AC-01: [app-sites::QR-001/AC-01](app-sites.md) holds for the landing page's download section in each state of transfer-site::REQ-002 too.
- transfer-site::QR-001/AC-02: In a window 320px wide or wider, the text and icon of each of the landing page's feature cards show whole and inside their card, and no card overlaps another.

## Failure modes and boundaries
- The mainland copy ([landing-page-deploy][tr-landing-page-deploy]) shows the same links back to the homepage (transfer-site::REQ-001/AC-01).

**Deciding the download**

- A1 The pointer cannot be read or is not usable (see Latest-release pointer under Implementation Decisions) → the page reads GitHub (transfer-site::REQ-002/AC-02). A usable pointer wins over GitHub, including when GitHub has a newer release. The page never guesses a version.
- A2 GitHub gives no usable release (see GitHub read under Implementation Decisions) → the list state (transfer-site::REQ-002/AC-03). An older release is not offered in its place.
- A3 A release is being published: the pointer is updated only after the release's files are on the download host, so until then the page offers the previous release (transfer-site::REQ-002/AC-01).
- A4 A read finishes after the page is shown → the state replaces the waiting state in place. When the download section is above the part of the page the visitor is looking at (a section hidden under the header counts as above), the page scrolls by as much as the change moved the content below it, so what the visitor is looking at does not move; when the section is in view, it changes in place.
- E1 The pointer and GitHub's answer are outside data. Only a validated version reaches the page, as text and in links whose hosts and paths the page fixes; no name, URL or release note from an answer is ever shown or linked.

## Implementation Decisions

- **Release files.** The release build names a version's five files `Transfer-<version>-mac-arm64.dmg`, `Transfer-<version>-mac-x64.dmg`, `Transfer-<version>-mac-universal.dmg`, `Transfer-<version>-win-setup.exe` and `Transfer-<version>-win-portable.exe`. A file counts only under exactly that name.
- **Latest-release pointer.** `https://dl.aloongplanet.com/latest.json`, written by the release workflow of `aloong-planet/transfer` as `{ version, releasedAt, files: [{ name, size, os, arch, variant? }] }`. It is usable only when it answers 200 with a JSON object whose `version` is `major.minor.patch` digits with no suffix and whose `files` array has an entry for each of the five names of that version; entries and fields beyond those are ignored. Otherwise the whole pointer is unusable.
- **GitHub read.** One unauthenticated request to the public releases list of `aloong-planet/transfer`, asking for the first hundred. A release counts when it is published (not a draft), is not a pre-release and has a tag of `v` followed by `major.minor.patch`. The newest counting release by publish date, whatever order the list comes in, is the one considered; it is usable only when each of the five names matches an asset whose upload has finished.
- **Reads.** Both reads give up after five seconds and add no request header that would need a CORS preflight.
- **Links.** A file on the download host is `https://dl.aloongplanet.com/releases/v<version>/<name>`; on GitHub it is `https://github.com/aloong-planet/transfer/releases/download/v<version>/<name>`.

## Out of Scope
- A homepage address of its own for the mainland copy: the mainland copy gets no special handling here.
- The homepage's Apps and Agents menus in the header: the header only links back to the homepage (transfer-site::REQ-001).

[tr-landing-page-deploy]: https://github.com/aloong-planet/transfer/blob/master/docs/specs/landing-page-deploy.md
