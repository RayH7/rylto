// المايك: يحوّله لـ16 ألف عيّنة بالثانية ويرسله قطع، كل قطعة عُشر ثانية
registerProcessor("rylto-mic",class extends AudioWorkletProcessor{
  constructor(){super();this.step=sampleRate/16000;this.at=0;this.sum=0;this.n=0;this.out=new Int16Array(1600);this.k=0;this.power=0}
  process([input]){
    const a=input[0];if(!a)return true;
    for(let i=0;i<a.length;i++){
      this.sum+=a[i];this.n++;this.at++;
      if(this.at<this.step)continue;
      this.at-=this.step;const v=Math.max(-1,Math.min(1,this.sum/this.n));this.sum=this.n=0;
      this.out[this.k++]=v*32767;this.power+=v*v;
      if(this.k===1600){this.port.postMessage({pcm:this.out,level:Math.sqrt(this.power/1600)});this.out=new Int16Array(1600);this.k=0;this.power=0}
    }
    return true;
  }
});
