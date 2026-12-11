import { fmtInt } from '../lib/format.js'

const list = (ids) => (ids.length ? ids.join(', ') : 'none')
const counts = (obj) => Object.entries(obj).map(([k, v]) => `${k} ${fmtInt(v)}`).join(' · ')

// One readable line per step, built from that step's `details` in the report.
const NOTES = {
  strip_and_dedupe: (d) =>
    `${d.duplicates_removed} exact duplicates removed. Whitespace stripped: ${counts(d.stripped_cells_per_column) || 'none'}.`,
  parse_date_added: (d) =>
    `${d.missing_dates} missing and ${d.unparseable_dates} unparseable dates kept as empty (NaT). Range ${d.min_date} to ${d.max_date}.`,
  fix_misplaced_duration: (d) => `Duration found in rating for: ${list(d.affected_show_ids)}.`,
  split_duration: (d) => `Units: ${counts(d.unit_counts)}. Movies are all "min", TV shows all "season" (asserted).`,
  fill_unknown: (d) => `Filled with "Unknown": ${counts(d.filled_with_unknown)}. Nothing imputed.`,
  add_primary_country: (d) =>
    `Values starting with a comma: ${list(d.leading_comma_show_ids)}. ${fmtInt(d.unknown_primary_country)} titles have no country.`,
  map_audience_group: (d) => `${counts(d.group_counts)}. ${d.missing_rating_as_unrated} missing ratings counted as Unrated.`,
  add_lag_years: (d) =>
    `${d.negative_lag_rows} titles added before their release year: kept, flagged, left out of the age chart. ${d.missing_lag} have no lag (no date added).`,
}

function missingChanges(changes) {
  const entries = Object.entries(changes)
  if (!entries.length) return '–'
  return entries
    .map(([col, { before, after }]) => (before === null || before === undefined ? `${col}: new (${fmtInt(after)} empty)` : `${col}: ${fmtInt(before)} → ${fmtInt(after)}`))
    .join('; ')
}

/** Renders cleaning_report.json as before/after tables. */
export default function CleaningReport({ report }) {
  const tiles = [
    ['Rows raw → clean', `${fmtInt(report.rows_raw)} → ${fmtInt(report.rows_clean)}`],
    ['Duplicates removed', fmtInt(report.duplicates_removed)],
    ['Unparseable dates', fmtInt(report.unparseable_dates)],
    ['Missing dates', fmtInt(report.missing_dates)],
    ['Misplaced durations fixed', fmtInt(report.misplaced_durations_fixed)],
    ['Negative lags flagged', fmtInt(report.negative_lag_rows)],
  ]
  return (
    <section className="section" id="cleaning" aria-labelledby="cleaning-title">
      <header className="section-head">
        <h2 id="cleaning-title">Data cleaning</h2>
      </header>
      <p className="takeaway">
        Every number above comes from a cleaned copy of the raw file, built by {report.steps.length} tested steps in{' '}
        <code>analysis/clean.py</code>. The raw CSV is never modified. These tables are rendered straight from{' '}
        <code>cleaning_report.json</code>.
      </p>
      <ul className="tiles tiles-small">
        {tiles.map(([label, value]) => (
          <li key={label}>
            <span className="tile-label">{label}</span>
            <span className="tile-value">{value}</span>
          </li>
        ))}
      </ul>

      <div className="chart table-card">
        <h3>Step by step</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" className="left">#</th>
                <th scope="col" className="left">Step</th>
                <th scope="col">Rows before</th>
                <th scope="col">Rows after</th>
                <th scope="col">Values fixed</th>
                <th scope="col" className="left">Missing values (before → after)</th>
                <th scope="col" className="left">Notes</th>
              </tr>
            </thead>
            <tbody>
              {report.steps.map((s) => (
                <tr key={s.name}>
                  <td className="left">{s.step}</td>
                  <td className="left wrap">{s.description}</td>
                  <td>{fmtInt(s.rows_before)}</td>
                  <td>{fmtInt(s.rows_after)}</td>
                  <td>{fmtInt(s.rows_fixed)}</td>
                  <td className="left wrap">{missingChanges(s.missing_changes)}</td>
                  <td className="left wrap">{NOTES[s.name] ? NOTES[s.name](s.details) : JSON.stringify(s.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="chart table-card">
        <h3>Missing values per original column</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" className="left">Column</th>
                <th scope="col">Raw</th>
                <th scope="col">After cleaning</th>
                <th scope="col">Shown as "Unknown"</th>
              </tr>
            </thead>
            <tbody>
              {report.missing_by_column.map((c) => (
                <tr key={c.column}>
                  <td className="left">
                    <code>{c.column}</code>
                  </td>
                  <td>{fmtInt(c.raw)}</td>
                  <td>{fmtInt(c.clean)}</td>
                  <td>{c.unknown_placeholder ? fmtInt(c.unknown_placeholder) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="note">
        "Values fixed" counts the values each step changed or filled. Rating gains{' '}
        {report.misplaced_durations_fixed} missing values in step 3 because the misplaced durations are moved out of it. Long tables written: {counts(report.long_tables)} rows.
      </p>
    </section>
  )
}
