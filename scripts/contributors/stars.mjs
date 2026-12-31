export const FEATURED_REPOS = ['Valen', 'valen-skydive', 'Roller']

export function todayUtc(now = new Date()) {
  return now.toISOString().slice(0, 10)
}

export function dailyFromTimestamps(timestamps) {
  const countsByDay = new Map()
  for (const ts of timestamps) {
    if (typeof ts !== 'string' || ts.length < 10) continue
    const day = ts.slice(0, 10)
    countsByDay.set(day, (countsByDay.get(day) ?? 0) + 1)
  }
  const days = [...countsByDay.keys()].sort()
  let total = 0
  const cumulative = {}
  for (const day of days) {
    total += countsByDay.get(day)
    cumulative[day] = total
  }
  return cumulative
}

export function mergeStarHistory(previous, currentCounts, backfills, releases, today) {
  const keys = ['total', ...FEATURED_REPOS]
  const series = {}
  for (const key of keys) {
    const prev = previous?.series?.[key] ?? (key === 'valen-skydive' ? previous?.series?.['open-skydive'] : undefined)
    const base = prev && Object.keys(prev).length ? { ...prev } : { ...(backfills[key] ?? {}) }
    const filtered = Object.fromEntries(
      Object.entries(base)
        .filter(([date, value]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date < today && Number.isFinite(value))
        .sort(([a], [b]) => a.localeCompare(b)),
    )
    filtered[today] = currentCounts[key] ?? 0
    series[key] = filtered
  }
  return {
    updated: today,
    featured: [...FEATURED_REPOS],
    current: { ...currentCounts },
    series,
    releases: releases ?? previous?.releases ?? {},
  }
}

function shiftDate(isoDate, deltaDays) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
}

function valueAtOrBefore(seriesMap, targetDate) {
  let value = 0
  for (const [date, count] of Object.entries(seriesMap).sort(([a], [b]) => a.localeCompare(b))) {
    if (date <= targetDate) value = count
    else break
  }
  return value
}

export function computeMetrics(totalSeries, today) {
  const dates = Object.keys(totalSeries).sort()
  if (!dates.length) return { total: 0, delta30d: 0, avg7d: 0 }
  const latest = totalSeries[dates[dates.length - 1]]
  const day30 = shiftDate(today, -30)
  const day7 = shiftDate(today, -7)
  const base30 = dates[0] > day30 ? 0 : valueAtOrBefore(totalSeries, day30)
  const base7 = dates[0] > day7 ? 0 : valueAtOrBefore(totalSeries, day7)
  const span7 = Math.max(1, Math.min(7, Math.round((new Date(`${today}T00:00:00Z`) - new Date(`${dates[0]}T00:00:00Z`)) / 86400000) || 1))
  return {
    total: latest,
    delta30d: latest - base30,
    avg7d: Math.round(((latest - base7) / span7) * 10) / 10,
  }
}
