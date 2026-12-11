// Takeaway sentences computed from the chart data (never hardcoded numbers).
// `type` is the active filter: 'All' | 'Movie' | 'TV Show'.
import { fmtInt, fmtPct, monthLong, yearLabel } from './format.js'

const NOUN = { All: 'titles', Movie: 'movies', 'TV Show': 'TV shows' }

const maxBy = (arr, f) => arr.reduce((a, b) => (f(b) > f(a) ? b : a))
const minBy = (arr, f) => arr.reduce((a, b) => (f(b) < f(a) ? b : a))
const last = (arr) => arr[arr.length - 1]

/** "United States" -> "The United States" (or "the" mid-sentence). */
const withArticle = (country, capital = true) =>
  /^United |Netherlands|Philippines/.test(country) ? `${capital ? 'The' : 'the'} ${country}` : country

function moreOrFewer(cur, prev) {
  const pct = Math.round(((cur - prev) / prev) * 100)
  if (pct === 0) return 'about the same as'
  return `${Math.abs(pct)}% ${pct > 0 ? 'more' : 'fewer'} than`
}

export function additionsTakeaway(data, type) {
  const rows = data.rows
  const full = rows.filter((r) => !r.partial)
  const first = rows[0]
  const peak = maxBy(full, (r) => r[type])
  let text =
    `Yearly additions grew from ${fmtInt(first[type])} ${NOUN[type]} in ${first.year} ` +
    `to a peak of ${fmtInt(peak[type])} in ${peak.year}.`
  const sp = data.same_period
  if (sp) {
    const cur = sp.current[type]
    const prev = sp.previous[type]
    text +=
      ` Up to ${sp.through}, ${sp.current_year} brought ${fmtInt(cur)}: ` +
      `${moreOrFewer(cur, prev)} the same stretch of ${sp.previous_year} (${fmtInt(prev)}).`
  }
  return text
}

export function tvShareTakeaway(rows, partialYear) {
  const first = rows[0]
  const end = last(rows)
  const low = minBy(rows, (r) => r.tv_share)
  const endLabel = yearLabel(end.year, partialYear)
  if (low.year !== first.year && low.year !== end.year) {
    return (
      `TV shows were ${fmtPct(first.tv_share)} of additions in ${first.year}, ` +
      `dropped to ${fmtPct(low.tv_share)} in ${low.year} as movie additions surged, ` +
      `then climbed back to ${fmtPct(end.tv_share)} in ${endLabel}.`
    )
  }
  return `TV shows went from ${fmtPct(first.tv_share)} of additions in ${first.year} to ${fmtPct(end.tv_share)} in ${endLabel}.`
}

export function heatmapTakeaway(data, type, partialYear) {
  const fullYears = data.years.filter((y) => y !== partialYear)
  const cells = data.cells.filter((c) => fullYears.includes(c.year))
  const byMonth = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    total: cells.filter((c) => c.month === i + 1).reduce((s, c) => s + c[type], 0),
  }))
  const best = maxBy(byMonth, (m) => m.total)
  const avg = byMonth.reduce((s, m) => s + m.total, 0) / 12
  const busiest = maxBy(data.cells.filter((c) => !c.no_data), (c) => c[type])
  return (
    `Across ${fullYears[0]}–${last(fullYears)}, ${monthLong(best.month)} brought the most ${NOUN[type]} ` +
    `(${fmtInt(best.total)}), ${Math.round((best.total / avg - 1) * 100)}% above an average month. ` +
    `The single busiest month was ${monthLong(busiest.month)} ${busiest.year} with ${fmtInt(busiest[type])}.`
  )
}

