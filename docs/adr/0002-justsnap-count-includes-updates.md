# ADR-0002: JustSnap's download count includes the downloads installed copies make to update themselves

- Status: Accepted (2026-12-16)

## Context

JustSnap's page shows how often JustSnap has been downloaded, with its own count collected the way Agentshed's is
(justsnap-download-count). An installed JustSnap updates by downloading the same disk image, from the same address on the
download host, as a visitor of the page does, while Agentshed's updates are other files, which its count leaves out. The
statistics file keeps only the bytes served for each disk image, and Cloudflare keeps the requests behind them for a
limited time.

## Options

1. **Count every download of the disk image, an update's included** — chosen.
2. Leave updates out by their User-Agent, in which Sparkle names itself — rejected: the owner chose to count updates as
   well. It would have made the figure mean what Agentshed's does, as long as Sparkle kept its User-Agent.

## Decision

We adopt **option 1**. A download of JustSnap's disk image counts whether a visitor or an installed copy made it, and
nothing in the collection looks at the User-Agent.

## Consequences

- Positive: the count needs nothing from the updater, so a change in how Sparkle names itself cannot change the figure.
- Negative: every release adds a download for each installed copy that updates, so the figure grows with releases as well
  as with new users and cannot be read as a number of installs.
- Negative: the figures on JustSnap's and Agentshed's pages do not mean the same thing, and neither page says so.
- Negative: the choice cannot be undone for what is already counted: the statistics file does not say which bytes were
  updates, and the requests that could tell are gone once the analytics drop them.
- Neutral: the release mirror's own downloads count too, as they do in Agentshed's count.

## Sources

The owner's decision of 2026-12-16, in translation from Chinese, between leaving updates out and counting them: "Updates
count too." JustSnap's appcast names the page's own disk image as its enclosure
(<https://dl.justsnap.aloongplanet.com/appcast/appcast-arm64.xml>, 2026-12-16). Sparkle 2.9.6 downloads it with the
User-Agent `<app>/<version> Sparkle/<version>` (its source, `SPUUserAgent+Private.m` and `SPUDownloadDriver.m`). Agentshed's
choice to leave updates out: its
[ADR-0055](https://github.com/aloong-planet/agentshed/blob/main/docs/adr/0055-download-count.md), option 2. Cloudflare's
adaptive datasets "retain at least 31 days of data on every plan"
(<https://developers.cloudflare.com/analytics/graphql-api/limits/>, 2026-12-16).
