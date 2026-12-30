"use strict";
const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem("rylto."+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem("rylto."+k,JSON.stringify(v))}catch{}}};

/* ---------- اللغات ---------- */
const LOCALE={ar:"ar-SA",en:"en-US",fr:"fr-FR",es:"es-ES",de:"de-DE",tr:"tr-TR",ja:"ja-JP",ko:"ko-KR",zh:"zh-CN",it:"it-IT",ru:"ru-RU",pt:"pt-BR",hi:"hi-IN",ur:"ur-PK",fa:"fa-IR",id:"id-ID",bn:"bn-BD",fil:"fil-PH",ne:"ne-NP",ml:"ml-IN",ta:"ta-IN",te:"te-IN",si:"si-LK",pa:"pa-IN",ps:"ps-AF",am:"am-ET",so:"so-SO",sw:"sw-KE",ha:"ha-NG",vi:"vi-VN",th:"th-TH",ms:"ms-MY",my:"my-MM",uk:"uk-UA",pl:"pl-PL",nl:"nl-NL",el:"el-GR",ro:"ro-RO",sv:"sv-SE",cs:"cs-CZ",hu:"hu-HU",bs:"bs-BA",sq:"sq-AL",ku:"ku-TR",az:"az-AZ",uz:"uz-UZ",kk:"kk-KZ"};
const OCR={en:"eng",ja:"jpn",fr:"fra",es:"spa",de:"deu",it:"ita",ko:"kor",zh:"chi_sim",ru:"rus",pt:"por"};

/* ---------- الصوت ---------- */
const canSpeak=()=>typeof speechSynthesis!=="undefined"&&typeof SpeechSynthesisUtterance!=="undefined";
let voices=[];
function loadVoices(){if(canSpeak())voices=speechSynthesis.getVoices()||[]}
if(canSpeak()){loadVoices();speechSynthesis.addEventListener?.("voiceschanged",loadVoices);speechSynthesis.onvoiceschanged=loadVoices}
function pickVoice(lang){
  if(!voices.length)loadVoices();
  const mine=voices.filter(v=>(v.lang||"").toLowerCase().replace("_","-").split("-")[0]===lang&&!(lang==="ar"&&/[-_](eg|arz)\b|egypt/i.test(v.lang+" "+v.name)));
  if(!mine.length)return null;
  if(lang==="ar")return mine.find(v=>/sa/i.test(v.lang))||mine.find(v=>/maged|majed|tarik|hamed/i.test(v.name))||mine.find(v=>v.localService)||mine[0];
  return mine.find(v=>v.localService&&/enhanced|premium|natural/i.test(v.name))||mine.find(v=>v.localService)||mine[0];
}
function stopVoice(){Voice.stop();if(canSpeak())speechSynthesis.cancel()}
function speak(text,lang,onFail){
  if(!text)return;
  if(lang==="ar"){if(canSpeak())speechSynthesis.cancel();if(Voice.say([{text:text.slice(0,900)}],onFail))return}
  system(text,lang,onFail);
}
/* كل شخصية بصوتها، وإذا ما فيه صوت طبيعي يقولها صوت الجهاز كلها ورا بعض */
function dubBlocks(list,onFail){
  if(!list.length)return;if(canSpeak())speechSynthesis.cancel();
  if(!Voice.say(list,onFail))system(list.map(b=>b.text).join("، "),"ar",onFail);
}
function system(text,lang,onFail){
  if(!canSpeak()){onFail?.("جهازك ما يدعم النطق.");return}
  if(canSpeak())speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text.slice(0,900));
  const v=pickVoice(lang);
  if(!v&&voices.length&&lang!=="ar"){onFail?.("جهازك ما فيه صوت بهاللغة. اضغط «اعرضها له» ويقراها، أو استخدم «ترجمة مباشرة» تنطقها.");return}
  if(v)u.voice=v;
  u.lang=v?v.lang:(LOCALE[lang]||lang);
  u.rate=.95;u.pitch=1;u.volume=1;
  u.onerror=e=>{if(e.error!=="interrupted"&&e.error!=="canceled")onFail?.("ما طلع الصوت. ارفع الصوت وتأكد إن الجوال مو على الصامت.")};
  speechSynthesis.resume?.();
  // سفاري يحتاج لحظة بعد الإلغاء
  setTimeout(()=>{speechSynthesis.speak(u);setTimeout(()=>speechSynthesis.resume?.(),250)},60);
}

