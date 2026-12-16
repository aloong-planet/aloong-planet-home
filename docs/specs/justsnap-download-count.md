# JustSnap's download count

> Related: [ADR-0002](../adr/0002-justsnap-count-includes-updates.md) (JustSnap's count includes updates) ·
> Agentshed's [download count][ag-download-count] (the collection, the statistics file and the run record both counts
> share) · [JustSnap's site](justsnap-site.md) (where the count is shown, justsnap-site::REQ-011) ·
> JustSnap's [release-mirror][js-release-mirror] (the releases, the release bucket and the download host)

## Problem Statement

JustSnap's page offers its disk image from the download host and from GitHub, and installed copies update from the
download host. GitHub counts only the downloads of its own release assets, and the download host's traffic is kept for a
limited time only, so no single place says how often JustSnap has been downloaded, and what is not counted in time is
lost.

## Solution

JustSnap has a download count of its own, collected the way Agentshed's is: a Cloudflare Worker adds up JustSnap's
downloads from GitHub and from the download host on a schedule and publishes them in a statistics file on the download
host, which JustSnap's site reads. A watchdog in this repository fails, so that GitHub notifies, when the file stops
being brought up to date.

## Functional Requirements

### justsnap-download-count::REQ-001 What the count counts

“JustSnap's” below replaces “Agentshed's” in the requirement cited: the releases of `aloong-planet/justsnap`, the disk
images named `JustSnap-<version>-mac-<arch>.dmg`, and the download host `dl.justsnap.aloongplanet.com`.

- justsnap-download-count::REQ-001/AC-01: The count is the sum [download-count::REQ-011/AC-02][ag-download-count] defines,
  of JustSnap's disk images. The Sparkle appcast, on GitHub and on the download host, counts for nothing.
- justsnap-download-count::REQ-001/AC-02: An installed JustSnap that updates itself downloads the disk image from the
  download host, and that download counts like a visitor's.
- justsnap-download-count::REQ-001/AC-03: [download-count::REQ-011/AC-03][ag-download-count] holds for JustSnap's count:
  it never goes down.
- justsnap-download-count::REQ-001/AC-04: [download-count::REQ-011/AC-04][ag-download-count] holds for JustSnap's count:
  it is brought up to date every hour and published as `stats/downloads.json` on JustSnap's download host.

### justsnap-download-count::REQ-002 The two counts are separate

- justsnap-download-count::REQ-002/AC-01: Each app's count has its own Worker, statistics file, run record and cursor, in
  that app's release bucket. A run of one that fails leaves the other's count as it is.
- justsnap-download-count::REQ-002/AC-02: A run counts only the disk images of the app its Worker is set to: another
  app's in GitHub's answer or in the bucket counts for nothing, and a statistics file that holds one is not one the run
  can take ([Failure G1][ag-download-count]).

### justsnap-download-count::REQ-003 The watchdog

- justsnap-download-count::REQ-003/AC-01: A scheduled workflow of this repository, which holds no secret, reads
  JustSnap's statistics file through the download host and fails its run, so that GitHub notifies, in every case
  [Failure G8][ag-download-count] lists for Agentshed's file.
- justsnap-download-count::REQ-003/AC-02: A failed run shows the run record's newest 24 entries, oldest first, each as one
  line of JSON; when the run record cannot be read, one line says why instead.

## Constraints

### justsnap-download-count::CON-001 What the collection may cost (direct acceptance)

Applies to: JustSnap's collection and every Cloudflare resource it uses, under
[download-count::CON-004][ag-download-count].

## Failure modes and boundaries

[Failures G1 to G6, G9 and G10][ag-download-count] of Agentshed's count hold for JustSnap's. The ones below are JustSnap's
own.

- A1 The Worker is not told which app it counts, or is given a `PRODUCT_NAME` that does not fit its type (Implementation
  Decisions) → the run fails before any read, writes no statistics file, and records why in the run record.
- A2 Before the Worker's first successful run there is no statistics file → the watchdog fails, and the site's line stays
  empty (justsnap-site::REQ-011/AC-02).
- A3 The first run starts at the oldest full hour the analytics hold → the traffic the download host served before that
  hour is never counted.
- A4 The run record's entries are external data in the watchdog's log ([Failure E4][ag-download-count]): no text in them is
  read as a workflow command.

## Implementation Decisions

- **The Worker** is the one Agentshed's count runs, deployed a second time for JustSnap by aloong-planet/infra from the
  same two modules. What differs between the two is the settings each is bound to:

| Setting | Type | Meaning |
|---|---|---|
| `PRODUCT_NAME` | string, letters and digits, starting with a letter | The name the app's disk images start with: `JustSnap`, or `Agentshed`. In lowercase, followed by `-download-count`, it is the User-Agent GitHub is read with |
| `GITHUB_REPOSITORY` | string | The repository whose releases are counted: `aloong-planet/justsnap` |
| `DOWNLOAD_HOST` | string, a URL | The download host whose traffic is counted: `https://dl.justsnap.aloongplanet.com` |
| `BUCKET` | R2 binding | The app's release bucket, where the statistics file and the run record are |

> Pending: JustSnap's Worker is deployed.

- **The statistics file and the run record** have the fields and types of the tables in
  [Agentshed's download count][ag-download-count], “The statistics file” and “The run record”, with JustSnap's disk images
  in them. No run of JustSnap's writes or reads a shadow file.

## Out of Scope

- Telling a visitor's download from an update's: the count is one figure of both (ADR-0002).
- Leaving out the project's own downloads, such as the release mirror's: they count like anyone's, as Agentshed's do
  ([Failure G6][ag-download-count]).
- Counting people rather than downloads.
- A count for Transfer: its site has its own collection.

[ag-download-count]: https://github.com/aloong-planet/agentshed/blob/main/docs/specs/download-count.md
[js-release-mirror]: https://github.com/aloong-planet/justsnap/blob/main/docs/specs/release-mirror.md
