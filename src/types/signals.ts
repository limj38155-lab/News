export type SignalCategory =
  | 'AI'
  | 'Technology'
  | 'World'
  | 'Malaysia'
  | 'Business'
  | 'Science'
  | 'Culture'
  | 'Health'

export type SignalRegion = 'Global' | 'Asia' | 'Europe' | 'Americas' | 'Oceania' | 'Middle East'

export type SignalStatus = 'verified' | 'developing' | 'watchlist'

export interface SignalItem {
  id: string
  title: string
  summary: string
  category: SignalCategory
  region: SignalRegion
  country: string
  source: string
  url?: string
  publishedAt: string
  impact: 1 | 2 | 3 | 4 | 5
  tags: string[]
  status: SignalStatus
  coordinates?: [number, number]
  isLocal?: boolean
  isSample?: boolean
  /** 为什么这条重要 / 对你意味着什么 */
  why?: string
  /** 涉及的公司、机构、人物 */
  players?: string[]
}

export type TimeRange = 'all' | 'today' | 'week'
