# Signal Daily 自动化配置

## 本地快速跑

```bash
bash scripts/refresh.sh              # 默认抓 3 天，45 条
bash scripts/refresh.sh 2 30         # 抓 2 天，30 条
```

不需要任何 API Key，也能跑出完整网页。

## 开启 AI 摘要（可选，但推荐）

在命令行设置环境变量后再运行脚本：

```bash
# macOS / Linux
export OPENAI_API_KEY="sk-你的Key"
export OPENAI_MODEL="gpt-4o-mini"    # 或 gpt-4o / deepseek-chat 等
# export OPENAI_BASE_URL="https://api.deepseek.com/v1"   # 国产/代理平台才需要

bash scripts/refresh.sh
```

Windows PowerShell：

```powershell
$env:OPENAI_API_KEY="sk-你的Key"
bash scripts/refresh.sh
```

没有 Key 时会自动降级为「规则模式」：标题走 Google 翻译，摘要/分类/影响度/涉及方走内置词典。

## GitHub Actions 自动每天更新

项目里已有 `.github/workflows/daily.yml`。推送到 GitHub 后：

1. 进入仓库 Settings → Secrets and variables → Actions
2. 添加 Secret：`OPENAI_API_KEY`（可选；不填就是规则模式）
3. 添加 Secret：`OPENAI_BASE_URL`（可选；默认用 OpenAI 官方）
4. 添加 Secret：`OPENAI_MODEL`（可选；默认 `gpt-4o-mini`）
5. 每天早上 07:30（北京时间）会自动跑，生成新数据并提交

手动触发：仓库 Actions 标签页 → Daily Signal Refresh → Run workflow。

## 免费额度和成本参考

- 规则模式：完全免费，但标题/摘要/why 质量一般
- gpt-4o-mini：处理 40 条约消耗 3-6 千 token，约 ¥0.03-0.06；最便宜
- gpt-4o：更准确，约 ¥0.15-0.30/次；建议每周跑一次时再用
- 国产平台（DeepSeek / Kimi / 通义 / 智谱）：价格更低，但可能不支持 `response_format: json_object`，需要改 `enrich.py` 的 prompt 加一句"必须以 JSON 格式返回"

## 自定义来源

编辑 `scripts/collect.py` 里的这些列表：

- `HN_QUERIES` —— Hacker News 搜索关键词
- `GOOGLE_NEWS_FEEDS` —— Google News 多语言查询
- `RSS_FEEDS` —— RSS 源

## 自定义分类和涉及方词典

编辑 `scripts/enrich.py`：

- `CATEGORY_RULES` —— 分类关键词
- `COUNTRY_RULES` —— 国家/地区识别
- `PLAYER_LEXICON` —— 公司和机构名
- `TAG_LEXICON` —— 标签词表

## 部署

### Vercel（推荐）

1. 把项目推送到 GitHub
2. Vercel → Add New Project → 导入仓库
3. Framework Preset 选 **Vite**
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. 设置环境变量 `OPENAI_API_KEY`（可选）
7. 部署后每天 Actions 自动更新并推送，Vercel 会自动重新部署

### Cloudflare Pages

1. 上传 GitHub
2. Pages → Create a project → 导入仓库
3. Build command: `npm run build`
4. Build output directory: `dist`

### GitHub Pages

仓库 Settings → Pages → Source 选 GitHub Actions，使用已有的 workflow 构建并发布。

## 常见问题

**Q: 为什么地图上有些国家没有点？**  
A: `src/lib/geo.ts` 里的坐标映射没覆盖。在 `coordinateHints` 里加国家即可。

**Q: 标题翻译不准确？**  
A: Google 翻译免费接口有 QPS 限制，偶尔会失败。加 `OPENAI_API_KEY` 后用 LLM 模式会更稳。

**Q: 每天 Actions 运行失败？**  
A: 多数是源站临时 403/503。GitHub Actions 第二天会自动重试；也可以点 Actions → Run workflow 手动触发。
