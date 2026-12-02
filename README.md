# Signal Daily 信息差雷达

一个可自部署的每日信息收集网页。用来追踪科技、AI、商业、医疗、地缘政治与文化社会等领域的全球信号，全部以中文摘要 + 原文链接的方式呈现。

**核心定位**：不是新闻客户端，而是"信息差雷达"——帮你判断哪些来自不同国家的一线信息，可能对你的决策、职业或方向选择有用。

## 在线演示

本地构建后可生成 `dist/` 目录；部署到 Vercel / Cloudflare Pages / GitHub Pages 即可。

## 这期数据覆盖

- **53 条真实信号**，来源包括 TechCrunch、MIT Technology Review、Reuters、HackerNews 热榜（按分数排序）等
- **分类**：AI 前沿 / 科技产品 / 商业与资本 / 地缘与政策 / 医疗与生物 / 科学 / 文化社会
- **区域**：覆盖美洲、欧洲、亚洲、中东、大洋洲、全球
- **时间窗口**：2026-11-24 ~ 2026-12-02

每条信号都包含：
- 中文标题与摘要
- 原文链接
- 国家/地区 + 地图坐标
- 影响度评分（1-5）
- **为什么值得看**（一句话点出对你的意义）
- **涉及方**（公司、机构、人物）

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

没有精确坐标时可删除 `coordinates`，地图会自动跳过该条目；常见国家坐标可在 `src/lib/geo.ts` 的 `coordinateHints` 补充。

## 工作流：从看到链接到上线

1. **浏览时发现信号**：在网页点右上角"添加信号"，把标题、摘要、链接、分类、国家填进去，保存在当前浏览器
2. **攒够一批**：回到"数据维护"区块，点"导出 JSON"
3. **写回源码**：把 JSON 数组替换到 `src/data/signals.ts`
4. **提交部署**：push 到 GitHub，Vercel 会自动重新构建

## 自动化的下一步

当前版本是"手动录入 + 静态展示"。如果想自动化，建议：

- **采集层**：用 GitHub Actions 跑 Python 脚本，抓 RSS / API（如 Hacker News Algolia、NewsAPI、Techmeme、各站点 RSS）
- **摘要/翻译层**：用 OpenAI / Gemini / 国产大模型 API 生成中文摘要和"为什么值得看"
- **过滤层**：按关键词 + 影响度规则打分，保留高价值条目
- **入库层**：自动写 `src/data/signals.ts` 并提交 PR

已有类似开源项目可参考：
- [ai-news-aggregator](https://github.com/FredTengTeng/ai-news-aggregator) — 聚合 80+ AI/科技资讯源，支持 RSS 导入与双语翻译
- [Folo / Follow](https://follow.is/) — 开源 AI RSS 阅读器，内置翻译
- [Techmeme](https://techmeme.com/) — 英文科技新闻聚合
- [AI New Paradigm](https://www.ainewparadigm.cn/) — 中文全球 AI 资讯

## 部署到 Vercel

1. 把项目推送到 GitHub
2. Vercel "Add New Project" → 导入仓库
3. Framework 选 **Vite**，Node 版本 20+
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. Push 后自动部署

## 文件结构

```
src/
  components/      UI 组件与页面级组件
  components/ui/   shadcn/ui 组件
  data/signals.ts  所有信号数据
  lib/geo.ts       国家/地区 → 坐标映射
  lib/format.ts    日期格式化
  pages/Home.tsx   首页
```

## 注意

- "添加信号"只保存在当前浏览器 localStorage，不跨设备
- 想长期保存必须导出 JSON 写回源码
- 地图使用世界地图静态数据，无需 API Key
