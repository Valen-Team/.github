import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { avatarsFor, collect, sortProfiles } from './profiles.mjs'
import { renderCards } from './render.mjs'
import { renderStarCards } from './render-stars.mjs'
import { dailyFromTimestamps, FEATURED_REPOS, mergeStarHistory, todayUtc } from './stars.mjs'

const output = new URL('../../out/contributor-cards/', import.meta.url)
const cacheFile = new URL('avatars.json', output)
const starFile = new URL('star-history.json', output)
const excludeFile = new URL('exclude.json', import.meta.url)

const gh = (...args) => JSON.parse(execFileSync('gh', ['api', ...args], {
  encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
}))
const pages = (...args) => gh(...args, '--paginate', '--slurp')

const pullsQuery = `query($name: String!, $base: String!, $endCursor: String) {
  repository(owner: "Valen-Team", name: $name) {
    visibility
    tools: object(expression: "HEAD:tools/contributors/people.json") { ... on Blob { text } }
    scripts: object(expression: "HEAD:scripts/contributors/people.json") { ... on Blob { text } }
    pullRequests(first: 100, states: [OPEN, MERGED], baseRefName: $base, after: $endCursor) {
      nodes { state author { __typename login ... on User { databaseId } } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

const issuesQuery = `query($name: String!, $endCursor: String) {
  repository(owner: "Valen-Team", name: $name) {
    issues(first: 100, after: $endCursor) {
      nodes {
        stateReason
        labels(first: 20) { nodes { name } }
        author { __typename login ... on User { databaseId } }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

const stargazersQuery = `query($name: String!, $endCursor: String) {
  repository(owner: "Valen-Team", name: $name) {
    stargazers(first: 100, after: $endCursor) {
      edges { starredAt }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

const releasesQuery = `query($name: String!) {
  repository(owner: "Valen-Team", name: $name) {
    releases(first: 30, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { tagName isDraft isPrerelease publishedAt }
    }
  }
}`

async function readJsonOr(fileUrl, fallback) {
  try {
    return JSON.parse(await readFile(fileUrl, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return fallback
    throw error
  }
}

const exclude = await readJsonOr(excludeFile, [])
const repos = pages('orgs/Valen-Team/repos?type=public&per_page=100').flat()
  .filter(repo => repo.visibility === 'public' && repo.owner.login === 'Valen-Team')

const directory = new Map()
for (const { name, default_branch } of repos) {
  const prPages = pages('graphql', '-f', 'query=' + pullsQuery, '-f', 'name=' + name, '-f', 'base=' + default_branch)
    .map(page => page.data.repository)
  if (prPages.some(repo => repo.visibility !== 'PUBLIC')) throw Error('Repository visibility changed')
  const issuePages = pages('graphql', '-f', 'query=' + issuesQuery, '-f', 'name=' + name)
    .map(page => page.data.repository)
  const contributors = pages(`repos/Valen-Team/${name}/contributors?per_page=100`).flat()
  const pulls = prPages.flatMap(repo => repo.pullRequests.nodes)
  const issues = issuePages.flatMap(repo => repo.issues.nodes)
  const credits = [prPages[0].tools, prPages[0].scripts].flatMap(blob => JSON.parse(blob?.text ?? '[]'))
  collect(directory, name, contributors, pulls, credits, login => gh('users/' + login), { issues, exclude })
}

const profiles = sortProfiles(directory)
const names = profiles.map(person => person.login)
if (!names.length) throw Error('No contributors found')

await mkdir(output, { recursive: true })
const cache = await readJsonOr(cacheFile, {})
const avatars = await avatarsFor(names, cache, process.argv.includes('--refresh'))
await renderCards(names, avatars, output, repos.length)
await writeFile(cacheFile, JSON.stringify(avatars, null, 2) + '\n')

// Star History (backfill on first run or --backfill-stars; record live counts daily)
const today = todayUtc()
const previousStars = await readJsonOr(starFile, null)
const forceBackfill = process.argv.includes('--backfill-stars')
const repoStars = Object.fromEntries(repos.map(r => [r.name, r.stargazers_count ?? 0]))
const currentCounts = {
  total: repos.reduce((sum, r) => sum + (r.stargazers_count ?? 0), 0),
  ...Object.fromEntries(FEATURED_REPOS.map(name => [name, repoStars[name] ?? 0])),
}

function fetchStarTimestamps(name) {
  try {
    return pages('graphql', '-f', 'query=' + stargazersQuery, '-f', 'name=' + name)
      .flatMap(page => page.data.repository.stargazers.edges)
      .map(edge => edge?.starredAt)
      .filter(Boolean)
  } catch (error) {
    console.warn(`Skipping stargazer backfill for ${name}: ${error.message.split('\n')[0]}`)
    return []
  }
}

const backfills = {}
const needTotalBackfill = forceBackfill || !previousStars?.series?.total || Object.keys(previousStars.series.total).length < 2
if (needTotalBackfill) {
  const allTimestamps = []
  for (const { name, stargazers_count } of repos) {
    if (!stargazers_count) continue
    const timestamps = fetchStarTimestamps(name)
    allTimestamps.push(...timestamps)
    if (FEATURED_REPOS.includes(name)) backfills[name] = dailyFromTimestamps(timestamps)
  }
  backfills.total = dailyFromTimestamps(allTimestamps)
} else {
  for (const name of FEATURED_REPOS) {
    if (!previousStars?.series?.[name] || Object.keys(previousStars.series[name]).length < 2) {
      backfills[name] = dailyFromTimestamps(fetchStarTimestamps(name))
    }
  }
}

const releases = {}
for (const name of FEATURED_REPOS) {
  try {
    const res = gh('graphql', '-f', 'query=' + releasesQuery, '-f', 'name=' + name)
    const list = res?.data?.repository?.releases?.nodes ?? []
    releases[name] = list
      .filter(rel => !rel.isDraft && !rel.isPrerelease && rel.publishedAt)
      .map(rel => ({ tag: rel.tagName, date: rel.publishedAt.slice(0, 10) }))
      .sort((a, b) => a.date.localeCompare(b.date))
  } catch {
    releases[name] = previousStars?.releases?.[name] ?? []
  }
}

const history = mergeStarHistory(previousStars, currentCounts, backfills, releases, today)
await writeFile(starFile, JSON.stringify(history, null, 2) + '\n')
await renderStarCards(history, output, repos.length)

const codeCount = profiles.filter(p => p.code).length
const communityOnlyCount = profiles.length - codeCount
const roleLabel = p => (p.code && p.community ? 'Code · Community' : p.code ? 'Code' : 'Community')
const rows = profiles.map(person => {
  const links = [...person.repos].sort().map(name => `[${name}](https://github.com/Valen-Team/${name})`)
  return `| [@${person.login}](https://github.com/${person.login}) | ${roleLabel(person)} | ${links.join(' · ')} |`
})

await writeFile(new URL('README.md', output), `# [Valen Team](https://github.com/Valen-Team) · Contributors & Star History

${names.length} contributors (${codeCount} code/PR/credits, ${communityOnlyCount} issue/reproduction feedback) across ${repos.length} public repositories. Each GitHub account appears once.

${repos.length} 个公开仓库共有 ${names.length} 位贡献者（其中 ${codeCount} 位代码/PR/署名贡献者，${communityOnlyCount} 位有效 Issue/复现反馈贡献者），每个账号只计一次。

## Star History

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./star-history-en-dark.svg" />
  <img src="./star-history-en-light.svg" width="1080" alt="Valen Team star history" />
</picture>

## Contributors

| Contributor / 贡献者 | Role / 类型 | Repositories / 参与的仓库 |
| --- | --- | --- |
${rows.join('\n')}
`)

console.log(`Generated cards for ${names.length} contributors (${codeCount} code, ${communityOnlyCount} community) and star history (${currentCounts.total} total stars) across ${repos.length} public repositories`)
