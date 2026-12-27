// النطق السعودي: من النص إلى أصوات. القاموس (say.json) أول، بعده التشكيل بقواعد بدون إعراب.
// نفس saudi_say.py وSaudiSay.kt بالضبط، والاختبار يقارن النتيجة. القواعد مبنية على tiny-voca (Apache-2.0).
export function makeSay(data){
  const V=new Set("a i u aː iː uː eː oː ɑ ɑː".split(" ")),SHORT=new Set(["a","i","u"]),LONG={a:"aː",i:"iː",u:"uː","ɑ":"ɑː"},LONGS=new Set("aː iː uː eː oː ɑː".split(" ")),SUN="تثدذرزسشصضطظلن",EMPH=new Set("sˤ dˤ tˤ ðˤ lˤ q".split(" ")),BACK=new Set("r x ɣ".split(" "));
  const CONS={"ء":"ʔ","أ":"ʔ","إ":"ʔ","ؤ":"ʔ","ئ":"ʔ","ب":"b","ت":"t","ث":"θ","ج":"dʒ","ح":"ħ","خ":"x","د":"d","ذ":"ð","ر":"r","ز":"z","س":"s","ش":"ʃ","ص":"sˤ","ض":"dˤ","ط":"tˤ","ظ":"ðˤ","ع":"ʕ","غ":"ɣ","ف":"f","ق":"q","ك":"k","ل":"l","م":"m","ن":"n","ه":"h","و":"w","ي":"j"};
  const TAGS={"<SD>":[1,"u",""],"<SDD>":[1,"","u"],"<SF>":[1,"a",""],"<SFF>":[1,"","a"],"<SK>":[1,"i",""],"<SKK>":[1,"","i"],F:[0,"","a"],K:[0,"","i"],N:[0,"","u"],a:[0,"a",""],i:[0,"i",""],o:[0,"o",""],u:[0,"u",""],"~":[1,"",""]};
  const SUF=[["ني","n i"],["كم","k u m"],["هم","h u m"],["ها","h a"],["نا","n a"],["ك","k"],["ه","h"],["ي","i"]],DAT=[["لكم","l a k u m"],["لهم","l a h u m"],["لها","l a h a"],["لنا","l a n a"],["لك","l a k"],["له","l a h"],["لي","l i"]];
  const LATIN=[["sh","ʃ"],["ch","t ʃ"],["th","θ"],["ph","f"],["kh","x"],["gh","ɡ"],["ck","k"],["qu","k w"],["oo","uː"],["ee","iː"],["ea","iː"],["ou","uː"],["ow","oː"],["oa","oː"],["ai","eː"],["ay","eː"],["ei","eː"],["ey","i"],["ie","iː"],["a","a"],["b","b"],["c","k"],["d","d"],["e","i"],["f","f"],["g","ɡ"],["h","h"],["i","i"],["j","dʒ"],["k","k"],["l","l"],["m","m"],["n","n"],["o","oː"],["p","p"],["q","k"],["r","r"],["s","s"],["t","t"],["u","u"],["v","v"],["w","w"],["x","k s"],["y","i"],["z","z"]];
  const SPELLED="ʔ eː|b iː|s iː|d iː|ʔ iː|ʔ i f|dʒ iː|ʔ eː t ʃ|ʔ aː j|dʒ eː|k eː|ʔ i l|ʔ i m|ʔ i n|ʔ oː|b iː|k j uː|ʔ aː r|ʔ i s|t iː|j uː|v iː|d a b i l j uː|ʔ i k s|w aː j|z iː".split("|");
  const MARK={"،":",","؟":"?","؛":";","\n":".",",":",",".":".","?":"?","!":"!",":":":",";":";","…":"…"},ART=new Set(["اللي","الي","الحين","اليوم"]);
  const soft=w=>w.replace(/[أإآ]/g,"ا"),lex=new Map(Object.entries(data.lex).map(([k,v])=>[k,v.split(" ")])),Q=new Set(data.q),easy=new Map();
  for(const[k,v]of lex){const s=soft(k);if(!easy.has(s))easy.set(s,v)}
  const get=w=>{const r=lex.get(w)||easy.get(soft(w));return r?[...r]:null};
  const heavy=p=>p.length>1&&!V.has(p.at(-1))&&!V.has(p.at(-2));
  function join(b,s,name){
    const e=b.at(-1);if(V.has(e)){b[b.length-1]=LONG[e]||e;return b.concat(name==="ي"?["j"]:s)}
    if(name==="ك"||name==="ه")s=["a",...s];
    if(V.has(s[0])){if(b.length>3&&b.at(-2)==="i"&&!V.has(b.at(-3))&&LONGS.has(b.at(-4)))b=[...b.slice(0,-2),e];return b.concat(s)}
    return b.concat(heavy(b)?["a"]:[],s);
  }
  function suffixed(w){
    for(const[s,p]of SUF){
      if(!w.endsWith(s)||w.length-s.length<2)continue;
      const st=w.slice(0,-s.length),z=st.at(-1),c=st.slice(0,-1);let b=get(st);
      if(!b&&z==="ا")b=get(c+"ى");if(!b&&z==="و")b=get(st+"ا");
      if(!b&&z==="ت"){const t=get(c+"ة");if(t&&t.at(-1)==="a"){const r=t.slice(0,-1);b=r.concat((s==="ك"||s==="ه"||s==="ي")&&!heavy(r)?["t"]:["a","t"])}}
      if(b)return join(b,p.split(" "),s);
    }
    for(const[s,p]of DAT)if(w.endsWith(s)&&w.length-s.length>2){const b=get(w.slice(0,-s.length));if(b)return b.concat(heavy(b)?["a"]:[],p.split(" "))}
    return null;
  }
  function known(w){
    let r=get(w)||suffixed(w);if(r)return r;
    if(w.startsWith("ال")&&w.length>3){const b=get(w.slice(2))||suffixed(w.slice(2));if(b)return SUN.includes(w[2])&&!V.has(b[0])?["a",b[0],...b]:["a","l",...(V.has(b[0])?["ʔ"]:[]),...b]}
    if(w.startsWith("لل")&&w.length>3){const b=known("ال"+w.slice(2));if(b&&b[0]==="a")return["l","i",...b.slice(1)]}
    if(w.length>2&&"وف".includes(w[0])){
      let b=known(w.slice(1));
      if(b){const c=w[0]==="و"?"w":"f";if(b[0]==="ʔ"&&b.length>1&&V.has(b[1]))b=b.slice(1);
        if(!V.has(b[0]))return[c,"a",...b];
        if(b[0]==="i")return b.length>2&&!V.has(b[1])&&!V.has(b[2])?[c,"a",...b.slice(1)]:[c,"a","ʔ",...b];
        return[c,...b]}
    }
    if(w.length>3&&"بلكه".includes(w[0])){
      const c={"ب":"b","ل":"l","ك":"k","ه":"h"}[w[0]],v="بل".includes(w[0])?"i":"a",b=w.slice(1,3)==="ال"||w[0]!=="ه"?known(w.slice(1)):null;
      if(w.slice(1,3)==="ال"){if(b&&b[0]==="a")return[c,v,...b.slice(1)]}
      else if(b)return[c,...(V.has(b[0])?b:[v,...b])];
    }
    return null;
  }
  function rules(w,tags){
    const L=[...w].map((c,i)=>[c,...(TAGS[tags[i]]||[0,"",""])]);let n=L.length;const at=k=>L[n+k];
    if(n>2&&at(-1)[0]==="ك"&&(at(-1)[2]==="a"||at(-1)[2]==="i")&&!"اويى".includes(at(-2)[0])){at(-2)[2]=at(-1)[2];at(-2)[3]="";at(-1)[2]="o"}
    if(n>4&&["ها","هم","كم","نا","هن"].includes(at(-2)[0]+at(-1)[0])&&!"اويى".includes(at(-3)[0])&&SHORT.has(at(-3)[2]))at(-3)[2]="o";
    let an=false;const k=n>1&&"اى".includes(at(-1)[0])?n-2:n-1;
    if(L[k][3]==="a"&&L[k][0]!=="ة"){L[k][3]="";L[k][2]="o";an=true;if(k===n-2){L.pop();n--}}
    L[0][1]=0;
    if(n>4&&"وف".includes(L[0][0])&&L[1][0]==="ا"&&L[2][2]==="o"){L.splice(1,1);L[0][2]="a";n--}
    const hard=Q.has(w)||("وفبل".includes(w[0])&&Q.has(w.slice(1))),out=[];let i=0,art=0;
    if(n>2&&"وفبك".includes(L[0][0])&&L[1][0]==="ا"&&L[2][0]==="ل"){const c=L[0][0];out.push(CONS[c],SHORT.has(L[0][2])?L[0][2]:c==="ب"?"i":"a");i=1;art=1}
    else if(n>2&&L[0][0]==="ل"&&L[1][0]==="ل"&&L[0][2]!=="o"){out.push("l","i");i=1;art=2}
    else if(n>1&&L[0][0]==="ا"&&L[1][0]==="ل"){out.push("a");art=1}
    if(art){
      if(art===1)i++;const nxt=i+1<n?L[i+1][0]:"";i++;
      if(nxt&&SUN.includes(nxt)){if(art===1&&nxt==="ل");else if(!(art===2&&nxt==="ل"))L[i][1]=1;else out.push("l")}else out.push("l");
    }else if(L[0][0]==="ا"){out.push("ʔ",SHORT.has(L[0][2])?L[0][2]:"i");i=1}
    const at0=i;
    while(i<n){
      const c=L[i][0],sh=L[i][1],tan=L[i][3],last=i===n-1,prev=out.length?out[out.length-1]:"";let v=L[i][2];
      if(i===0&&c==="ي"&&v==="u"&&n>3)v=SHORT.has(L[1][2])||"اوي".includes(L[1][0])?"":"i";
      else if(i===0&&!last&&!SHORT.has(v)&&!"اوىي".includes(L[1][0]))v="ويأ".includes(c)?"a":"i";
      if(c==="ا"){
        if(art&&i===at0&&i+1<n)out.push(SHORT.has(v)?v:"i");
        else if(prev==="a"||prev==="ɑ")out[out.length-1]="aː";
        else if(last&&n>1&&L[i-1][0]==="و");
        else if(i&&L[i-1][3]==="a");
        else out.push("aː");
        i++;continue}
      if(c==="آ"){out.push("ʔ","aː");i++;continue}
      if(c==="ى"){if(prev==="a"||prev==="i")out[out.length-1]=LONG[prev];else out.push("aː");i++;continue}
      if(i&&(c==="و"||c==="ي")&&!sh&&!tan&&!SHORT.has(v)){
        const s=c==="و"?"u":"i";
        if(prev===s){out[out.length-1]=LONG[s];i++;continue}
        if(prev==="a"&&v==="o"){out[out.length-1]=c==="ي"?"eː":"oː";i++;continue}
        if(v!=="o"&&!V.has(prev)){out.push(LONG[s]);i++;continue}
      }
      if(c==="ة"){if(!V.has(prev))out.push("a");i++;continue}
      if(c==="ي"&&sh&&last&&prev==="i"){i++;continue}
      const p=c==="ق"&&!hard?"ɡ":CONS[c];if(!p){i++;continue}
      out.push(p);
      if((c==="أ"||c==="إ")&&!["a","i","u","o"].includes(v)&&!tan&&i+1<n&&!"اوي".includes(L[i+1][0]))v=c==="إ"?"i":"a";
      if(sh)out.push(p);
      if(tan){if(tan==="a")out.push("aː")}else if(SHORT.has(v)&&!last)out.push(v);
      i++;
    }
    if(an)out.push("a","n");return out;
  }
  function latin(w){
    let s=w.toLowerCase().replace(/'/g,"");if(s.length<=3&&/[A-Z]/.test(w)&&w===w.toUpperCase())return[...s].flatMap(c=>SPELLED[c.charCodeAt(0)-97].split(" "));
    if(s.length>3&&s.endsWith("e")&&!"aeiou".includes(s.at(-2)))s=s.slice(0,-1);
    const out=[];let i=0;
    while(i<s.length){const[k,q]=LATIN.find(x=>s.startsWith(x[0],i));let p=q;if(k==="c"&&s[i+1]&&"eiy".includes(s[i+1]))p="s";if(k==="y"&&i===0)p="j";
      const prev=out.at(-1);out.push(...p.split(" ").filter(x=>x!==prev));i+=k.length}
    return out;
  }
  function emphasis(p){const o=[...p];p.forEach((x,k)=>{if((x==="a"||x==="aː")&&((k&&(EMPH.has(o[k-1])||BACK.has(o[k-1])))||(k+1<p.length&&EMPH.has(p[k+1]))))o[k]=x==="a"?"ɑ":"ɑː"});return o}
  function stress(p){
    const v=[];p.forEach((x,k)=>{if(V.has(x))v.push(k)});if(!v.length)return-1;if(v.length===1)return v[0];
    const w=v.map((k,j)=>{const n=(LONGS.has(p[k])?1:0)+Math.max(0,j+1<v.length?v[j+1]-k-2:p.length-k-1);return n===0?1:n===1?2:3});
    return w.at(-1)===3?v.at(-1):w.at(-2)>=2||v.length===2?v.at(-2):v.at(-3);
  }
  /* [صوت، نبرة]؛ tagger(حروف الجملة) يرجّع وسم لكل حرف */
  async function phones(text,tagger){
    const out=[];
    for(const m of text.matchAll(/([^،,.؟?!:;؛…\n]+)([،,.؟?!:;؛…\n]*)/g)){
      const ws=m[1].match(/[ء-غف-ي]+|[A-Za-z']+/g);if(!ws)continue;
      const ar=ws.filter(w=>w[0]>"z").join(" "),tags=ar?await tagger(ar):[];let at=0,prev="";
      for(const[j,w]of ws.entries()){
        let p;
        if(w[0]>"z"){
          const t=tags.slice(at,at+w.length),nx=(ws[j+1]||"").slice(0,2);at+=w.length+1;p=known(w)||rules(w,t);
          if(lex.has(w+"#")&&t.at(-2)==="a")p=[...lex.get(w+"#")];
          if(w==="تكلم"&&(nx==="ال"||nx==="لل"))p="t k a l l i m".split(" ");
          if(w==="رجال"&&nx==="ال")p="r i dʒ aː l".split(" ");
        }else p=latin(w);
        if(!p.length)continue;
        const art=ART.has(w)||w.startsWith("ال");
        if(V.has(p[0])){if(art&&prev&&V.has(prev))p=p.slice(1);else if(!art||!prev)p=["ʔ",...p]}
        p=emphasis(p);let k0=0;
        if(art&&p.filter(x=>V.has(x)).length>1)k0=p[0]==="ʔ"&&(p[1]==="a"||p[1]==="ɑ")?2:p[0]==="a"||p[0]==="ɑ"?1:0;
        const st=stress(p.slice(k0));if(prev)out.push([" ",0]);
        p.forEach((x,k)=>out.push([x,st>=0&&k===st+k0?1:0]));prev=p.at(-1);
      }
      const e=MARK[m[2][0]]||"";if(e&&out.length)out.push([e,0]);
    }
    return out;
  }
  return{phones,known,rules,latin};
}
