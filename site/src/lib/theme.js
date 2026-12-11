// Dark chart theme. Categorical slots come from a palette validated for
// colour-vision deficiency against the #191919 chart surface.
export const SURFACE = '#191919'
export const INK = '#efefef'
export const INK_2 = '#9c9c9c'
export const GRID = '#303030'
export const AXIS = '#474747'

export const TYPE_COLORS = { Movie: '#338ced', 'TV Show': '#e76624' }
export const AUDIENCE_COLORS = {
  Kids: '#338ced',
  Teens: '#e76624',
  Adults: '#00a888',
  Unrated: '#d28e05',
}
export const ACCENT = '#338ced'

// Sequential blue ramp for the heatmap: dark (near zero, recedes into the
// surface) to light (high).
export const SEQUENTIAL = ['#0e3d7e', '#0f4a96', '#1757ac', '#1b64be', '#2370cd', '#257de0',
  '#338ced', '#519ced', '#6aabf1', '#84b9f3', '#9dc8f7', '#b6d5f8']

// Shared Recharts props so every chart has the same recessive chrome.
export const axisProps = {
  stroke: AXIS,
  tick: { fill: INK_2, fontSize: 12 },
  tickLine: false,
}
export const gridProps = { stroke: GRID, vertical: false }
