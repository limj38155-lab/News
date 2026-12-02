#!/usr/bin/env python3
"""
Signal Daily 智能处理层
-----------------------
读 scripts/raw.json → 翻译成中文 + 生成摘要 + 分类 + 判断影响度 + 生成 "why"
→ 写出 src/data/signals.ts

两种模式，自动切换：
  A. LLM 模式（推荐）：检测到环境变量 API Key 就用真 AI 做摘要和判断
     - OPENAI_API_KEY   （默认 https://api.openai.com/v1）
     - OPENAI_BASE_URL  （可选，兼容 DeepSeek / Kimi / 通义 / 智谱 / 本地 Ollama）
     - OPENAI_MODEL     （默认 gpt-4o-mini）
  B. 规则模式（无 Key 也能跑）：关键词词典 + 模板，产出可用但不惊艳

用法：
  python3 scripts/enrich.py                       # 自动选模式
  python3 scripts/enrich.py --limit 20            # 只处理 20 条（省 token）
  python3 scripts/enrich.py --mode rule           # 强制规则模式
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_PATH = ROOT / "scripts" / "raw.json"
OUT_PATH = ROOT / "src" / "data" / "signals.ts"


# ══════════════════════════ 免费翻译层 ══════════════════════════

import urllib.parse
import urllib.request


def translate_title(title: str) -> str:
    """无 API Key 时，用 Google Translate 免费接口把标题译成中文。失败则保留原文。"""
    if re.search(r"[\u4e00-\u9fff]", title):
        return title
    if title.isascii() and len(title.split()) <= 2 and all(w[0].isupper() for w in title.split() if w):
        return title  # 很可能是专有名词或标题全大写
    url = (
        "https://translate.googleapis.com/translate_a/single"
        "?client=gtx&sl=auto&tl=zh-CN&dt=t&q=" + urllib.parse.quote(title)
    )
    try:
        with urllib.request.urlopen(url, timeout=20) as resp:
            data = json.loads(resp.read())
        return "".join(seg[0] for seg in data[0] if seg and seg[0]).strip()
    except Exception:  # noqa: BLE001
        return title


# ══════════════════════════ 分类词典 ══════════════════════════

CATEGORY_RULES: list[tuple[str, list[str]]] = [
    ("Health", [
        "biotech", "cancer", "drug", "clinical", "fda", "genome", "gene", "protein",
        "health", "medical", "hospital", "vaccine", "cell", "diagnos", "patient",
        "生技", "医疗", "药物", "临床", "基因", "疫苗", "癌",
    ]),
    ("AI", [
        "ai ", " ai", "artificial intelligence", "llm", "gpt", "openai", "anthropic",
        "claude", "gemini", "llama", "model", "neural", "transformer", "agent",
        "prompt", "inference", "training", "alignment", "diffusion",
        "人工智能", "大模型", "模型", "智能体", "算法",
    ]),
    ("Business", [
        "funding", "raise", "valuation", "ipo", "acquisition", "acquire", "merger",
        "revenue", "earnings", "investor", "vc ", "series a", "series b",
        "startup", "layoff", "hire", "market cap", "stock",
        "融资", "估值", "上市", "收购", "营收", "裁员", "股价",
    ]),
    ("World", [
        "regulation", "policy", "ban", "sanction", "export control", "tariff",
        "government", "law", "court", "antitrust", "congress", "eu ", "parliament",
        "war", "election", "geopolit",
        "监管", "政策", "禁令", "制裁", "出口管制", "关税", "政府", "法案", "反垄断",
    ]),
    ("Science", [
        "quantum", "physics", "research paper", "arxiv", "study finds", "scientists",
        "experiment", "breakthrough", "nasa", "space", "climate",
        "量子", "物理", "论文", "研究", "科学家", "实验", "太空", "气候",
    ]),
    ("Technology", [
        "chip", "semiconductor", "gpu", "cpu", "nvidia", "amd", "intel", "tsmc",
        "hardware", "device", "iphone", "android", "browser", "app", "launch",
        "release", "opensource", "open-source", "linux", "kernel", "driver",
        "芯片", "半导", "硬件", "设备", "发布", "开源", "浏览器",
    ]),
    ("Culture", [
        "social", "media", "tiktok", "influencer", "culture", "art ", "music",
        "film", "game", "sport", "education", "hype",
        "社会", "文化", "媒体", "教育", "娱乐",
    ]),
]

COUNTRY_RULES: list[tuple[str, str, str]] = [
    # (关键词, 国家, 区域)
    ("united states", "United States", "Americas"),
    (" us ", "United States", "Americas"),
    ("u.s.", "United States", "Americas"),
    ("america", "United States", "Americas"),
    ("openai", "United States", "Americas"),
    ("anthropic", "United States", "Americas"),
    ("google", "United States", "Americas"),
    ("microsoft", "United States", "Americas"),
    ("nvidia", "United States", "Americas"),
    ("apple", "United States", "Americas"),
    ("meta", "United States", "Americas"),
    ("amazon", "United States", "Americas"),
    ("tesla", "United States", "Americas"),
    ("china", "China", "Asia"),
    ("chinese", "China", "Asia"),
    ("beijing", "China", "Asia"),
    ("shenzhen", "China", "Asia"),
    ("alibaba", "China", "Asia"),
    ("deepseek", "China", "Asia"),
    ("huawei", "China", "Asia"),
    ("bytedance", "China", "Asia"),
    ("中国", "China", "Asia"),
    ("北京", "China", "Asia"),
    ("深圳", "China", "Asia"),
    ("japan", "Japan", "Asia"),
    ("tokyo", "Japan", "Asia"),
    ("sony", "Japan", "Asia"),
    ("softbank", "Japan", "Asia"),
    ("日本", "Japan", "Asia"),
    ("south korea", "South Korea", "Asia"),
    ("korea", "South Korea", "Asia"),
    ("samsung", "South Korea", "Asia"),
    ("韓", "South Korea", "Asia"),
    ("한국", "South Korea", "Asia"),
    ("taiwan", "Taiwan, China", "Asia"),
    ("tsmc", "Taiwan, China", "Asia"),
    ("india", "India", "Asia"),
    ("bangalore", "India", "Asia"),
    ("infosys", "India", "Asia"),
    ("singapore", "Singapore", "Asia"),
    ("indonesia", "Indonesia", "Asia"),
    ("vietnam", "Vietnam", "Asia"),
    ("thailand", "Thailand", "Asia"),
    ("malaysia", "Malaysia", "Asia"),
    ("united kingdom", "United Kingdom", "Europe"),
    (" uk ", "United Kingdom", "Europe"),
    ("britain", "United Kingdom", "Europe"),
    ("london", "United Kingdom", "Europe"),
    ("deepmind", "United Kingdom", "Europe"),
    ("germany", "Germany", "Europe"),
    ("berlin", "Germany", "Europe"),
    ("munich", "Germany", "Europe"),
    ("deutsch", "Germany", "Europe"),
    ("france", "France", "Europe"),
    ("paris", "France", "Europe"),
    ("mistral", "France", "Europe"),
    ("français", "France", "Europe"),
    ("netherlands", "Netherlands", "Europe"),
    ("amsterdam", "Netherlands", "Europe"),
    ("asml", "Netherlands", "Europe"),
    ("sweden", "Sweden", "Europe"),
    ("switzerland", "Switzerland", "Europe"),
    ("israel", "Israel", "Middle East"),
    ("tel aviv", "Israel", "Middle East"),
    ("uae", "United Arab Emirates", "Middle East"),
    ("saudi", "Saudi Arabia", "Middle East"),
    ("australia", "Australia", "Oceania"),
    ("canada", "Canada", "Americas"),
    ("toronto", "Canada", "Americas"),
    ("brazil", "Brazil", "Americas"),
    ("european union", "European Union", "Europe"),
    (" eu ", "European Union", "Europe"),
    ("brussels", "European Union", "Europe"),
]

PLAYER_LEXICON = [
    "OpenAI", "Anthropic", "Google", "DeepMind", "Microsoft", "Nvidia", "AMD", "Intel",
    "TSMC", "Apple", "Meta", "Amazon", "AWS", "Tesla", "xAI", "Mistral", "DeepSeek",
    "Alibaba", "Huawei", "Baidu", "ByteDance", "Tencent", "Samsung", "SK Hynix",
    "ASML", "Sony", "SoftBank", "Perplexity", "Cloudflare", "DoorDash", "Stripe",
    "SpaceX", "Nasa", "FDA", "EU", "SEC", "NIST", "MIT", "Stanford",
]

TAG_LEXICON = {
    "芯片": ["chip", "semiconductor", "gpu", "tsmc", "wafer"],
    "大模型": ["llm", "gpt", "claude", "gemini", "llama", "model"],
    "智能体": ["agent", "agentic"],
    "开源": ["open-source", "opensource", "open-weight", "open weights"],
    "融资": ["funding", "raise", "series"],
    "监管": ["regulation", "policy", "antitrust", "ban"],
    "安全": ["security", "vulnerab", "cyber", "encrypt"],
    "量子": ["quantum"],
    "医疗": ["health", "drug", "clinical", "cancer", "biotech"],
    "机器人": ["robot", "humanoid"],
}


def classify(text: str) -> str:
    low = " " + text.lower() + " "
    scores: dict[str, int] = {}
    for cat, words in CATEGORY_RULES:
        score = sum(2 if len(w) > 4 else 1 for w in words if w in low)
        if score:
            scores[cat] = score
    if not scores:
        return "Technology"
    return max(scores.items(), key=lambda kv: kv[1])[0]


def locate(text: str) -> tuple[str, str]:
    low = " " + text.lower() + " "
    for keyword, country, region in COUNTRY_RULES:
        if keyword in low:
            return country, region
    return "Global", "Global"


def extract_players(text: str) -> list[str]:
    found: list[str] = []
    low = text.lower()
    for name in PLAYER_LEXICON:
        if name.lower() in low:
            found.append(name)
    return found[:4]


def extract_tags(text: str) -> list[str]:
    low = text.lower()
    tags = [zh for zh, words in TAG_LEXICON.items() if any(w in low for w in words)]
    return tags[:4]


def rule_impact(item: dict, category: str) -> int:
    score = item.get("score") or 0
    if score >= 400:
        return 5
    if score >= 200:
        return 4
    if score >= 80:
        return 4 if category in ("AI", "Business") else 3
    if score >= 30:
        return 3
    return 3 if category in ("AI", "Business", "World") else 2


# ══════════════════════════ LLM 层 ══════════════════════════

SYSTEM_PROMPT = """你是一个中文科技情报编辑，服务对象是"想消除信息差"的普通读者（不是工程师）。
你的任务是把一条英文（或日德法韩中）原始新闻，转成中文情报卡。

