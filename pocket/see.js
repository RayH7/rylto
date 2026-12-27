"use strict";
/* =========================================================
   العربي فوق الصورة: كاميرا، أو لقطة من الجوال
   ========================================================= */
const LATIN=new Set(["en","fr","es","de","it","pt"]),OURS=new Set([...LATIN,"ja","zh"]);

/* ---------- القارئ ---------- */
let reader=null,readId=0,onLoad=null;const waiting=new Map();
function ask(msg,move){
  if(!reader){
    reader=new Worker("reader-worker.js",{type:"module"});
    reader.onmessage=e=>{const d=e.data;if(d.progress){onLoad?.(d.progress);return}const w=waiting.get(d.id);waiting.delete(d.id);if(w)d.ok?w[0](d):w[1](Error(d.error))};
    reader.onerror=()=>{for(const w of waiting.values())w[1](Error("reader"));waiting.clear();reader=null};
  }
  return new Promise((ok,no)=>{waiting.set(++readId,[ok,no]);reader.postMessage({id:readId,...msg},move||[])});
}
/* الكوري والروسي: قارئ ثاني */
let tess=null,tessLang="";
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.crossOrigin="anonymous";s.onload=ok;s.onerror=no;document.head.append(s)})}
async function otherReader(canvas,lang){
  if(!window.Tesseract)await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js");
  if(tessLang!==lang){await tess?.terminate().catch(()=>{});tess=await Tesseract.createWorker(OCR[lang]||"eng");tessLang=lang}
  const {data}=await tess.recognize(canvas);
  return (data.lines||[]).filter(l=>l.confidence>55&&l.text.trim()).map(l=>({text:l.text.trim(),left:l.bbox.x0/canvas.width,top:l.bbox.y0/canvas.height,right:l.bbox.x1/canvas.width,bottom:l.bbox.y1/canvas.height}));
}
async function readCanvas(canvas){
  const lang=gameLang(),img=canvas.getContext("2d",{willReadFrequently:true}).getImageData(0,0,canvas.width,canvas.height);
  let lines;
  if(OURS.has(lang)){const copy=img.data.slice().buffer;lines=(await ask({data:copy,w:img.width,h:img.height},[copy])).lines}
  else lines=await otherReader(canvas,lang);
  await Saudi.ready();
  if(lang==="en")lines=lines.flatMap(Saudi.split);
  const blocks=Layout.group(lines,LATIN.has(lang));
  for(const b of blocks){const c=Layout.colours(img,b);b.source=b.text;b.bg=c.bg;b.fg=c.fg;b.stat=lang==="en"&&!!Saudi.stat(b.text)}
  return blocks;
}

