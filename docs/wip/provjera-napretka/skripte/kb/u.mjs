import { FORMULE, izracunaj, PROVJERE, naDesetinku as nk } from './bodovanje.mjs'
import * as PR from './pragovi.mjs'
import { naDesetinku as np, hrBroj, hrRazlika } from './broj.mjs'
const P=PR.PRAGOVI_2025; const R=n=>Math.floor(Math.random()*n)
for(const x of [586.3499999999999,586.35,304.98,654.26,654.3,654.29999999,3.2715*200])console.log(x,nk(x),np(x),hrRazlika(np(np(x)-654.3)))
let n=0,k=0,pres=0
for(const id in FORMULE){const f=FORMULE[id];for(let i=0;i<20000;i++){const r={prosjek:(200+R(301))/100,hr:1+R(100),mat:1+R(100),matRazina:'A',strani:1+R(100),straniRazina:'A',ocjeneMature:(100+R(401))/100,provjere:f.provjera?{[f.provjera]:R(1001)/10}:{}};f.izborni.slice(0,3).forEach((j,q)=>{r[`izb${q+1}Predmet`]=j.predmeti[0];r[`izb${q+1}`]=1+R(100)})
const x=izracunaj(r,id);if(x.bodovi===null)continue;const T=x.dijelovi.reduce((z,d)=>z+BigInt(Math.round(d.bodovi*1e6)),0n);const e=T/100000n>10000n?10000n:T/100000n;n++;if(Math.round(x.bodovi*10)!==Number(e))k++
if(P[id]){const pr=BigInt(Math.round(P[id]*1e6));if((T>=pr)!==(nk(x.bodovi-P[id])>=0))pres++}}}
console.log({n,krivo:k,krivaPresuda:pres})
let z=0;for(let a=0;a<=10000;a++)for(const p of Object.values(P)){if(!Number.isFinite(p))continue;const q=Math.round(p*10);if(Math.round(np(a/10-p)*10)!==a-q)z++}console.log('krive razlike',z,'pragovi s 2 decimale',Object.values(P).filter(p=>Number.isFinite(p)&&Math.abs(p*10-Math.round(p*10))>1e-6).length)
for(const id in PROVJERE){const p=PROVJERE[id];for(let c=0;c<=10000;c++){const e=BigInt(c)*BigInt(Math.round(p.max*100)),g=BigInt(Math.round(p.prag*100))*10000n;if((((c/100)/100)*p.max<p.prag)!==(e<g))console.log('PROVJERA krivo',id,c/100,p)}}
