const L=require('./lib.cjs');const S=process.env.S;const W=(p,t)=>p.waitForTimeout(t);const txt=async(p,sel='body')=>(await p.locator(sel).innerText()).replace(/\n+/g,' | ')
;(async()=>{const b=await L.chromium.launch();await Promise.all(['gost','free','starter','pro'].map(async u=>{const o=[];const log=(...a)=>o.push(a.join(' '));try{const p=await L.otvori(b,u);await p.goto('http://localhost:3199/prijemni');await W(p,2500)
 const pres=p.getByText('Preskoči',{exact:true}).last();if(await pres.count()){await pres.click().catch(e=>log('preskoci',e.message.slice(0,80)));await W(p,500)}
 await p.screenshot({path:`${S}/m5/${u}-prij2.png`});
 for(const [fak,kratko] of [['Medicinski fakultet Zagreb','mef'],['Medicinski fakultet Rijeka','rij']]){
  const f=p.getByText(fak).first();if(!(await f.count())){log('nema',fak,(await txt(p)).match(/.{0,40}Rije.{0,60}/g)?.slice(0,3));continue}
  await f.click();await W(p,1500);let t=await txt(p);log('STUDIJI',kratko,t.slice(t.indexOf('Medicin'),t.indexOf('Medicin')+350));
  const s=p.locator('[class*="stud"],[class*="card"],button,a').filter({hasText:/^.*Medicina/}).last();await p.getByText('Medicina',{exact:true}).first().click().catch(e=>log('klik',e.message.slice(0,60)));await W(p,1500)
  await p.screenshot({path:`${S}/m5/${u}-det-${kratko}.png`,fullPage:true});t=await txt(p);log('DETALJ',kratko,t.slice(60,1000),JSON.stringify(await L.sirina(p)))
  const k=p.getByText(/Kalkulator/).filter({visible:true});for(let i=0;i<await k.count();i++){const x=(await k.nth(i).innerText());if(/^.{0,4}Kalkulator( bodova)?$/.test(x.trim())){await k.nth(i).click();break}}
  await W(p,1000);await p.screenshot({path:`${S}/m5/${u}-kalktab-${kratko}.png`,fullPage:true});
  const g=p.getByRole('button',{name:'Izračunaj besplatno za ovaj studij'});log('KALK TAB',kratko,(await txt(p)).slice(-900));
  if(await g.count()&&kratko==='rij'){await g.click();await p.getByRole('button',{name:'Potvrdi studij'}).click();await W(p,1200);log('RIJEKA NAKON POTVRDE',(await p.getByRole('alert').allInnerTexts()).join('/'))}
  await p.goto('http://localhost:3199/prijemni');await W(p,2000)}
 log('GR',[...new Set(p.greske)].join(' ;; ').slice(0,500))}catch(e){log('PAD',e.message.slice(0,300))}console.log('## '+u+'\n'+o.join('\n'))}));await b.close()})()
