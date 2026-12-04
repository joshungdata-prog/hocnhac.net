/* Học Nhạc · Giọng đếm phách DÙNG CHUNG (V10.3)
   Một giọng nữ (Piper) cho mọi module: Piano, Trống, Kèn, Band…  one two three … and
   Mỗi từ có 4 bản: bình thường, -fast, -veryfast, -ultrafast (cùng cao độ). Tùy độ dài ô nhịp (tempo) mà chọn bản vừa khít,
   chỉ khi cần mới nén thêm nhẹ. Module nào cũng tự có phương án dự phòng nếu file này không tải được. */
(function(){'use strict';
 if(window.HNCount)return;
 const me=document.currentScript&&document.currentScript.src;
 const BASE=me?new URL('count-voice-piper/',me).href:'assets/count-voice-piper/';
 const NUM='one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen'.split(' ');
 const BASIC=NUM.slice(0,8).concat(['and']),ALL=NUM.concat(['and']);
 const SUF=['','-fast','-veryfast','-ultrafast'];
 const sets=new WeakMap();
 function state(ctx){let s=sets.get(ctx);if(!s){s={buf:{},jobs:{},ready:false,settled:false};sets.set(ctx,s);}return s;}
 async function fetchBuf(ctx,name){
  const r=await fetch(BASE+name+'.wav?v=107',{credentials:'same-origin',cache:'force-cache'});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const ab=await r.arrayBuffer();
  return await new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej);});
 }
 /* words: 'basic' (one…eight, and) hoặc 'all' (one…sixteen, and). Trả về Promise<boolean>. */
 function load(ctx,words){
  if(!ctx||typeof ctx.decodeAudioData!=='function')return Promise.resolve(false);
  const s=state(ctx),list=words==='all'?ALL:(Array.isArray(words)?words:BASIC);
  const job=n=>{if(s.buf[n]||s.jobs[n])return s.jobs[n]||Promise.resolve();
   return s.jobs[n]=fetchBuf(ctx,n).catch(()=>fetchBuf(ctx,n)).then(b=>{s.buf[n]=b;}).catch(()=>{s.buf[n]=null;}).then(()=>{delete s.jobs[n];});};
  // Ưu tiên bản thường (đủ để đếm); bản nói nhanh tải nền ngay sau đó.
  const main=Promise.all(list.map(w=>job(w)));
  main.then(()=>Promise.all(list.flatMap(w=>SUF.slice(1).map(x=>job(w+x)))));
  return main.then(()=>{const ok=list.every(w=>s.buf[w]);if(ok)s.ready=true;s.settled=true;return ok;});
 }
 /* ready: đã tải xong (đủ hoặc thiếu một phần). Từ nào thiếu file thì say() tự dùng giọng đọc tiếng Anh của thiết bị. */
 const ready=ctx=>{const s=ctx&&sets.get(ctx);return !!(s&&(s.ready||s.settled));};
 let voiceCache=null;
 function pickVoice(){
  const ss=window.speechSynthesis;if(!ss||!ss.getVoices)return null;
  const vs=ss.getVoices()||[];if(!vs.length)return null;if(voiceCache&&vs.includes(voiceCache))return voiceCache;
  const en=vs.filter(v=>/^en[-_]/i.test(v.lang));
  voiceCache=en.find(v=>/samantha|karen|moira|tessa|serena|zira|susan|aria|jenny|female/i.test(v.name))||en.find(v=>/google (us|uk) english/i.test(v.name))||en[0]||null;
  return voiceCache;
 }
 /* Dự phòng cuối: giọng đọc tiếng Anh của hệ điều hành (nữ nếu có) - chỉ dùng khi file giọng Piper không tải được. */
 function speak(ctx,when,word,slot){
  const ss=window.speechSynthesis;if(!ss||typeof SpeechSynthesisUtterance==='undefined')return null;
  const text=word==='and'?'and':(NUM.includes(word)?word:NUM[Math.max(0,Math.min(15,(parseInt(word,10)||1)-1))]);
  const u=new SpeechSynthesisUtterance(text);u.lang='en-US';const v=pickVoice();if(v){u.voice=v;u.lang=v.lang;}
  u.rate=slot<.28?2:slot<.45?1.6:1.2;u.pitch=1.1;u.volume=1;
  const id=setTimeout(()=>{try{ss.speak(u)}catch(_e){}},Math.max(0,(when-ctx.currentTime)*1000-70));
  return {src:{stop(){clearTimeout(id);try{ss.cancel()}catch(_e){}},disconnect(){}},end:when+Math.min(slot,.5)};
 }

 /* KẾ HOẠCH BÁO NHỊP CHUNG (2 ô nhịp, tiếng Anh) - mọi module dùng cùng một quy tắc.
    beats/beatType: nhịp của bản nhạc; unitSec: số giây của 1 phách viết (dùng để chọn 6/8 nhanh hay chậm).
    Trả về hits theo đơn vị phách viết: {offset,number,accent,subdivision,span}.
    - Nhịp đơn (2/4, 3/4, 4/4...): ô 1 đếm 1,2,3.. ; ô 2 đếm 1 and 2 and ... ; nhấn phách 1.
    - 6/8, 9/8, 12/8 chậm: cả 2 ô đếm 1..6 (nhấn 1 và 4).  6/8 nhanh (gộp 2 phách): ô 1 "one, two", ô 2 đếm 1..6.
    - Nhịp lẻ x/8 (5/8, 7/8): cả 2 ô đếm theo nốt móc đơn, không chèn "and". */
 function plan(beats,beatType,unitSec){
  beats=Math.max(1,Math.min(16,Math.round(Number(beats)||4)));beatType=Math.max(1,Number(beatType)||4);
  const hits=[],compound=beatType>=8&&beats>=6&&beats%3===0;
  const add=(o,n,a,sub,span)=>hits.push({offset:o,number:sub?null:n,accent:!!a,subdivision:!!sub,span:span||1});
  if(compound){
   const groups=beats/3,fast=(Number(unitSec)||.4)<.25;
   if(fast){for(let g=0;g<groups;g++)add(g*3,g+1,g===0,false,3);}
   else{for(let i=0;i<beats;i++)add(i,i+1,i%3===0,false,1);}
   for(let i=0;i<beats;i++)add(beats+i,i+1,i%3===0,false,1);
  }else{
   for(let i=0;i<beats;i++)add(i,i+1,i===0,false,1);
   const noAnd=beatType>=8;
   for(let i=0;i<beats;i++){
    add(beats+i,i+1,i===0,false,noAnd?1:.5);
    if(!noAnd)add(beats+i+.5,0,false,true,.5);
   }
  }
  return {beats:beats,hits:hits};
 }
 /* Chọn bản nói vừa với khoảng trống `slot` (giây) */
 function pick(ctx,word,slot){
  const s=state(ctx);let best=null,rate=1;
  for(const x of SUF){const b=s.buf[word+x];if(!b)continue;best=b;if(b.duration<=slot*.97){rate=1;return {b,rate};}}
  if(!best)return null;
  rate=Math.min(1.3,Math.max(1,best.duration/Math.max(.05,slot)));
  return {b:best,rate};
 }
 /* Phát một từ. opts: {gain, accent}. Trả về {src,end} hoặc null. */
 function say(ctx,dest,when,word,slot,opts){
  opts=opts||{};if(!ctx||!ready(ctx))return null;
  const w=word==='and'?'and':(NUM.includes(word)?word:NUM[Math.max(0,Math.min(15,(parseInt(word,10)||1)-1))]);
  const p=pick(ctx,w,slot);if(!p)return speak(ctx,when,w,slot);
  const src=ctx.createBufferSource(),g=ctx.createGain();
  src.buffer=p.b;src.playbackRate.value=p.rate;
  const dur=p.b.duration/p.rate,vol=(opts.gain==null?.9:opts.gain)*(opts.accent?1.12:1);
  g.gain.setValueAtTime(vol,when);g.gain.setValueAtTime(vol,when+Math.max(0,dur-.02));g.gain.linearRampToValueAtTime(0,when+dur);
  src.connect(g);g.connect(dest||ctx.destination);
  src.start(when);src.stop(when+dur+.01);
  return {src:src,end:when+dur};
 }
 window.HNCount={NUM:NUM,load:load,ready:ready,say:say,pick:pick,base:BASE,version:'10.7',speak:speak,plan:plan};
})();
