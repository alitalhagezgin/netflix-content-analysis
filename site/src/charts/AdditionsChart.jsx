import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import Legend from '../components/Legend.jsx'
import { fmtInt, niceTicks, yearLabel } from '../lib/format.js'
import { axisProps, gridProps, INK_2, SURFACE, TYPE_COLORS } from '../lib/theme.js'

const PARTIAL_OPACITY = 0.45

/** Titles added per year, stacked Movie + TV Show (or one type when filtered). */
export default function AdditionsChart({ data, type, partialYear }) {
  const series = type === 'All' ? ['Movie', 'TV Show'] : [type]
  const top = series[series.length - 1]
  const ticks = niceTicks(Math.max(...data.rows.map((r) => r[type])))
  return (
    <>
      {series.length > 1 && (
        <Legend items={series.map((s) => ({ label: s, color: TYPE_COLORS[s] }))} />
      )}
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data.rows} margin={{ top: 24, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => yearLabel(y, partialYear)} />
          <YAxis {...axisProps} axisLine={false} width={48} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tickFormatter={fmtInt} />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)', stroke: 'none' }}
            content={
              <ChartTooltip
                labelFormatter={(y) => (y === partialYear ? `${y} (partial year)` : y)}
                valueFormatter={fmtInt}
              />
            }
          />
          {series.map((s) => (
            <Bar
              key={s}
              dataKey={s}
              name={s}
              stackId="a"
              fill={TYPE_COLORS[s]}
              stroke={SURFACE}
              strokeWidth={series.length > 1 ? 2 : 0}
              maxBarSize={48}
              radius={s === top ? [4, 4, 0, 0] : 0}
              isAnimationActive={false}
            >
              {data.rows.map((r) => (
                <Cell key={r.year} fillOpacity={r.partial ? PARTIAL_OPACITY : 1} />
              ))}
              {s === top && (
                <LabelList
                  dataKey={type}
                  position="top"
                  fill={INK_2}
                  fontSize={12}
                  formatter={fmtInt}
                />
              )}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </>
  )
}
