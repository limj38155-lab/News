import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowUpRight,
  Building2,
  Download,
  Filter,
  Flame,
  Globe2,
  MapPinned,
  Newspaper,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Toaster, toast } from 'sonner'
import AddSignalDialog from '@/components/AddSignalDialog'
import SignalCard from '@/components/SignalCard'

const WorldMap = lazy(() => import('@/components/WorldMap'))
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { categories, regions, seedSignals } from '@/data/signals'
import { formatSignalDate, todayStart, weekStart } from '@/lib/format'
import type { SignalCategory, SignalItem, TimeRange } from '@/types/signals'
import '../App.css'

type CategoryFilter = SignalCategory | 'All'
type RegionFilter = (typeof regions)[number]
type SortMode = 'latest' | 'impact'

const STORAGE_KEY = 'signal-daily-custom-v1'

const timeRanges: Array<{ value: TimeRange; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'today', label: '今日' },
  { value: 'week', label: '近 7 天' },
]

export default function Home() {
  const [customSignals, setCustomSignals] = useState<SignalItem[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('All')
  const [region, setRegion] = useState<RegionFilter>('All')
  const [timeRange, setTimeRange] = useState<TimeRange>('all')
  const [sortMode, setSortMode] = useState<SortMode>('latest')
  const [selectedId, setSelectedId] = useState<string>(seedSignals[0]?.id ?? '')
  const [expandedId, setExpandedId] = useState<string | null>(seedSignals[0]?.id ?? null)
  const [dialogOpen, setDialogOpen] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as SignalItem[]
      if (Array.isArray(parsed)) setCustomSignals(parsed)
    } catch {
      toast.error('本地数据读取失败，已使用示例数据。')
    }
  }, [])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(customSignals))
  }, [customSignals])

  const allSignals = useMemo(() => {
    return [...customSignals, ...seedSignals].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    )
  }, [customSignals])

  const filteredSignals = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const start = timeRange === 'today' ? todayStart() : timeRange === 'week' ? weekStart() : null

    const result = allSignals.filter((item) => {
      const itemDate = new Date(item.publishedAt)
      const matchesTime = start ? itemDate >= start : true
      const matchesCategory = category === 'All' || item.category === category
      const matchesRegion = region === 'All' || item.region === region
      const matchesQuery =
        !normalizedQuery ||
        [item.title, item.summary, item.source, item.country, item.category, ...item.tags]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery)

      return matchesTime && matchesCategory && matchesRegion && matchesQuery
    })

    return result.sort((a, b) => {
      if (sortMode === 'impact') return b.impact - a.impact || new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    })
  }, [allSignals, category, query, region, sortMode, timeRange])

  const selectedSignal = allSignals.find((item) => item.id === selectedId) ?? filteredSignals[0] ?? allSignals[0]
  const localSignals = [...allSignals].filter((item) => item.impact >= 4).slice(0, 5)
  const tickerItems = (filteredSignals.length > 0 ? filteredSignals : allSignals).slice(0, 8)

  const categoryCounts = useMemo(() => {
    return categories.reduce<Record<string, number>>((accumulator, current) => {
      accumulator[current.value] =
        current.value === 'All'
          ? allSignals.length
          : allSignals.filter((item) => item.category === current.value).length
      return accumulator
    }, {})
  }, [allSignals])

  const stats = useMemo(() => {
    return [
      {
        label: '今日更新',
        value: String(allSignals.filter((item) => new Date(item.publishedAt) >= todayStart()).length),
        icon: Radio,
      },
      {
        label: '覆盖国家/地区',
        value: String(new Set(allSignals.map((item) => item.country)).size),
        icon: Globe2,
      },
      {
        label: '高影响信号',
        value: String(allSignals.filter((item) => item.impact >= 4).length),
        icon: Flame,
      },
      {
        label: '涉及国家/机构',
        value: String(new Set(allSignals.flatMap((item) => item.players ?? [])).size),
        icon: MapPinned,
      },
    ]
  }, [allSignals])

  const hasActiveFilters = query !== '' || category !== 'All' || region !== 'All' || timeRange !== 'all'

  function resetFilters() {
    setQuery('')
    setCategory('All')
    setRegion('All')
    setTimeRange('all')
    setSortMode('latest')
  }

  function handleSelectSignal(signal: SignalItem) {
    setSelectedId(signal.id)
  }

  function handleAddSignal(signal: SignalItem) {
    setCustomSignals((current) => [signal, ...current])
    setSelectedId(signal.id)
    setExpandedId(signal.id)
    setCategory('All')
    setRegion('All')
    setTimeRange('all')
    setQuery('')
  }



  function handleExport() {
    const payload = {
      generatedAt: new Date().toISOString(),
      note: 'Signal Daily export. Replace seedSignals in src/data/signals.ts with this array when ready.',
      signals: allSignals,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `signal-daily-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    toast.success('已导出 JSON，可写回 src/data/signals.ts。')
  }

  function handleClearLocal() {
    if (customSignals.length === 0) {
      toast.message('目前没有本地新增记录。')
      return
    }

    const confirmed = window.confirm('确定清空本地新增记录？示例数据不会被删除。')
    if (!confirmed) return
    setCustomSignals([])
    toast.success('已清空本地新增记录。')
  }

  return (
    <div className="min-h-screen bg-[#f0eeed] text-[#1d1b19]">
      <Toaster richColors position="bottom-right" />

      <header className="sticky top-0 z-40 border-b border-[#d8d4d0]/80 bg-[#f0eeed]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="回到顶部">
            <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#142161] text-white">
              <span className="absolute h-6 w-6 rounded-full border border-white/45" />
              <span className="absolute h-3.5 w-3.5 rounded-full border border-white/65" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#d41515]" />
            </span>
            <span>
              <span className="block font-display text-xl font-medium tracking-[-0.02em]">Signal Daily</span>
              <span className="block text-xs uppercase tracking-[0.26em] text-[#66615d]">信息差雷达</span>
            </span>
          </Link>

          <nav className="flex flex-wrap items-center gap-2" aria-label="页面导航">
            {[
              ['#today', '今日速览'],
              ['#map', '全球动态'],
              ['#signals', '分类信号'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center rounded-full border border-transparent bg-white/60 px-4 text-sm font-medium text-[#555] transition-colors duration-200 hover:border-[#cfcac6] hover:bg-white hover:text-[#142161]"
              >
                {label}
              </a>
            ))}
            <Link
              to="/companies"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142161]/25 bg-white px-4 text-sm font-medium text-[#142161] transition-colors hover:bg-[#142161] hover:text-white"
            >
              <Building2 className="h-4 w-4" />
              公司档案
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Badge className="rounded-full bg-[#d41515] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#d41515]">
              <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-white" />
              每日更新
            </Badge>
            <Button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="min-h-11 rounded-full bg-[#142161] px-5 text-white hover:bg-[#0f1950]"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              添加信号
            </Button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-8">
        <section id="today" className="scroll-mt-28 pt-8 sm:pt-10">
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-7">
              <p className="text-sm font-medium uppercase tracking-[0.26em] text-[#66615d]">Daily signal brief</p>
              <h1 className="mt-4 max-w-4xl font-display text-4xl font-medium leading-[0.98] tracking-[-0.055em] text-[#1d1b19] sm:text-6xl lg:text-7xl">
                把每天不该错过的事，
                <span className="text-[#142161]">收进同一个雷达。</span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-8 text-[#555] sm:text-lg">
                一边是 AI 与科技的加速度，一边是商业、地缘、医疗的连锁反应。这里把散落在不同国家的原始报道收进一个界面，附中文摘要、原文链接，以及一句"为什么你该在意"。
              </p>
            </div>

            <div className="col-span-12 lg:col-span-5">
              <div className="grid grid-cols-2 gap-3">
                {stats.map((stat) => {
                  const Icon = stat.icon
                  return (
                    <div key={stat.label} className="rounded-[1.2rem] border border-[#d8d4d0] bg-white/75 p-4 shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)] backdrop-blur-sm">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-[#66615d]">{stat.label}</p>
                        <Icon className="h-4 w-4 text-[#142161]" aria-hidden="true" />
                      </div>
                      <p className="mt-5 font-display text-4xl font-medium tracking-[-0.04em] text-[#1d1b19]">{stat.value}</p>
                    </div>
                  )
                })}
              </div>
              <div className="mt-3 rounded-[1.2rem] border border-[#d8d4d0] bg-[#142161] p-4 text-white shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-white/70">当前筛选</p>
                    <p className="mt-2 font-display text-3xl font-medium tracking-[-0.04em]">{filteredSignals.length}</p>
                    <p className="text-sm text-white/70">条信号可阅读</p>
                  </div>
                  <button
                    type="button"
                    onClick={resetFilters}
                    disabled={!hasActiveFilters}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-medium text-white transition-colors duration-200 hover:bg-white hover:text-[#142161] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    重置
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="signal-ticker mt-8 rounded-[1.4rem] border border-[#d8d4d0] bg-white/70 py-3 backdrop-blur-sm">
            <div className="signal-ticker-track">
              {[...tickerItems, ...tickerItems].map((item, index) => (
                <button
                  key={`${item.id}-${index}`}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id)
                    setExpandedId(item.id)
                    document.getElementById('signals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                  className="mx-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#dcdcdc] bg-[#f7f5f3] px-4 text-sm font-medium text-[#1d1b19] transition-colors duration-200 hover:border-[#142161]/30 hover:text-[#142161]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d41515]" aria-hidden="true" />
                  {item.title}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section id="map" className="mt-10 scroll-mt-28">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.26em] text-[#66615d]">World signal map</p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-[-0.04em] sm:text-4xl">全球动态，一图定位。</h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-[#66615d]">
              每一条都标注了发生在哪个国家/地区。点击红点即可在下方读摘要——很多信号只看标题会误判，看完全文才知道分量。
            </p>
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-8">
              <Suspense
                fallback={
                  <div className="flex min-h-[420px] items-center justify-center rounded-[1.4rem] border border-[#d8d4d0] bg-white/80 text-sm text-[#66615d] shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)]">
                    世界地图加载中…
                  </div>
                }
              >
                <WorldMap signals={allSignals} selectedId={selectedSignal?.id} onSelect={handleSelectSignal} />
              </Suspense>
              {selectedSignal ? (
                <div className="mt-4 rounded-[1.4rem] border border-[#d8d4d0] bg-white/100 p-5 shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)] backdrop-blur-sm">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#66615d]">
                    <Badge className="rounded-full bg-[#142161] px-2.5 py-1 text-white hover:bg-[#142161]">{selectedSignal.category}</Badge>
                    <span>{selectedSignal.country}</span>
                    <span>{formatSignalDate(selectedSignal.publishedAt)}</span>
                    {selectedSignal.url ? (
                      <a
                        href={selectedSignal.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#142161] hover:underline"
                      >
                        打开来源
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-medium tracking-[-0.03em]">{selectedSignal.title}</h3>
                  <p className="mt-3 max-w-4xl text-base leading-7 text-[#555]">{selectedSignal.summary}</p>
                </div>
              ) : null}
            </div>

            <aside className="col-span-12 xl:col-span-4">
              <div className="rounded-[1.4rem] border border-[#d8d4d0] bg-white/75 p-5 shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)] backdrop-blur-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium uppercase tracking-[0.22em] text-[#66615d]">Must read</p>
                    <h3 className="mt-2 font-display text-2xl font-medium tracking-[-0.03em]">本周必看</h3>
                  </div>
                  <Button type="button" variant="outline" onClick={() => setSortMode('impact')} className="min-h-11 rounded-full border-[#cfcac6] bg-white px-4 text-[#142161] hover:bg-[#142161] hover:text-white">
                    按影响排序
                  </Button>
                </div>

                <div className="mt-5 space-y-4">
                  {localSignals.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id)
                        setExpandedId(item.id)
                        document.getElementById('signals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }}
                      className="block w-full border-b border-[#e4dfdb] pb-4 text-left last:border-b-0 last:pb-0"
                    >
                      <span className="text-xs text-[#8a8580]">{formatSignalDate(item.publishedAt)} · {item.source}</span>
                      <span className="mt-1 block text-base font-medium leading-6 text-[#1d1b19] transition-colors duration-200 hover:text-[#142161]">{item.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section id="signals" className="mt-12 scroll-mt-28">
          <div className="grid grid-cols-12 gap-4">
            <aside className="col-span-12 lg:col-span-3">
              <div className="rounded-[1.4rem] border border-[#d8d4d0] bg-white/75 p-5 shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)] backdrop-blur-sm lg:sticky lg:top-28">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-[#142161]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-medium tracking-[-0.03em]">筛选信号</h2>
                </div>

                <div className="relative mt-5">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8580]" aria-hidden="true" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="搜索标题、来源、标签"
                    className="min-h-12 rounded-full border-[#cfcac6] bg-white pl-11 text-base"
                    aria-label="搜索信号"
                  />
                </div>

                <Separator className="my-5 bg-[#ddd8d4]" />

                <div>
                  <p className="text-sm font-medium text-[#66615d]">分类</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {categories.map((item) => {
                      const isActive = category === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => setCategory(item.value)}
                          aria-pressed={isActive}
                          className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors duration-200 ${
                            isActive
                              ? 'border-[#142161] bg-[#142161] text-white'
                              : 'border-[#cfcac6] bg-white/70 text-[#555] hover:border-[#142161]/35 hover:text-[#142161]'
                          }`}
                        >
                          {item.label} <span className="opacity-65">{categoryCounts[item.value] ?? 0}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <Separator className="my-5 bg-[#ddd8d4]" />

                <div>
                  <p className="text-sm font-medium text-[#66615d]">区域</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {regions.map((item) => {
                      const isActive = region === item
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setRegion(item)}
                          aria-pressed={isActive}
                          className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors duration-200 ${
                            isActive
                              ? 'border-[#142161] bg-[#142161] text-white'
                              : 'border-[#cfcac6] bg-white/70 text-[#555] hover:border-[#142161]/35 hover:text-[#142161]'
                          }`}
                        >
                          {item === 'All' ? '全部' : item}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <Separator className="my-5 bg-[#ddd8d4]" />

                <div>
                  <p className="text-sm font-medium text-[#66615d]">时间</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {timeRanges.map((item) => {
                      const isActive = timeRange === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => setTimeRange(item.value)}
                          aria-pressed={isActive}
                          className={`min-h-11 rounded-full border text-sm font-medium transition-colors duration-200 ${
                            isActive
                              ? 'border-[#142161] bg-[#142161] text-white'
                              : 'border-[#cfcac6] bg-white/70 text-[#555] hover:border-[#142161]/35 hover:text-[#142161]'
                          }`}
                        >
                          {item.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <Separator className="my-5 bg-[#ddd8d4]" />

                <div className="rounded-[1.1rem] bg-[#f7f5f3] p-4 text-sm leading-6 text-[#66615d]">
                  <div className="flex items-center gap-2 font-medium text-[#1d1b19]">
                    <Sparkles className="h-4 w-4 text-[#142161]" aria-hidden="true" />
                    替换真实数据
                  </div>
                  <p className="mt-2">把 `src/data/signals.ts` 的 `seedSignals` 换成你收集到的真实新闻，保留同样字段即可。</p>
                </div>
              </div>
            </aside>

            <div className="col-span-12 lg:col-span-9">
              <div className="rounded-[1.4rem] border border-[#d8d4d0] bg-white/60 p-5 shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)] backdrop-blur-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ddd8d4] pb-5">
                  <div>
                    <p className="text-sm font-medium uppercase tracking-[0.22em] text-[#66615d]">Signal stream</p>
                    <h2 className="mt-1 font-display text-3xl font-medium tracking-[-0.04em]">
                      {category === 'All' ? '全部信号' : categories.find((item) => item.value === category)?.label}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-full border border-[#cfcac6] bg-white p-1" role="group" aria-label="排序方式">
                      <button
                        type="button"
                        onClick={() => setSortMode('latest')}
                        aria-pressed={sortMode === 'latest'}
                        className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors duration-200 ${sortMode === 'latest' ? 'bg-[#142161] text-white' : 'text-[#555] hover:text-[#142161]'}`}
                      >
                        最新
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortMode('impact')}
                        aria-pressed={sortMode === 'impact'}
                        className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors duration-200 ${sortMode === 'impact' ? 'bg-[#142161] text-white' : 'text-[#555] hover:text-[#142161]'}`}
                      >
                        高影响
                      </button>
                    </div>
                    <span className="text-sm text-[#66615d]">{filteredSignals.length} 条</span>
                  </div>
                </div>

                <div className="pt-5">
                  {filteredSignals.length > 0 ? (
                    filteredSignals.map((item) => (
                      <SignalCard
                        key={item.id}
                        item={item}
                        isExpanded={expandedId === item.id}
                        isSelected={selectedSignal?.id === item.id}
                        onToggle={() => setExpandedId((current) => (current === item.id ? null : item.id))}
                        onSelect={() => setSelectedId(item.id)}
                      />
                    ))
                  ) : (
                    <div className="rounded-[1.2rem] border border-dashed border-[#c8c2bd] bg-white/60 p-8 text-center">
                      <Newspaper className="mx-auto h-8 w-8 text-[#8a8580]" aria-hidden="true" />
                      <h3 className="mt-4 font-display text-2xl font-medium tracking-[-0.03em]">没有符合条件的信号</h3>
                      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#66615d]">
                        试着放宽分类、区域或时间筛选；也可以添加一条新的本地记录来扩展雷达。
                      </p>
                      <div className="mt-5 flex flex-wrap justify-center gap-2">
                        <Button type="button" variant="outline" onClick={resetFilters} className="min-h-11 rounded-full border-[#cfcac6] bg-white px-5">
                          重置筛选
                        </Button>
                        <Button type="button" onClick={() => setDialogOpen(true)} className="min-h-11 rounded-full bg-[#142161] px-5 text-white hover:bg-[#0f1950]">
                          添加信号
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="mt-12 scroll-mt-28">
          <div className="rounded-[1.4rem] border border-[#d8d4d0] bg-[#142161] p-6 text-white shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)] sm:p-8">
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.26em] text-white/60">Data workflow</p>
                <h2 className="mt-3 max-w-3xl font-display text-3xl font-medium leading-tight tracking-[-0.04em] sm:text-4xl">
                  每天 10 分钟，把别人的一手报道，变成你的判断依据。
                </h2>
                <p className="mt-4 max-w-3xl text-base leading-8 text-white/70">
                  看到有价值的链接，先点"添加信号"存草稿；攒够一批后导出 JSON 写回数据文件，再部署。整个过程不需要服务器。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={handleExport} className="min-h-12 rounded-full border-white/30 bg-transparent px-5 text-white hover:bg-white hover:text-[#142161]">
                  <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                  导出 JSON
                </Button>
                <Button type="button" variant="outline" onClick={handleClearLocal} className="min-h-12 rounded-full border-white/30 bg-transparent px-5 text-white hover:bg-white hover:text-[#142161]">
                  <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                  清空本地
                </Button>
              </div>
            </div>

            <div className="mt-8 grid gap-3 md:grid-cols-3">
              {[
                ['01', '收集', '复制真实新闻链接，写下 2-4 句摘要，标记分类、国家、来源和影响度。'],
                ['02', '预览', '用页面筛选、地图和摘要展开确认阅读体验，不需要的数据可以直接清空本地。'],
                ['03', '入库', '导出 JSON，把数组粘贴到 `src/data/signals.ts`，提交 GitHub 后由 Vercel 自动构建。'],
              ].map(([step, title, description]) => (
                <div key={step} className="rounded-[1.1rem] border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <p className="font-display text-3xl font-medium text-white/45">{step}</p>
                  <h3 className="mt-4 text-lg font-medium">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-white/70">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#d8d4d0] bg-[#e9e6e3]/70">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-8 text-sm text-[#66615d] sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <p>Signal Daily 信息差雷达 · 当前内容为示例结构，可替换为你的每日新闻数据。</p>
          <a href="#top" className="inline-flex min-h-11 items-center font-medium text-[#142161] hover:underline">
            回到顶部
          </a>
        </div>
      </footer>

      <AddSignalDialog open={dialogOpen} onOpenChange={setDialogOpen} onAdd={handleAddSignal} />
    </div>
  )
}
