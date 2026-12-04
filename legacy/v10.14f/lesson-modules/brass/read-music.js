(function(){'use strict';
const VERSION=936,syllables={C:'do',D:'re',E:'mi',F:'fa',G:'sol',A:'la',B:'si'},natural={do:0,re:2,mi:4,fa:5,sol:7,la:9,si:11};
const ranges={male:[43,71],female:[55,83]},bases={male:[36,48,60],female:[48,60,72]},registers=['low','middle','high'];
const metaCache=new Map(),audioCache=new Map();
const genderOf=n=>n.originalClef==='F'?'male':'female';
function descriptor(note,octaveShift=0){
 if(note.drum||(!Number.isFinite(note.written)&&!Number.isFinite(note.midi)))return null;
 const written=Number.isFinite(note.written)?note.written:note.midi,gender=genderOf(note),range=ranges[gender];
 const word=syllables[note.syllable]||['do','do','re','re','mi','fa','fa','sol','sol','la','la','si'][((Math.round(written)%12)+12)%12];
 let target=(Number.isFinite(note.midi)?note.midi:written)+octaveShift;while(target<range[0])target+=12;while(target>range[1])target-=12;
 const anchors=bases[gender].map(b=>b+natural[word]),anchor=anchors.reduce((a,b)=>Math.abs(b-target)<Math.abs(a-target)?b:a),register=registers[anchors.indexOf(anchor)];
 return {word,gender,target,anchor,register,key:gender+'-'+register};
}
function octavePlan(notes,gender){
 const [low,high]=ranges[gender];let best=0,bestCost=Infinity;
 for(let shift=-60;shift<=60;shift+=12){let cost=Math.abs(shift)*.025;
  for(const n of notes){const value=(Number.isFinite(n.midi)?n.midi:n.written)+shift,delta=Math.max(0,low-value,value-high);cost+=delta*delta*Math.max(.1,Math.min(4,n.len||1));}
  if(cost<bestCost){bestCost=cost;best=shift;}
 }return best;
}
function retryable(cache,key,load){
 if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);return value;}
 const promise=Promise.resolve().then(load);cache.set(key,promise);promise.catch(()=>{if(cache.get(key)===promise)cache.delete(key);});return promise;
}
function articulation(entries,duration,rate){
 const order=['normal','fast','rapid'];let i=duration<.14?2:duration<.29?1:0;
 // Transposing instruments can lower the sample rate. Keep the consonant compact
 // in real seconds as well, so it leaves room for a voiced vowel before note-off.
 while(i<2&&entries[order[i]].vowelAt/rate>duration*.6)i++;
 return order[i];
}
class Reader{
 constructor(context,destination,base){this.context=context;this.destination=destination;this.base=base;this.buffers=new Map();this.shifts=new Map();this.meta=null;this.disposed=false;}
 async metadata(){const url=this.base+'voices/manifest.txt?v='+VERSION;const meta=await retryable(metaCache,url,async()=>{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw Error('Không tải được danh mục giọng đọc.');const m=await r.json();if(m.version!==VERSION||!m.banks)throw Error('Bộ giọng đọc chưa đủ phiên bản V9-36. Hãy chép đủ thư mục voices.');return m;});if(!this.disposed)this.meta=meta;return meta;}
 resolve(note){return descriptor(note,this.shifts.get(String(note.part)+':'+genderOf(note))||0);}
 async load(key){
  if(this.disposed||this.buffers.has(key))return;const meta=this.meta||await this.metadata();if(this.disposed)return;const bank=meta.banks[key];if(!bank)throw Error('Thiếu bộ mẫu giọng '+key);
  const url=this.base+'voices/'+bank.file+'?v='+VERSION,cacheKey=String(this.context.sampleRate||0)+':'+url;
  const buffer=await retryable(audioCache,cacheKey,async()=>{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw Error('Không tải được bộ giọng '+key);const b=await this.context.decodeAudioData(await r.arrayBuffer());if(b.duration+0.025<bank.duration)throw Error('File giọng đọc chưa đầy đủ: '+key);return b;});
  if(!this.disposed)this.buffers.set(key,buffer);
  while(audioCache.size>8)audioCache.delete(audioCache.keys().next().value);
 }
 async prepare(parts){
  if(this.disposed)return;const groups=new Map();
  for(const p of parts)for(const n of p.notes){if(!descriptor(n))continue;const key=String(n.part)+':'+genderOf(n);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n);}
  for(const [key,notes] of groups)this.shifts.set(key,octavePlan(notes,genderOf(notes[0])));
  const keys=[...new Set(parts.flatMap(p=>p.notes.map(n=>this.resolve(n)).filter(Boolean).map(d=>d.key)))];
  if(!keys.length)return;await this.metadata();let next=0;
  await Promise.all(Array.from({length:Math.min(3,keys.length)},async()=>{while(next<keys.length&&!this.disposed)await this.load(keys[next++]);}));
 }
 play(note,when,duration,partCount=1){
  if(this.disposed||!this.meta)return null;const d=this.resolve(note),buffer=d&&this.buffers.get(d.key);if(!buffer)return null;
  const entries=this.meta.banks[d.key]?.entries[d.word],rate=2**((d.target-d.anchor)/12);if(!entries)return null;
  const speed=articulation(entries,duration,rate),segment=entries[speed];if(!segment)return null;
  const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=buffer;source.playbackRate.value=rate;
  source.loop=true;source.loopStart=segment.loopStart;source.loopEnd=segment.loopEnd;
  const span=Math.max(.02,duration),end=when+span,attack=Math.min(.004,span*.12),release=Math.min(.012,span*.18),level=.34*Math.max(.2,note.gain??.65)/Math.sqrt(Math.max(1,partCount));
  gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(level,when+attack);gain.gain.setValueAtTime(level,end-release);gain.gain.linearRampToValueAtTime(0,end);
  source.connect(gain).connect(this.destination(note.part));source.start(when,segment.offset);source.stop(end+.003);source.onended=()=>{source.disconnect();gain.disconnect();};return source;
 }
 dispose(){this.disposed=true;this.buffers.clear();this.shifts.clear();}
}
window.TNMBrassReadMusic={Reader,descriptor,ranges,articulation};
})();
