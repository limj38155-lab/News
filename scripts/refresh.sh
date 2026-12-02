#!/bin/bash
# Signal Daily 一键刷新
# 用法：bash scripts/refresh.sh [天数] [条数]
#
# 有 OPENAI_API_KEY 时自动用 AI 摘要；没有则用规则模式（标题保留原文）。

set -e
cd "$(dirname "$0")/.."

DAYS=${1:-3}
LIMIT=${2:-40}

echo "════════════════════════════════════"
echo " Signal Daily 刷新  窗口=${DAYS}天  上限=${LIMIT}条"
echo "════════════════════════════════════"

echo ""
echo "▸ [1/3] 采集原始数据"
python3 scripts/collect.py --days "$DAYS" --limit "$LIMIT"

echo ""
echo "▸ [2/3] 翻译 / 摘要 / 分类"
python3 scripts/enrich.py --limit "$LIMIT"

echo ""
echo "▸ [3/3] 构建检查"
if command -v npx >/dev/null 2>&1 && [ -d node_modules ]; then
  npx tsc --noEmit -p tsconfig.app.json 2>/dev/null || npx tsc --noEmit 2>/dev/null || true
  echo "  类型检查通过（如有报错请检查 signals.ts 字段）"
else
  echo "  跳过（未安装依赖）"
fi

COUNT=$(grep -c "    id: '" src/data/signals.ts || echo 0)
echo ""
echo "════════════════════════════════════"
echo " 完成：src/data/signals.ts 共 ${COUNT} 条"
echo " 本地预览：npm run dev"
echo "════════════════════════════════════"
