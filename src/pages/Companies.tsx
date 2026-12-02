import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ArrowUpRight, Building2, Search } from 'lucide-react'
import { actionKindMeta, companies } from '@/data/companies'
import { companyActions } from '@/data/companyActions'

export default function Companies() {
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState<string>('all')

  const sectors = useMemo(
    () => Array.from(new Set(companies.map((c) => c.sector))),
    [],
  )

  const countByCompany = useMemo(() => {
    const map: Record<string, number> = {}
    for (const a of companyActions) map[a.company] = (map[a.company] ?? 0) + 1
    return map
  }, [])

  const latestByCompany = useMemo(() => {
    const map: Record<string, { title: string; kind: keyof typeof actionKindMeta }> = {}
    for (const a of [...companyActions].sort((x, y) => +new Date(y.publishedAt) - +new Date(x.publishedAt))) {
      if (!map[a.company]) map[a.company] = { title: a.title, kind: a.kind }
    }
    return map
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return companies
      .filter((c) => sector === 'all' || c.sector === sector)
      .filter((c) => {
        if (!q) return true
        return (
          c.name.toLowerCase().includes(q) ||
          c.zhName.includes(q) ||
          c.ticker.toLowerCase().includes(q) ||
          c.sector.includes(q)
        )
      })
      .sort((a, b) => (countByCompany[b.slug] ?? 0) - (countByCompany[a.slug] ?? 0))
  }, [query, sector, countByCompany])

  return (
    <div className="min-h-screen bg-[#f0eeed] text-[#1a1a1a]">
      <header className="sticky top-0 z-40 border-b border-[#d8d4d0]/80 bg-[#f0eeed]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex min-h-11 items-center gap-2 text-sm font-medium text-[#555]">
            <ArrowLeft className="h-4 w-4" />
            信息流
          </Link>
          <span className="font-display text-base font-medium">公司档案</span>
          <span className="w-[72px] text-right text-xs text-[#8a8580]">{filtered.length} 家</span>
        </div>
      </header>

      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-[#8a8580]">Company files</p>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-[-0.035em] sm:text-5xl">
          点开一家公司，看它最近在干什么。
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[#555]">
          不是股价，是动作：发了什么产品、财报说了什么、谁走了、被谁告了、买了谁。这些比价格更能看懂一家公司。
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8580]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜公司名、代码或行业，例如 nvidia / 台积电 / 半导体"
              className="min-h-12 w-full rounded-full border border-[#d8d4d0] bg-white pl-11 pr-4 text-sm outline-none focus:border-[#142161]/50"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => setSector('all')}
            className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors ${
              sector === 'all'
                ? 'bg-[#142161] text-white'
                : 'border border-[#d8d4d0] bg-white text-[#555] hover:border-[#142161]/40'
            }`}
          >
            全部
          </button>
          {sectors.map((s) => (
            <button
              key={s}
              onClick={() => setSector(s)}
              className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors ${
                sector === s
                  ? 'bg-[#142161] text-white'
                  : 'border border-[#d8d4d0] bg-white text-[#555] hover:border-[#142161]/40'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => {
            const count = countByCompany[c.slug] ?? 0
            const latest = latestByCompany[c.slug]
            return (
              <Link
                key={c.slug}
                to={`/companies/${c.slug}`}
                className="group flex flex-col rounded-[1.15rem] border border-[#d8d4d0] bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-[#142161]/35 hover:shadow-[2px_4px_16px_-6px_rgb(0_0_0/14%)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-xl font-medium tracking-[-0.02em] text-[#161616]">
                      {c.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#8a8580]">
                      {c.zhName}
                      {c.ticker ? ` · ${c.ticker}` : ''}
                    </p>
                  </div>
                  {count > 0 ? (
                    <span className="shrink-0 rounded-full bg-[#142161]/8 px-2.5 py-1 text-xs font-medium text-[#142161]">
                      {count} 条
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-[#f0eeed] px-2.5 py-1 text-xs text-[#a8a29d]">
                      待更新
                    </span>
                  )}
                </div>

                <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#66615d]">{c.oneLiner}</p>

                {latest ? (
                  <div className="mt-auto pt-4">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${actionKindMeta[latest.kind].tone}`}
                      >
                        {actionKindMeta[latest.kind].label}
                      </span>
                      <span className="text-[11px] text-[#a8a29d]">最新</span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#444]">{latest.title}</p>
                  </div>
                ) : (
                  <div className="mt-auto pt-4 text-xs text-[#a8a29d]">
                    近 14 天没有抓到明显动作
                  </div>
                )}

                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#142161] opacity-0 transition-opacity group-hover:opacity-100">
                  打开档案 <ArrowUpRight className="h-3 w-3" />
                </span>
              </Link>
            )
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-16 text-center">
            <Building2 className="mx-auto h-8 w-8 text-[#c9c4bf]" />
            <p className="mt-3 text-[#66615d]">没有匹配的公司</p>
          </div>
        ) : null}
      </section>
    </div>
  )
}
