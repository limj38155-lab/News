import type { SignalItem, SignalRegion } from '@/types/signals'

const coordinateHints: Record<string, [number, number]> = {
  malaysia: [101.9758, 4.2105],
  singapore: [103.8198, 1.3521],
  japan: [138.2529, 36.2048],
  'united states': [-98.5795, 39.8283],
  'european union': [10, 50],
  australia: [133.7751, -25.2744],
  brazil: [-51.9253, -14.235],
  india: [78.9629, 20.5937],
  china: [104.1954, 35.8617],
  indonesia: [113.9213, -0.7893],
  thailand: [101.9925, 15.870],
  vietnam: [108.2772, 14.0583],
  philippines: [121.774, 12.8797],
  'south korea': [127.7669, 35.9078],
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
  return undefined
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
