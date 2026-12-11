const intFmt = new Intl.NumberFormat('en-US')

export const fmtInt = (n) => intFmt.format(Math.round(n))

/** 0.4103 -> "41%"; digits controls decimals. */
export const fmtPct = (share, digits = 0) => `${(share * 100).toFixed(digits)}%`

/** Signed relative change, e.g. 0.099 -> "+10%". */
export const fmtChange = (ratio) => `${ratio >= 0 ? '+' : '−'}${Math.abs(Math.round(ratio * 100))}%`

/** Year label; the partial final year gets an asterisk. */
export const yearLabel = (year, partialYear) => (year === partialYear ? `${year}*` : String(year))

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December']
export const monthShort = (m) => MONTHS[m - 1]
export const monthLong = (m) => MONTHS_LONG[m - 1]

/** "2021-09-25" -> "September 25, 2021" */
export const fmtDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${monthLong(m)} ${d}, ${y}`
}

/** Clean axis ticks from 0 to just above `max` (steps of 1, 2, 2.5 or 5 x 10^k). */
export function niceTicks(max, target = 4) {
  if (!max) return [0, 1]
  const raw = max / target
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)
  const ticks = []
  for (let v = 0; v < max + step; v += step) ticks.push(v)
  return ticks
}
