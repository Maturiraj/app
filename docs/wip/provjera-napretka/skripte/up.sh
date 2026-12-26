S=$(cd "$(dirname "$0")" && pwd); mkdir -p "$S/m5"; cd "${APP:?postavi APP na sastavljenu i izgrađenu kopiju aplikacije}"; export S NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=anon SUPABASE_SERVICE_ROLE_KEY=service AI_ENDPOINTS_ENABLED=true
node $S/stub3.mjs $S > $S/stub3.log 2>&1 & A=$!; node node_modules/next/dist/bin/next start -p 3199 > $S/next.log 2>&1 & N=$!
for i in $(seq 40); do curl -s -o /dev/null localhost:3199/uvjeti && break; sleep .5; done
timeout 100 node $S/$1; kill $A $N
