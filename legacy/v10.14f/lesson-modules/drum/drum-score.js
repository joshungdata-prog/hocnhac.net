/* Isolated MusicXML percussion score parser and engraved score viewer. */
(function(){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const kids=(n,k)=>Array.from(n?.children||[]).filter(x=>x.localName===k);
const get=(n,k)=>kids(n,k)[0]||null;
const val=(n,k)=>get(n,k)?.textContent?.trim()||'';
const fallbackMap={35:'kick2',36:'kick',37:'sidestick',38:'snare',39:'handclap',40:'snare2',41:'tomlowfloor',42:'hh',43:'tomhighfloor',44:'hhpedal',45:'floor',46:'hhopen',47:'tomlow',48:'tom2',49:'crash',50:'tom1',51:'ride',52:'china',53:'ridebell',54:'tambourine',55:'splash',56:'cowbell',57:'crash2',58:'vibraslap',59:'ride2'};
function classify(name,midi){
 const n=String(name||'').trim().toLowerCase().replace(/[-_]+/g,' ');
 // MusicXML exporters can number <midi-unpitched> one higher than General MIDI.
 // The explicit <score-instrument><instrument-name> is authoritative for this drum score.
 if(/crash.*(?:2|second)/.test(n))return 'crash2';
 if(/crash/.test(n))return 'crash';
 if(/ride.*bell/.test(n))return 'ridebell';
 if(/ride.*(?:2|second)/.test(n))return 'ride2';
 if(/ride/.test(n))return 'ride';
 if(/open.*hi.?hat/.test(n))return 'hhopen';
 if(/pedal.*hi.?hat/.test(n))return 'hhpedal';
 if(/closed.*hi.?hat|hi.?hat|hi hat/.test(n))return 'hh';
 if(/side.?stick|cross.?stick|rim.*click/.test(n))return 'sidestick';
 if(/electric.*snare/.test(n))return 'snare2';
 if(/snare|rimshot/.test(n))return 'snare';
 if(/bass.*(?:drum|2)|kick.*2/.test(n))return /2/.test(n)?'kick2':'kick';
 if(/bass drum|kick/.test(n))return 'kick';
 if(/low floor tom/.test(n))return 'tomlowfloor';
 if(/high floor tom/.test(n))return 'tomhighfloor';
 if(/low.mid tom/.test(n))return 'tomlow';
 if(/hi.mid tom/.test(n))return 'tom2';
 if(/high tom/.test(n))return 'tom1';
 if(/low tom/.test(n))return 'tomlow';
 if(/floor tom/.test(n))return 'floor';
 if(/tom/.test(n))return 'tom2';
 if(/splash/.test(n))return 'splash';
 if(/china/.test(n))return 'china';
 if(/cowbell/.test(n))return 'cowbell';
 if(/tambourine/.test(n))return 'tambourine';
 if(/vibraslap/.test(n))return 'vibraslap';
 if(/hand clap/.test(n))return 'handclap';
 return fallbackMap[midi]||null;
}
function parse(xml){
 const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw Error('MusicXML không hợp lệ.');if(doc.documentElement.localName!=='score-partwise')throw Error('Chỉ hỗ trợ score-partwise.');
 const part=kids(doc.documentElement,'part')[0];if(!part)throw Error('Không có phần nhạc cụ.');
 const instruments={};for(const sp of kids(get(doc.documentElement,'part-list'),'score-part'))for(const si of kids(sp,'score-instrument')){const id=si.getAttribute('id'),mi=kids(sp,'midi-instrument').find(x=>x.getAttribute('id')===id),midi=Number(val(mi,'midi-unpitched'));instruments[id]=classify(val(si,'instrument-name'),midi)||'snare';}
 let bars=[],hits=[],onsets=[],quarter=0,divisions=1,beats=4,beatType=4,tempos=[],seenIds=Object.keys(instruments).length>0;
 for(const m of kids(part,'measure')){
  const att=get(m,'attributes');if(att){divisions=Math.max(1,Number(val(att,'divisions'))||divisions);const time=get(att,'time');if(time){beats=Number(val(time,'beats'))||beats;beatType=Number(val(time,'beat-type'))||beatType;}}
  const start=quarter;let pointer=0,lastOnset=0,max=0;const notes=[];
  for(const n of Array.from(m.children)){
   if(n.localName==='direction'){const sound=get(n,'sound'),dt=get(get(n,'direction-type'),'metronome');const tempo=Number(sound?.getAttribute('tempo')||val(dt,'per-minute'));if(tempo>0)tempos.push({quarter:start+pointer,bpm:tempo});continue;}
   if(n.localName==='backup'){pointer=Math.max(0,pointer-(Number(val(n,'duration'))||0)/divisions);continue;}
   if(n.localName==='forward'){pointer+=(Number(val(n,'duration'))||0)/divisions;max=Math.max(max,pointer);continue;}
   if(n.localName!=='note')continue;
   const duration=Math.max(0,(Number(val(n,'duration'))||0)/divisions),chord=!!get(n,'chord'),isRest=!!get(n,'rest');const onset=chord?lastOnset:pointer;if(!chord){lastOnset=onset;onsets.push(start+onset);}
   if(!isRest){const id=get(n,'instrument')?.getAttribute('id'),u=get(n,'unpitched');const step=val(u,'display-step'),oct=Number(val(u,'display-octave'));let inst=instruments[id]||'';
    if(!inst){if(step==='E'&&oct===4)inst='kick';else if(step==='C'&&oct===5)inst='snare';else if(step==='A'&&oct===4)inst='floor';else if(step==='A'&&oct===5)inst='hh';else if(step==='G'&&oct===5)inst='hh';else if(step==='E'&&oct===5)inst='tom1';else if(step==='D'&&oct===5)inst='tom2';else if(val(n,'notehead')==='x')inst='hh';else inst='snare';}
    const hit={quarter:start+onset,inst,measure:bars.length,duration,voice:val(n,'voice'),notehead:val(n,'notehead'),type:val(n,'type'),step,oct,velocity:92};hits.push(hit);notes.push(hit);
   }
   if(!chord){pointer+=duration;max=Math.max(max,pointer);}
  }
  const length=Math.max(max,beats*4/beatType);bars.push({start,length,n:m.getAttribute('number')||String(bars.length+1),beats,beatType,notes});quarter+=length;
 }
 if(!bars.length)throw Error('Bản nhạc không có ô nhịp.');hits.sort((a,b)=>a.quarter-b.quarter);onsets=[...new Set(onsets.map(q=>Math.round(q*100000)/100000))].sort((a,b)=>a-b);
 tempos.sort((a,b)=>a.quarter-b.quarter);if(!tempos.length||tempos[0].quarter>0)tempos.unshift({quarter:0,bpm:110});
 // Build time-based timeline with embedded metronome tempo changes.
 let seconds=0,q=0,bpm=tempos[0].bpm;const segments=[{quarter:0,seconds:0,bpm}];for(const t of tempos.slice(1)){if(t.quarter<=q){bpm=t.bpm;segments[segments.length-1].bpm=bpm;continue;}seconds+=(t.quarter-q)*60/bpm;q=t.quarter;bpm=t.bpm;segments.push({quarter:q,seconds,bpm});}
 const elapsed=(beat,scale=1)=>{let k=segments[0];for(const s of segments){if(s.quarter>beat)break;k=s;}return (k.seconds+(beat-k.quarter)*60/k.bpm)/scale;};
 hits.forEach(n=>n.seconds=elapsed(n.quarter));const navigation=createNavigation(doc,bars);return {hits,onsets,bars,total:quarter,beats,beatType,bpm:tempos[0].bpm,tempos,segments,seconds:elapsed(quarter),elapsed,xml,seenIds,navigation};
}

/* The written score stays unchanged: a separate transport resolves the repeat order.
   Handles standard repeats, numbered endings, D.C./D.S., Segno/Coda/To Coda/Fine.
   Unrecognized editorial directions remain visible in the engraved source. */
function createNavigation(doc,bars){
 const part=kids(doc.documentElement,'part')[0];const measures=kids(part,'measure');
 const map=measures.map((m,i)=>{
  const info={i,forward:false,backward:false,times:2,endings:[],segno:false,coda:false,toCoda:false,ds:false,dc:false,fine:false};
  for(const barline of kids(m,'barline')){
   const repeat=get(barline,'repeat');const dir=repeat?.getAttribute('direction');
   if(dir==='forward')info.forward=true;
   if(dir==='backward'){info.backward=true;info.times=Math.max(2,Number(repeat.getAttribute('times'))||2);}
   for(const ending of kids(barline,'ending')){
    const type=ending.getAttribute('type'),num=ending.getAttribute('number')||'';
    if(type==='start')info.endings.push(...num.split(/[, ]+/).filter(Boolean).map(Number).filter(Number.isFinite));
   }
  }
  const text=kids(m,'direction').map(d=>{
   const typ=get(d,'direction-type');const snd=get(d,'sound');
   if(get(typ,'segno')||snd?.hasAttribute('segno'))info.segno=true;
   if(get(typ,'coda')||snd?.hasAttribute('coda'))info.coda=true;
   if(snd?.hasAttribute('tocoda'))info.toCoda=true;
   if(snd?.hasAttribute('dalsegno'))info.ds=true;
   if(snd?.hasAttribute('dacapo'))info.dc=true;
   if(snd?.hasAttribute('fine'))info.fine=true;
   return kids(typ,'words').map(w=>w.textContent||'').join(' ');
  }).join(' ').toLowerCase();
  if(/\b(?:d\.?s\.?|dal\s+segno)\b/.test(text))info.ds=true;
  if(/\b(?:d\.?c\.?|da\s+capo)\b/.test(text))info.dc=true;
  if(/to\s*coda|al\s*coda/.test(text))info.toCoda=true;
  if(/\bfine\b/.test(text))info.fine=true;
  if(/segno/.test(text)&&!info.ds)info.segno=true;
  if(/\bcoda\b/.test(text)&&!info.toCoda&&!info.ds&&!info.dc)info.coda=true;
  return info;
 });
 const segno=map.findIndex(m=>m.segno),coda=map.findIndex(m=>m.coda);
 const newState=()=>({counts:new Map(),jumped:false,codaTaken:false,pass:1,steps:0,ended:false});
 const next=(index,state)=>{
  if(!state||state.ended)return null;
  if(++state.steps>Math.max(map.length*12,1000)){state.ended=true;return null;}
  const m=map[index];if(!m)return null;
  if(state.jumped&&m.fine){state.ended=true;return null;}
  if(state.jumped&&!state.codaTaken&&m.toCoda&&coda>=0){state.codaTaken=true;return coda;}
  if(!state.jumped&&(m.ds||m.dc)){state.jumped=true;state.counts.clear();state.pass=1;return m.ds&&segno>=0?segno:0;}
  if(m.backward){
   let start=index-1;while(start>=0&&!map[start].forward)start--;
   const at=Math.max(0,start),used=state.counts.get(index)||0;
   if(used<m.times-1){state.counts.set(index,used+1);state.pass=used+2;return at;}
   state.pass=1;
  }
  let target=index+1;
  if(target>=map.length){state.ended=true;return null;}
  // A numbered volta starts at its printed measure and belongs to the current pass.
  if(map[target].endings.length&&!map[target].endings.includes(state.pass)){
   let j=target+1;while(j<map.length&&map[j].endings.length)j++;
   target=j;
  }
  return target>=map.length?null:target;
 };
 return {newState,next,map};
}

function example(){return parse(`<?xml version="1.0"?><score-partwise version="4.0"><work><work-title>Drum Test</work-title></work><movement-title>Drum Test</movement-title><identification/><defaults/><part-list><score-part id="P1"><part-name>Drum Kit</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>percussion</sign></clef></attributes><note><unpitched><display-step>E</display-step><display-octave>4</display-octave></unpitched><duration>4</duration><type>quarter</type></note><note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched><duration>4</duration><type>quarter</type></note><note><rest/><duration>4</duration><type>quarter</type></note><note><unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched><duration>4</duration><type>quarter</type></note></measure></part></score-partwise>`);}
let libPromise=null;
function loadOSMD(){if(window.opensheetmusicdisplay?.OpenSheetMusicDisplay)return Promise.resolve(window.opensheetmusicdisplay);if(libPromise)return libPromise;
 const urls=['lesson-modules/drum/osmd-vendor.js?v=942','assets/osmd/opensheetmusicdisplay.min.js','https://cdn.jsdelivr.net/npm/opensheetmusicdisplay@1.8.7/build/opensheetmusicdisplay.min.js','https://unpkg.com/opensheetmusicdisplay@1.8.7/build/opensheetmusicdisplay.min.js'];
 libPromise=new Promise((resolve,reject)=>{let idx=0;const next=()=>{if(window.opensheetmusicdisplay?.OpenSheetMusicDisplay)return resolve(window.opensheetmusicdisplay);if(idx>=urls.length)return reject(Error('Thiếu thư viện khắc nhạc OSMD. Cần kết nối mạng hoặc cài assets/osmd/opensheetmusicdisplay.min.js.'));
 const src=urls[idx++],el=document.createElement('script');el.src=src;el.async=true;let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(t);el.onload=el.onerror=null;if(ok&&window.opensheetmusicdisplay?.OpenSheetMusicDisplay)resolve(window.opensheetmusicdisplay);else {el.remove();next();}};const t=setTimeout(()=>finish(false),6500);el.onload=()=>finish(true);el.onerror=()=>finish(false);document.head.appendChild(el);};next();});libPromise=libPromise.catch(e=>{libPromise=null;throw e;});return libPromise;}
function createViewer(container,report,onSelect,onMarkerClick){
 let lastCursorKey=null,osmd=null,disposed=false,renderID=0,original=null,group=-1,firstQuarter=0,lastFollow=-1,activeBarStart=0,activeBarCount=1,followLine=null,full=false,zoom=1,lastQuarter=0,windowStart=0,slideFrom=0,slideTo=0,slideStart=0,slideDuration=780,lastSlideBar=-1,markerA=null,markerB=null,markerElems=[],clickDispose=null,engravedPoints=[];
 const WIDTH=()=>container.clientWidth||900;
 function absoluteTimestamps(entries,bar){
    const vals=entries.map(e=>Number(e.SourceStaffEntry?.VerticalContainerParent?.Timestamp?.RealValue??e.SourceStaffEntry?.AbsoluteTimestamp?.RealValue??e.sourceStaffEntry?.absoluteTimestamp?.realValue)*4).filter(Number.isFinite);
    return bar.start>0 && vals.length>0 && Math.min(...vals)>=bar.start-.001 && (Math.max(...vals)>bar.length+.001||bar.start>bar.length+.001);
   }
 function glyphX(entry){
  const host=container.querySelector('.dr-engraved-score');if(!host)return NaN;
  const rect=host.getBoundingClientRect();
  for(const voice of entry.graphicalVoiceEntries||entry.GraphicalVoiceEntries||[]){
   for(const note of voice.notes||voice.Notes||[]){
    let group=null;try{group=note.getSVGGElement?.();if(!group){const id=note.getSVGId?.();if(id)group=host.querySelector('[id="vf-'+String(id).replace(/["\\]/g,'')+'"]');}}catch(_){}
    const glyph=group?.querySelector?.('.vf-notehead,.vf-rest')||group;
    const b=glyph?.getBoundingClientRect?.();if(b&&b.width>0&&b.height>0)return b.left+b.width/2-rect.left;
   }
  }
  return NaN;
 }

 // Independent adaptation of the Brass OSMD iterator + notehead alignment.
 // One map supplies identical positions to playback, touch and A/B markers.
 function collectEngravedPoints(score,box){
  // V9-44: derive cursor and click positions from the *same measure's* OSMD
  // staff entries, never from the global iterator timestamp. The iterator can
  // be one measure ahead when it crosses a rest-only/implicit measure.
  // Limiting all timestamps to their source bar prevents that offset.
  const rows=osmd?.GraphicSheet?.MeasureList||osmd?.graphic?.measureList||[];
  const ratio=box.offsetWidth?box.getBoundingClientRect().width/box.offsetWidth:1;
  const unit=(osmd?.zoom||1)*10, result=[];
  for(let i=0;i<score.bars.length;i++){
   const bar=score.bars[i],gr=rows[i]?.[0];if(!gr)continue;
   const entries=gr.staffEntries||gr.StaffEntries||[];
   const measureX=Number(gr.PositionAndShape?.AbsolutePosition?.x)*unit||0;
   const staff=gr.staffLines?.[0]||gr.StaffLines?.[0];
   const staffY=Number(staff?.PositionAndShape?.AbsolutePosition?.y);
   const measureY=Number(gr.PositionAndShape?.AbsolutePosition?.y);
   const y=Number.isFinite(staffY)?staffY*unit:(Number.isFinite(measureY)?measureY*unit:0);
   const h=clamp(52*(osmd?.zoom||1),30,62);
   const onsets=(score.onsets||[]).filter(q=>q>=bar.start-.00001&&q<bar.start+bar.length-.00001);
   if(!onsets.length)onsets.push(bar.start);
   // V9-59: First measure: anchor every onset to its actual engraved rest.
   // The first measure also contains the percussion clef and time signature,
   // which cannot be treated as playable glyphs. No invented/offset positions.
   let firstRestXs=[];
   if(i===0 && onsets.length && !bar.notes?.length){
    const hostRect=box.getBoundingClientRect();
    const second=rows[1]?.[0];
    const nextX=Number(second?.PositionAndShape?.AbsolutePosition?.x)*unit;
    const measureWidth=Number(gr.PositionAndShape?.Size?.width)*unit;
    const right=Number.isFinite(nextX)&&nextX>measureX+10?nextX:measureX+Math.max(60,measureWidth||140);
    const restPositions=[];
    // VexFlow attaches 'vf-rest' to the rest's SVG element on OSMD 1.8.x.
    // Inspect the whole rendered SVG, but only keep glyphs in measure 1.
    for(const el of box.querySelectorAll('svg .vf-rest')){
     const r=el.getBoundingClientRect();
     if(r.width<=0||r.height<=0)continue;
     const x=(r.left+r.width*.5-hostRect.left)/Math.max(.001,ratio);
     if(x>measureX+2&&x<right-2&&!restPositions.some(v=>Math.abs(v-x)<1.5))restPositions.push(x);
    }
    firstRestXs=restPositions.sort((a,b)=>a-b);
   }
   const candidates=[];
   for(const entry of entries){
    const pos=entry.PositionAndShape||{};
    const ax=Number(pos.AbsolutePosition?.x),rx=Number(pos.RelativePosition?.x);
    const headX=glyphX(entry);
    const x=Number.isFinite(headX)?headX/Math.max(.001,ratio):Number.isFinite(ax)?ax*unit:Number.isFinite(rx)?measureX+rx*unit:NaN;
    if(!Number.isFinite(x))continue;
    const stamp=entry.SourceStaffEntry?.VerticalContainerParent?.Timestamp??entry.SourceStaffEntry?.AbsoluteTimestamp??entry.sourceStaffEntry?.absoluteTimestamp;
    const t=Number(stamp?.RealValue)*4;
    candidates.push({x,t});
   }
   candidates.sort((a,b)=>a.x-b.x);
   // The XML owns the exact time. Link engraved entries by order within
   // their measure; deduplicate extra voice entries at the same x.
   const unique=[];
   for(const item of candidates)if(!unique.length||Math.abs(unique[unique.length-1].x-item.x)>1)unique.push(item);
   if(unique.length){
    // Determine whether OSMD returned local or absolute quarter timestamps.
    // Select the hypothesis with the fewest disagreements against XML onsets.
    const error=mode=>unique.reduce((sum,item)=>{
     if(!Number.isFinite(item.t))return sum+10;
     const q=mode==='absolute'?item.t:bar.start+item.t;
     return sum+Math.min(...onsets.map(t=>Math.abs(t-q)));
    },0);
    const absolute=error('absolute')+0.0001<error('local');
    const mapped=new Map();
    for(const item of unique){
     if(!Number.isFinite(item.t))continue;
     const q=absolute?item.t:bar.start+item.t;
     const closest=onsets.reduce((a,b)=>Math.abs(b-q)<Math.abs(a-q)?b:a);
     if(Math.abs(q-closest)<.1){const prev=mapped.get(closest);if(!prev||item.x>prev.x)mapped.set(closest,item);}
    }
    // If synthetic/invisible grace notes have introduced a superfluous entry,
    // chronological rank still maps to the XML note/rest onset in THIS bar.
    for(let j=0;j<onsets.length;j++){
     const q=onsets[j];let found=mapped.get(q);
     if(!found){const index=onsets.length===1?Math.max(0,unique.length-1):Math.round(j*(unique.length-1)/(onsets.length-1));found=unique[Math.min(unique.length-1,index)];}
     // The first measure contains the percussion clef and time signature.
     // Only use actual note/rest glyphs; non-note entries can share x=0.
     // If OSMD did not engrave that rest, position the cursor in the beat
     // region (never on top of the time signature), without drawing glyphs.
     const width=Math.max(80,Number(gr.PositionAndShape?.Size?.width)*unit||140);
     const safeStart=measureX+Math.min(width*.48,Math.max(44,width*.25));
     const usable=Math.max(28,width-(safeStart-measureX)-10);
     const svgRestX=firstRestXs.length===onsets.length?firstRestXs[j]:NaN;
     // For measure 1, use engraved rest centers for *each* phách, not a
     // time-signature margin or evenly spaced approximation.
     const visualX=Number.isFinite(svgRestX)?svgRestX:found.x;
     result.push({q,x:visualX,y,h});
    }
   }else{
    const width=Math.max(80,Number(gr.PositionAndShape?.Size?.width)*unit||140);
    for(let j=0;j<onsets.length;j++)result.push({q:onsets[j],x:firstRestXs.length===onsets.length?firstRestXs[j]:measureX+14+width*(j+.5)/onsets.length,y,h});
   }
  }
  return result.sort((a,b)=>a.q-b.q);
 }



 function pointAt(q){
  if(!engravedPoints.length)return null;
  let lo=0,hi=engravedPoints.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(engravedPoints[mid].q<=q+0.0001)lo=mid;else hi=mid-1;}
  return engravedPoints[lo];
 }
 const measuresPerWindow=score=>full?score.bars.length:score.bars.length; // Single uninterrupted percussion staff; native horizontal follow.
 const getMeasures=score=>score.bars||[];
 function excerpt(xml,first,count){
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  const root=doc.documentElement;
  const parts=Array.from(root.children).filter(x=>x.localName==='part');
  const mk=(name,content)=>{const n=doc.createElement(name);if(content!==undefined)n.textContent=content;return n;};
  for(const part of parts){
   const measures=Array.from(part.children).filter(x=>x.localName==='measure');
   if(first>0&&measures[first]){
    const initial=measures.slice(0,first).reverse().find(x=>Array.from(x.children).some(n=>n.localName==='attributes'));
    if(initial){const attrs=Array.from(initial.children).find(x=>x.localName==='attributes');const selected=measures[first];if(attrs&&!Array.from(selected.children).some(n=>n.localName==='attributes'))selected.insertBefore(attrs.cloneNode(true),selected.firstChild);}
   }
   for(let i=measures.length-1;i>=0;i--)if(i<first||i>=first+count)measures[i].remove();
   const selected=Array.from(part.children).filter(x=>x.localName==='measure');
   for(let i=0;i<selected.length;i++){
    const m=selected[i];
    for(const n of Array.from(m.children).filter(x=>x.localName==='print'))n.remove();
    for(const direction of Array.from(m.children).filter(x=>x.localName==='direction')){const types=Array.from(direction.children).filter(x=>x.localName==='direction-type');for(const typ of types){for(const met of Array.from(typ.children).filter(x=>x.localName==='metronome'))met.remove();if(!typ.children.length)typ.remove();}const snd=Array.from(direction.children).filter(x=>x.localName==='sound');for(const el of snd){if(el.hasAttribute('tempo'))el.removeAttribute('tempo');if(!el.attributes.length&&!el.children.length&&!el.textContent.trim())el.remove();}if(!direction.children.length)direction.remove();}
    for(const st of Array.from(m.getElementsByTagName('measure-style'))){for(const mr of Array.from(st.getElementsByTagName('multiple-rest')))mr.remove();}
    // Preserve notes/rests; staff layout alone may be normalized to five lines.
    if(i===0){
     let attrs=Array.from(m.children).find(n=>n.localName==='attributes');
     if(!attrs){attrs=mk('attributes');m.insertBefore(attrs,m.firstChild);}
     let details=Array.from(attrs.children).find(n=>n.localName==='staff-details');
     if(!details){details=mk('staff-details');attrs.appendChild(details);}
     let lines=Array.from(details.children).find(n=>n.localName==='staff-lines');
     if(!lines){lines=mk('staff-lines');details.appendChild(lines);}lines.textContent='5';
     let clef=Array.from(attrs.children).find(n=>n.localName==='clef');
     if(!clef){clef=mk('clef');clef.appendChild(mk('sign','percussion'));attrs.appendChild(clef);}
    }
    // Preserve the original score: do not inject invisible grace notes,
    // synthetic barlines or graphical rest overlays. OSMD owns all glyphs.

   }
  }
  return new XMLSerializer().serializeToString(doc);
 }
 async function paint(score,first,count){
  const id=++renderID;if(clickDispose){clickDispose();clickDispose=null;}markerElems=[];engravedPoints=[];container.innerHTML='<div class="dr-engraving-wait">Đang khắc một khuông nhạc MusicXML…</div>';
  try{
   await loadOSMD();if(disposed||id!==renderID)return;
   const O=window.opensheetmusicdisplay.OpenSheetMusicDisplay;container.innerHTML='';
   const label=document.createElement('div');label.className='dr-score-label';label.textContent=full?'TỔNG PHỔ · '+score.bars.length+' ô nhịp':'Ô nhịp '+(first+1)+' – '+Math.min(first+count,score.bars.length);container.appendChild(label);
   const box=document.createElement('div');box.className='dr-engraved-score';if(!full){box.style.width=Math.max(WIDTH(),Math.min(30000,score.bars.length*175+120))+'px';box.style.maxWidth='none';box.style.overflow='visible';}container.appendChild(box);
   const next=new O(box,{autoResize:false,backend:'svg',drawTitle:false,drawSubtitle:false,drawComposer:false,drawPartNames:false,drawMeasureNumbers:true,followCursor:false,newSystemFromXML:false,newPageFromXML:false,stretchLastSystemLine:false,drawingParameters:'compact',renderSingleHorizontalStaffline:!full,autoGenerateMultipleRestMeasuresFromRestMeasures:false});
   // Set rules before import so the first bar's four rests remain four discrete notes.
   next.EngravingRules.RenderMultipleRestMeasures=false;
   next.EngravingRules.AutoGenerateMultipleRestMeasuresFromRestMeasures=false;
   await next.load(excerpt(score.xml,first,count));if(disposed||id!==renderID)return;
   next.zoom=(full?Math.min(1,Math.max(.5,(WIDTH()-64)/800)):(WIDTH()<520?.62:WIDTH()<850?.72:.82))*zoom;
   // Do not engrave the complete score: only one short moving window of measures.
   // Wide page format prevents the XML's printed page/system breaks from creating extra rows.
   try{next.setPageFormat(full?'A4':'Endless');}catch(_){}
   try{
    if(!full)next.EngravingRules.PageWidth=Math.max(120,Math.ceil((score.bars.length*175+120)/(10*next.zoom))+80);
    // OSMD versions use different names for the same feature.
    next.EngravingRules.RenderMultipleRestMeasures=false;
    next.EngravingRules.AutoGenerateMultipleRestMeasures=false;
    // Actual OSMD 1.8.x option: never merge adjacent rest-only bars.
    next.EngravingRules.AutoGenerateMultipleRestMeasuresFromRestMeasures=false;
    next.EngravingRules.AutoGenerateMultiRestMeasures=false;
    next.EngravingRules.RenderRests=true;
    // V9-57: slightly shorter balanced stems; preserve MusicXML note values.
    next.EngravingRules.IdealStemLength=2.05;
    next.EngravingRules.StemMaxLength=3.05;
    next.EngravingRules.StemMinLength=1.8;
   }catch(_){}
   await next.render();if(disposed||id!==renderID)return;
   osmd=next;engravedPoints=collectEngravedPoints(score,box);
   // Render the source MusicXML with OSMD only. No extra SVG notes/rests.
   // V9-48: center the actual five staff lines in the lesson viewport.
   // No fixed margin: SVG engraving has different upper whitespace per score.
   if(!full&&engravedPoints.length){
    const first=engravedPoints[0];
    const outer=container.getBoundingClientRect(),inner=box.getBoundingClientRect();
    const viewCenter=outer.top+container.clientHeight/2;
    const staffCenter=inner.top+first.y+first.h/2;
    const shift=clamp(viewCenter-staffCenter,-72,72);
    box.style.transform='translateY('+shift.toFixed(2)+'px)';
   }
   lastCursorKey=null;slideFrom=slideTo=container.scrollLeft;slideStart=0;lastSlideBar=-1;firstQuarter=score.bars[first]?.start||0;activeBarStart=first;activeBarCount=count;lastFollow=-1;
   // Independent visible playhead: does not depend on OSMD's iterator implementation.
   box.style.position='relative';followLine=document.createElement('div');followLine.className='dr-score-follow-line';box.appendChild(followLine);followLine.style.display='block';followLine.style.visibility='visible';followLine.style.opacity='1';
   // Source events include RESTS and notes, so choosing an empty beat is valid.
   function onsetAtX(barIndex,mouseX){
    const gr=(osmd?.GraphicSheet?.MeasureList||osmd?.graphic?.measureList||[])[barIndex]?.[0];
    if(!gr)return null;
    const bar=score.bars[barIndex],scale=(osmd?.zoom||1)*10;
    const entries=gr.staffEntries||gr.StaffEntries||[];
    const absTimes=absoluteTimestamps(entries,bar);
    const onsetGrid=(score.onsets||[]).filter(q=>q>=bar.start-.0001&&q<bar.start+bar.length-.0001);
    const list=[];
    for(const [j,entry] of entries.entries()){
     const ps=entry.PositionAndShape;
     const absX=Number(ps?.AbsolutePosition?.x),relX=Number(ps?.RelativePosition?.x);
     const svgX=glyphX(entry);
     const mx=Number(gr.PositionAndShape?.AbsolutePosition?.x)*scale;
     const x=Number.isFinite(svgX)?svgX:Number.isFinite(absX)?absX*scale:Number.isFinite(relX)?mx+relX*scale:NaN;
     if(!Number.isFinite(x))continue;
     const stamp=entry.SourceStaffEntry?.VerticalContainerParent?.Timestamp?.RealValue??entry.SourceStaffEntry?.AbsoluteTimestamp?.RealValue??entry.sourceStaffEntry?.absoluteTimestamp?.realValue;
     const value=Number(stamp)*4;
     // If timestamp is not available use sorted engraving order and exact XML onsets.
     const q=Number.isFinite(value)?(absTimes?value:bar.start+value):onsetGrid[Math.min(j,onsetGrid.length-1)];
     if(Number.isFinite(q)&&q>=bar.start-.001&&q<=bar.start+bar.length+.001)list.push({x,q});
    }
    list.sort((a,b)=>a.x-b.x);
    if(!list.length)return null;
    return list.reduce((best,item)=>Math.abs(item.x-mouseX)<Math.abs(best.x-mouseX)?item:best);
   }
   function hitPoint(ev){
    if(disposed||typeof onSelect!=='function')return;
    const r=box.getBoundingClientRect(),scale=box.offsetWidth?r.width/box.offsetWidth:1;
    const px=(ev.clientX-r.left)/Math.max(.01,scale),py=(ev.clientY-r.top)/Math.max(.01,scale);
    // The same engraved time-position table drives click and playback.
    if(engravedPoints.length){
     let best=null,dist=Infinity;
     for(const p of engravedPoints){
      const dy=Math.max(0,Math.abs(py-(p.y+p.h*.48))-Math.max(12,p.h*.6));
      const d=Math.pow(p.x-px,2)+Math.pow(dy*3,2);
      if(d<dist){best=p;dist=d;}
     }
     if(best){slideStart=0;updateLine(score,best.q,true);onSelect(best.q);return;}
    }
    // Fallback for malformed XML whose cursor iterator yields no entries.
    const measures=osmd?.GraphicSheet?.MeasureList||[];
    let best=null,dist=Infinity;
    for(let i=0;i<score.bars.length;i++){
     const g=measures[i]?.[0];if(!g)continue;
     const ps=g.PositionAndShape,sc=(osmd?.zoom||1)*10;
     const x=Number(ps?.AbsolutePosition?.x)*sc,y=Number(ps?.AbsolutePosition?.y)*sc,w=Number(ps?.Size?.width)*sc;
     const d=Math.pow(Math.max(0,x-px,px-x-w),2)+Math.pow(y-py,2)*5;
     if(Number.isFinite(d)&&d<dist){dist=d;best={i,x,w};}
    }
    if(best){const bar=score.bars[best.i],q=bar.start+bar.length*clamp((px-best.x)/Math.max(1,best.w),0,1);slideStart=0;updateLine(score,q,true);onSelect(q);}
   }
   const pointerDown=ev=>{if(ev.button!==0&&ev.pointerType==='mouse')return;const sx=ev.clientX,sy=ev.clientY;const up=upEv=>{window.removeEventListener('pointerup',up);if(Math.hypot(upEv.clientX-sx,upEv.clientY-sy)<9)hitPoint({clientX:sx,clientY:sy});};window.addEventListener('pointerup',up,{once:true});};
   box.addEventListener('pointerdown',pointerDown);clickDispose=()=>box.removeEventListener('pointerdown',pointerDown);
   updateLine(score,lastQuarter);setMarkers(markerA,markerB);
   // Preserve the chosen position when switching from full sheet back to lesson view.
   if(!full&&lastQuarter>.01&&followLine){
    const localX=Number.parseFloat(followLine.style.left)||0;
    container.scrollLeft=Math.max(0,Math.min(container.scrollWidth-container.clientWidth,localX-container.clientWidth*.26));
    slideStart=0;
   }
   try{osmd.cursor?.hide();}catch(_){}
   report(full?'Tổng phổ A4 · '+score.bars.length+' ô nhịp':'Một dòng nhạc · ô '+(first+1)+'–'+Math.min(first+count,score.bars.length));
  }catch(err){if(disposed||id!==renderID)return;container.innerHTML='<div class="dr-engraving-error">'+String(err.message).replace(/[<>&]/g,'')+'</div>';report(err.message);}
 }
 // Full-score layout may scroll the fixed module wrapper rather than the score itself.
 function fullScrollHost(){
  if(container.scrollHeight>container.clientHeight+24)return container;
  return container.closest('.tnm-drum.dr-sheet-mode')||container;
 }
 function updateLine(score,quarter,noScroll=false){
  if(!followLine||!osmd)return;
  const svg=container.querySelector('.dr-engraved-score svg');if(!svg)return;
  const bounds=svg.getBoundingClientRect();const w=bounds.width||800;
  const graphics=osmd.GraphicSheet?.MeasureList||osmd.graphic?.measureList||[];
  const scale=(osmd.zoom||1)*10;
  const exact=pointAt(quarter);
  if(exact){
   if(lastCursorKey===exact.q && !slideStart && !full)return;
   lastCursorKey=exact.q;
   const svgWidth=container.querySelector('.dr-engraved-score svg')?.getBoundingClientRect().width||0;
   followLine.style.left=Math.max(0,exact.x)+'px';
   followLine.style.top=Math.max(0,exact.y-3)+'px';
   const staffHeight=Math.max(30,Math.min(62,exact.h||50));
   followLine.style.height=staffHeight+'px';
   followLine.style.setProperty('--dr-cursor-staff-height',staffHeight+'px');
   followLine.style.display='block';followLine.style.visibility='visible';followLine.style.opacity='1';
   // Preserve smooth scrolling policy without interpolating the cursor itself.
   if(!full&&!noScroll){
    const visible=container.clientWidth||800,maxScroll=Math.max(0,container.scrollWidth-visible);
    const rectX=exact.x-container.scrollLeft,now=performance.now();
    const idx=score.bars.findIndex(b=>quarter<b.start+b.length);
    const bar=score.bars[Math.max(0,idx)]||score.bars[0];
    const next=pointAt(Math.min(score.total,bar.start+bar.length));
    const oneBar=Math.max(85,Math.min(240,next?next.x-exact.x:visible*.2));
    const atEnd=idx>=score.bars.length-2;
    if(slideStart){const t=clamp((now-slideStart)/slideDuration,0,1);container.scrollLeft=slideFrom+(slideTo-slideFrom)*(t*t*(3-2*t));if(t>=1){slideStart=0;container.scrollLeft=slideTo;}}
    else if(!atEnd&&rectX>=visible-oneBar-16&&exact.x<container.scrollWidth-visible*.5){
     const target=clamp(exact.x-oneBar-26,0,maxScroll);
     if(target>container.scrollLeft+16){slideFrom=container.scrollLeft;slideTo=target;slideDuration=clamp((target-slideFrom)*1.3,530,1050);slideStart=now;}
    }
   }else{
    const scroller=fullScrollHost();
    const r=followLine.getBoundingClientRect(),v=scroller.getBoundingClientRect();
    if(r.top<v.top+34||r.top>v.top+scroller.clientHeight*.54){
     const target=scroller.scrollTop+(r.top-v.top)-scroller.clientHeight*.23;
     scroller.scrollTop=Math.max(0,Math.min(scroller.scrollHeight-scroller.clientHeight,target));
    }
   }
   return;
  }

  const onsets=score.onsets||[];
  // Timeline phase stays continuous for audio, but visual cursor holds on each real onset.
  const snapped=onsets.length?onsets[Math.max(0,onsets.findIndex((t,i)=>quarter<t-.00001)-1)]:quarter;
  // findIndex returns -1 past end: select final event instead.
  quarter=(onsets.length&&quarter>=onsets[onsets.length-1])?onsets[onsets.length-1]:(onsets.length?snapped:quarter);
  const rawIndex=score.bars.findIndex(b=>quarter<b.start+b.length);
  const idx=rawIndex<0?score.bars.length-1:rawIndex;
  const active=score.bars[idx]||score.bars[0];
  let x=0,y=0,h=80*(osmd.zoom||1),barLeft=0,barRight=0,barSpan=145;
  const which=full?idx:idx-activeBarStart;
  const graphic=graphics[which]?.[0];
  if(graphic){
   const shape=graphic.PositionAndShape,abs=shape?.AbsolutePosition;
   const sx=Number(abs?.x),sy=Number(abs?.y),sw=Number(shape?.Size?.width);
   const left=Number.isFinite(sx)?sx*scale:0;
   const right=Number.isFinite(sw)?left+sw*scale:left+140;
   const span=Math.max(12,right-left);
   barLeft=left;barRight=right;barSpan=span;
   let points=[];
   const activeEntries=graphic.staffEntries||graphic.StaffEntries||[];
   const absTimes=absoluteTimestamps(activeEntries,active);
   for(const entry of activeEntries){
    const p=entry.PositionAndShape;
    const ex=Number(p?.AbsolutePosition?.x),rx=Number(p?.RelativePosition?.x);
    const gx=glyphX(entry),x0=Number.isFinite(gx)?gx:Number.isFinite(ex)?ex*scale:Number.isFinite(rx)?left+rx*scale:NaN;
    const rt=entry.SourceStaffEntry?.VerticalContainerParent?.Timestamp?.RealValue ??
      entry.SourceStaffEntry?.AbsoluteTimestamp?.RealValue ?? entry.sourceStaffEntry?.absoluteTimestamp?.realValue;
    const ts=Number(rt)*4;
    const q=absTimes?ts:active.start+ts;
    if(Number.isFinite(x0)&&Number.isFinite(q))points.push({q,x:x0});
   }
   points.sort((a,b)=>a.q-b.q||a.x-b.x);
   const local=quarter-active.start;
   const minQ=points[0]?.q??0,maxQ=points[points.length-1]?.q??0;
   const reference=quarter;
   // The playhead must begin at the first musical beat, never at the clef.
   // Absolute staff positions include the clef/key/time-signature margin.
   const firstBeatClearance=idx===0?Math.min(span*.42,Math.max(span*.28,52*(osmd.zoom||.82))):12;
   const firstPlayable=points.length?points[0].x:(idx===0?left+firstBeatClearance:left+Math.min(44,span*.18));
   if(points.length){
    if(reference<=points[0].q)x=firstPlayable;
    else if(reference>=points[points.length-1].q)x=points[points.length-1].x;
    else {const at=points.filter(p=>p.q<=reference+.00001);x=at.length?at[at.length-1].x:points[0].x;}
   }else x=firstPlayable+(right-firstPlayable)*clamp(local/Math.max(.001,active.length),0,1);
   // OSMD staff entry x for the first rest can point to the left edge of its
   // time slot (the beginning of the measure), not the actual engraved rest.
   // Align beat 1 to the glyph area just after the time signature. Fade out
   // this adjustment before beat 2 so later beat timing stays continuous.
   // Exact beat position already comes from the engraved glyph. No visual fudge offset.
   x=Math.max(firstPlayable,x);
   // One straight playhead bounded to the five lines of this staff only.
   const staffLine=graphic.staffLines?.[0]||graphic.StaffLines?.[0]||null;
   const staffY=Number(staffLine?.PositionAndShape?.AbsolutePosition?.y);
   y=Number.isFinite(staffY)?staffY*scale:(Number.isFinite(sy)?Math.max(0,sy*scale):0);
   // Slightly extend beyond the five staff lines, while keeping the cursor
   // within its own staff in full-score mode.
   // Anchor the green line to the current five-line staff. On the full sheet,
   // reduce the top extension slightly; the learning view keeps its original
   // top margin and needs only a short extension below the bottom staff line.
   const staffZoom=osmd.zoom||1;
   h=52*staffZoom;
   y=Math.max(0,y-4*staffZoom);
  }else{
   const k=Math.max(0,which);const n=Math.max(1,full?score.bars.length:activeBarCount);
   barSpan=Math.max(75,w/n);barLeft=k*barSpan;barRight=(k+1)*barSpan;
   x=w*(.07+.86*(k+clamp((quarter-active.start)/Math.max(.1,active.length),0,1))/n);
   if(idx===0)x=Math.max(x,65);
  }
  // Keep the playhead in the same coordinate space as OSMD's rendered SVG.
  // SVG may be scaled by CSS; correct graphical coordinates to actual pixel width.
  const svgBox=svg.getBoundingClientRect();
  const svgViewWidth=svg.viewBox?.baseVal?.width||svgBox.width||w;
  const graphicWidth=svgBox.width||w;
  const visualScale=graphicWidth/Math.max(1,svgViewWidth);
  // When the OSMD graph uses another page-unit scale, its x may exceed the SVG width.
  // Use DOM geometry for positioning where possible.
  const actualX=clamp(x,0,graphicWidth-3);
  const actualY=Math.max(0,y);
  followLine.style.left=actualX+'px';
  followLine.style.top=actualY+'px';
  // Proportional in both modes: about one staff height plus a short extension
  // at either end. Never use a fixed 204px line, which spills below the staff.
  const cursorHeight=Math.max(30,Math.min(62,h));
  followLine.style.setProperty('--dr-cursor-staff-height',cursorHeight+'px');
  followLine.style.height=cursorHeight+'px';
  followLine.style.display='block';followLine.style.visibility='visible';followLine.style.opacity='1';
  if(!full){
   // Let the cursor travel with the music. Slide only when approximately one
   // measure remains visible on the right. Never slide again near the ending.
   const visible=container.clientWidth||800;
   const maxScroll=Math.max(0,container.scrollWidth-visible);
   const remainingEnd=w-(container.scrollLeft+visible);
   const oneBar=clamp(barSpan,85,Math.min(230,visible*.4));
   const currentScreenX=x-container.scrollLeft;
   const atEnd=(idx>=score.bars.length-2)||(w-x<=visible*.78);
   const now=performance.now();
   if(slideStart){
    const t=clamp((now-slideStart)/slideDuration,0,1);
    const eased=t*t*(3-2*t); // smoothstep; no snap or overshoot
    container.scrollLeft=slideFrom+(slideTo-slideFrom)*eased;
    if(t>=1){container.scrollLeft=slideTo;slideStart=0;}
   }else if(!atEnd&&remainingEnd>oneBar*1.3&&currentScreenX>=visible-oneBar-16&&idx!==lastSlideBar){
    const target=clamp(x-oneBar-26,0,maxScroll);
    if(target>container.scrollLeft+16){
     slideFrom=container.scrollLeft;slideTo=target;slideDuration=clamp((target-slideFrom)*1.3,530,1050);
     slideStart=now;lastSlideBar=idx;
    }
   }
  }
  if(full){
   // Keep the green cursor within the visible score area without jumping by bar.
   const outer=fullScrollHost();
   const rect=followLine.getBoundingClientRect(),parent=outer.getBoundingClientRect();
   if(rect.top<parent.top+36||rect.top>parent.top+outer.clientHeight*.54){
    const target=outer.scrollTop+(rect.top-parent.top)-outer.clientHeight*.23;
    outer.scrollTop=Math.max(0,Math.min(outer.scrollHeight-outer.clientHeight,target));
   }
  }
 }
 function setMarkers(a,b){markerA=a;markerB=b;markerElems.forEach(n=>n.remove());markerElems=[];
  if(!original||!osmd)return;
  const box=container.querySelector('.dr-engraved-score');if(!box)return;
  const graphics=osmd.GraphicSheet?.MeasureList||osmd.graphic?.measureList||[];
  for(const [name,q] of [['a',a],['b',b]]){
   if(q===null||q===undefined)continue;
   const pt=pointAt(q);if(!pt)continue;
   const m=document.createElement('span');m.className='dr-ab-mark';m.dataset.marker=name;m.textContent=name.toUpperCase();
   m.style.left=pt.x+'px';m.style.top=Math.max(0,pt.y-19)+'px';
   if(typeof onMarkerClick==='function'){
    m.addEventListener('pointerdown',ev=>ev.stopPropagation());
    m.addEventListener('click',ev=>{ev.stopPropagation();onMarkerClick(name);});
   }
   box.appendChild(m);markerElems.push(m);
  }
 }
 function show(score){original=score;group=-1;windowStart=0;slideStart=0;lastSlideBar=-1;container.scrollLeft=0;osmd=null;follow(score,0);}
 function follow(score,quarter,forceReveal=false){
  const discontinuity=forceReveal || (Number.isFinite(lastQuarter)&&quarter<lastQuarter-.15) || (Number.isFinite(lastQuarter)&&quarter>lastQuarter+8);
  lastQuarter=quarter;
  if(discontinuity){slideStart=0;slideFrom=slideTo=0;lastSlideBar=-1;lastCursorKey=null;}
  if(quarter<=.0001&&!full){slideStart=0;lastSlideBar=-1;container.scrollLeft=0;}
  if(disposed||!score?.bars?.length)return;
  const start=0,count=score.bars.length;
  if(start!==group||score!==original){group=start;original=score;paint(score,start,count);return;}
  if(!osmd)return;
  updateLine(score,quarter);
  // A repeat or jump is a discontinuity in the printed score. Reveal that bar
  // immediately instead of retaining the old horizontal viewport.
  if(discontinuity&&followLine){
   const left=Number.parseFloat(followLine.style.left)||0;
   if(!full){
    container.scrollLeft=clamp(left-container.clientWidth*.24,0,Math.max(0,container.scrollWidth-container.clientWidth));
   }else{
    const scroller=fullScrollHost();
    const r=followLine.getBoundingClientRect(),outer=scroller.getBoundingClientRect();
    if(r.top<outer.top+36||r.top>outer.top+scroller.clientHeight*.54){
     const target=scroller.scrollTop+(r.top-outer.top)-scroller.clientHeight*.23;
     scroller.scrollTop=Math.max(0,Math.min(scroller.scrollHeight-scroller.clientHeight,target));
    }
   }
  }
  try{osmd.cursor?.hide();}catch(_){}
 }
 function setFull(mode,score){lastCursorKey=null;full=!!mode;slideStart=0;lastSlideBar=-1;group=-1;osmd=null;followLine=null;engravedPoints=[];if(score){original=score;windowStart=0;follow(score,lastQuarter);}}
 function zoomBy(mult){lastCursorKey=null;zoom=Math.max(.42,Math.min(1.9,zoom*mult));const label=document.querySelector('.tnm-drum .dr-zoom-level');if(label)label.textContent=Math.round(zoom*100)+'%';if(original){group=-1;paint(original,full?0:activeBarStart,original.bars.length);group=0;}}
 function zoomReset(){zoom=1;zoomBy(1);}
 return {show,follow,setFull,zoomBy,zoomReset,setMarkers,dispose(){if(clickDispose){clickDispose();clickDispose=null;}disposed=true;renderID++;try{osmd?.cursor?.hide();}catch(_){}osmd=null;container.innerHTML='';}};
}
window.TNMDrumScoreV5={parse,example,createViewer};
})();
