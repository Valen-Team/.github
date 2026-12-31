// Avatar cache adapted from Valen-Team/valen-skydive.
import { setTimeout as delay } from 'node:timers/promises'

const IGNORED_ISSUE_LABELS = new Set(['spam', 'invalid', 'duplicate', 'wontfix'])

export function collect(directory, repo, contributors, pulls, credits, lookup, options = {}) {
  const { issues = [], exclude = [] } = options
  const excluded = new Set(exclude.map(login => login.toLowerCase()))
  const known = new Set()

  function add({ type, id, login }, kind) {
    if (type !== 'User' || login === 'ghost') return
    if (!id || !/^[a-z0-9-]{1,39}$/i.test(login)) throw Error('Invalid contributor')
    if (excluded.has(login.toLowerCase())) return
    known.add(login.toLowerCase())
    if (!directory.has(id)) {
      directory.set(id, { login, repos: new Set(), code: false, community: false })
    }
    const entry = directory.get(id)
    entry.repos.add(repo)
    entry[kind] = true
  }

  contributors.forEach(user => add(user, 'code'))
  for (const { author, state } of pulls) {
    if (!author) continue
    const kind = !state || state === 'MERGED' ? 'code' : state === 'OPEN' ? 'community' : null
    if (kind) add({ type: author.__typename, id: author.databaseId, login: author.login }, kind)
  }
  for (const issue of issues) {
    if (!issue?.author || issue.stateReason === 'NOT_PLANNED') continue
    const labels = (issue.labels?.nodes ?? []).map(label => (label?.name ?? '').toLowerCase())
    if (labels.some(name => IGNORED_ISSUE_LABELS.has(name))) continue
    add({ type: issue.author.__typename, id: issue.author.databaseId, login: issue.author.login }, 'community')
  }
  for (const login of credits) {
    if (!/^[a-z0-9-]{1,39}$/i.test(login)) throw Error('Invalid project credit')
    if (excluded.has(login.toLowerCase())) continue
    if (!known.has(login.toLowerCase())) add(lookup(login), 'code')
  }
}

export function sortProfiles(directory) {
  return [...directory.values()].sort((a, b) =>
    b.repos.size - a.repos.size
    || Number(b.code) - Number(a.code)
    || a.login.localeCompare(b.login, 'en'))
}

async function portrait(login) {
  const response = await fetch(`https://github.com/${login}.png?size=128`, {
    signal: AbortSignal.timeout(15000),
  })
  const type = response.headers.get('content-type')?.split(';')[0]
  if (!response.ok || !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(type)) {
    throw new Error(`Unexpected avatar response for ${login} (${response.status})`)
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length < 64 || bytes.length > 512000) throw new Error(`Invalid avatar size for ${login}`)
  return `data:${type};base64,${bytes.toString('base64')}`
}

export async function avatarsFor(people, cache, refresh) {
  const queue = [...people]
  const images = new Map()
  async function worker() {
    while (queue.length) {
      const login = queue.shift()
      const saved = cache[login]
      if (typeof saved === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/]+=*$/.test(saved)) {
        images.set(login, saved)
        if (!refresh) continue
      }
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          images.set(login, await portrait(login))
          break
        } catch (error) {
          if (attempt < 3) await delay(800 * attempt)
          else if (!images.has(login)) throw error
          else console.warn(`Keeping the previous avatar for ${login}`)
        }
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
  return Object.fromEntries(people.map(login => [login, images.get(login)]))
}
