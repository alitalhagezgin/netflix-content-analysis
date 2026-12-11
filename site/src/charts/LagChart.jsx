import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import Legend from '../components/Legend.jsx'
import { fmtInt, fmtPct, niceTicks } from '../lib/format.js'
import { axisProps, gridProps, TYPE_COLORS } from '../lib/theme.js'

/** Age of titles when added (year_added - release_year), as a share of each type. */
export default function LagChart({ data, type }) {
  const series = type === 'All' ? ['Movie', 'TV Show'] : [type]
  const ticks = niceTicks(Math.max(...data.bins.flatMap((b) => series.map((s) => b[`${s}_share`]))))
  return (
    <>
      {series.length > 1 && <Legend items={series.map((s) => ({ label: `${s}s`, color: TYPE_COLORS[s] }))} />}
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data.bins} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="bin" {...axisProps} interval={0} />
          <YAxis {...axisProps} axisLine={false} width={44} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tickFormatter={(v) => fmtPct(v)} />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)', stroke: 'none' }}
            content={
              <ChartTooltip
                labelFormatter={(b) => `Age when added: ${b}`}
                valueFormatter={(v, p) => `${fmtPct(v, 1)} (${fmtInt(p.payload[p.dataKey.replace('_share', '')])})`}
              />
            }
          />
          {series.map((s) => (
            <Bar key={s} dataKey={`${s}_share`} name={`${s}s`} fill={TYPE_COLORS[s]} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </>
  )
}
