import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import { fmtInt, fmtPct, yearLabel } from '../lib/format.js'
import { ACCENT, axisProps, gridProps, INK_2, SURFACE } from '../lib/theme.js'

/**
 * Small multiples: one panel per top genre, showing the share of each year's
 * additions carrying that genre label. Shared y-scale so panels compare.
 */
export default function GenreMultiples({ entry, partialYear }) {
  const series = entry.genres.map((g) => ({
    genre: g,
    rows: entry.rows.map((r) => ({ year: r.year, partial: r.partial, count: r[g], share: r[g] / r.titles })),
  }))
  const maxShare = Math.max(...series.flatMap((s) => s.rows.map((r) => r.share)))
  const yMax = Math.ceil(maxShare * 10) / 10

  return (
    <div className="multiples">
      {series.map(({ genre, rows }) => (
        <figure key={genre} className="multiple">
          <figcaption>
            <span>{genre}</span>
            <span className="multiple-total">{fmtInt(entry.totals[genre])}</span>
          </figcaption>
          <ResponsiveContainer width="100%" height={130}>
            <AreaChart data={rows} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...gridProps} />
              <XAxis
                dataKey="year"
                {...axisProps}
                tick={{ fill: INK_2, fontSize: 10 }}
                ticks={[rows[0].year, rows[rows.length - 1].year]}
                tickFormatter={(y) => yearLabel(y, partialYear)}
              />
              <YAxis
                {...axisProps}
                tick={{ fill: INK_2, fontSize: 10 }}
                axisLine={false}
                width={34}
                domain={[0, yMax]}
                ticks={[0, yMax / 2, yMax]}
                tickFormatter={(v) => fmtPct(v)}
              />
              <Tooltip
                cursor={{ stroke: INK_2, strokeWidth: 1 }}
                content={
                  <ChartTooltip
                    labelFormatter={(y) => (y === partialYear ? `${y} (partial)` : y)}
                    valueFormatter={(v, p) => `${fmtPct(v)} (${fmtInt(p.payload.count)})`}
                  />
                }
              />
              <Area
                type="linear"
                dataKey="share"
                name="of additions"
                stroke={ACCENT}
                strokeWidth={2}
                fill={ACCENT}
                fillOpacity={0.1}
                activeDot={{ r: 4, stroke: SURFACE, strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </figure>
      ))}
    </div>
  )
}
