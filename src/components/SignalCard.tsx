import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatSignalDate } from '@/lib/format'
import type { SignalItem } from '@/types/signals'

interface SignalCardProps {
  item: SignalItem
  isExpanded: boolean
  isSelected: boolean
  onToggle: () => void
  onSelect: () => void
}

const categoryLabel: Record<SignalItem['category'], string> = {
  AI: 'AI 前沿',
  Technology: '科技产品',
  World: '地缘政策',
  Malaysia: '马来西亚',
  Business: '商业资本',
  Science: '科学',
  Culture: '文化社会',
  Health: '医疗生物',
}

const statusLabel: Record<SignalItem['status'], string> = {
  verified: '已核对',
  developing: '发展中',
  watchlist: '观察中',
}

function ImpactMeter({ impact }: { impact: SignalItem['impact'] }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`影响度 ${impact}/5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <span
          key={index}
          className={`h-3 w-1 rounded-full ${index < impact ? 'bg-[#142161]' : 'bg-[#d8d4d0]'}`}
        />
      ))}
    </span>
  )
}

export default function SignalCard({ item, isExpanded, isSelected, onToggle, onSelect }: SignalCardProps) {
  return (
    <article
      className={`group border-b border-[#ddd8d4] py-5 transition-colors duration-200 first:pt-0 last:border-b-0 ${
        isSelected ? 'bg-[#ffffff]/72' : 'bg-transparent hover:bg-[#ffffff]/48'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#66615d]">
        <Badge variant="secondary" className="rounded-full bg-[#dcdcdc] px-2.5 py-1 text-[11px] font-medium text-[#1d1b19] hover:bg-[#dcdcdc]">
          {categoryLabel[item.category]}
        </Badge>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          {formatSignalDate(item.publishedAt)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {item.country}
        </span>
        <Badge variant="outline" className="rounded-full border-[#cfcac6] bg-white/70 text-[#555]">
          {statusLabel[item.status]}
        </Badge>
        <ImpactMeter impact={item.impact} />
        {item.isSample ? <span className="text-[#8a8580]">示例数据</span> : null}
      </div>

      <button
        type="button"
        onClick={() => {
          onSelect()
          onToggle()
        }}
        className="mt-3 block w-full text-left font-display text-xl font-medium leading-tight tracking-[-0.02em] text-[#1d1b19] transition-colors duration-200 hover:text-[#142161] sm:text-2xl"
      >
        {item.title}
      </button>

      <p className={`mt-3 max-w-4xl text-base leading-7 text-[#555] ${isExpanded ? '' : 'line-clamp-3'}`}>
        {item.summary}
      </p>

      {item.why ? (
        <div className="mt-4 max-w-4xl rounded-[0.9rem] border-l-2 border-[#d41515] bg-[#faf7f4] px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#8a8580]">为什么值得看</p>
          <p className="mt-1.5 text-sm leading-6 text-[#33302d]">{item.why}</p>
        </div>
      ) : null}

      {item.players && item.players.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-[#66615d]">
          <span className="text-[#8a8580]">涉及</span>
          {item.players.map((player) => (
            <span key={player} className="rounded-full bg-[#142161]/8 px-2.5 py-1 font-medium text-[#142161]">
              {player}
            </span>
          ))}
        </div>
      ) : null}

      {item.tags.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {item.tags.map((tag) => (
            <span key={tag} className="rounded-full border border-[#d8d4d0] bg-[#f7f5f3] px-2.5 py-1 text-xs text-[#66615d]">
              #{tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium text-[#1d1b19]">{item.source}</span>
        {item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142161]/20 bg-white/70 px-3 text-sm font-medium text-[#142161] transition-colors duration-200 hover:bg-[#142161] hover:text-white"
          >
            阅读原文
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            onSelect()
            onToggle()
          }}
          className="min-h-11 rounded-full px-3 text-sm font-medium text-[#555] hover:bg-white/70 hover:text-[#142161]"
        >
          {isExpanded ? '收起摘要' : '阅读摘要'}
        </Button>
      </div>
    </article>
  )
}