/* ---------- الترجمة ---------- */
const isSaudi=()=>store.get("saudi",true);
function saudize(ar,source=""){
  try{return isSaudi()?(source?Saudi.line(ar,source):Saudi.fix(Saudi.toSaudi(ar,source))):Saudi.fix(ar)}catch{return ar}
}
const cache=new Map();
async function onlineTranslate(text,from,to,raw=false){
  const key=from+">"+to+":"+(raw?"":isSaudi())+text;
  if(cache.has(key))return cache.get(key);
  if(from==="en"&&to==="ar")await Saudi.ready();
  let out=await Free.translate(text,from,to);
  if(to==="ar"&&!raw){await Saudi.ready().catch(()=>{});out=out.split("\n").map(x=>saudize(x)).join("\n")}
  if(cache.size>300)cache.clear();
  cache.set(key,out);
  return out;
}

/* ---------- التعرّف على الكلام ---------- */
const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
function makeRec(lang,continuous){
  if(!Rec)return null;
  const r=new Rec();r.lang=LOCALE[lang]||lang;r.continuous=continuous;r.interimResults=true;r.maxAlternatives=1;return r;
}

/* ---------- التبويبات ---------- */
const tabs=[...document.querySelectorAll("nav button")];
function openPage(name){
  stopVoice();$("video").pause();
  tabs.forEach(b=>{const on=b.dataset.page===name;b.setAttribute("aria-pressed",String(on));$(b.dataset.page).hidden=!on});
  scrollTo(0,0);
}
tabs.forEach(el=>el.onclick=()=>openPage(el.dataset.page));

/* ---------- الشاشة ما تطفي وأنت تترجم ---------- */
let awake=null,awakeFor=0;
async function stayAwake(on){
  awakeFor=Math.max(0,awakeFor+(on?1:-1));
  try{
    if(awakeFor&&!awake&&navigator.wakeLock){awake=await navigator.wakeLock.request("screen");awake.addEventListener("release",()=>{awake=null})}
    if(!awakeFor&&awake){await awake.release();awake=null}
  }catch{}
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&awakeFor&&!awake){awakeFor--;stayAwake(true)}});

/* ---------- عرض كبير ---------- */
function showBig(text){$("fullText").textContent=text;$("full").hidden=false;try{$("full").requestFullscreen?.()}catch{}}
/* الجوال بينكم على الطاولة: الكلام يصير معدول للي قدامك */
function paintFlip(){const on=store.get("flip",false);$("full").classList.toggle("flip",on);$("fullFlip").setAttribute("aria-pressed",String(on));$("fullFlip").textContent=on?"عدّلها لي":"اقلبها للي قدامي"}
$("fullFlip").onclick=()=>{store.set("flip",!store.get("flip",false));paintFlip()};paintFlip();
$("fullClose").onclick=()=>{$("full").hidden=true;try{document.fullscreenElement&&document.exitFullscreen()}catch{}};

/* =========================================================
   الرئيسية
   ========================================================= */
