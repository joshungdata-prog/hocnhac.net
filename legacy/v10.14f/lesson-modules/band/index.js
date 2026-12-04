/* TNM module: Band Studio — Tổng phổ band · Đệm hát · Backing track. Stable key = band. V10.1 */
(function(){'use strict';
const KEY='band';
const SCRIPT=(typeof document!=='undefined'&&document.currentScript&&document.currentScript.src)||'';
const BASE=SCRIPT?new URL('../../',SCRIPT).href:'';

/* ================= CORE: nhạc lý ================= */
const NOTE_PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const SHARP=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const FLAT=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const KIND_IV={major:[0,4,7],minor:[0,3,7],dominant:[0,4,7,10],'major-seventh':[0,4,7,11],'minor-seventh':[0,3,7,10],diminished:[0,3,6],'diminished-seventh':[0,3,6,9],'half-diminished':[0,3,6,10],augmented:[0,4,8],'suspended-fourth':[0,5,7],'suspended-second':[0,2,7],'major-sixth':[0,4,7,9],'minor-sixth':[0,3,7,9]};
const KIND_SUF={major:'',minor:'m',dominant:'7','major-seventh':'maj7','minor-seventh':'m7',diminished:'dim','diminished-seventh':'dim7','half-diminished':'m7b5',augmented:'aug','suspended-fourth':'sus4','suspended-second':'sus2','major-sixth':'6','minor-sixth':'m6'};
const SUF_KIND={'':'major',m:'minor',min:'minor','7':'dominant',maj7:'major-seventh',M7:'major-seventh',maj:'major',m7:'minor-seventh',min7:'minor-seventh',dim:'diminished',dim7:'diminished-seventh',m7b5:'half-diminished',aug:'augmented','+':'augmented',sus4:'suspended-fourth',sus:'suspended-fourth',sus2:'suspended-second','6':'major-sixth',m6:'minor-sixth'};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const acc=s=>(s==='#'||s==='♯')?1:(s==='b'||s==='♭')?-1:0;
const mod12=n=>((n%12)+12)%12;
function kindNorm(k){k=String(k||'major').trim();if(KIND_IV[k])return k;
 if(/^minor-(seventh|ninth|11th|13th)/.test(k))return 'minor-seventh';if(/^minor/.test(k))return 'minor';
 if(/^major-(seventh|ninth|11th|13th)/.test(k))return 'major-seventh';if(/^(dominant|ninth|11th|13th)/.test(k))return 'dominant';
 if(/diminished/.test(k))return 'diminished';if(/augmented/.test(k))return 'augmented';if(/suspended/.test(k))return 'suspended-fourth';
 if(/sixth/.test(k))return 'major-sixth';return 'major';}
function parseSym(tok){const m=/^([A-G])([#b♯♭]?)(maj7|M7|maj|m7b5|min7|m7|min|m6|m|dim7|dim|aug|\+|sus4|sus2|sus|7|6)?(?:\/([A-G])([#b♯♭]?))?$/.exec(tok);
 if(!m)return null;return{pc:mod12(NOTE_PC[m[1]]+acc(m[2])),kind:SUF_KIND[m[3]||'']||'major',bassPc:m[4]?mod12(NOTE_PC[m[4]]+acc(m[5])):null};}
/** "C G Am F" → mỗi từ = 1 ô nhịp; "G.D" = 2 hợp âm trong 1 ô. */
function parseProg(text){const bars=[],bad=[];
 String(text||'').split(/[\s,|]+/).filter(Boolean).forEach(tok=>{const parts=tok.split('.').filter(Boolean).map(parseSym);
  if(!parts.length||parts.some(p=>!p)){bad.push(tok);return;}
  bars.push(parts.map((p,i)=>({pc:p.pc,kind:p.kind,bassPc:p.bassPc,f:i/parts.length})));});
 return{bars,bad};}
function flatPref(fifths,shift){const f=mod12((fifths||0)+shift*7+5)-5;return f<0;}
function chordLabel(c,shift,flat){const n=flat?FLAT:SHARP;return n[mod12(c.pc+shift)]+(KIND_SUF[c.kind]||'')+(c.bassPc!=null&&c.bassPc!==c.pc?'/'+n[mod12(c.bassPc+shift)]:'');}
function defaultProgText(S){const tonic=mod12((S.fifths||0)*7+(S.mode==='minor'?9:0)),n=(S.fifths||0)<0?FLAT:SHARP,nm=i=>n[mod12(tonic+i)];
 return S.mode==='minor'?[nm(0)+'m',nm(8),nm(3),nm(10)].join(' '):[nm(0),nm(7),nm(9)+'m',nm(5)].join(' ');}
function partKind(name){name=String(name||'');
 if(/drum|perc|trống/i.test(name))return'perc';if(/trumpet|trombone|horn|tuba|cornet|brass|kèn|bugle|euphonium|sax/i.test(name))return'brass';
 if(/bass/i.test(name))return'bass';if(/violin|viola|cello|string/i.test(name))return'strings';if(/flute|clarinet|oboe|recorder|sáo/i.test(name))return'flute';
 if(/voice|vocal|choir|soprano|alto|tenor|giọng|hát|melody/i.test(name))return'voice';return'piano';}

/* ================= CORE: đọc MusicXML ================= */
function parseScore(doc){
 const root=doc.documentElement;
 const parts=[...doc.getElementsByTagName('part')].filter(p=>p.parentNode===root);
 if(!parts.length)throw Error('MusicXML không có phần <part>.');
 const names={};for(const sp of doc.getElementsByTagName('score-part')){const n=sp.getElementsByTagName('part-name')[0];names[sp.getAttribute('id')]=((n&&n.textContent)||'').trim();}
 const tx=(el,tag)=>{const e=el.getElementsByTagName(tag)[0];return e?e.textContent.trim():'';};
 const S={title:tx(doc,'work-title')||tx(doc,'movement-title')||'',parts:[],measures:[],notes:{},bpm:0,fifths:0,mode:'major',beats:4,beatType:4,hasChords:false};
 let keySet=false,timeSet=false;
 parts.forEach((p,pi)=>{
  const id=p.getAttribute('id')||('P'+(pi+1));const info={id,name:names[id]||('Bè '+(pi+1)),kind:partKind(names[id]),count:0};S.parts.push(info);
  const notes=S.notes[id]=[];let div=1,beats=S.beats,bt=S.beatType,qStart=0;const open=new Map();
  [...p.children].filter(e=>e.tagName==='measure').forEach((m,mi)=>{
   let rec=pi===0?{n:m.getAttribute('number')||String(mi+1),qStart,qLen:0,beats,beatType:bt,chords:[]}:S.measures[mi];
   if(!rec)return;
   let pos=0,max=0,last=0;
   for(const el of m.children){const tag=el.tagName;
    if(tag==='attributes'){const dv=Number(tx(el,'divisions'));if(dv)div=dv;
     if(el.getElementsByTagName('time')[0]){const b=Number(tx(el,'beats')),t=Number(tx(el,'beat-type'));if(b&&t){beats=b;bt=t;if(pi===0){rec.beats=b;rec.beatType=t;if(!timeSet){S.beats=b;S.beatType=t;timeSet=true;}}}}
     if(pi===0&&!keySet&&el.getElementsByTagName('key')[0]){S.fifths=Number(tx(el,'fifths'))||0;S.mode=tx(el,'mode')==='minor'?'minor':'major';keySet=true;}}
    else if(tag==='direction'||tag==='sound'){
     if(pi===0&&!S.bpm){const sn=tag==='sound'?el:el.getElementsByTagName('sound')[0];const t=sn&&Number(sn.getAttribute('tempo'));
      if(t)S.bpm=t;else{const pm=Number(tx(el,'per-minute'));if(pm){const u=tx(el,'beat-unit');const dot=el.getElementsByTagName('beat-unit-dot').length>0;S.bpm=pm*(u==='half'?2:u==='eighth'?.5:1)*(dot?1.5:1);}}}}
    else if(tag==='harmony'){if(pi===0){const rs=tx(el,'root-step');if(rs){const bs=tx(el,'bass-step');
      rec.chords.push({q:pos/div,pc:mod12(NOTE_PC[rs]+(Number(tx(el,'root-alter'))||0)),kind:kindNorm(tx(el,'kind')),bassPc:bs?mod12(NOTE_PC[bs]+(Number(tx(el,'bass-alter'))||0)):null});S.hasChords=true;}}}
    else if(tag==='backup'){pos-=Number(tx(el,'duration'))||0;}
    else if(tag==='forward'){pos+=Number(tx(el,'duration'))||0;max=Math.max(max,pos);}
    else if(tag==='note'){
     const grace=!!el.getElementsByTagName('grace')[0],isChord=!!el.getElementsByTagName('chord')[0],rest=!!el.getElementsByTagName('rest')[0];
     const dur=Number(tx(el,'duration'))||0,start=isChord?last:pos;
     if(!grace&&!rest){const pe=el.getElementsByTagName('pitch')[0];
      if(pe){const midi=12*(Number(tx(pe,'octave'))+1)+NOTE_PC[tx(pe,'step')]+(Number(tx(pe,'alter'))||0);
       const ties=[...el.getElementsByTagName('tie')].map(t=>t.getAttribute('type'));
       if(ties.includes('stop')&&open.has(midi)){const n=open.get(midi);n.d+=dur/div;if(!ties.includes('start'))open.delete(midi);}
       else{const n={m:mi,q:rec.qStart+start/div,d:dur/div,midi};notes.push(n);info.count++;if(ties.includes('start'))open.set(midi,n);}}}
     if(!isChord&&!grace){last=pos;pos+=dur;max=Math.max(max,pos);}}
   }
   if(pi===0){const nominal=rec.beats*4/rec.beatType,actual=max/div;
    rec.qLen=(mi===0&&actual>0&&actual<nominal-1e-6)?actual:nominal;S.measures.push(rec);qStart+=rec.qLen;}
  });
 });
 S.bpmGuess=!S.bpm;if(!S.bpm)S.bpm=90;
 S.totalQ=S.measures.reduce((a,m)=>a+m.qLen,0);
 return S;}

/* ================= CORE: dòng thời gian (ô nhịp) ================= */
const SEC={intro:{label:'Intro',drums:1},verse:{label:'Verse',drums:2},prechorus:{label:'Pre-chorus',drums:2},chorus:{label:'Chorus',drums:3},interlude:{label:'Interlude',drums:2},bridge:{label:'Bridge',drums:2},outro:{label:'Outro',drums:1},song:{label:'Bản nhạc',drums:2}};
function buildBars(S,cfg){
 const prog=parseProg(cfg.prog||defaultProgText(S)).bars;const fallbackProg=prog.length?prog:parseProg(defaultProgText(S)).bars;
 const bars=[],tb=S.beats,tt=S.beatType,barQ=tb*4/tt;let q=0,carry=null;
 const firstM=S.measures.find(m=>m.chords.length);const lead=firstM?firstM.chords[0]:null;   // ô đầu chưa có hợp âm → mượn hợp âm đầu tiên của bài
 const push=o=>{o.idx=bars.length;o.qStart=q;q+=o.qLen;bars.push(o);return o;};
 const chordsOf=(M,pi)=>{if(M&&M.chords.length){carry=M.chords[M.chords.length-1];return M.chords;}
  if(M&&!carry&&lead&&S.hasChords)carry=lead;
  if(M&&carry)return[{q:0,pc:carry.pc,kind:carry.kind,bassPc:carry.bassPc}];
  const g=fallbackProg[pi%fallbackProg.length];return g.map(c=>({q:c.f*(M?M.qLen:barQ),pc:c.pc,kind:c.kind,bassPc:c.bassPc}));};
 if(cfg.mode==='arrange'){
  cfg.sections.forEach((s,si)=>{const def=SEC[s.type]||SEC.verse;const n=clamp(Math.floor(s.bars)||0,0,64);let pb=parseProg(s.prog||'').bars;if(!pb.length)pb=fallbackProg;
   for(let i=0;i<n;i++){
    const m=(s.src==='score')?(Math.max(1,s.from|0)-1+i):-1;
    if(m>=0&&m<S.measures.length){const M=S.measures[m];push({sec:si,type:s.type,src:m,qLen:M.qLen,beats:M.beats,beatType:M.beatType,chords:chordsOf(M,i),drums:s.drums==null?def.drums:s.drums,bass:s.bass!==false,comp:s.comp!==false});}
    else{const g=pb[i%pb.length];push({sec:si,type:s.type,src:null,qLen:barQ,beats:tb,beatType:tt,chords:g.map(c=>({q:c.f*barQ,pc:c.pc,kind:c.kind,bassPc:c.bassPc})),drums:s.drums==null?def.drums:s.drums,bass:s.bass!==false,comp:s.comp!==false});}}
  });
 }else{
  const a=clamp((cfg.startBar|0)||1,1,S.measures.length)-1,b=cfg.endBar?clamp(cfg.endBar|0,a+1,S.measures.length):S.measures.length;
  for(let m=0;m<a;m++)chordsOf(S.measures[m],m);   // nạp "carry"
  for(let m=a;m<b;m++){const M=S.measures[m];push({sec:0,type:'song',src:m,qLen:M.qLen,beats:M.beats,beatType:M.beatType,chords:chordsOf(M,m),drums:2,bass:true,comp:true});}
 }
 bars.forEach((b,i)=>{const p=bars[i-1],n=bars[i+1];b.first=!p||p.sec!==b.sec;b.lastInSec=!n||n.sec!==b.sec;b.final=!n;});
 return bars;}

/* ================= CORE: mẫu trống / bass / hợp âm ================= */
function drumPattern(style,beats,beatType,level){
 const qLen=beats*4/beatType,comp=(beatType===8&&beats%3===0),H=[];
 const add=(q,k,v)=>{if(q<qLen-1e-6)H.push({q,k,v});};
 const eighths=v=>{for(let q=0;q<qLen-1e-6;q+=.5)add(q,'h',q%1===0?v:v*.6);};
 if(level<=0)return H;
 if(level===1){add(0,'k',.7);for(let q=0;q<qLen-1e-6;q+=comp?1.5:1)add(q,'h',.25);return H;}
 if(comp){add(0,'k',.95);add(1.5,'s',.7);for(let q=0;q<qLen-1e-6;q+=.5)add(q,'h',q%1.5===0?.35:.22);}
 else if(Math.abs(qLen-3)<1e-6){add(0,'k',.95);add(1,'x',.55);add(2,'x',.55);eighths(.3);if(level>=3){add(1,'s',.5);add(2,'s',.5);}}
 else if(Math.abs(qLen-2)<1e-6){add(0,'k',.95);add(1,'s',.7);eighths(.3);if(level>=3)add(1.5,'k',.6);}
 else if(Math.abs(qLen-4)>1e-6){add(0,'k',.95);if(qLen>=2)add(qLen/2,'s',.7);eighths(.3);}
 else switch(style){
  case'ballad':add(0,'k',.9);add(2,'k',.75);add(1,'x',.5);add(3,'x',.5);eighths(.24);break;
  case'rock':add(0,'k',1);add(2,'k',.9);add(2.5,'k',.7);add(1,'s',.9);add(3,'s',.9);eighths(.38);if(level>=3)add(3.5,'o',.35);break;
  case'bossa':add(0,'k',.85);add(1.5,'k',.7);add(2,'k',.85);add(3.5,'k',.7);add(0,'x',.5);add(1.5,'x',.5);add(3,'x',.5);eighths(.2);break;
  case'march':add(0,'k',.9);add(2,'k',.9);add(1,'s',.7);add(1.5,'s',.5);add(3,'s',.7);add(3.5,'s',.5);for(let q=0;q<4;q++)add(q,'h',.3);break;
  default:add(0,'k',.95);add(1.5,'k',.7);add(2,'k',.85);add(1,'s',.8);add(3,'s',.8);eighths(.33);}
 return level===2?H.filter(h=>!(h.k==='h'&&h.q%1!==0)&&h.k!=='o'):H;}
function fillHits(qLen,level){const b=qLen-1,h=[];[0,.25,.5,.75].forEach((o,i)=>h.push({q:b+o,k:'s',v:.5+.13*i}));
 if(level>=3){h.length=0;h.push({q:b,k:'s',v:.6},{q:b+.25,k:'s',v:.6},{q:b+.5,k:'t',v:.8,f:190},{q:b+.75,k:'t',v:.85,f:150});h.push({q:b+.9,k:'t',v:.7,f:110});}
 return h;}
function bassPattern(style,L,beats,beatType){const comp=(beatType===8&&beats%3===0);
 if(L>=3.99&&L<=4.01){switch(style){
  case'ballad':return[{q:0,d:1.9,n:'r'},{q:2,d:1.8,n:'r'}];
  case'rock':return[0,.5,1,1.5,2,2.5,3,3.5].map(q=>({q,d:.45,n:q%1===0?'r':'o'}));
  case'bossa':return[{q:0,d:1.4,n:'r'},{q:1.5,d:.45,n:'f'},{q:2,d:1.4,n:'r'},{q:3.5,d:.45,n:'f'}];
  case'march':return[{q:0,d:.9,n:'r'},{q:1,d:.9,n:'f'},{q:2,d:.9,n:'r'},{q:3,d:.9,n:'f'}];
  default:return[{q:0,d:1.4,n:'r'},{q:1.5,d:.45,n:'r'},{q:2,d:.95,n:'f'},{q:3,d:.95,n:'r'}];}}
 if(comp||Math.abs(L-3)<.01)return comp?[{q:0,d:1.4,n:'r'},{q:1.5,d:1.4,n:'f'}]:[{q:0,d:.95,n:'r'},{q:1,d:.9,n:'f'},{q:2,d:.9,n:'f'}];
 if(L>=2)return[{q:0,d:L/2*.92,n:'r'},{q:L/2,d:L/2*.92,n:'f'}];
 return[{q:0,d:L*.92,n:'r'}];}
function compPattern(style,L){
 if(Math.abs(L-4)<.01)return({pop:[0,1,1.5,2.5,3],ballad:[0,2],rock:[0,.5,1,2,2.5,3],bossa:[0,1.5,3],march:[0,1,2,3]})[style]||[0,1,2,3];
 if(Math.abs(L-3)<.01)return[0,1,2];if(Math.abs(L-2)<.01)return[0,1];return[0];}
const voicing=(c,shift,up)=>{let m=48+mod12(c.pc+shift);if(m>=55)m-=12;if(up)m+=12;return(KIND_IV[c.kind]||KIND_IV.major).map(i=>m+i);};
const bassMidi=(pc,shift)=>33+mod12(pc+shift+3);

/** Tạo toàn bộ sự kiện (đơn vị: giây từ đầu dòng thời gian). */
function genEvents(S,bars,cfg){
 const spq=60/cfg.bpm,sh=cfg.shift|0,ev={drums:[],bass:[],comp:[],parts:{},clicks:[],barT:[],total:0};
 const compMode=cfg.comp==='auto'?({ballad:'arp',pop:'strum',rock:'strum',bossa:'strum',march:'pad'})[cfg.style]||'strum':cfg.comp;
 bars.forEach((b,bi)=>{
  const T=b.qStart*spq;ev.barT.push(T);
  // trống
  if(b.final&&cfg.ending&&b.drums>0){ev.drums.push({t:T,k:'c',v:.8},{t:T,k:'k',v:1});}
  else if(b.drums>0){let hits=drumPattern(cfg.style,b.beats,b.beatType,b.drums);
   if(b.lastInSec&&!b.final&&b.drums>=2){hits=hits.filter(h=>h.q<b.qLen-1-1e-6).concat(fillHits(b.qLen,b.drums));}
   if(b.first&&bi>0&&(b.drums>=3||b.type==='chorus'))hits.push({q:0,k:'c',v:.65});
   hits.forEach(h=>ev.drums.push({t:T+h.q*spq,k:h.k,v:h.v,f:h.f}));}
  // bass + hợp âm theo từng đoạn hợp âm trong ô
  const ch=b.chords.slice().sort((x,y)=>x.q-y.q);
  ch.forEach((c,ci)=>{const q0=c.q,q1=ci+1<ch.length?ch[ci+1].q:b.qLen,L=q1-q0;if(L<=0)return;
   const rootPc=c.bassPc!=null?c.bassPc:c.pc;let r=bassMidi(rootPc,sh),f=r+7;if(f>46)f=r-5;
   if(b.bass!==false){
    if(b.final&&cfg.ending)ev.bass.push({t:T+q0*spq,d:L*spq*.98,midi:r,v:.9});
    else bassPattern(cfg.style,L,b.beats,b.beatType).forEach(p=>ev.bass.push({t:T+(q0+p.q)*spq,d:p.d*spq,midi:p.n==='f'?f:p.n==='o'?r+12:r,v:p.n==='o'?.6:.85}));}
   if(b.comp!==false&&compMode!=='off'){
    const nt=voicing(c,sh,compMode!=='pad');
    if(compMode==='pad'||(b.final&&cfg.ending))ev.comp.push({t:T+q0*spq,d:L*spq*.98,notes:nt,v:.5,pad:true});
    else if(compMode==='arp'){const seq=[0,1,2,1];for(let q=0;q<L-1e-6;q+=.5){const i=seq[Math.round(q*2)%4]%nt.length;ev.comp.push({t:T+(q0+q)*spq,d:.9*spq,notes:[nt[i]+(i===nt.length-1?12:0)],v:.5});}}
    else compPattern(cfg.style,L).forEach((q,i)=>{if(q<L)ev.comp.push({t:T+(q0+q)*spq,d:.8*spq,notes:nt,v:i===0?.55:.4});});}});
  // bè từ MusicXML
  if(b.src!=null){const M=S.measures[b.src];
   for(const p of S.parts){const arr=S.notes[p.id]||[];const out=ev.parts[p.id]||(ev.parts[p.id]=[]);
    for(const n of arr){if(n.m!==b.src)continue;out.push({t:T+(n.q-M.qStart)*spq,d:Math.max(.05,n.d*spq),midi:n.midi+sh});}}}
 });
 const last=bars[bars.length-1];ev.total=last?(last.qStart+last.qLen)*spq:0;
 // click mỗi phách
 bars.forEach((b,bi)=>{const comp=(b.beatType===8&&b.beats%3===0),step=comp?1.5:4/b.beatType;let i=0;for(let q=0;q<b.qLen-1e-6;q+=step,i++)ev.clicks.push({t:(b.qStart+q)*spq,a:i===0});});
 return ev;}

/* ================= CORE: âm thanh tổng hợp ================= */
const NOISE=new WeakMap(),mtof=m=>440*Math.pow(2,(m-69)/12);
function noiseBuf(c){let b=NOISE.get(c);if(!b){const n=Math.floor(c.sampleRate*1.6);b=c.createBuffer(1,n,c.sampleRate);const a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;NOISE.set(c,b);}return b;}
function envG(c,d,t,peak,dec,atk){const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(Math.max(.0002,peak),t+(atk||.002));g.gain.exponentialRampToValueAtTime(.0001,t+dec);g.connect(d);return g;}
function osc(c,type,f,t,stop,out){const o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);o.connect(out);o.start(t);o.stop(stop);return o;}
function nz(c,t,stop,out){const s=c.createBufferSource();s.buffer=noiseBuf(c);s.loop=true;s.connect(out);s.start(t);s.stop(stop);}
function filt(c,type,f,q,out){const x=c.createBiquadFilter();x.type=type;x.frequency.value=f;if(q)x.Q.value=q;x.connect(out);return x;}
const DRUM={
 k(c,d,t,v){const g=envG(c,d,t,v,.42);osc(c,'sine',150,t,t+.45,g).frequency.exponentialRampToValueAtTime(46,t+.14);},
 s(c,d,t,v){nz(c,t,t+.22,filt(c,'bandpass',1900,.7,envG(c,d,t,v*.85,.2)));osc(c,'triangle',190,t,t+.14,envG(c,d,t,v*.5,.12));},
 x(c,d,t,v){nz(c,t,t+.07,filt(c,'bandpass',2600,2,envG(c,d,t,v*.5,.06)));osc(c,'sine',820,t,t+.05,envG(c,d,t,v*.4,.04));},
 h(c,d,t,v){nz(c,t,t+.06,filt(c,'highpass',7500,0,envG(c,d,t,v*.5,.05)));},
 o(c,d,t,v){nz(c,t,t+.3,filt(c,'highpass',7000,0,envG(c,d,t,v*.5,.28)));},
 c(c,d,t,v){nz(c,t,t+1.6,filt(c,'highpass',4500,0,envG(c,d,t,v*.55,1.5)));},
 t(c,d,t,v,f){const fr=f||130;osc(c,'sine',fr,t,t+.3,envG(c,d,t,v,.28)).frequency.exponentialRampToValueAtTime(fr*.6,t+.2);}
};
function bassNote(c,d,t,dur,m,v0){const v=v0*.26,f=mtof(m),g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.012);
 g.gain.setValueAtTime(v*.8,t+Math.max(.02,dur-.08));g.gain.exponentialRampToValueAtTime(.0001,t+dur+.02);g.connect(d);
 const lp=filt(c,'lowpass',800,0,g);osc(c,'triangle',f,t,t+dur+.05,lp);const g2=c.createGain();g2.gain.value=.3;g2.connect(lp);osc(c,'sine',f*2,t,t+dur+.05,g2);}
function padChord(c,d,t,dur,notes,v){const k=1.6*v/Math.sqrt(notes.length);for(const m of notes){const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(k*.5,t+.1);
 g.gain.setValueAtTime(k*.45,t+Math.max(.12,dur-.12));g.gain.exponentialRampToValueAtTime(.0001,t+dur+.25);g.connect(d);const lp=filt(c,'lowpass',1700,0,g);
 osc(c,'triangle',mtof(m),t,t+dur+.3,lp).detune.value=-5;osc(c,'triangle',mtof(m),t,t+dur+.3,lp).detune.value=5;}}
function pluckChord(c,d,t,dur,notes,v){const k=1.6*v/Math.sqrt(notes.length);notes.forEach((m,i)=>{const tt=t+i*.011,len=Math.min(1.2,Math.max(.25,dur*1.6));
 const lp=filt(c,'lowpass',3000,0,envG(c,d,tt,k*.6,len,.004));lp.frequency.setValueAtTime(3200,tt);lp.frequency.exponentialRampToValueAtTime(700,tt+len);
 osc(c,'sawtooth',mtof(m),tt,tt+len+.05,lp);const g2=c.createGain();g2.gain.value=.5;g2.connect(lp);osc(c,'triangle',mtof(m),tt,tt+len+.05,g2);});}
function partNote(c,d,t,dur,midi,kind,v){const f=mtof(midi);let g,lp;
 if(kind==='piano'||kind==='perc'){const len=Math.min(2.2,dur+.5);g=envG(c,d,t,v*.8,len,.004);lp=filt(c,'lowpass',3500,0,g);osc(c,'triangle',f,t,t+len+.05,lp);const g2=c.createGain();g2.gain.value=.35;g2.connect(lp);osc(c,'sine',f*2,t,t+len+.05,g2);return;}
 g=c.createGain();const atk=kind==='strings'?.12:kind==='brass'?.045:.05;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v*.7,t+atk);
 g.gain.setValueAtTime(v*.6,t+Math.max(atk,dur-.06));g.gain.exponentialRampToValueAtTime(.0001,t+dur+.08);g.connect(d);
 if(kind==='brass'){lp=filt(c,'lowpass',1300,1,g);lp.frequency.setValueAtTime(600,t);lp.frequency.linearRampToValueAtTime(2600,t+.07);osc(c,'sawtooth',f,t,t+dur+.1,lp);}
 else if(kind==='bass'){lp=filt(c,'lowpass',800,0,g);osc(c,'triangle',f,t,t+dur+.1,lp);}
 else if(kind==='strings'){lp=filt(c,'lowpass',2200,0,g);osc(c,'sawtooth',f,t,t+dur+.1,lp).detune.value=-7;osc(c,'sawtooth',f,t,t+dur+.1,lp).detune.value=7;}
 else{const o=osc(c,kind==='flute'?'sine':'triangle',f,t,t+dur+.1,g);const l=c.createOscillator();l.frequency.value=5.2;const lg=c.createGain();lg.gain.value=kind==='voice'?9:4;l.connect(lg);lg.connect(o.detune);l.start(t);l.stop(t+dur+.1);}}
function playBuf(c,d,t,buf,gain,off){const s=c.createBufferSource();s.buffer=buf;const g=c.createGain();g.gain.value=gain==null?1:gain;s.connect(g);g.connect(d);s.start(t,off||0);return s;}

/* Lập lịch toàn bộ bài lên 1 AudioContext (live hoặc offline) */
const BUS=['drums','bass','comp','parts','beat','vocal','voice','click'];
function makeBuses(c,dest){const m=c.createGain();m.gain.value=.5;const lim=c.createDynamicsCompressor();lim.threshold.value=-14;lim.knee.value=10;lim.ratio.value=8;lim.attack.value=.003;lim.release.value=.18;m.connect(lim);lim.connect(dest);const b={};BUS.forEach(k=>{const g=c.createGain();g.connect(m);b[k]=g;});return b;}
function scheduleGenerated(c,buses,t0,ev,S,partOn){
 for(const h of ev.drums){const fn=DRUM[h.k];if(fn)fn(c,buses.drums,t0+h.t,h.v,h.f);}
 for(const n of ev.bass)bassNote(c,buses.bass,t0+n.t,n.d,n.midi,n.v);
 for(const n of ev.comp){if(n.pad)padChord(c,buses.comp,t0+n.t,n.d,n.notes,n.v);else pluckChord(c,buses.comp,t0+n.t,n.d,n.notes,n.v);}
 for(const p of S.parts){if(!partOn[p.id])continue;for(const n of(ev.parts[p.id]||[]))partNote(c,buses.parts,t0+n.t,n.d,n.midi,p.kind,.5);}}
function clickAt(c,d,t,accent,v){const g=envG(c,d,t,v*(accent?1:.6),.05);osc(c,'square',accent?1500:1000,t,t+.05,g);}
function encodeWav(buf){const ch=buf.numberOfChannels,n=buf.length,sr=buf.sampleRate,data=new DataView(new ArrayBuffer(44+n*ch*2));
 const w=(o,s)=>{for(let i=0;i<s.length;i++)data.setUint8(o+i,s.charCodeAt(i));};
 w(0,'RIFF');data.setUint32(4,36+n*ch*2,true);w(8,'WAVE');w(12,'fmt ');data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,ch,true);data.setUint32(24,sr,true);data.setUint32(28,sr*ch*2,true);data.setUint16(32,ch*2,true);data.setUint16(34,16,true);w(36,'data');data.setUint32(40,n*ch*2,true);
 const chs=[];for(let i=0;i<ch;i++)chs.push(buf.getChannelData(i));let o=44;
 for(let i=0;i<n;i++)for(let k=0;k<ch;k++){const s=clamp(chs[k][i],-1,1);data.setInt16(o,s<0?s*0x8000:s*0x7fff,true);o+=2;}
 return new Blob([data],{type:'audio/wav'});}
