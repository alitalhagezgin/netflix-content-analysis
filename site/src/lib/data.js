import { useEffect, useState } from 'react'

// Every chart dataset written by analysis/build_data.py into site/public/data/.
export const DATASETS = [
  'meta',
  'additions_by_year_type',
  'tv_share_by_year',
  'additions_heatmap',
  'top_genres_by_year',
  'countries',
  'lag_distribution',
  'movie_duration',
  'audience_mix_by_year',
  'director_missing_rate',
  'cleaning_report',
]

async function fetchJson(name) {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`)
  if (!res.ok) throw new Error(`Could not load ${name}.json (HTTP ${res.status})`)
  return res.json()
}

/** Loads all datasets once; returns { data, error }. */
export function useDatasets() {
  const [state, setState] = useState({ data: null, error: null })
  useEffect(() => {
    let cancelled = false
    Promise.all(DATASETS.map(fetchJson))
      .then((values) => {
        if (cancelled) return
        const data = Object.fromEntries(DATASETS.map((name, i) => [name, values[i]]))
        setState({ data, error: null })
      })
      .catch((error) => !cancelled && setState({ data: null, error }))
    return () => {
      cancelled = true
    }
  }, [])
  return state
}
