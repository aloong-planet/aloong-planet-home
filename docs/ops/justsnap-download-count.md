# JustSnap's download count

JustSnap's own values and steps for its download count. What the count is: the
[spec](../specs/justsnap-download-count.md). It is collected by the same Worker code as Agentshed's, so what a run does,
what its failures mean, how the Worker is changed and how a stalled count resumes are in
[Agentshed's runbook][ag-runbook], read with the values below in place of Agentshed's.

## What exists, and where it is managed

> Pending: infra's `workers` and `apps` stacks hold JustSnap's Worker and its analytics token. Until they do, there is no
> statistics file and no run record, and the watchdog fails every hour with HTTP 404.

| What | Value |
|---|---|
| Worker | `justsnap-download-count`, run every hour by a Cron Trigger, deployed by the `workers` stack of [`aloong-planet/infra`](https://github.com/aloong-planet/infra) from the commit of this repository it pins. It is a Worker of its own beside Agentshed's, with the same two modules |
| What tells it from Agentshed's | `PRODUCT_NAME` `JustSnap`, `GITHUB_REPOSITORY` `aloong-planet/justsnap`, `DOWNLOAD_HOST` `https://dl.justsnap.aloongplanet.com`, and `BUCKET`, JustSnap's release bucket |
| Statistics file | `stats/downloads.json` in that bucket, written by the Worker alone, served at <https://dl.justsnap.aloongplanet.com/stats/downloads.json> |
| Run record | `stats/worker-runs.json` beside it: the Worker's newest 336 runs |
| Watchdog | `.github/workflows/justsnap-download-count.yml`, "JustSnap download count": every hour at minute 47, and by hand. It runs `workers/download-count/scripts/download-count-watchdog.mjs`, holds no secret and writes nothing |
| Analytics token | `justsnap-download-count`, managed in infra's `apps` stack like Agentshed's |
| GitHub token | The one Agentshed's Worker reads public releases with, `RELEASES_READ_TOKEN` (infra's [`docs/ops/releases-read-token.md`](https://github.com/aloong-planet/infra/blob/main/docs/ops/releases-read-token.md)) |

To read the newest runs:

```sh
curl -sS https://dl.justsnap.aloongplanet.com/stats/worker-runs.json | jq -c '.runs[-24:][]'
```

## When the watchdog fails

The run's log opens with the error, then prints the run record's newest 24 entries, oldest first. The errors are those
Agentshed's watchdog prints, and [its section of the same name][ag-runbook] says what each one asks for. Two things are
JustSnap's own:

- **"… answered HTTP 404"** before the Worker's first successful run: there is no file yet. Look at the run record's
  entries, or, when there is no run record either, at the last apply of infra's `workers` stack. Once a run has
  succeeded, a 404 means the file is gone: find out why before the Worker's next run, which would start the count over.
- **A `failure` that names `PRODUCT_NAME` or a product name** in the run record: the Worker is not told which app it
  counts, or is given a name that is not a letter followed by letters and digits. Infra's `workers` stack binds it.

To run the watchdog by hand:

```sh
gh workflow run justsnap-download-count.yml -R aloong-planet/aloong-planet-home
```

GitHub disables a public repository's scheduled workflows after 60 days without activity in it. The count goes on, but
nothing watches it. To turn the watchdog on again:

```sh
gh workflow enable justsnap-download-count.yml -R aloong-planet/aloong-planet-home
```

[ag-runbook]: https://github.com/aloong-planet/agentshed/blob/main/docs/ops/download-count.md
