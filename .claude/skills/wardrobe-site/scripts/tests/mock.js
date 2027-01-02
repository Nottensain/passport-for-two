(()=>{const D=window.__SEED||{},L=[];const snap=(p)=>({id:p.split('/').pop(),exists:p in D,data:()=>D[p],metadata:{fromCache:false}});
const fire=()=>L.forEach(f=>f());
const db={doc:p=>({get:async()=>snap(p),set:async d=>{D[p]=JSON.parse(JSON.stringify(d));setTimeout(fire)},delete:async()=>{delete D[p];setTimeout(fire)},onSnapshot(cb){const f=()=>cb(snap(p));L.push(f);setTimeout(f,50)}}),
collection:c=>({onSnapshot(cb){const f=()=>{const docs=Object.keys(D).filter(k=>k.startsWith(c+'/')).map(snap);cb({docs,size:docs.length,metadata:{fromCache:false}})};L.push(f);setTimeout(f,50)}})};
window.__D=D;window.__B={};let n=0;
const assets={upload:async b=>{const id='a'+(++n);const u=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});__B[id]=u;await window.__put(id,u);return{id,url:'/_blob/'+id,sizeBytes:b.size}},delete:async id=>{(window.__del??=[]).push(id)}};
const TAG=[{name:'Curved hem T-shirt',brand:'Topman',category:'Tops',type:'T-shirt',colors:['Black'],pattern:'Plain',material:'Cotton jersey',seasons:['Spring','Summer','Autumn','Winter'],styles:['Casual','Minimal'],warmth:1,rotate:270,hanger:true},
{name:'Old Skool trainers',brand:'Vans',category:'Shoes',type:'Trainers',colors:['Black','White'],pattern:'Plain',material:'Suede and canvas',seasons:['Spring','Summer','Autumn'],styles:['Casual'],warmth:2,rotate:0,hanger:false},
{name:'Nitro training shoes',brand:'Puma',category:'Shoes',type:'Trainers',colors:['Black','White'],pattern:'Plain',material:'Mesh',seasons:['Spring','Summer','Autumn','Winter'],styles:['Sporty','Casual'],warmth:2,rotate:0,hanger:false}];let k=0;
const sample=async()=>({text:''});sample.limits=async()=>({images:{maxCount:4}});
sample.json=async(p,o)=>{window.__P=(window.__P||[]).concat(p);await new Promise(r=>setTimeout(r,200));if(o?.images)return TAG[k++];
 if(p.includes('Their day:'))return{title:'Lunch then <b>drinks',pieces:p.includes('Already shown')?['s-blue-shirt','s-black-trousers','s-loafers']:['s-navy-blazer','s-black-tee','s-blue-jeans','ghost'],why:'<img src=x onerror=window.__xss=1>',missing:'A pair of loafers.'};
 if(p.includes('"gaps"'))return{summary:'Strong basics. <b>Thin</b> on rain.',gaps:[{name:'Grey overcoat',category:'Outerwear',colour:'grey',why:'Ties black together.',pairs:['s-blue-jeans','nope']}]};
 return{outfits:[{title:'Easy Saturday',pieces:['s-blue-jeans','s-black-tee','s-sneakers','ghost'],why:'<img src=x onerror=window.__xss=1>',tip:'Roll the cuff.'}]}};
const WXD={27581:[9,7,8,71,0,'Light rain'],55488:[-4,-12,-9,5,80,'Snow'],187423:[30,29,31,0,0,'Sunny']};const pad=n=>String(n).padStart(2,'0');
const mcp={callTool:async(s,t,i)=>{(window.__W??=[]).push([s,t,i.queryParams.locationKey,i.queryParams.unit]);if(window.__WXFAIL)throw{code:window.__WXFAIL};const[T,lo,hi,r,sn,ph]=WXD[i.queryParams.locationKey],d=new Date().toLocaleDateString('sv');
if(t==='widgets-current-claude')return{payload:{currentConditions:{temperatureValue:T,realFeelValue:lo,phrase:ph},location:{localIsoDate:d+'T00:00:00'}}};
if(t==='widgets-hourly-claude')return{payload:{hourlyForecast:[lo,hi,hi].map((f,k)=>({date:d+'T'+pad(18+k)+':00:00+01:00',realFeelValue:f,extended:{rainProbability:r+'%',snowProbability:sn+'%'}}))}};
return{payload:{dailyForecast:[...Array(10)].map((_,k)=>({date:new Date(Date.now()+k*864e5).toLocaleDateString('sv')+'T07:00:00+01:00',day:{temperature:T,realFeelValue:lo,rainProbabilityValue:r,snowProbabilityValue:sn},night:{temperature:T-3}}))}}}};
window.claude={use:async n=>({db,assets,sample,mcp:window.__SEED&&!window.__SEED.__wx?null:window.__SEED?mcp:null}[n]??null)};})();
