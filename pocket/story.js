"use strict";
/* =========================================================
   آخر الكلام: وش فاتني؟ + معنى الكلمة + «الترجمة غلط»
   الجمل تبقى بالجوال أسبوعين، وتنرسل بس إذا ضغط
   ========================================================= */
const Story=(()=>{
  const HOST="https://ewpsvmajjezdomszoivt.supabase.co",KEY="sb_publishable_I3s1fEjnS3tq6FiY9cooRg__CiHXYZ7",MAX=200,KEEP=14*864e5;
  const post=async(path,body,ms)=>{
    const stop=new AbortController(),t=setTimeout(()=>stop.abort(),ms);
    try{const r=await fetch(HOST+path,{method:"POST",signal:stop.signal,headers:{"Content-Type":"application/json",apikey:KEY,Authorization:"Bearer "+KEY,"x-rhs-device":device()},body:JSON.stringify(body)});if(!r.ok)throw Error("HTTP "+r.status);return await r.json()}
    finally{clearTimeout(t)}
  };
  const all=()=>store.get("journal",[]).filter(l=>l.at>Date.now()-KEEP);
  function add(blocks){
    const list=all();let changed=false;
    for(const b of blocks){
      if(!b.done||!b.text||b.text===b.source||b.source.length>600||!Saudi.spoken(b.source))continue;
      const old=list.slice(-8).find(l=>fixKey(l.en)===fixKey(b.source));
      if(old){if(old.ar!==b.text){old.ar=b.text;changed=true}}
      else{list.push({en:b.source,ar:b.text,at:Date.now()});changed=true}
    }
    if(changed){store.set("journal",list.slice(-MAX));paintCard()}
  }
  const paintCard=()=>{$("storyCard").hidden=!all().length};
  const words=s=>{const seen=new Set();return (s.match(/[A-Za-z][A-Za-z'’-]*/g)||[]).map(w=>w.replace(/^['’-]+|['’-]+$/g,"")).filter(w=>w&&!seen.has(w.toLowerCase())&&seen.add(w.toLowerCase())).slice(0,40)};
  const meanings=new Map();
  async function meaning(word,line){
    const k=word+"|"+line;if(meanings.has(k))return meanings.get(k);
    let out;
    try{const r=await post("/functions/v1/play",{kind:"word",word,line},9000);out=Saudi.fix(r.meaning)+(r.say?"\nتنطق: "+r.say:"")}
    catch{out=Saudi.fix(await onlineTranslate(word,"en","ar",true))}
    meanings.set(k,out);return out;
  }
  let turn=0;
  /* نفس النافذة للّقطة ولآخر الكلام */
  function card(en,ar,changed){
    const mine=++turn,box=$("fixWords");$("fixSource").textContent=en;$("fixText").value=ar;$("fixMean").textContent="";box.textContent="";
    const list=words(en);box.hidden=$("fixHint").hidden=!list.length;
    for(const w of list){
      const b=document.createElement("button");b.textContent=w;b.setAttribute("aria-pressed","false");
      b.onclick=async()=>{for(const x of box.children)x.setAttribute("aria-pressed",String(x===b));const my=++turn;$("fixMean").textContent=w+": …";
        let m;try{m=await meaning(w,en)}catch{m="نحتاج نت عشان نجيب معناها"}if(my===turn)$("fixMean").textContent=w+": "+m};
      box.append(b);
    }
    const keep=()=>{const t=$("fixText").value.trim();if(!t||t===ar)return "";const f=fixes();f[fixKey(en)]=t;store.set("fixes",f);
      const list=all();for(const l of list)if(l.en===en)l.ar=t;store.set("journal",list);paintFixes();changed(t);return t};
    $("fixSave").onclick=()=>{$("fix").close();if(keep())toast("انحفظت. بتطلع لك كل مرة")};
    $("fixWrong").onclick=async()=>{const fix=keep();$("fix").close();toast("نرسلها…");
      let ok=false;try{ok=await post("/rest/v1/rpc/rhs_report_translation",{p_en:en.slice(0,600),p_ar:ar.slice(0,600),p_fix:fix.slice(0,600),p_game:"",p_device:device()},8000)===true}catch{}
      toast(ok?"وصلتنا، مشكور. بنصلحها للكل":fix?"ترجمتك انحفظت بجوالك، بس ما وصلتنا":"ما انرسلت، جرّب بعدين")};
    if(!$("fix").open)$("fix").showModal();
    return mine;
  }
  let toastT=0;
  function toast(s){clearTimeout(toastT);if(!$("photo").hidden)shotNote(s);else if($("story").open)$("storyNote").textContent=s;else playNote(s);toastT=setTimeout(()=>{shotNote("");$("storyNote").textContent="";playNote("")},2600)}
  function paint(){
    const list=all().reverse(),ol=$("storyList");ol.textContent="";
    for(const l of list){const li=document.createElement("li"),b=document.createElement("button"),a=document.createElement("b"),e=document.createElement("small");
      a.textContent=l.ar;a.dir="rtl";e.textContent=l.en;e.dir="ltr";b.append(a,e);b.onclick=()=>card(l.en,l.ar,()=>paint());li.append(b);ol.append(li)}
    $("storyAsk").hidden=list.length<3;$("storyFew").hidden=list.length>=3;
  }
  async function recap(){
    const list=all().slice(-80),out=$("storyText");$("storyAsk").disabled=true;out.hidden=false;out.textContent="لحظة، أجمع لك وش صار…";
    try{const r=await post("/functions/v1/play",{kind:"recap",game:"",lines:list.map(l=>l.en.slice(0,300))},20000);if(!r.story?.length)throw Error("empty");
      out.textContent=r.story.map(s=>Saudi.fix(s)).join("\n")+(r.next?"\n\nالمطلوب منك: "+Saudi.fix(r.next):"")}
    catch{out.textContent="ما وصلنا للخدمة الحين. هذا آخر كلام طلع لك:\n"+list.slice(-6).map(l=>l.ar).join("\n")}
    $("storyAsk").disabled=false;
  }
  $("storyCard").onclick=()=>{$("storyText").hidden=true;paint();$("story").showModal()};
  $("storyAsk").onclick=recap;$("storyOff").onclick=()=>$("story").close();
  $("storyClear").onclick=()=>{if(confirm("نمسح آخر الكلام من جوالك؟")){store.set("journal",[]);paintCard();$("story").close()}};
  $("fix").addEventListener("close",()=>turn++);
  paintCard();
  return {add,card,words,all,recap};
})();
