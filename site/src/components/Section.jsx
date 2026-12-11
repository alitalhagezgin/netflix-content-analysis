/**
 * One story section: heading, computed takeaway, chart, footnote and an
 * optional data-table view so no value is only reachable by hovering.
 */
export default function Section({ id, title, takeaway, filtered, note, table, children }) {
  return (
    <section className="section" id={id} aria-labelledby={`${id}-title`}>
      <header className="section-head">
        <h2 id={`${id}-title`}>{title}</h2>
        {filtered === false && <span className="chip">Shows both types · filter not applied</span>}
      </header>
      {takeaway && <p className="takeaway">{takeaway}</p>}
      <div className="chart">{children}</div>
      {note && <p className="note">{note}</p>}
      {table}
    </section>
  )
}
