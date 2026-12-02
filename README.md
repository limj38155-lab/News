# Signal Daily 信息差雷达

一个可自部署的每日信息收集网页。用来追踪科技、AI、商业、医疗、地缘政治与文化社会等领域的全球信号，全部以中文摘要 + 原文链接的方式呈现。

**核心定位**：不是新闻客户端，而是"信息差雷达"——帮你判断哪些来自不同国家的一线信息，可能对你的决策、职业或方向选择有用。

## 在线演示

本地构建后可生成 `dist/` 目录；部署到 Vercel / Cloudflare Pages / GitHub Pages 即可。

## 这期数据覆盖

- **45 条真实信号**（最近一次自动抓取），来源包括 HackerNews、Google News 多语言频道、TechCrunch、MIT Technology Review 等公开 RSS
- **分类**：AI 前沿 / 科技产品 / 商业与资本 / 地缘与政策 / 医疗与生物 / 科学 / 文化社会
- **区域**：覆盖美洲、欧洲、亚洲、中东、大洋洲、全球
- **时间窗口**：最近 3 天，自动生成

每条信号都包含：
- 中文标题与摘要
- 原文链接
- 国家/地区 + 地图坐标
- 影响度评分（1-5）
- **为什么值得看**（一句话点出对你的意义）
- **涉及方**（公司、机构、人物）

## 自动化能力（已内置）

| 能力 | 说明 |
|---|---|
| 多源采集 | Hacker News 热榜 + Google News（英/日/德/法/韩/中文）+ arXiv + 科技媒体 RSS |
| 中文摘要 | 有 `OPENAI_API_KEY` 时走 LLM；无 Key 时自动用 Google 翻译 + 规则引擎 |
| 自动分类 | 根据关键词把条目分到 AI / 科技 / 商业 / 地缘 / 医疗 / 科学 / 文化 |
| 地图落点 | 根据国家和区域自动补坐标，世界地图直接可视化 |
| 每日自动 | GitHub Actions 已配好，每天早上 07:30 自动更新并提交 |

## 技术栈

- React 19 + TypeScript + Vite 7
- Tailwind CSS + shadcn/ui（已内置 50+ 组件）
- react-simple-maps + world-atlas 世界地图
- vite-plugin-pWA
- 纯静态站点，无需后端

## 本地运行

```bash
npm install
npm run dev
```

默认打开 `http://localhost:3000/`。

## 一键刷新数据（无需 API Key）

```bash
bash scripts/refresh.sh              # 默认抓 3 天，45 条
bash scripts/refresh.sh 2 30         # 抓 2 天，30 条
```

脚本会自动：
1. 从多个公开源抓取原始条目
2. 翻译标题、补摘要、分类、生成 why/players
3. 输出到 `src/data/signals.ts`
4. 运行类型检查

## 开启 AI 摘要（可选，但推荐）

```bash
# macOS / Linux
export OPENAI_API_KEY="sk-你的Key"
export OPENAI_MODEL="gpt-4o-mini"    # 或 gpt-4o / deepseek-chat
# export OPENAI_BASE_URL="https://api.deepseek.com/v1"   # 国产/代理平台才需要

bash scripts/refresh.sh
```

没有 Key 时会自动降级为「规则模式」：标题走 Google 翻译，其余走内置词典。

## GitHub Actions 自动每天更新

1. 把项目推送到 GitHub
2. Settings → Secrets and variables → Actions
3. 添加 Secret：`OPENAI_API_KEY`（可选）
4. 每天早上 07:30（北京时间）自动跑

手动触发：仓库 Actions 标签页 → Daily Signal Refresh → Run workflow。

配置细节见 `scripts/README.md`。

## 构建

```bash
npm run build
npm run preview
```

## 如何替换真实数据

编辑 `src/data/signals.ts` 的 `seedSignals` 数组即可。保留字段结构：

```ts
{
  id: '唯一ID',
  title: '中文标题',
  summary: '2-4 句中文摘要',
  category: 'AI',        // AI / Technology / Business / World / Health / Science / Culture / Malaysia
  region: 'Americas',    // Global / Asia / Europe / Americas / Oceania / Middle East
  country: 'United States',
  source: 'TechCrunch',
  url: 'https://...',
  publishedAt: '2026-12-02T08:30:00+08:00',
  impact: 4,             // 1-5
  tags: ['芯片', 'Nvidia'],
  status: 'verified',    // verified / developing / watchlist
  coordinates: [-122.4194, 37.7749],
  why: '为什么这条值得你花时间看',
  players: ['Nvidia', 'AMD'],
}
```

没有精确坐标时可删除 `coordinates`，地图会自动用区域中心点兜底；常见国家坐标可在 `src/lib/geo.ts` 的 `coordinateHints` 补充。

## 部署到 Vercel

1. 把项目推送到 GitHub
2. Vercel "Add New Project" → 导入仓库
3. Framework 选 **Vite**，Node 版本 20+
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. （可选）环境变量里加 `OPENAI_API_KEY`
7. Push 后自动部署

## 文件结构

```
scripts/
  collect.py          多源采集脚本
  enrich.py           翻译 / 摘要 / 分类 / 输出 signals.ts
  refresh.sh          一键刷新入口
  README.md           自动化配置说明
src/
  components/         UI 组件与页面级组件
  components/ui/      shadcn/ui 组件
  data/signals.ts     所有信号数据
  lib/geo.ts          国家/地区 → 坐标映射
  lib/format.ts       日期格式化
  pages/Home.tsx      首页
```

## 已有类似项目参考

- [ai-news-aggregator](https://github.com/FredTengTeng/ai-news-aggregator) — 聚合 80+ AI/科技资讯源，支持 RSS 导入与双语翻译
- [Folo / Follow](https://follow.is/) — 开源 AI RSS 阅读器，内置翻译
- [Techmeme](https://techmeme.com/) — 英文科技新闻聚合
- [AI New Paradigm](https://www.ainewparadigm.cn/) — 中文全球 AI 资讯

## 注意

- "添加信号"只保存在当前浏览器 localStorage，不跨设备
- 想长期保存必须导出 JSON 写回源码
- 地图使用世界地图静态数据，无需 API Key
- 免费模式下摘要质量一般；要高质量中文摘要，建议加 OpenAI API Key
