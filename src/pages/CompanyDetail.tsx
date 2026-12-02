import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Globe2,
  Layers,
  Radio,
} from 'lucide-react'
import { actionKindMeta, companies, findCompany } from '@/data/companies'
import { companyActions } from '@/data/companyActions'
import { formatSignalDate } from '@/lib/format'
import type { CompanyActionKind } from '@/types/companies'

const kindOrder: CompanyActionKind[] = ['product', 'finance', 'people', 'legal', 'strategy', 'other']

export default function CompanyDetail() {
  const { slug = '' } = useParams<{ slug: string }>()
  const company = findCompany(slug)
  const [filter, setFilter] = useState<CompanyActionKind | 'all'>('all')

  const actions = useMemo(() => {
    return companyActions
      .filter((a) => a.company === slug)
      .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt))
  }, [slug])

  const filtered = filter === 'all' ? actions : actions.filter((a) => a.kind === filter)

  const kindCounts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const a of actions) map[a.kind] = (map[a.kind] ?? 0) + 1
    return map
  }, [actions])

  if (!company) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-24 text-center">
        <p className="font-display text-3xl">找不到这家公司</p>
        <p className="mt-3 text-[#66615d]">可能链接有误，回到公司列表看看。</p>
        <Link
          to="/companies"
          className="mt-8 inline-flex min-h-11 items-center rounded-full bg-[#142161] px-6 text-sm font-medium text-white"
        >
          返回公司列表
        </Link>
      </div>
    )
  }

  const related = companies
    .filter((c) => c.sector === company.sector && c.slug !== company.slug)
    .slice(0, 4)

  return (
    <div id="top" className="min-h-screen bg-[#f0eeed] text-[#1a1a1a]">
      {/* 顶栏 */}
      <header className="sticky top-0 z-40 border-b border-[#d8d4d0]/80 bg-[#f0eeed]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link to="/companies" className="flex min-h-11 items-center gap-2 text-sm font-medium text-[#555]">
            <ArrowLeft className="h-4 w-4" />
            公司列表
          </Link>
          <Link to="/" className="flex items-center gap-2.5">
            <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#142161]">
              <span className="absolute h-4.5 w-4.5 rounded-full border border-white/45" />
              <span className="h-1 w-1 rounded-full bg-[#d41515]" />
            </span>
            <span className="font-display text-base font-medium">Signal Daily</span>
          </Link>
        </div>
      </header>

      {/* 公司头部 */}
      <section className="border-b border-[#d8d4d0]/70 bg-[#f7f5f3]">
        <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 sm:py-12">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#142161]/8 px-3 py-1 text-xs font-medium text-[#142161]">
                  {company.sector}
                </span>
                {company.ticker ? (
                  <span className="rounded-full border border-[#d8d4d0] bg-white px-3 py-1 font-mono text-xs font-medium text-[#555]">
                    {company.ticker}
                  </span>
                ) : (
                  <span className="rounded-full border border-[#d8d4d0] bg-white px-3 py-1 text-xs text-[#66615d]">
                    未上市
                  </span>
                )}
              </div>

              <h1 className="mt-4 font-display text-4xl font-medium tracking-[-0.035em] sm:text-5xl">
                {company.name}
              </h1>
              <p className="mt-1.5 text-lg text-[#66615d]">{company.zhName}</p>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[#444]">{company.oneLiner}</p>

              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#66615d]">
                <span className="inline-flex items-center gap-1.5">
                  <Globe2 className="h-4 w-4" />
                  {company.hq}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4" />
                  成立于 {company.founded}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Radio className="h-4 w-4" />
                  近期 {actions.length} 条动态
                </span>
              </div>
            </div>

            <div className="w-full shrink-0 rounded-[1.4rem] border border-[#d8d4d0] bg-white p-5 sm:w-[280px]">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8a8580]">主要产品线</p>
              <ul className="mt-3 space-y-2">
                {company.products.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm text-[#33302d]">
                    <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#142161]/60" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 动态列表 */}
      <section className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#8a8580]">Recent moves</p>
            <h2 className="mt-1.5 font-display text-2xl font-medium tracking-[-0.025em]">最近的动作</h2>
          </div>
          <p className="text-sm text-[#66615d]">产品 / 财报 / 人事 / 监管 / 战略</p>
        </div>

        {/* 类型筛选 */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors ${
              filter === 'all'
                ? 'bg-[#142161] text-white'
                : 'border border-[#d8d4d0] bg-white text-[#555] hover:border-[#142161]/40'
            }`}
          >
            全部 {actions.length}
          </button>
          {kindOrder
            .filter((k) => kindCounts[k])
            .map((k) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors ${
                  filter === k
                    ? 'bg-[#142161] text-white'
                    : 'border border-[#d8d4d0] bg-white text-[#555] hover:border-[#142161]/40'
                }`}
              >
                {actionKindMeta[k].label} {kindCounts[k]}
              </button>
            ))}
        </div>

        {/* 列表 */}
        <div className="mt-6 space-y-3">
          {filtered.length === 0 ? (
            <EmptyState companyName={company.zhName} />
          ) : (
            filtered.map((a) => (
              <article
                key={a.id}
                className="group rounded-[1.1rem] border border-[#d8d4d0] bg-white p-5 transition-shadow hover:shadow-[2px_2px_14px_-4px_rgb(0_0_0/12%)]"
              >
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#8a8580]">
                  <span className={`rounded-full px-2.5 py-1 font-medium ${actionKindMeta[a.kind].tone}`}>
                    {actionKindMeta[a.kind].label}
                  </span>
                  <span>{formatSignalDate(a.publishedAt)}</span>
                  <span className="text-[#c9c4bf]">·</span>
                  <span>{a.source}</span>
                </div>

                <h3 className="mt-3 text-lg font-medium leading-snug text-[#161616]">{a.title}</h3>

                {a.summary && a.summary !== a.source ? (
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#66615d]">{a.summary}</p>
                ) : null}

                {a.note ? (
                  <p className="mt-3 border-l-2 border-[#d41515]/60 pl-3 text-sm leading-6 text-[#444]">
                    {a.note}
                  </p>
                ) : null}

                <a
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-[#142161] hover:underline"
                >
                  读原文
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </article>
            ))
          )}
        </div>

        {/* 同行业 */}
        {related.length > 0 ? (
          <div className="mt-12">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#8a8580]">Same sector</p>
            <h3 className="mt-1.5 font-display text-xl font-medium">同赛道公司</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((c) => (
                <Link
                  key={c.slug}
                  to={`/companies/${c.slug}`}
                  className="rounded-[1rem] border border-[#d8d4d0] bg-white p-4 transition-colors hover:border-[#142161]/40"
                >
                  <p className="font-medium text-[#161616]">{c.name}</p>
                  <p className="mt-0.5 text-xs text-[#8a8580]">{c.zhName}</p>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#66615d]">{c.oneLiner}</p>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <footer className="border-t border-[#d8d4d0]/70 px-4 py-8 text-center text-xs text-[#8a8580]">
        <p>公司动态由公开新闻源自动抓取，仅供个人参考。</p>
      </footer>
    </div>
  )
}

function EmptyState({ companyName }: { companyName: string }) {
  return (
    <div className="rounded-[1.2rem] border border-dashed border-[#d8d4d0] bg-white/60 px-6 py-14 text-center">
      <Building2 className="mx-auto h-8 w-8 text-[#c9c4bf]" />
      <p className="mt-4 font-medium text-[#444]">{companyName} 这一类暂时没有新动态</p>
      <p className="mt-2 text-sm text-[#8a8580]">
        数据每天自动抓取一次。换个筛选条件，或者明天再来看看。
      </p>
    </div>
  )
}
