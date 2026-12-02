#!/bin/bash
# Signal Daily 一键刷新
# 用法：bash scripts/refresh.sh [天数] [条数]
#
# 有 OPENAI_API_KEY 时自动用 AI 摘要；没有则用规则 + Google 翻译。

set -e
cd "$(dirname "$0")/.."

DAYS=${1:-3}
LIMIT=${2:-45}

echo "════════════════════════════════════"
echo " Signal Daily 刷新  窗口=${DAYS}天  上限=${LIMIT}条"
echo "════════════════════════════════════"

echo ""
echo "▸ [1/5] 采集全球信号"
python3 scripts/collect.py --days "$DAYS" --limit "$LIMIT"

echo ""
echo "▸ [2/5] 翻译 / 摘要 / 分类"
python3 scripts/enrich.py --limit "$LIMIT"

echo ""
echo "▸ [3/5] 采集公司动态"
python3 scripts/collect_companies.py --days 14 --per-company 6

echo ""
echo "▸ [4/5] 公司动态翻译"
python3 scripts/enrich_companies.py

echo ""
echo "▸ [5/5] 构建检查"
if command -v npx >/dev/null 2>&1 && [ -d node_modules ]; then
  npx tsc -b --noEmit 2>/dev/null || npx tsc --noEmit 2>/dev/null || true
  echo "  类型检查完成（如有报错请看上方提示）"
else
  echo "  跳过（未安装依赖）"
fi

COUNT=$(grep -c "    id: '" src/data/signals.ts || echo 0)
ACOUNT=$(grep -c "    id: 'act-" src/data/companyActions.ts || echo 0)
echo ""
echo "════════════════════════════════════"
echo " 完成：信号 ${COUNT} 条 / 公司动态 ${ACOUNT} 条"
echo " 本地预览：npm run dev"
echo "════════════════════════════════════"
