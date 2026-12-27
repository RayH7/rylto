// قارئ النص PP-OCRv6 (رخصة Apache-2.0)، نفس حق تطبيق الأندرويد: كله على الجهاز، والصورة ما تطلع منه.
const CDN="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const CACHE="rylto-reader-1";
let ort,det,rec,dict;
async function part(url,integrity,tell){
  const box=await caches.open(CACHE).catch(()=>null),hit=box&&await box.match(url).catch(()=>null);
  if(hit){const b=await hit.arrayBuffer();tell(b.byteLength);return b}
  const r=await fetch(url,integrity?{integrity,mode:"cors",credentials:"omit"}:{});
  if(!r.ok)throw Error("offline");
  const chunks=[];let n=0;
  if(r.body){const s=r.body.getReader();for(;;){const {done,value}=await s.read();if(done)break;chunks.push(value);n+=value.length;tell(value.length)}}
  else{const b=new Uint8Array(await r.arrayBuffer());chunks.push(b);n=b.length;tell(n)}
  const out=new Uint8Array(n);let at=0;for(const c of chunks){out.set(c,at);at+=c.length}
  if(box)await box.put(url,new Response(out,{headers:{"content-type":"application/octet-stream"}})).catch(()=>{});
  return out.buffer;
}
// النموذج مقسوم 3 ملفات: رفع الموقع من المتصفح حده 10 ميقا للملف
const joined=async parts=>new Blob(await Promise.all(parts)).arrayBuffer();
async function open(){
  let got=0;const total=46.2e6,tell=n=>{got+=n;postMessage({progress:Math.min(.99,got/total)})};
  const at=f=>new URL("models/"+f,self.location.href).href;
  const [js,wasm,d,r,words]=await Promise.all([
    part(CDN+"ort.wasm.bundle.min.mjs","sha256-Ub1xaBdXZzJKsKz8/EypSglqOCbj66yczE8ZXrhl+N0=",tell),
    part(CDN+"ort-wasm-simd-threaded.wasm","sha256-S4hMIDsPpI0Fe+MzLGVRP/hao8W93WlGrMD6t+zaAB0=",tell),
    part(at("det.onnx"),"",tell),joined(["rec0.bin","rec1.bin","rec2.bin"].map(f=>part(at(f),"",tell))),part(at("rec_dict.txt"),"",tell)]);
  const url=URL.createObjectURL(new Blob([js],{type:"text/javascript"}));
  ort=await import(url);if(!self.crossOriginIsolated)URL.revokeObjectURL(url);ort=ort.env?ort:ort.default;
  ort.env.wasm.wasmBinary=wasm;ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  const o={executionProviders:["wasm"],graphOptimizationLevel:"all"};
  det=await ort.InferenceSession.create(new Uint8Array(d),o);rec=await ort.InferenceSession.create(new Uint8Array(r),o);
  dict=new TextDecoder().decode(words).split("\n");
}
function weights(a,b){
  const scale=a/b,fs=Math.max(scale,1),from=new Int32Array(b),ws=[];
  for(let i=0;i<b;i++){
    const c=(i+.5)*scale,lo=Math.max(0,Math.trunc(c-fs+.5)),hi=Math.min(a,Math.trunc(c+fs+.5)),w=new Float32Array(Math.max(0,hi-lo));let sum=0;
    for(let x=lo;x<hi;x++){const t=Math.abs((x-c+.5)/fs),v=t<1?1-t:0;w[x-lo]=v;sum+=v}
    if(sum>0)for(let k=0;k<w.length;k++)w[k]/=sum;
    from[i]=lo;ws.push(w);
  }
  return [from,ws];
}
/* تصغير ناعم مثل مكتبة PIL، والناتج جاهز للنموذج (ثلاث طبقات من -1 إلى 1) */
function tensor(px,stride,x0,y0,w,h,nw,nh){
  const [xs,xw]=weights(w,nw),[ys,yw]=weights(h,nh),tmp=new Float32Array(h*nw*3),n=nw*nh,out=new Float32Array(3*n);
  for(let y=0;y<h;y++)for(let x=0;x<nw;x++){
    let r=0,g=0,b=0;const ws=xw[x];let p=((y0+y)*stride+x0+xs[x])*4;
    for(let k=0;k<ws.length;k++,p+=4){const v=ws[k];r+=v*px[p];g+=v*px[p+1];b+=v*px[p+2]}
    const o=(y*nw+x)*3;tmp[o]=r;tmp[o+1]=g;tmp[o+2]=b;
  }
  for(let y=0;y<nh;y++){const ws=yw[y];for(let x=0;x<nw;x++){
    let r=0,g=0,b=0;
    for(let k=0;k<ws.length;k++){const o=((ys[y]+k)*nw+x)*3,v=ws[k];r+=v*tmp[o];g+=v*tmp[o+1];b+=v*tmp[o+2]}
    const i=y*nw+x;out[i]=r/127.5-1;out[n+i]=g/127.5-1;out[2*n+i]=b/127.5-1;
  }}
  return out;
}
function boxes(prob,mh,mw,W,H){
  const N=mh*mw,d=new Uint8Array(N);
  for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){const i=y*mw+x;if(prob[i]>.3){d[i]=1;if(y>0)d[i-mw]=1;if(x>0)d[i-1]=1;if(y>0&&x>0)d[i-mw-1]=1}}
  const seen=new Uint8Array(N),q=new Int32Array(N),out=[];
  for(let s=0;s<N;s++){
    if(!d[s]||seen[s])continue;
    let head=0,tail=0,x1=s%mw,x2=x1,y1=s/mw|0,y2=y1;q[tail++]=s;seen[s]=1;
    while(head<tail){
      const p=q[head++],y=p/mw|0,x=p%mw;if(x<x1)x1=x;if(x>x2)x2=x;if(y<y1)y1=y;if(y>y2)y2=y;
      for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const ny=y+a,nx=x+b;if(ny<0||nx<0||ny>=mh||nx>=mw)continue;const j=ny*mw+nx;if(d[j]&&!seen[j]){seen[j]=1;q[tail++]=j}}
    }
    const bw=x2-x1+1,bh=y2-y1+1;if(Math.min(bw,bh)<3)continue;
    let sum=0;for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++)sum+=prob[y*mw+x];
    if(sum/(bw*bh)<.5)continue;
    const e=bw*bh*1.6/(2*(bw+bh)),sx=W/mw,sy=H/mh;
    const b={x1:Math.trunc(Math.max(0,x1-e)*sx),y1:Math.trunc(Math.max(0,y1-e)*sy),x2:Math.round(Math.min(mw,x2+1+e)*sx),y2:Math.round(Math.min(mh,y2+1+e)*sy)};
    if(b.x2>b.x1&&b.y2>b.y1)out.push(b);
  }
  return out.sort((a,b)=>(a.y1/10|0)-(b.y1/10|0)||a.x1-b.x1);
}
let known=[],size="";
function look(px,W,b){
  const bw=b.x2-b.x1,bh=b.y2-b.y1,c=Math.max(2,bh/8|0),cols=Math.ceil(bw/c),rows=Math.ceil(bh/c),out=new Float32Array(cols*rows),n=new Int32Array(cols*rows);
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const p=((b.y1+y)*W+b.x1+x)*4,i=(y/c|0)*cols+(x/c|0);out[i]+=px[p]*.3+px[p+1]*.59+px[p+2]*.11;n[i]++}
  for(let i=0;i<out.length;i++)out[i]/=n[i];
  return out;
}
const alike=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>12)return false;return true};
const near=(a,b)=>{const i=Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1))*Math.max(0,Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1)),u=(a.x2-a.x1)*(a.y2-a.y1)+(b.x2-b.x1)*(b.y2-b.y1)-i;return i*100>u*82};
async function read(px,W,H){
  let k=1;if(Math.max(W,H)>960)k=960/Math.max(W,H);else if(Math.min(W,H)<64)k=64/Math.min(W,H);
  const rh=Math.max(32,Math.round(H*k/32)*32),rw=Math.max(32,Math.round(W*k/32)*32);
  const first=Object.values(await det.run({x:new ort.Tensor("float32",tensor(px,W,0,0,W,H,rw,rh),[1,3,rh,rw])}))[0];
  const lines=[],next=[];let fresh=0;
  if(size!==W+"x"+H){size=W+"x"+H;known=[]}
  for(const f of boxes(first.data,rh,rw,W,H)){
    const old=known.find(o=>near(o.box,f)&&alike(o.look,look(px,W,o.box))),b=old?old.box:f;let text=old&&old.text;
    if(!old){
      fresh++;const bw=b.x2-b.x1,bh=b.y2-b.y1,nw=Math.min(1600,Math.max(8,Math.ceil(48*bw/bh)));
      const o=Object.values(await rec.run({x:new ort.Tensor("float32",tensor(px,W,b.x1,b.y1,bw,bh,nw,48),[1,3,48,nw])}))[0],[,T,C]=o.dims,v=o.data;
      let prev=-1;text="";
      for(let t=0;t<T;t++){let best=0,bv=v[t*C];for(let c=1,i=t*C+1;c<C;c++,i++)if(v[i]>bv){bv=v[i];best=c}if(best!==prev&&best&&best<dict.length)text+=dict[best];prev=best}
    }
    next.push(old||{box:b,look:look(px,W,b),text});
    if(text.trim())lines.push({text:text.trim(),left:b.x1/W,top:b.y1/H,right:b.x2/W,bottom:b.y2/H});
  }
  known=next;return {lines,fresh};
}
let opening=null;
self.onmessage=async e=>{
  const {id,data,w,h}=e.data;
  try{
    await (opening||(opening=open()));
    postMessage({id,ok:true,...(data?await read(new Uint8ClampedArray(data),w,h):{})});
  }catch(err){if(!det||!rec)opening=null;postMessage({id,ok:false,error:String(err&&err.message||err)})}
};
