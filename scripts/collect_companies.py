#!/usr/bin/env python3
"""
Signal Daily 公司动态采集
-------------------------
对 companies 名单里的每家公司，从 Google News 检索它最近的新闻，
按"产品发布 / 财务业绩 / 人事变动 / 监管法律 / 战略动作"分类，
输出 src/data/companyActions.ts

用法：
  python3 scripts/collect_companies.py               # 最近 14 天
  python3 scripts/collect_companies.py --days 30     # 最近 30 天
  python3 scripts/collect_companies.py --only nvidia,openai
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "src" / "data" / "companyActions.ts"
CACHE_PATH = ROOT / "scripts" / "company_actions.json"

UA = "Mozilla/5.0 (compatible; SignalDaily/1.0)"

# ────────────── 公司名单（与 src/data/companies.ts 保持同步）──────────────
COMPANIES: list[dict] = [
    {"slug": "nvidia", "query": '"Nvidia"', "extra": ["英伟达"]},
    {"slug": "openai", "query": '"OpenAI" OR "ChatGPT"', "extra": ["OpenAI", "ChatGPT"]},
    {"slug": "anthropic", "query": '"Anthropic" OR "Claude AI"', "extra": ["Anthropic", "Claude"]},
    {"slug": "google", "query": '"Google" OR "Alphabet" OR "Gemini AI"', "extra": ["Google", "Alphabet", "谷歌"]},
    {"slug": "microsoft", "query": '"Microsoft" OR "Copilot" OR "Azure"', "extra": ["Microsoft", "微软"]},
    {"slug": "apple", "query": '"Apple" OR "iPhone" OR "Apple Intelligence"', "extra": ["Apple", "苹果"]},
    {"slug": "meta", "query": '"Meta" OR "Facebook" OR "Llama"', "extra": ["Meta", "Facebook"]},
    {"slug": "amazon", "query": '"Amazon" OR "AWS"', "extra": ["Amazon", "亚马逊"]},
    {"slug": "tesla", "query": '"Tesla" OR "Elon Musk"', "extra": ["Tesla", "特斯拉"]},
    {"slug": "tsmc", "query": '"TSMC" OR "Taiwan Semiconductor"', "extra": ["TSMC", "台积电"]},
    {"slug": "amd", "query": '"AMD"', "extra": ["AMD"]},
    {"slug": "intel", "query": '"Intel"', "extra": ["Intel", "英特尔"]},
    {"slug": "broadcom", "query": '"Broadcom"', "extra": ["Broadcom", "博通"]},
    {"slug": "salesforce", "query": '"Salesforce"', "extra": ["Salesforce"]},
    {"slug": "palantir", "query": '"Palantir"', "extra": ["Palantir"]},
    {"slug": "netflix", "query": '"Netflix"', "extra": ["Netflix", "奈飞"]},
    {"slug": "disney", "query": '"Disney"', "extra": ["Disney", "迪士尼"]},
    {"slug": "boeing", "query": '"Boeing"', "extra": ["Boeing", "波音"]},
    {"slug": "coca-cola", "query": '"Coca-Cola"', "extra": ["Coca-Cola", "可口可乐"]},
    {"slug": "walmart", "query": '"Walmart"', "extra": ["Walmart", "沃尔玛"]},
    {"slug": "jpmorgan", "query": '"JPMorgan" OR "JPMorgan Chase"', "extra": ["JPMorgan", "摩根大通"]},
    {"slug": "goldman", "query": '"Goldman Sachs"', "extra": ["Goldman Sachs", "高盛"]},
    {"slug": "visa", "query": '"Visa Inc" OR "Visa card network"', "extra": ["Visa"]},
    {"slug": "stripe", "query": '"Stripe" payments', "extra": ["Stripe"]},
    {"slug": "spacex", "query": '"SpaceX" OR "Starlink"', "extra": ["SpaceX", "Starlink"]},
    {"slug": "samsung", "query": '"Samsung"', "extra": ["Samsung", "三星"]},
    {"slug": "alibaba", "query": '"Alibaba" OR "Qwen"', "extra": ["Alibaba", "阿里巴巴"]},
    {"slug": "tencent", "query": '"Tencent"', "extra": ["Tencent", "腾讯"]},
    {"slug": "bytedance", "query": '"ByteDance" OR "TikTok"', "extra": ["ByteDance", "字节跳动", "TikTok"]},
    {"slug": "deepseek", "query": '"DeepSeek"', "extra": ["DeepSeek", "深度求索"]},
]

# ────────────── 行动类型识别 ──────────────
ACTION_RULES: list[tuple[str, list[str]]] = [
    ("finance", [
        "earnings", "revenue", "profit", "quarterly", "q1", "q2", "q3", "q4",
        "fiscal", "guidance", "beats estimates", "misses estimates", "stock surge",
        "stock drop", "market cap", "valuation", "ipo", "财报", "营收", "利润", "业绩",
    ]),
    ("people", [
        "layoff", "lays off", "hiring", "hires", "ceo", "cto", "cfo", "resign",
        "steps down", "appoints", "executive", "workforce", "union", "strike",
        "裁员", "离职", "高管", "任命", "工会", "罢工",
    ]),
    ("legal", [
        "lawsuit", "sues", "sued", "antitrust", "investigation", "fine", "penalty",
        "regulator", "court", "judge", "settlement", "ban", "compliance", "probe",
        "诉讼", "反垄断", "调查", "罚款", "监管", "禁令",
    ]),
    ("product", [
        "launch", "launches", "unveils", "announces", "releases", "introduces",
        "new model", "update", "rollout", "debut", "unveiling", "ships",
        "发布", "推出", "上线", "新品", "更新",
    ]),
    ("strategy", [
        "acquire", "acquisition", "merger", "partnership", "invest", "stake",
        "deal", "joint venture", "expansion", "spinoff", "restructur",
        "收购", "合并", "合作", "投资", "重组",
    ]),
]


def classify_action(title: str, summary: str) -> str:
    text = " " + f"{title} {summary}".lower() + " "
    best, best_score = "other", 0
    for kind, words in ACTION_RULES:
        score = sum(1 for w in words if w in text)
        if score > best_score:
            best, best_score = kind, score
    return best


def strip_html(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text)
    for _ in range(2):
        if "&" not in text:
            break
        text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def fetch(url: str, retries: int = 2) -> bytes:
    last: Exception | None = None
    for i in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read()
        except Exception as exc:  # noqa: BLE001
            last = exc
            if i < retries:
                time.sleep(1.5 * (i + 1))
    raise RuntimeError(str(last))


def google_news(query: str, days: int) -> list[dict]:
    url = (
        "https://news.google.com/rss/search"
        f"?q={urllib.parse.quote(query + f' when:{days}d')}"
        "&hl=en-US&gl=US&ceid=US:en"
    )
    try:
        root = ET.fromstring(fetch(url))
    except Exception as exc:  # noqa: BLE001
        print(f"    [skip] {exc}", file=sys.stderr)
        return []

    items: list[dict] = []
    for node in root.iter("item"):
        title = strip_html(node.findtext("title") or "")
        link = (node.findtext("link") or "").strip()
        desc = strip_html(node.findtext("description") or "")
        pub = node.findtext("pubDate") or ""
        src_node = node.find("{*}source")
        publisher = src_node.text if src_node is not None and src_node.text else "Google News"
        if title.endswith(publisher):
            title = re.sub(r"\s+-\s+[^-]+$", "", title).strip()

        try:
            dt = parsedate_to_datetime(pub).astimezone(timezone.utc)
        except Exception:  # noqa: BLE001
            dt = datetime.now(timezone.utc)

        # 描述里一般重复一遍标题，去掉
        desc = desc.replace(title, "").strip(" -–—")
        items.append({
            "title": title,
            "url": link,
            "source": publisher,
            "summary": desc[:400],
            "publishedAt": dt.isoformat(),
            "kind": classify_action(title, desc),
        })
    return items


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=14)
    parser.add_argument("--per-company", type=int, default=6, help="每家公司最多保留几条")
    parser.add_argument("--only", default="", help="逗号分隔的 slug，只跑这些公司")
    args = parser.parse_args()

    targets = COMPANIES
    if args.only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        targets = [c for c in COMPANIES if c["slug"] in wanted]

    all_actions: list[dict] = []
    seen_titles: set[str] = set()

    for idx, company in enumerate(targets, 1):
        print(f"[{idx}/{len(targets)}] {company['slug']}", file=sys.stderr)
        news = google_news(company["query"], args.days)

        # 只保留标题里真的提到这家公司的（避免 Google 误召回）
        keywords = [k.lower() for k in company["extra"]] + [company["slug"].lower()]
        relevant = []
        for item in news:
            low = (item["title"] + " " + item["summary"]).lower()
            if not any(k in low for k in keywords):
                continue
            key = re.sub(r"[^a-z0-9]", "", item["title"].lower())[:50]
            if key in seen_titles:
                continue
            seen_titles.add(key)
            relevant.append(item)

        # 按行动类型打散，保证每种类型都有机会出现
        by_kind: dict[str, list[dict]] = {}
        for item in relevant:
            by_kind.setdefault(item["kind"], []).append(item)

        picked: list[dict] = []
        per_kind = max(1, args.per_company // 3)
        for kind, group in by_kind.items():
            picked.extend(group[:per_kind])
        picked = sorted(picked, key=lambda x: x["publishedAt"], reverse=True)[: args.per_company]

        for item in picked:
            all_actions.append({**item, "company": company["slug"]})

        print(f"    {len(news)} 条召回 → {len(picked)} 条采用", file=sys.stderr)
        time.sleep(0.6)

    CACHE_PATH.write_text(json.dumps(all_actions, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n共 {len(all_actions)} 条公司动态，已写入 {CACHE_PATH}", file=sys.stderr)
    print("下一步：python3 scripts/enrich_companies.py", file=sys.stderr)


if __name__ == "__main__":
    main()
