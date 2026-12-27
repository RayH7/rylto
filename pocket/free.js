"use strict";
// الخدمات المجانية ورا بعض، وفحص الترجمة: نفس قواعد برنامج الكمبيوتر (tests/ يقارن).
(function(root){
/* النص الطويل ينقسم بعد جملة أو مسافة، وما يضيع منه شي */
function parts(text,limit){
  const out=[];
  while(text.length>limit){
    const head=text.slice(0,limit);let cut=0;
    for(const m of head.matchAll(/\n|[.!?؟…。！？]+(?=\s|[^\x00-\x7f])/g))cut=m.index+m[0].length;
    cut=cut||head.lastIndexOf(" ")+1||(/[\ud800-\udbff]$/.test(head)&&limit>1?limit-1:limit);
    out.push(text.slice(0,cut));text=text.slice(cut);
  }
  return [...out,text];
}
const join=(list,answers)=>list.map((p,i)=>p.trim()?p.match(/^\s*/)[0]+answers[i]+p.match(/\s*$/)[0]:p).join("");
async function each(text,limit,work){const list=parts(text,limit),got=[];for(const p of list)got.push(p.trim()?await work(p.trim()):p);return join(list,got)}
async function json(url){
  const stop=new AbortController(),t=setTimeout(()=>stop.abort(),8000);
  try{const r=await fetch(url,{signal:stop.signal});if(!r.ok)throw Error("busy");return await r.json()}finally{clearTimeout(t)}
}
async function google(text,from,to){
  const j=await json("https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl="+from+"&tl="+to+"&q="+encodeURIComponent(text));
  const out=(j[0]||[]).map(x=>x[0]||"").join("");if(!out.trim())throw Error("empty");return out;
}
async function memory(text,from,to){
  const j=await json("https://api.mymemory.translated.net/get?q="+encodeURIComponent(text)+"&langpair="+from+"%7C"+to);
  // ترجمتها الآلية بس، لأن الباقي جمل تشبه جملتنا وما هي هي
  const m=(j.matches||[]).find(x=>x["created-by"]==="MT!"&&(x.translation||"").trim());if(!m)throw Error("none");return m.translation;
}
const soon=work=>Promise.race([work,new Promise((_,no)=>setTimeout(()=>no(Error("slow")),4000))]);
async function device(text,from,to){
  if(!("Translator" in root))throw Error("none");
  const pair={sourceLanguage:from,targetLanguage:to};
  if(await soon(root.Translator.availability(pair))!=="available")throw Error("none");       // لو ما هو منزّل، تنزيله يعلّق الترجمة
  const t=await soon(root.Translator.create(pair));try{return await soon(t.translate(text))}finally{t.destroy?.()}
}
async function translate(text,from,to){
  from=from||"auto";const game=from==="en"&&to==="ar";
  if(game)text=root.Saudi.plain(text);                                     // تترجم كلمة كلمة، فنعطيها المعنى جاهز
  const tries=[()=>each(text,1500,p=>google(p,from,to))];
  tries.push(()=>each(text,/[^\x00-\x7f]/.test(text)?160:480,p=>memory(p,from==="auto"?"Autodetect":from,to)));
  if(from!=="auto")tries.push(()=>device(text,from,to));
  let best="",worst=99;
  for(const go of tries){
    let out="";try{out=(await go()).trim()}catch{continue}
    if(!out)continue;
    if(game&&/\bboss(es)?\b/i.test(text)&&!/\b(president|chief|main|head)\b/i.test(text))out=out.replace(/(?<![\u0621-\u064a])([وف]?(?:ال|بال|لل|كال))رئيس(?![\u0621-\u064a])/g,"$1زعيم");
    const n=game?flaws(text,out):0;
    if(n<worst){best=out;worst=n}
    if(n<2)break;                                                          // فيها غلط واضح؟ نسأل اللي بعدها وناخذ الأحسن
  }
  if(!best)throw Error("offline");
  return best;
}

/* ---- كم غلط واضح بالترجمة ---- */
const W="[\\p{L}\\p{N}_]",words=s=>s.match(/[\p{L}\p{N}_]+/gu)||[];
const EXACT=new RegExp("(?:https?:\\/\\/|www\\.)[^\\s<>\"«»]+|[\\p{L}\\p{N}_.+\\-]+@[\\p{L}\\p{N}_\\-]+(?:\\.[\\p{L}\\p{N}_\\-]+)+|(?<!"+W+")(?=[A-Z0-9\\-]*\\d)(?=[A-Z0-9\\-]*[A-Z])[A-Z0-9]{2,}(?:-[A-Z0-9]{2,})+(?!"+W+")","gu");
const digits=s=>s.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-0x660);
const numbers=s=>new Set((digits(s).replace(/(?<=\d)[,٬](?=\d{3}(?!\d))/g,"").replace(/٫/g,".").match(/\d+(?:[.,]\d+)?/g)||[]).map(x=>x.replace(",",".")));
const norm=s=>s.replace(/[\u064b-\u0652\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي");
let J=null;
function rules(){
  if(J)return J;const d=root.Saudi.judge(),i=p=>new RegExp(p,"i");
  return J={neg:i(d.enNeg),implied:i(d.enImplied),ask:i(d.enAsk),arNeg:new Set(d.arNeg),arStrong:new Set(d.arStrong),arAsk:new Set(d.arAsk),opposites:d.opposites,
    concepts:Object.fromEntries(Object.entries(d.concepts).map(([k,[p,s]])=>[k,[i(p),s]]))};
}
const stem=(toks,stems)=>toks.some(t=>stems.some(s=>{for(let at=t.indexOf(s);at>=0;at=t.indexOf(s,at+1))if(at<=3&&t.length-at-s.length<=4)return true;return false}));
function meaning(src,out){
  const letters=[...src].filter(c=>/\p{L}/u.test(c));
  if(!/[\u0600-\u06ff]/.test(out)||!letters.length||letters.filter(c=>c<"\x80").length/letters.length<=.85)return 0;
  const toks=norm(out).match(/[\u0621-\u064a]+/g)||[];if(!toks.length)return 0;
  const r=rules(),low=src.replace(/’/g,"'");let n=0;
  if(r.neg.test(low)){if(!toks.some(t=>r.arNeg.has(t)))n+=2}
  else if(!r.implied.test(low)&&toks.some(t=>r.arStrong.has(t)))n+=2;
  for(const [a,b] of r.opposites){
    const A=r.concepts[a],B=r.concepts[b],inA=A[0].test(low);if(inA===B[0].test(low))continue;
    const [want,other]=inA?[A,B]:[B,A];if(stem(toks,other[1])&&!stem(toks,want[1]))n+=2;
  }
  if(low.trimEnd().endsWith("?")&&!/[؟?]/.test(out)&&!r.arAsk.has(toks[0])&&r.ask.test(low))n+=1;
  return n;
}
function flaws(src,out){
  src=src.replace(/’/g,"'");out=out.trim();if(!out)return 5;
  const marks=/<[^<>]{1,60}>|\{[^{}]{1,40}\}/g;let n=0;
  if(/[{<]/.test(src)){src=src.replace(marks," ");out=out.replace(marks," ")}
  for(const m of src.match(EXACT)||[]){const keep=m.replace(/[.,!?;:)\]،؟؛]+$/,"");if(!out.includes(keep))n+=2;src=src.split(keep).join(" ");out=out.split(keep).join(" ")}
  const a=words(src),b=words(out),left=out.match(/[A-Za-z]{3,}/g)||[];
  if(left.length&&left.length>Math.max(1,.34*Math.max(1,b.length)))n+=2;
  else if(left.length>=4&&a.length<=left.length+1&&!(a.length&&a.every(w=>w[0]!==w[0].toLowerCase())))n+=1;
  const x=numbers(src),y=numbers(out);
  if([...x].some(v=>!y.has(v)))n+=[...y].some(v=>!x.has(v))?2:1;
  if(a.length>=5){const k=b.length/a.length;if(k<(a.length<=9?.34:.45))n+=2;else if(k>3.2)n+=1}
  const t=b.map(w=>w.toLowerCase()),same=(i,j)=>t[i]===t[j];
  if(t.some((_,i)=>i+5<t.length&&same(i,i+3)&&same(i+1,i+4)&&same(i+2,i+5))||(t.length>=4&&t.some((_,i)=>i+2<t.length&&same(i,i+1)&&same(i+1,i+2))))n+=2;
  const c=ch=>out.split(ch).length-1;if(c("(")!==c(")")||c("[")!==c("]")||c('"')%2)n+=1;
  if(b.length>=3&&!/[\u0600-\u06ff]/.test(out))n+=2;
  return n+meaning(src,out);
}
root.Free={translate,parts,join,flaws};
})(self);