const gameLang=()=>$("gameLang").value;
$("pcCard").hidden=!store.get("remote",null);                    // الكمبيوتر إضافة: بطاقته تطلع بس لمن ربطه
$("gameLang").value=store.get("gameLang","en");
$("gameLang").onchange=()=>{store.set("gameLang",gameLang())};
$("dub").checked=store.get("dub",false);$("dub").onchange=()=>{store.set("dub",$("dub").checked);if($("dub").checked){Voice.sound&&Voice.on()&&Voice.sound();Voice.warm()}else stopVoice();paintVoice()};
/* أكثر من نواة تبي الصفحة تنفتح من جديد مرة وحدة بعد ما تنحفظ على الجوال */
const again=()=>!self.crossOriginIsolated&&!store.get("voiceAgain",false)&&"serviceWorker" in navigator&&location.protocol==="https:";
function paintVoice(why=""){
  const row=$("voiceRow"),n=$("voiceNote"),b=$("voiceGet"),p=Voice.percent;row.hidden=!Voice.able||!($("dub").checked||p!=null);
  $("voiceWho").hidden=!Voice.has;$("voiceTry").hidden=true;$("voiceWho").value=Voice.voiceFor("");
  if(why==="fresh"&&!again())Voice.warm();
  if(p!=null){n.textContent="ينزّل… "+p+"%";b.textContent="وقّف"}
  else if(!Voice.has){n.textContent=why==="space"?"ما فيه مساحة كافية بجوالك.":why==="net"?"انقطع التنزيل. اضغط ويكمّل من مكانه.":"صوت سعودي طبيعي بدل الصوت الآلي، ولكل شخصية صوتها. تنزيل مرة وحدة ("+Voice.TOTAL+" م.ب).";b.textContent="نزّل"}
  else if(Voice.weak){n.textContent=Voice.tired?"جوالك مشغول الحين، فكمّلنا بصوت الجهاز هالمرة.":"جوالك ما يتحمّل الصوت الطبيعي، فرجعنا لصوت الجهاز.";b.textContent="جرّب ثاني"}
  else if(again()){n.textContent="نزل! نفتح الصفحة من جديد ويشتغل.";b.textContent="شغّله"}
  else{n.textContent=Voice.preparing?"يجهّز الصوت، ثواني…":Voice.open?"شغّال، ويشتغل بدون نت.":"نزل. اضغط «اسمعه».";b.textContent="احذفه";$("voiceTry").hidden=false}
}
Voice.onchange=paintVoice;Voice.boot();
$("voiceGet").onclick=()=>{if(Voice.percent!=null)Voice.cancel();else if(!Voice.has)Voice.get();else if(Voice.weak)Voice.retry();else if(again()){store.set("voiceAgain",true);location.reload();return}else if(confirm("نحذف الصوت الطبيعي من جوالك؟"))Voice.remove();paintVoice()};
$("voiceWho").onchange=()=>{store.set("voiceWho",$("voiceWho").value);hearVoice()};
const hearVoice=()=>Voice.test("هلا والله! أنا بقرأ لك ترجمة ألعابك.");$("voiceTry").onclick=hearVoice;
document.addEventListener("pointerdown",()=>{if(Voice.on()&&$("dub").checked){Voice.sound();Voice.warm()}},{passive:true});
paintVoice();
function paintDialect(){for(const b of $("dialect").children)b.setAttribute("aria-pressed",String((b.dataset.v==="saudi")===isSaudi()))}
for(const b of $("dialect").children)b.onclick=()=>{store.set("saudi",b.dataset.v==="saudi");paintDialect()};
paintDialect();Saudi.ready().catch(()=>{});
function playNote(s){$("playNote").textContent=s}
/* =========================================================
   المحادثة
   ========================================================= */