/* ---------- الترجمة: تصحيحك، ثم كلمات الألعاب، ثم خادمنا، ثم قوقل ---------- */
const fixes=()=>store.get("fixes",{}),fixKey=s=>s.toLowerCase().replace(/\s+/g," ").trim();
const raw=new Map(Object.entries(store.get("memory",{})));
let serverDown=0;
const device=()=>{let d=store.get("device","");if(!d){d=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");store.set("device",d)}return d};
async function ourServer(texts){
  // خادمنا يقرا ٦٠٠ حرف من السطر و٤٠ سطر بالمرة، ويرد على الإنجليزي بس
  const cut=texts.map(x=>/[A-Za-z]{2}/.test(x)?Free.parts(x,600):[]),flat=cut.flat().filter(x=>x.trim()),got=[];
  for(let i=0;i<flat.length;i+=40)got.push(...await askServer(flat.slice(i,i+40).map(x=>x.trim())));
  return cut.map(ps=>{const a=ps.map(p=>p.trim()?got.shift():p);return ps.length&&a.every(x=>x!=null)?Free.join(ps,a):null});
}
async function askServer(texts){
  if(Date.now()<serverDown)return texts.map(()=>null);
  const KEY="sb_publishable_I3s1fEjnS3tq6FiY9cooRg__CiHXYZ7",stop=new AbortController(),t=setTimeout(()=>stop.abort(),7000);
  try{
    const r=await fetch("https://ewpsvmajjezdomszoivt.supabase.co/functions/v1/translate",{method:"POST",signal:stop.signal,headers:{"Content-Type":"application/json",apikey:KEY,Authorization:"Bearer "+KEY,"x-rhs-device":device()},body:JSON.stringify({texts,game:""})});
    if(!r.ok){serverDown=Date.now()+(r.status===429?120000:25000);return texts.map(()=>null)}
    const out=(await r.json()).translations;
    return Array.isArray(out)&&out.length===texts.length?out.map(x=>typeof x==="string"&&/[\u0621-\u064a]/.test(x)?x.trim():null):texts.map(()=>null);
  }catch{serverDown=Date.now()+25000;return texts.map(()=>null)}
  finally{clearTimeout(t)}
}
async function google(texts,lang){
  const flat=texts.map(x=>x.replace(/\s+/g," "));
  try{const all=(await onlineTranslate(flat.join("\n"),lang,"ar",true)).split("\n");if(all.length===flat.length)return all.map(x=>x.trim())}catch(e){if(flat.length===1)return [null]}
  return Promise.all(flat.map(x=>onlineTranslate(x,lang,"ar",true).catch(()=>null)));
}
const known=(s,lang)=>fixes()[fixKey(s)]||(lang==="en"&&(Saudi.menu(s)||(isSaudi()&&Saudi.saying(s))))||null;
function finish(b,lang){const k=known(b.source,lang);if(k){b.text=k;return true}const r=raw.get(lang+":"+b.source);if(!r)return false;b.text=saudize(r,b.source);return true}
/* draw() ينادى كل ما وصل شي جديد */
async function translateBlocks(blocks,draw){
  const lang=gameLang();for(const b of blocks)b.done=finish(b,lang);
  if(blocks.some(b=>b.done))draw?.();
  const todo=[...new Set(blocks.filter(b=>!b.done).map(b=>b.source))];
  if(todo.length){
    const keep=(s,ar)=>{if(ar){if(raw.size>600)raw.delete(raw.keys().next().value);raw.set(lang+":"+s,ar)}};
    const best=lang==="en"?ourServer(todo):Promise.resolve(todo.map(()=>null));
    // قوقل أسرع: يطلع أول، وإذا وصلت الترجمة الأقوى تاخذ مكانه
    const quick=google(todo,lang).then(a=>{a.forEach((x,i)=>{if(!raw.has(lang+":"+todo[i]))keep(todo[i],x)});for(const b of blocks)b.done=finish(b,lang);draw?.()});
    const good=await best;await quick;good.forEach((x,i)=>{const was=raw.get(lang+":"+todo[i]);if(x&&!(was&&Free.flaws(todo[i],was)<Free.flaws(todo[i],x)))keep(todo[i],x)});
    for(const b of blocks)b.done=finish(b,lang);
    store.set("memory",Object.fromEntries([...raw].slice(-400)));
    draw?.();
  }
  if(blocks.length&&!blocks.some(b=>b.done))throw Error("offline");
  const got=blocks.filter(b=>b.done);if(lang==="en")Story.add(got);return got;
}
const problem=e=>e.message==="offline"||/fetch|network|load failed/i.test(e.message)?"نحتاج نت عشان نترجم.":"ما قدرنا نقرأ الصورة. جرّب لقطة أوضح.";
const loadNote=set=>p=>set("ننزّل قارئ الكلام، أول مرة بس… "+Math.round(p*100)+"%");
const fontReady=document.fonts?.load("500 20px RYLTOKufi","العربي").catch(()=>{});

/* ---------- لقطة ---------- */
const shotNote=s=>{$("photoNote").textContent=s;$("photoNote").hidden=!s};
let photo=null,photoTurn=0;
function toCanvas(src,w,h,max){const k=Math.min(1,max/Math.max(w,h)),c=document.createElement("canvas");c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext("2d",{willReadFrequently:true}).drawImage(src,0,0,c.width,c.height);return c}
function drawPhoto(){
  if(!photo)return;const c=$("photoCanvas"),g=c.getContext("2d");
  c.width=photo.pic.width;c.height=photo.pic.height;g.drawImage(photo.pic,0,0);
  if(photo.arabic)photo.places=Layout.paint(g,photo.blocks.filter(b=>b.done),c.width,c.height,Math.max(1,Math.min(c.width,c.height)/420));
  $("photoSwap").textContent=photo.arabic?"شوف الأصل":"شوف العربي";
}
async function openPhoto(pic){
  const turn=++photoTurn,mine=()=>turn===photoTurn&&photo;
  photo={pic,blocks:[],arabic:true};zoom={k:1,x:0,y:0};applyZoom();
  for(const id of ["photoSwap","photoCopy","photoRead","photoShare"])$(id).disabled=true;
  $("photo").hidden=false;document.body.classList.add("over");drawPhoto();shotNote("نقرأ الصورة…");onLoad=loadNote(shotNote);
  try{
    const blocks=await readCanvas(pic);if(!mine())return;
    if(!blocks.length){shotNote("ما لقينا كلام بالصورة. تأكد من لغة اللعبة أو جرّب لقطة أوضح.");return}
    photo.blocks=blocks;shotNote("نترجم…");await fontReady;
    let open=false;
    const ready=()=>{
      if(!mine())return;drawPhoto();
      if(open||!blocks.every(b=>b.done))return;open=true;
      shotNote("اضغط على أي كلام: تعرف كلماته أو تصحّحه");setTimeout(()=>{if(mine())shotNote("")},3500);
      for(const id of ["photoSwap","photoCopy","photoRead","photoShare"])$(id).disabled=false;
    };
    const got=await translateBlocks(blocks,ready);if(!mine())return;
    if(!open){blocks.forEach(b=>{if(!b.done){b.done=true;b.text=b.source}});ready()}
    if($("dub").checked)dubBlocks(Voice.lines(got,true));
  }catch(e){if(mine())shotNote(problem(e))}
}
function closePhoto(){photoTurn++;photo=null;stopVoice();$("photo").hidden=true;if($("camBox").hidden)document.body.classList.remove("over")}
$("photoOff").onclick=closePhoto;
$("photoSwap").onclick=()=>{photo.arabic=!photo.arabic;drawPhoto()};
const photoText=()=>photo.blocks.filter(b=>b.done).map(b=>b.text).join("\n");
$("photoCopy").onclick=async()=>{try{await navigator.clipboard.writeText(photoText());shotNote("نسخناها")}catch{shotNote("ما ضبط النسخ")}setTimeout(()=>shotNote(""),1600)};
$("photoRead").onclick=()=>speak(photoText().replace(/\n/g,"، "),"ar",shotNote);
$("photoShare").onclick=()=>{
  if(!photo.arabic){photo.arabic=true;drawPhoto()}
  $("photoCanvas").toBlob(async blob=>{
    const f=new File([blob],"RYLTO.jpg",{type:"image/jpeg"});
    try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name==="AbortError")return}
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="RYLTO.jpg";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  },"image/jpeg",.93);
};
async function openFile(f){
  if(!f)return;
  try{
    let pic;
    try{const b=await createImageBitmap(f);pic=toCanvas(b,b.width,b.height,2000);b.close?.()}
    catch{const u=URL.createObjectURL(f),im=new Image();im.src=u;await im.decode();pic=toCanvas(im,im.naturalWidth,im.naturalHeight,2000);URL.revokeObjectURL(u)}
    playNote("");openPhoto(pic);
  }catch{playNote("ما قدرنا نفتح الصورة. جرّب صورة ثانية.")}
}
$("pick").onclick=()=>$("shot").click();
$("shot").onchange=()=>{const f=$("shot").files[0];$("shot").value="";openFile(f)};
$("paste").onclick=async()=>{
  try{
    for(const item of await navigator.clipboard.read()){const t=item.types.find(x=>x.startsWith("image/"));if(t){openFile(await item.getType(t));return}}
    playNote("ما فيه صورة منسوخة. صوّر الشاشة، اضغط على اللقطة ← نسخ وحذف، وارجع هنا.");
  }catch{playNote("اسمح باللصق، أو استخدم «ترجم لقطة».")}
};
addEventListener("paste",e=>{const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith("image/"));if(f){e.preventDefault();openFile(f)}});