严格要求：
1. title：中文标题，20 字以内，必须点出"谁做了什么"，不要标题党。
2. summary：中文摘要 2-4 句，说清楚"发生了什么 + 关键数字/细节"。不要复述标题。总长不超过 180 字。
3. why：一句话（30-60 字）说明"为什么一个普通的中国读者/创业者/打工人该在意这条"。要具体，不要说"值得关注"这种空话。
4. category：只能从 AI / Technology / Business / World / Health / Science / Culture 中选一个。
5. country：事件主体所在国家，用英文国名（如 United States / China / Japan / European Union / Global）。
6. region：只能从 Americas / Asia / Europe / Middle East / Oceania / Global 中选一个。
7. impact：1-5 的整数。5=改变行业规则，4=重要动向，3=有价值，2=一般，1=花边。
8. players：涉及的公司/机构/人物，中文或英文原名均可，最多 4 个。
9. tags：2-4 个中文标签。

只输出 JSON，不要任何解释、不要 markdown 代码块。字段：title, summary, why, category, country, region, impact, players, tags"""


def llm_available() -> bool:
    return bool(os.environ.get("OPENAI_API_KEY"))


def enrich_with_llm(items: list[dict]) -> list[dict]:
    import urllib.request

    base = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    api_key = os.environ["OPENAI_API_KEY"]
    out: list[dict] = []

    for idx, item in enumerate(items, 1):
        user = (
            f"来源：{item['source']}\n"
            f"原标题：{item['title']}\n"
            f"原文片段：{(item.get('summary') or '（无）')[:500]}\n"
            f"链接：{item.get('url', '')}\n"
            f"原文语言：{item.get('raw_lang', 'en')}"
        )
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user},
            ],
            "temperature": 0.3,
            "response_format": {"type": "json_object"},
        }
        req = urllib.request.Request(
            f"{base}/chat/completions",
            data=json.dumps(payload).encode(),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                body = json.loads(resp.read())
            content = body["choices"][0]["message"]["content"]
            content = re.sub(r"^```(?:json)?|```$", "", content.strip(), flags=re.M).strip()
            enriched = json.loads(content)
            print(f"  [{idx}/{len(items)}] ✓ {enriched.get('title', '')[:40]}", file=sys.stderr)
        except Exception as exc:  # noqa: BLE001
            print(f"  [{idx}/{len(items)}] ✗ LLM 失败，退回规则模式：{exc}", file=sys.stderr)
            enriched = rule_enrich(item)
        enriched["_raw"] = item
        out.append(enriched)
        time.sleep(0.3)
    return out


# ══════════════════════════ 规则兜底 ══════════════════════════

def rule_enrich(item: dict) -> dict:
    text = f"{item['title']} {item.get('summary', '')}"
    category = classify(text)
    country, region = locate(text)

    # 标题：优先用 Google 免费接口翻译成中文；失败则保留原文
    title = translate_title(item["title"].strip())
    title = re.sub(r"\s*[-|]\s*[^-]+$", "", title).strip()
    if not re.search(r"[\u4e00-\u9fff]", title):
        title = re.sub(r"\s*[-|]\s*[^-]+$", "", item["title"].strip()).strip()[:110]

    summary = (item.get("summary") or "").strip()
    if not summary:
        summary = (
            f"这条来自 {item['source']}，抓取时未拿到正文描述，需要点开原文阅读。"
            f"原标题：{item['title']}"
        )[:400]
    summary = summary[:400]

    players = extract_players(text)
    why = (
        f"来自 {item['source']}，涉及 "
        + ("、".join(players) if players else country)
        + f"，属于{category}领域的实际动向，值得快速扫一眼判断是否与你的方向相关。"
    )
    return {
        "title": title,
        "summary": summary,
        "why": why,
        "category": category,
        "country": country,
        "region": region,
        "impact": rule_impact(item, category),
        "players": players,
        "tags": extract_tags(text),
    }


# ══════════════════════════ 输出 TS ══════════════════════════

VALID_CATEGORIES = {"AI", "Technology", "World", "Malaysia", "Business", "Science", "Culture", "Health"}
VALID_REGIONS = {"Global", "Asia", "Europe", "Americas", "Oceania", "Middle East"}


def slugify(text: str, idx: int) -> str:
    ascii_part = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:40]
    return f"{ascii_part or 'signal'}-{idx}"


def coords_for(country: str, region: str) -> list[float] | None:
    # 复制 geo.ts 的关键坐标，保证脚本独立也能跑
    hints: dict[str, list[float]] = {
        'united states': [-98.5795, 39.8283],
        'china': [104.1954, 35.8617],
        'taiwan, china': [120.9605, 23.6978],
        'japan': [138.2529, 36.2048],
        'south korea': [127.7669, 35.9078],
        'india': [78.9629, 20.5937],
        'singapore': [103.8198, 1.3521],
        'malaysia': [101.9758, 4.2105],
        'united kingdom': [-3.4359, 55.3781],
        'germany': [10.4515, 51.1657],
        'france': [2.2137, 46.2276],
        'netherlands': [5.2913, 52.1326],
        'switzerland': [8.2275, 46.8182],
        'sweden': [18.6435, 60.1282],
        'spain': [-3.7492, 40.4637],
        'italy': [12.5674, 41.8719],
        'israel': [34.8516, 31.0461],
        'canada': [-106.3468, 56.1304],
        'brazil': [-51.9253, -14.235],
        'australia': [133.7751, -25.2744],
        'new zealand': [174.886, -40.9006],
        'european union': [4.38, 50.85],
        'global': [0, 20],
    }
    reg: dict[str, list[float]] = {
        'Global': [0, 20],
        'Asia': [104, 18],
        'Europe': [10, 50],
        'Americas': [-82, 12],
        'Oceania': [134, -25],
        'Middle East': [45, 25],
    }
    key = country.strip().lower()
    return hints.get(key) or reg.get(region)


def ts_escape(s: str) -> str:
    return s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ")


def write_ts(entries: list[dict]) -> None:
    lines = [
        "import type { SignalCategory, SignalItem } from '@/types/signals'",
        "",
        "export const categories: Array<{ value: SignalCategory | 'All'; label: string }> = [",
        "  { value: 'All', label: '全部' },",
        "  { value: 'AI', label: 'AI 前沿' },",
        "  { value: 'Technology', label: '科技产品' },",
        "  { value: 'Business', label: '商业与资本' },",
        "  { value: 'World', label: '地缘与政策' },",
        "  { value: 'Health', label: '医疗与生物' },",
        "  { value: 'Science', label: '科学' },",
        "  { value: 'Culture', label: '文化社会' },",
        "]",
        "",
        "export const regions = ['All', 'Global', 'Asia', 'Europe', 'Americas', 'Oceania', 'Middle East'] as const",
        "",
        f"/** 自动生成于 {datetime.now().strftime('%Y-%m-%d %H:%M')}，共 {len(entries)} 条 */",
        "export const seedSignals: SignalItem[] = [",
    ]

    for idx, e in enumerate(entries):
        raw = e["_raw"]
        cat = e["category"] if e["category"] in VALID_CATEGORIES else "Technology"
        region = e["region"] if e["region"] in VALID_REGIONS else "Global"
        pub = raw.get("published_at") or datetime.now().isoformat()
        players = e.get("players") or []
        tags = e.get("tags") or []
        lines += [
            "  {",
            f"    id: '{slugify(raw['title'], idx)}',",
            f"    title: '{ts_escape(e['title'])}',",
            f"    summary: '{ts_escape(e['summary'])}',",
            f"    category: '{cat}',",
            f"    region: '{region}',",
            f"    country: '{ts_escape(e['country'])}',",
            f"    source: '{ts_escape(raw['source'])}',",
            f"    url: '{ts_escape(raw.get('url') or '')}',",
            f"    publishedAt: '{pub}',",
            f"    impact: {int(e['impact']) if 1 <= int(e['impact']) <= 5 else 3},",
            f"    tags: [{', '.join(repr(t) for t in tags)}],",
            "    status: 'verified',",
            f"    coordinates: {coords_for(e['country'], region)},",
            f"    why: '{ts_escape(e['why'])}',",
            f"    players: [{', '.join(repr(p) for p in players)}],",
            "  },",
        ]

    lines += ["]", ""]
    OUT_PATH.write_text("\n".join(lines), encoding="utf-8")


# ══════════════════════════ 主流程 ══════════════════════════

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=None, help="最多处理几条")
    parser.add_argument("--mode", choices=["auto", "llm", "rule"], default="auto")
    parser.add_argument("--merge", action="store_true",
                        help="保留旧数据（按 URL 去重后合并），默认覆盖")
    args = parser.parse_args()

    if not RAW_PATH.exists():
        sys.exit("找不到 scripts/raw.json，请先运行 python3 scripts/collect.py")

    raw = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    if args.limit:
        raw = raw[: args.limit]
    print(f"待处理 {len(raw)} 条", file=sys.stderr)

    use_llm = args.mode == "llm" or (args.mode == "auto" and llm_available())
    if use_llm and not llm_available():
        sys.exit("指定了 llm 模式但没有 OPENAI_API_KEY")

    if use_llm:
        print(f"模式：LLM（{os.environ.get('OPENAI_MODEL', 'gpt-4o-mini')}）", file=sys.stderr)
        entries = enrich_with_llm(raw)
    else:
        print("模式：规则引擎（无 API Key，标题保留原文）", file=sys.stderr)
        entries = [{**rule_enrich(item), "_raw": item} for item in raw]
        print(f"  规则处理完成 {len(entries)} 条", file=sys.stderr)

    write_ts(entries)
    print(f"\n已写入 {OUT_PATH}（{len(entries)} 条）", file=sys.stderr)


if __name__ == "__main__":
    main()
