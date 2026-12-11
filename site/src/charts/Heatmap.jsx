import { useState } from 'react'
import { fmtInt, monthLong, monthShort, yearLabel } from '../lib/format.js'
import { SEQUENTIAL } from '../lib/theme.js'

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

function colorFor(value, max) {
  if (!value) return 'var(--surface-2)'
  const idx = Math.min(SEQUENTIAL.length - 1, Math.floor((value / max) * SEQUENTIAL.length))
  return SEQUENTIAL[idx]
}

/** Year x month grid of additions, sequential single-hue scale. */
export default function Heatmap({ data, type, partialYear, lastDate }) {
  const [active, setActive] = useState(null)
  const cells = new Map(data.cells.map((c) => [`${c.year}-${c.month}`, c]))
  const max = Math.max(...data.cells.map((c) => c[type]))

  const describe = (c) => {
    if (c.no_data) return `${monthLong(c.month)} ${c.year}: no data (dataset ends ${lastDate})`
    const partial = c.partial ? ` (through ${lastDate})` : ''
    return `${monthLong(c.month)} ${c.year}${partial}: ${fmtInt(c[type])} added`
  }

  return (
    <div className="heatmap">
      <p className="heatmap-readout" aria-live="polite">
        {active ? describe(active) : 'Hover or focus a cell to see its value.'}
      </p>
      <div className="heatmap-scroll">
        <div className="heatmap-grid" role="grid" aria-label="Titles added per month">
          <span />
          {MONTHS.map((m) => (
            <span key={m} className="heatmap-col" role="columnheader">
              {monthShort(m)}
            </span>
          ))}
          {data.years.map((year) => (
            <div key={year} role="row" style={{ display: 'contents' }}>
              <span className="heatmap-row" role="rowheader">
                {yearLabel(year, partialYear)}
              </span>
              {MONTHS.map((m) => {
                const c = cells.get(`${year}-${m}`)
                return (
                  <span
                    key={m}
                    role="gridcell"
                    tabIndex={0}
                    aria-label={describe(c)}
                    className={`heatmap-cell${c.no_data ? ' no-data' : ''}${c.partial ? ' partial' : ''}${active === c ? ' active' : ''}`}
                    style={c.no_data ? undefined : { backgroundColor: colorFor(c[type], max) }}
                    onMouseEnter={() => setActive(c)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(c)}
                    onBlur={() => setActive(null)}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="heatmap-legend">
        <span>0</span>
        <span className="heatmap-ramp" style={{ background: `linear-gradient(90deg, ${SEQUENTIAL.join(', ')})` }} />
        <span>{fmtInt(max)}</span>
        <span className="heatmap-key no-data" aria-hidden="true" />
        <span>no data</span>
      </div>
    </div>
  )
}
