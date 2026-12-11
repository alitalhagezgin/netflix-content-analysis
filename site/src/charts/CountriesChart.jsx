import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import { fmtInt, fmtPct, yearLabel } from '../lib/format.js'
import { ACCENT, axisProps, GRID, INK_2, SURFACE } from '../lib/theme.js'

/** Top primary countries (bars) and the non-US share of additions per year (line). */
export default function CountriesChart({ entry, partialYear }) {
  const rows = entry.non_us_share_by_year
  return (
    <div className="chart-grid countries">
      <div>
        <h3>Top {entry.top.length} primary countries (titles)</h3>
        <ResponsiveContainer width="100%" height={entry.top.length * 26 + 20}>
          <BarChart data={entry.top} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="country" {...axisProps} axisLine={false} width={128} interval={0} />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)', stroke: 'none' }}
              content={<ChartTooltip valueFormatter={(v, p) => `${fmtInt(v)} (${fmtPct(p.payload.share, 1)} of known)`} />}
            />
            <Bar dataKey="count" name="titles" fill={ACCENT} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="count" position="right" fill={INK_2} fontSize={12} formatter={fmtInt} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div>
        <h3>Share of additions from outside the US</h3>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={rows} margin={{ top: 16, right: 24, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => yearLabel(y, partialYear)} padding={{ left: 12, right: 12 }} />
            <YAxis {...axisProps} axisLine={false} width={44} domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={(v) => fmtPct(v)} />
            <Tooltip
              cursor={{ stroke: INK_2, strokeWidth: 1 }}
              content={
                <ChartTooltip
                  labelFormatter={(y) => (y === partialYear ? `${y} (partial year)` : y)}
                  valueFormatter={(v, p) => `${fmtPct(v, 1)} (${fmtInt(p.payload.non_us)} of ${fmtInt(p.payload.known)})`}
                />
              }
            />
            <Line
              type="linear"
              dataKey="non_us_share"
              name="non-US"
              stroke={ACCENT}
              strokeWidth={2}
              dot={({ cx, cy, payload }) => (
                <circle key={payload.year} cx={cx} cy={cy} r={5} fill={payload.partial ? SURFACE : ACCENT} stroke={payload.partial ? ACCENT : SURFACE} strokeWidth={2} />
              )}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
