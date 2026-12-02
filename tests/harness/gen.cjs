const { chromium } = require('playwright');
const path=require('path');
const cases=require(process.argv[2]);
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage();
 await p.goto('file://'+path.resolve(__dirname,'page.html'));
 const out=await p.evaluate((cases)=>{
  const T=window.__t; const res={};
  const ser=c=>{const I={};for(const k in c.I){const x=c.I[k];I[k]={v:x.v===Infinity?'Infinity':x.v,st:x.st,txt:x.f(x.v)}}
   return {RB:c.RB,CV:c.CV,MC:c.MC,CF:c.CF,RO:c.RO,J:c.J,PD:c.PD,LG:c.LG,SD:c.SD,unk:c.unk,pil:c.pil,dims:c.dims,score:c.score,cl:c.cl,locks:c.locks,al:c.al.map(a=>[a[0],!!a[1]]),conf:c.conf,est:c.est,ok:c.ok,I}};
  for(const [name,st] of Object.entries(cases)){T.setS(JSON.parse(JSON.stringify(st)));res[name]={input:st,calc:ser(T.calc()),checks:T.checks(),payload:T.payload(),sendText:T.sendText()}}
  return res},cases);
 require('fs').writeFileSync(process.argv[3],JSON.stringify(out,null,1));
 await b.close();
})();
