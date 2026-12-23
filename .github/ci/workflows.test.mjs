// The links between this repository's workflow files that no run reports when they break: a job the gate does
// not wait on, a Deploy trigger that names no workflow, and a pnpm --filter command that names no package or
// script (pnpm answers a filter that matches nothing with success). Run: node --test .github/ci/*.test.mjs
// Gap: that GitHub reports the machines of a matrix job to the gate as one failed job when any of them fails shows only on
// the hosted runner; the gate's own answer to a failed job is tested in ci-routing.test.mjs.
// Gap: Deploy's jobs run only on the hosted runner, from the default branch's copy of deploy.yml. The text of what
// guards each job is pinned below; that GitHub evaluates it as written, and the credential step with the secret itself,
// show only in the Deploy run of the first push to main after a change to deploy.yml. A push never takes the false
// branch of a guard, so a guard that is gone would not show there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readConfig } from './ci-scope.mjs'

const read = (name) => readFileSync(new URL(`../workflows/${name}`, import.meta.url), 'utf8')
const ci = read('ci.yml')
const deploy = read('deploy.yml')

// The ids of the jobs under the top-level `jobs:` key, and each job's own lines
function jobs(text) {
  const lines = text.slice(text.search(/^jobs:$/m)).split('\n').slice(1)
  const found = new Map()
  let current = null
  for (const line of lines) {
    if (/^\S/.test(line)) break
    const id = line.match(/^ {2}([A-Za-z0-9_-]+):\s*$/)
    if (id) found.set((current = id[1]), [])
    else if (current) found.get(current).push(line)
  }
  return found
}

test('the CI gate waits on every other job of the CI workflow', () => {
  const all = jobs(ci)
  assert.ok(all.size > 1)
  const needs = all.get('ci-gate').map((line) => line.match(/^ {4}needs: \[(.*)\]\s*$/)).find(Boolean)
  assert.ok(needs, 'ci-gate has a one-line needs list')
  const listed = needs[1].split(',').map((id) => id.trim())
  assert.deepEqual([...listed].sort(), [...all.keys()].filter((id) => id !== 'ci-gate').sort())
})

test('Deploy is triggered by the CI workflow, by its name', () => {
  const name = ci.match(/^name: (.+)$/m)[1].trim()
  const triggers = deploy.match(/^ {4}workflows: \[(.*)\]\s*$/m)
  assert.ok(triggers, 'deploy.yml has a one-line workflow_run workflows list')
  assert.deepEqual(triggers[1].split(',').map((n) => n.trim()), [name])
})

// The workspace packages under apps/, packages/ and workers/ (pnpm-workspace.yaml), by the name pnpm --filter takes, with
// their scripts
function workspacePackages() {
  const found = new Map()
  for (const group of ['apps', 'packages', 'workers']) {
    const dir = new URL(`../../${group}/`, import.meta.url)
    for (const entry of existsSync(dir) ? readdirSync(dir) : []) {
      const manifest = new URL(`${entry}/package.json`, dir)
      if (!existsSync(manifest)) continue
      const { name, scripts = {} } = JSON.parse(readFileSync(manifest, 'utf8'))
      found.set(name, Object.keys(scripts))
    }
  }
  return found
}