const Core={parseScore,parseProg,parseSym,buildBars,genEvents,drumPattern,bassPattern,chordLabel,defaultProgText,flatPref,SEC,partKind,KIND_IV,encodeWav,mod12};
if(typeof window!=='undefined')window.TNMBandCore=Core;
if(typeof module!=='undefined'&&module.exports)module.exports=Core;

/* ================= UI ================= */
let HELP=null;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=n=>(window.HN&&window.HN.icon)?window.HN.icon(n):'';
const AC=()=>window.AudioContext||window.webkitAudioContext;
const OAC=()=>window.OfflineAudioContext||window.webkitOfflineAudioContext;
const NAMES=['one','two','three','four','five','six','seven','eight'];
const STYLES=[['pop','Pop (nhịp 4)'],['ballad','Ballad / Thánh ca'],['rock','Rock'],['bossa','Bossa nova'],['march','Hành khúc']];
const BUSLABEL={drums:'Trống',bass:'Bass',comp:'Hợp âm (đệm)',parts:'Bè tổng phổ',beat:'Beat (file)',vocal:'Vocal (file)',voice:'Giọng đếm',click:'Metronome'};
const BUSICON={drums:'drum',bass:'guitar',comp:'piano',parts:'band',beat:'wave',vocal:'mic',voice:'mic',click:'metronome'};
const TABS=[['mix','mixer','Mixer'],['arr','band','Cấu trúc'],['style','drum','Phong cách'],['align','align','Căn Beat/Vocal'],['parts','brass','Bè'],['out','download','Xuất']];

