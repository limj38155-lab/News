import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { buildCustomSignal } from '@/lib/geo'
import { isHttpUrl } from '@/lib/format'
import type { SignalCategory, SignalItem, SignalRegion } from '@/types/signals'

interface AddSignalDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (signal: SignalItem) => void
}

const initialForm = {
  title: '',
  summary: '',
  category: 'AI' as SignalCategory,
  region: 'Asia' as SignalRegion,
  country: '',
  source: '',
  url: '',
  impact: '3',
  tags: '',
}

export default function AddSignalDialog({ open, onOpenChange, onAdd }: AddSignalDialogProps) {
  const [form, setForm] = useState(initialForm)

  useEffect(() => {
    if (open) setForm(initialForm)
  }, [open])

  function updateField<Key extends keyof typeof initialForm>(key: Key, value: (typeof initialForm)[Key]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors: string[] = []

    if (!form.title.trim()) errors.push('请填写标题')
    if (!form.summary.trim()) errors.push('请填写摘要')
    if (!form.country.trim()) errors.push('请填写国家/地区')
    if (!form.source.trim()) errors.push('请填写来源')
    if (form.url.trim() && !isHttpUrl(form.url.trim())) errors.push('链接需要以 http:// 或 https:// 开头')

    if (errors.length > 0) {
      toast.error(errors.join('；'))
      return
    }

    const signal = buildCustomSignal({
      title: form.title,
      summary: form.summary,
      category: form.category,
      region: form.region,
      country: form.country,
      source: form.source,
      url: form.url,
      impact: Number(form.impact) as SignalItem['impact'],
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 8),
    })

    onAdd(signal)
    onOpenChange(false)
    toast.success('已添加。数据保存在此浏览器，可导出 JSON 写回源码。')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-[#d8d4d0] bg-[#fbfaf8] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-[-0.02em]">添加今日信号</DialogTitle>
          <DialogDescription className="leading-6 text-[#66615d]">
            先保存到浏览器本地，确认无误后导出 JSON，再粘贴到 `src/data/signals.ts` 作为长期数据。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="signal-category">分类</Label>
              <Select value={form.category} onValueChange={(value) => updateField('category', value as SignalCategory)}>
                <SelectTrigger id="signal-category" className="min-h-11 border-[#cfcac6] bg-white">
                  <SelectValue placeholder="选择分类" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AI">AI 突破</SelectItem>
                  <SelectItem value="Technology">科技</SelectItem>
                  <SelectItem value="World">全球</SelectItem>
                  <SelectItem value="Business">商业与资本</SelectItem>
                  <SelectItem value="Health">医疗与生物</SelectItem>
                  <SelectItem value="Science">科学</SelectItem>
                  <SelectItem value="Culture">文化社会</SelectItem>
                  <SelectItem value="Malaysia">马来西亚</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="signal-region">区域</Label>
              <Select value={form.region} onValueChange={(value) => updateField('region', value as SignalRegion)}>
                <SelectTrigger id="signal-region" className="min-h-11 border-[#cfcac6] bg-white">
                  <SelectValue placeholder="选择区域" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Global">Global</SelectItem>
                  <SelectItem value="Asia">Asia</SelectItem>
                  <SelectItem value="Europe">Europe</SelectItem>
                  <SelectItem value="Americas">Americas</SelectItem>
                  <SelectItem value="Oceania">Oceania</SelectItem>
                  <SelectItem value="Middle East">Middle East</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signal-title">标题</Label>
            <Input
              id="signal-title"
              value={form.title}
              onChange={(event) => updateField('title', event.target.value)}
              placeholder="例如：马来西亚发布新的 AI 产业框架"
              className="min-h-11 border-[#cfcac6] bg-white"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signal-summary">摘要</Label>
            <Textarea
              id="signal-summary"
              value={form.summary}
              onChange={(event) => updateField('summary', event.target.value)}
              placeholder="用 2-4 句话写清楚发生了什么、影响谁、为什么值得追踪。"
              className="min-h-32 border-[#cfcac6] bg-white leading-7"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="signal-country">国家/地区</Label>
              <Input
                id="signal-country"
                value={form.country}
                onChange={(event) => updateField('country', event.target.value)}
                placeholder="United States / China / Global"
                className="min-h-11 border-[#cfcac6] bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="signal-source">来源</Label>
              <Input
                id="signal-source"
                value={form.source}
                onChange={(event) => updateField('source', event.target.value)}
                placeholder="Bernama / Reuters / 官方公告"
                className="min-h-11 border-[#cfcac6] bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <div className="space-y-2">
              <Label htmlFor="signal-url">原文链接（可选）</Label>
              <Input
                id="signal-url"
                value={form.url}
                onChange={(event) => updateField('url', event.target.value)}
                placeholder="https://"
                className="min-h-11 border-[#cfcac6] bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="signal-impact">影响度</Label>
              <Select value={form.impact} onValueChange={(value) => updateField('impact', value)}>
                <SelectTrigger id="signal-impact" className="min-h-11 border-[#cfcac6] bg-white">
                  <SelectValue placeholder="影响度" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                  <SelectItem value="3">3</SelectItem>
                  <SelectItem value="4">4</SelectItem>
                  <SelectItem value="5">5</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signal-tags">标签（用逗号分隔，可选）</Label>
            <Input
              id="signal-tags"
              value={form.tags}
              onChange={(event) => updateField('tags', event.target.value)}
              placeholder="AI, 芯片, 政策"
              className="min-h-11 border-[#cfcac6] bg-white"
            />
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="min-h-11 rounded-full border-[#cfcac6] bg-white px-5">
              取消
            </Button>
            <Button type="submit" className="min-h-11 rounded-full bg-[#142161] px-5 text-white hover:bg-[#0f1950]">
              保存信号
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
