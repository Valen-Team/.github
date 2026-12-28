// Adapted from Valen-Team/open-skydive for Valen Team.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { avatarsFor, collect } from './profiles.mjs'
import { renderCards } from './render.mjs'

test('one profile per account across commits, merged PRs and manual credits', () => {
  const directory = new Map()
  const user = { type: 'User', id: 113190597, login: 'Liuziyu77' }
  const pull = { author: { __typename: 'User', databaseId: user.id, login: user.login } }
  const lookup = login => {
    assert.equal(login, 'yuhangzang')
    return { type: 'User', id: 31362732, login }
  }
  collect(directory, 'Roller', [user], [pull], ['liuZIYU77', 'yuhangzang'], lookup)
  collect(directory, 'Valen', [], [pull, { author: null }, { author: { __typename: 'Bot' } }], [], lookup)
  collect(directory, 'JevalKit', [{ ...user, login: 'renamed' }, { type: 'Bot' }], [], [], lookup)
  assert.equal(directory.size, 2)
  assert.deepEqual([...directory.get(user.id).repos], ['Roller', 'Valen', 'JevalKit'])
  assert.deepEqual([...directory.get(31362732).repos], ['Roller'])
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