function injectCss(){if(typeof document==='undefined'||document.getElementById('hn-band-css'))return;const s=document.createElement('style');s.id='hn-band-css';s.textContent=`
.hn-band{--b:var(--hn-blue,#0b57d0);--b2:var(--hn-blue-2,#00a2ff);--ln:var(--hn-line,#e3e9f2);--mu:var(--hn-muted,#5b6b82)}
.hn-band .hnb-body{display:grid;gap:12px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a}
.hn-band button,.hn-band select,.hn-band input{font:inherit}
.hn-band .hnb-chips{display:flex;flex-wrap:wrap;gap:6px}.hn-band .chip{padding:4px 10px;border-radius:99px;background:#eaf2ff;color:#073a8c;font-size:12px;font-weight:600}.hn-band .chip.off{background:#f1f3f6;color:#6b7686}.hn-band .chip.warn{background:#fff4dc;color:#8a5a00}
.hn-band .hnb-transport{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px;border:1px solid var(--ln);border-radius:16px;background:#fff;box-shadow:0 8px 28px rgba(11,87,208,.08)}
.hn-band .btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:0 15px;border:1px solid var(--ln);border-radius:12px;background:#fff;color:#0f172a;font-weight:600;cursor:pointer}
.hn-band .btn.pri{background:linear-gradient(135deg,var(--b),var(--b2));color:#fff;border-color:transparent;min-width:104px}.hn-band .btn.sm{min-height:34px;padding:0 10px;font-size:13px}.hn-band .btn.on{background:#eaf2ff;border-color:var(--b);color:var(--b)}
.hn-band .pos{flex:1 1 160px;font-weight:700;color:var(--b);min-width:140px}
.hn-band label.f{display:inline-flex;align-items:center;gap:6px;color:var(--mu);font-size:13px}.hn-band label.f input[type=number],.hn-band select,.hn-band input[type=text]{min-height:36px;padding:0 8px;border:1px solid var(--ln);border-radius:10px;background:#fff;color:#0f172a}
.hn-band input[type=number]{width:74px}.hn-band input[type=range]{accent-color:var(--b)}
.hn-band .modes{display:grid;grid-template-columns:1fr 1fr;gap:8px}.hn-band .modes button{padding:10px;border:1px solid var(--ln);border-radius:12px;background:#fff;text-align:left;cursor:pointer}.hn-band .modes button.on{border-color:var(--b);background:#eaf2ff}.hn-band .modes b{display:block}.hn-band .modes small{color:var(--mu)}
.hn-band .chart{display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:5px;max-height:260px;overflow:auto;padding:2px}
.hn-band .cell{position:relative;display:flex;flex-direction:column;gap:1px;min-height:52px;padding:14px 6px 5px;border:1px solid var(--ln);border-radius:10px;background:#fff;text-align:center;cursor:pointer;font-weight:700;font-size:13px}
.hn-band .cell i{position:absolute;left:6px;top:3px;font:600 10px/1 system-ui;color:var(--mu)}.hn-band .cell em{position:absolute;right:5px;top:3px;font:700 9px/1 system-ui;color:var(--b);text-transform:uppercase;font-style:normal}
.hn-band .cell.now{background:var(--b);border-color:var(--b);color:#fff}.hn-band .cell.now i,.hn-band .cell.now em{color:#cfe3ff}.hn-band .cell.start{outline:2px solid var(--b2)}
.hn-band .cell.t-intro,.hn-band .cell.t-outro{background:#f4f6fa}.hn-band .cell.t-chorus{background:#fff5e0}.hn-band .cell.t-interlude,.hn-band .cell.t-bridge{background:#f0eaff}
.hn-band .tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;-webkit-overflow-scrolling:touch}.hn-band .tabs button{flex:none;display:inline-flex;align-items:center;gap:6px;padding:9px 13px;border:1px solid var(--ln);border-radius:99px;background:#fff;font-weight:600;color:var(--mu);cursor:pointer}.hn-band .tabs button.on{background:var(--b);border-color:var(--b);color:#fff}
.hn-band .pane{display:none;padding:12px;border:1px solid var(--ln);border-radius:16px;background:#fff}.hn-band .pane.on{display:grid;gap:10px}
.hn-band .mrow{display:grid;grid-template-columns:130px 36px 36px 1fr;gap:8px;align-items:center}.hn-band .mrow .nm{display:flex;align-items:center;gap:7px;font-weight:600}.hn-band .mrow.dis{opacity:.45}
.hn-band .sec{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;align-items:end;padding:10px;border:1px solid var(--ln);border-radius:12px;background:#fafbfd}.hn-band .sec .tools{display:flex;gap:5px;justify-content:flex-end}
.hn-band .sec label{display:grid;gap:3px;font-size:12px;color:var(--mu)}.hn-band .sec select,.hn-band .sec input[type=number],.hn-band .sec input[type=text]{width:100%;box-sizing:border-box}
.hn-band .hint{color:var(--mu);font-size:12.5px}.hn-band .err{color:#b3261e;font-size:13px}.hn-band .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.hn-band canvas{width:100%;height:120px;border:1px solid var(--ln);border-radius:12px;background:#fbfcfe;touch-action:pan-y}
@media(max-width:520px){.hn-band .mrow{grid-template-columns:110px 34px 34px 1fr}.hn-band .btn.pri{min-width:92px}}
`;document.head.appendChild(s);}

