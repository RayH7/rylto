"use strict";
/* الترجمة المباشرة: صوت اللي قدامك ← عربي مكتوب، وكلامك ← لغته.
   كل مرحلة لها حصة مجانية لحالها، ولو تعطلت وحدة تكمل اللي بعدها بنفس الصوت:
   ٠ و١) Gemini Live Translate، نموذجين.  ٢) Gemini العادي جملة جملة.  ٣) سماع الجهاز نفسه + الترجمة المجانية. */
const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem("rylto."+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem("rylto."+k,JSON.stringify(v))}catch{}}};
const LANGS=[["en","الإنجليزية","English","en-US","Live translation is on"],["ur","الأردية","اردو","ur-PK","براہِ راست ترجمہ چل رہا ہے"],["hi","الهندية","हिन्दी","hi-IN","लाइव अनुवाद चालू है"],["bn","البنغالية","বাংলা","bn-BD","লাইভ অনুবাদ চালু আছে"],["fil","الفلبينية","Filipino","fil-PH","Naka-on ang live na pagsasalin"],["id","الإندونيسية","Indonesia","id-ID","Terjemahan langsung aktif"],["tr","التركية","Türkçe","tr-TR","Canlı çeviri açık"],["fr","الفرنسية","Français","fr-FR","La traduction en direct est activée"],["es","الإسبانية","Español","es-ES","La traducción en vivo está activada"],["de","الألمانية","Deutsch","de-DE","Live-Übersetzung ist an"],["it","الإيطالية","Italiano","it-IT","La traduzione dal vivo è attiva"],["pt","البرتغالية","Português","pt-BR","A tradução ao vivo está ligada"],["ru","الروسية","Русский","ru-RU","Включён живой перевод"],["zh","الصينية","中文","zh-CN","实时翻译已开启"],["ja","اليابانية","日本語","ja-JP","ライブ翻訳中です"],["ko","الكورية","한국어","ko-KR","실시간 번역이 켜져 있어요"],["fa","الفارسية","فارسی","fa-IR","ترجمهٔ زنده روشن است"],["ne","النيبالية","नेपाली","ne-NP","प्रत्यक्ष अनुवाद चालु छ"],["ml","المليبارية","മലയാളം","ml-IN","തത്സമയ വിവർത്തനം ഓണാണ്"],["ta","التاميلية","தமிழ்","ta-IN","நேரடி மொழிபெயர்ப்பு இயக்கத்தில் உள்ளது"],["am","الأمهرية","አማርኛ","am-ET","የቀጥታ ትርጉም በርቷል"]];
const lang=c=>LANGS.find(l=>l[0]===c);

/* ---------- الزحمة: يمر الصوت الأعلى من ضجة المكان، والباقي ما ينرسل ---------- */
class Gate{
  constructor(times,near){this.times=times;this.near=near;this.peak=0;this.said=[];this.best=0;this.wait=0;this.seen=[];this.before=[];this.quiet=99}
  /* يرجع القطع اللي تنرسل، و end إذا خلص كلامه، و fresh = كم مرة أعلى، إذا طلع واحد أقرب من اللي كان يتكلم */
  push(pcm,level){
    this.seen.push(level);if(this.seen.length>80)this.seen.shift();                     // آخر ٨ ثواني
    const floor=[...this.seen].sort((a,b)=>a-b)[Math.floor(this.seen.length*.15)];        // ضجة المكان = أهدى لحظاته
    let talk=level>.004&&(this.seen.length<8||level>floor*this.times),fresh=0;
    if(this.near){
      const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;this.peak=Math.max(avg(this.seen.slice(-3)),this.peak*.997);   // ينساه خلال نص دقيقة
      talk&&=level>this.peak*.25;const before=this.said.slice(0,-7),loud=avg([...this.said.slice(-2),level]);
      if(talk&&before.length>=8)this.best=Math.max(this.best,loud/Math.max(...before));
      if(this.best>2&&(this.best>3.2||++this.wait>3)){fresh=this.best;this.best=this.wait=0;this.said=[]}   // ننتظر شوي لين يعلى صوته كامل
      if(this.quiet<12||talk)this.said.push(level);else{this.said=[];this.best=this.wait=0}
      if(!talk&&this.quiet>=3)pcm=pcm.map(v=>v*.12);                                    // أصوات الناس بين كلماته
    }
    if(talk){const start=this.quiet>12;this.quiet=0;const out=start?[...this.before,pcm]:[pcm];this.before=[];return {out,fresh}}
    if(this.quiet<12){this.quiet++;return {out:[pcm],end:this.quiet===12,fresh}}                // سكتة قصيرة بنص الكلام تنرسل
    this.quiet++;this.before.push(pcm);if(this.before.length>6)this.before.shift();       // أول حرف ما يضيع
    return {out:[]};
  }
}