const dictionary=[
["وين المحطة؟","Where is the station?","Où est la gare ?","¿Dónde está la estación?","Wo ist der Bahnhof?","İstasyon nerede?","駅はどこですか？"],
["كم السعر؟","How much is it?","Ça coûte combien ?","¿Cuánto cuesta?","Wie viel kostet das?","Ne kadar?","いくらですか？"],
["ممكن تعيد؟","Could you repeat that?","Vous pouvez répéter ?","¿Puedes repetirlo?","Kannst du das wiederholen?","Tekrar eder misin?","もう一度言ってくれますか？"],
["احتاج مساعدة","I need help","J’ai besoin d’aide","Necesito ayuda","Ich brauche Hilfe","Yardıma ihtiyacım var","助けてください"],
["استنوني","Wait for me","Attendez-moi","Esperadme","Wartet auf mich","Beni bekleyin","待ってください"],
["غطّني","Cover me","Couvre-moi","Cúbreme","Gib mir Deckung","Beni koru","援護して"],
["نلعب مرّة ثانية؟","One more round?","Encore une partie ?","¿Otra partida?","Noch eine Runde?","Bir tur daha mı?","もう一回やる？"],
["العدو وراك","Enemy behind you","Ennemi derrière toi","Enemigo detrás de ti","Gegner hinter dir","Düşman arkanda","後ろに敵！"],
["أحتاج ذخيرة","I need ammo","J’ai besoin de munitions","Necesito munición","Ich brauche Munition","Mermiye ihtiyacım var","弾薬が欲しい"],
["خلنا نروح يمين","Let’s go right","Allons à droite","Vamos a la derecha","Lass uns rechts gehen","Sağa gidelim","右に行こう"],
["لعب حلو!","Good game!","Bien joué !","¡Buena partida!","Gutes Spiel!","İyi oyun!","ナイスゲーム！"],
["يعطيك العافية","Thanks, I appreciate it","Merci beaucoup","Muchas gracias","Vielen Dank","Çok teşekkürler","ありがとうございます"]
];
const dictLangs=["ar","en","fr","es","de","tr","ja"];
let reverse=false,generation=0,talkRec=null;
const other=()=>$("language").value;
const pair=()=>reverse?[other(),"ar"]:["ar",other()];
const norm=s=>s.toLowerCase().normalize("NFC").replace(/[؟?!.،,。！\u064b-\u0652]/gu,"").replace(/[أإآ]/g,"ا").trim();
function note(s){$("note").textContent=s}
function result(s=""){
  $("result").textContent=s;
  $("read").disabled=!s;$("copy").disabled=!s;$("show").disabled=!s;
}
function reset(){generation++;stopVoice();result()}
function refresh(){
  reset();
  const [a,b]=pair(),name=$("language").selectedOptions[0].textContent;
  $("swap").textContent=(reverse?"من "+name+" إلى العربي":"من العربي إلى "+name)+" ⇄";
  $("examples").textContent="";
  const ia=dictLangs.indexOf(a),ib=dictLangs.indexOf(b);
  for(const row of dictionary){
    const button=document.createElement("button");
    button.textContent=ia>=0?row[ia]:row[0];button.dir="auto";
    button.onclick=()=>{$("phrase").value=button.textContent;go()};
    $("examples").append(button);
  }
  note("العبارات الجاهزة تشتغل بدون نت. اكتب أي شي ثاني ونترجمه لك.");
}
async function go(){
  reset();
  const n=generation,[a,b]=pair(),input=$("phrase").value.trim();
  if(!input){$("phrase").focus();return}
  const ia=dictLangs.indexOf(a),ib=dictLangs.indexOf(b);
  const hit=ia>=0&&ib>=0&&dictionary.find(row=>norm(row[ia])===norm(input));
  let out="";
  if(hit)out=hit[ib];
  else{
    note("نترجم…");
    try{out=await onlineTranslate(a==="ar"?Saudi.formal(input):input,a,b)}catch{if(n===generation)note("ما فيه نت. اختر من العبارات الجاهزة.");return}
  }
  if(n!==generation)return;
  result(out);note("");addHist(input,out,b);
  if(store.get("autoSpeak",true))speak(out,b,note);
}
$("translate").onclick=go;
$("phrase").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();go()}});
$("swap").onclick=()=>{const prev=$("result").textContent;reverse=!reverse;refresh();if(prev)$("phrase").value=prev};
const allLangs=[...$("language").options].map(o=>[o.value,o.textContent]),plain=s=>norm(s).replace(/ة/g,"ه").replace(/^ال/,"").replace(/(يه|ي|ه)$/,"");
function fillLangs(find=""){                                              // اللي استخدمتها قريب تطلع أول
  const last=store.get("langsUsed",[]),had=$("language").value,q=plain(find);
  const list=allLangs.filter(([c,n])=>!q||plain(n).includes(q)||c===q).sort((a,b)=>(last.indexOf(a[0])+1||99)-(last.indexOf(b[0])+1||99));
  if(!list.length)return false;
  $("language").textContent="";for(const [c,n] of list){const o=document.createElement("option");o.value=c;o.textContent=n;$("language").append(o)}
  $("language").value=list.some(l=>l[0]===had)?had:list[0][0];return true;
}
$("langFind").oninput=()=>{const had=other(),q=$("langFind").value;if(!fillLangs(q))note("ما لقينا لغة بهالاسم.");else{if(other()!==had)$("language").onchange();if(q)note("اخترنا "+$("language").selectedOptions[0].textContent+".")}};
$("langFind").onblur=()=>{if($("langFind").value){$("langFind").value="";fillLangs()}};
fillLangs();$("language").value=store.get("talkLang","en");
$("language").onchange=()=>{store.set("talkLang",other());store.set("langsUsed",[other(),...store.get("langsUsed",[]).filter(x=>x!==other())].slice(0,4));$("phrase").value="";refresh()};
$("read").onclick=()=>speak($("result").textContent,pair()[1],note);
$("show").onclick=()=>showBig($("result").textContent);
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText($("result").textContent);note("نسخناها.")}catch{note("اضغط مطوّل على النص عشان تنسخه.")}};
$("mic").onclick=()=>{
  if(talkRec){try{talkRec.stop()}catch{}return}
  const lang=pair()[0];
  talkRec=makeRec(lang,false);
  if(!talkRec){note("متصفحك ما يدعم الكلام. على الآيفون استخدم سفاري.");return}
  stopVoice();$("mic").textContent="أسمعك…";$("mic").classList.add("on");
  talkRec.onresult=e=>{let t="";for(const r of e.results)t+=r[0].transcript;$("phrase").value=t};
  talkRec.onerror=e=>{if(e.error==="not-allowed")note("اسمح للمايك من إعدادات المتصفح.")};
  talkRec.onend=()=>{talkRec=null;$("mic").textContent="تكلّم";$("mic").classList.remove("on");if($("phrase").value.trim())go()};
  try{talkRec.start()}catch{talkRec=null}
};
/* ---------- وجه لوجه: كل واحد نصه قدامه ومايكه تحت يده ---------- */
const TAPS={en:"Tap and speak",fr:"Appuyez et parlez",es:"Toca y habla",de:"Tippen und sprechen",tr:"Dokun ve konuş",ja:"押して話す",ko:"누르고 말하세요",zh:"点击说话",it:"Tocca e parla",ru:"Нажмите и говорите",pt:"Toque e fale",hi:"दबाएँ और बोलें",ur:"دبائیں اور بولیں",fa:"بزنید و صحبت کنید",id:"Ketuk dan bicara",bn:"চাপুন ও বলুন",fil:"Pindutin at magsalita",ne:"थिचेर बोल्नुहोस्",ml:"അമർത്തി സംസാരിക്കൂ",ta:"அழுத்தி பேசுங்கள்",vi:"Nhấn và nói",th:"แตะแล้วพูด",ms:"Tekan dan cakap",am:"ይጫኑና ይናገሩ",sw:"Bonyeza uzungumze",uk:"Натисніть і говоріть",pl:"Dotknij i mów",nl:"Tik en spreek"};
let faceRec=null,faceSide="",faceN=0;
const faceEl=(side,k)=>$(side+k),faceLang=side=>side==="me"?"ar":other(),otherSide=side=>side==="me"?"him":"me";
const faceTap=side=>side==="me"?"اضغط وتكلّم":TAPS[other()]||TAPS.en;
function facePaint(){for(const s of ["me","him"]){const b=faceEl(s,"Mic"),on=faceSide===s;b.classList.toggle("on",on);b.textContent=on?(s==="me"?"أسمعك…":"● ● ●"):faceTap(s)}}
function faceStop(){faceN++;const r=faceRec;faceRec=null;faceSide="";if(r){r.onend=r.onresult=r.onerror=null;try{r.abort()}catch{}}facePaint()}
function faceTell(side,s){faceEl(side,"Heard").textContent=s}
async function faceDone(side,said){
  const n=++faceN,from=faceLang(side),to=faceLang(otherSide(side)),target=otherSide(side);
  faceTell(side,said+" …");
  let out="";try{out=await onlineTranslate(from==="ar"?Saudi.formal(said):said,from,to)}catch{if(n===faceN)faceTell(side,side==="me"?"ما فيه نت، جرّب مرة ثانية.":"No internet. Try again.");return}
  if(n!==faceN||$("face").hidden)return;
  faceTell(side,said);faceEl(target,"Text").textContent=out;addHist(said,out,to);
  if(store.get("faceSay",true))speak(out,to,()=>{});
}
function faceListen(side){
  if(faceSide===side){try{faceRec?.stop()}catch{}return}
  faceStop();stopVoice();
  const r=makeRec(faceLang(side),false);
  if(!r){faceTell("me","متصفحك ما يدعم الكلام. على الآيفون استخدم سفاري.");return}
  let said="",bad="";faceRec=r;faceSide=side;faceTell(side,"");facePaint();
  r.onresult=e=>{said="";for(const x of e.results)said+=x[0].transcript;faceTell(side,said)};
  r.onerror=e=>{bad=e.error};
  r.onend=()=>{if(faceRec!==r)return;faceRec=null;faceSide="";facePaint();said=said.trim();
    if(said)faceDone(side,said);else faceTell(side,bad==="not-allowed"?(side==="me"?"اسمح للمايك من إعدادات المتصفح.":"Microphone is blocked."):side==="me"?"ما سمعتك. اضغط وتكلّم مرة ثانية.":faceTap("him"))};
  try{r.start()}catch{faceStop()}
}
function faceSayPaint(){const on=store.get("faceSay",true);$("faceSay").setAttribute("aria-pressed",String(on));$("faceSay").textContent=on?"الصوت شغّال":"الصوت مقفول"}
function faceClear(){faceStop();stopVoice();for(const s of ["me","him"])for(const k of ["Text","Heard"])faceEl(s,k).textContent="";$("meText").textContent="كلامه يطلع هنا بالعربي"}
$("faceOpen").onclick=()=>{$("face").hidden=false;document.body.classList.add("over");$("faceHim").lang=other();faceClear();faceSayPaint();stayAwake(true)};
$("faceOff").onclick=()=>{if($("face").hidden)return;faceClear();$("face").hidden=true;document.body.classList.remove("over");stayAwake(false)};
$("faceClear").onclick=faceClear;$("faceSay").onclick=()=>{store.set("faceSay",!store.get("faceSay",true));faceSayPaint();if(!store.get("faceSay",true))stopVoice()};
$("meMic").onclick=()=>faceListen("me");$("himMic").onclick=()=>faceListen("him");
function drawHist(){
  const list=store.get("hist",[]);$("hist").textContent="";
  for(const h of list){
    const li=document.createElement("li");li.dir="auto";
    li.textContent=h.from+"  ←  "+h.to;
    li.onclick=()=>{result(h.to);speak(h.to,h.lang,note)};
    $("hist").append(li);
  }
  $("histBox").hidden=!list.length;
}
function addHist(from,to,lang){
  const list=store.get("hist",[]).filter(h=>h.from!==from);
  list.unshift({from,to,lang});store.set("hist",list.slice(0,20));drawHist();
}
$("clearHist").onclick=()=>{store.set("hist",[]);drawHist()};