// A YAML comment runs from a # at the start of a line or after whitespace to the end of the line; a step that is
// commented out does not run, so it must not count as present
const withoutComments = (text) => text.replace(/(^|\s)#.*$/gm, '$1')

// Each `pnpm --filter <package> run <script>` of a text that is not in a comment, as [package, script]
const filterCommands = (text) => [...withoutComments(text).matchAll(/pnpm --filter (\S+) run (\S+)/g)].map(([, name, script]) => [name, script])

test('a commented-out pnpm --filter command is not a command of the workflow', () => {
  assert.deepEqual(filterCommands('      - run: pnpm --filter a run b'), [['a', 'b']])
  assert.deepEqual(filterCommands('      # - run: pnpm --filter a run b'), [])
  assert.deepEqual(filterCommands('      - run: pnpm --filter a run b # pnpm --filter c run d'), [['a', 'b']])
})

test('the pnpm --filter commands of the workflows name a workspace package and a script it has', () => {
  const packages = workspacePackages()
  const checks = filterCommands(jobs(ci).get('home-checks').join('\n'))
  const release = filterCommands(deploy)
  // The commands must exist at all: a workflow that stopped running them would otherwise pass this test
  for (const script of ['typecheck', 'test', 'build']) {
    assert.ok(checks.some(([name, s]) => name === '@aloong-planet/home' && s === script), `home-checks runs ${script} of @aloong-planet/home`)
  }
  for (const site of ['home', 'agentshed', 'justsnap', 'transfer']) {
    assert.ok(release.some(([name, script]) => name === `@aloong-planet/${site}` && script === 'cf:deploy'), `Deploy runs cf:deploy of @aloong-planet/${site}`)
  }
  for (const [name, script] of [...filterCommands(ci), ...release]) {
    assert.ok(packages.has(name), `${name} is no package of apps/, packages/ or workers/`)
    assert.ok(packages.get(name).includes(script), `${name} has no script ${script}`)
  }
})

// Two jobs of one workflow in one concurrency group: when a newer run's jobs wait behind a running one, GitHub cancels
// the pending job of the older run, and with a shared group that is its sibling's pending job too, so a site would miss
// its deploy. Each deploy job has its own group, and none cancels a deploy that is running.
test('each Deploy job has its own concurrency group and does not cancel a running deploy', () => {
  const all = jobs(deploy)
  assert.ok(all.size > 1)
  const groups = [...all].map(([id, lines]) => {
    const text = lines.join('\n')
    assert.match(text, /^ {6}cancel-in-progress: false\s*$/m, `${id} lets a running deploy finish`)
    const group = text.match(/^ {6}group: (\S+)\s*$/m)
    assert.ok(group, `${id} has a concurrency group`)
    return group[1]
  })
  assert.equal(new Set(groups).size, groups.length, `the jobs share a concurrency group: ${groups}`)
})

// What guards a Deploy job, for each job of deploy.yml. A pull request from a fork whose branch is named main also
// completes a CI run on `branches: [main]`, and the job holds the Cloudflare token, so the condition must name the
// event and the repository; the job builds the revision CI checked, and does not upload while a newer one is the tip.
test('each Deploy job runs for a successful push to this repository, builds the checked revision, and uploads only while it is the tip of main', () => {
  const all = jobs(deploy)
  assert.ok(all.size > 1)
  for (const [id, lines] of all) {
    const text = lines.join('\n')
    const condition = text.match(/^ {4}if: >-\n((?: {6}\S.*\n)+)/m)?.[1] ?? assert.fail(`${id} has no multi-line if`)
    for (const clause of [
      "github.event.workflow_run.conclusion == 'success'",
      "github.event.workflow_run.event == 'push'",
      'github.event.workflow_run.head_repository.full_name == github.repository'
    ]) {
      assert.ok(condition.includes(clause), `${id}: the condition lacks ${clause}`)
    }
    assert.match(text, /uses: actions\/checkout@\S+.*\n {8}with:\n {10}ref: \$\{\{ github\.event\.workflow_run\.head_sha \}\}\s*\n/, `${id} checks out the checked revision`)
    const superseded = text.search(/^ {8}run: \|\n {10}git fetch origin main\n {10}test "\$\(git rev-parse origin\/main\)" = "\$CHECKED_SHA"\s*$/m)
    assert.ok(superseded > 0, `${id} compares origin/main with the checked revision`)
    assert.match(text, /^ {6}- name: Reject superseded revisions\n {8}env:\n {10}CHECKED_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}\n/m, `${id} gives the superseded-revision step the checked revision`)
    const upload = text.search(/^ {8}run: pnpm --filter \S+ run cf:deploy\s*$/m)
    assert.ok(upload > superseded, `${id} uploads only after the superseded-revision step`)
  }
})

// Its commands, in order. The browser is installed with `exec`, which the test above does not see, and pnpm answers a
// filter that matches nothing with success for exec as well; the check itself fails on a missing browser, but a
// workflow that lost the install step would then fail late and obscurely, so the steps are pinned here.
// A browser or a page that never answers must end the job at its own limit; without one a job runs for GitHub's default
// of six hours, and the gate, which waits on it, with it.
test('width-check ends at a time limit of 15 minutes', () => {
  assert.match(jobs(ci).get('width-check').join('\n'), /^ {4}timeout-minutes: 15\s*$/m)
})