/* ---------- جلسة Gemini ---------- */
const SERVER="https://ewpsvmajjezdomszoivt.supabase.co/functions/v1/live",KEY="sb_publishable_I3s1fEjnS3tq6FiY9cooRg__CiHXYZ7";
const device=()=>{let d=store.get("device","");if(!d){d=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");store.set("device",d)}return d};
const ask=(body,ms)=>{const stop=new AbortController(),t=setTimeout(()=>stop.abort(),ms);
  return fetch(SERVER,{method:"POST",signal:stop.signal,headers:{"Content-Type":"application/json",apikey:KEY,Authorization:"Bearer "+KEY,"x-rhs-device":device()},body:JSON.stringify({formal:!store.get("saudi",true),...body})})
    .then(async r=>{if(!r.ok)throw Error("server");return r.json()},()=>{throw Error(navigator.onLine===false?"offline":"server")}).finally(()=>clearTimeout(t))};
const b64=pcm=>{const b=new Uint8Array(pcm.buffer);let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const HUSH=new Int16Array(1600);
class Session{
  constructor(target,on,nth,from){this.target=target;this.on=on;this.nth=nth;this.from=from;this.queue=[];this.ws=null;this.ready=false;this.opening=null;this.dead=false;this.idle=0;this.unheard=0}
  open(){return this.opening||=this.#open().catch(e=>{this.opening=null;throw e})}
  async #open(){
    const {url,setup}=await ask({target:this.target,nth:this.nth,from:this.from},8000);if(this.dead)throw Error("closed");
    await new Promise((ok,no)=>{
      const ws=this.ws=new WebSocket(url),late=setTimeout(()=>{ws.close();no(Error("server"))},8000);ws.binaryType="arraybuffer";
      ws.onopen=()=>ws.send(JSON.stringify({setup}));
      ws.onmessage=e=>{
        this.got=Date.now();this.unheard=0;
        let m;try{m=JSON.parse(typeof e.data==="string"?e.data:new TextDecoder().decode(e.data))}catch{return}
        if(m.setupComplete){clearTimeout(late);this.ready=true;for(const x of this.queue.splice(0))this.#send(x);ok()}
        const c=m.serverContent;
        if(c?.inputTranscription?.text||c?.inputTranscription?.languageCode)this.on.heard?.(c.inputTranscription.text||"",c.inputTranscription.languageCode||"");
        if(c?.outputTranscription?.text)this.on.text(c.outputTranscription.text);
        for(const p of c?.modelTurn?.parts||[])if(p.inlineData?.data)this.on.audio?.(p.inlineData.data);
        if(m.goAway)this.#drop();                                        // الجلسة آخرها ساعة: تتجدد لحالها مع أول كلمة
      };
      ws.onclose=()=>{clearTimeout(late);const was=this.ready;if(this.ws===ws){this.ready=false;this.opening=null;this.ws=null}no(Error("server"));if(was&&!this.dead)this.on.lost?.()};
    });
  }
  #drop(){this.unheard=0;const ws=this.ws;this.ws=null;this.ready=false;this.opening=null;if(ws){ws.onclose=null;ws.close(1000)}}
  #send(pcm){this.ws.send(JSON.stringify({realtimeInput:pcm?{audio:{data:b64(pcm),mimeType:"audio/pcm;rate=16000"}}:{audioStreamEnd:true}}))}
  audio(pcm){this.idle=0;if(this.stuck()){this.#drop();this.on.lost?.()}clearInterval(this.tail);if(this.ready)this.#send(pcm);else{this.queue.push(pcm);if(this.queue.length>200)this.queue.shift()}return this.open()}
  /* المترجم يمشي مع الصوت خطوة خطوة: بدون ٣ ثواني سكوت بعد كلامه تنقص آخر كلمة */
  end(){
    if(!this.ready){for(let i=0;i<30;i++)this.queue.push(HUSH);this.queue.push(null);return}
    let n=30;clearInterval(this.tail);this.tail=setInterval(()=>{if(this.ready&&n-->0)return this.#send(HUSH);clearInterval(this.tail);if(this.ready)this.#send(null)},100);
  }
  /* الخط يموت بصمت إذا تبدّل الواي فاي أو ضعف النت: نرسل وما يرجع شي. نفتح غيره بدل ما تعلق الصفحة */
  stuck(){return this.ready&&(++this.unheard>150||(this.ws?.bufferedAmount||0)>640000)}
  tick(){if(this.ready&&++this.idle>900)this.#drop()}                     // دقيقة ونص بدون كلام: نقفلها، ومعها ما تنحرق الحصة
  close(){this.dead=true;clearInterval(this.tail);this.#drop();this.queue=[]}
}

/* ---------- جملة جملة: نفس طريقة الجلسة من برا ---------- */
function wav(list){
  const n=list.reduce((s,p)=>s+p.length,0),b=new Int16Array(22+n),v=new DataView(b.buffer),w=(at,s)=>[...s].forEach((c,i)=>v.setUint8(at+i,c.charCodeAt(0)));
  w(0,"RIFF");v.setUint32(4,36+2*n,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,2*n,true);
  let at=22;for(const p of list){b.set(p,at);at+=p.length}return b;
}
class Clips{
  constructor(target,on,from){this.target=target;this.on=on;this.from=from;this.queue=[];this.busy=Promise.resolve();this.dead=false}
  open(){return Promise.resolve()}
  audio(pcm){this.queue.push(pcm);return this.queue.length>=120?this.#go():Promise.resolve()}       // كلام طويل: كل ١٢ ثانية
  end(){this.#go().catch(e=>this.on.broke(e))}
  tick(){}
  close(){this.dead=true}
  #go(){
    const part=this.queue.splice(0).filter(Boolean);if(part.length<4)return Promise.resolve();
    return this.busy=this.busy.then(async()=>{
      if(this.dead)return;
      try{
        const j=await ask({target:this.target,from:this.from,audio:b64(wav(part))},15000);if(this.dead)return;
        if(j.heard)this.on.heard?.(j.heard,j.language||"");if(j.text){this.on.text(j.text);this.on.done?.(j.text)}
      }catch(e){this.queue.unshift(...part);throw e}
    });
  }
}

/* ---------- صوت الرد بلغته ---------- */
let sound=null,soundAt=0;
function play(data){
  const raw=atob(data),n=raw.length>>1,buf=sound.createBuffer(1,n,24000),a=buf.getChannelData(0);
  for(let i=0;i<n;i++){let v=raw.charCodeAt(2*i)|raw.charCodeAt(2*i+1)<<8;a[i]=(v>32767?v-65536:v)/32768}
  const s=sound.createBufferSource();s.buffer=buf;s.connect(sound.destination);soundAt=Math.max(sound.currentTime+.05,soundAt);s.start(soundAt);soundAt+=buf.duration;
}
function sayDevice(text,l){
  if(window.RyltoLive){RyltoLive.speak(text,l[3]);return}
  if(typeof speechSynthesis==="undefined")return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text),v=speechSynthesis.getVoices().find(v=>!/[-_](eg|arz)\b|egypt/i.test(v.lang+" "+v.name)&&v.lang.toLowerCase().replace("_","-").startsWith(l[0]==="fil"?"fil":l[0]));
  if(v)u.voice=v;u.lang=l[3];setTimeout(()=>speechSynthesis.speak(u),60);
}

/* ---------- السماع الاحتياطي: من الجهاز نفسه ---------- */
const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
function deviceEar(locale,on){
  if(window.RyltoLive){window.ryltoHeard=(text,final)=>final?on.final(text):on.part(text);window.ryltoEarError=on.fail;RyltoLive.listen(locale);return {stop(){window.ryltoHeard=window.ryltoEarError=()=>{};RyltoLive.stop()}}}
  if(!Rec)return null;
  let go=true,fast=0,began=0;const r=new Rec();r.lang=locale;r.continuous=true;r.interimResults=true;
  r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript.trim();if(t)e.results[i].isFinal?on.final(t):on.part(t)}};
  r.onerror=e=>{if(/not-allowed|service|language/.test(e.error)){go=false;on.fail(e.error)}};
  const start=()=>{began=Date.now();try{r.start()}catch{}};
  r.onend=()=>{if(!go)return;fast=Date.now()-began<900?fast+1:0;if(fast>5){go=false;on.fail("again")}else setTimeout(()=>go&&start(),fast*300)};
  start();return {stop(){go=false;try{r.stop()}catch{}}};
}

/* ---------- الشاشة ---------- */
const NEAR={near:3.2,normal:2.1,far:1.4};
let mode="off",mic=null,ear=null,sess=null,reply=null,gate=null,guest=store.get("liveLang",""),found="",lineEl=null,lineText="",lineTimer=0,level=0,levelUntil=0,rest=120000,losses=0,turn=0,awake=null,dead=0;
const say=s=>{$("state").textContent=s};
const target=()=>guest||found||"en";
/* الأرقام تطلع بلون: الغلط فيها يضر */
function paint(el,text){el.textContent="";for(const p of text.split(/([0-9٠-٩][0-9٠-٩.,:/٫٬-]*)/)){if(/^[0-9٠-٩]/.test(p)){const b=document.createElement("b");b.dir="ltr";b.textContent=p;el.append(b)}else el.append(p)}}
const saudi=t=>{try{return Saudi.fix(store.get("saudi",true)?Saudi.toSaudi(t):t)}catch{return t}};
function endLine(){clearTimeout(lineTimer);lineEl=null;lineText=""}
function addText(t){
  const list=$("lines"),low=list.scrollHeight-list.scrollTop-list.clientHeight<90;
  if(!lineEl){if(!t.trim())return;t=t.trimStart();lineEl=document.createElement("p");lineEl.dir="rtl";list.append(lineEl);while(list.children.length>80)list.firstChild.remove()}
  lineText+=t;paint(lineEl,saudi(lineText));if(low)list.scrollTop=list.scrollHeight;
  clearTimeout(lineTimer);if(/[.!?؟。]\s*$/.test(lineText)&&lineText.length>60)endLine();else lineTimer=setTimeout(endLine,2200);
}
/* الجملة تطلع فورًا من الترجمة المباشرة، وأول ما يخلصها تنسمع كاملة مرة ثانية وتتبدّل بالأدق */
let parts=[],now=null,noSharp=0;
function show(p){
  const list=$("lines"),low=list.scrollHeight-list.scrollTop-list.clientHeight<90;
  if(!p.el){p.el=document.createElement("p");p.el.dir="rtl";list.insertBefore(p.el,parts.slice(parts.indexOf(p)+1).find(x=>x.el)?.el||null);while(list.children.length>80)list.firstChild.remove()}
  p.el.classList.toggle("draft",!p.sure);paint(p.el,saudi(p.text.trim()));if(low)list.scrollTop=list.scrollHeight;
}
function collect(out,end,fresh){
  if(fresh&&now){                                                          // واضح إنه كلام الناس: ينحذف. مو واضح: جملة لحالها، وما يضيع شيء
    const last=now.pcm.splice(-7);if(fresh>3.2){now.sure=true;now.text="";now.el?.remove();now.el=null}else sharpen();
    now={pcm:last,from:Date.now()-700,n:4,el:null,text:"",sure:false};parts.push(now);if(parts.length>12)parts.shift();
  }
  const q=parts.at(-1);
  if(out.length&&!now&&q?.pcm&&Date.now()-q.till<3000){now=q;q.good=q.sure?q.text:"";q.text&&=q.text.trim()+" ";q.sure=false}              // «لو سمحت..» ثم سكت شوي: لحالها تنفهم غلط، تنسمع مع اللي بعدها
  if(out.length&&!now){now={pcm:[],from:Date.now(),n:0,el:null,text:"",sure:false};parts.push(now);if(parts.length>12)parts.shift()}
  if(!now)return;now.pcm.push(...out);if(!gate.quiet)now.n++;const n=now.pcm.length;
  if(end||n>=190||(n>=100&&gate.quiet>=3))sharpen();
}
function draft(t){                                                          // المباشر متأخر عن الصوت بحوالي ثانيتين
  const at=Date.now()-1600,p=parts.findLast(p=>p.from<=at&&p.n>2)||parts[0];
  if(!p)return addText(t);if(p.sure||(!p.text&&!t.trim()))return;p.text+=t;show(p);
}
async function sharpen(){
  const p=now,pcm=p?.pcm;now=null;if(!p)return;p.pcm=p.n<25?pcm:null;p.till=Date.now();const mine=p.asks=(p.asks||0)+1;if(p.n<3||Date.now()<noSharp)return;
  try{
    const j=await ask({target:"ar",from:guest||undefined,audio:b64(wav(pcm))},12000);if(!parts.includes(p)||p===now||p.asks!==mine)return;
    const had=p.text.trim().length;setFound(j.text&&j.language);
    if(j.text&&(had<40||j.text.length>had*.4)){p.sure=true;p.text=j.text;show(p)}         // أقصر بكثير = سمع جزء منها، تبقى الأولى
    else if(!j.text&&(had-(p.good||"").length<25||/^ar/i.test(j.language||""))){p.sure=true;p.text=p.good||"";if(p.text)show(p);else{p.el?.remove();p.el=null}}   // ضجة بدون كلام، أو كلام عربي أصلًا ألّف منه المباشر جملة
  }catch{noSharp=Date.now()+60000}                                          // زحمة: تبقى المباشرة لحالها دقيقة
}
function setFound(code){
  const c=(code||"").toLowerCase().split(/[-_]/)[0].replace(/^tl$/,"fil");if(!lang(c)||c===found)return;
  found=c;drawGuest();
}
function drawGuest(){const l=lang(target());$("notice").textContent=mode==="off"?"":l[4];$("notice").lang=l[0];$("reply").querySelector("span").textContent=mode==="reply"?"خلّصت كلامي":"رد عليه "+"ب"+l[1]}
function draw(){
  document.body.dataset.mode=mode;$("go").textContent=mode==="off"?"ابدأ":"وقّف";$("go").classList.toggle("gold",mode==="off");
  $("reply").setAttribute("aria-pressed",String(mode==="reply"));$("meter").hidden=mode==="off";drawGuest();
}
async function openMic(){
  if(mic)return;
  const md=navigator.mediaDevices,ask=setTimeout(()=>{if(mode!=="off")say("إذا طلع لك طلب المايك، اضغط «سماح».")},1200);let stream;
  try{
    try{stream=await md.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:$("near").value!=="near"}})}
    catch(e){if(e.name==="NotFoundError")throw e;await new Promise(r=>setTimeout(r,400));stream=await md.getUserMedia({audio:true})}      // الآيفون أحيانًا يرفض أول مرة وهو مسموح له
  }finally{clearTimeout(ask)}
  try{try{await wire(stream)}catch{sound?.close().catch(()=>{});sound=null;soundAt=0;await wire(stream)}}                             // صوت الآيفون يعلق بعد مكالمة أو بعد ما تطلع وترجع: نفتح واحد جديد
  catch(e){for(const t of stream.getTracks())t.stop();throw e}
}
async function wire(stream){
  sound||=new (window.AudioContext||window.webkitAudioContext)();
  const soon=p=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error("sound is stuck")),4000))]);
  await soon(sound.resume());await soon(sound.audioWorklet.addModule("live-mic.js"));
  const src=sound.createMediaStreamSource(stream),node=new AudioWorkletNode(sound,"rylto-mic",{numberOfOutputs:0});src.connect(node);
  node.port.onmessage=e=>onSound(e.data.pcm,e.data.level);
  stream.getAudioTracks()[0].onended=()=>{if(mode!=="off"){stopAll();say("المايك انفصل. اضغط «ابدأ» مرة ثانية.")}};
  mic={stop(){node.port.onmessage=null;src.disconnect();for(const t of stream.getTracks()){t.onended=null;t.stop()}}};
}
function closeMic(){mic?.stop();mic=null;dead=0}
/* السبب الصحيح، مو «اسمح للمايك» على كل شي */
async function micWhy(e){
  const phone=/iPhone|iPad|iPod/.test(navigator.userAgent),code=" ("+(e.name||"Error")+")";
  if(e.name==="NotFoundError")return "ما لقينا مايك بجهازك.";
  if(e.name!=="NotAllowedError"&&e.name!=="SecurityError")return "المايك ما فتح. سكّر أي مكالمة أو تسجيل صوت، ثم اضغط «ابدأ»."+code;
  let is="";try{is=(await navigator.permissions.query({name:"microphone"})).state}catch{}
  if(is==="granted"||/AVAudioSession|CaptureDevice/i.test(e.message||""))return "المايك مسموح لكنه معلّق بجهازك. اقفل المتصفح من البرامج المفتوحة وافتحه من جديد. إذا ما ضبط، أعد تشغيل الجوال."+code;
  return (phone?"المايك مقفّل على هالصفحة. افتح إعدادات الآيفون، ادخل «التطبيقات» ثم Safari ثم «الميكروفون»، واختر «سؤال». بعدها حدّث الصفحة واضغط «ابدأ».":"المايك مقفّل على هالصفحة. اسمح له من إعدادات المتصفح، ثم حدّث الصفحة واضغط «ابدأ».")+code;
}
function onSound(pcm,loud){
  $("meter").firstElementChild.style.transform="scaleX("+Math.min(1,loud*9)+")";
  dead=loud?0:dead+1;if(dead===40)say("المايك شغّال لكن ما يوصله أي صوت. سكّر أي مكالمة أو سماعة بلوتوث، ثم وقّف وابدأ من جديد.");   // ٤ ثواني صفر تمام: الجهاز ما يعطينا صوت
  const s=mode==="reply"?reply:sess;if(!s)return;
  const {out,end,fresh}=gate.push(pcm,loud);
  if(mode==="listen"&&s.at<2)collect(out,end,fresh);
  for(const x of out)s.audio(x).catch(e=>trouble(e,s));
  if(end){s.end();if(mode==="listen"&&level&&Date.now()>levelUntil){level=0;setTimeout(()=>s.close(),15000);connect()}}   // نرجع للأقوى بين جملتين، والقديم يكمل اللي عنده
  s.tick();
}
function trouble(e,s){
  if(s!==(mode==="reply"?reply:sess)||e.message==="closed")return;
  const kept=s.queue.slice();s.close();if(mode==="listen")kept.length?now=null:sharpen();if(mode==="reply")reply=null;else sess=null;
  if(e.message==="offline"||navigator.onLine===false){say("ما فيه نت. نرجع نسمع أول ما يرجع.");return}
  if(s.at===level){level++;levelUntil=Date.now()+rest;rest=Math.min(rest*2,900000)}losses=0;
  if(level>2)return backup();
  const next=connect();for(const p of kept)p?next.audio(p).catch(x=>trouble(x,next)):next.end();                  // اللي قاله وقت التبديل ما يضيع
}
/* جلسة على المرحلة الحالية */
function connect(){
  const l=lang(target()),mine=turn;let all="",s;
  const on=mode==="reply"
    ?{text:t=>{if(s.at===0)rest=120000;all+=(s.at===2&&all?" ":"")+t;showGuest(all.trim(),l)},audio:d=>play(d),done:t=>sayDevice(t,l)}
    :{text:t=>{losses=0;if(s.at===0)rest=120000;if(s.at<2)return draft(t);addText(t);endLine()},heard:(t,c)=>{setFound(c);$("heard").textContent=($("heard").textContent+t).slice(-160)}};
  on.broke=e=>{if(mine===turn)trouble(e,s)};on.lost=()=>{if(mine===turn&&++losses>2)trouble(Error("server"),s)};
  const to=mode==="reply"?l[0]:"ar",from=mode==="reply"?undefined:guest||undefined;s=level===2?new Clips(to,on,from):new Session(to,on,level,from);s.at=level;
  if(mode==="reply")reply=s;else sess=s;s.open().catch(on.broke);return s;
}
/* جهازك يسمع بنفسه: يحتاج لغة محددة، والترجمة من الخدمات المجانية */
function backup(){
  closeMic();ear?.stop();const mine=turn,l=mode==="reply"?["ar","","","ar-SA"]:lang(target()),to=mode==="reply"?lang(target()):null;
  ear=deviceEar(l[3],{
    part:t=>{if(mine===turn)$("heard").textContent=t},
    final:async t=>{
      if(mine!==turn)return;$("heard").textContent=t;
      try{const out=await Free.translate(to?Saudi.formal(t):t,l[0],to?to[0]:"ar");if(mine!==turn)return;if(to){showGuest(out,to);sayDevice(out,to)}else{endLine();addText(out);endLine();if(Date.now()>levelUntil&&mode==="listen")begin("listen")}}
      catch{if(mine===turn)say("ما فيه نت عشان نترجم.")}
    },
    fail:()=>{if(mine===turn){stopAll();say("ما قدرنا نسمع بهاللغة من جهازك. جرّب بعد دقيقتين.")}}
  });
  if(!ear){stopAll();say("الخدمة زحمة الحين وجهازك ما يسمع لحاله. جرّب بعد دقيقتين.");return}
  say(mode==="reply"?"تكلّم عربي…":guest||found?"نسمع "+l[1]+" (الوضع الاحتياطي)":"نسمع الإنجليزية (الوضع الاحتياطي). غيّر اللغة من فوق إذا يتكلم غيرها.");
}
function showGuest(text,l){$("guestText").textContent=text;$("guestText").lang=l[0];$("guestText").dir="auto";$("guest").hidden=false}
async function begin(what){
  sharpen();turn++;const mine=turn;ear?.stop();ear=null;reply?.close();reply=null;endLine();$("heard").textContent="";mode=what;gate=new Gate(what==="reply"?1.6:NEAR[$("near").value],what==="listen"&&$("near").value==="near");draw();
  if(Date.now()>levelUntil)level=0;losses=0;
  if(level>2)return backup();
  try{await openMic()}catch(e){if(mine===turn){stopAll();const now=turn,why=await micWhy(e);if(now===turn)say(why)}return}
  if(mine!==turn){if(mode==="off")closeMic();return}
  if(what==="listen"){
    guestOff();say("نسمع… خل الجوال قدامك، ومايكه جهة اللي يتكلم.");
    if(!sess||sess.dead||sess.at!==level||sess.from!==(guest||undefined)){sess?.close();connect()}
  }else{
    say("تكلّم عربي، ويطلع له ب"+lang(target())[1]+".");soundAt=0;connect();
  }
}
function stopAll(){sharpen();turn++;mode="off";closeMic();ear?.stop();ear=null;sess?.close();sess=null;reply?.close();reply=null;endLine();$("heard").textContent="";say("");draw();keepOn(false)}
async function keepOn(on){try{if(on)awake=await navigator.wakeLock?.request("screen");else{await awake?.release();awake=null}}catch{}}
function paintFlip(){const on=store.get("flip",false);$("guest").classList.toggle("flip",on);$("guestFlip").setAttribute("aria-pressed",String(on));$("guestFlip").textContent=on?"عدّلها لي":"اقلبها للي قدامي"}
$("guestFlip").onclick=()=>{store.set("flip",!store.get("flip",false));paintFlip()};paintFlip();
const guestOff=()=>{$("guest").hidden=true};
function finishReply(){                                                    // نعطيه لحظة يكمل آخر كلمة قبل ما نرجع نسمع
  if(mode!=="reply")return;const s=reply;if(!s)return begin("listen");
  closeMic();s.end();say("لحظة…");const mine=turn,t0=Date.now();let seen="",calm=0;
  const wait=setInterval(()=>{if(mine!==turn)return clearInterval(wait);const now=$("guestText").textContent;calm=now===seen?calm+1:0;seen=now;
    const talking=sound&&soundAt>sound.currentTime;if((calm>=11&&!talking)||Date.now()-t0>12000){clearInterval(wait);const keep=!$("guest").hidden;begin("listen").then(()=>{if(keep)$("guest").hidden=false})}},250);
}
$("go").onclick=()=>{if(mode!=="off")return stopAll();if(!store.get("liveOk",false)){$("ask").showModal();return}keepOn(true);begin("listen")};
$("askYes").onclick=()=>{store.set("liveOk",true);$("ask").close();keepOn(true);begin("listen")};
$("askNo").onclick=()=>$("ask").close();
$("reply").onclick=()=>{if(!store.get("liveOk",false)){$("ask").showModal();return}if(mode==="reply")finishReply();else{keepOn(true);begin("reply")}};
$("guestOff").onclick=guestOff;$("wipe").onclick=()=>{endLine();parts=[];now=null;$("lines").textContent="";$("heard").textContent=""};
$("near").value=store.get("liveNear","normal");$("near").onchange=()=>{store.set("liveNear",$("near").value);if(mode==="listen"){closeMic();begin("listen")}};
for(const l of LANGS){const o=document.createElement("option");o.value=l[0];o.textContent=l[1]+" · "+l[2];$("lang").append(o)}
$("lang").value=guest;$("lang").onchange=()=>{guest=$("lang").value;store.set("liveLang",guest);if(mode==="listen")begin("listen");else drawGuest()};
$("heardOn").checked=store.get("liveHeard",false);const heardShow=()=>{$("heard").hidden=!$("heardOn").checked};$("heardOn").onchange=()=>{store.set("liveHeard",$("heardOn").checked);heardShow()};heardShow();

