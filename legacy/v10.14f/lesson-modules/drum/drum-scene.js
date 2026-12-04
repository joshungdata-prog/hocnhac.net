/* V9-5: photo-backed drum kit with real component vibration and kick/hi-hat pedal motion.
 * Animations are separate layers over the user's original image; the original image never deforms.
 */
(function(){'use strict';
const hits=[
 ['crash',27.9,17,23,24,'Crash trái'],['crash2',69.5,16.9,22,24,'Crash 2'],
 ['hh',17.3,39.6,20,21,'Hi-Hat'],['ride',83.7,39.7,20,22,'Ride'],
 ['splash',50,17.3,12,12,'Splash'],['tom1',41.9,36.5,15,23,'Tom 1'],
 ['tom2',58.4,36.1,15,23,'Tom 2'],['snare',31.3,54.8,17,23,'Snare'],
 ['floor',68.5,56.4,17,24,'Floor Tom'],['tomlowfloor',79.1,72.8,16,21,'Floor Tom 2'],
 ['kick',50.1,60.3,20,31,'Kick']
];
const mapping={kick2:'kick',snare2:'snare',sidestick:'snare',handclap:'snare',hhopen:'hh',hhpedal:'hh',tomhighfloor:'floor',tomlow:'tom2',ridebell:'ride',ride2:'ride',china:'crash2',tambourine:'splash',cowbell:'splash',vibraslap:'splash'};
const surfaces={
 crash:[28,12,12,8,'cym'],crash2:[70,12,12,8,'cym'],ride:[84,36,12,7,'cym'],hh:[17,36,10,5,'cym'],splash:[50,16,7,4,'cym'],
 tom1:[41.9,27.9,7.2,6.8,'head'],tom2:[58.4,27.9,7.2,6.8,'head'],snare:[31.3,50.2,9,6,'head'],floor:[68.5,50.6,9,6,'head'],tomlowfloor:[79.1,58.7,8.9,6.2,'head'],kick:[50,63.1,10,16,'kick']
};
function mount(stage,onHit){
 let disposed=false,raf=0,lastResize=0,hhOpen=false,drummerOn=false,color='red',leftHit=0,rightHit=0,leftTarget='snare',rightTarget='ride',lastAnim=0;
 const timers=new Set(),active=new Map(),pedalKick={v:0,t:0},pedalHH={v:1,t:0};
 stage.innerHTML='<div class="dr-real-kit"><img class="dr-real-image" src="lesson-modules/drum/drum-kit-red.png?v=drum-v9-41" alt="Bộ trống cơ Học Nhạc" draggable="false"><canvas class="dr-real-physics" aria-hidden="true"></canvas><div class="dr-real-controls" aria-label="Chạm từng nhạc cụ để đánh trống"></div></div>';
 const figureMarkup=`<svg class="dr-player-figure" viewBox="0 0 1000 563" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style="display:none;position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;overflow:visible">
 <!-- Person seated slightly to the left of the splash/kick center; no fixed arms obscuring animated poses. -->
 <g fill="none" stroke="#111" stroke-linecap="round" stroke-linejoin="round">
  <path d="M404 447 L527 447 M425 449 L425 475 M506 449 L506 475" stroke="#111" stroke-width="8"/>
  <path d="M470 317 Q468 378 468 426" stroke="#111" stroke-width="13"/>
  <path id="dr-left-leg" d="M461 423 Q386 443 327 470 L203 522" stroke="#111" stroke-width="11"/>
  <path id="dr-right-leg" d="M478 423 Q507 460 514 520" stroke="#111" stroke-width="11"/>
  <path id="dr-left-arm" d="M449 336 Q408 365 372 331" stroke="#111" stroke-width="10"/>
  <path id="dr-right-arm" d="M491 336 Q534 364 584 326" stroke="#111" stroke-width="10"/>
  <circle cx="470" cy="274" r="41" fill="white" stroke="#111" stroke-width="10"/>
  <ellipse cx="203" cy="522" rx="18" ry="10" fill="white" stroke="#111" stroke-width="8"/>
  <ellipse cx="514" cy="522" rx="18" ry="10" fill="white" stroke="#111" stroke-width="8"/>
  <path id="dr-stick-left" d="M372 331 L350 285" stroke="#bc8549" stroke-width="7"/>
  <path id="dr-stick-right" d="M584 326 L606 281" stroke="#bc8549" stroke-width="7"/>
 </g></svg>`;
 const root=stage.querySelector('.dr-real-kit'),layer=stage.querySelector('.dr-real-controls'),img=root.querySelector('img'),canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),buttons=[];
 for(const [name,x,y,w,h,label] of hits){const b=document.createElement('button');b.type='button';b.className='dr-real-hit';b.dataset.hit=name;b.setAttribute('aria-label','Đánh '+label);b.title=label;b.style.cssText=`left:${x}%;top:${y}%;width:${w}%;height:${h}%;`;
  layer.appendChild(b);const cb=ev=>{ev.preventDefault();onHit(name)};b.addEventListener('pointerdown',cb);buttons.push([b,cb]);}
 root.insertAdjacentHTML('beforeend',`<svg class="dr-stick-layer" viewBox="0 0 1000 563" preserveAspectRatio="none" aria-hidden="true">
 <g id="dr-free-stick-left"><line x1="435" y1="405" x2="355" y2="290" stroke="#a67b48" stroke-width="6" stroke-linecap="round"/><circle cx="355" cy="290" r="5" fill="#d9b180" stroke="#593b22" stroke-width="1"/></g>
 <g id="dr-free-stick-right"><line x1="565" y1="405" x2="645" y2="290" stroke="#a67b48" stroke-width="6" stroke-linecap="round"/><circle cx="645" cy="290" r="5" fill="#d9b180" stroke="#593b22" stroke-width="1"/></g>
 </svg>`);
 const freeStickLayer=root.querySelector('.dr-stick-layer'),freeL=root.querySelector('#dr-free-stick-left'),freeR=root.querySelector('#dr-free-stick-right');
 // Two constant-length sticks. Both the grip and tip travel; no telescoping line.
 // Invisible drummer: both hands originate near the seated player's center.
 // Each stick is a single rigid shaft. Its butt faces the player, its tip contacts the drum.
 const SHAFT=117;
 // V9-47: invisible drummer seated behind the splash cymbal (central x=500).
 // The grip changes orientation continuously as the tip crosses the center.
 const seatHands=[[450,354],[550,354]];
 const stickPose=(tip,i)=>{
   const center=seatHands[i];
   // Across the splash center the butt changes its direction progressively,
   // never through a sudden mirrored/teleporting orientation.
   const vx=center[0]-tip[0],vy=center[1]-tip[1];
   const length=Math.hypot(vx,vy)||1;
   return {tip:tip.slice(),grip:[tip[0]+vx/length*SHAFT,tip[1]+vy/length*SHAFT]};
 };
 // V9-48: idle tips are raised a little and grips remain separated.
 const rests=[stickPose([434,292],0),stickPose([566,292],1)];
 const hands=[0,1].map(i=>({from:rests[i],to:rests[i],target:'',plannedAt:-1e9,impactAt:-1e9,velocity:95,travel:125}));
 let freeTurn=0;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const lerp=(a,b,t)=>a+(b-a)*t;
 const poseAt=(hand,now)=>{
   const h=hands[hand],elapsed=now-h.plannedAt;
   if(h.plannedAt<0)return rests[hand];
   const duration=Math.max(30,h.travel);
   const progress=smooth(elapsed/duration);
   const a=h.from,b=h.to;
   let tip=[lerp(a.tip[0],b.tip[0],progress),lerp(a.tip[1],b.tip[1],progress)];
   // Arc above the next head. The entire rigid stick follows this tip.
   if(elapsed>=0&&elapsed<duration)tip[1]-=Math.sin(Math.PI*progress)*17;
   const dt=now-h.impactAt;
   if(dt>=0&&dt<155)tip[1]-=Math.sin(Math.PI*dt/155)*19*(h.velocity/127);
   // V9-47: a short rebound then both sticks return to their seated idle pose.
   // Prevent a permanent extended pose after a strike, even during long rests.
   const returnDelay=115,returnDuration=260;
   if(dt>returnDelay){
     const back=smooth((dt-returnDelay)/returnDuration);
     tip=[lerp(tip[0],rests[hand].tip[0],back),lerp(tip[1],rests[hand].tip[1],back)];
   }
   return stickPose(tip,hand);
 };
 const chooseHand=(inst,now)=>{
   const leftFav=/^(snare|sidestick|hh|hhopen|crash)$/.test(inst);
   let h=leftFav?0:1;
   if(hands[h].plannedAt>now-65)h=1-h;
   else if(hands[h].target===inst&&hands[h].plannedAt>now-320)h=1-h;
   return h;
 };
 const planStick=(inst,velocity=100,leadMs=125)=>{
   if(drummerOn||['kick','kick2','hhpedal'].includes(inst))return;
   const mapped=mapping[inst]||inst,tipTarget=freeTargets[inst]||freeTargets[mapped];
   if(!tipTarget)return;
   const now=performance.now(),hand=chooseHand(inst,now),h=hands[hand];
   const previous=poseAt(hand,now);
   h.from=previous;h.to=stickPose(tipTarget,hand);
   h.target=inst;h.velocity=velocity;h.plannedAt=now;
   h.travel=Math.max(35,Math.min(180,leadMs||120));
   h.impactAt=now+Math.max(0,leadMs);
   if(!raf)raf=requestAnimationFrame(render);
 };
 const freeTargets={snare:[315,283],sidestick:[315,283],hh:[174,215],hhopen:[174,215],hhpedal:[174,215],crash:[280,101],crash2:[696,99],splash:[497,106],ride:[834,213],ridebell:[834,213],ride2:[834,213],tom1:[420,178],tom2:[580,180],tomlow:[582,180],floor:[679,282],tomlowfloor:[796,324],tomhighfloor:[679,282],china:[695,99]};
 root.insertAdjacentHTML('beforeend',figureMarkup);const figure=root.querySelector('.dr-player-figure');const leftArm=figure.querySelector('#dr-left-arm'),rightArm=figure.querySelector('#dr-right-arm'),leftStick=figure.querySelector('#dr-stick-left'),rightStick=figure.querySelector('#dr-stick-right'),leftLeg=figure.querySelector('#dr-left-leg'),rightLeg=figure.querySelector('#dr-right-leg');
 const names=[['crash',27.9,17,'Crash 1'],['crash2',69.5,16.9,'Crash 2'],['splash',50,17.3,'Splash'],['hh',17.3,39.6,'Hi-Hat'],['ride',83.7,39.7,'Ride'],['tom1',41.9,36.5,'Tom 1'],['tom2',58.4,36.1,'Tom 2'],['snare',31.3,54.8,'Snare'],['floor',68.5,56.4,'Floor Tom'],['tomlowfloor',79.1,72.8,'Floor Tom 2'],['kick',50.1,60.3,'Kick']];
 for(const [id,x,y,title] of names){const t=document.createElement('span');t.className='dr-kit-label';t.dataset.drumMap=id;t.style.setProperty('--mx',x+'%');t.style.setProperty('--my',y+'%');t.textContent=title;root.appendChild(t);}
 function resize(){const r=root.getBoundingClientRect();const width=Math.max(1,Math.round(r.width)),height=Math.max(1,Math.round(r.height));if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}}
 function render(now){raf=0;if(disposed)return;resize();const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);const k=Math.min(w/1000,h/563);
  for(const [key,s] of active){const [cx,cy,rx,ry,type]=surfaces[key]||[];if(!type)continue;const age=now-s.t,duration=type==='cym'?540:type==='kick'?220:170;if(age>duration){active.delete(key);continue;}
   const decay=Math.pow(1-age/duration,1.7),frequency=type==='cym'?.055:.14;const swing=Math.sin(age*frequency)*decay*s.strength;
   if(img.complete&&img.naturalWidth){const px=cx*w/100,py=cy*h/100,radiusX=rx*w/100,radiusY=ry*h/100;
    ctx.save();ctx.translate(px,py);ctx.rotate(type==='cym'?swing*.08:0);ctx.scale(1+(type==='head'||type==='kick'?swing*.025:0),1+(type==='cym'?swing*.075:swing*.035));ctx.translate(-px,-py);
    ctx.beginPath();ctx.ellipse(px,py,radiusX,radiusY,0,0,Math.PI*2);ctx.clip();ctx.drawImage(img,0,0,w,h);
    ctx.fillStyle=type==='cym' ? 'rgba(255,220,110,'+(0.18+decay*0.12)+')' : 'rgba(255,231,138,'+(0.14+decay*0.10)+')';
    ctx.fillRect(px-radiusX-4,py-radiusY-4,radiusX*2+8,radiusY*2+8);
    ctx.restore();
   }
  }
  // Existing photographed pedal is overlaid with a short transparent stroke to show motion.
  const kk=active.get('kick'),kickPulse=kk?Math.max(0,1-(now-kk.t)/180):0;
  pedalHH.v += (((hhOpen?0:1)) - pedalHH.v)*0.28;
  pedalKick.v += (((kickPulse>0.05?1:0)) - pedalKick.v)*0.34;
  const pedal=(x,y,push,isHiHat)=>{const px=x*w/100,py=y*h/100,sz=Math.max(2,8*k),drop=(isHiHat?7:5)*k*push;ctx.save();ctx.translate(px,py+drop);ctx.rotate((push?-.32:.03)+(isHiHat?-0.02:0));ctx.fillStyle='#ccd5de99';ctx.strokeStyle='#f3f6fbcc';ctx.lineWidth=Math.max(1,1.3*k);ctx.beginPath();ctx.moveTo(-sz*.8,-sz*1.6);ctx.lineTo(sz*.6,-sz*1.6);ctx.lineTo(sz*.82,sz*1.28);ctx.lineTo(-sz*.62,sz*1.28);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();};
  pedal(17.3,87.8,pedalHH.v,true);pedal(50.2,87.3,pedalKick.v,false);
  if(pedalKick.v>.02){const x=w*.5,y=h*.735;ctx.save();ctx.lineWidth=Math.max(1.5,2*k);ctx.strokeStyle='#e2d9bf';ctx.beginPath();ctx.moveTo(x,y+18*k);ctx.lineTo(x,y-13*k*pedalKick.v);ctx.stroke();ctx.fillStyle='#d9d0b4';ctx.beginPath();ctx.ellipse(x,y-13*k*pedalKick.v,5*k,4*k,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  if(!drummerOn){
   const sticks=[freeL,freeR];
   hands.forEach((h,i)=>{
    const pose=poseAt(i,now),line=sticks[i].querySelector('line'),tip=sticks[i].querySelector('circle');
    // Preserve a physical shaft length, translating/rotating it as a rigid object.
    const dx=pose.tip[0]-pose.grip[0],dy=pose.tip[1]-pose.grip[1];
    const length=Math.hypot(dx,dy)||1,unitX=dx/length,unitY=dy/length;
    const shaftLength=SHAFT,px=pose.tip[0]-unitX*shaftLength,py=pose.tip[1]-unitY*shaftLength;
    line.setAttribute('x1',px.toFixed(2));line.setAttribute('y1',py.toFixed(2));
    line.setAttribute('x2',pose.tip[0].toFixed(2));line.setAttribute('y2',pose.tip[1].toFixed(2));
    tip.setAttribute('cx',pose.tip[0].toFixed(2));tip.setAttribute('cy',pose.tip[1].toFixed(2));
   });
  }
  if(drummerOn){
   const leftDecay=Math.max(0,1-(now-leftHit)/245),rightDecay=Math.max(0,1-(now-rightHit)/245);
   const targets={snare:[309,289],hh:[175,211],crash:[270,105],tom1:[419,180],tom2:[583,185],floor:[677,287],tomlowfloor:[790,333],ride:[837,212],crash2:[698,106],splash:[498,106],kick:[410,300]};
   // The stick tip must reach the actual striking surface; the hand grips the
   // same rigid shaft 74 viewBox units behind it. Idle hands rest near snare/tom.
   const shoulders=[[449,336],[491,336]],idleTips=[[359,300],[594,300]];
   for(let i=0;i<2;i++){
    const phase=i===0?leftDecay:rightDecay;
    const destination=targets[i===0?leftTarget:rightTarget]||idleTips[i];
    const idle=idleTips[i],impact=phase>0?destination:idle;
    const tip=[idle[0]+(impact[0]-idle[0])*phase,idle[1]+(impact[1]-idle[1])*phase-14*Math.sin(Math.PI*phase)];
    const shoulder=shoulders[i],dx=tip[0]-shoulder[0],dy=tip[1]-shoulder[1],dist=Math.hypot(dx,dy)||1;
    const grip=[tip[0]-dx/dist*76,tip[1]-dy/dist*76];
    const side=i===0?-1:1,elbow=[shoulder[0]+(grip[0]-shoulder[0])*.52+side*23,shoulder[1]+(grip[1]-shoulder[1])*.55+25];
    const arm=i===0?leftArm:rightArm,stick=i===0?leftStick:rightStick;
    arm.setAttribute('d',`M${shoulder[0]} ${shoulder[1]} Q${elbow[0]} ${elbow[1]} ${grip[0]} ${grip[1]}`);
    stick.setAttribute('d',`M${grip[0]} ${grip[1]} L${tip[0]} ${tip[1]}`);
    const id=i===0?'dr-tip-l':'dr-tip-r';
    let bead=figure.querySelector('#'+id);
    if(!bead){bead=document.createElementNS('http://www.w3.org/2000/svg','circle');bead.id=id;bead.setAttribute('r','5');bead.setAttribute('fill','#e9b77f');bead.setAttribute('stroke','#8f6037');bead.setAttribute('stroke-width','1');figure.appendChild(bead);}
    bead.setAttribute('cx',tip[0]);bead.setAttribute('cy',tip[1]);
   }
   const hhShift=hhOpen?-10:6,kickShift=active.has('kick')?13:0;
   leftLeg.setAttribute('d',`M461 423 Q381 444 327 470 L203 ${522+hhShift}`);
   rightLeg.setAttribute('d',`M478 423 Q506 462 514 ${522+kickShift}`);
  }
  if(active.size||(!drummerOn&&hands.some(h=>now-h.plannedAt<Math.max(40,h.travel)+520))||drummerOn&&(leftHit||rightHit)&&now-Math.max(leftHit,rightHit)<250)raf=requestAnimationFrame(render);
 }
 function pulse(inst,velocity=100){if(disposed)return;const pick=mapping[inst]||inst;const strength=Math.max(.22,Math.min(1,velocity/110));const t=performance.now();active.set(pick,{t,strength});
  if(!drummerOn && !['kick','kick2','hhpedal'].includes(inst)){
   // On an unscheduled/manual hit, prepare and strike immediately.
   const ready=hands.some(h=>h.target===inst&&Math.abs(h.impactAt-t)<150);
   if(!ready)planStick(inst,velocity,0);
   const h=hands.find(h=>h.target===inst&&Math.abs(h.impactAt-t)<150);
   if(h)h.impactAt=t;
  }
  if(drummerOn){if(['snare','hh','crash','tom1','splash'].includes(pick)){leftHit=t;leftTarget=pick;}else if(!['kick'].includes(pick)){rightHit=t;rightTarget=pick;}if(!raf)raf=requestAnimationFrame(render);}if(inst==='hhopen'){hhOpen=true;pedalHH.t=t;}else if(inst==='hh'||inst==='hhpedal'){hhOpen=false;pedalHH.t=t;} if(inst==='kick'||inst==='kick2'){pedalKick.t=t;} 
  const b=buttons.find(([el])=>el.dataset.hit===pick)?.[0];if(b){b.classList.add('is-hit');const id=setTimeout(()=>{timers.delete(id);b.classList.remove('is-hit')},115);timers.add(id);}
  if(!raf)raf=requestAnimationFrame(render);
 }
 const err=()=>{let el=root.querySelector('.dr-photo-error');if(!el){el=document.createElement('p');el.className='dr-photo-error';el.textContent='Không tải được ảnh bộ trống.';root.appendChild(el)}};
 img.addEventListener('error',err);
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!disposed){resize();if(!raf)raf=requestAnimationFrame(render);}}):null;ro?.observe(root);
 function setColor(next){if(!['red','blue','purple','pink','clear'].includes(next))return;color=next;img.src='lesson-modules/drum/drum-kit-'+next+'.png?v=drum-v9-41';}
 function setDrummer(on){drummerOn=!!on;freeStickLayer.style.display=drummerOn?'none':'block';figure.style.display=drummerOn?'block':'none';if(drummerOn){leftHit=rightHit=0;if(!raf)raf=requestAnimationFrame(render);}}
 return {hit:pulse,prepare:planStick,setColor,setDrummer,dispose(){disposed=true;cancelAnimationFrame(raf);ro?.disconnect();for(const [b,cb] of buttons)b.removeEventListener('pointerdown',cb);timers.forEach(clearTimeout);img.removeEventListener('error',err);root.remove();}};
}
window.TNMDrumSceneV5={mount};
})();