// The `run:` commands of a job, in order, with the commented-out ones left out
const runCommands = (id) => withoutComments(jobs(ci).get(id).join('\n'))
  .split('\n')
  .map((line) => line.match(/^\s+- run: (.+?)\s*$/)?.[1])
  .filter(Boolean)

test('width-check installs the browser, then runs the check of @aloong-planet/site-check', () => {
  assert.deepEqual(runCommands('width-check'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/site-check exec playwright install --with-deps --only-shell chromium',
    'pnpm --filter @aloong-planet/site-check run check'
  ])
})

// The package's tests open pages in a browser too, so they end at the width check's limit
test('site-check-tests ends at a time limit of 15 minutes', () => {
  assert.match(jobs(ci).get('site-check-tests').join('\n'), /^ {4}timeout-minutes: 15\s*$/m)
})

test('site-check-tests installs the browser, then runs the tests of @aloong-planet/site-check', () => {
  assert.deepEqual(runCommands('site-check-tests'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/site-check exec playwright install --with-deps --only-shell chromium',
    'pnpm --filter @aloong-planet/site-check run test'
  ])
})

test('a machine of site-check-tests that fails does not stop the others', () => {
  assert.match(jobs(ci).get('site-check-tests').join('\n'), /^ {6}fail-fast: false\s*$/m)
})

// agentshed-checks runs a browser through the package's own tests, so a page that never answers must end the job at its
// own limit too
test('agentshed-checks ends at a time limit of 15 minutes', () => {
  assert.match(jobs(ci).get('agentshed-checks').join('\n'), /^ {4}timeout-minutes: 15\s*$/m)
})

// The package's tests build the site themselves (test/build-site.ts), so no build step comes before them
test('agentshed-checks installs the browser, then runs the type check, the lint, the lint rule test and the tests of @aloong-planet/agentshed', () => {
  assert.deepEqual(runCommands('agentshed-checks'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/agentshed exec playwright install --with-deps --only-shell chromium',
    'pnpm --filter @aloong-planet/agentshed run check',
    'pnpm --filter @aloong-planet/agentshed run lint',
    'pnpm --filter @aloong-planet/agentshed run test:lint-rule',
    'pnpm --filter @aloong-planet/agentshed run test'
  ])
})

// justsnap-checks runs no browser (the site's tests are unit tests and a build read by jsdom; the page's width is the
// width check's), so its limit is the homepage job's, not the browser jobs'
test('justsnap-checks ends at a time limit of 10 minutes', () => {
  assert.match(jobs(ci).get('justsnap-checks').join('\n'), /^ {4}timeout-minutes: 10\s*$/m)
})

// The package's tests build the site themselves (test/build-site.ts), so no build step comes before them, and no
// browser is installed
test('justsnap-checks runs the type check and the tests of @aloong-planet/justsnap', () => {
  assert.deepEqual(runCommands('justsnap-checks'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/justsnap run check',
    'pnpm --filter @aloong-planet/justsnap run test'
  ])
})

// transfer-checks runs no browser either (the site's tests are unit tests and a build read by happy-dom or jsdom; the page's
// width is the width check's), so its limit is JustSnap's
test('transfer-checks ends at a time limit of 10 minutes', () => {
  assert.match(jobs(ci).get('transfer-checks').join('\n'), /^ {4}timeout-minutes: 10\s*$/m)
})

// The package's tests build the site themselves (test/build-site.ts), so no build step comes before them, and no
// browser is installed. The type check is the one the ticket's acceptance names: the gate must route apps/transfer to it
test('transfer-checks runs the type check and the tests of @aloong-planet/transfer', () => {
  assert.deepEqual(runCommands('transfer-checks'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/transfer run check',
    'pnpm --filter @aloong-planet/transfer run test'
  ])
})

// site-kit-checks runs no browser either: the package's tests render the icon component and read stylesheets as files, so
// its limit is JustSnap's
test('site-kit-checks ends at a time limit of 10 minutes', () => {
  assert.match(jobs(ci).get('site-kit-checks').join('\n'), /^ {4}timeout-minutes: 10\s*$/m)
})

// The type check is the only check of the shared component's own code: each site's type check stops at the import
test('site-kit-checks runs the type check and the tests of @aloong-planet/site-kit', () => {
  assert.deepEqual(runCommands('site-kit-checks'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/site-kit run check',
    'pnpm --filter @aloong-planet/site-kit run test'
  ])
})