/* =========================================================
   السينما
   ========================================================= */
let videoUrl="",cues=[],shift=0;
const video=$("video");
function seconds(t){return t.replace(",",".").split(":").map(Number).reduce((a,b)=>60*a+b,0)}
function stamp(s){s=Math.max(0,s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=(s%60).toFixed(3).replace(".",",");return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+x.padStart(6,"0")}
function parseSubs(raw){
  const list=[];
  for(const block of raw.replace(/\r/g,"").trim().split(/\n\s*\n/)){
    const rows=block.split("\n"),i=rows.findIndex(x=>x.includes("-->"));
    if(i<0)continue;
    const m=rows[i].match(/((?:\d+:)?\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*((?:\d+:)?\d{2}:\d{2}[,.]\d{1,3})/);
    if(!m)continue;
    const from=seconds(m[1]),to=seconds(m[2]),text=rows.slice(i+1).join("\n").replace(/<[^>]*>/g,"").trim().slice(0,550);
    if(text&&to>from)list.push({from,to,text});
  }
  return list.sort((a,b)=>a.from-b.from);
}
function show(){
  let t=video.currentTime-shift,lo=0,hi=cues.length;
  while(lo<hi){const mid=(hi+lo)>>1;if(cues[mid].from<=t)lo=mid+1;else hi=mid}
  const c=cues[lo-1],text=c&&t<c.to?c.text:"";
  if($("cue").textContent!==text)$("cue").textContent=text;
  $("time").textContent=shift.toFixed(2)+" s";
}
$("film").onchange=()=>{
  const f=$("film").files[0];if(!f)return;
  if(videoUrl)URL.revokeObjectURL(videoUrl);
  videoUrl=URL.createObjectURL(f);video.src=videoUrl;show();
};
video.ontimeupdate=video.onseeked=show;
video.onerror=()=>{$("filmStatus").textContent="ما قدرنا نشغّل المقطع. جرّب صيغة MP4."};
async function arabizeCues(){
  const st=$("filmStatus"),batch=25;
  for(let i=0;i<cues.length;i+=batch){
    const part=cues.slice(i,i+batch);
    st.textContent="نترجم الترجمة للعربي… "+Math.round(100*i/cues.length)+"%";
    try{
      const out=(await onlineTranslate(part.map(c=>c.text.replace(/\n/g," ")).join("\n"),"auto","ar")).split("\n");
      if(out.length===part.length)part.forEach((c,k)=>c.text=out[k]);
      else for(const c of part)c.text=await onlineTranslate(c.text,"auto","ar");
    }catch{st.textContent="انقطع النت. ترجمنا "+i+" سطر.";return}
    show();
  }
  st.textContent="جاهزة بالعربي: "+cues.length+" سطر.";$("saveSrt").disabled=false;
}
$("sub").onchange=async()=>{
  const f=$("sub").files[0];if(!f)return;
  cues=[];shift=0;show();$("saveSrt").disabled=true;
  try{
    if(f.size>5000000)throw Error();
    cues=parseSubs(await f.text());if(!cues.length)throw Error();
    $("filmStatus").textContent="جهزنا "+cues.length+" سطر ترجمة.";show();
    if($("subAr").checked)arabizeCues();
  }catch{$("filmStatus").textContent="اختر ملف ترجمة سليم أقل من ٥ ميجا."}
};
$("subAr").onchange=()=>{if($("subAr").checked&&cues.length)arabizeCues()};
$("saveSrt").onclick=()=>{
  const body=cues.map((c,i)=>(i+1)+"\n"+stamp(c.from+shift)+" --> "+stamp(c.to+shift)+"\n"+c.text).join("\n\n")+"\n";
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+body],{type:"text/plain"}));a.download="ترجمة.ar.srt";a.click();
};
$("early").onclick=()=>{shift=Math.max(-60,shift-.25);show()};
$("late").onclick=()=>{shift=Math.min(60,shift+.25);show()};
$("font").onclick=()=>{$("font").textContent=$("cue").classList.toggle("big")?"صغّر الخط":"كبّر الخط"};
$("back").onclick=()=>{video.currentTime=Math.max(0,video.currentTime-30)};

