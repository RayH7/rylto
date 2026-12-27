"use strict";
// سطور القارئ -> كتل تترجم، والعربي يترسم مكانها. نفس طريقة تطبيق الأندرويد (Blocks.kt و ArabicPainter.kt).
(function(root){
const count=t=>t.trim().split(/\s+/).length,H=l=>l.bottom-l.top,Wd=l=>l.right-l.left,sq=s=>s.replace(/\s+/g," ").trim();
const NOISE=/[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/g;
function worth(text,latin){
  const t=text.trim();if(t.length<2||/[\u0600-\u06FF]/.test(t))return false;
  const n=(t.match(latin?/[A-Za-z\u00c0-\u024f]/g:/\p{L}/gu)||[]).length;
  return n>=2&&n>=t.replace(/\s/g,"").length*.4;
}
function button(a,b){const t=b.text.trim();return !!t&&t[0]!==t[0].toLowerCase()&&count(t)<=2&&Wd(b)<Wd(a)*.5&&b.top-a.top>Math.max(H(a),H(b))*.82}
function same(a,b,latin){
  const h=Math.max(H(a),H(b));if(h<=0)return false;
  if(latin&&count(a.text)<3&&!/^\p{Ll}/u.test(b.text))return false;
  if(!latin&&Wd(a)<Wd(b)*.75)return false;                 // سطر قصير فوق سطر طويل: زر قائمة مو بداية جملة
  if(Math.abs(H(a)-H(b))>h*.35)return false;
  const gap=b.top-a.bottom;if(gap<-h*.3||gap>h*.55)return false;
  if(button(a,b))return false;
  if(Math.min(a.right,b.right)-Math.max(a.left,b.left)<Math.min(Wd(a),Wd(b))*.5)return false;
  return Math.abs(a.left-b.left)<h*.8||Math.abs(a.left+a.right-b.left-b.right)/2<h*.8;
}
function joinRows(lines){
  const rest=[...lines].sort((a,b)=>a.left-b.left),out=[];
  while(rest.length){
    let cur=rest.shift();
    for(;;){
      const i=rest.findIndex(n=>Math.min(cur.bottom,n.bottom)-Math.max(cur.top,n.top)>Math.min(H(cur),H(n))*.6&&n.left-cur.right<Math.max(H(cur),H(n))*.6&&n.left>cur.left);
      if(i<0)break;
      const n=rest.splice(i,1)[0];
      cur={text:cur.text+" "+n.text,left:cur.left,top:Math.min(cur.top,n.top),right:Math.max(cur.right,n.right),bottom:Math.max(cur.bottom,n.bottom)};
    }
    out.push(cur);
  }
  return out;
}
function merge(blocks){
  const out=[...blocks];
  again:for(;;){
    for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){
      const a=out[i],b=out[j],h=Math.min(H(a),H(b)),w=Math.min(a.right,b.right)-Math.max(a.left,b.left),v=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
      const rows=w>Math.min(Wd(a),Wd(b))*.5&&v>-h*.35&&count(a.text)>=3&&count(b.text)>=3,[f,s]=a.top<=b.top?[a,b]:[b,a];
      if(((w>0&&v>0)||rows)&&!button(f,s)){
        out[i]={text:sq(f.text+" "+s.text),left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)};
        out.splice(j,1);continue again;
      }
    }
    return out;
  }
}
function group(all,latin=true){
  const alone=all.filter(l=>l.alone);
  const kept=joinRows(all.filter(l=>!l.alone).map(l=>({...l,text:latin?l.text.replace(NOISE,"").trim():l.text.trim()})).filter(l=>l.text)).filter(l=>worth(l.text,latin)).sort((a,b)=>a.top-b.top||a.left-b.left);
  const out=[],used=[];
  for(let i=0;i<kept.length;i++){
    if(used[i])continue;
    let block=kept[i],last=block;
    for(let j=i+1;j<kept.length;j++)if(!used[j]&&same(last,kept[j],latin)){
      used[j]=true;const n=kept[j];
      block={text:block.text+(latin?" ":"")+n.text,left:Math.min(block.left,n.left),top:block.top,right:Math.max(block.right,n.right),bottom:n.bottom};last=n;
    }
    out.push({...block,text:sq(block.text)});
  }
  return [...merge(out),...alone];
}
/* لون خلفية النص مثل ما رسمته اللعبة، والكتابة بيضا أو سودا */
function colours(img,l){
  const {width:w,height:h,data:p}=img,x0=Math.max(0,Math.min(w-1,l.left*w|0)),x1=Math.max(x0+1,Math.min(w,l.right*w|0)),y0=Math.max(0,Math.min(h-1,l.top*h|0)),y1=Math.max(y0+1,Math.min(h,l.bottom*h|0));
  const sx=Math.max(1,(x1-x0)/40|0),sy=Math.max(1,(y1-y0)/12|0),bins=new Map();let best=null;
  for(let y=y0;y<y1;y+=sy)for(let x=x0;x<x1;x+=sx){
    const i=(y*w+x)*4,k=(p[i]>>4)<<8|(p[i+1]>>4)<<4|p[i+2]>>4;let b=bins.get(k);if(!b)bins.set(k,b=[0,0,0,0]);
    b[0]++;b[1]+=p[i];b[2]+=p[i+1];b[3]+=p[i+2];if(!best||b[0]>best[0])best=b;
  }
  const [n,r,g,b]=best,c=[r/n,g/n,b/n].map(Math.round);
  return {bg:"rgb("+c+")",fg:.299*c[0]+.587*c[1]+.114*c[2]>150?"#111":"#fff"};
}
/* يرسم blocks [{left,top,right,bottom,text(عربي),source,bg,fg}] ويرجّع مكان كل وحدة */
function paint(g,blocks,W,HH,unit=1,scale=1,family="RYLTOKufi"){
  const pad=4*unit,min=10*unit,LINE=1.5,LETTERS=1.48,font=s=>"500 "+s+"px "+family+",system-ui,sans-serif";
  const r=blocks.map(b=>{
    const q={l:b.left*W-pad,t:b.top*HH-pad/2,r:b.right*W+pad,b:b.bottom*HH+pad/2},box=60*unit,w=q.r-q.l;
    if(w<box&&b.stat)q.l=Math.max(0,q.l-Math.max(0,box*.8-w));
    else if(w<box){const grow=box-w,right=Math.min(grow,Math.max(0,W-q.r));q.r+=right;q.l-=grow-right}
    return q;
  });
  const wrap=(text,width,size)=>{
    g.font=font(size);const out=[];let cur="";
    for(const w of text.split(/\s+/)){const next=cur?cur+" "+w:w;if(cur&&g.measureText(next).width>width){out.push(cur);cur=w}else cur=next}
    out.push(cur);return {lines:out,size,over:out.some(x=>g.measureText(x).width>width*1.02),tall:(out.length-1)*size*LINE+LETTERS*size};
  };
  const hgt=q=>q.b-q.t,inner=q=>Math.max(10,q.r-q.l-2*pad);
  const col=blocks.map((b,i)=>blocks.some((c,j)=>j!==i&&!c.stat===!b.stat&&Math.abs(c.left-b.left)<.012&&Math.abs(hgt(r[j])-hgt(r[i]))<hgt(r[i])*.3));
  const fit=blocks.map((b,i)=>{let s=Math.max(min,Math.min(40*unit*scale,hgt(r[i])*.7*scale)),f=wrap(b.text,inner(r[i]),s);while(s>min*.8&&(f.tall>hgt(r[i])*1.05||f.over)){s-=unit;f=wrap(b.text,inner(r[i]),s)}return f});
  blocks.forEach((b,i)=>{if(!col[i])return;const s=Math.min(...blocks.map((c,j)=>col[j]&&!c.stat===!b.stat&&Math.abs(c.left-b.left)<.012?fit[j].size:1e9));if(s<fit[i].size)fit[i]=wrap(b.text,inner(r[i]),s)});
  g.save();g.direction="rtl";g.textBaseline="alphabetic";
  blocks.forEach((b,i)=>{
    const q=r[i],f=fit[i];
    if(f.tall>hgt(q))q.b=q.t+Math.min(f.tall+pad,hgt(q)*1.25);
    g.save();g.beginPath();if(g.roundRect)g.roundRect(q.l,q.t,q.r-q.l,hgt(q),6*unit);else g.rect(q.l,q.t,q.r-q.l,hgt(q));
    g.fillStyle=b.bg;g.fill();g.clip();g.fillStyle=b.fg;g.font=font(f.size);
    const start=col[i]&&!b.stat;g.textAlign=start?"left":"right";
    const x=start?q.l+pad:q.r-pad,mid=(q.t+q.b)/2,first=mid-(f.lines.length-1)*f.size*LINE/2+f.size*.3;
    f.lines.forEach((s,k)=>g.fillText(s,x,first+k*f.size*LINE));
    g.restore();
  });
  g.restore();
  return r;
}
root.Layout={group,worth,colours,paint};
})(self);
