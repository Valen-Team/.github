import { writeFile } from 'node:fs/promises'
import { computeMetrics, FEATURED_REPOS } from './stars.mjs'

const width = 1080
const height = 472
const plot = { left: 74, right: 1034, top: 196, bottom: 382 }

const themes = {
  light: {
    paper: '#fbfdff', blueWash: '#e5f0ff', edge: '#d5e2f4', line: '#d9e5f4',
    grid: '#e6eef8', text: '#142441', muted: '#526887', blue: '#205de8',
    mono: '#365990', rim: '#ffffff', winds: '#9ebff2',
    primary: '#0465ed', teal: '#1bbcff',
    series: { total: '#205de8', Valen: '#6366f1', 'valen-skydive': '#0284c7', Roller: '#00866F' },
  },
  dark: {
    paper: '#0d1729', blueWash: '#183466', edge: '#2b4163', line: '#273f65',
    grid: '#1d3254', text: '#f1f6ff', muted: '#b3c6e2', blue: '#8bbaff',
    mono: '#95baf5', rim: '#142039', winds: '#4873b4',
    primary: '#5699ff', teal: '#53d4ff',
    series: { total: '#8bbaff', Valen: '#a5b4fc', 'valen-skydive': '#53d4ff', Roller: '#34d399' },
  },
}

const sans = "system-ui,-apple-system,'Segoe UI',Arial,'PingFang SC','Microsoft YaHei',sans-serif"
const mono = "ui-monospace,'SFMono-Regular',Consolas,'Liberation Mono',monospace"

function niceCeiling(maxValue) {
  const v = Math.max(10, maxValue)
  const mag = 10 ** Math.floor(Math.log10(v))
  const norm = v / mag
  const step = norm <= 1.2 ? 1.2 : norm <= 1.5 ? 1.5 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 3 ? 3 : norm <= 4 ? 4 : norm <= 5 ? 5 : norm <= 6 ? 6 : norm <= 8 ? 8 : 10
  return Math.ceil(step * mag)
}

function fmtSigned(n) {
  return n >= 0 ? `+${n.toLocaleString('en-US')}` : n.toLocaleString('en-US')
}

function fmtCount(n) {
  return n.toLocaleString('en-US')
}

function allDates(series) {
  const set = new Set()
  for (const map of Object.values(series)) {
    for (const date of Object.keys(map)) set.add(date)
  }
  return [...set].sort()
}

function seriesPoints(seriesMap, dates) {
  const sorted = Object.entries(seriesMap).sort(([a], [b]) => a.localeCompare(b))
  if (!sorted.length) return []
  const firstDate = sorted[0][0]
  const pts = []
  let idx = 0
  let current = 0
  for (const date of dates) {
    if (date < firstDate) continue
    while (idx < sorted.length && sorted[idx][0] <= date) {
      current = sorted[idx][1]
      idx++
    }
    pts.push([date, current])
  }
  return pts
}

