// الصوت الطبيعي السعودي: tiny-voca-neural-saudi مع التشكيل CATT (رخصة Apache-2.0 للاثنين). كله على الجهاز، والكلام ما يطلع منه.
import{makeSay}from"./say.js";
const CDN="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/",HF="https://huggingface.co/";
const CACHE="rylto-voice-2",PIECE=8<<20;
const FILES=[
["oddadmix/tiny-voca-neural-saudi-code-switching/resolve/e43cdcacff35b1bbd5a64b87d29523e10277d963/onnx/model.onnx",27486351,"0993f2510f8c240756be01c91b878cf691fa54021571e05b4677e4f2918841ea"],
["OpenVoiceOS-Model-Exports/catt-diacritizer/resolve/8ad763613cce96511c099e9943820be7cc80fbc2/catt_eo.int8.onnx",21564456,"59ba20d02a4b507a6b816a9b46b1230ba73d341c6731aa48da5de99388a39fca"]
];
const total=FILES.reduce((n,f)=>n+f[1],0),rate=24000;
let ort,s={},speech,symbols,turn=0,seen=0,hopeless=0,behind=0,abort=null;
/* بصمة الملف وهو ينزل، قطعة قطعة */
const K=new Uint32Array(64);{const p=[];for(let n=2;p.length<64;n++)if(p.every(x=>n%x))p.push(n);p.forEach((x,i)=>{K[i]=(Math.cbrt(x)%1)*2**32})}
class Sha{
  constructor(){this.h=Uint32Array.of(0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19);this.w=new Uint32Array(64);this.b=new Uint8Array(64);this.n=0;this.len=0}
  block(d,o){
    const w=this.w,h=this.h;for(let i=0;i<16;i++,o+=4)w[i]=d[o]<<24|d[o+1]<<16|d[o+2]<<8|d[o+3];
    for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=w[i-16]+w[i-7]+((x>>>7|x<<25)^(x>>>18|x<<14)^x>>>3)+((y>>>17|y<<15)^(y>>>19|y<<13)^y>>>10)|0}
    let a=h[0]|0,b=h[1]|0,c=h[2]|0,e=h[4]|0,f=h[5]|0,g=h[6]|0,k=h[7]|0,dd=h[3]|0;
    for(let i=0;i<64;i++){
      const t=k+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+(e&f^~e&g)+K[i]+w[i]|0,u=((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&b^a&c^b&c)|0;
      k=g;g=f;f=e;e=dd+t|0;dd=c;c=b;b=a;a=t+u|0}
    h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=dd;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=k}
  add(d){let o=0;this.len+=d.length;if(this.n){const t=Math.min(64-this.n,d.length);this.b.set(d.subarray(0,t),this.n);this.n+=t;o=t;if(this.n<64)return;this.block(this.b,0);this.n=0}
    for(;o+64<=d.length;o+=64)this.block(d,o);this.b.set(d.subarray(o));this.n=d.length-o}
  end(){const bits=this.len*8,p=new Uint8Array((this.n<56?56:120)-this.n+8);p[0]=128;const v=new DataView(p.buffer);v.setUint32(p.length-8,Math.floor(bits/2**32));v.setUint32(p.length-4,bits>>>0);this.add(p);return[...this.h].map(x=>x.toString(16).padStart(8,"0")).join("")}
}
const key=(f,i)=>"https://voice.rylto.local/"+f[2].slice(0,16)+"/"+i,pieces=f=>Math.ceil(f[1]/PIECE);
async function whole(f){const c=await caches.open(CACHE);return!!(await c.match(key(f,"ok")))}
async function ready(){for(const f of FILES)if(!await whole(f))return false;return true}
async function fetchFile(c,f,tell){
  // القطع المحفوظة ما تنزل مرة ثانية
  const n=pieces(f),sha=new Sha();let have=0,at=0,i=0;
  for(;i<n;i++){const r=await c.match(key(f,i));if(!r)break;const b=new Uint8Array(await r.arrayBuffer());if(b.length!==Math.min(PIECE,f[1]-at))break;sha.add(b);at+=b.length;tell(b.length)}
  have=at;
  if(have<f[1]){
    abort=new AbortController();let r,skip=0;
    try{r=await fetch(HF+f[0],{signal:abort.signal,credentials:"omit",referrerPolicy:"no-referrer",headers:have?{Range:"bytes="+have+"-"}:{}})}catch(e){if(abort.signal.aborted||!have)throw e}
    if(have&&(!r||r.status!==206)){r=r&&r.status===200?r:await fetch(HF+f[0],{signal:abort.signal,credentials:"omit",referrerPolicy:"no-referrer"});skip=have}
    if(!r.ok)throw Error("net");
    const rd=r.body.getReader();let buf=new Uint8Array(Math.min(PIECE,f[1]-at)),fill=0;
    for(;;){
      let {done,value}=await rd.read();if(done)break;
      if(skip){const k=Math.min(skip,value.length);skip-=k;value=value.subarray(k)}
      while(value.length){
        if(!buf.length)throw Error("size");
        const k=Math.min(buf.length-fill,value.length);buf.set(value.subarray(0,k),fill);fill+=k;value=value.subarray(k);tell(k);
        if(fill===buf.length){sha.add(buf);await c.put(key(f,i++),new Response(buf));at+=fill;fill=0;buf=new Uint8Array(Math.min(PIECE,f[1]-at))}
      }
    }
    if(at!==f[1])throw Error("cut");
  }
  if(sha.end()!==f[2]){for(let k=0;k<n;k++)await c.delete(key(f,k));throw Error("damaged")}
  await c.put(key(f,"ok"),new Response("1"));
}
async function download(){
  const c=await caches.open(CACHE);let got=0,last=0;
  const tell=n=>{got+=n;if(got-last>1.5e6||got>=total){last=got;postMessage({t:"progress",got,total})}};
  for(const f of FILES){
    if(await whole(f)){tell(f[1]);continue}
    for(let tries=0;;){const start=got;try{await fetchFile(c,f,tell);break}catch(e){got=start;if(abort?.signal.aborted||e.name==="QuotaExceededError"||++tries>4)throw e;await new Promise(r=>setTimeout(r,900*tries))}}
  }
}
async function bytes(name){
  const f=FILES.find(f=>f[0].endsWith("/"+name)),c=await caches.open(CACHE),out=new Uint8Array(f[1]);let at=0;
  for(let i=0;i<pieces(f);i++){const b=new Uint8Array(await (await c.match(key(f,i))).arrayBuffer());out.set(b,at);at+=b.length}
  if(at!==f[1])throw Error("size");return out;
}
async function lib(name,integrity){
  const box=await caches.open("rylto-reader-1"),hit=await box.match(CDN+name);if(hit)return hit.arrayBuffer();
  const r=await fetch(CDN+name,{integrity,mode:"cors",credentials:"omit"});if(!r.ok)throw Error("net");const b=await r.arrayBuffer();
  await box.put(CDN+name,new Response(b,{headers:{"content-type":"application/octet-stream"}})).catch(()=>{});return b;
}
async function open(){
  if(s.voice)return;
  const [js,wasm]=await Promise.all([lib("ort.wasm.bundle.min.mjs","sha256-Ub1xaBdXZzJKsKz8/EypSglqOCbj66yczE8ZXrhl+N0="),lib("ort-wasm-simd-threaded.wasm","sha256-S4hMIDsPpI0Fe+MzLGVRP/hao8W93WlGrMD6t+zaAB0=")]);
  const url=URL.createObjectURL(new Blob([js],{type:"text/javascript"}));ort=await import(url);if(!self.crossOriginIsolated)URL.revokeObjectURL(url);ort=ort.env?ort:ort.default;
  ort.env.wasm.wasmBinary=wasm;ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  const data=await (await fetch("say.json")).json();speech=makeSay(data);symbols=new Map(data.symbols.map((x,k)=>[x,k]));
  const o={executionProviders:["wasm"],graphOptimizationLevel:"all"};
  const m={};for(const[k,n]of[["voice","model.onnx"],["marks","catt_eo.int8.onnx"]])m[k]=await ort.InferenceSession.create(k==="voice"?await voiced(await bytes(n)):await bytes(n),o);
  s=m;
}
// صوت الرجال اللي اختاره صاحب المشروع ينكتب مكان الأصلي؛ الملف ثابت ببصمته فالمكان ثابت
async function voiced(model){const v=new Uint8Array(await (await fetch("voices.bin")).arrayBuffer()),a=new Uint8Array(model);a.set(v.subarray(0,768),4617688);a.set(v.subarray(768),5180285);return a}
/* التشكيل: وسم لكل حرف. الجداول من catt_tashkeel (Apache-2.0) */
const B={"ء":"'","آ":"|","أ":">","ؤ":"&","إ":"<","ئ":"}","ا":"A","ب":"b","ة":"p","ت":"t","ث":"v","ج":"j","ح":"H","خ":"x","د":"d","ذ":"*","ر":"r","ز":"z","س":"s","ش":"$","ص":"S","ض":"D","ط":"T","ظ":"Z","ع":"E","غ":"g","ف":"f","ق":"q","ك":"k","ل":"l","م":"m","ن":"n","ه":"h","و":"w","ى":"Y","ي":"y"};
const LETTERS=["","",""," ","$","&","'","*","<",">","A","D","E","H","S","T","Y","Z","b","d","f","g","h","j","k","l","m","n","p","q","r","s","t","v","w","x","y","z","|","}"];
const TAGS=["-","-","-","-","<SD>","<SDD>","<SF>","<SFF>","<SK>","<SKK>","F","K","N","a","i","o","u","~"];
async function marks(text){
  const c=[...text].slice(0,400),n=c.length,r=await s.marks.run({src:new ort.Tensor("int64",BigInt64Array.from(c,x=>BigInt(LETTERS.indexOf(B[x]||" "))),[1,n]),src_mask:new ort.Tensor("bool",new Uint8Array(n*n).fill(1),[1,1,n,n])});
  const d=r[s.marks.outputNames[0]].data,k=d.length/n,out=[];
  for(let i=0;i<n;i++){let best=0;for(let j=1;j<k;j++)if(d[i*k+j]>d[i*k+best])best=j;out.push(c[i]===" "?"-":TAGS[best])}
  return out;
}
// رجّال واثق وبنت حماسية. والشخصيات تفرق بالطبقة عشان ما تتشابه
const PITCH=[1,.93,1.07];
function bend(a,p){
  if(p===1)return a;const n=Math.floor(a.length/p),o=new Float32Array(n),g=i=>a[Math.max(0,Math.min(a.length-1,i))];
  for(let i=0;i<n;i++){const x=i*p,k=Math.floor(x),t=x-k,y0=g(k-1),y1=g(k),y2=g(k+1),y3=g(k+2);o[i]=y1+.5*t*(y2-y0+t*(2*y0-5*y1+4*y2-y3+t*(3*(y1-y2)+y3-y0)))}
  return o;
}
const F=(a,d)=>new ort.Tensor("float32",a,d);
const one=v=>F(Float32Array.of(v),[1]);
async function say(text,voice,mine){
  const ph=await speech.phones(text,marks);if(!ph.length)return new Float32Array(0);
  await new Promise(r=>setTimeout(r));if(mine!==turn)return null;                 // انطلب غيره
  const ids=[1],st=[0];for(const[p,q]of ph.slice(0,500)){ids.push(symbols.get(p===" "?"<sp>":p)??4);st.push(q)}ids.push(2);st.push(0);
  const girl=voice[0]==="F",p=(PITCH[voice[1]-1]||1)*(girl?1.06:1),I=a=>new ort.Tensor("int64",BigInt64Array.from(a,BigInt),[1,a.length]);
  const r=await s.voice.run({tokens:I(ids),stress:I(st),voice:new ort.Tensor("int64",BigInt64Array.of(girl?1n:0n),[1]),speed:one((girl?1.1:1.05)/p),pitch_range:one(girl?1.35:1.25)});
  await new Promise(r=>setTimeout(r));if(mine!==turn)return null;
  return level(trim(bend(r.audio.data,p)));
}
function trim(a){let i=0,j=a.length-1;while(i<j&&Math.abs(a[i])<=.012)i++;while(j>i&&Math.abs(a[j])<=.012)j--;const p=rate/40|0;return a.slice(Math.max(0,i-p),Math.min(a.length,j+p*3))}
function level(a){
  let sum=0,n=0,peak=0;for(const v of a){const m=Math.abs(v);if(m>peak)peak=m;if(m>.02){sum+=v*v;n++}}
  if(n<rate/20)return a;const g=Math.max(.25,Math.min(6,.16/Math.sqrt(sum/n),.97/peak));for(let i=0;i<a.length;i++)a[i]*=g;return a;
}
// لازم الصوت يجهز أسرع من مدته، وإلا نرجع لصوت الجهاز
function pace(took,lasts){
  if(lasts<.4||seen++===0)return true;
  hopeless=took/lasts>1.8?hopeless+1:0;behind=took/lasts>1.1?behind+1:0;
  return hopeless<2&&behind<4;
}
let queue=Promise.resolve();
onmessage=e=>{
  const m=e.data;
  if(m.t==="stop"){turn=m.turn;return}
  if(m.t==="cancel"){abort?.abort();return}
  if(m.t==="say")turn=m.turn;
  queue=queue.then(async()=>{
    try{
      if(m.t==="ready"){caches.delete("rylto-voice-1");postMessage({t:"state",ready:await ready()})}
      else if(m.t==="get"){await download();postMessage({t:"state",ready:true,fresh:true})}
      else if(m.t==="remove"){s={};await caches.delete(CACHE);postMessage({t:"state",ready:false})}
      else if(m.t==="open"){await open();postMessage({t:"open"})}
      else if(m.t==="say"){
        await open();
        for(const[i,p]of m.parts.entries()){
          if(m.turn!==turn)return;const t0=performance.now(),a=await say(p.text,p.voice,m.turn);if(!a)return;if(!a.length)continue;
          const took=(performance.now()-t0)/1000,lasts=a.length/rate;
          postMessage({t:"sound",turn:m.turn,a,rate,took},[a.buffer]);
          if(!pace(took,lasts)){seen=hopeless=behind=0;postMessage({t:"slow",turn:m.turn,rest:m.parts.slice(i+1).map(p=>p.text).join(" ")});return}
        }
        postMessage({t:"end",turn:m.turn});
      }
    }catch(e){postMessage({t:"error",at:m.t,why:abort?.signal.aborted&&m.t==="get"?"stopped":e.name==="QuotaExceededError"?"space":String(e&&e.message||e),turn:m.turn})}
  });
};
