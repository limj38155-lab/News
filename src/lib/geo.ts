import type { SignalItem, SignalRegion } from '@/types/signals'

const coordinateHints: Record<string, [number, number]> = {
  'united states': [-98.5795, 39.8283],
  china: [104.1954, 35.8617],
  'taiwan, china': [120.9605, 23.6978],
  japan: [138.2529, 36.2048],
  'south korea': [127.7669, 35.9078],
  india: [78.9629, 20.5937],
  singapore: [103.8198, 1.3521],
  malaysia: [101.9758, 4.2105],
  indonesia: [113.9213, -0.7893],
  thailand: [101.9925, 15.87],
  vietnam: [108.2772, 14.0583],
  philippines: [121.774, 12.8797],
  pakistan: [69.3451, 30.3753],
  bangladesh: [90.3563, 23.685],
  'united kingdom': [-3.4359, 55.3781],
  ireland: [-8.2439, 53.4129],
  germany: [10.4515, 51.1657],
  france: [2.2137, 46.2276],
  netherlands: [5.2913, 52.1326],
  belgium: [4.4699, 50.5039],
  switzerland: [8.2275, 46.8182],
  sweden: [18.6435, 60.1282],
  norway: [8.4689, 60.472],
  denmark: [9.5018, 56.2639],
  finland: [25.7482, 61.9241],
  spain: [-3.7492, 40.4637],
  italy: [12.5674, 41.8719],
  poland: [19.1451, 51.9194],
  austria: [14.5501, 47.5162],
  portugal: [-8.2245, 39.3999],
  czechia: [15.4729, 49.8175],
  'czech republic': [15.4729, 49.8175],
  ukraine: [31.1656, 48.3794],
  russia: [105.3188, 61.524],
  turkey: [35.2433, 38.9637],
  israel: [34.8516, 31.0461],
  'united arab emirates': [53.8478, 23.4241],
  'saudi arabia': [45.0792, 23.8859],
  qatar: [51.1839, 25.3548],
  egypt: [30.8025, 26.8206],
  'south africa': [22.9375, -30.5595],
  nigeria: [8.6753, 9.082],
  kenya: [37.9062, -0.0236],
  canada: [-106.3468, 56.1304],
  mexico: [-102.5528, 23.6345],
  brazil: [-51.9253, -14.235],
  argentina: [-63.6167, -38.4161],
  chile: [-71.543, -35.6751],
  colombia: [-74.2973, 4.5709],
  australia: [133.7751, -25.2744],
  'new zealand': [174.886, -40.9006],
  'european union': [4.38, 50.85],
  global: [0, 20],
}

const regionCoordinates: Record<SignalRegion, [number, number]> = {
  Global: [0, 20],
  Asia: [104, 18],
  Europe: [10, 50],
  Americas: [-82, 12],
  Oceania: [134, -25],
  'Middle East': [45, 25],
}

export function guessCoordinates(country: string, region: SignalRegion): [number, number] | undefined {
  const key = country.trim().toLowerCase()
  if (coordinateHints[key]) return coordinateHints[key]
  if (key === 'global') return regionCoordinates.Global
  if (!key) return regionCoordinates[region]
  return regionCoordinates[region]
}

export function buildCustomSignal(input: {
  title: string
  summary: string
  category: SignalItem['category']
  region: SignalRegion
  country: string
  source: string
  url?: string
  impact: SignalItem['impact']
  tags: string[]
}): SignalItem {
  const country = input.country.trim()
  return {
    id: `custom-${Date.now()}`,
    title: input.title.trim(),
    summary: input.summary.trim(),
    category: input.category,
    region: input.region,
    country,
    source: input.source.trim(),
    url: input.url?.trim() || undefined,
    publishedAt: new Date().toISOString(),
    impact: input.impact,
    tags: input.tags,
    status: 'watchlist',
    coordinates: guessCoordinates(country, input.region),
    isLocal: input.category === 'Malaysia' || country.toLowerCase().includes('malaysia'),
    isSample: false,
  }
}
