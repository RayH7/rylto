"use strict";
const $=id=>document.getElementById(id);
const API="https://ewpsvmajjezdomszoivt.supabase.co/rest/v1/rpc/rhs_remote_phone";
const KEY="sb_publishable_I3s1fEjnS3tq6FiY9cooRg__CiHXYZ7";
const store={get(k){try{return JSON.parse(localStorage.getItem("rylto."+k))}catch{return null}},set(k,v){try{v==null?localStorage.removeItem("rylto."+k):localStorage.setItem("rylto."+k,JSON.stringify(v))}catch{}}};
const hash=new URLSearchParams(location.hash.slice(1));
if(hash.get("r")&&hash.get("k"))store.set("remote",{r:hash.get("r"),k:hash.get("k")});
history.replaceState(null,"",location.pathname);
let link=store.get("remote"),state={},size=1,readHere=false,said="",wait=0,errors=0,closed=false;
const msg=s=>{$("message").textContent=s};
function scale(){$("caption").style.fontSize=[22,30,40][size]+"px"}
scale();$("size").onclick=()=>{size=(size+1)%3;scale()};
$("replay").onclick=()=>{$("past").hidden=!$("past").hidden};
function say(t){if(window.RyltoNative){try{RyltoNative.speak(t)}catch{}return}try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);const v=speechSynthesis.getVoices().find(v=>/^ar/i.test(v.lang)&&!/[-_](eg|arz)\b|egypt/i.test(v.lang+" "+v.name));if(v)u.voice=v;u.lang=v?v.lang:"ar-SA";speechSynthesis.speak(u)}catch{}}
$("speak").onclick=()=>{readHere=!readHere;$("speak").classList.toggle("on",readHere);if(readHere)say("تم، أقرأ لك الترجمة هنا.");else try{window.RyltoNative?RyltoNative.stop():speechSynthesis.cancel()}catch{}};
function controls(on){document.querySelectorAll("#go,#pause,#smaller,#bigger,#dub,[data-d]").forEach(b=>b.disabled=!on)}
function paint(age){
  const s=state||{},on=!!s.running,alive=age<20;
  controls(alive);
  $("go").textContent=s.busy?"لحظة…":on?"وقّف الترجمة":"شغّل الترجمة";$("go").classList.toggle("gold",!on);
  $("pause").textContent=s.paused?"كمّل":"إيقاف مؤقت";if(!on)$("pause").disabled=true;
  $("dub").classList.toggle("on",!!s.dub);
  document.querySelectorAll("[data-d]").forEach(b=>b.classList.toggle("on",b.dataset.d===(s.dialect||"saudi")));
  if(!alive)msg("البرنامج مقفل أو الكمبيوتر مو متصل بالنت.");
  else msg((on?(s.paused?"الترجمة موقفة مؤقتًا":"الترجمة شغّالة"):"متصل بالكمبيوتر")+(s.game?" • "+s.game:""));
}
async function call(action,value){
  const r=await fetch(API,{method:"POST",cache:"no-store",headers:{"apikey":KEY,"Content-Type":"application/json"},
    body:JSON.stringify({p_room:link.r,p_key:link.k,p_action:action||null,p_value:value===undefined?null:value})});
  if(!r.ok)throw Error("net");
  return r.json();
}
function forget(text){closed=true;store.set("remote",null);controls(false);$("caption").textContent="";msg(text)}
function show(d){
  if(!d||d.ok===false){forget("الرمز انتهى أو تغيّر. امسح رمز الريموت الجديد من برنامج الكمبيوتر.");return}
  state=d.state||{};const age=d.pc_age??999;paint(age);
  const rows=d.lines||[],last=rows[rows.length-1];
  const text=last&&age<20&&(last.age+age)<12?last.text:"";
  $("caption").textContent=text||"بانتظار الكلام…";
  if(readHere&&text&&text!==said){said=text;say(text)}
  $("past").textContent=rows.map(x=>x.text).join("\n");
}
async function tick(){
  clearTimeout(wait);if(closed)return;
  if(document.hidden){wait=setTimeout(tick,1500);return}
  try{show(await call());errors=0}catch{if(++errors>2)msg("نحاول نرجع الاتصال…")}
  wait=setTimeout(tick,errors?3000:1000);
}
async function act(a,v){if(!link||closed)return;try{show(await call(a,v));clearTimeout(wait);wait=setTimeout(tick,700)}catch{msg("ما وصل الأمر، جرّب مرة ثانية.")}}
$("go").onclick=()=>act(state.running?"stop":"start");
$("pause").onclick=()=>act("pause");
$("bigger").onclick=()=>act("bigger");$("smaller").onclick=()=>act("smaller");
$("dub").onclick=()=>act("dub",!state.dub);
document.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>act("dialect",b.dataset.d));
$("leave").onclick=()=>forget("نسينا هالكمبيوتر. امسح الرمز من جديد إذا تبيه.");
if(link&&/^[0-9a-f-]{36}$/.test(link.r))tick();else forget("افتح برنامج RYLTO على الكمبيوتر: الإعدادات ← «ريموت من أي مكان»، وامسح الرمز بجوالك.");
