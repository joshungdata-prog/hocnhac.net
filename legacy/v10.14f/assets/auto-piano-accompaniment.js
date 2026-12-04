/* Thanh Nam Music — optional MusicXML piano accompaniment. Original source is never overwritten. */
(function(){'use strict';
const steps={C:0,D:2,E:4,F:5,G:7,A:9,B:11}, names=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const children=(n,k)=>[...(n?.children||[])].filter(x=>x.localName===k), first=(n,k)=>children(n,k)[0], val=(n,k)=>first(n,k)?.textContent?.trim()||'';
const mod=(v,n)=>((v%n)+n)%n;
function generate(source,config={}){
 const doc=new DOMParser().parseFromString(source,'application/xml');if(doc.querySelector('parsererror'))throw Error('MusicXML không hợp lệ.');
 const score=doc.documentElement;if(score.localName!=='score-partwise')throw Error('Chỉ hỗ trợ MusicXML score-partwise.');
 const parts=children(score,'part');if(!parts.length)throw Error('MusicXML không có Part nhạc.');
 // MusicXML can contain multiple vocal/instrument parts. Prefer a named melody or vocal part;
 // otherwise use the first pitched part. Never alter or discard the source parts.
 const plistSource=first(score,'part-list');
 const partNames=new Map(children(plistSource,'score-part').map(x=>[x.getAttribute('id'),val(x,'part-name').toLowerCase()]));
 const pitched=p=>children(p,'measure').some(m=>[...m.getElementsByTagName('*')].some(n=>n.localName==='pitch'));
 const ranked=parts.filter(pitched).map((p,i)=>{
   const name=partNames.get(p.getAttribute('id'))||'';
   const melodic=/(melody|vocal|voice|singer|lead|giai điệu|giai dieu|hát|hat|ca sĩ|ca si)/i.test(name);
   const instrumental=/(piano|keyboard|organ|accompaniment|đệm|dem|bass|drum|percussion)/i.test(name);
   return {p,rank:(melodic?10:0)-(instrumental?6:0)-i*.01};
 }).sort((a,b)=>b.rank-a.rank);
 if(!ranked.length)throw Error('MusicXML không tìm thấy nốt nhạc có cao độ.');
 const sourcePart=ranked[0].p;
 const measures=children(sourcePart,'measure');if(!measures.length)throw Error('Không có ô nhịp.');
 let divisions=1,beats=4,beatType=4,fifths=0;
 const metadata=measures.map(m=>{
  for(const attr of children(m,'attributes')){const div=Number(val(attr,'divisions'));if(div>0)divisions=div;const t=first(attr,'time');if(t){beats=Number(val(t,'beats'))||beats;beatType=Number(val(t,'beat-type'))||beatType;}const k=first(attr,'key');if(k)fifths=Number(val(k,'fifths'))||0;}
  const duration=Math.round(divisions*beats*4/beatType);
  // A voice is an independent timeline: <backup> rewinds and <forward> advances it.
  // Track both instead of rejecting ordinary multi-voice MusicXML files.
  let cursor=0,lastOnset=0,maxEnd=0;const voices=new Map();
  for(const node of m.children){
   const tag=node.localName;
   if(tag==='backup'){cursor-=Math.max(0,Number(val(node,'duration'))||0);continue;}
   if(tag==='forward'){cursor+=Math.max(0,Number(val(node,'duration'))||0);maxEnd=Math.max(maxEnd,cursor);continue;}
   if(tag!=='note')continue;
   const d=Math.max(0,Number(val(node,'duration'))||0),isChord=!!first(node,'chord');
   const onset=isChord?lastOnset:cursor;
   const voice=val(node,'voice')||'1', staff=Number(val(node,'staff'))||1;
   if(!voices.has(voice))voices.set(voice,[]);
   const p=first(node,'pitch');
   if(p&&steps[val(p,'step')]!==undefined && !first(node,'grace')){
    const pc=mod(steps[val(p,'step')]+Number(val(p,'alter')||0),12);
    const octave=Number(val(p,'octave'))||4;
    voices.get(voice).push({pc,onset:Math.max(0,onset),duration:d,midi:(octave+1)*12+steps[val(p,'step')]+Number(val(p,'alter')||0),staff,isChord});
   }
   if(!isChord){lastOnset=cursor;cursor+=d;maxEnd=Math.max(maxEnd,cursor);}
  }
  // Prefer upper staff, melodic continuity and mostly single-note voices over chordal backing.
  // No note is removed from the returned original score: this selection is for harmony analysis only.
  const voiceOptions=[...voices.entries()].filter(([,notes])=>notes.length).map(([voice,notes])=>{
    const lead=notes.filter(n=>!n.isChord),valid=lead.length?lead:notes;
    const overlap=valid.filter(n=>valid.some(q=>q!==n&&q.onset===n.onset)).length;
    const avgMidi=valid.reduce((sum,n)=>sum+n.midi,0)/valid.length;
    return {voice,notes:valid,score:(valid.filter(n=>n.staff===1).length/valid.length)*5 + Math.min(3,valid.length/8) - overlap*2 + Math.min(2,Math.max(-2,(avgMidi-48)/24))};
  }).sort((a,b)=>b.score-a.score);
  const melody=voiceOptions[0]?.notes.map(({pc,onset,duration})=>({pc,onset,duration}))||[];
  return {duration:Math.max(duration,maxEnd),divisions,beats,beatType,fifths,melody,original:m};
 });
 // Prefer author-supplied chord annotations. Otherwise infer a conservative diatonic progression.
 const major=mod(7*metadata[0].fifths,12),mode=val(first(first(measures[0],'attributes'),'key'),'mode');
 const minor=mode.toLowerCase()==='minor';const tonic=minor?mod(major+9,12):major;
 const mk=(root,quality)=>({root:mod(root,12),quality,pcs:(quality==='minor'?[0,3,7]:quality==='dim'?[0,3,6]:quality==='7'?[0,4,7,10]:[0,4,7]).map(n=>mod(root+n,12))});
 const candidates=minor?[mk(tonic,'minor'),mk(tonic+5,'minor'),mk(tonic+7,'major'),mk(tonic+7,'7'),mk(tonic+8,'major'),mk(tonic+3,'major')]:[mk(tonic,'major'),mk(tonic+5,'major'),mk(tonic+7,'major'),mk(tonic+7,'7'),mk(tonic+9,'minor'),mk(tonic+2,'minor'),mk(tonic+4,'minor')];
 const getHarmony=h=>{const root=first(h,'root');const s=val(root,'root-step');if(!(s in steps))return null;const r=mod(steps[s]+Number(val(root,'root-alter')||0),12);const kind=val(h,'kind');return mk(r,/minor/.test(kind)?'minor':/dominant/.test(kind)?'7':/diminished/.test(kind)?'dim':'major');};
 let previous=candidates[0];const chords=metadata.map((m,i)=>{
  const explicit=children(m.original,'harmony').map(getHarmony).filter(Boolean);
  if(explicit.length){previous=explicit[0];return explicit[0];}
  if(!m.melody.length)return previous;
  const scores=candidates.map(c=>{let s=c.root===previous.root?1.4:0;
   for(const n of m.melody){const weight=Math.min(3,Math.max(.4,n.duration/m.divisions));s+=(c.pcs.includes(n.pc)?2.3:-2.8)*weight;if(n.onset===0&&c.pcs.includes(n.pc))s+=1.8;}
   if(i===metadata.length-1&&c.root===tonic)s+=4;
   return s;});
  const best=scores.indexOf(Math.max(...scores));previous=candidates[best];return previous;
 });
 const style=['mixed','ballad','pop','folk','rumba','waltz','slowrock','block'].includes(config.style)?config.style:'mixed';
 const level=['basic','intermediate','advanced'].includes(config.level)?config.level:'basic';
 const left=['root','octave','arpeggio'].includes(config.left)?config.left:'root';
 const form=config.form==='solo'?'solo':'vocal';
 const melodyOption=config.melody==='right'?'right':'separate';
 const ns=score.namespaceURI||'http://www.musicxml.org/ns/musicxml';
 const el=(tag,value)=>{const n=doc.createElementNS(ns,tag);if(value!==undefined)n.textContent=String(value);return n;};
 const put=(p,tag,value)=>{const n=el(tag,value);p.appendChild(n);return n;};
 function pitchNode(parent,midi){const pc=mod(midi,12),spelling=names[pc];const p=put(parent,'pitch');put(p,'step',spelling[0]);if(spelling.length>1)put(p,'alter',spelling[1]==='#'?1:-1);put(p,'octave',Math.floor(midi/12)-1);}
 function note(parent,pitches,d,staff,div){if(!pitches.length||d<=0)return;for(let j=0;j<pitches.length;j++){const n=put(parent,'note');if(j)put(n,'chord');pitchNode(n,pitches[j]);put(n,'duration',d);put(n,'voice',String(staff));put(n,'type',d>=div*4?'whole':d>=div*2?'half':d>=div?'quarter':d>=div/2?'eighth':'16th');put(n,'stem',staff===1?'up':'down');put(n,'staff',staff);}}
 function rest(parent,d,staff,div){if(!d)return;const n=put(parent,'note');put(n,'rest');put(n,'duration',d);put(n,'voice',staff);put(n,'type',d>=4*div?'whole':d>=2*div?'half':d>=div?'quarter':d>=div/2?'eighth':'16th');put(n,'staff',staff);}
 const plist=first(score,'part-list');if(!plist)throw Error('MusicXML thiếu part-list.');
 let id='TNM_AUTO_PIANO';while(parts.some(p=>p.getAttribute('id')===id))id+='_X';
 const scorePart=put(plist,'score-part');scorePart.setAttribute('id',id);put(scorePart,'part-name','Piano tự động');put(scorePart,'part-abbreviation','Pno');const inst=put(scorePart,'score-instrument');inst.setAttribute('id','TNM_PIANO_I');put(inst,'instrument-name','Piano');const midi=put(scorePart,'midi-instrument');midi.setAttribute('id','TNM_PIANO_I');put(midi,'midi-channel',2);put(midi,'midi-program',1);
 const newPart=put(score,'part');newPart.setAttribute('id',id);
 // Phrase planner: use explicit ending barlines/rehearsal marks and sustained melody
 // with rests near a measure ending. In their absence use a conservative four-bar grid.
 const phraseEnds=new Set();
 metadata.forEach((m,i)=>{
   const markings=[...m.original.getElementsByTagName('*')].filter(n=>['bar-style','rehearsal','words'].includes(n.localName)).map(n=>(n.textContent||'').toLowerCase());
   const explicit=markings.some(t=>/light-heavy|light-light|section|chorus|verse|điệp khúc|phiên khúc|fine/.test(t));
   const notes=m.melody.slice().sort((a,b)=>a.onset-b.onset);
   const last=notes.at(-1);
   const space=last?m.duration-(last.onset+last.duration):m.duration;
   const longEnding=!!last && last.onset>=m.duration*.4 && last.duration>=m.duration*.38;
   const cadence=i>0 && i<metadata.length-1 && chords[i].root===tonic && chords[i-1].root!==tonic && (space>=m.duration*.18||longEnding);
   if(explicit||cadence||space>=m.duration*.34||((i+1)%4===0))phraseEnds.add(i);
 });
 phraseEnds.add(metadata.length-1);
 let phraseStart=0,phraseIndex=0;
 const phrasePlan=metadata.map((m,i)=>{
   const end=phraseEnds.has(i),position=i-phraseStart;
   const nextPhrase=end?phraseIndex+1:phraseIndex;
   const plan={index:phraseIndex,position,end,section:Math.floor(phraseIndex/2)};
   if(end){phraseStart=i+1;phraseIndex=nextPhrase;}
   return plan;
 });
 // Pattern selection is deterministic: expressive but repeatable for the student.
 // The exact rhythm grid is generated within each measure's meter.
 function patternFor(i){
   if(style!=='mixed')return style;
   const ph=phrasePlan[i];
   const choices=level==='basic'?['block','folk','ballad']:level==='advanced'?['ballad','pop','slowrock','rumba','folk']:['ballad','folk','pop','slowrock'];
   if(ph.end)return 'cadence';
   if(ph.position===0)return 'block';
   return choices[(ph.section+Math.floor((ph.position-1)/2))%choices.length];
 }
 metadata.forEach((m,i)=>{
  const meter=m.beats*4/m.beatType;const d=m.divisions;const duration=m.duration;
  if(!Number.isInteger(duration)||duration>30000||duration<=0)throw Error('Độ dài ô nhịp không hợp lệ.');
  const measure=put(newPart,'measure');measure.setAttribute('number',m.original.getAttribute('number')||String(i+1));
  if(i===0){const a=put(measure,'attributes');put(a,'divisions',d);const k=put(a,'key');put(k,'fifths',m.fifths);const t=put(a,'time');put(t,'beats',m.beats);put(t,'beat-type',m.beatType);put(a,'staves',2);for(const [no,sign,line] of [[1,'G',2],[2,'F',4]]){const c=put(a,'clef');c.setAttribute('number',no);put(c,'sign',sign);put(c,'line',line);}for(const no of [1,2]){const sd=put(a,'staff-details');sd.setAttribute('print-object','yes');sd.setAttribute('number',String(no));put(sd,'staff-size',76);}}
  else {const prev=metadata[i-1];if(prev.divisions!==d||prev.beats!==m.beats||prev.beatType!==m.beatType||prev.fifths!==m.fifths){const a=put(measure,'attributes');if(prev.divisions!==d)put(a,'divisions',d);if(prev.fifths!==m.fifths){const k=put(a,'key');put(k,'fifths',m.fifths);}if(prev.beats!==m.beats||prev.beatType!==m.beatType){const t=put(a,'time');put(t,'beats',m.beats);put(t,'beat-type',m.beatType);}}}
  const c=chords[i],root=c.root,pattern=patternFor(i),ph=phrasePlan[i];
  const upper=(base,low=55,high=76)=>{let x=base;while(x<low)x+=12;while(x>high)x-=12;return x;};
  const chordTones=c.pcs.slice(0,level==='advanced'?4:3);
  let rh=chordTones.map(pc=>upper(60+pc,55,74)).sort((a,b)=>a-b);
  // Choose the smoothest simple inversion relative to the previous measure.
  if(i>0&&typeof metadata[i-1]._rhCenter==='number'){
   const prev=metadata[i-1]._rhCenter;
   const options=[rh,rh.map(n=>n-12).filter(n=>n>=53),rh.map(n=>n+12).filter(n=>n<=79)].filter(v=>v.length===rh.length);
   options.sort((x,y)=>Math.abs(x.reduce((a,b)=>a+b,0)/x.length-prev)-Math.abs(y.reduce((a,b)=>a+b,0)/y.length-prev));
   if(options.length)rh=options[0];
  }
  m._rhCenter=rh.reduce((a,b)=>a+b,0)/rh.length;
  const beat=Math.max(1,Math.round(d*4/m.beatType));
  const half=Math.max(1,Math.round(beat/2));
  const beatsInMeasure=duration/beat;
  const nextBass=chords[i+1]?upper(36+chords[i+1].root,36,48):null;
  // A mixture of held chords, off-beat chord answers, melodic arpeggios,
  // and cadence resolution. The full beat is never quantized away.
  let t=0,serial=0;
  while(t<duration){
   const offbeat=(t%beat)>=half;
   let len=beat,tones=rh;
   if(pattern==='cadence'){
     len=(t===0)?Math.max(beat,Math.round(duration/2)):duration-t;
     tones=t===0?rh.slice(0,3):[rh[0],rh[1],rh.at(-1)];
   }else if(pattern==='block'){
     len=beat;tones=(serial%2===0)?rh.slice(0,3):[rh[1]||rh[0],rh.at(-1)];
   }else if(pattern==='waltz'){
     len=beat;tones=(serial%3===0)?[rh[0]]:rh.slice(0,3);
   }else if(pattern==='ballad'||pattern==='folk'||pattern==='slowrock'){
     len=half;tones=[rh[(serial+(ph.index%2))%rh.length]];
     if(pattern==='slowrock'&&serial%4===2)tones=rh.slice(0,3);
     if(pattern==='folk'&&serial%4===3)tones=[rh[0],rh.at(-1)];
   }else if(pattern==='pop'){
     len=half;tones=serial%4===0?rh.slice(0,3):(serial%4===2?[rh[0],rh.at(-1)]:[rh[1]||rh[0]]);
   }else if(pattern==='rumba'){
     len=half;tones=(serial%4===0||serial%4===3)?rh.slice(0,3):[rh[(serial+1)%rh.length]];
   }
   if(level==='basic'&&tones.length>3)tones=tones.slice(0,3);
   len=Math.min(Math.max(1,len),duration-t);
   note(measure,tones,len,1,d);t+=len;serial++;
  }
  const back=put(measure,'backup');put(back,'duration',duration);
  const bass=upper(36+root,36,48),fifth=upper(36+c.pcs[Math.min(2,c.pcs.length-1)],36,50);
  let elapsed=0;
  while(elapsed<duration){
   const beatIndex=Math.floor(elapsed/beat);
   let len=Math.min(beat,duration-elapsed);
   let tones=[bass];
   if(level==='basic'&&left==='root'&&(pattern==='block'||pattern==='cadence'))len=duration-elapsed;
   else if(left==='octave')tones=[beatIndex%2?bass+12:bass];
   else if(left==='arpeggio')tones=[beatIndex%3===0?bass:beatIndex%3===1?fifth:bass+12];
   else if(style==='mixed'&&pattern!=='cadence'&&level!=='basic')tones=[beatIndex%2?fifth:bass];
   // Leading bass approach only at a phrase ending, not throughout the score.
   if(ph.end&&nextBass!==null&&level==='advanced'&&elapsed+len>=duration&&duration>=2*beat){
     const approach=nextBass>bass?nextBass-1:nextBass+1;
     tones=[approach];
   }
   note(measure,tones,len,2,d);elapsed+=len;
  }
 });
 // In solo mode put melody part last? Melody preserved unchanged; intentionally no destructive rewrite.
 const xml=new XMLSerializer().serializeToString(doc);
 return {xml,phrases:phrasePlan.map((p,i)=>({...p,measure:i+1,pattern:patternFor(i)})),chords:chords.map(c=>names[c.root]+(c.quality==='minor'?'m':c.quality==='7'?'7':'')),warning:form==='solo'?'Bản solo hiện giữ melody ở khuông riêng; chưa gộp vào tay phải Piano.':null};
}
window.TNMAccompaniment={generate};
})();
