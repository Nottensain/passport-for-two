// Template playthrough for a TV + phones game. Adapt selectors (.ph-opts, .ph-btns, .ph-mission, .ph-timer, .ph-links, #react) and names. Run: mkdir -p shots && node play.js
const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch();
const errs=[];
const tv=await (await b.newContext({viewport:{width:1920,height:1080}})).newPage();
tv.on('pageerror',e=>errs.push('TV '+e.message));
await tv.goto('http://localhost:8080/?ps=127.0.0.1&pp=9000&mq='+encodeURIComponent('ws://127.0.0.1:8888'));
await tv.waitForSelector('text=Airline online',{timeout:15000});
const url=await tv.textContent('.qrbox small');
const phones=[];
for(const n of ['Alex','Sam']){
  const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
  p.on('pageerror',e=>errs.push(n+' '+e.message));
  await p.goto(n==='Sam'?url+'&relay=1':url); await p.fill('#nm',n); await p.click('text=Board the plane');
  phones.push(p);
}
await tv.waitForFunction(()=>document.querySelectorAll('.pchip.on').length===2,{timeout:15000});
await tv.waitForTimeout(500);
await tv.screenshot({path:'shots/00-lobby.png'});
await phones[0].screenshot({path:'shots/00-phone-lobby.png'});
const seen=new Set(); let last='',same=0;
for(let it=0;it<400;it++){
  const cls=await tv.getAttribute('#stage','class');
  const ph=await tv.textContent('#hud .route li.here').catch(()=>'');
  const key=cls+'|'+await tv.evaluate(()=>JSON.parse(localStorage.getItem('p4t-state')).i);
  if(key!==last){ last=key; same=0;
    const kind=cls.split(' ')[0]+'-'+cls.split(' ')[1];
    if(!seen.has(kind)||kind.includes('album')){seen.add(kind); await tv.waitForTimeout(900); await tv.screenshot({path:`shots/${String(seen.size).padStart(2,'0')}-${kind}.png`}); await phones[1].screenshot({path:`shots/${String(seen.size).padStart(2,'0')}-${kind}-phone.png`});}
  } else same++;
  if(cls.includes('k-final')) break;
  if(await tv.$('.clues.mission')) { if(!global.sm){global.sm=1; await tv.screenshot({path:'shots/s-stamp-mission.png'}); console.log('stamp mission:', await tv.textContent('.clues.mission .mres'));} }
  if(same>40){console.log('STUCK',key); break;}
  if(it===60){await phones[1].reload(); await phones[1].waitForSelector('#status.ok',{timeout:20000}); console.log('relay phone reconnected ok:', await phones[1].textContent('#status'));}
  if(it===80){await tv.reload(); await tv.waitForTimeout(4000); console.log('tv reloaded, online dots:', await tv.$$eval('.score i.on',x=>x.length));}
  for(const p of phones){ try {
    const fi=await p.$('.ph-photo input'); if(fi){ if(p===phones[1]) await fi.setInputFiles('shots/00-lobby.png'); throw 0;}
    const mb=await p.$$('.ph-mission button'); if(mb.length){ if(!global.ms){global.ms=1; await p.screenshot({path:'shots/m-phone-mission.png'});} if(Math.random()<.3){await mb[0].click(); console.log('mission done'); throw 0;} }
    const tb=await p.$('.ph-btns button.ghost'); if(tb && !global.tm && (await tb.textContent()).includes('timer')){global.tm=1; await tb.click(); await p.waitForTimeout(2500); await p.screenshot({path:'shots/t-phone-timer.png'}); console.log('timer:', await p.textContent('.ph-timer').catch(()=>'none')); throw 0;}
    const lk=await p.$$('.ph-links a'); if(lk.length && !global.lk){global.lk=1; await p.screenshot({path:'shots/l-phone-links.png'}); console.log('links', await p.$eval('.ph-links a',a=>a.href));}
    if(Math.random()<.15){ const r=await p.$$('#react button'); await r[Math.floor(Math.random()*r.length)].click(); }
    const o=await p.$$('.ph-opts button'); if(o.length){await o[Math.floor(Math.random()*o.length)].click(); throw 0;}
    const ta=await p.$('textarea'); if(ta){await ta.fill('A beach in Bali'); await p.click('.ph-form button'); throw 0;}
    const bs=await p.$$('.ph-btns button:not(.ghost)'); if(bs.length){await bs[0].click(); await p.waitForTimeout(150);}
  } catch(e){ if(e!==0 && !String(e).includes('not attached')) throw e; } }
  await tv.waitForTimeout(cls.includes('k-fly')||cls.includes('spinning')?1500:250);
}
await tv.waitForTimeout(1200);
await tv.screenshot({path:'shots/99-final.png'});
console.log('final scores',await tv.textContent('.finals'));
console.log('errors',errs);
await b.close();
})();
