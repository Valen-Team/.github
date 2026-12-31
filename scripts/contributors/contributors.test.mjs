// Adapted from Valen-Team/valen-skydive for Valen Team.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { avatarsFor, collect, sortProfiles } from './profiles.mjs'
import { renderCards } from './render.mjs'
import { renderStarCards } from './render-stars.mjs'
import { computeMetrics, dailyFromTimestamps, mergeStarHistory } from './stars.mjs'

test('one profile per account across commits, PRs, valid issues, credits and exclusions', () => {
  const directory = new Map()
  const user = { type: 'User', id: 113190597, login: 'Liuziyu77' }
  const mergedPull = { state: 'MERGED', author: { __typename: 'User', databaseId: user.id, login: user.login } }
  const openPull = { state: 'OPEN', author: { __typename: 'User', databaseId: 42, login: 'open-pr-dev' } }
  const validIssue = { stateReason: 'COMPLETED', labels: { nodes: [{ name: 'bug' }] }, author: { __typename: 'User', databaseId: 99, login: 'reproducer' } }
  const notPlannedIssue = { stateReason: 'NOT_PLANNED', labels: { nodes: [] }, author: { __typename: 'User', databaseId: 100, login: 'ignored-user' } }
  const spamIssue = { stateReason: null, labels: { nodes: [{ name: 'Spam' }] }, author: { __typename: 'User', databaseId: 101, login: 'spammer' } }
  const excludedIssue = { stateReason: null, labels: { nodes: [] }, author: { __typename: 'User', databaseId: 102, login: 'BlockedUser' } }

  const lookup = login => {
    assert.equal(login, 'yuhangzang')
    return { type: 'User', id: 31362732, login }
  }

  collect(directory, 'Roller', [user], [mergedPull, openPull], ['liuZIYU77', 'yuhangzang'], lookup, {
    issues: [validIssue, notPlannedIssue, spamIssue, excludedIssue],
    exclude: ['blockeduser'],
  })
  collect(directory, 'Valen', [], [mergedPull, { author: null }, { author: { __typename: 'Bot' } }], [], lookup)
  collect(directory, 'JevalKit', [{ ...user, login: 'renamed' }, { type: 'Bot' }], [], [], lookup)

  assert.equal(directory.size, 4)
  assert.deepEqual([...directory.get(user.id).repos], ['Roller', 'Valen', 'JevalKit'])
  assert.equal(directory.get(user.id).code, true)
  assert.equal(directory.get(99).code, false)
  assert.equal(directory.get(99).community, true)
  assert.equal(directory.has(100), false)
  assert.equal(directory.has(101), false)
  assert.equal(directory.has(102), false)

  const ordered = sortProfiles(directory).map(p => p.login)
  assert.deepEqual(ordered, ['Liuziyu77', 'yuhangzang', 'open-pr-dev', 'reproducer'])
  assert.throws(() => collect(directory, 'Valen', [], [], ['../elsewhere'], lookup), /Invalid/)
})

test('render every profile in both themes and languages, centering the last row', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'contributor-cards-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const people = Array.from({ length: 25 }, (_, i) => `person-${i}`)
  const cache = Object.fromEntries(people.map(name => [name, 'data:image/png;base64,AA==']))
  const avatars = await avatarsFor(people, cache, false)
  await renderCards(people, avatars, pathToFileURL(dir + '/'), 13)

  for (const [lang, title] of [['en', 'Contributors'], ['zh', '贡献者']]) {
    for (const theme of ['light', 'dark']) {
      const svg = await readFile(join(dir, `contributors-${lang}-${theme}.svg`), 'utf8')
      assert.ok(svg.includes(`Valen Team · ${title} (25)`))
      assert.ok(svg.includes(lang === 'en' ? '13 public repositories' : '13 个公开仓库'))
      assert.equal(svg.match(/xlink:href="data:image/g).length, people.length)
      assert.match(svg, /translate\(540 403\)"><title>person-21<\/title>/)
    }
  }
})

test('star history backfill, daily net merge, metrics and SVG rendering', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'star-cards-'))
  t.after(() => rm(dir, { recursive: true, force: true }))

  const backfill = dailyFromTimestamps([
    '2026-12-01T01:00:00Z',
    '2026-12-01T09:00:00Z',
    '2026-12-20T12:00:00Z',
  ])
  assert.deepEqual(backfill, { '2026-12-01': 2, '2026-12-20': 3 })

  const first = mergeStarHistory(
    null,
    { total: 2100, Valen: 960, 'valen-skydive': 840, Roller: 300 },
    {
      total: { '2026-12-01': 900, '2026-12-21': 1800, '2026-12-27': 2060 },
      Valen: { '2026-12-01': 700, '2026-12-27': 950 },
      'valen-skydive': { '2026-12-16': 100, '2026-12-27': 810 },
      Roller: { '2026-12-01': 200, '2026-12-27': 295 },
    },
    { 'valen-skydive': [{ tag: 'v0.6.7', date: '2026-12-28' }] },
    '2026-12-28',
  )
  // Next day records actual live total even if stars decrease (unstars preserved)
  const second = mergeStarHistory(
    first,
    { total: 2095, Valen: 958, 'valen-skydive': 837, Roller: 300 },
    {},
    first.releases,
    '2026-12-29',
  )
  assert.equal(second.series.total['2026-12-28'], 2100)
  assert.equal(second.series.total['2026-12-29'], 2095)

  const metrics = computeMetrics(first.series.total, '2026-12-28')
  assert.equal(metrics.total, 2100)
  assert.equal(metrics.delta30d, 2100)
  assert.equal(metrics.avg7d, 42.9)

  await renderStarCards(first, pathToFileURL(dir + '/'), 13)
  for (const [lang, title] of [['en', 'Star History'], ['zh', 'Star 趋势']]) {
    for (const theme of ['light', 'dark']) {
      const svg = await readFile(join(dir, `star-history-${lang}-${theme}.svg`), 'utf8')
      assert.ok(svg.includes(`Valen Team · ${title} (2,100)`))
      assert.ok(svg.includes('v0.6.7'))
      assert.ok(svg.includes('2026-12-28 UTC'))
    }
  }
})