/* =========================================================
   جهازي
   ========================================================= */
$("testVoice").onclick=()=>{
  loadVoices();
  const v=pickVoice("ar");
  $("voiceInfo").textContent=v?"الصوت العربي: "+v.name:"ما لقينا صوت عربي مثبّت، بنستخدم صوت الجهاز الافتراضي. تقدر تضيف صوت عربي من إعدادات الجوال ← تسهيلات الاستخدام ← المحتوى المنطوق.";
  speak("هلا والله، الصوت شغّال.","ar",s=>$("voiceInfo").textContent=s);
};
/* ---------- بلّغ عن مشكلة ---------- */
$("repSend").onclick=async()=>{
  const text=$("repText").value.trim(),say=s=>$("repMsg").textContent=s,day=new Date().toDateString();
  if(text.length<5){say("اكتب لنا وش صار بكلمتين.");return}
  const sent=(()=>{try{return JSON.parse(localStorage.getItem("rylto-reports")||"[]").filter(x=>x===day)}catch{return []}})();if(sent.length>=5){say("وصلتنا منك بلاغات كافية اليوم، مشكور.");return}
  $("repSend").disabled=true;say("نرسله…");
  try{
    const KEY="sb_publishable_I3s1fEjnS3tq6FiY9cooRg__CiHXYZ7";
    const r=await fetch("https://ewpsvmajjezdomszoivt.supabase.co/rest/v1/reports",{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY,Authorization:"Bearer "+KEY,Prefer:"return=minimal"},body:JSON.stringify({version:"iphone",body:"[الآيفون] "+text})});
    if(!r.ok)throw Error(r.status);
    $("repText").value="";try{localStorage.setItem("rylto-reports",JSON.stringify([...sent,day]))}catch{}say("وصلنا بلاغك، مشكور.");
  }catch{say("ما وصل. تأكد من النت وجرّب بعد دقيقة.")}
  $("repSend").disabled=false;
};
$("caps").textContent=[
  Rec?"السماع: شغّال.":"السماع: غير مدعوم بهالمتصفح.",
  canSpeak()?"النطق: شغّال.":"النطق: غير مدعوم.",
  navigator.mediaDevices?.getUserMedia?"الكاميرا: متاحة.":"الكاميرا: اختر صورة بدالها."
].join(" ");
addEventListener("pagehide",()=>{faceStop();stopVoice();video.pause()});
refresh();drawHist();
$("offline").textContent="العبارات الجاهزة والسينما تشتغل بدون نت بعد أول فتح.";
/* نسخة جديدة وصلت وأنت ما لمست شي: نفتحها على طول بدل ما تبقى على القديمة */
if("serviceWorker" in navigator&&navigator.serviceWorker.controller){let touched=false;addEventListener("pointerdown",()=>touched=true,{once:true,passive:true});navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!touched)location.reload()},{once:true})}
if("serviceWorker" in navigator&&location.protocol==="https:"){
  navigator.serviceWorker.register("./worker.js").then(()=>navigator.serviceWorker.ready).then(()=>{
    $("offline").textContent="محفوظ على جوالك: العبارات الجاهزة والسينما تشتغل بدون نت."
  }).catch(()=>{});
}

