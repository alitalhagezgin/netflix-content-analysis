/**
 * Recharts tooltip content: value first (strong), series name second, each
 * row keyed by a short line in the series colour.
 */
export default function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }) {
  if (!active || !payload?.length) return null
  const title = labelFormatter ? labelFormatter(label, payload) : label
  return (
    <div className="tooltip">
      <div className="tooltip-title">{title}</div>
      {payload
        .filter((p) => p.value !== null && p.value !== undefined)
        .map((p) => (
          <div className="tooltip-row" key={p.dataKey}>
            <span className="tooltip-key" style={{ background: p.color || p.payload?.fill }} />
            <strong>{valueFormatter ? valueFormatter(p.value, p) : p.value}</strong>
            <span className="tooltip-name">{p.name}</span>
          </div>
        ))}
    </div>
  )
}
