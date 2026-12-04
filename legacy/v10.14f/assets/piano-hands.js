/* V10.14 — optional, silent piano-hand follower: cut-out line-art hands (hands/*.png) driven by an IK finger model; procedural hands as fallback. */
(()=>{
'use strict';
const NS='http://www.w3.org/2000/svg';
const black=m=>[1,3,6,8,10].includes(((m%12)+12)%12);
const whitePosition=m=>{
 const octave=Math.floor(m/12),pc=((m%12)+12)%12;
 return octave*7+[0,.5,1,1.5,2,3,3.5,4,4.5,5,5.5,6][pc];
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const median=a=>{a=[...a].sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:0};
const eventKey=(part,staff,voice,t,midi)=>[part,staff,voice,Number(t).toFixed(6),midi].join('|');
function readNotation(xml){
 const map=new Map(),parts=[...new DOMParser().parseFromString(xml,'application/xml').querySelectorAll('score-partwise > part')];
 const measures=parts.map(p=>[...p.querySelectorAll(':scope > measure')]);
 const division=[],clefs=[];let at=0;
 const steps={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 for(let m=0;m<Math.max(0,...measures.map(a=>a.length));m++){
  let measureDuration=.25;
  parts.forEach((p,part)=>{
   const measure=measures[part][m];if(!measure)return;
   const d=measure.querySelector(':scope > attributes > divisions');if(d)division[part]=Math.max(1,Number(d.textContent)||1);
   const div=division[part]||1;clefs[part]=clefs[part]||new Map();
   measure.querySelectorAll(':scope > attributes > clef').forEach(c=>clefs[part].set((Number(c.getAttribute('number'))||1)-1,c.querySelector('sign')?.textContent||'G'));
   let pos=0,last=0;
   for(const n of measure.children){
    if(n.tagName==='backup'){pos=Math.max(0,pos-Number(n.querySelector('duration')?.textContent||0));continue;}
    if(n.tagName==='forward'){pos+=Number(n.querySelector('duration')?.textContent||0);measureDuration=Math.max(measureDuration,pos/div);continue;}
    if(n.tagName!=='note')continue;
    const duration=Number(n.querySelector(':scope > duration')?.textContent)||0;
    const chord=!!n.querySelector(':scope > chord'),start=chord?last:pos;
    const staff=(Number(n.querySelector(':scope > staff')?.textContent)||1)-1,voice=n.querySelector(':scope > voice')?.textContent||'1';
    const pitch=n.querySelector(':scope > pitch');
    if(pitch){
     const step=pitch.querySelector('step')?.textContent,oct=Number(pitch.querySelector('octave')?.textContent),alt=Number(pitch.querySelector('alter')?.textContent)||0;
     const midi=(oct+1)*12+(steps[step]??0)+alt;
     const f=n.querySelector('notations technical fingering');
     const text=String(f?.textContent||'').trim();
     // A substitution such as 1-2 is not silently presented as a single finger.
     const finger=/^[1-5]$/.test(text)?Number(text):null;
     const hand=clefs[part].get(staff)==='F'?'left':clefs[part].get(staff)==='G'?'right':null;
     const when=at+start/div,info={finger,hand,key:eventKey(part,staff,voice,when,midi)};
     map.set(eventKey(part,staff,voice,when,midi),info);
     // Tolerant fallbacks: any voice, and times rounded to a millisecond.
     const loose=wildKey(part,staff,when,midi);if(!map.has(loose)||finger)map.set(loose,info);
    }
    last=start;if(!chord)pos+=duration;
    measureDuration=Math.max(measureDuration,pos/div,(start+duration)/div);
   }
  });
  at+=Math.max(.25,measureDuration);
 }
 return map;
}
const wildKey=(part,staff,t,midi)=>[part,staff,'*',Number(t).toFixed(3),midi].join('|');
function lookupNotation(map,part,staff,voice,t,midi){
 return map.get(eventKey(part,staff,voice,t,midi))||map.get(wildKey(part,staff,t,midi))||null;
}

// V10.9 fingering: written numbers always win; unwritten notes are planned with
// the Parncutt-style span table (comfortable stretch / thumb crossing / repeated
// notes keep the same finger) and a small hand-position drift cost.
const PT={'1-2':[-5,-3,1,5,8,10],'1-3':[-4,-2,3,7,10,12],'1-4':[-3,-1,5,9,12,14],'1-5':[-2,0,7,10,12,13],'2-3':[1,1,1,2,3,5],'2-4':[1,1,3,4,6,8],'2-5':[2,2,5,6,10,11],'3-4':[1,1,1,2,2,4],'3-5':[1,1,3,4,6,8],'4-5':[1,1,1,2,3,5]};
const spans=[0,0,1.15,2.25,3.2,4.25];
const unary=[0,.2,0,0,.5,.3];
function combinations(n,start=1,prefix=[],out=[]){
 if(prefix.length===n){out.push(prefix);return out;}
 for(let f=start;f<=5-(n-prefix.length)+1;f++)combinations(n,f+1,[...prefix,f],out);
 return out;
}
function pairCost(a,b,hand){
 if(a.finger===b.finger||!a.finger||!b.finger)return 0;
 const lo=a.finger<b.finger?a:b,hi=lo===a?b:a;
 const s=hand==='right'?hi.midi-lo.midi:lo.midi-hi.midi;
 const [minP,minC,minR,maxR,maxC,maxP]=PT[lo.finger+'-'+hi.finger];
 let c=0;
 if(s>maxR)c+=(s-maxR)*.5;else if(s<minR)c+=(minR-s)*.5;
 if(s>maxC)c+=(s-maxC)*2;else if(s<minC)c+=(minC-s)*2;
 if(s>maxP||s<minP)c+=18;
 if(s<0&&lo.finger===1)c+=.8; // thumb passing under/over
 return c;
}
function candidates(notes,hand,pitch){
 const sorted=[...notes].sort((a,b)=>a.midi-b.midi);
 const uniq=[];sorted.forEach(n=>{const u=uniq.find(x=>x.midi===n.midi);if(u){u.hint=u.hint||n.hint;}else uniq.push({midi:n.midi,hint:n.hint});});
 const direction=hand==='right'?1:-1,options=[];
 const expand=map=>sorted.map(note=>({note,finger:map.get(note.midi)||null}));
 const centerOf=pairs=>median(pairs.filter(p=>p.finger).map(p=>whitePosition(p.note.midi+pitch)-direction*spans[p.finger]));
 const build=fingers=>{ // fingers aligned with uniq (ascending pitch)
  const map=new Map(uniq.map((u,i)=>[u.midi,fingers[i]]));
  const pairs=expand(map);
  let cost=0;const items=uniq.map((u,i)=>({midi:u.midi,finger:fingers[i]}));
  items.forEach((it,i)=>{
   cost+=uniq.length===1?unary[it.finger]:unary[it.finger]*.5;
   const b=black(it.midi+pitch);
   if(b&&it.finger===1)cost+=1;else if(b&&it.finger===5)cost+=.4;
   for(let j=i+1;j<items.length;j++)cost+=pairCost(it,items[j],hand);
  });
  return {pairs,center:centerOf(pairs),cost};
 };
 if(uniq.length>5){
  // More notes than fingers: the hand can only show five of them.
  const n=uniq.length,idx=[...new Set([0,Math.round((n-1)/4),Math.round((n-1)/2),Math.round(3*(n-1)/4),n-1])];
  const fingers=hand==='right'?combinations(idx.length)[0]:[...combinations(idx.length)[0]].reverse();
  const map=new Map(idx.map((k,i)=>[uniq[k].midi,fingers[i]]));
  const pairs=expand(map);
  return [{pairs,center:centerOf(pairs),cost:20}];
 }
 for(const combo of combinations(uniq.length)){
  const fingers=hand==='right'?combo:[...combo].reverse();
  if(uniq.some((u,i)=>u.hint&&u.hint!==fingers[i]))continue;
  options.push(build(fingers));
 }
 if(!options.length){ // unusual written chord fingering is respected as written
  const base=hand==='right'?combinations(uniq.length)[0]:combinations(uniq.length)[0]?.slice().reverse();
  const fingers=uniq.map((u,i)=>u.hint||base?.[i]||1);
  const map=new Map(uniq.map((u,i)=>[u.midi,fingers[i]]));
  const pairs=expand(map);
  options.push({pairs,center:centerOf(pairs),cost:30});
 }
 return options;
}
function transition(previous,current,hand,held=[]){
 if(!previous)return 0;
 const shift=Math.abs(current.center-previous.center);
 let cost=shift*.22;
 for(const a of held){
  for(const b of current.pairs){
   if(a.note.end>b.note.q+1e-7&&a.note.midi!==b.note.midi&&a.finger&&a.finger===b.finger)cost+=b.note.hint?60:1000;
  }
 }
 // Compare each new note with the closest note of the previous attack.
 let sequential=0;
 for(const b of current.pairs){
  if(!b.finger)continue;
  let a=null,best=1e9;
  for(const p of previous.pairs){if(!p.finger)continue;const dist=Math.abs(p.note.midi-b.note.midi);if(dist<best){best=dist;a=p;}}
  if(!a)continue;
  const s=b.note.midi-a.note.midi,A={finger:a.finger,midi:a.note.midi},B={finger:b.finger,midi:b.note.midi};
  let c=0;
  if(s===0)c=a.finger===b.finger?0:5;
  else if(a.finger===b.finger)c=Math.abs(s)<=2?4:Math.abs(s)<=4?3:1.8;
  else c=pairCost(A,B,hand);
  sequential+=c;
 }
 if(current.pairs.length)sequential/=Math.max(1,Math.min(current.pairs.length,3));
 const first=current.pairs[0]?.note,last=previous.pairs.at(-1)?.note;
 const rest=first&&last?first.q-Math.max(...previous.pairs.map(p=>p.note.end)):0;
 if(rest>.2)sequential*=.45;
 return cost+sequential;
}
function planFingering(state){
 const notation=readNotation(state.xml),base=state.mapTranspose,staffs=new Set(state.events.map(e=>e.part+':'+e.staff));
 const lanes={left:[],right:[]};
 const groups=state.groups||[],limits=[];let boundary=Infinity;
 // Ties may not continue across a repeat/DS jump into another source position.
 for(let i=groups.length-1;i>=0;i--){
  const next=groups[i+1],g=groups[i];
  if(next&&Math.abs((next.sourceT-g.sourceT)-(next.t-g.t))>1e-6)boundary=next.t;
  limits[i]=boundary;
 }
 groups.forEach((g,index)=>g.events.forEach(e=>{
  const original=Number(e.midi)-base;
  const annotation=lookupNotation(notation,e.part,e.staff,e.voice,e.t,original);
  if(annotation)annotation.used=true;
  let hand=annotation?.hand;
  if(state.mode==='left')hand='left';else if(state.mode==='right')hand='right';
  if(!hand)hand=staffs.size>1?(e.staff>0||e.part>0?'left':'right'):(original<60?'left':'right');
  lanes[hand].push({source:e,q:Number(g.t),end:Math.min(Number(g.t)+Number(e.d),limits[index]),midi:original,hint:annotation?.finger||null,hand});
 }));
 for(const hand of ['left','right']){
  const notes=lanes[hand].sort((a,b)=>a.q-b.q||a.midi-b.midi),attacks=[];
  notes.forEach(n=>{let a=attacks.at(-1);if(!a||Math.abs(a.q-n.q)>1e-7){a={q:n.q,notes:[]};attacks.push(a);}a.notes.push(n);});
  let beam=[{cost:0,choice:null,parent:null,held:[]}];
  for(const a of attacks){
   const options=candidates(a.notes,hand,state.pitch),next=[];
   options.forEach(choice=>{
    let best=null;
    for(const previous of beam){
     const held=previous.held.filter(p=>p.note.end>a.q+1e-7);
     const cost=previous.cost+choice.cost+transition(previous.choice,choice,hand,held);
     if(!best||cost<best.cost)best={cost,choice,parent:previous,held:[...held,...choice.pairs]};
    }
    next.push(best);
   });
   beam=next.sort((a,b)=>a.cost-b.cost).slice(0,24);
  }
  let node=beam[0];while(node?.choice){node.choice.pairs.forEach(p=>{p.note.finger=p.finger;p.note.suggested=!p.note.hint;});node=node.parent;}
  // Established one-octave major-scale patterns take precedence over the
  // general planner, but never replace written finger numbers.
  for(let i=0;i+7<attacks.length;i++){
   const run=attacks.slice(i,i+8);
   if(run.some(a=>a.notes.length!==1||a.notes[0].hint))continue;
   const ns=run.map(a=>a.notes[0]);
   if(ns.slice(0,-1).some((n,j)=>n.end>ns[j+1].q+1e-7))continue;
   const ascending=ns[7].midi>ns[0].midi;
   const ordered=ascending?ns:[...ns].reverse();
   if(ordered.slice(1).some((n,j)=>n.midi-ordered[j].midi!==[2,2,1,2,2,2,1][j]))continue;
   const pc=((ordered[0].midi+state.pitch)%12+12)%12;
   if(![0,2,4,5,7,9,11].includes(pc))continue;
   let pattern=hand==='right'?(pc===5?[1,2,3,4,1,2,3,4]:[1,2,3,1,2,3,4,5]):(pc===11?[4,3,2,1,4,3,2,1]:[5,4,3,2,1,3,2,1]);
   if(!ascending)pattern=[...pattern].reverse();
   ns.forEach((n,j)=>n.finger=pattern[j]);
   i+=6;
  }
  let max=0;notes.forEach(n=>{max=Math.max(max,n.end);n.maxEnd=max;});
 }
 lanes.unmatched=[...new Set(notation.values())].filter(v=>v.finger&&!v.used).map(v=>v.key);
 return lanes;
}

function activeAt(notes,q,loop){
 let lo=0,hi=notes.length-1,best=-1;
 while(lo<=hi){const mid=(lo+hi)>>1;if(notes[mid].q<=q+1e-7){best=mid;lo=mid+1;}else hi=mid-1;}
 const out=[];
 for(let i=best;i>=0&&notes[i].maxEnd>q+1e-7;i--){
  const n=notes[i];if(n.end<=q+1e-7||loop&&n.q<loop.start-1e-7)continue;
  out.push(n);
 }
 return out;
}
function upcoming(notes,q){return notes.find(n=>n.q>=q-1e-7)||notes.at(-1)||null;}
function svgElement(tag,attrs={},parent){
 const el=document.createElementNS(NS,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);if(parent)parent.appendChild(el);return el;
}
let uid=0;
// V10.9: the SVG layer now only carries the hand caption; the hands themselves
// are painted on the canvas by the soft procedural renderer below.
function makeHand(svg,hand,id){
 const root=svgElement('g',{'data-hand':hand,class:'tnm-hand-model'},svg),color=hand==='right'?'#2e9d62':'#b57d0c';
 const fingers=[];
 for(let f=1;f<=5;f++)fingers.push({g:svgElement('g',{'data-finger':f},root)});
 const label=svgElement('text',{'text-anchor':'middle','font-size':10,'font-weight':650,fill:color},root);label.textContent=hand==='right'?'TAY PHẢI':'TAY TRÁI';
 return {root,fingers,label,cx:null,color};
}
const TAU=Math.PI*2;
// Hand size: one white key is the unit, but a shallow key never gets a giant
// hand (u is capped by the key depth), so hands stay in proportion to the
// keyboard for any number of visible keys. TIP_* = where a fingertip lands on
// a white / black key (fraction of key depth from the far end).
const HS=1.05,DEPTH_U=.235,TIP_WHITE=.72,TIP_BLACK=.38,REACH=3.3,THUMB_DROP=.22;
const SKIN={base:'#f2c7a3',line:'#34261f',nail:'#f8e0d0'};
// Right-hand geometry in white-key units; origin is the palm centre, tips point
// to -y. m: knuckle (thumb: wrist joint); L: segment lengths; c: how strongly each
// segment follows the flexion; lim: sideways swing limits (rad); rest: relaxed pose.
const FD=[
 {m:[-1.7,1.0],L:[1.5,1.05,.85],c:[0,.35,1],r:.5,h:.9,tr:[-.1,.45],pm:1.1,lim:[-1.1,-.1],rest:{a:-.4,d:.8,z:.3}},
 {m:[-1.36,-.95],L:[1.5,.95,.78],c:[0,1,1.75],r:.36,h:1.5,tr:[-.3,1.1],pm:1.6,lim:[-.55,.5],rest:{a:-.2,d:.93,z:.3}},
 {m:[-.46,-1.2],L:[1.7,1.05,.85],c:[0,1,1.75],r:.37,h:1.5,tr:[-.3,1.1],pm:1.6,lim:[-.5,.5],rest:{a:-.01,d:.95,z:.32}},
 {m:[.44,-1.1],L:[1.55,1,.8],c:[0,1,1.75],r:.35,h:1.5,tr:[-.3,1.1],pm:1.6,lim:[-.5,.52],rest:{a:.17,d:.92,z:.28}},
 {m:[1.22,-.8],L:[1.15,.68,.64],c:[0,1,1.75],r:.3,h:1.45,tr:[-.3,1.1],pm:1.6,lim:[-.5,.68],rest:{a:.38,d:.86,z:.22}}
];
FD.forEach(f=>{f.len=f.L[0]+f.L[1]+f.L[2];});
const PALM=[[-1.1,2.1],[-1.8,1.6],[-2.12,.7],[-1.95,-.6],[-1.5,-1.3],[-.46,-1.62],[.46,-1.55],[1.2,-1.25],[1.52,-.8],[1.62,.2],[1.4,1.2],[1.1,2.1],[0,2.4]];
// Flexion chain for one finger: segment pitches are t + c[k]*p (rad, downwards
// positive), so a curled finger is automatically foreshortened in the top view.
function fingerChain(fd,a,t,p,h){
 const x0=fd.m[0],y0=fd.m[1];let x=x0,y=y0,z=h;
 const pts=[[x,y]],zs=[z],pit=[];
 for(let k=0;k<3;k++){
  const ang=t+fd.c[k]*p;pit.push(ang);
  // a slight natural curve: the distal segments lean a little towards the middle finger
  const az=a+(fd.off?fd.off[k]:(fd.lean||0)*k),run=fd.L[k]*Math.cos(ang);
  x+=Math.sin(az)*run;y-=Math.cos(az)*run;z-=fd.L[k]*Math.sin(ang);
  pts.push([x,y]);zs.push(z);
 }
 return {pts,zs,pit,a};
}
FD[1].lean=.035;FD[3].lean=-.03;FD[4].lean=-.06;FD[0].lean=.07;
// Choose the two flexion angles that put the fingertip pad at horizontal
// distance dt and height zt; stays close to the previous solution (no popping).
function solveFinger(fd,h,dt,zt,prev){
 const {L,c}=fd;
 const err=(t,p)=>{let d=0,z=h;for(let k=0;k<3;k++){const a=t+c[k]*p;d+=L[k]*Math.cos(a);z-=L[k]*Math.sin(a);}
  const e1=d-dt,e2=z-zt,e3=t-prev[0],e4=p-prev[1];return 4*e1*e1+5*e2*e2+.05*p*p+.35*(e3*e3+e4*e4);};
 let bt=prev[0],bp=prev[1],be=err(bt,bp);
 for(let t=fd.tr[0];t<=fd.tr[1];t+=.1)for(let p=0;p<=fd.pm;p+=.1){const e=err(t,p);if(e<be){be=e;bt=t;bp=p;}}
 let step=.05;
 for(let i=0;i<4;i++){
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const t=bt+a*step,p=Math.max(0,bp+b*step),e=err(t,p);if(e<be){be=e;bt=t;bp=p;}}
  step/=2;
 }
 return [bt,bp];
}
// Finger widths: a little wider at the knuckle, narrowing to the tip, with a soft
// waist between joints and slightly bulging PIP/DIP knuckles.
const RADII=[1,.95,.9,.86];
const radiusAt=(fd,ch,k)=>fd.r*RADII[k]*(1+.03*ch.zs[k]);
function fillCircle(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
function segPoly(ctx,a,ra,b,rb){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,rm=(ra+rb)/2;
 ctx.beginPath();ctx.moveTo(a[0]+nx*ra,a[1]+ny*ra);ctx.lineTo(mx+nx*rm,my+ny*rm);ctx.lineTo(b[0]+nx*rb,b[1]+ny*rb);
 ctx.lineTo(b[0]-nx*rb,b[1]-ny*rb);ctx.lineTo(mx-nx*rm,my-ny*rm);ctx.lineTo(a[0]-nx*ra,a[1]-ny*ra);ctx.closePath();
 return {nx,ny,mx,my,rm};
}
function fillFinger(ctx,fd,ch,from,grow,offX=0,offY=0,skipBase=false){
 for(let k=(skipBase&&from===0?1:from);k<=3;k++)fillCircle(ctx,ch.pts[k][0]+offX,ch.pts[k][1]+offY,radiusAt(fd,ch,k)+grow);
 for(let k=from;k<3;k++){
  const a=[ch.pts[k][0]+offX,ch.pts[k][1]+offY],b=[ch.pts[k+1][0]+offX,ch.pts[k+1][1]+offY];
  segPoly(ctx,a,radiusAt(fd,ch,k)+grow,b,radiusAt(fd,ch,k+1)+grow);ctx.fill();
 }
}
function smoothClosed(ctx,pts,sy=1){
 const n=pts.length,P=i=>pts[(i+n)%n];
 ctx.moveTo(P(0)[0],P(0)[1]*sy);
 for(let i=0;i<n;i++){
  const p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);
  ctx.bezierCurveTo(p1[0]+(p2[0]-p0[0])/6,(p1[1]+(p2[1]-p0[1])/6)*sy,p2[0]-(p3[0]-p1[0])/6,(p2[1]-(p3[1]-p1[1])/6)*sy,p2[0],p2[1]*sy);
 }
 ctx.closePath();
}
// V10.12: flat "pen drawing" hands in the style of the teaching diagram (thin ink outline,
// flat skin colour, nail band at the tip, small knuckle marks).
function paintFingerBody(ctx,fd,ch,dir){
 ctx.fillStyle=SKIN.base;
 for(let k=0;k<3;k++){
  const a=ch.pts[k],b=ch.pts[k+1],ra=radiusAt(fd,ch,k),rb=radiusAt(fd,ch,k+1);
  segPoly(ctx,a,ra,b,rb);ctx.fill();
  fillCircle(ctx,b[0],b[1],rb+.004);
 }
 fillCircle(ctx,ch.pts[0][0],ch.pts[0][1],radiusAt(fd,ch,0)+.004);
}
function paintFingerDetail(ctx,fd,ch,dir,u,flex){
 const hair=Math.max(.03,1.6/u);ctx.lineCap='round';ctx.lineJoin='round';
 ctx.strokeStyle=SKIN.line;ctx.lineWidth=hair;
 const isThumb=fd===FD[0],isPinky=fd===FD[4];
 const seg=(i,j)=>{const a=ch.pts[i],b=ch.pts[j],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;return {a,b,ux:dx/len,uy:dy/len,len};};
 const arc=(cx,cy,ux,uy,half,bow)=>{const nx=-uy,ny=ux;ctx.beginPath();ctx.moveTo(cx-nx*half,cy-ny*half);ctx.quadraticCurveTo(cx+ux*bow,cy+uy*bow,cx+nx*half,cy+ny*half);ctx.stroke();};
 // knuckle marks: a small lens at the middle joint (long fingers), a short dash at the distal joint
 const s1=seg(0,2),p1=ch.pts[1],r1=radiusAt(fd,ch,1);
 if(!isThumb&&!isPinky){
  arc(p1[0]-s1.ux*.1,p1[1]-s1.uy*.1,s1.ux,s1.uy,r1*.62,-.1);
  arc(p1[0]+s1.ux*.12,p1[1]+s1.uy*.12,s1.ux,s1.uy,r1*.62,.1);
 }else{
  arc(p1[0],p1[1],s1.ux,s1.uy,r1*.5,.06);
 }
 const s2=seg(1,3),p2=ch.pts[2],r2=radiusAt(fd,ch,2);
 arc(p2[0],p2[1],s2.ux,s2.uy,r2*.5,.05);
 // nail: rounded band just behind the fingertip
 const e=seg(2,3),rt=radiusAt(fd,ch,3),tip=ch.pts[3];
 const ux=e.len>.05?e.ux:s2.ux,uy=e.len>.05?e.uy:s2.uy,nx=-uy,ny=ux;
 const nw=rt*(isThumb?.5:.66),nl=rt*(isThumb?.85:.95),front=rt*.3;
 const bx=tip[0]+ux*(rt-front),by=tip[1]+uy*(rt-front); // nail free edge
 ctx.beginPath();
 ctx.moveTo(bx-nx*nw,by-ny*nw);
 ctx.bezierCurveTo(bx-nx*nw+ux*.05,by-ny*nw+uy*.05,bx+ux*.08+nx*0,by+uy*.08,bx+nx*nw,by+ny*nw);
 ctx.lineTo(bx+nx*nw-ux*nl,by+ny*nw-uy*nl);
 ctx.quadraticCurveTo(bx-ux*(nl+.12),by-uy*(nl+.12),bx-nx*nw-ux*nl,by-ny*nw-uy*nl);
 ctx.closePath();
 ctx.fillStyle=SKIN.nail;ctx.fill();ctx.stroke();
}
// Paints one hand. `model.rig` holds this frame's finger chains (local units).
function paintHand(ctx,model,u){
 const rig=model.rig;if(!rig)return;
 const dir=model.direction;
 ctx.save();ctx.translate(model.cx,model.cy);ctx.rotate(model.roll||0);ctx.scale(dir*u,u);
 const hair=Math.max(.03,1.6/u),o=hair*.75;
 // wrist and forearm: two ink lines flaring out, fading away downwards
 const arm=ctx.createLinearGradient(0,1.9,0,6.2);arm.addColorStop(0,SKIN.base);arm.addColorStop(.6,SKIN.base);arm.addColorStop(1,'rgba(243,198,160,0)');
 const armLine=ctx.createLinearGradient(0,1.9,0,6.2);armLine.addColorStop(0,'rgba(47,36,32,1)');armLine.addColorStop(.65,'rgba(47,36,32,.7)');armLine.addColorStop(1,'rgba(47,36,32,0)');
 ctx.beginPath();ctx.moveTo(-1.18,2.0);ctx.lineTo(-1.5,6.2);ctx.lineTo(1.5,6.2);ctx.lineTo(1.18,2.0);ctx.closePath();ctx.fillStyle=arm;ctx.fill();
 ctx.lineWidth=hair;ctx.strokeStyle=armLine;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(-1.18,1.9);ctx.lineTo(-1.5,6.2);ctx.stroke();
 ctx.beginPath();ctx.moveTo(1.18,1.9);ctx.lineTo(1.5,6.2);ctx.stroke();
 // faint contact shadow so the hand sits on the keys
 ctx.fillStyle='rgba(30,16,8,.07)';
 ctx.save();ctx.translate(.05*dir,.2);ctx.beginPath();smoothClosed(ctx,PALM);ctx.fill();ctx.restore();
 rig.fingers.forEach(f=>{const z=Math.max(0,f.ch.zs[3]);fillFinger(ctx,f.fd,f.ch,0,0,.05*(1+z*.3),.1+.2*z);});
 const thumb=rig.fingers.find(f=>f.fd===FD[0]),under=!!thumb&&thumb.ch.a>.35;
 if(under){ctx.fillStyle=SKIN.line;fillFinger(ctx,thumb.fd,thumb.ch,0,o);paintFingerBody(ctx,thumb.fd,thumb.ch,dir);paintFingerDetail(ctx,thumb.fd,thumb.ch,dir,u,thumb.flex);}
 // palm: outline then flat colour
 ctx.save();ctx.beginPath();smoothClosed(ctx,PALM);ctx.lineWidth=o*2;ctx.strokeStyle=SKIN.line;ctx.lineJoin='round';ctx.stroke();ctx.restore();
 ctx.fillStyle=SKIN.base;ctx.beginPath();smoothClosed(ctx,PALM);ctx.fill();
 // fingers: lowest fingertips first so a raised finger passes over a pressed one; the thumb goes first
 const order=rig.fingers.filter(f=>!(under&&f===thumb)).sort((a,b)=>(a.fd===FD[0]?-9:0)-(b.fd===FD[0]?-9:0)||a.ch.zs[3]-b.ch.zs[3]);
 order.forEach(f=>{
  ctx.fillStyle=SKIN.line;fillFinger(ctx,f.fd,f.ch,0,o,0,0,true);
  paintFingerBody(ctx,f.fd,f.ch,dir);
  if(f===thumb){ // thumb base melts into the palm (no ring over the palm)
   ctx.save();ctx.beginPath();smoothClosed(ctx,PALM);ctx.clip();
   const tb=f.ch.pts[0],tr=radiusAt(f.fd,f.ch,0)*1.02;ctx.fillStyle=SKIN.base;ctx.beginPath();ctx.arc(tb[0],tb[1],tr,0,TAU);ctx.fill();ctx.restore();
  }
  paintFingerDetail(ctx,f.fd,f.ch,dir,u,f.flex);
 });
 ctx.restore();
}

// ---- V10.14: cut-out art hands. The user's line-art hand is split into a palm piece and
// 3 pieces per finger (hands/hands-{rh,lh}.png + .json). Every piece is drawn with an affine
// transform that pins it to the IK chain joints, so the real drawing bends, lengthens and
// foreshortens like a hand seen from above.
const SCRIPT_BASE=(()=>{try{let s=document.currentScript;if(!s)s=[...document.scripts].reverse().find(x=>/piano-hands\.js/.test(x.src));return s&&s.src?s.src.replace(/[^\/]*$/,''):'assets/';}catch(e){return 'assets/';}})();
const ART={left:null,right:null,loading:null,failed:false};
function buildArt(img,json){
 const U=json.unit,O=json.O,fd=[],seg=[];
 for(let f=1;f<=5;f++){
  const base=FD[f-1],jf=json.fingers[f],J=jf.joints;
  const az=k=>Math.atan2(J[k+1][0]-J[k][0],-(J[k+1][1]-J[k][1])),aAll=Math.atan2(J[3][0]-J[0][0],-(J[3][1]-J[0][1]));
  const L=[0,1,2].map(k=>Math.hypot(J[k+1][0]-J[k][0],J[k+1][1]-J[k][1])/U);
  const d={...base,L,c:[...base.c],lim:[...base.lim],tr:[...base.tr],rest:{...base.rest},m:[(J[0][0]-O[0])/U,(J[0][1]-O[1])/U],r:jf.hw/U*.8,off:[0,1,2].map(k=>az(k)-aAll)};
  d.len=L[0]+L[1]+L[2];d.lean=0;fd.push(d);
  seg.push([0,1,2].map(k=>{const dx=J[k+1][0]-J[k][0],dy=J[k+1][1]-J[k][1],n=Math.hypot(dx,dy);return {jx:J[k][0],jy:J[k][1],ex:dx/n,ey:dy/n,len:n/U};}));
 }
 const rect={};json.pieces.forEach(p=>{rect[p.f+':'+p.k]=p;});
 return {img,json,fd,seg,rect,U,O};
}
const ART_META={"rh":{"O":[570,880],"unit":150,"ds":0.5,"fingers":{"2":{"joints":[[412.0,700.0],[395.0,520.0],[390.0,365.0],[388.4,257.9]],"hw":70},"3":{"joints":[[560.0,705.0],[550.0,505.0],[545.0,345.0],[541.7,244.0]],"hw":64},"4":{"joints":[[712.0,730.0],[722.0,555.0],[708.0,395.0],[705.6,299.0]],"hw":62},"5":{"joints":[[852.0,745.0],[878.0,672.0],[880.0,548.0],[865.9,452.0]],"hw":52},"1":{"joints":[[318.0,1060.0],[212.0,745.0],[192.0,640.0],[193.8,567.7]],"hw":76}},"pieces":[{"f":"palm","k":0,"x":0,"y":0,"w":356,"h":534,"ox":212,"oy":625,"ow":712,"oh":1069},{"f":1,"k":0,"x":358,"y":0,"w":138,"h":188,"ox":153,"oy":708,"ow":277,"oh":375},{"f":3,"k":0,"x":498,"y":0,"w":79,"h":114,"ox":480,"oy":481,"ow":158,"oh":228},{"f":2,"k":0,"x":579,"y":0,"w":82,"h":105,"ox":325,"oy":497,"ow":164,"oh":210},{"f":3,"k":1,"x":663,"y":0,"w":68,"h":104,"ox":490,"oy":321,"ow":136,"oh":209},{"f":4,"k":0,"x":733,"y":0,"w":78,"h":104,"ox":635,"oy":528,"ow":156,"oh":207},{"f":4,"k":1,"x":813,"y":0,"w":64,"h":104,"ox":654,"oy":372,"ow":128,"oh":209},{"f":2,"k":1,"x":879,"y":0,"w":68,"h":103,"ox":324,"oy":343,"ow":136,"oh":206},{"f":5,"k":1,"x":949,"y":0,"w":60,"h":96,"ox":807,"oy":520,"ow":121,"oh":191},{"f":2,"k":2,"x":1011,"y":0,"w":62,"h":90,"ox":324,"oy":210,"ow":124,"oh":180},{"f":3,"k":2,"x":0,"y":536,"w":63,"h":86,"ox":490,"oy":196,"ow":126,"oh":173},{"f":4,"k":2,"x":65,"y":536,"w":60,"h":86,"ox":654,"oy":249,"ow":120,"oh":173},{"f":5,"k":2,"x":127,"y":536,"w":56,"h":84,"ox":815,"oy":403,"ow":113,"oh":168},{"f":1,"k":1,"x":185,"y":536,"w":71,"h":83,"ox":153,"oy":618,"ow":142,"oh":166},{"f":1,"k":2,"x":258,"y":536,"w":69,"h":76,"ox":149,"oy":516,"ow":138,"oh":152},{"f":5,"k":0,"x":329,"y":536,"w":68,"h":57,"ox":790,"oy":649,"ow":135,"oh":114}]},"lh":{"O":[560,880],"unit":150,"ds":0.5,"fingers":{"2":{"joints":[[418.0,715.0],[395.0,548.0],[385.0,395.0],[381.7,285.8]],"hw":70},"3":{"joints":[[555.0,700.0],[552.0,532.0],[542.0,375.0],[532.3,263.9]],"hw":64},"4":{"joints":[[700.0,730.0],[708.0,575.0],[695.0,415.0],[681.9,311.0]],"hw":62},"5":{"joints":[[825.0,765.0],[850.0,695.0],[852.0,558.0],[833.7,466.0]],"hw":52},"1":{"joints":[[300.0,1050.0],[225.0,740.0],[205.0,640.0],[206.5,575.2]],"hw":76}},"pieces":[{"f":"palm","k":0,"x":0,"y":0,"w":336,"h":538,"ox":225,"oy":619,"ow":672,"oh":1075},{"f":1,"k":0,"x":338,"y":0,"w":118,"h":177,"ox":178,"oy":701,"ow":237,"oh":354},{"f":4,"k":1,"x":458,"y":0,"w":66,"h":107,"ox":639,"oy":387,"ow":131,"oh":214},{"f":3,"k":1,"x":526,"y":0,"w":70,"h":104,"ox":481,"oy":349,"ow":140,"oh":207},{"f":5,"k":1,"x":598,"y":0,"w":59,"h":104,"ox":785,"oy":527,"ow":118,"oh":207},{"f":2,"k":1,"x":659,"y":0,"w":71,"h":103,"ox":324,"oy":372,"ow":142,"oh":206},{"f":2,"k":0,"x":732,"y":0,"w":86,"h":101,"ox":333,"oy":522,"ow":171,"oh":202},{"f":3,"k":0,"x":820,"y":0,"w":71,"h":98,"ox":488,"oy":506,"ow":142,"oh":196},{"f":2,"k":2,"x":893,"y":0,"w":61,"h":92,"ox":323,"oy":238,"ow":122,"oh":183},{"f":3,"k":2,"x":956,"y":0,"w":62,"h":92,"ox":479,"oy":217,"ow":123,"oh":184},{"f":4,"k":0,"x":1020,"y":0,"w":76,"h":92,"ox":623,"oy":549,"ow":151,"oh":185},{"f":4,"k":2,"x":0,"y":540,"w":59,"h":90,"ox":635,"oy":262,"ow":118,"oh":180},{"f":5,"k":2,"x":61,"y":540,"w":56,"h":82,"ox":791,"oy":416,"ow":112,"oh":165},{"f":1,"k":1,"x":119,"y":540,"w":74,"h":78,"ox":173,"oy":618,"ow":147,"oh":155},{"f":1,"k":2,"x":195,"y":540,"w":72,"h":73,"ox":156,"oy":522,"ow":144,"oh":146},{"f":5,"k":0,"x":269,"y":540,"w":69,"h":55,"ox":764,"oy":673,"ow":138,"oh":110}]}};
function loadArt(){
 if(ART.loading)return ART.loading;
 const one=(tag,key)=>new Promise((ok,bad)=>{const img=new Image();img.onload=()=>ok(buildArt(img,ART_META[key]));img.onerror=bad;img.src=SCRIPT_BASE+'hands/hands-'+tag+'.png?v=14';});
 ART.loading=Promise.all([one('lh','lh'),one('rh','rh')]).then(([l,r])=>{ART.left=l;ART.right=r;}).catch(()=>{ART.failed=true;});
 return ART.loading;
}
function drawPiece(ctx,art,key){const p=art.rect[key];if(p)ctx.drawImage(art.img,p.x,p.y,p.w,p.h,p.ox,p.oy,p.ow,p.oh);}
function paintHandArt(ctx,model,u,art){
 const rig=model.rig;if(!rig)return;
 const dir=model.direction,U=art.U,O=art.O;
 ctx.save();ctx.translate(model.cx,model.cy);ctx.rotate(model.roll||0);ctx.scale(dir*u,u);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 // soft contact shadow so the hand sits on the keys
 ctx.fillStyle='rgba(30,16,8,.05)';
 ctx.beginPath();ctx.ellipse(.05*dir,.5,1.7,2.1,0,0,TAU);ctx.fill();
 rig.fingers.forEach(f=>{const t=f.ch.pts[3],z=Math.max(0,f.ch.zs[3]);ctx.fillStyle='rgba(30,16,8,'+(.1-.04*Math.min(1,z)).toFixed(3)+')';ctx.beginPath();ctx.ellipse(t[0]+.07,t[1]+.16+.14*z,.3,.26,0,0,TAU);ctx.fill();});
 // palm (also carries the forearm)
 ctx.save();ctx.scale(1/U,1/U);ctx.translate(-O[0],-O[1]);drawPiece(ctx,art,'palm:0');ctx.restore();
 // fingers: the thumb first, then lowest fingertips first, so raised fingers pass over pressed ones
 const order=[...rig.fingers].sort((a,b)=>(a.i===0?-9:0)-(b.i===0?-9:0)||a.ch.zs[3]-b.ch.zs[3]);
 order.forEach(f=>{
  const fd=f.fd,ch=f.ch,sg=art.seg[f.i];
  for(let k=2;k>=0;k--){
   const g=sg[k],a0=ch.pts[k],a1=ch.pts[k+1];
   let ex=a1[0]-a0[0],ey=a1[1]-a0[1],len=Math.hypot(ex,ey);
   const az=ch.a+fd.off[k];
   // a segment curled past vertical still points forward (we only see its back)
   const fwx=Math.sin(az),fwy=-Math.cos(az);
   if(len<1e-4||ex*fwx+ey*fwy<0){ex=fwx;ey=fwy;len=Math.abs(len);}else{ex/=len;ey/=len;}
   const s=Math.max(.22,len/g.len),wx=s*ex/U,wy=s*ey/U,vx=-ey/U,vy=ex/U,nx=-g.ey,ny=g.ex;
   const A=wx*g.ex+vx*nx,B=wy*g.ex+vy*nx,C=wx*g.ey+vx*ny,D=wy*g.ey+vy*ny;
   ctx.save();ctx.transform(A,B,C,D,a0[0]-(A*g.jx+C*g.jy),a0[1]-(B*g.jx+D*g.jy));
   drawPiece(ctx,art,(f.i+1)+':'+k);ctx.restore();
  }
 });
 ctx.restore();
}
function handReach(notes,preview){
 const all=notes.length?notes:preview?[preview]:[];
 if(!all.length)return {notes:all,jump:false};
 const ordered=[...all].sort((a,b)=>b.q-a.q),anchor=ordered[0];
 // A ninth is the anatomical limit. Wider written chords are illustrated
 // by wrist relocation; audio and notation are never rewritten/arpeggiated.
 const selected=ordered.filter(n=>Math.abs(n.midi-anchor.midi)<=14);
 let min=anchor.midi,max=anchor.midi;const reachable=[];
 for(const n of selected){const lo=Math.min(min,n.midi),hi=Math.max(max,n.midi);if(hi-lo<=14){reachable.push(n);min=lo;max=hi;}}
 return {notes:reachable,jump:reachable.length<all.length};
}

function mount(keyboard,box,bridge){
 const controls=keyboard.querySelector('.tnm-piano-controls'),piano=keyboard.querySelector('.tnm-piano-keys'),wrap=keyboard.querySelector('.tnm-piano-wrap');
 if(!controls||!piano)return null;
 loadArt().then(()=>{skinLast=0;});
 const id='tnm-hands-'+(++uid),button=document.createElement('button');
 button.type='button';button.className='tnm-hands-toggle';button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Bật tay đánh');button.title='Bật tay đánh theo bản nhạc';
 button.innerHTML='<svg viewBox="0 0 28 24" aria-hidden="true"><path d="M7 21C4 18 3 16 3 13c0-2 2-2 3 0l2 2V6c0-2 3-2 3 0v5-7c0-2 3-2 3 0v7-6c0-2 3-2 3 0v6-4c0-2 3-2 3 0v7c0 3-2 6-4 7Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg><span>Tay đánh</span>';
 const status=document.createElement('span');status.className='tnm-hands-status';status.setAttribute('aria-live','polite');status.textContent='chỉ là ví dụ mô phỏng bàn tay đánh đàn';
 controls.prepend(button);controls.insertBefore(status,button.nextSibling);
 const layer=document.createElement('div');layer.className='tnm-piano-hands-layer';layer.setAttribute('aria-hidden','true');piano.appendChild(layer);
 const canvas=document.createElement('canvas');canvas.className='tnm-hands-skin';layer.appendChild(canvas);const skinContext=canvas.getContext('2d');let skinLast=0;
 const svg=svgElement('svg',{preserveAspectRatio:'none'},layer);svgElement('defs',{},svg);
 const hands={left:makeHand(svg,'left',id),right:makeHand(svg,'right',id)};
 const keyBadges=new Map();let raf=0,lanes=null,identity=null,pitch=null,mode=null,metadataXML=null,geometry=null,rangeCount=61,rangeCustomized=false,lastQ=null,lastCycle=null,lastStamp='',lastTime=0;
 const api={enabled:false,get hands(){return hands},destroy,invalidateGeometry:()=>{geometry=null;clearBadges();lastStamp='';},chooseRange(count){rangeCount=count;rangeCustomized=true;if(api.enabled)setRange(bridge.getPlayback());},};
 const resize=()=>{geometry=null;};
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;observer?.observe(piano);
 function setRange(state,active=[]){
  if(!state)return;
  const pitches=(active.length?active:state.events.map(e=>({midi:Number(e.midi)-state.mapTranspose}))).map(e=>e.midi+state.pitch).filter(Number.isFinite);
  let min=Math.min(...pitches),max=Math.max(...pitches);
  if(!pitches.length){min=48;max=72;}
  const available=[25,37,49,61,76,88];
  const width=max-min+5;
  const needed=available.find(n=>n>=Math.min(88,width))||88;
  const defaultCount=61;
  const baseCount=rangeCustomized?rangeCount:defaultCount;
  const count=active.length?Math.max(baseCount,Math.min(needed,88)):baseCount;
  let center=median(pitches),start=Math.round(center-(count-1)/2);
  if(active.length){start=Math.min(start,min-2);start=Math.max(start,max-count+3);}
  start=clamp(start,21,109-count);while(black(start)&&start>21)start--;
  let end=Math.min(108,start+count-1);while(black(end)&&end<108)end++;
  const current=box._pianoHandsRange;
  if(current&&current.start===start&&current.end===end)return;
  box._pianoHandsRange={start,end};box._pianoVisible=available.includes(end-start+1)?end-start+1:count;
  bridge.renderRange();geometry=null;
 }
 function readGeometry(){
  const r=piano.getBoundingClientRect(),keys=[...piano.querySelectorAll('button[data-midi]')];
  const white=keys.filter(k=>k.classList.contains('white')),unit=white.length?white.reduce((sum,k)=>sum+k.getBoundingClientRect().width,0)/white.length:20;
  const map=new Map(keys.map(k=>{const b=k.getBoundingClientRect();return [Number(k.dataset.midi),{el:k,x:(b.left+b.right)/2-r.left,black:k.classList.contains('black')}]}));
  const ref=white[0],refMidi=Number(ref?.dataset.midi)||48,refX=map.get(refMidi)?.x||0;
  return {width:r.width,height:r.height,unit,map,refMidi,refX};
 }
 function clearBadges(){keyBadges.forEach(b=>b.remove());keyBadges.clear();}
 function draw(hand,active,preview,dt,future=null){
  const model=hands[hand],direction=hand==='right'?1:-1,geo=geometry,W=geo.unit,H=geo.height,u=Math.min(W*HS,H*DEPTH_U);
  model.direction=direction;
  const playing=!!model.playing,isActive=playing&&active.length>0;
  const reach=handReach(isActive?active:[],isActive?null:preview),focus=reach.notes;
  const byFinger=new Map();focus.forEach(n=>{if(n.finger&&!byFinger.has(n.finger))byFinger.set(n.finger,n);});
  const keyOf=n=>geo.map.get(n.midi+pitch);
  const tipYOf=k=>H*(k.black?TIP_BLACK:TIP_WHITE);
  const FDx=ART[hand]?ART[hand].fd:FD;model.fd=FDx;
  const lat=FDx.map(fd=>[fd.lim[0]*2.6,fd.lim[1]*2.6]);
  // ---- palm position: every written finger must stay within its sideways reach
  let lo=-Infinity,hi=Infinity;const centers=[],tipYs=[];let blackCount=0;
  byFinger.forEach((n,f)=>{
   const key=keyOf(n);if(!key)return;const i=f-1,m=FDx[i].m[0];
   centers.push(key.x-direction*m*u);if(f!==1)tipYs.push(tipYOf(key));if(key.black)blackCount++;
   const a=key.x-direction*(m+lat[i][1])*u,b=key.x-direction*(m+lat[i][0])*u;
   lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  });
  let target=centers.length?median(centers):geo.width*(hand==='left'?.30:.70);
  if(centers.length){if(lo<=hi)target=clamp(target,lo,hi);else target=(Math.min(...centers)+Math.max(...centers))/2;}
  if(future?.note?.finger&&future.weight>0){
   const key=keyOf(future.note);
   if(key){
    const next=key.x-direction*FDx[future.note.finger-1].m[0]*u,wanted=target+(next-target)*future.weight*.8;
    target=lo<=hi&&centers.length?clamp(wanted,lo,hi):wanted;
   }
  }
  target=clamp(target,W,geo.width-W);
  const movement=(target-(model.cx??target))/Math.max(1,W);
  const dtSec=Math.min(.035,dt/1000),omega=reach.jump?27:20;
  model.wristVelocity=clamp((model.wristVelocity||0)+(omega*omega*(target-(model.cx??target))-2*.94*omega*(model.wristVelocity||0))*dtSec,-W*37,W*37);
  model.cx=model.cx==null?target:model.cx+model.wristVelocity*dtSec;
  model.cx=clamp(model.cx,W,geo.width-W);
  const rollTarget=clamp(-movement*.03,-.06,.06)*direction;
  model.roll=(model.roll||0)+(rollTarget-(model.roll||0))*(1-Math.exp(-dt/120));
  // ---- palm height: reaches over white keys, moves forward onto black keys
  const avgTip=tipYs.length?tipYs.reduce((a,b)=>a+b,0)/tipYs.length:H*TIP_WHITE;
  const targetY=avgTip+REACH*u-blackCount*0;
  model.cy=model.cy==null?targetY:model.cy+(targetY-model.cy)*(1-Math.exp(-dt/(blackCount?72:90)));
  const c=Math.cos(model.roll),s=Math.sin(model.roll);
  const rig={fingers:[]};let wristImpulse=0;const tips=[];
  const ease=(note,ms)=>1-Math.exp(-dt/ms);
  for(let i=0;i<5;i++){
   const fd=FDx[i],finger=model.fingers[i],note=byFinger.get(i+1),key=note?keyOf(note):null;
   const aiming=key&&!isActive&&playing===false; // paused: hover on the next note
   const press=!!(isActive&&key);
   // --- articulation timing (visual only; audio and key states are untouched)
   const onset=press?Number(note.q):NaN;
   const attackId=press?`${note.midi}|${note.finger}|${onset.toFixed(6)}`:'';
   if(attackId&&finger.attackId!==attackId){finger.attackId=attackId;finger.strokeAge=0;finger.pressVelocity=Math.min(0,finger.pressVelocity||0);}
   if(!press){finger.attackId='';finger.strokeAge=Infinity;}
   const tempo=Math.max(30,Number(box._scoreTransport?.bpm)||60),secondsPerBeat=60/tempo;
   const elapsed=press?Math.max(0,(Number(model.playbackQ??onset)-onset)*secondsPerBeat):Infinity;
   const duration=press?Math.max(.05,(Number(note.end)-onset)*secondsPerBeat):0;
   const age=press?Math.max(elapsed,(finger.strokeAge||0)+dt/1000):Infinity;
   finger.strokeAge=age;
   const downTime=clamp(duration*.23,.055,.125),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
   const depression=press?smooth(age/downTime):0,accented=press?Math.exp(-Math.max(0,age-downTime)*13):0;
   const keyDepth=press?(1.4+7.0*depression+1.0*accented):0;
   const omega2=press?28:20;
   finger.pressVelocity=finger.pressVelocity||0;
   finger.pressVelocity=clamp(finger.pressVelocity+(omega2*omega2*(keyDepth-(finger.press||0))-2*.87*omega2*finger.pressVelocity)*dtSec,-190,190);
   finger.press=clamp((finger.press||0)+finger.pressVelocity*dtSec,-1.6,13);
   const pN=clamp(finger.press/9.4,0,1.1);
   wristImpulse=Math.max(wristImpulse,accented*depression);
   // --- where the fingertip wants to be (world px)
   const raise=future?.note?.finger===i+1?future.weight:0;
   let wx,wy,zHover;
   if(key){wx=key.x;wy=tipYOf(key)+(i===0&&!key.black?H*THUMB_DROP:0);zHover=aiming?.2:.3;}
   else{
    // relaxed finger: slightly curved, resting just above its natural key
    const rest=fd.rest,reachD=rest.d*fd.len,ax=fd.m[0]+Math.sin(rest.a)*reachD*.85,ay=fd.m[1]-Math.cos(rest.a)*reachD*.85;
    wx=model.cx+direction*(c*ax-s*ay)*u;wy=model.cy+(s*ax+c*ay)*u;zHover=rest.z;
    if(raise>0){const k=keyOf(future.note);if(k){wx+=(k.x-wx)*raise;wy+=(tipYOf(k)-wy)*raise;zHover+=.35*raise;}}
   }
   const zTarget=zHover*(1-pN)-.12*pN;
   const rate=ease(note,key?(press?40:55):95);
   if(finger.wx==null){finger.wx=wx;finger.wy=wy;finger.wz=zTarget;}
   finger.wx+=(wx-finger.wx)*rate;finger.wy+=(wy-finger.wy)*rate;
   finger.wz=zTarget; // z already carries the press spring
   // --- local coordinates and flexion solve
   const dx=finger.wx-model.cx,dy=finger.wy-model.cy;
   const lx=direction*(c*dx+s*dy)/u,ly=(-s*dx+c*dy)/u;
   let az=Math.atan2(lx-fd.m[0],-(ly-fd.m[1]));az=clamp(az,fd.lim[0],fd.lim[1]);
   const dist=Math.hypot(lx-fd.m[0],ly-fd.m[1]);
   const dt2=clamp(dist-.5*fd.r,.25,fd.len);
   finger.sol=solveFinger(fd,fd.h+.06*(model.wristLift||0),dt2,finger.wz,finger.sol||[.35,.5]);
   finger.az=finger.az==null?az:finger.az+(az-finger.az)*(1-Math.exp(-dt/35));
   const hh=fd.h+.06*(model.wristLift||0);
   let ch=fingerChain(fd,finger.az,finger.sol[0],finger.sol[1],hh);
   if(fd.off){ // per-segment art offsets bend the chain a little: re-aim so the pad still lands on the key
    const tp=ch.pts[3],bx=tp[0]-fd.m[0],by=-(tp[1]-fd.m[1]);
    if(Math.hypot(bx,by)>.2)ch=fingerChain(fd,finger.az+(finger.az-Math.atan2(bx,by)),finger.sol[0],finger.sol[1],hh);
   }
   rig.fingers.push({fd,ch,flex:finger.sol[1],i});
   finger.g.classList.toggle('is-playing',press);
   const tip=ch.pts[3],tx=model.cx+direction*(c*tip[0]-s*tip[1])*u,ty=model.cy+(s*tip[0]+c*tip[1])*u;
   tips.push({finger:i+1,x:tx,y:ty,z:ch.zs[3],press,note,hint:!!note?.hint});
   finger.g.dataset.tipX=tx.toFixed(2);finger.g.dataset.tipY=ty.toFixed(2);finger.g.dataset.press=finger.press.toFixed(3);finger.g.dataset.angle=finger.az.toFixed(4);
  }
  model.wristLift=(model.wristLift||0)+(wristImpulse-(model.wristLift||0))*(1-Math.exp(-dt/85));
  model.rig=rig;model.tips=tips;model.u=u;
  model.root.dataset.reachable=String(lo<=hi);model.root.dataset.jump=String(reach.jump);
  model.root.dataset.span=String(focus.length?Math.max(...focus.map(n=>n.midi))-Math.min(...focus.map(n=>n.midi)):0);
  model.root.style.display=lanes[hand].length?'':'none';
  model.label.setAttribute('x',model.cx);model.label.setAttribute('y',(model.cy||H)+4.9*(model.u||W));model.label.setAttribute('font-size',clamp(W*.2,8,10));
 }
 // Finger-number badges: solid = written in the score, outlined = suggested.
 function paintBadges(ctx,model){
  if(!model.tips)return;
  const r=clamp(geometry.unit*.34,6.5,10);
  ctx.save();ctx.font='700 '+Math.round(r*1.05)+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  model.tips.forEach(t=>{
   if(!t.press||!t.finger||!t.note)return;
   const col=model.color,x=t.x,y=t.y-r*.1;
   ctx.beginPath();ctx.arc(x,y,r,0,TAU);
   if(t.hint){ctx.fillStyle=col;ctx.fill();ctx.lineWidth=1.4;ctx.strokeStyle='#fff';ctx.stroke();ctx.fillStyle='#fff';}
   else{ctx.fillStyle='rgba(255,255,255,.92)';ctx.fill();ctx.lineWidth=1.6;ctx.strokeStyle=col;ctx.stroke();ctx.fillStyle=col;}
   ctx.fillText(String(t.finger),x,y+.5);
  });
  ctx.restore();
 }
 function frame(now){
  raf=0;if(!api.enabled)return;
  if(!keyboard.isConnected){api.destroy();return;}
  if(box.querySelector('.tnm-keyboard-shell')?.classList.contains('tnm-keyboard-hidden')){lastTime=0;return;}
  const state=bridge.getPlayback();if(!state){raf=requestAnimationFrame(frame);return;}
  const changed=identity!==state.transport||pitch!==state.pitch||mode!==state.mode||metadataXML!==state.xml;
  if(changed){
   identity=state.transport;pitch=state.pitch;mode=state.mode;metadataXML=state.xml;lanes=planFingering(state);api.lanes=lanes;clearBadges();lastStamp='';
  }
  const active=state.playing?[...activeAt(lanes.left,state.q,state.loop),...activeAt(lanes.right,state.q,state.loop)]:[];
  if(active.some(n=>!piano.querySelector('button[data-midi="'+(n.midi+pitch)+'"]'))){setRange(state,active);}
  if(!geometry)geometry=readGeometry();
  const desktop=window.innerWidth>=1024 && !!window.matchMedia?.('(pointer:fine)')?.matches;
  const keyHeight=Math.max(window.innerWidth<=700?79:(desktop?145:117),geometry.unit*(desktop?3.85:3.25));
  const heightText=keyHeight.toFixed(2)+'px';
  if(wrap.style.getPropertyValue('--tnm-hands-key-height')!==heightText){wrap.style.setProperty('--tnm-hands-key-height',heightText);geometry=readGeometry();}
  const H=Math.max(geometry.height*2.2,geometry.height+(1361-70)*geometry.unit/132),W=geometry.width;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);layer.style.height=H+'px';
  const dt=clamp(now-(lastTime||now-16),1,40);lastTime=now;
  if(lastCycle!==state.cycle||lastQ!==null&&state.q<lastQ-.01){hands.left.attack=hands.right.attack=null;hands.left.wristVelocity=hands.right.wristVelocity=0;}
  lastQ=state.q;lastCycle=state.cycle;
  const stamp=active.map(n=>n.hand+':'+n.finger+':'+n.midi).sort().join('|');
  const changedAttack=stamp!==lastStamp;
  if(changedAttack)lastStamp=stamp;
  const anticipate=hand=>{
   const next=lanes[hand].find(n=>n.q>state.q+1e-7),seconds=next?(next.q-state.q)*60/Math.max(30,state.transport.bpm||60):Infinity;
   return state.playing&&seconds<.2?{note:next,weight:clamp(1-seconds/.2,0,1)}:null;
  };
  hands.left.playbackQ=state.q;hands.right.playbackQ=state.q;hands.left.playing=hands.right.playing=!!state.playing;
  draw('left',active.filter(n=>n.hand==='left'),upcoming(lanes.left,state.q),dt,anticipate('left'));
  draw('right',active.filter(n=>n.hand==='right'),upcoming(lanes.right,state.q),dt,anticipate('right'));
  if(skinContext&&(now-skinLast>15||changedAttack)){
   wrap.classList.add('tnm-has-natural-skin');
   const ratio=Math.min(2,window.devicePixelRatio||1),cw=Math.round(W*ratio),ch=Math.round(H*ratio);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
   skinContext.setTransform(ratio,0,0,ratio,0,0);skinContext.clearRect(0,0,W,H);
   ['left','right'].forEach(k=>{if(lanes[k].length){if(ART[k])paintHandArt(skinContext,hands[k],hands[k].u,ART[k]);else paintHand(skinContext,hands[k],hands[k].u);paintBadges(skinContext,hands[k]);}});skinLast=now;
  }
  raf=requestAnimationFrame(frame);
 }
 function toggle(){
  api.enabled=!api.enabled;wrap.classList.toggle('tnm-hands-on',api.enabled);
  button.title=api.enabled?'Tắt tay đánh theo bản nhạc':'Bật tay đánh theo bản nhạc';
  button.classList.toggle('active',api.enabled);button.setAttribute('aria-pressed',String(api.enabled));button.setAttribute('aria-label',api.enabled?'Tắt tay đánh':'Bật tay đánh');
  if(api.enabled){api.previousRange=box._pianoVisible;rangeCustomized=false;rangeCount=61;setRange(bridge.getPlayback());raf=requestAnimationFrame(frame);}
  else{cancelAnimationFrame(raf);raf=0;clearBadges();delete box._pianoHandsRange;box._pianoVisible=api.previousRange||88;rangeCustomized=false;rangeCount=61;bridge.renderRange();}
 }
 function destroy(){if(api.enabled&&api.previousRange)box._pianoVisible=api.previousRange;cancelAnimationFrame(raf);observer?.disconnect();button.remove();status.remove();layer.remove();clearBadges();delete box._pianoHandsRange;}
 // The keyboard can be hidden while the hand switch stays selected. Resume on reveal.
 const visibility=new MutationObserver(()=>{if(api.enabled&&!raf&&keyboard.isConnected&&!box.querySelector('.tnm-keyboard-shell')?.classList.contains('tnm-keyboard-hidden'))raf=requestAnimationFrame(frame);});
 visibility.observe(box.querySelector('.tnm-keyboard-shell')||keyboard,{attributes:true,attributeFilter:['class']});
 const originalDestroy=api.destroy;api.destroy=()=>{visibility.disconnect();originalDestroy();};
 button.addEventListener('click',toggle);
 return api;
}
window.TNMPianoHands={mount,planFingering,readNotation};})();