/* ---------- ألعاب معرّبة جديدة ---------- */
(async()=>{
  try{
    const r=await fetch("https://ewpsvmajjezdomszoivt.supabase.co/rest/v1/game_packs?select=game_name,published_at&order=published_at.desc&limit=20",
      {headers:{apikey:"sb_publishable_I3s1fEjnS3tq6FiY9cooRg__CiHXYZ7"},cache:"no-store"});
    if(!r.ok)return;
    const rows=(await r.json()).filter(x=>x&&x.game_name&&x.published_at);
    if(!rows.length)return;
    const seen=store.get("packsSeen","");
    if(!seen){store.set("packsSeen",rows[0].published_at);return}
    const fresh=rows.filter(x=>x.published_at>seen);
    if(!fresh.length)return;
    const box=$("news");box.textContent="";
    const b=document.createElement("b");b.textContent=fresh.length===1?"تعريب جديد!":"تعريبات جديدة: "+fresh.length;
    const p=document.createElement("div");p.textContent=[...new Set(fresh.map(x=>x.game_name))].slice(0,5).join("، ");
    const a=document.createElement("a");a.href="../index.html#games";a.textContent="شوفها في المكتبة";
    const ok=document.createElement("button");ok.textContent="شفتها";
    ok.onclick=()=>{store.set("packsSeen",rows[0].published_at);box.hidden=true};
    box.append(b,p,a,ok);box.hidden=false;
  }catch{}
})();