// pages-deploy-checks runs no browser and builds no site: the package's tests replace the process boundary of the deploy
// command, so its limit is JustSnap's
test('pages-deploy-checks ends at a time limit of 10 minutes', () => {
  assert.match(jobs(ci).get('pages-deploy-checks').join('\n'), /^ {4}timeout-minutes: 10\s*$/m)
})

// The type check is the only check of the command's own code: the tests of each site that deploys with it reach it through a spawned process
test('pages-deploy-checks runs the type check and the tests of @aloong-planet/pages-deploy', () => {
  assert.deepEqual(runCommands('pages-deploy-checks'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/pages-deploy run check',
    'pnpm --filter @aloong-planet/pages-deploy run test'
  ])
})

// download-count-checks runs no browser and builds no site: the Worker's tests call its handlers in the test process, with
// stand-ins for GitHub, the analytics and the bucket, so its limit is JustSnap's
test('download-count-checks ends at a time limit of 10 minutes', () => {
  assert.match(jobs(ci).get('download-count-checks').join('\n'), /^ {4}timeout-minutes: 10\s*$/m)
})

// The lint is the only static check of the Worker's code: its modules are JavaScript, which no type check reads
test('download-count-checks runs the lint and the tests of @aloong-planet/download-count', () => {
  assert.deepEqual(runCommands('download-count-checks'), [
    'pnpm install --frozen-lockfile',
    'pnpm --filter @aloong-planet/download-count run lint',
    'pnpm --filter @aloong-planet/download-count run test'
  ])
})

