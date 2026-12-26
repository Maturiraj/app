const L=require('./lib.cjs');const S=process.env.S;const W=(p,t)=>p.waitForTimeout(t);const txt=async(p,sel='body')=>(await p.locator(sel).first().innerText()).replace(/\n+/g,' | ')
;(async()=>{const b=await L.chromium.launch();await Promise.all(['gost','free','starter','pro'].map(async u=>{const o=[];const log=(...a)=>o.push(a.join(' '));try{const p=await L.otvori(b,u);
 const cilj=()=>txt(p,'.total-box');
 await p.goto('http://localhost:3199/kalkulator');await W(p,2500);{const x=p.getByRole('button',{name:'✕'}).filter({visible:true}).first();if(await x.count())await x.click();await W(p,500)}
 const biraj=async v=>{await p.selectOption('#ciljani-studij',v);await W(p,700)}
 await biraj('Medicina_Zagreb');log('KALK MED',(await cilj()).slice(-900));
 const g=p.locator('.total-box').getByRole('button').first();p.setDefaultTimeout(6000);if(['gost','free'].includes(u)){log('gumb',await g.innerText());await g.click();await W(p,400);log('PITA',(await cilj()).slice(0,1500).match(/Prag.*?(\||$).{0,400}/)?.[0]??(await cilj()).slice(1300,2000));const pt=p.locator('.total-box').getByRole('button',{name:/Potvrdi/});if(await pt.count()){await pt.first().click();await W(p,1200)}log('NAKON',(await cilj()).slice(0,0)+(await txt(p,'.izr-prag').catch(()=>'nema praga')))}
 await p.locator('.total-box').screenshot({path:`${S}/m5/${u}-cilj.png`});
 await biraj('Ekonomija_Zagreb');log('DRUGI STUDIJ',await txt(p,'.izr-prag').catch(()=>'nema praga'),(await p.locator('.total-box .izr-napomena,.total-box .izr-upozorenje').allInnerTexts()).join(' / ').slice(0,300));
 log('POPIS',(await txt(p)).match(/(Dobra šansa|Pragovi).{0,250}/)?.[0]);
 log('sirina',JSON.stringify(await L.sirina(p)));
 const plan=p.getByRole('button',{name:/moj plan poboljšanja/});if(await plan.count()){await plan.click();await W(p,1500);log('AI PLAN',(await p.locator('.ai-plan-output').allInnerTexts()).join('').slice(0,200),'| modal:',(await txt(p)).slice(-250));await p.screenshot({path:`${S}/m5/${u}-aiplan.png`})}
 await p.reload();await W(p,2500);log('NAKON OSVJEZENJA',await txt(p,'.total-box').then(t=>t.slice(0,80)+' … '+(t.match(/Prag 2025.{0,120}/)?.[0]??'')));
 // prijemni
 await p.goto('http://localhost:3199/prijemni');await W(p,2500);const pres=p.getByText('Preskoči',{exact:true}).last();if(await pres.count())await pres.click().catch(()=>{});await W(p,400)
 for(const [fak,k] of [['Medicinski fakultet Zagreb','mef'],['Medicinski fakultet Rijeka','rij']]){await p.getByText(fak).first().click();await W(p,1300);if(k==='rij'){await p.getByText('Medicina',{exact:true}).last().click();await W(p,1300)}
  await p.getByText('Kalk.',{exact:true}).filter({visible:true}).last().click();await W(p,900);await p.screenshot({path:`${S}/m5/${u}-kt-${k}.png`,fullPage:true});const t=await txt(p);log('PRIJEMNI KALK',k,t.slice(t.lastIndexOf('upisnih mjesta')+15).slice(0,700),JSON.stringify(await L.sirina(p)));
  await p.goto('http://localhost:3199/prijemni');await W(p,2000)}
 log('GR',[...new Set(p.greske)].join(' ;; ').slice(0,500))}catch(e){log('PAD',e.message.slice(0,400))}console.log('## '+u+'\n'+o.join('\n'))}));
 // zaseban racun: Rijeka prva
 L.ID.novi='00000000-0000-4000-8000-000000000004';const p=await L.otvori(b,'novi');await p.goto('http://localhost:3199/prijemni');await W(p,2500);const pres=p.getByText('Preskoči',{exact:true}).last();if(await pres.count())await pres.click();await W(p,400);await p.getByText('Medicinski fakultet Rijeka').first().click();await W(p,1300);await p.getByText('Medicina',{exact:true}).last().click();await W(p,1300);await p.getByText('Kalk.',{exact:true}).filter({visible:true}).last().click();await W(p,600);p.setDefaultTimeout(6000);await p.screenshot({path:`${S}/m5/rij0.png`});console.log('RIJ0',(await txt(p)).slice(-420));await p.getByRole('button',{name:'Izračunaj besplatno za ovaj studij'}).click();await p.getByRole('button',{name:'Potvrdi studij'}).click();await W(p,1200);console.log('## RIJEKA',(await p.getByRole('alert').allInnerTexts()).join('/'));await p.screenshot({path:`${S}/m5/rijeka.png`});
 await b.close()})().catch(e=>{console.error('KRAJ',e.message);process.exit(1)})
