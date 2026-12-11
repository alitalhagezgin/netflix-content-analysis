import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import Legend from '../components/Legend.jsx'
import { fmtInt, fmtPct, yearLabel } from '../lib/format.js'
import { AUDIENCE_COLORS, axisProps, gridProps, SURFACE } from '../lib/theme.js'

/** 100% stacked columns: audience group mix of each year's additions. */
export default function AudienceChart({ rows, groups, partialYear }) {
  const top = groups[groups.length - 1]
  return (
    <>
      <Legend items={groups.map((g) => ({ label: g, color: AUDIENCE_COLORS[g] }))} />
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => yearLabel(y, partialYear)} />
          <YAxis {...axisProps} axisLine={false} width={44} domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={(v) => fmtPct(v)} />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)', stroke: 'none' }}
            content={
              <ChartTooltip
                labelFormatter={(y) => (y === partialYear ? `${y} (partial year)` : y)}
                valueFormatter={(v, p) => `${fmtPct(v, 1)} (${fmtInt(p.payload[p.name])})`}
              />
            }
          />
          {groups.map((g) => (
            <Bar
              key={g}
              dataKey={`${g}_share`}
              name={g}
              stackId="a"
              fill={AUDIENCE_COLORS[g]}
              stroke={SURFACE}
              strokeWidth={2}
              maxBarSize={48}
              radius={g === top ? [4, 4, 0, 0] : 0}
              isAnimationActive={false}
            >
              {rows.map((r) => (
                <Cell key={r.year} fillOpacity={r.partial ? 0.45 : 1} />
              ))}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </>
  )
}