export function genresTakeaway(entry, type) {
  const [top] = entry.genres
  const rows = entry.rows
  const first = rows[0]
  const lastFull = last(rows.filter((r) => !r.partial))
  const changes = entry.genres.map((g) => ({
    genre: g,
    from: first[g] / first.titles,
    to: lastFull[g] / lastFull.titles,
  }))
  const up = maxBy(changes, (c) => c.to - c.from)
  const down = minBy(changes, (c) => c.to - c.from)
  let text =
    `${top} is the most common genre label, on ${fmtInt(entry.totals[top])} ${NOUN[type]} ` +
    `(${fmtPct(entry.totals[top] / entry.titles_total)} of them).`
  if (up.to > up.from) {
    text += ` Among the top ${entry.genres.length}, ${up.genre} gained the most share of yearly additions (${fmtPct(up.from)} in ${first.year} → ${fmtPct(up.to)} in ${lastFull.year})`
    text += down.to < down.from ? `, while ${down.genre} lost the most (${fmtPct(down.from)} → ${fmtPct(down.to)}).` : '.'
  }
  return text
}

export function countriesTakeaway(entry, type, partialYear) {
  const [first, second] = entry.top
  const rows = entry.non_us_share_by_year
  const start = rows[0]
  const end = last(rows)
  const peak = maxBy(rows, (r) => r.non_us_share)
  let text =
    `${withArticle(first.country)} is the primary country for ${fmtPct(first.share)} of ${NOUN[type]} with a known country ` +
    `(${fmtInt(first.count)}); ${withArticle(second.country, false)} is next with ${fmtInt(second.count)}. `
  text += `Non-US ${NOUN[type]} were ${fmtPct(start.non_us_share)} of ${start.year} additions`
  if (peak.year !== start.year && peak.year !== end.year) {
    text += `, peaked at ${fmtPct(peak.non_us_share)} in ${peak.year}`
  }
  text += ` and were ${fmtPct(end.non_us_share)} in ${yearLabel(end.year, partialYear)}.`
  return text
}

export function lagTakeaway(data, type) {
  const s = data.stats
  if (type === 'All') {
    return (
      `${fmtPct(s['TV Show'].same_year_share)} of TV shows were added in the same year they were released, ` +
      `against ${fmtPct(s.Movie.same_year_share)} of movies. Movies skew older: ` +
      `${fmtPct(s.Movie.over_10_share)} were more than 10 years old when added, vs ${fmtPct(s['TV Show'].over_10_share)} of TV shows.`
    )
  }
  const t = s[type]
  const noun = type === 'Movie' ? 'movie' : 'TV show'
  const median = t.median === 0
    ? `The median ${noun} was added in its release year. `
    : `The median ${noun} was ${t.median} year${t.median === 1 ? '' : 's'} old when added. `
  return (
    median +
    `${fmtPct(t.same_year_share)} arrived in their release year and ${fmtPct(t.over_10_share)} were more than 10 years old.`
  )
}

export function durationTakeaway(data) {
  const m = data.minutes_stats
  const s = data.seasons_stats
  return (
    `The median movie runs ${m.median} minutes, and ${fmtPct(m.share_80_to_120)} fall between 80 and 120. ` +
    `Most TV shows are short: ${fmtPct(s.one_season_share)} have a single season ` +
    `and only ${fmtPct(s.three_plus_share)} have three or more.`
  )
}

export function audienceTakeaway(rows, type, partialYear) {
  const first = rows[0]
  const end = last(rows)
  const endLabel = yearLabel(end.year, partialYear)
  return (
    `Adult-rated ${NOUN[type]} (R, NC-17, TV-MA) went from ${fmtPct(first.Adults_share)} of additions in ${first.year} ` +
    `to ${fmtPct(end.Adults_share)} in ${endLabel}, while titles for kids went from ` +
    `${fmtPct(first.Kids_share)} to ${fmtPct(end.Kids_share)}.`
  )
}

export function directorTakeaway(rows) {
  const by = Object.fromEntries(rows.map((r) => [r.type, r]))
  const tv = by['TV Show']
  const mv = by.Movie
  return (
    `${fmtPct(tv.rate)} of TV shows (${fmtInt(tv.missing)} of ${fmtInt(tv.total)}) have no director listed, ` +
    `against ${fmtPct(mv.rate)} of movies. Series usually credit directors per episode, so the gap is mostly ` +
    `about format, not sloppy data. That is why missing directors were labelled "Unknown" rather than guessed.`
  )
}
