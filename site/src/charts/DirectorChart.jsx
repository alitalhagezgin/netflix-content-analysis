import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartTooltip from '../components/ChartTooltip.jsx'
import { fmtInt, fmtPct } from '../lib/format.js'
import { axisProps, INK_2, TYPE_COLORS } from '../lib/theme.js'

/** Share of titles with no director listed, by type. */
export default function DirectorChart({ rows }) {
  const data = rows.filter((r) => r.type !== 'All').map((r) => ({ ...r, label: `${r.type}s` }))
  return (
    <ResponsiveContainer width="100%" height={110}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }}>
        <XAxis type="number" hide domain={[0, 1]} />
        <YAxis type="category" dataKey="label" {...axisProps} axisLine={false} width={84} />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,0.04)', stroke: 'none' }}
          content={<ChartTooltip valueFormatter={(v, p) => `${fmtPct(v, 1)} (${fmtInt(p.payload.missing)} of ${fmtInt(p.payload.total)})`} />}
        />
        <Bar dataKey="rate" name="no director" barSize={24} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((r) => (
            <Cell key={r.type} fill={TYPE_COLORS[r.type]} />
          ))}
          <LabelList dataKey="rate" position="right" fill={INK_2} fontSize={12} formatter={(v) => fmtPct(v)} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