export async function renderStarCards(history, output, repoCount) {
  const dates = allDates(history.series)
  const metrics = computeMetrics(history.series.total ?? {}, history.updated)
  const maxY = niceCeiling(Math.max(10, ...Object.values(history.current ?? {})))
  const startMs = new Date(`${dates[0] ?? history.updated}T00:00:00Z`).getTime()
  const endMs = new Date(`${dates[dates.length - 1] ?? history.updated}T00:00:00Z`).getTime()
  const spanMs = Math.max(86400000, endMs - startMs)

  const xOf = date => {
    const ms = new Date(`${date}T00:00:00Z`).getTime()
    return +(plot.left + ((ms - startMs) / spanMs) * (plot.right - plot.left)).toFixed(1)
  }
  const yOf = val => +(plot.bottom - (Math.max(0, val) / maxY) * (plot.bottom - plot.top)).toFixed(1)

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(frac => Math.round(maxY * frac))
  const xTickCount = Math.min(5, Math.max(2, dates.length))
  const xTicks = Array.from({ length: xTickCount }, (_, i) => {
    const ms = startMs + (spanMs * i) / (xTickCount - 1)
    return new Date(ms).toISOString().slice(0, 10)
  })

  const seriesOrder = [...FEATURED_REPOS, 'total']

  function card(theme, lang) {
    const t = themes[theme]
    const isZh = lang === 'zh'
    const title = isZh ? 'Star 趋势' : 'Star History'
    const sub = isZh
      ? `万澜 ${repoCount} 个公开仓库的每日净 Star 趋势与主力项目对比。`
      : `Daily net stars across our ${repoCount} public repositories.`
    const statLine = isZh
      ? `近 30 天 ${fmtSigned(metrics.delta30d)} · 近 7 天日均 ${fmtSigned(metrics.avg7d)}`
      : `${fmtSigned(metrics.delta30d)} (30d) · ${fmtSigned(metrics.avg7d)}/day (7d)`
    const updatedText = isZh ? `更新于 ${history.updated} UTC` : `Updated ${history.updated} UTC`

    const gridSvg = yTicks.map(v => {
      const y = yOf(v)
      return `  <line x1="${plot.left}" y1="${y}" x2="${plot.right}" y2="${y}" stroke="${v === 0 ? t.line : t.grid}" stroke-width="${v === 0 ? 1.5 : 1}"${v === 0 ? '' : ' stroke-dasharray="4 5"'}/>
  <text x="${plot.left - 12}" y="${y + 4}" text-anchor="end" font-family="${mono}" font-size="12" fill="${t.muted}">${fmtCount(v)}</text>`
    }).join('\n')

    const xAxisSvg = xTicks.map((date, i) => {
      const x = xOf(date)
      const anchor = i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'
      return `  <text x="${x}" y="${plot.bottom + 22}" text-anchor="${anchor}" font-family="${mono}" font-size="12" fill="${t.muted}">${date.slice(0, 10)}</text>`
    }).join('\n')

    const linesSvg = seriesOrder.map(key => {
      const pts = seriesPoints(history.series[key] ?? {}, dates)
      if (!pts.length) return ''
      const coords = pts.map(([d, v]) => `${xOf(d)},${yOf(v)}`).join(' ')
      const color = t.series[key] ?? t.blue
      const isTotal = key === 'total'
      const [lastDate, lastVal] = pts[pts.length - 1]
      const area = isTotal && pts.length > 1
        ? `  <polygon points="${xOf(pts[0][0])},${plot.bottom} ${coords} ${xOf(lastDate)},${plot.bottom}" fill="url(#totalArea)"/>\n`
        : ''
      const milestones = !isTotal
        ? (history.releases?.[key] ?? [])
            .filter(rel => rel.date >= pts[0][0] && rel.date <= lastDate)
            .slice(-6)
            .map(rel => {
              const found = pts.find(([d]) => d >= rel.date) ?? pts[pts.length - 1]
              return `  <circle cx="${xOf(found[0])}" cy="${yOf(found[1])}" r="3.2" fill="${t.rim}" stroke="${color}" stroke-width="1.6"><title>${key} ${rel.tag} (${rel.date})</title></circle>`
            }).join('\n')
        : ''
      return `${area}  <polyline fill="none" stroke="${color}" stroke-width="${isTotal ? 3 : 2.1}" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/>
  <circle cx="${xOf(lastDate)}" cy="${yOf(lastVal)}" r="${isTotal ? 4.5 : 3.5}" fill="${color}" stroke="${t.rim}" stroke-width="1.5"><title>${key}: ${fmtCount(lastVal)}</title></circle>${milestones ? '\n' + milestones : ''}`
    }).filter(Boolean).join('\n')

    const legendItems = [
      { key: 'total', label: isZh ? '总计' : 'Total' },
      ...FEATURED_REPOS.map(name => ({ key: name, label: name })),
    ]
    let lx = 46
    const legendSvg = legendItems.map(({ key, label }) => {
      const color = t.series[key] ?? t.blue
      const count = fmtCount(history.current?.[key] ?? 0)
      const text = `${label} · ${count}`
      const item = `  <g transform="translate(${lx} 436)">
    <circle cx="6" cy="-4" r="5" fill="${color}"/>
    <text x="18" y="0" font-family="${sans}" font-size="14" font-weight="600" fill="${t.text}">${label} <tspan font-family="${mono}" font-weight="500" fill="${t.muted}">${count}</tspan></text>
  </g>`
      lx += Math.max(132, text.length * 10 + 42)
      return item
    }).join('\n')

    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">Valen Team · ${title} (${fmtCount(metrics.total)})</title>
<desc id="desc">${sub} ${statLine}.</desc>
<defs>
  <radialGradient id="wash" cx=".82" cy="0" r=".82" gradientTransform="matrix(1 0 0 .83 0 0)">
    <stop stop-color="${t.blueWash}"/><stop offset="1" stop-color="${t.paper}"/>
  </radialGradient>
  <linearGradient id="totalArea" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="${t.series.total}" stop-opacity="${theme === 'dark' ? '0.24' : '0.14'}"/>
    <stop offset="100%" stop-color="${t.series.total}" stop-opacity="0"/>
  </linearGradient>
  <g id="mark">
    <path fill="${t.primary}" d="M2 26C30 21 37 30 49 56L55 64C66 40 77 47 96 27C87 44 76 52 64 78Q51 101 38 79C22 50 18 33 2 26Z"/>
    <path fill="${t.teal}" d="M55 57C65 18 84 31 99 12C93 38 69 27 55 57Z"/>
    <path fill="${t.blue}" d="M58 58C72 33 84 42 95 27C86 50 75 40 58 58Z"/>
  </g>
</defs>
<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="26" fill="url(#wash)" stroke="${t.edge}" stroke-width="2"/>
<use xlink:href="#mark" transform="translate(42 24) scale(.30)"/>
<text x="83" y="47" font-family="${mono}" font-size="15" letter-spacing="1.65" font-weight="700" fill="${t.mono}">VALEN TEAM <tspan fill="${t.winds}">/</tspan> STAR HISTORY</text>
<g font-family="${sans}">
  <text x="44" y="106" font-size="44" letter-spacing="${isZh ? '1' : '-1.5'}" font-weight="750" fill="${t.text}">${title}</text>
  <text x="45" y="140" font-size="${isZh ? 16 : 18}" font-weight="450" fill="${t.muted}">${sub}</text>
</g>
<text x="1036" y="103" text-anchor="end" font-family="${sans}" font-weight="750" font-size="72" letter-spacing="-3" fill="${t.blue}">${fmtCount(metrics.total)}</text>
<text x="1035" y="136" text-anchor="end" font-family="${isZh ? sans : mono}" font-size="${isZh ? 15 : 14}" letter-spacing="${isZh ? 0.5 : 0.4}" font-weight="600" fill="${t.mono}">${statLine}</text>
<path d="M45 168H1035" stroke="${t.line}" stroke-width="1.5"/>
${gridSvg}
${xAxisSvg}
${linesSvg}
${legendSvg}
<text x="1035" y="436" text-anchor="end" font-family="${mono}" font-size="12" fill="${t.muted}">${updatedText}</text>
</svg>\n`
  }

  for (const lang of ['en', 'zh']) {
    for (const theme of ['light', 'dark']) {
      await writeFile(new URL(`star-history-${lang}-${theme}.svg`, output), card(theme, lang))
    }
  }
}
