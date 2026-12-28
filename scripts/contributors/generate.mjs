import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { avatarsFor, collect } from './profiles.mjs'
import { renderCards } from './render.mjs'

const output = new URL('../../out/contributor-cards/', import.meta.url)
const cacheFile = new URL('avatars.json', output)
const gh = (...args) => JSON.parse(execFileSync('gh', ['api', ...args], {
  encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
}))
const pages = (...args) => gh(...args, '--paginate', '--slurp')
const query = `query($name: String!, $base: String!, $endCursor: String) {
  repository(owner: "Valen-Team", name: $name) {
    visibility
    tools: object(expression: "HEAD:tools/contributors/people.json") { ... on Blob { text } }
    scripts: object(expression: "HEAD:scripts/contributors/people.json") { ... on Blob { text } }
    pullRequests(first: 100, states: MERGED, baseRefName: $base, after: $endCursor) {
      nodes { author { __typename login ... on User { databaseId } } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

const repos = pages('orgs/Valen-Team/repos?type=public&per_page=100').flat()
  .filter(repo => repo.visibility === 'public' && repo.owner.login === 'Valen-Team')
const directory = new Map()
for (const { name, default_branch } of repos) {
  const results = pages('graphql', '-f', 'query=' + query, '-f', 'name=' + name, '-f', 'base=' + default_branch)
    .map(page => page.data.repository)
  if (results.some(repo => repo.visibility !== 'PUBLIC')) throw Error('Repository visibility changed')
  const contributors = pages(`repos/Valen-Team/${name}/contributors?per_page=100`).flat()
  const pulls = results.flatMap(repo => repo.pullRequests.nodes)
  const credits = [results[0].tools, results[0].scripts].flatMap(blob => JSON.parse(blob?.text ?? '[]'))
  collect(directory, name, contributors, pulls, credits, login => gh('users/' + login))
}

const profiles = [...directory.values()].sort((a, b) =>
  b.repos.size - a.repos.size || a.login.localeCompare(b.login, 'en'))
const names = profiles.map(person => person.login)
if (!names.length) throw Error('No contributors found')
await mkdir(output, { recursive: true })
let cache = {}
try {
  cache = JSON.parse(await readFile(cacheFile, 'utf8'))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
const avatars = await avatarsFor(names, cache, process.argv.includes('--refresh'))
await renderCards(names, avatars, output, repos.length)
await writeFile(cacheFile, JSON.stringify(avatars, null, 2) + '\n')

const rows = profiles.map(({ login, repos }) => {
  const links = [...repos].sort().map(name => `[${name}](https://github.com/Valen-Team/${name})`)
  return `| [@${login}](https://github.com/${login}) | ${links.join(' · ')} |`
})
await writeFile(new URL('README.md', output), `# [Valen Team](https://github.com/Valen-Team) · Contributors / 贡献者

${names.length} people across ${repos.length} public repositories. Each GitHub account appears once.
We include GitHub contributors, authors of PRs merged into each default branch and project credits.

${repos.length} 个公开仓库共有 ${names.length} 位贡献者。统计 GitHub 贡献者、合入各仓库默认分支的 PR 作者及项目署名，每个账号只计一次。

| Contributor / 贡献者 | Repositories / 参与的仓库 |
| --- | --- |
${rows.join('\n')}
`)
console.log(`Generated four cards for ${names.length} contributors across ${repos.length} public repositories`)
