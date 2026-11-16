#!/bin/bash
export PATH="/home/abdulkerim/Downloads/node-v22.12.0-linux-x64/bin:$PATH"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "☕ Restarting Coffee ERP Backend..."

# Kill ALL node dist/main processes
pkill -f "node.*dist/main" 2>/dev/null || true
sleep 3

# Start fresh
cd "$DIR/backend"
set -a && source .env && set +a
node dist/main.js &
BPID=$!
echo "  ✅ Backend started (PID: $BPID)"
sleep 15

# Verify
node -e "
const h=require('http'),d=JSON.stringify({email:'admin@coffeeerp.com',password:'Admin@123456'});
h.request({hostname:'127.0.0.1',port:3000,path:'/api/v1/auth/login',method:'POST',headers:{'Content-Type':'application/json','Content-Length':d.length}},r=>{
  let b='';r.on('data',x=>b+=x);
  r.on('end',()=>{
    const tk=JSON.parse(b)?.data?.accessToken;
    if(tk) console.log('  ✅ Backend is LIVE and accepting requests!');
    else console.log('  ⚠️  Backend started but login returned unexpected response');
  });
}).on('error',e=>console.log('  ❌ Backend not reachable:',e.message)).end(d);
"

echo ""
echo "  🌐 Frontend : http://localhost:5173"
echo "  🚀 Backend  : http://localhost:3000/api/v1"
echo "  📚 Swagger  : http://localhost:3000/api/docs"
echo "  🎙️ AI Voice : AI Assistant → Click 🎙️ mic button"
