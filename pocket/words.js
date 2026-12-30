"use strict";
// نفس قواعد برنامج الكمبيوتر بالضبط (saudi.json يطلع منه)؛ tests/ يقارن النتيجة سطر بسطر.
(function(root){
const W="[\\p{L}\\p{N}_]",esc=s=>s.replace(/[\\^$.*+?()[\]{}|\/]/g,"\\$&"),rx=(s,f)=>new RegExp(s,"u"+(f||""));
const marks=/[\u064b-\u0652\u0670\u0640]/g,arabic=/[\u0621-\u064a]/;
let D=null,R={},wordRules,deep,bad,fem,table,sets={},token;
const squeeze=s=>s.trim().split(/\s+/).join(" ");
const bare=s=>s.replace(marks,"");
const lead=s=>s.replace(/^[وف]+/,"");
function phrase(p){
  const text=p.trim();let s="(?<!"+W+")([وف]?)";
  for(const ch of text)s+="أإآ".includes(ch)?"[اأإآ]":ch===" "?"\\s+":esc(ch);
  if(!text.endsWith(" ال"))s+="(?!"+W+")";
  return rx(s,"g");
}
function use(data){
  D=data;
  for(const k of ["command","thisShe","di","dem","sure","will","iWill","mustNot","not","safe","pastFem","tanween","notSh","notAtAll","who","oftenNot","sheYou","laqad","hal","qad","lam","lamLong","lamAlef","lamCame","la","lan","sa","anAfter","femVerb","fWhat"])R[k]=rx(D[k],"g");
  R.whoStarts=rx(D.whoStarts);R.saysYou=rx(D.saysYou,"i");R.saysOther=rx(D.saysOther,"i");R.sheYouTo=new Map(D.sheYouTo.map(r=>[r[0],r]));R.notFine=rx(D.notFine);R.pure=rx(D.pure);
  for(const k of ["tanweenKeep","statsWithNumber","statsCapitals"])sets[k]=new Set(D[k]);
  bad=D.bad.map(r=>[rx(r[0],"g"),r[1]]);deep=D.deep.map(r=>[rx(r[0],"g"),r[1]]);fem=D.fem.map(r=>[rx(r[0],"g"),r[1]]);
  orders=D.orders.map(r=>[new RegExp(r[0],"i"),rx(r[1]),r[2]]);
  table=D.table.map(r=>({rx:phrase(r[0]),old:r[0],to:r[1],exact:r[2]}));
  wordRules=rx("(?<!"+W+")([وف]?)("+Object.keys(D.words).sort((a,b)=>b.length-a.length).map(esc).join("|")+")(?!"+W+")","g");
  inside=D.plain.map(r=>[rx(r[0],"gi"),r[1]]);
  const anyCase=s=>s.replace(/[a-z]/g,c=>"["+c+c.toUpperCase()+"]");
  const label=Object.keys(D.stats).map(k=>k.split(/[ .]/).map(p=>anyCase(esc(p))).join("\\.?\\s?")).sort((a,b)=>b.length-a.length).join("|");
  const V="[+\\-–−]?\\s?\\d[\\d,.]*(?:\\s?%|\\s?[KkMm]\\b)?(?:\\s?\\/\\s?\\d[\\d,.]*(?:\\s?%|\\s?[KkMm]\\b)?){0,3}";
  token=new RegExp("\\s*(?:("+label+")(\\.?\\s?:|\\.)?(?=$|\\s|[+\\-–−:])|("+V+")(?=$|\\s|[A-Z|])|([|•·,]))","y");
  for(const k of ["menu","terms"])D[k]=new Map(Object.entries(D[k]));
  glued=[...D.terms].map(([k,v])=>[k.replace(/ /g,""),v]);
}
let glued=[],inside=[];
function isName(word,source){
  for(const m of source.matchAll(/[A-Z][a-z]+/g)){
    let left=m[0].toLowerCase(),ok=true;
    for(const ch of word){
      const at=Math.min(...[...(D.latin[ch]||"")].map(c=>left.indexOf(c)).filter(i=>i>=0));
      if(at===Infinity&&"اويى".includes(ch))continue;
      if(at===Infinity||at>2){ok=false;break}
      left=left.slice(at+1);
    }
    if(ok&&left.length<=2)return true;
  }
  return false;
}
function past(m,a,who,root,plural,obj){
  let v=who==="أ"?root+"ت":who==="ن"?root+"نا":who==="ت"?(plural==="وا"?root+"توا":root+"ت"+(plural==="ي"?"ي":"")):root+(plural==="وا"?"وا":"");
  if(obj&&v.endsWith("وا"))v=v.slice(0,-1);
  return a+"ما "+v+obj;
}
function whoOrFrom(text,source){
  if(/[A-Za-z]{2}/.test(source)){
    if(!/\bwho(?:'?s|m|ever|'?re)?\b/i.test(source))return text;
    if([...text.matchAll(R.who)].length===1)return text.replace(R.who,"$1مين $2");
  }
  return text.replace(R.who,(m,a,b,at)=>R.whoStarts.test(text.slice(0,at))?a+"مين "+b:m);
}
function sheOrYou(text,source){
  const you=R.saysYou.test(source);
  if(!/[A-Za-z]{2}/.test(source)||you===R.saysOther.test(source))return text;
  return text.replace(R.sheYou,(m,a,b)=>a+"ما "+R.sheYouTo.get(b)[you?2:1]);
}
function noEgyptianNot(text,source){
  const t=text.replace(R.notSh,(m,a,w)=>D.negOk.some(x=>(w+"ش").endsWith(x))?m:a+"ما "+w+(w.endsWith("و")?"ا":""));
  return /\bpure\b/i.test(source)?t:t.replace(R.notAtAll,"$1 أبد");
}
/* مهمة لعبة ترجع عنوان («العثور على…»): تنقال للاعب أمر. وكلمتين مثل «Open Map» زر، ويبقى مثل ما هو */
let orders=[];
function order(text,source){
  const s=squeeze(source);if(s.split(" ").length<3)return text;
  const o=orders.find(o=>o[0].test(s));return o?text.replace(o[1],o[2]):text;
}
function toSaudi(text,source=""){
  let t=squeeze(text);
  if(!arabic.test(t))return t;
  for(const [p,r] of fem)t=t.replace(p,r);
  t=t.replace(R.pastFem,"$1ي");
  t=t.replace(R.tanween,(m,w)=>{const b=bare(w);return sets.tanweenKeep.has(b.replace(/^[وف]/,"")+"ا")||sets.tanweenKeep.has(b+"ا")?m:w});
  t=sheOrYou(whoOrFrom(bare(t),source).replace(R.oftenNot,"غالبا "),source);
  t=order(noEgyptianNot(t,source),source);
  t=t.replace(R.laqad,"$1").replace(R.qad,"").replace(R.hal,"");
  const gold=/\bgold/i.test(source);
  for(const row of table){
    if(gold&&row.old==="ذهب")continue;
    t=t.replace(row.rx,(m,a)=>row.exact&&m.slice(a.length)===row.exact?m:a+row.to);
  }
  t=t.replace(R.lamLong,past).replace(R.lamAlef,(m,a,who,root,p,o)=>past(m,a,who,"ا"+root,p,o)).replace(R.lam,past).replace(R.lamCame,(m,w)=>"ما "+(w==="ي"?"جا":w==="ن"?"جينا":"جيت"));
  t=t.split("إذا لم ").join("إذا ما ");
  t=t.replace(R.la,"$1ما ").replace(R.lan,"$1ما راح ");
  t=t.replace(R.sa,(m,a,b)=>{const w="س"+b;return D.saNot.some(x=>w.startsWith(x))||isName(w,source)?m:a+"راح "+b});
  if(!/monster|beast|creature|brute|fiend/i.test(source))for(const [p,r] of bad)t=t.replace(p,r);
  t=t.replace(R.anAfter,"$1").replace(R.femVerb,"$1 $2ن").replace(R.fWhat,"");
  return squeeze(t).replace(/\s+([؟!،.])/g,"$1");
}
function pieces(text,work){
  if(!["<","{","[","%","`","://","www."].some(x=>text.includes(x)))return work(text);
  let out="",last=0;
  for(const m of text.matchAll(R.safe)){out+=work(text.slice(last,m.index))+m[0];last=m.index+m[0].length}
  return out+work(text.slice(last));
}
function swapWords(s){
  if(!arabic.test(s))return s;
  const norm=bare(s).replace(/[^\S\r\n]+/g," "),out=norm.replace(wordRules,(m,a,w)=>a+D.words[w]);
  if(out===norm&&!norm.includes(" دي")&&!norm.startsWith("دي "))return bare(s);
  return out.includes("دي")?out.replace(R.di,"هذي").replace(R.dem,"ه$1"):out;
}
const has=(r,t)=>{r.lastIndex=0;const x=r.test(t);r.lastIndex=0;return x};
function surelyEgyptian(text){
  const t=bare(text);
  for(const m of t.matchAll(R.sure))if(lead(m[0])!=="خالص"||!R.pure.test(t))return true;
  if(has(R.will,t)||has(R.iWill,t))return true;
  return [...t.matchAll(R.not)].some(m=>!R.notFine.test(m[0]));
}
function deeper(text){
  let t=bare(text);
  t=t.replace(R.will,(m,a,b,c)=>a+"ب"+("اأ".includes(b)?"":b)+c.split("اخد").join("اخذ")).replace(R.iWill,(m,a,b,c)=>a+"ب"+b+(c||""));
  t=t.replace(R.mustNot,(m,a,b)=>a+"لا ت"+b+(b.endsWith("و")?"ا":""));
  t=noEgyptianNot(t,"");
  for(const [p,r] of deep)t=t.replace(p,r);
  return t;
}
function fix(text){
  if(!arabic.test(text))return text;
  let t=text.includes("إ")?text.replace(R.command,(m,a,b,c)=>a+"ا"+b+(c||"")):text;
  t=pieces(t,swapWords).replace(R.thisShe,"$1هذي ");
  return surelyEgyptian(t)?pieces(t,deeper):t;
}
const spoken=source=>{const s=source.trim();return s.split(/\s+/).length>=4||(s.includes(" ")&&/[.!?…,"”]$/.test(s))};
/* كلام ينقال = سعودي، وكلمة قائمة = تبقى مثل ما هي بكل الألعاب */
const line=(text,source)=>fix(spoken(source)?toSaudi(text,source):order(text,source));

/* ---- HP / ATK / DEF … ---- */
const upper=c=>c!==c.toLowerCase(),plain=s=>!/[^\x00-\x7f]/.test(s);
function key(raw){
  const k=squeeze(raw.toLowerCase().split(".").join(". ")).split(". ").join(" ").replace(/^[. ]+|[. ]+$/g,"");
  if(Object.hasOwn(D.stats,k))return k;
  const d=k.split(" ").join(".");return Object.hasOwn(D.stats,d)?d:"";
}
function isLabel(raw,k){
  if(!k||!upper(raw[0]))return false;
  const two=(raw.match(/[a-z]/gi)||[]).length===2&&k!=="lv";
  return !((two||sets.statsCapitals.has(k))&&raw!==raw.toUpperCase());
}
function parts(text){
  text=text.trimEnd();
  if(text.length<2||text.length>90||!plain(text))return [];
  const found=[],keys=[],numbered=[];let at=0;
  while(at<text.length){
    token.lastIndex=at;const m=token.exec(text);
    if(!m||!m[0].length)return [];
    if(m[1]!==undefined){
      const k=key(m[1]);if(!isLabel(m[1],k))return [];
      const from=at+m[0].indexOf(m[1]);
      found.push({start:from,end:from+m[1].length,word:m[1],arabic:D.stats[k]});keys.push(k);numbered.push(false);
    }else if(m[3]!==undefined&&found.length)numbered[numbered.length-1]=true;
    at+=m[0].length;
  }
  return keys.some((k,i)=>sets.statsWithNumber.has(k)&&!numbered[i]&&found.length<2)?[]:found;
}
function stat(text){
  const raw=text.trim().replace(/[:.]+$/,"").trim();
  if(!raw||!plain(raw))return null;
  const k=key(raw);return isLabel(raw,k)?D.stats[k]:null;
}
const wide=(s,n)=>{let x=0;for(let i=0;i<n;i++){const c=s[i];x+=c===" "?.45:"Iiljtfr1.,:/|'".includes(c)?.6:"WMmw%".includes(c)?1.45:upper(c)?1.2:1}return x};
function split(l){
  const n=l.text.trimEnd().length,found=parts(l.text),w=l.right-l.left;
  if(!found.length||w<=0)return [l];
  const all=wide(l.text,n);
  return found.map(p=>({...l,alone:true,text:p.word,left:l.left+w*wide(l.text,p.start)/all,right:l.left+w*wide(l.text,p.end)/all}));
}
/* كلمات القوائم */
const menuKey=t=>t.toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
function menu(text){
  const s0=stat(text);if(s0)return s0;
  const k=menuKey(text);if(!k)return null;
  const hit=D.menu.get(k)||D.terms.get(k);if(hit)return hit;
  if(text!==text.toUpperCase())return null;
  const s=k.replace(/ /g,"");if(!s||s.length>60)return null;
  const best=Array(s.length+1).fill(null);best[0]=[];
  for(let i=0;i<s.length;i++){if(!best[i])continue;for(const [w,v] of glued)if(s.startsWith(w,i)&&(best[i+w.length]?best[i+w.length].length:1e9)>best[i].length+1)best[i+w.length]=[...best[i],v]}
  const b=best[s.length];return b&&b.length>=2?b.join("   "):null;
}
/* الأمثال: السطر كله له جواب سعودي، وداخل الجملة ينقال معناها */
function saying(text){
  const raw=squeeze(text);if(/\d/.test(raw))return null;
  const k=raw.toLowerCase().replace(/['’]/g,"").replace(/[^a-z ]/g,"").replace(/ +/g," ").trim();
  return Object.hasOwn(D.sayings,k)?D.sayings[k]+raw.match(/[.!?…]*$/)[0].replace(/\?/g,"؟"):null;
}
const meant=text=>inside.reduce((t,[p,r])=>t.replace(p,r),text.replace(/’/g,"'"));
/* كلامنا العامي يتفهم غلط بالمترجم («زين» يصير اسم)، فنرسله بأقرب فصيح */
const FORMAL=[["وشلون|شلون|كيفك الحين","كيف"],["وش هو","ما هو"],["وش هي","ما هي"],["وش اسمك","ما اسمك"],["وش|ايش|إيش","ماذا"],["وين","أين"],["الحين|دحين|ذحين","الآن"],["ليش|ليه","لماذا"],["ما ابي|ما أبي|ما ابغى|ما أبغى|مابي|مابغى","لا أريد"],["ابغى|أبغى|ابي","أريد"],["أبي(?= [أا]\\p{L})","أريد أن"],["تبي|تبغى","تريد"],["نبي|نبغى","نريد"],["زين(?=[؟?!.، ]|$)","جيد"],["زينة","جيدة"],["مو|مب|موب","ليس"],["اللي","الذي"],["عشان|علشان","من أجل"],["مرة(?= (?:حلو|حلوة|زين|غالي|غالية|بعيد|كبير|صغير))","جدا"],["هنيه|هني","هنا"],["بكرة|بكره","غدا"],["قدام","أمام"],["فلوس","نقود"],["أقدر|اقدر","أستطيع"],["تقدر","تستطيع"],["ألقى|القى","أجد"],["كويس","جيد"]]
  .map(([a,b])=>[new RegExp("(?<!"+W+")([وف]?)(?:"+a+")(?!"+W+")","gu"),b]);
function formal(text){
  if(/(?:اسمه|اسمي|اسمها|يا|مع|أخوي|صديقي) زين/.test(text))return FORMAL.reduce((t,[p,r])=>r.startsWith("جيد")?t:t.replace(p,(m,a)=>a+r),text);
  return FORMAL.reduce((t,[p,r])=>t.replace(p,(m,a)=>a+r),text);
}
let loading=null;
const ready=()=>loading||(loading=fetch(new URL("saudi.json",root.RYLTO_BASE||document.baseURI)).then(r=>{if(!r.ok)throw Error("words");return r.json()}).then(use).catch(e=>{loading=null;throw e}));
root.Saudi={saying,plain:meant,judge:()=>D.judge,formal,ready,use,toSaudi,fix,line,spoken,parts,stat,split,menu};
})(self);
