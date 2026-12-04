/* TNM module: Nội dung bài học. Independent render layer; stable key = lesson. */
(function(){'use strict';
 const key="lesson";
 // V3-71: non-destructive, vertical chord inference from all pitched parts and voices.
 // These are pedagogical suggestions, not guaranteed scholarly harmonic analysis.
 const chords={
  transform(source,level){
   if(!['basic','advanced'].includes(level)||!source||typeof DOMParser==='undefined')return source;
   try{
    const doc=new DOMParser().parseFromString(source,'application/xml');
    if(doc.querySelector('parsererror'))return source;
    const score=doc.documentElement;if(score.localName!=='score-partwise')return source;
    const parts=[...score.children].filter(x=>x.localName==='part');if(!parts.length)return source;
    // Advanced: preserve the composer's original harmonies exactly when present.
    // Basic: ignore original chord symbols and infer ONLY tonic/subdominant/dominant.
    const hasHarmony=parts.some(p=>[...p.getElementsByTagName('*')].some(n=>n.localName==='harmony' && [...n.children].some(c=>c.localName==='root'||c.localName==='function')));
    if(level==='advanced' && hasHarmony){
     // MuseScore can export chord symbols on a separate staff/part. OSMD's
     // selected melody staff must still show those original chord symbols.
     const primary=parts[0];
     const primaryMeasures=[...primary.children].filter(n=>n.localName==='measure');
     const valid=h=>[...h.children].some(c=>c.localName==='root'||c.localName==='function');
     const others=parts.slice(1);
     primaryMeasures.forEach((measure,i)=>{
      const existing=[...measure.children].filter(n=>n.localName==='harmony'&&valid(n));
      const sources=others.flatMap(part=>{
       const ms=[...part.children].filter(n=>n.localName==='measure');
       const match=ms.find(m=>m.getAttribute('number')===measure.getAttribute('number'))||ms[i];
       return match?[...match.children].filter(n=>n.localName==='harmony'&&valid(n)):[];
      });
      if(!sources.length)return;
      // If this measure already contains composer harmonies, never replace them.
      if(existing.length)return;
      const firstNote=[...measure.children].find(n=>n.localName==='note');
      sources.forEach(h=>measure.insertBefore(doc.importNode(h,true),firstNote||null));
     });
     return new XMLSerializer().serializeToString(doc);
    }
    if(level==='basic')parts.forEach(p=>p.querySelectorAll('harmony').forEach(h=>h.remove()));
    const children=(el,n)=>[...el?.children||[]].filter(x=>x.localName===n);
    const child=(el,n)=>children(el,n)[0]||null;
    const val=(el,n)=>child(el,n)?.textContent?.trim()||'';
    const steps={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
    const sharp=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    const flat=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
    const first=parts[0],measures=children(first,'measure');
    // Read the actual written key, not a fixed C-major default from the first part.
    // MusicXML often omits <mode>; in that case distinguish relative major/minor
    // using the ending, melody and bass. Do not claim an absolute key if ambiguous.
    const keyNodes=parts.flatMap(p=>children(p,'measure').flatMap(m=>children(m,'attributes').flatMap(a=>children(a,'key'))));
    const keyNode=keyNodes.find(k=>val(k,'fifths')!=='')||keyNodes[0]||null;
    const fifths=Math.max(-7,Math.min(7,Number(val(keyNode,'fifths'))||0));
    const declaredMode=val(keyNode,'mode').toLowerCase();
    const keyMajor=((7*fifths%12)+12)%12;
    const keyMinor=(keyMajor+9)%12;
    const pitchEvidence=[];
    parts.forEach((part,pi)=>{
     const pm=children(part,'measure');
     pm.forEach((m,mi)=>{
      for(const n of children(m,'note')){
       if(child(n,'rest')||child(n,'grace')||child(n,'chord'))continue;
       const pitch=child(n,'pitch'),step=val(pitch,'step'),oct=Number(val(pitch,'octave'));
       if(!(step in steps)||!Number.isFinite(oct)||!pitch)continue;
       const midi=(oct+1)*12+steps[step]+(Number(val(pitch,'alter'))||0);
       pitchEvidence.push({pc:((midi%12)+12)%12,midi,mi,pi,dur:Number(val(n,'duration'))||1});
      }
     });
    });
    const majorScale=[0,2,4,5,7,9,11],minorScale=[0,2,3,5,7,8,10];
    const lastMeasure=measures.length-1;
    const keyScore=(root,isMinor)=>{
     const scale=isMinor?minorScale:majorScale;
     let score=0;
     for(const n of pitchEvidence){
      const rel=(n.pc-root+12)%12,weight=Math.min(4,Math.max(.5,n.dur));
      score+=weight*(scale.includes(rel)?.35:-1.1);
      if(rel===0)score+=weight*.55;
      if(rel===7)score+=weight*.12;
      if(n.mi>=lastMeasure-1&&rel===0)score+=weight*1.3;
      if(n.mi>=lastMeasure-1&&rel===7)score+=weight*.3;
      if(isMinor&&rel===11)score+=weight*.55; // harmonic minor leading tone
     }
     const ending=pitchEvidence.filter(n=>n.mi===lastMeasure);
     if(ending.length){
      const bass=ending.reduce((a,b)=>a.midi<b.midi?a:b);
      if(bass.pc===root)score+=5;
      const melody=ending.filter(n=>n.pi===0).at(-1)||ending.at(-1);
      if(melody.pc===root)score+=4;
     }
     return score;
    };
    const minor=declaredMode.includes('minor')?true:declaredMode.includes('major')?false:
     (pitchEvidence.length>=4 && keyScore(keyMinor,true)>keyScore(keyMajor,false)+2);
    const tonic=minor?keyMinor:keyMajor;
    const scale=minor?minorScale:majorScale;
    const mk=(degree,q,fun)=>{
     const pc=(tonic+degree+120)%12;
     const ints={major:[0,4,7],minor:[0,3,7],diminished:[0,3,6],dominant:[0,4,7,10],maj7:[0,4,7,11],min7:[0,3,7,10],dim7:[0,3,6,9],halfDim:[0,3,6,10]};
     return {pc,q,fun,pcs:ints[q].map(i=>(pc+i)%12)};
    };
    const defs=minor?[mk(0,'minor','T'),mk(5,'minor','S'),mk(7,'major','D'),mk(7,'dominant','D')]:[mk(0,'major','T'),mk(5,'major','S'),mk(7,'major','D'),mk(7,'dominant','D')];
    if(level==='advanced'){
     if(minor)defs.push(mk(3,'maj7','T'),mk(8,'maj7','S'),mk(10,'dominant','D'),mk(2,'diminished','S'),mk(3,'major','T'),mk(8,'major','S'),mk(10,'major','D'),mk(0,'min7','T'),mk(5,'min7','S'),mk(2,'halfDim','S'),mk(7,'minor','D'));
     else defs.push(mk(7,'dominant','D'),mk(4,'min7','T'),mk(9,'minor','T'),mk(2,'minor','S'),mk(4,'minor','T'),mk(9,'minor','T'),mk(11,'diminished','D'),mk(0,'maj7','T'),mk(5,'maj7','S'),mk(2,'min7','S'),mk(9,'min7','T'),mk(11,'halfDim','D'));
    }
    // Derive a time grid using MusicXML duration/backup/forward, in each part independently.
    // Chord notes share the preceding note's onset; multiple staves/voices are included.
    const all=[];
    parts.forEach((part,pi)=>{
     let divisions=1;
     children(part,'measure').forEach((m,mi)=>{
      let t=0,lastOnset=0;
      const events=[];
      for(const n of m.children){
       if(n.localName==='attributes'){const d=Number(val(n,'divisions'));if(d>0)divisions=d;continue;}
       if(n.localName==='backup'){t-=Number(val(n,'duration'))||0;continue;}
       if(n.localName==='forward'){t+=Number(val(n,'duration'))||0;continue;}
       if(n.localName!=='note')continue;
       const isChord=!!child(n,'chord'),duration=Math.max(0,Number(val(n,'duration'))||0);
       const onset=isChord?lastOnset:t;
       const pitch=child(n,'pitch');
       if(pitch){
        const s=val(pitch,'step'),oct=Number(val(pitch,'octave'));
        if(s in steps&&Number.isFinite(oct)){
         const midi=(oct+1)*12+steps[s]+(Number(val(pitch,'alter'))||0);
         events.push({mi,onset:onset/divisions,duration:Math.max(.125,duration/divisions),midi,pc:((midi%12)+12)%12,part:pi,staff:val(n,'staff')});
        }
       }
       if(!isChord){lastOnset=t;t+=duration;}
      }
      all.push(...events);
     });
    });
    if(!all.length)return level==='basic'?new XMLSerializer().serializeToString(doc):source;
    // Form a per-measure onset grid (measure start plus strong beats, if present).
    const grouped=measures.map((m,mi)=>{
     const notes=all.filter(e=>e.mi===mi);
     if(!notes.length)return null;
     const minMidi=Math.min(...notes.map(n=>n.midi));
     const maxTime=Math.max(...notes.map(e=>e.onset+e.duration));
     const strong=[0];
     if(level==='advanced'&&maxTime>=3.5){
      const mid=Math.floor(maxTime/2);if(mid>=1.5)strong.push(mid);
     }
     const slots=strong.map(t=>{
      const active=notes.filter(n=>n.onset<=t+.1&&n.onset+n.duration>t+.1);
      const nearby=notes.filter(n=>n.onset>=t-.01&&n.onset<t+1.01);
      const sounding=active.length?active:nearby;
      if(!sounding.length)return null;
      const bass=Math.min(...sounding.map(n=>n.midi));
      const weight=new Array(12).fill(0);
      for(const n of sounding){
       const bassRole=n.midi===bass?3.2:n.midi<=minMidi+12?1.8:1;
       weight[n.pc]+=bassRole*Math.min(2,Math.max(.5,n.duration));
      }
      const totals=defs.map(d=>{
       let hit=0,miss=0;
       weight.forEach((w,pc)=>{if(d.pcs.includes(pc))hit+=w;else miss+=w;});
       const bassMatch=bass%12===d.pc?3.5:d.pcs.includes(bass%12)?1.1:-1.2;
       return hit*1.3-miss*.85+bassMatch+(d.fun==='T'?.12:0);
      });
      return {measure:m,t,totals,bass};
     }).filter(Boolean);
     return slots;
    });
    const slots=grouped.flatMap(x=>x||[]);if(!slots.length)return source;
    // Global sequence scoring: prefer cadences and avoid gratuitous harmonic changes.
    const dp=[],back=[];
    slots.forEach((slot,i)=>{
     const row=[],prev=[];
     defs.forEach((d,j)=>{
      let best=-Infinity,prevIdx=0;
      defs.forEach((old,k)=>{
       const transition=old.pc===d.pc?.65:-.48;
       const functionMove=(old.fun==='S'&&d.fun==='D'?.75:0)+(old.fun==='D'&&d.fun==='T'?1.05:0);
       const v=(i?dp[i-1][k]:0)+transition+functionMove;
       if(v>best){best=v;prevIdx=k;}
      });
      row.push(best+slot.totals[j]);prev.push(prevIdx);
     });dp.push(row);back.push(prev);
    });
    let idx=dp.at(-1).indexOf(Math.max(...dp.at(-1)));
    const selected=new Array(slots.length);
    for(let i=slots.length-1;i>=0;i--){selected[i]=idx;idx=back[i][idx];}
    const ns=score.namespaceURI;
    const add=(parent,tag,text)=>{const n=doc.createElementNS(ns,tag);if(text!==undefined)n.textContent=text;parent.appendChild(n);return n;};
    // Only the temporary display document is modified. Put harmony at the correct
    // chronological position in the first part, using offset (in divisions) for beats.
    let lastSymbol='';
    let insertDivisions=1;
    const divByMeasure=measures.map(m=>{const d=Number(m.querySelector('attributes > divisions')?.textContent);if(d>0)insertDivisions=d;return insertDivisions;});
    // No original harmonies exist here; do not remove any original score objects.
    slots.forEach((slot,i)=>{
     const d=defs[selected[i]],symbol=d.pc+'|'+d.q;
     if(i && lastSymbol===symbol)return; // Avoid reprinting unchanged harmony in following measures as well
     lastSymbol=symbol;
     const measure=slot.measure;
     const rootNote=(fifths<0?flat:sharp)[d.pc];
     const matched=/^([A-G])([#b]?)$/.exec(rootNote);
     const harmony=doc.createElementNS(ns,'harmony');
     harmony.setAttribute('color','#c81925');harmony.setAttribute('font-style','italic');
     const r=add(harmony,'root');add(r,'root-step',matched[1]);
     if(matched[2])add(r,'root-alter',matched[2]==='#'?'1':'-1');
     const k=add(harmony,'kind',({major:'major',minor:'minor',diminished:'diminished',dominant:'dominant',maj7:'major-seventh',min7:'minor-seventh',dim7:'diminished-seventh',halfDim:'half-diminished'})[d.q]);
     k.setAttribute('text',({major:'',minor:'m',diminished:'dim',dominant:'7',maj7:'maj7',min7:'m7',dim7:'dim7',halfDim:'m7♭5'})[d.q]);
     k.setAttribute('color','#c81925');k.setAttribute('font-style','italic');
     // Attach inferred harmony to the note at its actual musical onset.
     // Inserting before the first note AND applying a measure-wide offset makes
     // mid-bar chord labels crowd the tonic in some OSMD/VexFlow versions.
     const div=divByMeasure[measures.indexOf(measure)]||1;
     const beat=Math.round(slot.t*div);
     let pos=0,lastPos=0,anchor=null;
     for(const el of measure.children){
      if(el.localName==='backup'){pos-=Number(val(el,'duration'))||0;continue;}
      if(el.localName==='forward'){pos+=Number(val(el,'duration'))||0;continue;}
      if(el.localName!=='note')continue;
      const isChord=!!child(el,'chord');
      const onset=isChord?lastPos:pos;
      if(!isChord && onset>=beat-1 && (onset===beat||!anchor)){
       anchor=el;
       if(onset===beat)break;
      }
      if(!isChord){lastPos=pos;pos+=Number(val(el,'duration'))||0;}
     }
     if(anchor){
      // Insert directly at the intended note; no relative offset needed.
      measure.insertBefore(harmony,anchor);
     }else{
      // Non-note beat: retain the offset as a measured fallback.
      if(beat>0)add(harmony,'offset',String(beat));
      const firstNote=children(measure,'note')[0];
      measure.insertBefore(harmony,firstNote||null);
     }
    });
    return new XMLSerializer().serializeToString(doc);
   }catch(err){console.warn('[TNM harmony] analysis failed',err);return source;}
  }
 };
 // Staff selection is independent of the instrument name (piano, voice, organ, etc.).
 // The host's MusicXML renderer should call this for every score reload.
 const staffSelection={
  inspect(source){
   try{
    const doc=new DOMParser().parseFromString(source,'application/xml');
    if(doc.querySelector('parsererror'))return {count:0,staves:[]};
    const parts=[...doc.getElementsByTagName('*')].filter(n=>n.localName==='part'&&n.parentElement?.localName==='score-partwise');
    const staves=[];
    for(const part of parts){
     const numbers=new Set();
     for(const n of part.getElementsByTagName('*')){
      if(n.localName==='staves'){const k=Number(n.textContent);if(k>0&&k<=16)for(let i=1;i<=k;i++)numbers.add(i);}
      if(n.localName==='staff'&&n.parentElement?.localName==='note'){const k=Number(n.textContent);if(k>0)numbers.add(k);}
     }
     if(!numbers.size)numbers.add(1);
     [...numbers].sort((a,b)=>a-b).forEach(number=>staves.push({partId:part.getAttribute('id'),number}));
    }
    return {count:staves.length,staves};
   }catch(e){return {count:0,staves:[]};}
  },
  visible(source,mode){
   const staves=this.inspect(source).staves;
   if(mode==='right')return staves.slice(0,1);
   if(mode==='left')return staves.slice(1,2).length?staves.slice(1,2):staves.slice(0,1);
   return staves;
  },
  // Call after XML load, apply to OSMD's rules/renderer by partId + staff number.
  // Never delete notes: playback, MIDI, lyrics and synchronization must remain intact.
 };
 window.TNMStaffSelection=staffSelection;
 window.TNMHarmony=chords;
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   /* V3-63 contrast fix. Styles intentionally stay present in fullscreen and when active classes change. */
   const contrastStyle=`<style id="tnm-lesson-contrast-v3-63">/* TNM Lesson V3-63 — clear fixed typography across active/fullscreen modes. */
#mod-lesson .tnm-hand-tabs button,
#mod-lesson .tnm-audio-tabs button,
#mod-lesson .tnm-practice-score-tools button,
#mod-lesson .tnm-practice-score-tools label,
#mod-lesson .tnm-practice-score-tools select,
#mod-lesson .tnm-transport button,
#mod-lesson .tnm-tempo-control,
#mod-lesson .tnm-tempo-control *,
#mod-lesson .tnm-practice-mixer,
#mod-lesson .tnm-practice-mixer *,
#mod-lesson .tnm-independent-player,
#mod-lesson .tnm-independent-player button,
#mod-lesson .tnm-independent-player label,
#mod-lesson .tnm-independent-player span,
.tnm-practice-mixer,.tnm-practice-mixer label,
.tnm-practice-mixer label span,.tnm-practice-mixer label b,
.tnm-practice-mixer .tnm-mixer-title {
 color:#18212d !important; text-shadow:none !important;
 -webkit-text-fill-color:#18212d !important;
}
/* Identical dark labels when a control is on or off. Active state lives in the icon only. */
#mod-lesson .tnm-lyric-toggle,
#mod-lesson .tnm-lyric-toggle.active,
#mod-lesson .tnm-lyric-toggle[aria-pressed="true"],
#mod-lesson .tnm-hand-tabs button,
#mod-lesson .tnm-hand-tabs button.active,
#mod-lesson .tnm-audio-tabs button,
#mod-lesson .tnm-audio-tabs button.active {
 color:#18212d !important;-webkit-text-fill-color:#18212d !important;
 background:#fff !important;border-color:#d1dae3 !important;
}
/* Highlight actual icon elements, never the text or lyrics on the score. */
#mod-lesson .tnm-hand-tabs button.active :is(svg,i,.icon,.tnm-icon,.tnm-transport-icon),
#mod-lesson .tnm-audio-tabs button.active :is(svg,i,.icon,.tnm-icon),
#mod-lesson .tnm-lyric-toggle.active :is(svg,i,.icon,.tnm-icon),
#mod-lesson .tnm-lyric-toggle[aria-pressed="true"] :is(svg,i,.icon,.tnm-icon),
#mod-lesson .tnm-transport button:is(.active,.is-active,[aria-pressed="true"]) :is(svg,i,.tnm-transport-icon) {
 color:#b87700 !important;-webkit-text-fill-color:#b87700 !important;
}
/* Fullscreen desktop may promote score/practice/toolbar outside #mod-lesson. */
:is(:fullscreen,:-webkit-full-screen) :is(.tnm-hand-tabs,.tnm-audio-tabs,.tnm-refine-panel,.tnm-refine-panel .tnm-transport,.tnm-practice-mixer) button,
:is(:fullscreen,:-webkit-full-screen) :is(.tnm-hand-tabs,.tnm-audio-tabs,.tnm-practice-mixer,.tnm-refine-panel) :is(label,span,b,strong,small,.tnm-mixer-title),
.tnm-practice-mixer:fullscreen,.tnm-practice-mixer:-webkit-full-screen {
 color:#18212d !important;-webkit-text-fill-color:#18212d !important;text-shadow:none !important;
}
.tnm-practice-mixer {background:#f5f8fc !important;border:1px solid #cbd5e1;border-radius:12px;}
#mod-lesson .tnm-transport button:focus-visible,#mod-lesson .tnm-lyric-toggle:focus-visible {outline:2px solid #2576ba;outline-offset:2px;}
/* Chord labels rendered by OSMD. Standard dark control text, only icon accented when active. */
/* V3-75: HA buttons retain exact dimensions even when fullscreen styles use flex:1. */
#mod-lesson .tnm-auto-piano-btn,
#mod-lesson .tnm-harmony-btn,
.tnm-refine-panel .tnm-transport > button.tnm-harmony-btn,
.tnm-transport > button.tnm-harmony-btn,
:fullscreen .tnm-transport > button.tnm-harmony-btn,
:-webkit-full-screen .tnm-transport > button.tnm-harmony-btn {
  box-sizing:border-box!important; flex:0 0 68px!important;
  width:68px!important; min-width:68px!important; max-width:68px!important;
  height:48px!important; min-height:48px!important; max-height:48px!important;
  display:inline-flex!important; flex-direction:column!important; align-items:center!important;
  justify-content:center!important; gap:1px!important; padding:3px 1px!important;
  white-space:nowrap!important;text-align:center!important;align-self:flex-start!important;
  background:#fff!important; border:1px solid #d3dae3!important; border-radius:9px!important;
  color:#18212d!important;-webkit-text-fill-color:#18212d!important;
}
#mod-lesson .tnm-harmony-btn.active,
.tnm-refine-panel .tnm-transport > button.tnm-harmony-btn.active,
.tnm-transport > button.tnm-harmony-btn.active,
:fullscreen .tnm-transport > button.tnm-harmony-btn.active,
:-webkit-full-screen .tnm-transport > button.tnm-harmony-btn.active {
  background:#ffebbb!important;border:2px solid #bc8528!important;
  box-shadow:0 0 0 1px rgba(180,117,20,.25)!important;
}
.tnm-harmony-btn .tnm-mode-symbol {font:normal 27px/27px Georgia,serif!important;color:#252525!important;-webkit-text-fill-color:#252525!important;}
.tnm-harmony-btn.active .tnm-mode-symbol {color:#a97613!important;-webkit-text-fill-color:#a97613!important;}
/* Fixed solid musical notes, unaffected by platform fonts or global SVG stroke rules. */
.tnm-transport button.tnm-harmony-btn .tnm-mode-symbol {display:flex!important;align-items:center!important;justify-content:center!important;width:24px!important;height:24px!important;flex:0 0 24px!important;line-height:24px!important;}
.tnm-transport button.tnm-harmony-btn .tnm-mode-symbol svg.tnm-ha-note {width:22px!important;height:22px!important;max-width:22px!important;max-height:22px!important;display:block!important;stroke:none!important;fill:currentColor!important;}
.tnm-transport button.tnm-harmony-btn .tnm-mode-symbol svg.tnm-ha-note path {stroke:none!important;fill:currentColor!important;}
.tnm-transport button.tnm-harmony-btn .tnm-mode-label {display:block!important;white-space:nowrap!important;}
.tnm-harmony-btn.active .tnm-mode-symbol svg {color:#a97613!important;}
.tnm-harmony-btn .tnm-mode-label {font-size:10px!important;line-height:12px!important;font-weight:700!important;color:#18212d!important;-webkit-text-fill-color:#18212d!important;}
.tnm-osmd svg [data-tnm-harmony="1"] {fill:#c81925!important;font-style:italic!important;}
/* V7-2: independently switchable note names, colored green like lyric labels. */
#mod-lesson .tnm-note-names-toggle {color:#18212d!important;-webkit-text-fill-color:#18212d!important;background:#fff!important;border-color:#d1dae3!important;}
#mod-lesson .tnm-note-names-toggle.active .tnm-mode-symbol {color:#168259!important;-webkit-text-fill-color:#168259!important;}
#mod-lesson .tnm-note-names-toggle:focus-visible {outline:2px solid #2576ba;outline-offset:2px;}
#mod-lesson .tnm-osmd svg [data-tnm-note-name="1"] {fill:#168259!important;font-weight:500!important;}
#mod-lesson .tnm-osmd svg .vf-fingering,#mod-lesson .tnm-osmd svg .vf-fingering text {font-size:9px!important;}

</style>`;
   return `<section class="v2-module" id="mod-lesson">${contrastStyle}<div class="tnm-section-title">${no}<div><h3>🎹 Nội dung bài học</h3></div></div><div id="piano-practice"><div class="tnm-practice-topline"><div class="tnm-hand-tabs"><button class="active" data-mode="both">🤲 Hai khuông</button><button data-mode="right">👉 Khuông 1</button><button data-mode="left">👈 Khuông 2</button><button type="button" class="tnm-lyric-toggle active" aria-pressed="true" title="Hiện/ẩn lời hát">📝 Lyric</button><button type="button" class="tnm-note-names-toggle" aria-pressed="false" title="Hiện/ẩn tên nốt nhạc">🎼 Tên nốt</button><button type="button" class="tnm-harmony-btn" data-harmony="basic" aria-pressed="false" title="Hợp âm cơ bản"><svg viewBox="0 0 32 32" width="25" height="25" aria-hidden="true"><path d="M18 5v17a5 5 0 1 1-2-4V9l10-3v6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg> HA cơ bản</button><button type="button" class="tnm-harmony-btn" data-harmony="advanced" aria-pressed="false" title="Hợp âm nâng cao"><svg viewBox="0 0 32 32" width="25" height="25" aria-hidden="true"><path d="M11 5v17a4.5 4.5 0 1 1-2-4V8l8-2v16a4.5 4.5 0 1 1-2-4V5l9-2v16a4.5 4.5 0 1 1-2-4V3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> HA nâng cao</button>${String(d.auto_piano_enabled??'0')==='1'?`<button type="button" class="tnm-auto-piano-btn" aria-pressed="false" title="Tạo hoặc tắt phần đệm Piano tự động"><span class="tnm-mode-symbol" aria-hidden="true">♬</span><span class="tnm-mode-label">Đệm Piano</span></button>`:''}</div>${(d.backing||d.sample)?`<div class="tnm-audio-tabs" aria-label="Nhạc kết hợp">${d.backing?`<button type="button" data-audio="beat">🎵 Beat</button>`:''}${d.sample?`<button type="button" data-audio="demo">🎤 Vocal || Melody</button>`:''}</div>`:''}<div class="tnm-practice-score-tools"><label class="tnm-transpose-tool">Transpose <select class="xml-transpose" aria-label="Transpose bản nhạc"><option value="12">+12</option><option value="11">+11</option><option value="10">+10</option><option value="9">+9</option><option value="8">+8</option><option value="7">+7</option><option value="6">+6</option><option value="5">+5</option><option value="4">+4</option><option value="3">+3</option><option value="2">+2</option><option value="1">+1</option><option value="0" selected>0</option><option value="-1">-1</option><option value="-2">-2</option><option value="-3">-3</option><option value="-4">-4</option><option value="-5">-5</option><option value="-6">-6</option><option value="-7">-7</option><option value="-8">-8</option><option value="-9">-9</option><option value="-10">-10</option><option value="-11">-11</option><option value="-12">-12</option></select></label><button type="button" class="xml-fit" title="Vừa trang">Vừa trang</button><button type="button" class="xml-minus" title="Thu nhỏ">−</button><b class="xml-zoom">100%</b><button type="button" class="xml-plus" title="Phóng to">+</button><button type="button" class="xml-fullscreen" title="Toàn màn hình">⛶ Toàn màn hình</button></div></div><div class="tnm-score-box tnm-practice-score"><div class="tnm-score-copyright-notice is-intro-open"><button type="button" class="tnm-notice-trigger" aria-expanded="true">🛡️ Thông báo:</button><div class="tnm-notice-content"><div>Bản nhạc được số hóa nhằm hỗ trợ học tập, một số chi tiết có thể khác bản gốc.</div><div>Quyền tác giả và các quyền liên quan thuộc về chủ sở hữu hợp pháp. Mọi góp ý hoặc yêu cầu về bản quyền, vui lòng liên hệ: <a href="mailto:joshungdata@gmail.com">joshungdata@gmail.com</a></div></div></div><div class="tnm-osmd"></div></div></div><div class="tnm-refine-panel"><div class="tnm-transport"><button type="button" class="restart" aria-label="Return"><span class="tnm-transport-icon tnm-icon-return"><svg viewBox="0 0 24 24"><path d="M9 6H4v5h2V9.6A7 7 0 1 1 6.4 16H4.2A9 9 0 1 0 9 6Z"/><path d="M4 6h7v2H6v5H4Z"/></svg></span><span>Phát lại</span></button><button type="button" class="play" aria-label="Phát / Dừng"><span class="tnm-transport-icon tnm-icon-playpause"><svg viewBox="0 0 28 24"><path d="M3 5.2v13.6L13.5 12Z"/><rect x="18" y="5.5" width="2.8" height="13" rx="1"/><rect x="23" y="5.5" width="2.8" height="13" rx="1"/></svg></span><span>Phát/Dừng</span></button><button type="button" class="prev"><span class="tnm-transport-icon tnm-icon-prev"><svg viewBox="0 0 24 24"><path d="M5 6h2v12H5zM9 12l10-7v14Z"/></svg></span><span>Lùi</span></button><button type="button" class="next"><span class="tnm-transport-icon tnm-icon-next"><svg viewBox="0 0 24 24"><path d="M17 6h2v12h-2zM15 12 5 5v14Z"/></svg></span><span>Tiến</span></button><button type="button" class="loop-a" aria-label="Chọn điểm A" title="Đặt điểm A tại vị trí nốt đang chọn"><span class="tnm-transport-icon tnm-icon-loop-a">A</span></button><button type="button" class="loop-b" aria-label="Chọn điểm B" title="Đặt điểm B tại vị trí nốt đang chọn"><span class="tnm-transport-icon tnm-icon-loop-b">B</span></button><div class="tnm-metronome-tools"><button type="button" class="tnm-metronome-toggle" aria-pressed="false"><span class="tnm-metronome-svg" aria-hidden="true"><svg viewBox="0 0 32 32" focusable="false"><path d="M11 25h10l-2.2-17h-5.6L11 25Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 27h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M16 10l6-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="22.5" cy="4.5" r="1.5" fill="currentColor"/></svg></span></button><label class="tnm-monkey-toggle"><input type="checkbox" class="tnm-monkey-check"><span class="tnm-monkey-icon">🐒</span></label><label class="tnm-key-sync-toggle tnm-piano-toggle" title="Hiện/ẩn bàn phím ảo và đồng bộ nốt"><input type="checkbox" class="tnm-key-sync-check" aria-label="Hiện/ẩn bàn phím ảo và đồng bộ nốt"><span class="tnm-piano-toggle-icon" aria-hidden="true">🎹</span></label></div><div class="tnm-tempo-control"><div class="tnm-tempo-head"><strong>Tempo</strong></div><input class="tempo" type="range" min="30" max="300" step="1" value="${Math.max(30,Math.min(300,Number(d.tempo)||60))}"><b class="bpm">${Math.max(30,Math.min(300,Number(d.tempo)||60))} BPM</b><small class="tnm-tempo-standard" role="button" tabindex="0" data-standard="${Math.max(30,Math.min(300,Number(d.tempo)||60))}" title="Nhấn để về Tempo mặc định">Tempo mặc định: ${Math.max(30,Math.min(300,Number(d.tempo)||60))} BPM</small></div></div><div class="tnm-practice-mixer" aria-label="Mixer âm lượng"><div class="tnm-mixer-title">🎚 Mixer</div><label><span>Metronome</span><input type="range" min="0" max="100" value="75" data-mix="tempo"><b>75%</b></label><label><span>Melody</span><input type="range" min="0" max="100" value="88" data-mix="melody"><b>88%</b></label>${d.backing?`<label><span>Nhạc Beat</span><input type="range" min="0" max="100" value="80" data-mix="beat"><b>80%</b></label>`:''}${d.sample?`<label><span>Vocal / Melody</span><input type="range" min="0" max="100" value="80" data-mix="demo"><b>80%</b></label>`:''}</div><div class="tnm-refine-status" aria-live="polite"></div><div class="tnm-keyboard-shell"><div class="tnm-keyboard" aria-label="Piano"></div></div>${d.sample?`<audio class="tnm-demo-audio" preload="metadata" controlslist="nodownload noremoteplayback" disableremoteplayback src="${esc(audioStreamUrl(d.sample))}"></audio>`:'' }${d.backing?`<audio class="tnm-backing" preload="metadata" controlslist="nodownload noremoteplayback" disableremoteplayback src="${esc(audioStreamUrl(d.backing))}"></audio>`:''}</div></section>`;
  }
 };
})();
