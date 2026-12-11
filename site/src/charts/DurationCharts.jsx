import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import { fmtInt, niceTicks } from '../lib/format.js'
import { axisProps, gridProps, TYPE_COLORS } from '../lib/theme.js'

function Histogram({ rows, color, xLabel, tickFormatter, interval, name }) {
  const ticks = niceTicks(Math.max(...rows.map((r) => r.count)))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 16 }} barCategoryGap={2}>
        <CartesianGrid {...gridProps} />
        <XAxis
          dataKey="bin"
          {...axisProps}
          interval={interval}
          tickFormatter={tickFormatter}
          label={{ value: xLabel, position: 'insideBottom', offset: -12, fill: '#9c9c9c', fontSize: 12 }}
        />
        <YAxis {...axisProps} axisLine={false} width={48} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tickFormatter={fmtInt} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)', stroke: 'none' }} content={<ChartTooltip valueFormatter={fmtInt} />} />
        <Bar dataKey="count" name={name} fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Movie runtime histogram and TV season-count distribution, side by side. */
export default function DurationCharts({ data }) {
  return (
    <div className="chart-grid">
      <div>
        <h3>Movies by runtime</h3>
        <Histogram
          rows={data.minutes}
          color={TYPE_COLORS.Movie}
          name="movies"
          xLabel="minutes"
          interval={2}
          tickFormatter={(b) => b.split('–')[0]}
        />
      </div>
      <div>
        <h3>TV shows by number of seasons</h3>
        <Histogram rows={data.seasons} color={TYPE_COLORS['TV Show']} name="TV shows" xLabel="seasons" interval={0} />
      </div>
    </div>
  )
}
