// Avatar cache adapted from Valen-Team/open-skydive.
import { setTimeout as delay } from 'node:timers/promises'

export function collect(directory, repo, contributors, pulls, credits, lookup) {
  const known = new Set()
  function add({ type, id, login }) {
    if (type !== 'User' || login === 'ghost') return
    if (!id || !/^[a-z0-9-]{1,39}$/i.test(login)) throw Error('Invalid contributor')
    known.add(login.toLowerCase())
    if (!directory.has(id)) directory.set(id, { login, repos: new Set() })
    directory.get(id).repos.add(repo)
  }
  contributors.forEach(add)
  for (const { author } of pulls) {
    if (author) add({ type: author.__typename, id: author.databaseId, login: author.login })
  }
  for (const login of credits) {
    if (!/^[a-z0-9-]{1,39}$/i.test(login)) throw Error('Invalid project credit')
    if (!known.has(login.toLowerCase())) add(lookup(login))
  }
}

async function portrait(login) {
  const response = await fetch(`https://github.com/${login}.png?size=128`, {
    signal: AbortSignal.timeout(15000),
  })
  const type = response.headers.get('content-type')?.split(';')[0]
  if (!response.ok || !['image/png', 'image/jpeg', 'image/webp'].includes(type)) {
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
      if (typeof saved === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(saved)) {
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