/* ---------- جمل بضغطة، ومعها جملك أنت ---------- */
const READY=["ممكن تعيد؟","تكلّم شوي شوي لو سمحت","انتظر دقيقة لو سمحت","اكتبها لي هنا لو سمحت","تفضل من هنا","آسف، ما نقدر","شكرًا لك"];
function phrases(){
  const box=$("phrases"),mine=store.get("livePhrases",[]);box.textContent="";
  for(const t of [...mine,...READY]){const b=document.createElement("button");b.textContent=t;let held=0;b.onclick=()=>{if(held!==-1)tell(t);held=0};box.append(b);
    if(mine.includes(t)){                                                    // ضغطة مطوّلة تحذفها (سفاري ما عنده contextmenu)
      const drop=()=>{held=-1;if(confirm("تحذف «"+t+"»؟")){store.set("livePhrases",mine.filter(x=>x!==t));phrases()}};
      b.classList.add("mine");b.onpointerdown=()=>{held=setTimeout(drop,650)};b.onpointerup=b.onpointerleave=b.onpointercancel=()=>{if(held>0){clearTimeout(held);held=0}};b.oncontextmenu=e=>{e.preventDefault();if(held>0){clearTimeout(held);drop()}};
    }
  }
}
async function tell(t){
  const l=lang(target()),key=l[0]+"|"+t,had=store.get("liveSaid",{});let out=had[key];say("");
  if(!out){say("نترجم…");try{out=await Free.translate(Saudi.formal(t),"ar",l[0])}catch{say("ما فيه نت عشان نترجم.");return}had[key]=out;const k=Object.keys(had);if(k.length>200)delete had[k[0]];store.set("liveSaid",had);say(mode==="listen"?"نسمع…":"")}
  showGuest(out,l);sayDevice(out,l);
}
$("addPhrase").onsubmit=e=>{e.preventDefault();const t=$("newPhrase").value.trim();if(!t)return;store.set("livePhrases",[t,...store.get("livePhrases",[]).filter(x=>x!==t)].slice(0,30));$("newPhrase").value="";phrases()};
addEventListener("visibilitychange",()=>{if(document.hidden&&mode!=="off"){stopAll();say("وقفنا السماع لأنك طلعت من الصفحة.")}});
addEventListener("online",()=>{if(mode!=="off"&&!sess&&!reply&&!ear)begin(mode)});
/* نسخة جديدة وصلت وأنت ما لمست شي: نفتحها على طول بدل ما تبقى على القديمة */
if("serviceWorker" in navigator&&navigator.serviceWorker.controller){let touched=false;addEventListener("pointerdown",()=>touched=true,{once:true,passive:true});navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!touched)location.reload()},{once:true})}
if("serviceWorker" in navigator&&!window.RyltoLive)navigator.serviceWorker.register("worker.js").catch(()=>{});
Saudi.ready().catch(()=>{});phrases();draw();
