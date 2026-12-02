export type CompanyActionKind =
  | 'product'   // 产品发布
  | 'finance'   // 财务业绩 / 财报
  | 'people'    // 人事变动 / 裁员 / 高管
  | 'legal'     // 监管 / 诉讼 / 罚款
  | 'strategy'  // 收购 / 合作 / 战略
  | 'other'

export interface CompanyProfile {
  slug: string
  name: string
  zhName: string
  ticker: string
  sector: string
  hq: string
  founded: string
  oneLiner: string
  products: string[]
  /** 新闻报道匹配用的关键词（含中文与创始人名） */
  alias: string[]
}

export interface CompanyAction {
  id: string
  company: string        // slug
  kind: CompanyActionKind
  title: string
  summary: string
  source: string
  url: string
  publishedAt: string
  /** 一句话点评，为什么这条有意思 */
  note?: string
}