/* تكبير بإصبعين، تحريك، وضغطة تصحّح */
let zoom={k:1,x:0,y:0};const fingers=new Map();let pinch=null,moved=false;
function applyZoom(){const s=$("photoStage"),mx=s.clientWidth*(zoom.k-1)/2,my=s.clientHeight*(zoom.k-1)/2;zoom.x=Math.max(-mx,Math.min(mx,zoom.x));zoom.y=Math.max(-my,Math.min(my,zoom.y));$("photoCanvas").style.transform="translate("+zoom.x+"px,"+zoom.y+"px) scale("+zoom.k+")"}
const stageP=$("photoStage");
stageP.onpointerdown=e=>{try{stageP.setPointerCapture(e.pointerId)}catch{}fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===1)moved=false;if(fingers.size===2){const [a,b]=[...fingers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),k:zoom.k};moved=true}};
stageP.onpointermove=e=>{
  const p=fingers.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(fingers.size===1){if(!moved&&Math.hypot(dx,dy)<8)return;moved=true;zoom.x+=dx;zoom.y+=dy}
  p.x=e.clientX;p.y=e.clientY;
  if(fingers.size===2&&pinch){const [a,b]=[...fingers.values()];zoom.k=Math.max(1,Math.min(6,pinch.k*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d))}
  applyZoom();
};
stageP.onpointercancel=e=>{fingers.delete(e.pointerId);pinch=null};
stageP.onpointerup=e=>{fingers.delete(e.pointerId);pinch=null;if(!moved&&photo&&photo.arabic&&photo.places)tapPhoto(e.clientX,e.clientY)};
stageP.onwheel=e=>{e.preventDefault();zoom.k=Math.max(1,Math.min(6,zoom.k*(e.deltaY<0?1.15:.87)));applyZoom()};
function tapPhoto(x,y){
  const c=$("photoCanvas"),r=c.getBoundingClientRect(),px=(x-r.left)/r.width*c.width,py=(y-r.top)/r.height*c.height;
  const i=photo.places.findIndex(q=>px>=q.l&&px<=q.r&&py>=q.t&&py<=q.b);if(i<0)return;
  const b=photo.blocks.filter(b=>b.done)[i];
  Story.card(b.source,b.text,t=>{b.text=t;drawPhoto()});
}
$("fixCancel").onclick=()=>$("fix").close();
function paintFixes(){const n=Object.keys(fixes()).length;$("fixInfo").textContent=n?"عندك "+n+" تصحيح محفوظ بجوالك.":"ما صحّحت شي للحين. اضغط على أي كلام فوق اللقطة وعدّله.";$("fixClear").hidden=!n}
$("fixClear").onclick=()=>{if(confirm("تمسح كل تصحيحاتك؟")){store.set("fixes",{});paintFixes()}};
paintFixes();

