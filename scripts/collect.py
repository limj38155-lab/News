#!/usr/bin/env python3
"""
Signal Daily 采集层
-------------------
从多个公开源抓取原始条目，输出 raw.json（未经摘要/翻译的原始数据）。

数据源全部免费、无需 API Key：
  1. Hacker News Algolia API   —— 科技圈最真实的"什么在被讨论"，按点数排序
  2. Google News RSS           —— 多语种（英/日/德/法/韩/中文），天然覆盖"不同国家"
  3. arXiv API                 —— AI 论文最新提交
  4. TechCrunch / The Verge RSS —— 创投与产品动向
  5. Reuters / MIT Tech Review  —— 时政与深度（RSS 可用则用）

用法：
  python3 scripts/collect.py                  # 默认抓最近 3 天
  python3 scripts/collect.py --days 7         # 抓最近 7 天
  python3 scripts/collect.py --limit 60       # 最多保留 60 条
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
RAW_PATH = ROOT / "scripts" / "raw.json"

UA = "Mozilla/5.0 (compatible; SignalDaily/1.0; +https://github.com/)"
TIMEOUT = 25


# ────────────────────────────── 基础工具 ──────────────────────────────

def fetch(url: str, retries: int = 2) -> bytes:
    last_err: Exception | None = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": UA,
                "Accept": "*/*",
                # arXiv / 部分站点会校验 Referer
                "Referer": "https://" + urllib.parse.urlparse(url).netloc + "/",
            })
            with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
                return resp.read()
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"fetch failed: {url} ({last_err})")


def strip_html(text: str) -> str:
    text = re.sub(r"<script.*?</script>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<style.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    # 两轮 unescape：RSS 里常见 &amp;#x2F; 这种二次转义
    for _ in range(2):
        if "&" not in text:
            break
        text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def parse_date(raw: str) -> datetime | None:
    if not raw:
        return None
    raw = raw.strip()
    try:
        return parsedate_to_datetime(raw).astimezone(timezone.utc)
    except Exception:  # noqa: BLE001
        pass
    for fmt in ("%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(raw[:len(fmt) + 6], fmt)
            return dt.replace(tzinfo=dt.tzinfo or timezone.utc).astimezone(timezone.utc)
        except Exception:  # noqa: BLE001
            continue
    return None


# ────────────────────────────── 源 1：Hacker News ──────────────────────────────

HN_QUERIES = [
    "AI", "OpenAI", "Anthropic", "LLM", "Nvidia", "Google Gemini",
    "chip", "robotics", "biotech", "startup funding", "cybersecurity",
    "semiconductor", "quantum", "model release",
]


def collect_hackernews(days: int) -> list[dict]:
    since = int((datetime.now(timezone.utc) - timedelta(days=days)).timestamp())
    items: list[dict] = []
    for query in HN_QUERIES:
        url = (
            "https://hn.algolia.com/api/v1/search_by_date"
            f"?tags=story&query={urllib.parse.quote(query)}"
            f"&numericFilters=points%3E30,created_at_i%3E{since}"
            "&hitsPerPage=8"
        )
        try:
            data = json.loads(fetch(url))
        except Exception as exc:  # noqa: BLE001
            print(f"  [skip] HN '{query}': {exc}", file=sys.stderr)
            continue
        for hit in data.get("hits", []):
            items.append({
                "source": "Hacker News",
                "title": hit.get("title") or "",
                "summary": strip_html(hit.get("story_text") or "")[:600],
                "url": hit.get("url") or f"https://news.ycombinator.com/item?id={hit.get('objectID')}",
                "published_at": hit.get("created_at"),
                "score": hit.get("points") or 0,
                "raw_lang": "en",
            })
        time.sleep(0.4)
    print(f"  HN: {len(items)} 条", file=sys.stderr)
    return items


# ────────────────────────────── 源 2：Google News RSS 多语言 ──────────────────────────────

GOOGLE_NEWS_FEEDS = [
    # (语言-地区, 查询词)
    ("en-US", "artificial intelligence"),
    ("en-US", "semiconductor OR chips"),
    ("en-US", "biotech OR health tech"),
    ("en-US", "startup funding"),
    ("ja", "AI 半導体"),
    ("de", "KI Technologie"),
    ("fr", "intelligence artificielle"),
    ("ko", "인공지능 반도체"),
    ("zh-CN", "人工智能 芯片"),
]


def collect_google_news(days: int) -> list[dict]:
    items: list[dict] = []
    for hl, query in GOOGLE_NEWS_FEEDS:
        lang, region = hl.split("-") if "-" in hl else (hl, hl.upper())
        url = (
            "https://news.google.com/rss/search"
            f"?q={urllib.parse.quote(query + ' when:' + str(days) + 'd')}"
            f"&hl={hl}&gl={region}&ceid={region}:{lang.split('-')[0]}"
        )
        try:
            root = ET.fromstring(fetch(url))
        except Exception as exc:  # noqa: BLE001
            print(f"  [skip] GNews '{hl}/{query}': {exc}", file=sys.stderr)
            continue
        for node in root.iter("item"):
            title = strip_html(node.findtext("title") or "")
            link = (node.findtext("link") or "").strip()
            pub = node.findtext("pubDate") or ""
            desc = strip_html(node.findtext("description") or "")
            src_node = node.find("{*}source")
            publisher = src_node.text if src_node is not None and src_node.text else "Google News"
            # Google News 标题末尾常有 " - 媒体名"，去掉
            title = re.sub(r"\s+-\s+[^-]+$", "", title) if title.endswith(publisher) else title
            items.append({
                "source": publisher,
                "title": title,
                "summary": desc[:600],
                "url": link,
                "published_at": pub,
                "score": 0,
                "raw_lang": lang,
            })
        time.sleep(0.5)
    print(f"  Google News: {len(items)} 条", file=sys.stderr)
    return items


# ────────────────────────────── 源 3：arXiv ──────────────────────────────

def collect_arxiv(days: int) -> list[dict]:
    url = (
        "http://export.arxiv.org/api/query"
        "?search_query=cat:cs.AI+OR+cat:cs.LG+OR+cat:cs.CL"
        "&sortBy=submittedDate&sortOrder=descending&max_results=25"
    )
    items: list[dict] = []
    try:
        root = ET.fromstring(fetch(url))
    except Exception as exc:  # noqa: BLE001
        print(f"  [skip] arXiv: {exc}", file=sys.stderr)
        return items
    ns = {"a": "http://www.w3.org/2005/Atom"}
    for entry in root.findall("a:entry", ns):
        title = strip_html(entry.findtext("a:title", default="", namespaces=ns))
        summary = strip_html(entry.findtext("a:summary", default="", namespaces=ns))[:600]
        published = entry.findtext("a:published", default="", namespaces=ns)
        link = entry.findtext("a:id", default="", namespaces=ns)
        items.append({
            "source": "arXiv",
            "title": title,
            "summary": summary,
            "url": link,
            "published_at": published,
            "score": 0,
            "raw_lang": "en",
        })
    print(f"  arXiv: {len(items)} 条", file=sys.stderr)
    return items


# ────────────────────────────── 源 4：科技媒体 RSS ──────────────────────────────

RSS_FEEDS = [
    ("TechCrunch", "https://techcrunch.com/category/artificial-intelligence/feed/"),
    ("The Verge", "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml"),
    ("MIT Technology Review", "https://www.technologyreview.com/topic/artificial-intelligence/feed"),
    ("Ars Technica", "https://feeds.arstechnica.com/arstechnica/technology-lab"),
    ("VentureBeat", "https://venturebeat.com/category/ai/feed/"),
    ("Rest of World", "https://restofworld.org/feed/latest/"),
]


def collect_rss(days: int) -> list[dict]:
    items: list[dict] = []
    for name, url in RSS_FEEDS:
        try:
            root = ET.fromstring(fetch(url))
        except Exception as exc:  # noqa: BLE001
            print(f"  [skip] RSS {name}: {exc}", file=sys.stderr)
            continue
        for node in root.iter("item"):
            items.append({
                "source": name,
                "title": strip_html(node.findtext("title") or ""),
                "summary": strip_html(node.findtext("description") or "")[:600],
                "url": (node.findtext("link") or "").strip(),
                "published_at": node.findtext("pubDate") or "",
                "score": 0,
                "raw_lang": "en",
            })
        time.sleep(0.4)
    print(f"  RSS: {len(items)} 条", file=sys.stderr)
    return items


# ────────────────────────────── 去重与排序 ──────────────────────────────

def normalize_key(title: str) -> str:
    return re.sub(r"[^a-z0-9]", "", title.lower())[:60]


def dedupe_and_rank(items: list[dict], days: int, limit: int) -> list[dict]:
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    seen: set[str] = set()
    kept: list[dict] = []

    for item in items:
        dt = parse_date(item.get("published_at") or "")
        if dt and dt < cutoff:
            continue
        key = normalize_key(item["title"])
        if not key or key in seen:
            continue
        seen.add(key)
        item["published_at"] = (dt or datetime.now(timezone.utc)).isoformat()
        kept.append(item)

    # 排序：HN 分数为主，同为 0 的按时间倒序
    kept.sort(key=lambda x: (x.get("score") or 0, x["published_at"]), reverse=True)
    return kept[:limit]


# ────────────────────────────── 摘要补全 ──────────────────────────────

# 这些描述是站点模板文案，对读者零价值
JUNK_DESC_PATTERNS = [
    r"^contribute to .+ development",
    r"^github is where people build software",
    r"^skip to (main )?content",
    r"^log in|^sign in|^subscribe",
    r"^access denied|^page not found|^404",
    r"^cookie",
]


def is_junk_summary(text: str) -> bool:
    if not text or len(text.strip()) < 60:
        return True
    low = text.strip().lower()
    return any(re.search(p, low) for p in JUNK_DESC_PATTERNS)


def fetch_page_description(url: str) -> str:
    """原文页没有 RSS 描述时，抓 <meta name=description> 或 og:description。"""
    if not url or not url.startswith("http"):
        return ""
    try:
        raw = fetch(url, retries=1).decode("utf-8", errors="ignore")[:200_000]
    except Exception:  # noqa: BLE001
        return ""
    for pattern in (
        r'<meta[^>]+property=["\']og:description["\'][^>]+content=["\']([^"\']+)',
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:description["\']',
        r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)',
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']description["\']',
    ):
        m = re.search(pattern, raw, flags=re.I)
        if m:
            desc = strip_html(m.group(1))[:600]
            if not is_junk_summary(desc):
                return desc
    return ""


def clean_summaries(items: list[dict]) -> None:
    """清掉垃圾摘要，并剥掉正文里裸露的 URL。"""
    for item in items:
        s = item.get("summary") or ""
        # 去掉裸链接
        s = re.sub(r"https?://\S+", "", s).strip()
        s = re.sub(r"\s{2,}", " ", s)
        item["summary"] = "" if is_junk_summary(s) else s


def backfill_summaries(items: list[dict], need: int = 40) -> None:
    """给没有摘要的条目补 description，最多补 need 条，避免拖太慢。"""
    filled = 0
    for item in items:
        if filled >= need:
            break
        if item.get("summary"):
            continue
        desc = fetch_page_description(item.get("url", ""))
        if desc:
            item["summary"] = desc
            filled += 1
            time.sleep(0.3)
    print(f"  摘要补全: {filled} 条", file=sys.stderr)
    still_empty = sum(1 for i in items if not i.get("summary"))
    print(f"  仍无摘要: {still_empty} 条（将标注为需读原文）", file=sys.stderr)


# ────────────────────────────── 主流程 ──────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=3, help="抓最近几天")
    parser.add_argument("--limit", type=int, default=60, help="最终保留条数")
    args = parser.parse_args()

    print(f"采集窗口：最近 {args.days} 天，最多 {args.limit} 条", file=sys.stderr)

    all_items: list[dict] = []
    collectors = [
        ("Hacker News", collect_hackernews),
        ("Google News", collect_google_news),
        ("arXiv", collect_arxiv),
        ("RSS 媒体", collect_rss),
    ]
    for label, fn in collectors:
        print(f"[{label}]", file=sys.stderr)
        try:
            all_items.extend(fn(args.days))
        except Exception as exc:  # noqa: BLE001
            print(f"  [fail] {label}: {exc}", file=sys.stderr)

    result = dedupe_and_rank(all_items, args.days, args.limit)
    print("[摘要清洗]", file=sys.stderr)
    clean_summaries(result)
    print("[摘要补全]", file=sys.stderr)
    backfill_summaries(result, need=args.limit)
    RAW_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n原始抓取 {len(all_items)} 条 → 去重排序后 {len(result)} 条", file=sys.stderr)
    print(f"已写入 {RAW_PATH}", file=sys.stderr)


if __name__ == "__main__":
    main()
