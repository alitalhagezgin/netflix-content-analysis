import AdditionsChart from '../charts/AdditionsChart.jsx'
import AudienceChart from '../charts/AudienceChart.jsx'
import CountriesChart from '../charts/CountriesChart.jsx'
import DirectorChart from '../charts/DirectorChart.jsx'
import DurationCharts from '../charts/DurationCharts.jsx'
import GenreMultiples from '../charts/GenreMultiples.jsx'
import Heatmap from '../charts/Heatmap.jsx'
import LagChart from '../charts/LagChart.jsx'
import TvShareChart from '../charts/TvShareChart.jsx'
import DataTable from '../components/DataTable.jsx'
import Section from '../components/Section.jsx'
import { fmtDate, fmtInt, fmtPct, monthShort, yearLabel } from '../lib/format.js'
import * as T from '../lib/takeaways.js'

const pct = (v) => (v === null || v === undefined ? '–' : fmtPct(v, 1))

/** All chart sections, in story order. `type` is the active filter. */
export default function ChartSections({ data, type }) {
  const { meta } = data
  const py = meta.partial_year
  const yearCol = { key: 'year', label: 'Year', align: 'left', format: (y) => yearLabel(y, py) }
  const partialNote = `*${py} is partial: the dataset ends on ${fmtDate(meta.last_date)}.`

  const genres = data.top_genres_by_year[type]
  const countries = data.countries[type]
  const audience = data.audience_mix_by_year.by_type[type]
  const lag = data.lag_distribution

  return (
    <>
      <Section
        id="additions"
        title="How many titles were added each year"
        takeaway={T.additionsTakeaway(data.additions_by_year_type, type)}
        note={`${partialNote} Its bar is lighter.`}
        table={
          <DataTable
            columns={[yearCol, { key: 'Movie', label: 'Movies', format: fmtInt }, { key: 'TV Show', label: 'TV shows', format: fmtInt }, { key: 'All', label: 'Total', format: fmtInt }]}
            rows={data.additions_by_year_type.rows}
          />
        }
      >
        <AdditionsChart data={data.additions_by_year_type} type={type} partialYear={py} />
      </Section>

      <Section
        id="tv-share"
        title="TV shows' share of additions"
        filtered={false}
        takeaway={T.tvShareTakeaway(data.tv_share_by_year, py)}
        note={`${partialNote} Its point is hollow.`}
        table={
          <DataTable
            columns={[yearCol, { key: 'tv', label: 'TV shows', format: fmtInt }, { key: 'total', label: 'All titles', format: fmtInt }, { key: 'tv_share', label: 'TV share', format: pct }]}
            rows={data.tv_share_by_year}
          />
        }
      >
        <TvShareChart rows={data.tv_share_by_year} partialYear={py} />
      </Section>

      <Section
        id="calendar"
        title="When in the year titles arrive"
        takeaway={T.heatmapTakeaway(data.additions_heatmap, type, py)}
        note={`Darker cells mean fewer additions. ${partialNote} Later months have no data.`}
        table={
          <DataTable
            columns={[yearCol, ...Array.from({ length: 12 }, (_, i) => ({ key: i + 1, label: monthShort(i + 1) }))]}
            rows={data.additions_heatmap.years.map((year) => {
              const row = { year }
              data.additions_heatmap.cells
                .filter((c) => c.year === year)
                .forEach((c) => { row[c.month] = c.no_data ? '–' : fmtInt(c[type]) })
              return row
            })}
          />
        }
      >
        <Heatmap data={data.additions_heatmap} type={type} partialYear={py} lastDate={fmtDate(meta.last_date)} />
      </Section>

      <Section
        id="genres"
        title="Which genres are growing"
        takeaway={T.genresTakeaway(genres, type)}
        note={`Each panel shows the share of that year's additions tagged with the genre; a title can carry up to three genre labels. The number is the genre's all-time title count. ${partialNote}`}
        table={
          <DataTable
            columns={[yearCol, { key: 'titles', label: 'Titles added', format: fmtInt }, ...genres.genres.map((g) => ({ key: g, label: g, format: fmtInt }))]}
            rows={genres.rows}
          />
        }
      >
        <GenreMultiples entry={genres} partialYear={py} />
      </Section>

      <Section
        id="countries"
        title="Where titles come from"
        takeaway={T.countriesTakeaway(countries, type, py)}
        note={`Primary country = first country listed. ${fmtInt(countries.unknown_titles)} titles with no country are left out. ${partialNote}`}
        table={
          <DataTable
            columns={[{ key: 'country', label: 'Primary country', align: 'left' }, { key: 'count', label: 'Titles', format: fmtInt }, { key: 'share', label: 'Share of known', format: pct }]}
            rows={countries.top}
          />
        }
      >
        <CountriesChart entry={countries} partialYear={py} />
      </Section>

      <Section
        id="age"
        title="How old titles are when they arrive"
        takeaway={T.lagTakeaway(lag, type)}
        note={`Age = year added − release year. ${lag.excluded_negative} titles dated as added before their release year (data errors) and ${lag.excluded_missing} without a date added are excluded.`}
        table={
          <DataTable
            columns={[{ key: 'bin', label: 'Age when added', align: 'left' }, { key: 'Movie', label: 'Movies', format: fmtInt }, { key: 'Movie_share', label: 'Movie %', format: pct }, { key: 'TV Show', label: 'TV shows', format: fmtInt }, { key: 'TV Show_share', label: 'TV %', format: pct }]}
            rows={lag.bins}
          />
        }
      >
        <LagChart data={lag} type={type} />
      </Section>

      <Section
        id="duration"
        title="Runtime and seasons"
        filtered={false}
        takeaway={T.durationTakeaway(data.movie_duration)}
        note={`Movie runtimes are grouped into 10-minute bins; the last bin holds everything from 180 minutes up (longest: ${data.movie_duration.minutes_stats.max} min).`}
        table={
          <DataTable
            columns={[{ key: 'bin', label: 'Bin', align: 'left' }, { key: 'count', label: 'Titles', format: fmtInt }]}
            rows={[...data.movie_duration.minutes.map((r) => ({ ...r, bin: `${r.bin} min` })), ...data.movie_duration.seasons.map((r) => ({ ...r, bin: `${r.bin} season${r.bin === '1' ? '' : 's'}` }))]}
          />
        }
      >
        <DurationCharts data={data.movie_duration} />
      </Section>

      <Section
        id="audience"
        title="Who the new titles are for"
        takeaway={T.audienceTakeaway(audience, type, py)}
        note={`Kids: TV-Y, TV-Y7, TV-Y7-FV, TV-G, G, PG, TV-PG · Teens: PG-13, TV-14 · Adults: R, NC-17, TV-MA · Unrated: NR, UR or missing. ${partialNote}`}
        table={
          <DataTable
            columns={[yearCol, ...data.audience_mix_by_year.groups.map((g) => ({ key: `${g}_share`, label: g, format: pct })), { key: 'total', label: 'Titles', format: fmtInt }]}
            rows={audience}
          />
        }
      >
        <AudienceChart rows={audience} groups={data.audience_mix_by_year.groups} partialYear={py} />
      </Section>

      <Section
        id="directors"
        title="Missing directors"
        filtered={false}
        takeaway={T.directorTakeaway(data.director_missing_rate)}
        table={
          <DataTable
            columns={[{ key: 'type', label: 'Type', align: 'left' }, { key: 'total', label: 'Titles', format: fmtInt }, { key: 'missing', label: 'No director', format: fmtInt }, { key: 'rate', label: 'Rate', format: pct }]}
            rows={data.director_missing_rate}
          />
        }
      >
        <DirectorChart rows={data.director_missing_rate} />
      </Section>
    </>
  )
}
