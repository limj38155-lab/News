#!/usr/bin/env python3
"""
Signal Daily 公司动态：翻译 + 输出
----------------------------------
读 scripts/company_actions.json → 标题中文翻译 → 写 src/data/companyActions.ts

有 OPENAI_API_KEY 时用 LLM 翻译并生成一句话点评；
否则用 Google 翻译免费接口 + 模板点评。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE_PATH = ROOT / "scripts" / "company_actions.json"
OUT_PATH = ROOT / "src" / "data" / "companyActions.ts"

KIND_NOTE = {
    "product": "这条是产品线动作，看它想抢谁的市场。",
    "finance": "这条是钱的问题，能反推公司真实处境。",
    "people": "人事往往比新闻稿更早暴露战略转向。",
    "legal": "监管和诉讼会改变一家公司能做什么、不能做什么。",
    "strategy": "资本动作通常意味着格局要变。",
    "other": "值得扫一眼，可能有后续。",
}


def translate(text: str) -> str:
    """Google 翻译免费接口。"""
    if re.search(r"[\u4e00-\u9fff]", text):
        return text
    url = (
        "https://translate.googleapis.com/translate_a/single"
        "?client=gtx&sl=auto&tl=zh-CN&dt=t&q=" + urllib.parse.quote(text)
    )
    try:
        with urllib.request.urlopen(url, timeout=20) as resp:
            data = json.loads(resp.read())
        return "".join(seg[0] for seg in data[0] if seg and seg[0]).strip()
    except Exception:  # noqa: BLE001
        return text


def llm_translate_batch(items: list[dict]) -> list[dict] | None:
    """一次请求翻 10 条，省 token。失败返回 None。"""
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        return None
    base = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")

    prompt = """把下面每条英文公司新闻标题翻成中文，并写一句"为什么这条有意思"（25-45 字，要具体，别写"值得关注"这种空话）。

输入是 JSON 数组，每项有 index/title/kind。
kind 含义：product=产品发布, finance=财务业绩, people=人事变动, legal=监管法律, strategy=战略动作, other=其他

严格只输出 JSON 数组，每项包含 index, title_zh, note。不要 markdown 代码块。"""

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": prompt},
            {"role": "user", "content": json.dumps(
                [{"index": i, "title": it["title"], "kind": it["kind"]} for i, it in enumerate(items)],
                ensure_ascii=False)},
        ],
        "temperature": 0.4,
    }
    req = urllib.request.Request(
        f"{base}/chat/completions",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            body = json.loads(resp.read())
        content = body["choices"][0]["message"]["content"]
        content = re.sub(r"^```(?:json)?|```$", "", content.strip(), flags=re.M).strip()
        parsed = json.loads(content)
        for entry in parsed:
            idx = entry.get("index")
            if isinstance(idx, int) and 0 <= idx < len(items):
                items[idx]["title_zh"] = entry.get("title_zh", items[idx]["title"])
                items[idx]["note"] = entry.get("note", "")
        return items
    except Exception as exc:  # noqa: BLE001
        print(f"  [warn] LLM 失败：{exc}", file=sys.stderr)
        return None


def ts_escape(s: str) -> str:
    return s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ")


def write_ts(actions: list[dict]) -> None:
    lines = [
        "import type { CompanyAction } from '@/types/companies'",
        "",
        f"/** 自动生成于 {datetime.now().strftime('%Y-%m-%d %H:%M')}，共 {len(actions)} 条 */",
        "export const companyActions: CompanyAction[] = [",
    ]
    for i, a in enumerate(actions):
        lines += [
            "  {",
            f"    id: 'act-{i}',",
            f"    company: '{a['company']}',",
            f"    kind: '{a['kind']}',",
            f"    title: '{ts_escape(a['title_zh'])}',",
            f"    summary: '{ts_escape(a.get('summary') or '')}',",
            f"    source: '{ts_escape(a.get('source') or '')}',",
            f"    url: '{ts_escape(a.get('url') or '')}',",
            f"    publishedAt: '{a['publishedAt']}',",
            f"    note: '{ts_escape(a.get('note') or '')}',",
            "  },",
        ]
    lines += ["]", ""]
    OUT_PATH.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["auto", "rule"], default="auto")
    args = parser.parse_args()

    if not CACHE_PATH.exists():
        sys.exit("找不到 scripts/company_actions.json，请先运行 collect_companies.py")

    actions = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    print(f"待处理 {len(actions)} 条公司动态", file=sys.stderr)

    use_llm = args.mode != "rule" and bool(os.environ.get("OPENAI_API_KEY"))

    if use_llm:
        print("模式：LLM 批量翻译", file=sys.stderr)
        for start in range(0, len(actions), 10):
            batch = actions[start:start + 10]
            result = llm_translate_batch(batch)
            if result is None:
                for item in batch:
                    item["title_zh"] = translate(item["title"])
                    item["note"] = KIND_NOTE.get(item["kind"], "")
            print(f"  {min(start + 10, len(actions))}/{len(actions)}", file=sys.stderr)
            time.sleep(0.5)
    else:
        print("模式：Google 翻译 + 模板点评", file=sys.stderr)
        for i, item in enumerate(actions, 1):
            item["title_zh"] = translate(item["title"])
            item["note"] = KIND_NOTE.get(item["kind"], "")
            if i % 10 == 0:
                print(f"  {i}/{len(actions)}", file=sys.stderr)
            time.sleep(0.15)

    write_ts(actions)
    print(f"\n已写入 {OUT_PATH}（{len(actions)} 条）", file=sys.stderr)


if __name__ == "__main__":
    main()