function blankScore(d){return{title:'',parts:[],notes:{},measures:[{n:'1',qStart:0,qLen:4,beats:4,beatType:4,chords:[]}],bpm:Number(d.tempo)||90,fifths:0,mode:'major',beats:4,beatType:4,hasChords:false,totalQ:4,blank:true};}
function presets(name,S){const n=S.measures.length;
 const P=(type,bars,x)=>Object.assign({type,bars,src:'prog',from:1,prog:'',drums:null,bass:true,comp:true},x||{});
 const song=(type,x)=>Object.assign({type,bars:n,src:'score',from:1,prog:'',drums:null,bass:true,comp:true},x||{});
 if(S.blank)return[P('intro',4),P('verse',8),P('chorus',8),P('outro',4)];
 if(name==='hymn')return[P('intro',2,{drums:0}),song('verse',{drums:1}),P('outro',2,{drums:0})];
 if(name==='band')return[P('intro',4,{drums:1}),song('verse'),P('interlude',4),song('chorus',{drums:3}),P('outro',4,{drums:1})];
 return[P('intro',4),song('verse'),P('outro',4)];}
const MIXDEF={drums:.8,bass:.85,comp:.5,parts:.7,beat:.9,vocal:.9,voice:1,click:.5};
const SAVE=['mode','startBar','endBar','loop','bpm','shift','style','comp','countBars','voice','click','ending','prog','sections','mix','mute','solo','partsOn'];

