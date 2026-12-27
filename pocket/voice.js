"use strict";
/* الصوت الطبيعي للدبلجة: التنزيل مرة وحدة، والنطق على الجهاز. إذا ما ضبط بأي سبب نرجع لصوت الجهاز. */
const Voice=(()=>{
  const store={get(k,d){try{const v=localStorage.getItem("rylto."+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem("rylto."+k,JSON.stringify(v))}catch{}}};
  const TOTAL=49,WOMEN=new Set("lucia lucía sadie abigail mary tilly karen ellie abby tess dina lara aloy jill claire ada ashley tracey amanda mia anna sarah emma alice kate lisa linda vicki maria sophia olivia eva nina lily rose jane zoe chloe judy panam yennefer ciri triss jaina sylvanas mom mother grandma woman girl lady".split(" "));
  let worker=null,has=false,open=false,turn=0,ctx=null,at=0,playing=[],onFail=null,percent=null,watch=()=>{},queued=null,ended=true,tired=false,good=0,trial="";
  const able=typeof Worker!=="undefined"&&typeof caches!=="undefined"&&typeof BigInt64Array!=="undefined"&&(window.AudioContext||window.webkitAudioContext);
  // انقفلت الصفحة فجأة وهو يجهّز الصوت (الذاكرة ما كفّت)؟ ما نعيدها من نفسنا
  if(store.get("voiceTrying",false)){store.set("voiceTrying",false);store.set("voiceWeak",true)}
  addEventListener("pagehide",()=>store.set("voiceTrying",false));
  function boot(){
    if(worker||!able)return worker;
    worker=new Worker("voice-worker.js",{type:"module"});
    worker.onerror=()=>{has=false;open=false;worker=null;watch()};
    worker.onmessage=({data:m})=>{
      if(m.t==="state"){has=m.ready;percent=null;if(m.fresh){store.set("voiceWeak",false);navigator.storage?.persist?.().catch(()=>{})}if(!has)open=false;watch(m.fresh?"fresh":"")}
      else if(m.t==="progress"){percent=Math.min(99,Math.floor(m.got/m.total*100));watch()}
      else if(m.t==="open"){open=true;store.set("voiceTrying",false);const t=trial;trial="";if(t)say([{text:t}]);watch()}
      else if(m.t==="sound"){open=true;store.set("voiceTrying",false);if(++good===12)store.set("voiceSlow",0);if(m.turn===turn)play(m.a,m.rate)}
      else if(m.t==="end"){if(m.turn===turn)ended=true}
      else if(m.t==="slow"){
        // جهاز مشغول هاللحظة مو جهاز ضعيف: هالمرة صوت الجهاز، وما نوقف الطبيعي إلا إذا تكررت ثلاث مرات
        const times=store.get("voiceSlow",0)+1;store.set("voiceSlow",times);tired=true;if(times>=3)store.set("voiceWeak",true);watch("slow");
        const q=queued;queued=null;if(m.turn===turn){ended=true;const rest=()=>{if(m.turn===turn&&m.rest)system(m.rest,"ar",q?.fail)};setTimeout(rest,ctx?Math.max(0,(at-ctx.currentTime)*1000):0)}
      }
      else if(m.t==="error"){
        store.set("voiceTrying",false);
        if(m.at==="get"){percent=null;watch(m.why==="stopped"?"":m.why==="space"?"space":"net")}
        else if(m.at==="say"||m.at==="open"){store.set("voiceWeak",true);trial="";watch("weak");const q=queued;queued=null;if(q&&m.turn===turn)system(q.text,"ar",q.fail)}
      }
    };
    worker.postMessage({t:"ready"});return worker;
  }
  const on=()=>!!(able&&has&&!tired&&store.get("voiceNatural",true)&&!store.get("voiceWeak",false));
  function sound(){
    if(!ctx){const C=window.AudioContext||window.webkitAudioContext;ctx=new C()}
    // زر الصامت بالأيفون يسكّت الصوت، إلا إذا قلنا له هذا تشغيل صوت. ومع المايك ما نغيّره
    try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch{}
    if(ctx.state!=="running")ctx.resume().catch(()=>{});return ctx;
  }
  function play(a,rate){
    const c=sound(),b=c.createBuffer(1,a.length,rate);b.copyToChannel(a,0);
    const s=c.createBufferSource();s.buffer=b;s.connect(c.destination);at=Math.max(at,c.currentTime+.03);s.start(at);at+=b.duration+.12;
    playing.push(s);s.onended=()=>{playing=playing.filter(x=>x!==s)};
  }
  function stop(){turn++;ended=true;queued=null;worker?.postMessage({t:"stop",turn});for(const s of playing)try{s.stop()}catch{}playing=[];at=0}
  const speaker=src=>(/^([A-Z][A-Za-z.'\- ]{1,24}):\s/.exec((src||"").trim())||[])[1]?.trim()||"";
  const narrator=()=>{const w=store.get("voiceWho","M1");return/^[MF]1$/.test(w)?w:"M1"};
  function voiceFor(name){
    if(!name)return narrator();const n=name.toLowerCase().trim(),w=WOMEN.has(n)||WOMEN.has(n.split(" ")[0]);
    let h=0;for(const c of n)h=Math.imul(h,31)+c.charCodeAt(0)|0;return(w?"F":"M")+(((h%3)+3)%3+1);
  }
  const strip=(ar,src)=>{if(!speaker(src))return ar;const i=ar.search(/[:：]/);return i>0&&i<=24?ar.slice(i+1).trim()||ar:ar};
  function parts(text,voice){
    // جمل قصيرة: أول وحدة تطلع بسرعة والباقي يجهز وهي تنقال
    const out=[];for(const p of (text.match(/[^\n]+?(?:[.!?؟]+["»”]?(?=\s|$)|\n|$)/g)||[])){let t=p.trim();while(t.length>170){let k=Math.max(t.lastIndexOf("،",170),t.lastIndexOf(",",170));if(k<40)k=t.lastIndexOf(" ",170);if(k<1)k=170;out.push(t.slice(0,k+1));t=t.slice(k+1).trim()}if(t)out.push(t)}
    return out.map(t=>({text:Words.clean(t),voice})).filter(p=>/[\p{L}\p{N}]/u.test(p.text));
  }
  // اسم الشخصية المكتوب فوق كلامها ما ينقرأ، بس يختار صوتها. والقوائم والأرقام ما تنقرأ إلا إذا طلب صورة وحدة
  const TAG=/^\p{Lu}[\p{L}.'’\-]*(?: [\p{L}.'’\-]+){0,3}$/u,said=s=>{s=(s||"").trim();return s.split(/\s+/).length>=4||!!speaker(s)||(s.length>2&&/[.!?…]$/.test(s)&&/\p{L}/u.test(s))||(s.includes(" ")&&/[,"”]$/.test(s))};
  const tagOf=(t,b)=>{const s=(t.source||"").trim(),h=t.bottom-t.top;return s.length>1&&s.length<29&&TAG.test(s)&&!s.endsWith(".")&&said(b.source)&&b.top>=t.top+h*.5&&b.top-t.bottom<h*.9&&t.left>=b.left-h*2&&t.right<=b.right+h};
  function lines(all,everything){
    const tags=all.filter(t=>all.some(b=>b!==t&&tagOf(t,b)));
    return all.filter(b=>!tags.includes(b)&&(everything||said(b.source))).map(b=>({text:b.text,source:b.source,who:speaker(b.source)||tags.find(t=>tagOf(t,b))?.source.trim()||""}));
  }
  /* list: [{text,source,who}] */
  function say(list,fail){
    if(!on())return false;
    stop();const all=list.flatMap(b=>parts(strip(b.text,b.source),voiceFor(b.who||speaker(b.source)))).slice(0,14);if(!all.length)return true;
    if(!open){warm();return false}                                   // أول مرة يجهّز، وصوت الجهاز يقولها
    sound();queued={text:list.map(b=>b.text).join("، "),fail};ended=false;worker.postMessage({t:"say",turn,parts:all});return true;
  }
  function warm(){if(!on()||open||store.get("voiceTrying",false))return;store.set("voiceTrying",true);boot().postMessage({t:"open"})}
  /* زر «اسمعه»: إذا الصوت ما تجهّز نجهّزه ونقولها أول ما يجهز */
  function test(text){if(!on())return;sound();if(open)say([{text}]);else{trial=text;warm()}watch()}
  return{able,boot,on,say,test,get preparing(){return !!trial},lines,stop,warm,sound,voiceFor,speaker,strip,parts,TOTAL,
    get has(){return has},get open(){return open},get percent(){return percent},get busy(){return playing.length>0||!ended},
    get tired(){return tired&&!store.get("voiceWeak",false)},
    get weak(){return tired||store.get("voiceWeak",false)},
    get(){tired=false;store.set("voiceSlow",0);store.set("voiceWeak",false);percent=0;boot().postMessage({t:"get"});watch()},cancel(){worker?.postMessage({t:"cancel"})},
    retry(){tired=false;store.set("voiceSlow",0);store.set("voiceWeak",false);warm();watch()},remove(){stop();open=false;const w=worker;worker=null;w?.terminate();has=false;boot().postMessage({t:"remove"});watch()},
    set onchange(f){watch=f}};
})();
/* النص مثل ما تعلّمه الصوت: الأرقام كلمات وبدون رموز */
const Words=(()=>{
  const ONES="صفر واحد اثنين ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة".split(" ").concat("أحد عشر,اثنا عشر,ثلاثة عشر,أربعة عشر,خمسة عشر,ستة عشر,سبعة عشر,ثمانية عشر,تسعة عشر".split(",")),TENS=",,عشرين,ثلاثين,أربعين,خمسين,ستين,سبعين,ثمانين,تسعين".split(","),HUND=",مية,ميتين,ثلاثمية,أربعمية,خمسمية,ستمية,سبعمية,ثمانمية,تسعمية".split(",");
  const say=n=>n<20?ONES[n]:n<100?(n%10?ONES[n%10]+" و":"")+TENS[n/10|0]:n<1000?HUND[n/100|0]+(n%100?" و"+say(n%100):""):((k=>k===1?"ألف":k===2?"ألفين":k<=10?say(k).replace(/ة$/,"")+" آلاف":say(k)+" ألف")(n/1000|0))+(n%1000?" و"+say(n%1000):"");
  const digits=s=>[...s].map(d=>ONES[+d]).join(" ");
  const numbers=t=>t.replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776).replace(/\d+(?:[,٬]\d{3})*(?:([.:٫/])(\d+))?(?:\s*([%٪]))?/g,(m,sep,rest,pc)=>{
    const w=/^[\d,٬]+/.exec(m)[0].replace(/\D/g,""),n=+w;if(w.length>6)return digits(w);
    const tail=!rest?"":rest.length>3?" "+digits(rest):sep==="."||sep==="٫"?" فاصلة "+say(+rest):sep==="/"?" من "+say(+rest):+rest===0?"":" و"+say(+rest);
    return say(n)+tail+(pc?" بالمية":"")});
  const MAP={"–":"-","‑":"-","—":"-","“":'"',"”":'"',"«":'"',"»":'"',"‘":"'","’":"'","´":"'","`":"'","…":"."};
  function clean(t){
    t=numbers(t).normalize("NFKC").replace(/[\u064b-\u0652\u0670]/g,"").replace(/[–‑—“”«»‘’´`…]/g,c=>MAP[c]).replace(/[_[\]|/#→←*~\u0640]/g," ").replace(/[\p{So}\p{Cs}\p{Cf}\p{Co}]/gu,"").replace(/\.{2,}/g,".").replace(/\s+([,.!?;:،؛؟])/g,"$1").replace(/\s+/g," ").trim();
    return t&&!/[.!?;:,؟،؛"')]$/.test(t)?t+".":t;
  }
  return{say,numbers,clean};
})();