// JustSnap's watchdog (justsnap-download-count::REQ-003/AC-01): a schedule that is gone, or a step that no longer runs the
// script, would leave a stopped count unnoticed, and nothing else would fail. It holds no secret: no expression is in it
// at all. Gap: that GitHub fires the schedule and notifies of a failed run shows only in the workflow's own runs.
test("JustSnap's watchdog runs every hour and on demand, with no secret, on JustSnap's download host", () => {
  const watchdog = withoutComments(read('justsnap-download-count.yml'))
  assert.match(watchdog, /^on:\n {2}schedule:\n\s*- cron: '47 \* \* \* \*'\n {2}workflow_dispatch:\s*\n+permissions:\n {2}contents: read\n/m)
  assert.doesNotMatch(watchdog, /\$\{\{|secrets/)
  assert.match(watchdog, /^ {2}DOWNLOAD_HOST: https:\/\/dl\.justsnap\.aloongplanet\.com\s*$/m)
  assert.deepEqual([...jobs(watchdog).keys()], ['watch'])
  const commands = [...watchdog.matchAll(/^\s+(?:- )?run: (.+?)\s*$/gm)].map(([, command]) => command)
  assert.deepEqual(commands, ['node workers/download-count/scripts/download-count-watchdog.mjs'])
  assert.ok(existsSync(new URL('../../workers/download-count/scripts/download-count-watchdog.mjs', import.meta.url)))
})

// Every *.test.mjs file under a directory, as paths relative to it, without descending into node_modules
function testFiles(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules') return []
    if (entry.isDirectory()) return testFiles(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`)
    return entry.name.endsWith('.test.mjs') ? [`${prefix}${entry.name}`] : []
  })
}

// Which files `run test` runs is decided by the package's own test script, not by the workflow, and node answers a
// pattern that matches nothing with success: a script narrowed to one file, or a pattern that no longer reaches a
// directory, would drop the guard cases of the Worker's main module and keep every check green
test("the test script of @aloong-planet/download-count selects every test file of the package, the Worker's guard cases among them", () => {
  const dir = new URL('../../workers/download-count/', import.meta.url)
  const words = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8')).scripts.test.split(/\s+/)
  assert.deepEqual(words.slice(0, 2), ['node', '--test'], 'the script runs node --test on patterns')
  const held = testFiles(dir).sort()
  assert.ok(held.includes('scripts/download-count-worker.test.mjs'), 'the file of the two guard cases is where this test looks for it')
  assert.deepEqual(globSync(words.slice(2), { cwd: fileURLToPath(dir) }).sort(), held)
})

// Node gives a machine without files success, so a number of machines that differs from the one the files are divided by, or
// a script that leaves the machine's share out, would drop files or run each on every machine, and keep every check green.
// The package's own test script runs here once for each machine, in a folder that holds a stand-in for each of the package's
// test files: the stand-in only writes down that it ran.
test('the machines of site-check-tests run every test file of @aloong-planet/site-check once between them', (t) => {
  const dir = new URL('../../packages/site-check/', import.meta.url)
  const held = testFiles(dir).sort()
  assert.ok(held.length > 1)
  const scratch = mkdtempSync(join(tmpdir(), 'site-check-tests-'))
  t.after(() => rmSync(scratch, { recursive: true, force: true }))
  const ran = join(scratch, 'ran')
  mkdirSync(ran)
  for (const file of held) {
    mkdirSync(dirname(join(scratch, file)), { recursive: true })
    writeFileSync(join(scratch, file), `import { writeFileSync } from 'node:fs'\nwriteFileSync(process.env.RAN + '/' + ${JSON.stringify(basename(file))}, '')\n`)
  }
  writeFileSync(join(scratch, 'tests/global-setup.mjs'), 'export function globalSetup() {}\n')

  const job = withoutComments(jobs(ci).get('site-check-tests').join('\n'))
  const strategy = job.match(/^ {4}strategy:\n([\s\S]*?)^ {4}\S/m)[1]
  // strategy.job-total counts the jobs of the whole matrix, so a key beside `shard` would raise it above the number of shares
  assert.deepEqual([...strategy.matchAll(/^ {8}(\S[^:]*):/gm)].map(([, key]) => key), ['shard'])
  assert.doesNotMatch(strategy, /max-parallel/, 'the machines run at the same time')
  const machines = strategy.match(/^ {8}shard: \[(.+)\]\s*$/m)[1].split(',').map((n) => n.trim())
  assert.ok(machines.length > 1, 'more than one machine runs the files')
  const share = job.match(/^ {6}SITE_CHECK_SHARD: (.+?)\s*$/m)[1]
  const { test: script } = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8')).scripts
  const shares = machines.map((machine) => {
    const own = join(ran, machine)
    mkdirSync(own)
    const env = {
      ...process.env,
      PATH: `${dirname(process.execPath)}:${process.env.PATH}`,
      RAN: own,
      SITE_CHECK_SHARD: share.replace('${{ matrix.shard }}', machine).replace('${{ strategy.job-total }}', machines.length)
    }
    // Node runs no file for a test runner that a test file starts, as long as this says it is inside one
    delete env.NODE_TEST_CONTEXT
    execFileSync('sh', ['-c', script], { cwd: scratch, env, stdio: ['ignore', 'pipe', 'inherit'] })
    return readdirSync(own)
  })
  assert.ok(shares.every((files) => files.length > 0), `a machine runs no file: ${JSON.stringify(shares)}`)
  assert.deepEqual(shares.flat().sort(), held.map((file) => basename(file)).sort())
})

// The gate fails a selected job that was skipped, so a job whose condition leaves out a scope that lists it fails every
// run that selects only that scope; and the gate reads a scope's output that the `changes` job does not export as invalid.
// Both fail loudly, but only after a pull request has been opened, so they are pinned here.
test('the changes job exports every scope of routing.json', () => {
  const changes = jobs(ci).get('changes').join('\n')
  const scopes = [...readConfig().scopes.keys()]
  assert.ok(scopes.length > 1)
  for (const scope of scopes) {
    assert.match(changes, new RegExp(`^ {6}${scope}: \\$\\{\\{ steps\\.scope\\.outputs\\.${scope} \\}\\}\\s*$`, 'm'), scope)
  }
})

test('every job that routing.json lists under a scope runs when that scope is selected', () => {
  for (const [scope, ids] of readConfig().scopes) {
    for (const id of ids) {
      assert.ok(jobs(ci).has(id), `${id} is no job of the CI workflow`)
      const condition = jobs(ci).get(id).map((line) => line.match(/^ {4}if: (.+?)\s*$/)).find(Boolean)
      assert.ok(condition, `${id} has a one-line if`)
      assert.ok(condition[1].includes(`needs.changes.outputs.${scope} == 'true'`), `${id} does not run when ${scope} is selected: ${condition[1]}`)
    }
  }
})
