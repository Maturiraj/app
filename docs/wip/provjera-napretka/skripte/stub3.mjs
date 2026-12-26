import http from 'node:http'; import { readFileSync } from 'node:fs'
const S=process.argv[2]; const J=n=>JSON.parse(readFileSync(`${S}/m5_${n}.json`,'utf8')); const T={studiji_view:J('studiji_view'),pragovi:J('pragovi'),studiji_javno:J('studiji_javno'),fakulteti:J('fakulteti')}
const ROLE={'00000000-0000-4000-8000-000000000001':'free','00000000-0000-4000-8000-000000000002':'starter','00000000-0000-4000-8000-000000000003':'pro','00000000-0000-4000-8000-000000000004':'free'}
const izbor={}, ciljevi={}, bodovi={}
http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{const u=new URL(q.url,'http://x');const j=(o,c=200)=>{s.writeHead(c,{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'});s.end(JSON.stringify(o))}
if(q.method==='OPTIONS')return j({})
const tok=(q.headers.authorization||'').replace('Bearer ','');let sub=null;try{sub=JSON.parse(Buffer.from(tok.split('.')[1],'base64url')).sub}catch{}
if(u.pathname==='/auth/v1/user')return sub?j({id:sub,aud:'authenticated',role:'authenticated',email:ROLE[sub]+'@x.hr',app_metadata:{},user_metadata:{full_name:'Ana'}}):j({code:400,msg:'x'},401)
if(u.pathname.startsWith('/auth/'))return j({})
const one=(q.headers.accept||'').includes('vnd.pgrst.object'); const uid=(u.searchParams.get('user_id')||u.searchParams.get('id')||'').replace('eq.','')||sub
const out=a=>one?(a.length?j(a[0]):j({code:'PGRST116',message:'0 rows',details:'0 rows'},406)):j(a)
const r=u.pathname.match(/\/rpc\/(\w+)/); if(r){const a=JSON.parse(b||'{}');if(r[1]==='claim_free_study'){izbor[a.p_user_id]??=a.p_studij_key;return j(izbor[a.p_user_id])}if(/rate_limit/.test(r[1]))return j(0);return j(null)}
const t=u.pathname.split('/').pop(); const plan=ROLE[uid]
if(t==='profiles')return out(plan?[{id:uid,role:'user',plan_type:plan,pro_expires_at:null,email:plan+'@x.hr'}]:[])
if(t==='subscriptions')return out(plan&&plan!=='free'?[{user_id:uid,plan,status:'active',current_period_end:'2027-12-01T00:00:00Z'}]:[])
if(t==='free_study_choice')return out(izbor[uid]?[{studij_key:izbor[uid]}]:[])
if(t==='user_target_studiji'){if(q.method==='POST'){(ciljevi[sub]??=[]).push({...[].concat(JSON.parse(b))[0],id:'c',active:true});return j(ciljevi[sub],201)}return out(ciljevi[uid]||[])}
if(t==='user_prijemni_scores'){if(q.method==='POST'){bodovi[sub]={...[].concat(JSON.parse(b))[0]};return one?j(bodovi[sub],201):j([bodovi[sub]],201)}return out(bodovi[uid]?[bodovi[uid]]:[])}
if(T[t]){let a=T[t];const sid=u.searchParams.get('studij_id');if(sid)a=a.filter(x=>x.studij_id===sid.replace('eq.',''));if(u.searchParams.get('verified')==='eq.true')a=a.filter(x=>x.verified);const id=u.searchParams.get('id');if(id?.startsWith('eq.'))a=a.filter(x=>x.id===id.slice(3));return out(a)}
return out([])})}).listen(54399,'127.0.0.1')
