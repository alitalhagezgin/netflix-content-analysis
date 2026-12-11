import { useState } from 'react'
import TypeFilter from './components/TypeFilter.jsx'
import ChartSections from './sections/ChartSections.jsx'
import CleaningReport from './sections/CleaningReport.jsx'
import { useDatasets } from './lib/data.js'
import { fmtDate, fmtInt } from './lib/format.js'

function Intro({ meta }) {
  const [first, last] = [meta.years[0], meta.years[meta.years.length - 1]]
  return (
    <header className="intro">
      <p className="eyebrow">Catalog analysis · Kaggle dataset</p>
      <h1>
        What Netflix added, {first}–{last}
      </h1>
      <p className="lede">
        A public snapshot of the Netflix catalog lists {fmtInt(meta.titles_total)} titles (
        {fmtInt(meta.titles_by_type.Movie)} movies and {fmtInt(meta.titles_by_type['TV Show'])} TV
        shows) with the date each one was added. After cleaning the data, this page follows what
        arrived each year: how many titles, what kind, from where, for whom and how old.
      </p>
      <ul className="tiles">
        <li>
          <span className="tile-label">Titles</span>
          <span className="tile-value">{fmtInt(meta.titles_total)}</span>
        </li>
        <li>
          <span className="tile-label">Movies</span>
          <span className="tile-value">{fmtInt(meta.titles_by_type.Movie)}</span>
        </li>
        <li>
          <span className="tile-label">TV shows</span>
          <span className="tile-value">{fmtInt(meta.titles_by_type['TV Show'])}</span>
        </li>
        <li>
          <span className="tile-label">Last addition in data</span>
          <span className="tile-value">{fmtDate(meta.last_date)}</span>
        </li>
      </ul>
      <p className="note">
        Year charts cover {first}–{last}, the years with at least {meta.min_titles_per_year}{' '}
        additions ({fmtInt(meta.titles_in_window)} titles). {fmtInt(meta.titles_before_window)}{' '}
        titles added earlier and {meta.titles_without_date} without a date are left out of them.{' '}
        <strong>{meta.partial_year}* is a partial year:</strong> the data ends on{' '}
        {fmtDate(meta.last_date)}.
      </p>
    </header>
  )
}

export default function App() {
  const { data, error } = useDatasets()
  const [type, setType] = useState('All')

  return (
    <>
      <main className="page">
        {error && (
          <p className="status" role="alert">
            The chart data could not be loaded ({error.message}). Reload the page to try again.
          </p>
        )}
        {!data && !error && <p className="status">Loading data…</p>}
        {data && (
          <>
            <Intro meta={data.meta} />
            <div className="filter-bar">
              <TypeFilter value={type} onChange={setType} />
              <p className="filter-hint">Applies to every chart below unless marked otherwise.</p>
            </div>
            <ChartSections data={data} type={type} />
            <CleaningReport report={data.cleaning_report} />
          </>
        )}
      </main>
      <footer className="footer">
        <p>Not affiliated with Netflix. Data: Kaggle (Shivam Bansal), CC0.</p>
      </footer>
    </>
  )
}
