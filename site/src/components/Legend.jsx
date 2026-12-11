/** Legend with swatches that mirror the mark (rect for bars, line for lines). */
export default function Legend({ items, shape = 'rect' }) {
  return (
    <ul className="legend">
      {items.map((it) => (
        <li key={it.label}>
          <span className={`swatch swatch-${shape}`} style={{ background: it.color }} aria-hidden="true" />
          {it.label}
        </li>
      ))}
    </ul>
  )
}
