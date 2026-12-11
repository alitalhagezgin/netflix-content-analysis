export const FILTER_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'Movie', label: 'Movies' },
  { value: 'TV Show', label: 'TV Shows' },
]

/** Segmented control: All / Movies / TV Shows. */
export default function TypeFilter({ value, onChange }) {
  return (
    <div className="filter" role="group" aria-label="Filter charts by title type">
      <span className="filter-label">Type</span>
      {FILTER_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className="filter-btn"
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
