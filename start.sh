#!/bin/bash
set -e
export PATH="/home/abdulkerim/Downloads/node-v22.12.0-linux-x64/bin:$PATH"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo ""
echo "☕ ============================================="
echo "   Design Flavor Coffee ERP — Starting Up..."
echo "==============================================="
echo ""

# Kill old processes
pkill -f "node.*dist/main" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
sleep 2

# ── Backend ─────────────────────────────────────
cd "$DIR/backend"
set -a && source .env && set +a
node dist/main.js > /tmp/coffee-erp-backend.log 2>&1 &
BPID=$!
echo "  ✅ Backend starting (PID: $BPID)..."
sleep 12

# Check if backend started OK
if tail -3 /tmp/coffee-erp-backend.log | grep -q "successfully started"; then
  echo "  ✅ Backend is UP!"
else
  echo "  ⚠️  Backend may still be starting... check /tmp/coffee-erp-backend.log"
fi

# ── Frontend ─────────────────────────────────────
cd "$DIR/frontend"
npm run dev > /tmp/coffee-erp-frontend.log 2>&1 &
FPID=$!
echo "  ✅ Frontend starting (PID: $FPID)..."
sleep 5

echo ""
echo "══════════════════════════════════════════════════"
echo "  ☕ Design Flavor Coffee ERP is running!"
echo ""
echo "  🌐 Frontend  : http://localhost:5173"
echo "  🚀 Backend   : http://localhost:3000/api/v1"
echo "  📚 Swagger   : http://localhost:3000/api/docs"
echo "  🎙️ AI Voice  : AI Assistant → Click 🎙️ mic"
echo ""
echo "  Login: admin@coffeeerp.com"
echo "  Pass : Admin@123456"
echo "══════════════════════════════════════════════════"
echo ""
echo "  Phase 4 Modules:"
echo "  ✅ Quality Control (Inspections + Cupping)"
echo "  ✅ Green Coffee Processing (Wet/Dry)"
echo "  ✅ Approvals Workflow"
echo "  ✅ Notifications Center (live bell)"
echo "  ✅ Audit Trail (with JSON diff viewer)"
echo "  ✅ AI Voice Chat (mic input + voice reply)"
echo "══════════════════════════════════════════════════"