/* ---------- الكاميرا ---------- */
const cam=$("cam"),over=$("camArabic"),camNote=s=>{$("camNote").textContent=s;$("camNote").hidden=!s};
let stream=null,camTurn=0,still=null,camBlocks=[],reading=false;
const SW=96,SH=54,tiny=document.createElement("canvas");tiny.width=SW;tiny.height=SH;const tg=tiny.getContext("2d",{willReadFrequently:true});
function tinyLook(){tg.drawImage(cam,0,0,SW,SH);const d=tg.getImageData(0,0,SW,SH).data,o=new Uint8Array(SW*SH);for(let i=0;i<o.length;i++)o[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;return o}
/* كم تحركت اليد من a إلى b؟ */
function drift(a,b,max=9){
  let best={x:0,y:0,d:1e9};
  const at=(dx,dy)=>{let s=0,n=0;for(let y=max;y<SH-max;y+=2)for(let x=max;x<SW-max;x+=2){s+=Math.abs(b[(y+dy)*SW+x+dx]-a[y*SW+x]);n++}return s/n};
  for(let r=max,step=3,cx=0,cy=0;step>=1;step-=2,r=2){const ox=cx,oy=cy;for(let y=-r;y<=r;y+=step)for(let x=-r;x<=r;x+=step){const X=ox+x,Y=oy+y;if(Math.abs(X)>max||Math.abs(Y)>max)continue;const d=at(X,Y);if(d<best.d){best={x:X,y:Y,d};cx=X;cy=Y}}}
  best.zero=at(0,0);return best;
}
function drawCam(){
  const s=$("camStage"),k=Math.min(3,devicePixelRatio||1);over.width=s.clientWidth*k;over.height=s.clientHeight*k;
  const g=over.getContext("2d");g.clearRect(0,0,over.width,over.height);
  Layout.paint(g,camBlocks.filter(b=>b.done),over.width,over.height,k*.8);
}
function clearCam(){camBlocks=[];still=null;over.style.opacity=0}
function fitCam(){
  const v=cam.videoWidth/cam.videoHeight||16/9,b=$("camBox"),w=b.clientWidth,h=b.clientHeight,s=$("camStage");
  s.style.width=Math.min(w,h*v)+"px";s.style.height=Math.min(h,w/v)+"px";if(camBlocks.length)drawCam();
}
addEventListener("resize",()=>{if(stream)fitCam()});cam.onresize=cam.onloadedmetadata=fitCam;
async function startCam(){
  if(!navigator.mediaDevices?.getUserMedia){$("shot").click();return}
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},audio:false})}
  catch(e){playNote(e.name==="NotAllowedError"?"اسمح للكاميرا من إعدادات المتصفح، أو استخدم «ترجم لقطة».":"ما لقينا كاميرا. استخدم «ترجم لقطة».");return}
  playNote("");$("camBox").hidden=false;document.body.classList.add("over");stayAwake(true);clearCam();
  cam.srcObject=stream;await cam.play().catch(()=>{});fitCam();
  const light=stream.getVideoTracks()[0].getCapabilities?.().torch;$("camLight").hidden=!light;$("camLight").setAttribute("aria-pressed","false");
  camNote("خل كلام اللعبة داخل الصورة، ولف جوالك بالعرض يطلع أوضح");onLoad=loadNote(camNote);
  loop(++camTurn);
}
function stopCam(){if(!stream)return;camTurn++;stream.getTracks().forEach(t=>t.stop());stream=null;cam.srcObject=null;stayAwake(false);stopVoice();$("camBox").hidden=true;if($("photo").hidden)document.body.classList.remove("over");clearCam()}
const live=()=>$("autoGrab").getAttribute("aria-pressed")==="true";
let saidKey="";
async function lookAt(turn){
  reading=true;const from=tinyLook(),pic=toCanvas(cam,cam.videoWidth,cam.videoHeight,1280);
  try{
    const blocks=await readCanvas(pic);if(turn!==camTurn)return;
    if(!blocks.length){clearCam();camNote("ما نشوف كلام. قرّب الجوال شوي.");return}
    await fontReady;let shown=false,far=false;
    const put=()=>{
      if(turn!==camTurn||far||(shown&&camBlocks!==blocks))return;
      if(!shown){const m=drift(from,tinyLook());if(m.d>22){far=true;clearCam();return}shown=true;camBlocks=blocks;still=from;place(m);camNote("")}
      drawCam();over.style.opacity=1;reading=false;                       // القراءة الجاية ما تنتظر الترجمة الأقوى
    };
    await translateBlocks(blocks,put);if(!shown||turn!==camTurn)return;
    const key=blocks.map(b=>b.source).join("|");
    if($("dub").checked&&key!==saidKey){saidKey=key;dubBlocks(Voice.lines(blocks.filter(b=>b.done)))}
  }catch(e){if(turn===camTurn){clearCam();camNote(problem(e));await new Promise(r=>setTimeout(r,2500))}}
  finally{reading=false}
}
function place(m){over.style.transform="translate("+m.x*over.clientWidth/SW+"px,"+m.y*over.clientHeight/SH+"px)"}
async function loop(turn){
  let prev=null,calm=0,last=0;
  while(turn===camTurn){
    await new Promise(r=>setTimeout(r,110));
    if(turn!==camTurn)return;
    if(document.hidden||!cam.videoWidth||!$("photo").hidden)continue;
    const now=tinyLook(),hand=prev?drift(prev,now,4):null;prev=now;
    calm=hand&&Math.abs(hand.x)+Math.abs(hand.y)<=1?calm+1:0;
    if(still){const m=drift(still,now);if(m.d>24){clearCam()}else place(m)}
    // نقرأ لما تثبت اليد: على طول لو ما فيه شي مكتوب، ومرة كل ثانية وشوي عشان الكلام الجديد
    if(live()&&!reading&&calm>=2&&(!still||Date.now()-last>1100)){lookAt(turn).then(()=>{last=Date.now()})}
  }
}
$("shoot").onclick=startCam;$("camOff").onclick=stopCam;
$("autoGrab").onclick=()=>{const on=!live();$("autoGrab").setAttribute("aria-pressed",String(on));if(!on)clearCam();camNote(on?"":"اضغط «ثبّت الصورة» لما تبي تترجم")};
$("grab").onclick=()=>{if(cam.videoWidth)openPhoto(toCanvas(cam,cam.videoWidth,cam.videoHeight,1920))};
$("camLight").onclick=async()=>{const on=$("camLight").getAttribute("aria-pressed")!=="true";try{await stream.getVideoTracks()[0].applyConstraints({advanced:[{torch:on}]});$("camLight").setAttribute("aria-pressed",String(on))}catch{}};
addEventListener("pagehide",stopCam);

/* ---------- القارئ بدون نت ---------- */
async function readerState(){try{const c=await caches.open("rylto-reader-1"),n=(await c.keys()).length;$("readerInfo").textContent=n>=5?"القارئ محفوظ بجوالك.":"";$("getReader").hidden=n>=5}catch{}}
$("getReader").onclick=async()=>{const say=s=>$("readerInfo").textContent=s;$("getReader").disabled=true;onLoad=loadNote(say);say("ننزّل القارئ…");try{await ask({});await readerState()}catch{say("ما نزل. تأكد من النت وجرّب مرة ثانية.")}$("getReader").disabled=false};
readerState();
