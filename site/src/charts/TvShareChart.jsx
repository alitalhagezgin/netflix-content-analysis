import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import { fmtPct, yearLabel } from '../lib/format.js'
import { axisProps, gridProps, INK_2, SURFACE, TYPE_COLORS } from '../lib/theme.js'

/** Share of each year's additions that were TV shows. */
export default function TvShareChart({ rows, partialYear }) {
  const color = TYPE_COLORS['TV Show']
  const lastYear = rows[rows.length - 1].year
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={rows} margin={{ top: 24, right: 40, left: 0, bottom: 0 }}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => yearLabel(y, partialYear)} padding={{ left: 16, right: 16 }} />
        <YAxis {...axisProps} axisLine={false} width={48} domain={[0, 0.5]} ticks={[0, 0.1, 0.2, 0.3, 0.4, 0.5]} tickFormatter={(v) => fmtPct(v)} />
        <Tooltip
          cursor={{ stroke: INK_2, strokeWidth: 1 }}
          content={
            <ChartTooltip
              labelFormatter={(y) => (y === partialYear ? `${y} (partial year)` : y)}
              valueFormatter={(v, p) => `${fmtPct(v, 1)} (${p.payload.tv} of ${p.payload.total})`}
            />
          }
        />
        <Line
          type="linear"
          dataKey="tv_share"
          name="TV share"
          stroke={color}
          strokeWidth={2}
          dot={({ cx, cy, payload }) => (
            <circle
              key={payload.year}
              cx={cx}
              cy={cy}
              r={5}
              fill={payload.partial ? SURFACE : color}
              stroke={payload.partial ? color : SURFACE}
              strokeWidth={2}
            />
          )}
          activeDot={{ r: 6, stroke: SURFACE, strokeWidth: 2 }}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="tv_share"
            content={({ x, y, value, index }) =>
              rows[index].year === lastYear || index === 0 ? (
                <text x={x} y={y - 12} textAnchor="middle" fill={INK_2} fontSize={12}>
                  {fmtPct(value)}
                </text>
              ) : null
            }
          />
        </Line>
      </LineChart>
    </ResponsiveContainer>
  )
}