function render(d,numLabel,helpers){HELP=helpers||HELP;injectCss();
 const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
 return '<section class="v2-module hn-band"><div class="tnm-section-title">'+no+'<div><h3>'+ic('band')+' Band Studio</h3><small>Tổng phổ · Đệm hát · Backing track</small></div></div><div class="hnb-body"><div class="hint">Đang đọc bản nhạc…</div></div></section>';}

function mount(box,d){
 const root=box.querySelector('.hn-band .hnb-body');if(!root)return;
 let dead=false,loadErr='',pvMode=false,ctx=null,buses=null,raf=0,stopTimer=0,playInfo=null,S=null,bars=[],ev=null;
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
 const lessonKey='hn-band:'+(d.id||d.lesson_id||d.xml||d.title||'x');
 let modCfg={};try{const m=(d.modules||[]).find(x=>x.key===KEY);if(m&&m.content)modCfg=JSON.parse(m.content)||{};}catch(e){}
 const aurl=u=>{try{return(HELP&&HELP.audioStreamUrl)?HELP.audioStreamUrl(u):u;}catch(e){return u;}};
 const sess={role:'',csrf:''};
 const canSave=()=>['admin','teacher'].includes(sess.role)&&/^lesson_/.test(String(d.id||''));
 const showSave=()=>{const r=$('[data-saverow]');if(r)r.style.display=canSave()?'':'none';const staff=['admin','teacher'].includes(sess.role);const at=$('[data-tab="align"]');if(at)at.style.display=staff?'':'none';};
 fetch(BASE+'api/index.php?action=session',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{const dd=j&&j.data;sess.role=(dd&&dd.user&&dd.user.role)||'';sess.csrf=(dd&&dd.csrf)||'';showSave();}).catch(()=>{});
 const files={beat:{url:modCfg.beat||d.backing||'',buf:null,loading:null,err:''},vocal:{url:modCfg.vocal||d.sample||'',buf:null,loading:null,err:''}};
 const voiceSets={};let st=null;
 const decoder=()=>new(OAC())(1,1,44100);
 const decode=ab=>new Promise((res,rej)=>{const dc=decoder();const p=dc.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej);});
 const getBuf=async url=>{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw Error('HTTP '+r.status);return decode(await r.arrayBuffer());};
 function loadFile(k){const f=files[k];if(!f.url)return Promise.resolve(null);if(f.buf)return Promise.resolve(f.buf);
  if(!f.loading)f.loading=getBuf(aurl(f.url)).then(b=>{f.buf=b;f.err='';return b;}).catch(e=>{f.err=String(e.message||e);f.loading=null;return null;});return f.loading;}
 const VOICE_DIR={piper:'assets/count-voice-piper/',female:'assets/count-voice-flite/'};
 async function loadVoice(kind){const k=VOICE_DIR[kind]?kind:'piper';if(voiceSets[k])return voiceSets[k];const o=voiceSets[k]={};await Promise.all(NAMES.concat(['and']).map(async n=>{try{o[n]=await getBuf(BASE+VOICE_DIR[k]+n+'.wav?v=107');}catch(e){o[n]=null;}}));return o;}

 const fetchScore=async()=>{if(!d.xml)return blankScore(d);const r=await fetch(d.xml,{credentials:'same-origin'});if(!r.ok)throw Error('MusicXML HTTP '+r.status);
  const txt=await r.text();const doc=new DOMParser().parseFromString(txt,'application/xml');if(doc.getElementsByTagName('parsererror').length||!/score-partwise/.test(txt))throw Error('File không phải MusicXML dạng partwise.');return parseScore(doc);};

 fetchScore().then(sc=>{if(dead)return;S=sc;init();}).catch(e=>{if(dead)return;S=blankScore(d);loadErr='Không đọc được MusicXML ('+e.message+'). Vẫn có thể dùng chế độ Tự tạo backing.';init();});

 function init(){
  const baseBpm=Math.round(Number(d.tempo)||S.bpm)||90;
  st={mode:'score',startBar:1,endBar:0,loop:false,bpm:baseBpm,fileBpm:baseBpm,shift:0,style:'pop',comp:'auto',countBars:1,voice:'piper',click:false,ending:true,prog:'',
   sections:presets('basic',S),mix:Object.assign({},MIXDEF),mute:{},solo:'',partsOn:{},beatOffset:Number((d.audio_offsets&&d.audio_offsets.beat)!=null?d.audio_offsets.beat:modCfg.beat_offset)||0,vocalOffset:Number((d.audio_offsets&&d.audio_offsets.demo)!=null?d.audio_offsets.demo:(modCfg.vocal_offset!=null?modCfg.vocal_offset:(d.audio_offsets&&d.audio_offsets.beat)))||0,vocalLink:!(d.audio_offsets&&d.audio_offsets.demo!=null&&Number(d.audio_offsets.demo)!==Number(d.audio_offsets.beat))&&modCfg.vocal_offset==null,
   tab:'mix',track:'beat',marker:null,viewStart:0,viewSpan:20,startIdx:0};
  if(files.beat.url){st.mute.drums=st.mute.bass=st.mute.comp=true;}
  try{const sv=JSON.parse(localStorage.getItem(lessonKey)||'null');if(sv)SAVE.forEach(k=>{if(sv[k]!==undefined)st[k]=sv[k];});}catch(e){}
  if(!S.parts.length||files.beat.url)S.parts.forEach(p=>{if(st.partsOn[p.id]===undefined)st.partsOn[p.id]=false;});
  else S.parts.forEach(p=>{if(st.partsOn[p.id]===undefined)st.partsOn[p.id]=true;});
  if(S.blank)st.mode='arrange';
  root.innerHTML=(loadErr?'<div class="err">'+esc(loadErr)+'</div>':'')+ui();wire();refresh();
 }
 const save=()=>{try{const o={};SAVE.forEach(k=>o[k]=st[k]);localStorage.setItem(lessonKey,JSON.stringify(o));}catch(e){}};
 const cfgFor=()=>({mode:st.mode,startBar:st.startBar,endBar:st.endBar,sections:st.sections,prog:st.prog,bpm:st.bpm,shift:st.shift,style:st.style,comp:st.comp,ending:st.ending});
 const flat=()=>flatPref(S.fifths,st.shift);
 const fileUsable=k=>files[k].url&&st.mode==='score'&&Math.abs(st.bpm-st.fileBpm)<=.5;
 const trackOff=k=>(k==='vocal'&&!st.vocalLink)?st.vocalOffset:st.beatOffset;

 function ui(){
  const sel=(k,opts)=>'<select data-k="'+k+'">'+opts.map(o=>'<option value="'+o[0]+'"'+(String(st[k])===String(o[0])?' selected':'')+'>'+esc(o[1])+'</option>').join('')+'</select>';
  const shifts=[];for(let i=-6;i<=6;i++)shifts.push([i,(i>0?'+':'')+i+' cung']);
  const mix=Object.keys(BUSLABEL).map(k=>'<div class="mrow" data-row="'+k+'"><div class="nm">'+ic(BUSICON[k])+BUSLABEL[k]+'</div><button class="btn sm" data-mute="'+k+'" title="Tắt tiếng">M</button><button class="btn sm" data-solo="'+k+'" title="Chỉ nghe track này">S</button><input type="range" min="0" max="1.2" step="0.01" data-mix="'+k+'" value="'+st.mix[k]+'"></div>').join('');
  return `<div class="hnb-chips" data-chips></div>
  <div class="hnb-transport"><button class="btn pri" data-act="play">${ic('play')} Phát</button><button class="btn" data-act="stop" aria-label="Dừng">${ic('stop')}</button><div class="pos" data-pos>Sẵn sàng</div>
   <label class="f">Tempo <input type="range" min="40" max="200" data-k="bpm" value="${st.bpm}"><b data-v="bpm">${st.bpm}</b></label>
   <label class="f">Tông ${sel('shift',shifts)}</label></div>
  <div class="modes"><button data-mode="score"><b>Luyện theo bản nhạc</b><small>Beat / vocal có sẵn căn theo MusicXML</small></button><button data-mode="arrange"><b>Tự tạo backing</b><small>Intro · Verse · Interlude · Outro</small></button></div>
  <div class="row"><label class="f">Từ ô <input type="number" min="1" data-k="startBar" value="${st.startBar}"></label><label class="f">đến ô <input type="number" min="0" data-k="endBar" value="${st.endBar||''}" placeholder="hết"></label><label class="f"><input type="checkbox" data-k="loop"${st.loop?' checked':''}> Lặp</label><span class="hint" data-hint></span></div>
  <div class="chart" data-chart></div>
  <nav class="tabs">${TABS.map(t=>'<button data-tab="'+t[0]+'">'+ic(t[1])+t[2]+'</button>').join('')}</nav>
  <div class="pane" data-pane="mix">${mix}<div class="row"><label class="f">Đếm nhịp ${sel('countBars',[[0,'Không'],[1,'1 ô'],[2,'2 ô']])}</label><label class="f">Giọng ${sel('voice',[['piper','Nữ · neural (mới)'],['female','Nữ · Flite (cũ)'],['click','Chỉ tiếng gõ'],['off','Tắt']])}</label><label class="f"><input type="checkbox" data-k="click"${st.click?' checked':''}> Metronome khi chơi</label></div></div>
  <div class="pane" data-pane="arr"><div class="row"><span class="hint">Mẫu:</span><button class="btn sm" data-preset="basic">Đệm hát cơ bản</button><button class="btn sm" data-preset="hymn">Thánh ca</button><button class="btn sm" data-preset="band">Band đầy đủ</button></div><div data-secs></div>
   <div class="row"><select data-addtype>${Object.keys(SEC).filter(k=>k!=='song').map(k=>'<option value="'+k+'">'+SEC[k].label+'</option>').join('')}</select><button class="btn sm" data-act="addsec">${ic('plus')} Thêm đoạn</button></div>
   <label class="f" style="display:grid">Vòng hợp âm mặc định (mỗi từ = 1 ô; “G.D” = 2 hợp âm trong 1 ô)<input type="text" data-k="prog" value="${esc(st.prog)}" placeholder="${esc(defaultProgText(S))}"></label><div class="err" data-proger></div>
   <label class="f"><input type="checkbox" data-k="ending"${st.ending?' checked':''}> Kết bài: nhấn hợp âm cuối + crash</label></div>
  <div class="pane" data-pane="style"><label class="f">Phong cách trống / bass ${sel('style',STYLES)}</label><label class="f">Đệm hợp âm ${sel('comp',[['auto','Tự động theo phong cách'],['pad','Pad (nền kéo dài)'],['strum','Rải / quạt'],['arp','Arpeggio'],['off','Tắt']])}</label>
   <div class="hint">Mức trống từng đoạn (Không / Nhẹ / Vừa / Mạnh), bật–tắt bass và hợp âm chỉnh ở tab Cấu trúc. Trống tự thêm fill cuối mỗi đoạn và crash đầu chorus.</div></div>
  <div class="pane" data-pane="align" data-align></div>
  <div class="pane" data-pane="parts" data-parts></div>
  <div class="pane" data-pane="out"><div class="hint">Xuất backing track (trống + bass + hợp âm theo cấu trúc hiện tại) thành file WAV để dùng ngoài app.</div>
   <label class="f"><input type="checkbox" data-x="beat"> Kèm Beat (file)</label><label class="f"><input type="checkbox" data-x="vocal"> Kèm Vocal (file)</label><label class="f"><input type="checkbox" data-x="parts"> Kèm bè tổng phổ đang bật</label>
   <button class="btn pri" data-act="export">${ic('download')} Xuất WAV</button><div class="hint" data-exp></div></div>`;}

 function chips(){const c=[];c.push(S.blank?'<span class="chip warn">Chưa có MusicXML</span>':'<span class="chip">MusicXML · '+S.measures.length+' ô · '+S.beats+'/'+S.beatType+' · Tông '+(flat()?FLAT:SHARP)[mod12((S.fifths*7)+(S.mode==='minor'?9:0)+st.shift)]+(S.mode==='minor'?'m':'')+'</span>');
  c.push('<span class="chip'+(S.hasChords?'':' off')+'">'+(S.hasChords?'Có hợp âm trong bản nhạc':'Chưa có hợp âm → dùng vòng hợp âm')+'</span>');
  c.push('<span class="chip'+(files.beat.url?'':' off')+'">Beat '+(files.beat.url?(files.beat.buf?'✓ đã tải':'có'):'không')+'</span>');c.push('<span class="chip'+(files.vocal.url?'':' off')+'">Vocal '+(files.vocal.url?(files.vocal.buf?'✓ đã tải':'có'):'không')+'</span>');
  if(files.beat.url&&Math.abs(st.bpm-st.fileBpm)>.5)c.push('<span class="chip warn">Tempo ≠ file ('+st.fileBpm+'): beat/vocal tạm tắt</span>');return c.join('');}
 function refreshBars(){bars=buildBars(S,Object.assign(cfgFor(),{startBar:1,endBar:0}));
  const el=$('[data-chart]');if(!el)return;const fl=flat();
  el.innerHTML=bars.map((b,i)=>{const lab=b.chords.slice().sort((x,y)=>x.q-y.q).map(c=>chordLabel(c,st.shift,fl)).filter((x,j,a)=>j===0||x!==a[j-1]);
   const start=st.mode==='score'?(b.src+1===st.startBar):(i===st.startIdx);
   return '<button class="cell t-'+b.type+(start?' start':'')+'" data-bar="'+i+'">'+(b.first&&st.mode==='arrange'?'<em>'+esc((SEC[b.type]||SEC.verse).label)+'</em>':'')+'<i>'+(b.src!=null?S.measures[b.src].n:'·')+'</i>'+lab.map(esc).join(' ')+'</button>';}).join('');
  const sec=bars.length?bars[bars.length-1].qStart+bars[bars.length-1].qLen:0;$('[data-hint]').textContent=bars.length+' ô · '+Math.round(sec*60/st.bpm)+' giây';}
 function secs(){const el=$('[data-secs]');if(!el)return;
  el.innerHTML=st.sections.map((s,i)=>'<div class="sec"><label>Đoạn<select data-sec="'+i+'" data-f="type">'+Object.keys(SEC).filter(k=>k!=='song').map(k=>'<option value="'+k+'"'+(s.type===k?' selected':'')+'>'+SEC[k].label+'</option>').join('')+'</select></label>'+
   '<label>Số ô<input type="number" min="1" max="64" data-sec="'+i+'" data-f="bars" value="'+s.bars+'"></label>'+
   '<label>Nguồn hợp âm<select data-sec="'+i+'" data-f="src"><option value="prog"'+(s.src==='prog'?' selected':'')+'>Vòng hợp âm</option><option value="score"'+(s.src==='score'?' selected':'')+'>Theo bản nhạc</option></select></label>'+
   (s.src==='score'?'<label>Từ ô số<input type="number" min="1" data-sec="'+i+'" data-f="from" value="'+s.from+'"></label>':'<label>Vòng riêng<input type="text" data-sec="'+i+'" data-f="prog" value="'+esc(s.prog)+'" placeholder="mặc định"></label>')+
   '<label>Trống<select data-sec="'+i+'" data-f="drums">'+[[null,'Theo đoạn'],[0,'Không'],[1,'Nhẹ'],[2,'Vừa'],[3,'Mạnh']].map(o=>'<option value="'+o[0]+'"'+(String(s.drums)===String(o[0])?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></label>'+
   '<label><span><input type="checkbox" data-sec="'+i+'" data-f="bass"'+(s.bass!==false?' checked':'')+'> Bass</span><span><input type="checkbox" data-sec="'+i+'" data-f="comp"'+(s.comp!==false?' checked':'')+'> Hợp âm</span></label>'+
   '<div class="tools"><button class="btn sm" data-mv="'+i+':-1" aria-label="Lên">'+ic('up')+'</button><button class="btn sm" data-mv="'+i+':1" aria-label="Xuống">'+ic('down')+'</button><button class="btn sm" data-del="'+i+'" aria-label="Xóa">'+ic('trash')+'</button></div></div>').join('');}
 function partsPane(){const el=$('[data-parts]');if(!el)return;
  el.innerHTML=S.parts.length?'<div class="hint">Bật bè để nghe mẫu bằng âm thanh tổng hợp. Học kèn/band: tắt bè của bạn, giữ các bè còn lại để hòa tấu.</div>'+S.parts.map(p=>'<label class="f"><input type="checkbox" data-part="'+esc(p.id)+'"'+(st.partsOn[p.id]?' checked':'')+'> '+esc(p.name)+' <small>('+p.count+' nốt · '+p.kind+')</small></label>').join(''):'<div class="hint">Bản nhạc không có bè nào để phát.</div>';}
 function refresh(){chips2();refreshBars();secs();partsPane();
  $$('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===st.mode));$$('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===st.tab));$$('[data-pane]').forEach(p=>p.classList.toggle('on',p.dataset.pane===st.tab));
  $$('[data-row]').forEach(r=>{const k=r.dataset.row;const dis=(k==='beat'||k==='vocal')&&!fileUsable(k);r.classList.toggle('dis',dis);r.querySelector('[data-mute]').classList.toggle('on',!!st.mute[k]);r.querySelector('[data-solo]').classList.toggle('on',st.solo===k);});
  if(st.tab==='align')alignPane();applyMix();save();}
 const chips2=()=>{const e=$('[data-chips]');if(e)e.innerHTML=chips();};
 function applyMix(){if(!buses)return;for(const k of BUS){let g=(st.mix[k]==null?1:st.mix[k]);if(st.solo)g=st.solo===k?g:0;else if(st.mute[k])g=0;if((k==='beat'||k==='vocal')&&!fileUsable(k)&&!pvMode)g=0;buses[k].gain.value=g;}}

 /* ---------- Phát ---------- */
 async function play(pv){
  stop();const A=AC();if(!A){alert('Trình duyệt không hỗ trợ Web Audio.');return;}
  const btn=$('[data-act="play"]');
  ctx=new A();try{await ctx.resume();}catch(e){}
  const c=ctx;buses=makeBuses(c,c.destination);
  const need=[];if(!pv&&st.countBars>0&&VOICE_DIR[st.voice])need.push(loadVoice(st.voice));
  ['beat','vocal'].forEach(k=>{if(fileUsable(k)||pv)need.push(loadFile(k));});
  setPos('Đang tải âm thanh…');await Promise.all(need);if(ctx!==c)return;
  chips2();
  let cfg=cfgFor(),startIdx=0;
  if(pv){cfg=Object.assign(cfg,{mode:'score',startBar:pv.from,endBar:pv.from+pv.n-1,bpm:st.fileBpm});}pvMode=!!pv;
  const all=buildBars(S,cfg);if(!all.length){setPos('Không có ô nhịp để phát.');return;}
  if(!pv&&cfg.mode==='arrange')startIdx=clamp(st.startIdx|0,0,all.length-1);
  const bs=all.slice(startIdx);const base=bs[0].qStart;bs.forEach(b=>{b.qStart-=base;});
  const e=genEvents(S,bs,cfg);
  const first=bs[0],spq=60/cfg.bpm,compound=(first.beatType===8&&first.beats%3===0),units=compound?first.beats/3:first.beats,step=(compound?1.5:4/first.beatType)*spq;
  const barSec=first.qLen*spq,nCount=pv?0:st.countBars,countSec=nCount*barSec;
  const t0=c.currentTime+.2,songT=t0+countSec,R=(st.loop&&!pv)?Math.min(40,Math.max(1,Math.ceil(600/Math.max(1,e.total)))):1;
  // đếm nhịp
  const vb=VOICE_DIR[st.voice]?(voiceSets[st.voice]||{}):{};
  for(let b=0;b<nCount;b++)for(let u=0;u<units;u++){const t=t0+b*barSec+u*step;
   const vw=vb[NAMES[Math.min(7,u)]];
   if(vw){const sp=c.createBufferSource();sp.buffer=vw;sp.playbackRate.value=clamp(vw.duration/Math.max(.2,step*.9),1,1.4);const vg=c.createGain();vg.gain.value=1;sp.connect(vg);vg.connect(buses.voice);sp.start(t);}
   else if(st.voice!=='off')clickAt(c,buses.voice,t,u===0,.8);}
  for(let k=0;k<R;k++){const tk=songT+k*e.total;
   if(!pv)scheduleGenerated(c,buses,tk,e,S,st.partsOn);
   if(st.click||pv)for(const q of e.clicks)clickAt(c,buses.click,tk+q.t,q.a,.9);
   if(first.src!=null)['beat','vocal'].forEach(kind=>{if(!(pv?!!files[kind].buf:fileUsable(kind)&&files[kind].buf))return;
    const qAbs=S.measures[first.src].qStart,p=trackOff(kind)+qAbs*60/st.fileBpm,buf=files[kind].buf;let when=tk,off=p,dur=e.total;
    if(off<0){when+=-off;dur+=off;off=0;}if(dur<=0)return;dur=Math.min(dur,Math.max(0,buf.duration-off));if(dur<=0)return;
    const s=c.createBufferSource();s.buffer=buf;s.connect(buses[kind]);s.start(when,off,dur);});}
  applyMix();
  playInfo={t0,songT,total:e.total,R,countSec};btn.innerHTML=ic('play')+' Đang phát';
  stopTimer=setTimeout(()=>stop(),(countSec+e.total*R+1.5)*1000+300);
  const tick=()=>{if(ctx!==c)return;const now=c.currentTime-songT;
   if(now<0){setPos('Đếm nhịp…');}else{const rel=now%Math.max(.001,e.total);let i=0;for(let j=0;j<e.barT.length;j++){if(e.barT[j]<=rel+1e-6)i=j;else break;}
    const b=bs[i];setPos('Ô '+(b.src!=null?S.measures[b.src].n:'—')+' · '+(b.type==='song'?'Bản nhạc':SEC[b.type].label)+' · '+(i+1)+'/'+bs.length);hilite(st.mode==='score'&&!pv&&b.src!=null?b.src:i+startIdx,pv);}
   raf=requestAnimationFrame(tick);};tick();}
 function hilite(i,pv){if(pv)return;$$('.cell').forEach(c=>c.classList.toggle('now',+c.dataset.bar===i));}
 const setPos=t=>{const e=$('[data-pos]');if(e)e.textContent=t;};
 function stop(){pvMode=false;clearTimeout(stopTimer);cancelAnimationFrame(raf);if(ctx){try{ctx.close();}catch(e){}ctx=null;}buses=null;playInfo=null;
  const b=root&&$('[data-act="play"]');if(b)b.innerHTML=ic('play')+' Phát';setPos('Sẵn sàng');$$('.cell.now').forEach(c=>c.classList.remove('now'));}

 /* ---------- Căn Beat / Vocal ---------- */
 function alignPane(){const el=$('[data-align]');if(!el)return;
  const has=files.beat.url||files.vocal.url;
  if(!el.dataset.built){el.dataset.built='1';el.innerHTML=!has?'<div class="hint">Bài này chưa có file Beat / Vocal. Gắn file trong trình soạn bài (hoặc cấu hình module band) rồi quay lại đây.</div>':
   `<div class="row"><label class="f">Track <select data-k="track"><option value="beat">Beat</option><option value="vocal">Vocal</option></select></label>
    <label class="f">Tempo gốc của file <input type="number" min="30" max="300" step="0.1" data-k="fileBpm" value="${st.fileBpm}"> BPM</label></div>
    <div class="row"><label class="f">Điểm ô 1 trong file <input type="number" step="0.001" data-off value="${trackOff(st.track)}"> giây</label>
     ${[-250,-50,-10,10,50,250].map(n=>'<button class="btn sm" data-nudge="'+n+'">'+(n>0?'+':'')+n+' ms</button>').join('')}</div>
    <label class="f"><input type="checkbox" data-k="vocalLink"${st.vocalLink?' checked':''}> Vocal dùng chung độ lệch với Beat</label>
    <div class="row"><label class="f">Zoom <select data-k="viewSpan">${[[10,'10 giây'],[20,'20 giây'],[40,'40 giây'],[9999,'Cả file']].map(o=>'<option value="'+o[0]+'"'+(st.viewSpan==o[0]?' selected':'')+'>'+o[1]+'</option>').join('')}</select></label><input type="range" min="0" max="100" step="0.1" data-view value="0" style="flex:1 1 160px"></div>
    <canvas data-wave></canvas><div class="hint">Vạch xanh = đầu mỗi ô nhịp theo MusicXML (đánh số). Chạm vào sóng để đặt marker đỏ tại điểm nhịp 1 bạn nghe thấy.</div>
    <div class="row"><button class="btn sm" data-act="detect">Tự dò điểm bắt đầu</button><label class="f">Đặt ô <input type="number" min="1" data-mk value="1"> tại marker</label><button class="btn sm" data-act="setmk">Áp dụng</button></div>
    <div class="row"><label class="f">Nghe thử <input type="number" min="1" data-pvfrom value="1"> + 4 ô (có click)</label><button class="btn sm pri" data-act="preview">${ic('play')} Nghe thử</button></div>
    <div class="row" data-saverow style="display:none"><button class="btn sm pri" data-act="saveoff">Lưu độ lệch cho bài học</button><span class="hint" data-savemsg>Độ lệch đã lưu được Piano / Đệm hát và Band Studio dùng chung.</span></div>
    <div class="hint">Lưu ý: Beat/vocal có sẵn chỉ chạy đúng tempo gốc. Muốn đổi tempo hoặc đổi tông, dùng chế độ Tự tạo backing (trống/bass/hợp âm tổng hợp).</div><div class="err" data-aerr></div>`;
   if(has){loadFile('beat');loadFile('vocal');Promise.all([files.beat.loading,files.vocal.loading]).then(()=>{chips2();drawWave();const er=$('[data-aerr]');if(er)er.textContent=[files.beat.err&&'Beat: '+files.beat.err,files.vocal.err&&'Vocal: '+files.vocal.err].filter(Boolean).join(' · ');});}}
  showSave();drawWave();}
 function drawWave(){const cv=$('[data-wave]');if(!cv)return;const buf=files[st.track].buf||files.beat.buf||files.vocal.buf;const W=cv.clientWidth||600,Hh=120,dpr=window.devicePixelRatio||1;cv.width=W*dpr;cv.height=Hh*dpr;const g=cv.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,W,Hh);
  if(!buf){g.fillStyle='#8896aa';g.font='13px system-ui';g.fillText('Đang tải / chưa có file âm thanh…',12,64);return;}
  const span=Math.min(st.viewSpan,buf.duration),v0=clamp(st.viewStart,0,Math.max(0,buf.duration-span)),data=buf.getChannelData(0),sr=buf.sampleRate,spp=span*sr/W,stride=Math.max(1,Math.floor(spp/40));
  g.fillStyle='#8db4f0';for(let x=0;x<W;x++){const i0=Math.floor(v0*sr+x*spp),i1=Math.min(data.length,Math.floor(i0+spp));let mn=0,mx=0;for(let i=i0;i<i1;i+=stride){const v=data[i];if(v<mn)mn=v;if(v>mx)mx=v;}g.fillRect(x,Hh/2-mx*Hh/2,1,Math.max(1,(mx-mn)*Hh/2));}
  const off=trackOff(st.track);g.font='10px system-ui';
  S.measures.forEach((M,i)=>{const t=off+M.qStart*60/st.fileBpm;if(t<v0||t>v0+span)return;const x=(t-v0)/span*W;g.strokeStyle='#0b57d0';g.lineWidth=1;g.beginPath();g.moveTo(x,0);g.lineTo(x,Hh);g.stroke();if(span<=60||i%4===0){g.fillStyle='#0b57d0';g.fillText(M.n,x+2,10);}});
  if(st.marker!=null&&st.marker>=v0&&st.marker<=v0+span){const x=(st.marker-v0)/span*W;g.strokeStyle='#d93025';g.lineWidth=2;g.beginPath();g.moveTo(x,0);g.lineTo(x,Hh);g.stroke();}}
 function detectOnset(buf){const d0=buf.getChannelData(0),sr=buf.sampleRate,w=Math.floor(sr*.01),n=Math.floor(d0.length/w),rms=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(let j=0;j<w;j+=2){const v=d0[i*w+j];s+=v*v;}rms[i]=Math.sqrt(s/(w/2));}
  const sorted=[...rms].sort((a,b)=>a-b),p95=sorted[Math.floor(n*.95)]||0,th=Math.max(.01,p95*.18);for(let i=0;i<n;i++)if(rms[i]>th)return i*w/sr;return 0;}
 function setOff(v){v=Math.round(v*1000)/1000;if(st.track==='vocal'&&!st.vocalLink)st.vocalOffset=v;else st.beatOffset=v;const i=$('[data-off]');if(i)i.value=v;drawWave();save();}

 async function saveOffsets(){const m=$('[data-savemsg]');if(!canSave()){m.textContent='Chỉ Admin / Giáo viên của bài mới lưu được.';return;}m.textContent='Đang lưu…';
  try{const f=new FormData();f.append('action','tnm_audio_offsets_save');f.append('csrf',sess.csrf);f.append('lesson',String(d.id));f.append('beat',String(st.beatOffset));f.append('demo',String(st.vocalLink?st.beatOffset:st.vocalOffset));
   const r=await fetch(BASE+'api/index.php',{method:'POST',body:f,credentials:'same-origin'});const j=await r.json();if(!j||!j.success)throw Error((j&&j.data&&j.data.message)||'Lỗi lưu');
   m.textContent='Đã lưu. Piano / Đệm hát sẽ dùng độ lệch này khi mở lại bài.'+(Math.min(st.beatOffset,st.vocalLink?st.beatOffset:st.vocalOffset)<0?' (Piano chỉ hỗ trợ độ lệch ≥ 0.)':'');}
  catch(e){m.textContent='Không lưu được: '+e.message;}}

 /* ---------- Xuất WAV ---------- */
 async function exportWav(){const out=$('[data-exp]'),O=OAC();if(!O){out.textContent='Trình duyệt không hỗ trợ xuất.';return;}
  out.textContent='Đang tạo…';const cfg=cfgFor(),bs=buildBars(S,cfg);if(!bs.length){out.textContent='Không có ô nhịp.';return;}const e=genEvents(S,bs,cfg);
  const want=k=>$('[data-x="'+k+'"]').checked;const sr=44100,len=Math.ceil((e.total+2.5)*sr);const oc=new O(2,len,sr);const mb=makeBuses(oc,oc.destination);
  for(const k of BUS){let g=st.mix[k]==null?1:st.mix[k];mb[k].gain.value=g;}
  const po={};if(want('parts'))S.parts.forEach(p=>po[p.id]=!!st.partsOn[p.id]);
  scheduleGenerated(oc,mb,0,e,S,po);
  if(bs[0].src!=null)for(const kind of['beat','vocal']){if(!want(kind)||!files[kind].url||st.mode!=='score'||Math.abs(st.bpm-st.fileBpm)>.5)continue;const b=await loadFile(kind);if(!b)continue;
   let off=trackOff(kind)+S.measures[bs[0].src].qStart*60/st.fileBpm,when=0,dur=e.total;if(off<0){when=-off;dur+=off;off=0;}dur=Math.min(dur,b.duration-off);if(dur>0){const s=oc.createBufferSource();s.buffer=b;s.connect(mb[kind]);s.start(when,off,dur);}}
  const rendered=await oc.startRendering();const blob=encodeWav(rendered);const url=URL.createObjectURL(blob);
  const name=((d.title||'backing').replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,40)||'backing')+'-'+st.bpm+'bpm.wav';
  out.innerHTML='Xong · '+Math.round(rendered.duration)+' giây · <a href="'+url+'" download="'+esc(name)+'" target="_blank" rel="noopener">Tải '+esc(name)+'</a>';}

 /* ---------- Sự kiện ---------- */
 function wire(){
  root.addEventListener('click',e=>{const t=e.target.closest('button,canvas');if(!t||!root.contains(t))return;
   if(t.dataset.act==='play'){play();return;}if(t.dataset.act==='stop'){stop();return;}
   if(t.dataset.mode){st.mode=t.dataset.mode;if(st.mode==='arrange'){st.mute.drums=st.mute.bass=st.mute.comp=false;}stop();refresh();return;}
   if(t.dataset.tab){st.tab=t.dataset.tab;refresh();return;}
   if(t.dataset.mute){const k=t.dataset.mute;st.mute[k]=!st.mute[k];refresh();return;}
   if(t.dataset.solo){st.solo=st.solo===t.dataset.solo?'':t.dataset.solo;refresh();return;}
   if(t.dataset.bar!=null){const b=bars[+t.dataset.bar];if(b){if(st.mode==='score')st.startBar=b.src+1;else st.startIdx=+t.dataset.bar;$('[data-k="startBar"]').value=st.startBar;refresh();}return;}
   if(t.dataset.preset){st.sections=presets(t.dataset.preset,S);st.mode='arrange';st.mute.drums=st.mute.bass=st.mute.comp=false;refresh();return;}
   if(t.dataset.act==='addsec'){const type=$('[data-addtype]').value;st.sections.push({type,bars:4,src:'prog',from:1,prog:'',drums:null,bass:true,comp:true});refresh();return;}
   if(t.dataset.mv){const[i,dir]=t.dataset.mv.split(':').map(Number),j=i+dir;if(j>=0&&j<st.sections.length){[st.sections[i],st.sections[j]]=[st.sections[j],st.sections[i]];refresh();}return;}
   if(t.dataset.del!=null){st.sections.splice(+t.dataset.del,1);refresh();return;}
   if(t.dataset.nudge){const cur=trackOff(st.track);setOff(cur+Number(t.dataset.nudge)/1000);return;}
   if(t.dataset.act==='detect'){const b=files[st.track].buf;if(b){st.marker=detectOnset(b);st.viewStart=Math.max(0,st.marker-2);drawWave();}return;}
   if(t.dataset.act==='setmk'){if(st.marker==null){$('[data-aerr]').textContent='Chưa có marker: chạm vào sóng hoặc bấm “Tự dò”.';return;}const n=clamp(Number($('[data-mk]').value)||1,1,S.measures.length);setOff(st.marker-S.measures[n-1].qStart*60/st.fileBpm);$('[data-aerr]').textContent='';return;}
   if(t.dataset.act==='saveoff'){saveOffsets();return;}
   if(t.dataset.act==='preview'){const n=clamp(Number($('[data-pvfrom]').value)||1,1,S.measures.length);play({from:n,n:4});return;}
   if(t.dataset.act==='export'){exportWav().catch(er=>{$('[data-exp]').textContent='Lỗi: '+er.message;});return;}
   if(t.tagName==='CANVAS'){const buf=files[st.track].buf||files.beat.buf;if(!buf)return;const r=t.getBoundingClientRect(),span=Math.min(st.viewSpan,buf.duration),v0=clamp(st.viewStart,0,Math.max(0,buf.duration-span));st.marker=v0+(e.clientX-r.left)/r.width*span;drawWave();}
  });
  root.addEventListener('input',e=>{const t=e.target;
   if(t.dataset.mix){st.mix[t.dataset.mix]=Number(t.value);applyMix();save();return;}
   if(t.dataset.off!==undefined){const v=Number(t.value);if(isFinite(v))setOff(v);return;}
   if(t.dataset.view!==undefined){const buf=files[st.track].buf;if(buf){st.viewStart=(Number(t.value)/100)*Math.max(0,buf.duration-Math.min(st.viewSpan,buf.duration));drawWave();}return;}
   if(t.dataset.k==='bpm'){st.bpm=Number(t.value);$('[data-v="bpm"]').textContent=st.bpm;chips2();refreshBars();save();return;}
  });
  root.addEventListener('change',e=>{const t=e.target;
   if(t.dataset.sec!=null){const s=st.sections[+t.dataset.sec],f=t.dataset.f;s[f]=t.type==='checkbox'?t.checked:(f==='bars'||f==='from')?Math.max(1,Number(t.value)||1):(f==='drums'?(t.value===''||t.value==='null'?null:Number(t.value)):t.value);refresh();return;}
   if(t.dataset.part){st.partsOn[t.dataset.part]=t.checked;save();return;}
   const k=t.dataset.k;if(!k)return;let v=t.type==='checkbox'?t.checked:t.value;
   if(['bpm','shift','countBars','startBar','endBar','fileBpm','viewSpan'].includes(k))v=Number(v)||0;
   if(k==='startBar')v=clamp(v||1,1,S.measures.length);if(k==='endBar'&&v&&v<st.startBar)v=st.startBar;
   st[k]=v;
   if(k==='prog'){const bad=parseProg(v).bad;$('[data-proger]').textContent=bad.length?'Không hiểu: '+bad.join(', '):'';}
   if(k==='track'){const i=$('[data-off]');if(i)i.value=trackOff(st.track);}
   if(k==='shift'||k==='voice'||k==='countBars'){if(ctx)stop();}
   refresh();});
 }
 return function cleanup(){dead=true;try{stop();}catch(e){}};
}

const plugin={render,mount};
(window.TNMLessonPlugins=window.TNMLessonPlugins||{})[KEY]=plugin;
})();
