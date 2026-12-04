
// Non-destructive Vietnamese heading normalization for display only.
function tnmVietnameseLessonHeading(value){
 const raw=String(value||'').trim().replace(/\s+/g,' ');
 const letters=raw.replace(/[^\p{L}]/gu,'');
 if(letters&&letters!==letters.toLocaleUpperCase('vi-VN')&&letters!==letters.toLocaleLowerCase('vi-VN'))return raw;
 return raw.toLocaleLowerCase('vi-VN').replace(/(^|[.!?]\s+)(\p{L})/gu,(_,a,b)=>a+b.toLocaleUpperCase('vi-VN')).replace(/\b(ai|midi|pdf|xml|omr)\b/gi,x=>x.toUpperCase());
}
(()=> {
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const post=(action,data={})=>{
 const f=new FormData(); f.append('action',action); if(window.TNM400?.preview) f.append('preview','1'); f.append('nonce',TNM400.nonce);
 Object.entries(data).forEach(([k,v])=>f.append(k,v));
 return fetch(TNM400.ajax,{method:'POST',credentials:'same-origin',body:f}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data?.message||'Có lỗi');return j.data;});
};
let osmdPromise=null;
const tnmScoreXmlCache=new Map();
function loadOSMD(){
 if(window.opensheetmusicdisplay?.OpenSheetMusicDisplay) return Promise.resolve(window.opensheetmusicdisplay);
 if(osmdPromise) return osmdPromise;
 const urls=[...new Set([
   (TNM400.osmd||'assets/osmd/')+'opensheetmusicdisplay.min.js',
   'https://cdn.jsdelivr.net/npm/opensheetmusicdisplay@1.8.7/build/opensheetmusicdisplay.min.js',
   'https://unpkg.com/opensheetmusicdisplay@1.8.7/build/opensheetmusicdisplay.min.js'
 ])];
 osmdPromise=new Promise((resolve,reject)=>{
   let i=0;
   const next=()=>{
     if(i>=urls.length) return reject(Error('Không tải được OpenSheetMusicDisplay. Hãy đặt opensheetmusicdisplay.min.js vào assets/osmd/.'));
     const tag=document.createElement('script');tag.src=urls[i++];tag.async=true;let done=false;
     const finish=ok=>{if(done)return;done=true;clearTimeout(timer);tag.onload=tag.onerror=null;if(ok&&window.opensheetmusicdisplay?.OpenSheetMusicDisplay)resolve(window.opensheetmusicdisplay);else{tag.remove();next();}};
     const timer=setTimeout(()=>finish(false),6500);tag.onload=()=>finish(true);tag.onerror=()=>finish(false);document.head.appendChild(tag);
   }; next();
 });
 osmdPromise=osmdPromise.catch(err=>{osmdPromise=null;throw err});
 return osmdPromise;
}
function youtube(url){
 try{const u=new URL(url,location.href);
   if(u.hostname.includes('youtu.be')) return 'https://www.youtube.com/embed/'+u.pathname.slice(1);
   if(u.hostname.includes('youtube.com')){const id=u.searchParams.get('v');if(id)return 'https://www.youtube.com/embed/'+id;}
 }catch(e){}
 return url;
}
function googleDrivePreview(url){
 try{
   const u=new URL(url,location.href);
   const m=u.pathname.match(/\/file\/d\/([^/]+)/);
   if(m) return 'https://drive.google.com/file/d/'+m[1]+'/preview';
   const id=u.searchParams.get('id');
   if(id && u.hostname.includes('drive.google.com')) return 'https://drive.google.com/file/d/'+id+'/preview';
 }catch(e){}
 return url;
}
function protectedPdfPreview(url){
 const v=googleDrivePreview(url);
 if(window.TNM400?.role==='student'&&String(v).includes('/lesson_media.php'))return v+'#toolbar=0&navpanes=0';
 return v;
}
function audioStreamUrl(url){
 try{
   const u=new URL(url,location.href);
   if(u.hostname.includes('drive.google.com')||u.hostname.includes('drive.usercontent.google.com')){
     let id='';
     const m=u.pathname.match(/\/file\/d\/([^/]+)/);
     if(m)id=m[1];
     if(!id)id=u.searchParams.get('id')||'';
     if(!id){
       const open=u.pathname.match(/\/d\/([^/]+)/);
       if(open)id=open[1];
     }
     if(id)return '/audio_proxy.php?id='+encodeURIComponent(id);
   }
 }catch(e){}
 return url;
}
document.addEventListener('DOMContentLoaded',()=>{
  // V2-67: sampler chỉ nạp khi thực sự Phát/chạm bàn phím, tránh tải nặng khi mới vào trang.
 const app=$('.tnm-app'); if(!app)return;
 let currentCourseId='';
 const courseMemoryKey='tnm:last-open-course:'+String(window.TNM400?.role||'student');
 $$('.tnm-course',app).forEach(btn=>btn.addEventListener('click',()=>openCourse(btn.dataset.id)));
 // Returning to the learner room restores the last selected curriculum.
 // Direct homepage entry never goes through the room: its explicit return URL wins.
 if(!window.TNM_DIRECT_LESSON){
  try{
   const wanted=new URLSearchParams(location.search).get('course')||sessionStorage.getItem(courseMemoryKey);
   if(wanted&&$$('.tnm-course',app).some(b=>b.dataset.id===wanted))queueMicrotask(()=>openCourse(wanted));
  }catch(_e){}
 }

 function stopLessonRuntime(){
   unmountLessonModules();
   const box=$('#tnm-lesson');if(!box)return;
   try{box._fingeringObserver?.disconnect();box._fingeringObserver=null}catch(e){}
   try{stopScoreTransport(box)}catch(e){}
   try{stopPracticeAudio(box,true)}catch(e){}
   try{stopIndependentPlayers(box,true)}catch(e){}
   try{stopScoreMetronome(box)}catch(e){}
   try{box.querySelectorAll('audio,video').forEach(m=>{try{m.pause();if(m.tagName==='AUDIO')m.currentTime=0}catch(e){}})}catch(e){}
   try{box.querySelectorAll('.tnm-transport button').forEach(b=>{b.classList.remove('active');b.setAttribute('aria-pressed','false')})}catch(e){}
 }
 function closeLessonModal(){
   stopLessonRuntime();
   const modal=$('#tnm-modal');if(modal)modal.classList.remove('show');
   if(window.TNM_DIRECT_LESSON){window.location.assign(window.TNM_LESSON_RETURN||'index.php');return;}
 }
 $('#tnm-close').addEventListener('click',closeLessonModal);
 $('#tnm-modal').addEventListener('click',e=>{if(e.target.id==='tnm-modal')closeLessonModal()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#tnm-modal')?.classList.contains('show'))closeLessonModal()});

 const favoritesEnabled=window.TNM400?.role==='student';
 let tnmFavorites=[];
 function isFavoriteLesson(id){return tnmFavorites.some(f=>String(f.lesson_id)===String(id));}
 function favoriteShell(){if(!favoritesEnabled)return '';return '<section class="tnm-favorites-section"><button type="button" class="tnm-favorites-bar" aria-expanded="true"><span>DANH SÁCH BÀI HỌC YÊU THÍCH</span><strong class="tnm-favorites-count">0</strong></button><div class="tnm-favorites-list"><div class="tnm-favorites-empty">Chưa có bài học yêu thích.</div></div></section>';}
 function renderFavorites(){
   const box=$('.tnm-favorites-section'); if(!box)return;
   const count=$('.tnm-favorites-count',box),list=$('.tnm-favorites-list',box),bar=$('.tnm-favorites-bar',box);
   if(count)count.textContent=String(tnmFavorites.length);
   if(list)list.innerHTML=tnmFavorites.length?tnmFavorites.map(f=>`<div class="tnm-favorite-item"><button type="button" class="tnm-favorite-open" data-fav-id="${esc(f.lesson_id)}" data-fav-course="${esc(f.course_id||'')}"><span><strong>${esc(f.title||'Bài học')}</strong><small>${esc(f.course_name||'')}</small></span><em>›</em></button><button type="button" class="tnm-favorite-remove" data-fav-remove="${esc(f.lesson_id)}" data-fav-course="${esc(f.course_id||'')}" title="Bỏ yêu thích">♥</button></div>`).join(''):'<div class="tnm-favorites-empty">Chưa có bài học yêu thích.</div>';
   $$('[data-fav-id]',box).forEach(b=>b.addEventListener('click',()=>{currentCourseId=String(b.dataset.favCourse||currentCourseId||'');openLesson(b.dataset.favId)}));
   $$('[data-fav-remove]',box).forEach(b=>b.addEventListener('click',()=>toggleFavorite(b.dataset.favRemove,b.dataset.favCourse)));
   if(bar&&!bar.dataset.bound){bar.dataset.bound='1';bar.addEventListener('click',()=>{const collapsed=box.classList.toggle('collapsed');bar.setAttribute('aria-expanded',collapsed?'false':'true')})}
   $$('.tnm-fav-btn').forEach(btn=>{const on=isFavoriteLesson(btn.dataset.favoriteLesson);btn.classList.toggle('active',on);btn.textContent=on?'♥':'♡';btn.setAttribute('aria-label',on?'Bỏ khỏi yêu thích':'Thêm vào yêu thích')});
 }
 function loadFavorites(){if(!favoritesEnabled){tnmFavorites=[];return Promise.resolve([]);}return post('tnm_favorites').then(d=>{tnmFavorites=Array.isArray(d.items)?d.items:[];renderFavorites();return tnmFavorites}).catch(()=>{tnmFavorites=[];renderFavorites();return []});}
 function toggleFavorite(lessonId,courseId){
   if(!favoritesEnabled)return Promise.resolve(null);
   return post('tnm_favorite_toggle',{lesson_id:lessonId,course_id:courseId||currentCourseId}).then(d=>{tnmFavorites=Array.isArray(d.items)?d.items:[];renderFavorites();return d});
 }
 function bindFavoriteButtons(root){if(!favoritesEnabled)return;$$('.tnm-fav-btn',root).forEach(btn=>{btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleFavorite(btn.dataset.favoriteLesson,btn.dataset.favoriteCourse)});});renderFavorites();}
 function tnmTeacherListIntro(raw){
   let value=String(raw||'');
   for(let i=0;i<5;i++){
     const doc=new DOMParser().parseFromString(value,'text/html');
     doc.querySelectorAll('script,style,template,iframe,object').forEach(el=>el.remove());
     doc.querySelectorAll('br,p,div,li').forEach(el=>el.appendChild(doc.createTextNode(' ')));
     const text=doc.body.textContent||'';
     if(text===value){value=text;break;}value=text;
   }
   return value.replace(/\s+/g,' ').trim();
 }
 function openCourse(id){
   currentCourseId=String(id||'');
   try{sessionStorage.setItem(courseMemoryKey,currentCourseId)}catch(_e){}
   const view=$('#tnm-view');
   const courseButtons=$$('.tnm-course',app);
   view.innerHTML='<div class="learner-home-summary tnm-open-course-bar"><span>GIÁO TRÌNH ĐƯỢC MỞ</span><strong>'+courseButtons.length+'</strong></div><div class="tnm-classroom-split"><aside class="tnm-course-rail"><div class="tnm-course-rail-list"></div></aside><section class="tnm-course-detail"><div class="tnm-loading">Đang mở giáo trình…</div></section></div>'+favoriteShell();
   Promise.all([post('tnm_lessons',{id}),loadFavorites()]).then(([d])=>{
     const sub=$('#tnm-sub'); if(sub)sub.textContent='';
     const rail=$('.tnm-course-rail-list',view),detail=$('.tnm-course-detail',view);
     if(rail)rail.innerHTML=courseButtons.map(b=>`<button type="button" data-switch-course="${esc(b.dataset.id)}" class="${String(b.dataset.id)===String(id)?'active':''}"><span>${esc((b.childNodes[0]?.textContent||b.textContent||'Giáo trình').trim().replace(/›\s*$/,''))}</span><b>›</b></button>`).join('');
     if(detail)detail.innerHTML=`<div class="tnm-course-detail-head"><h2>${esc(d.title||'Giáo trình')}</h2></div><div class="tnm-course-summary"><div><b>${d.lessons.length}</b><small>Bài học</small></div><div><b>🎹</b><small>Piano Learn</small></div><div><b>🎯</b><small>Tiến trình</small></div></div>
     <div class="tnm-lessons">${d.lessons.length?d.lessons.map(x=>`<div class="tnm-lesson-row"><button class="tnm-lesson-card" data-id="${esc(x.id)}" data-course="${esc(x.active_course_id||id)}"><b class="num">${esc(x.n)}</b><span><strong>${esc(tnmVietnameseLessonHeading(x.title))}</strong><small>${esc(tnmTeacherListIntro(x.excerpt))}</small></span><em>${x.progress.value?x.progress.value+'%':'Bắt đầu'} ›</em></button>${favoritesEnabled?`<button type="button" class="tnm-fav-btn ${isFavoriteLesson(x.id)?'active':''}" data-favorite-lesson="${esc(x.id)}" data-favorite-course="${esc(x.active_course_id||id)}" title="Yêu thích">${isFavoriteLesson(x.id)?'♥':'♡'}</button>`:''}</div>`).join(''):'<div class="tnm-empty">Chưa có bài học trong giáo trình.</div>'}</div>`;
     $$('[data-switch-course]',view).forEach(x=>x.addEventListener('click',()=>openCourse(x.dataset.switchCourse)));
     $$('.tnm-lesson-card',view).forEach(x=>x.addEventListener('click',()=>{const prev=currentCourseId;currentCourseId=String(x.dataset.course||prev||'');openLesson(x.dataset.id);currentCourseId=prev;}));
     bindFavoriteButtons(view);
   }).catch(e=>{
     const detail=$('.tnm-course-detail',view); if(detail)detail.innerHTML='<div class="tnm-error">'+esc(e.message)+'</div>'; else view.innerHTML='<div class="tnm-error">'+esc(e.message)+'</div>';
   });
 }
 window.TNMOpenCourse=openCourse;
 function openLesson(id){post('tnm_lesson',{id,course_id:currentCourseId}).then(showLesson).catch(e=>alert(e.message));}

 function moduleOn(d,key){const a=Array.isArray(d.modules)&&d.modules.length?d.modules:null;if(!a)return ['video','lesson','review'].includes(key);const m=a.find(x=>x.key===key);return !!m&&m.enabled!==false;}
 function moduleOrder(d){const a=Array.isArray(d.modules)&&d.modules.length?d.modules.slice():[{key:'video',enabled:true,order:1},{key:'lesson',enabled:true,order:2},{key:'review',enabled:true,order:3}];return a.filter(x=>x.enabled!==false&&x.key!=='refine').sort((a,b)=>(a.order||0)-(b.order||0));}
 function moduleBlock(key,d,numLabel=''){
   const plugin=(window.TNMLessonPlugins||{})[key];
   if(!plugin||typeof plugin.render!=='function'){console.error('[Học Nhạc] Missing module:',key);return '<section class="v2-module tnm-module-load-error" style="padding:18px">Không nạp được module '+esc(key)+'. Vui lòng tải lại trang hoặc báo quản trị viên.</section>';}
   return plugin.render(key==='solfege'?{...d,solfegeConfig:(d.modules||[]).find(m=>m.key==='solfege')?.content||''}:d,numLabel,{esc,youtube,protectedPdfPreview,audioStreamUrl});
 }
 function tnmSafeLessonSummary(value){const t=document.createElement('template');t.innerHTML=String(value||'');const allowed=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','H3','H4','UL','OL','LI','SPAN','FONT','A','BLOCKQUOTE']);const walk=root=>{for(const el of [...root.childNodes]){if(el.nodeType===8){el.remove();continue}if(el.nodeType!==1)continue;if(!allowed.has(el.tagName)){el.replaceWith(document.createTextNode(el.textContent||''));continue}for(const a of [...el.attributes]){const k=a.name.toLowerCase(),v=a.value.trim();if(k==='href'&&el.tagName==='A'&&/^(https?:|mailto:|\/)/i.test(v))continue;if(k==='color'&&el.tagName==='FONT'&&/^#[a-f0-9]{3,8}$/i.test(v))continue;if(k==='size'&&el.tagName==='FONT'&&/^[1-7]$/.test(v))continue;if(k==='style'&&!/url\s*\(|expression|[<>]/i.test(v)&&v.split(';').every(x=>!x.trim()||/^(text-align|color|font-size|font-weight|font-style|text-decoration|background-color)\s*:/i.test(x)))continue;el.removeAttribute(a.name)}if(el.tagName==='A')el.setAttribute('rel','noopener noreferrer');walk(el)}};walk(t.content);return t.innerHTML}
 function showLesson(d){const modal=$('#tnm-modal'),box=$('#tnm-lesson');try{stopLessonRuntime()}catch(e){}modal.classList.add('show');const mods=moduleOrder(d),showModuleNo=mods.length>1;box.innerHTML=`<div class="tnm-lesson-head tnm-lesson-head-v220"><div class="tnm-lesson-info"><small class="tnm-lesson-no">Tiết số: ${esc(d.lesson_no||1)}</small><h2>${esc(d.title)}</h2>${d.excerpt?`<div class="tnm-lesson-summary">${tnmSafeLessonSummary(d.excerpt)}</div>`:''}</div><div class="tnm-progress"><b>${d.progress.value||0}%</b><small>${esc(d.progress.stage||'Chưa bắt đầu')}</small></div></div><div class="tnm-v2-modules">${mods.map((m,i)=>moduleBlock(m.key,d,showModuleNo?String(i+1).padStart(2,'0'):'')).join('')}</div>`;
   if(window.TNM400?.role==='student'){
     box.classList.add('tnm-protected-lesson');
     if(!box._tnmProtectBound){box._tnmProtectBound=true;box.addEventListener('contextmenu',e=>{if(e.target.closest('.tnm-osmd,.tnm-pdf,audio,video'))e.preventDefault()});}
     box.querySelectorAll('audio,video').forEach(m=>{try{m.controlsList?.add?.('nodownload');m.disableRemotePlayback=true;}catch(_e){}});
   }
   // Default: no chord annotations. Learner may enable either harmony mode on demand.
   box._harmonyMode='';
   if(moduleOn(d,'lesson')&&d.xml)renderXML(box,d.xml,d);if(moduleOn(d,'lesson'))setupPractice(box,d);mountLessonModules(mods,box,d);}
 let activeModuleCleanups=[];
 function unmountLessonModules(){activeModuleCleanups.splice(0).reverse().forEach(fn=>{try{fn()}catch(e){console.warn('Module cleanup:',e)}})}
 function mountLessonModules(mods,box,d){unmountLessonModules();for(const m of mods){const plugin=(window.TNMLessonPlugins||{})[m.key];if(typeof plugin?.mount==='function'){try{const cleanup=plugin.mount(box,m.key==='solfege'?{...d,solfegeConfig:m.content||''}:d);if(typeof cleanup==='function')activeModuleCleanups.push(cleanup)}catch(e){console.error('Module mount error:',m.key,e)}}}}

 async function renderXML(box,url,d){
   const host=$('.tnm-practice-score .tnm-osmd',box);
   try{
     if(host)host.innerHTML='<div class="tnm-score-loading">Đang tải bản nhạc…</div>';
     let xml=tnmScoreXmlCache.get(url)||'';
     if(!xml){
       const r=await fetch(url,{credentials:'same-origin',cache:'default'});
       if(!r.ok)throw Error('MusicXML HTTP '+r.status);
       xml=await r.text();
       tnmScoreXmlCache.set(url,xml);
     }
     if(!/<score-(partwise|timewise)\b/i.test(xml))throw Error('File không phải MusicXML hợp lệ.');
     box._sourceXML=xml; box._xmlURL=url; box._mode='both';
     box._showLyrics=/<lyric(?:\s|>)/i.test(xml);
     box._syncModeIconStates?.();
     // Per-lesson render cache: complex scores no longer re-parse/filter/transpose
     // the same XML string every time the learner switches hand or returns to a tone.
     box._renderXmlCache=new Map(); box._transportParseCache=new Map();
     box._xmlTempo=Math.max(30,Math.min(300,Number(d.tempo)||60));
     applyXmlTempoControl(box,box._xmlTempo);
     await renderMode(box,'both',d);
     if(!box._scoreMap?.events?.length) scoreTransportInit(box,box._displayedXML||box._sourceXML||'');
     if(host)host.setAttribute('data-ready','1');
   }catch(e){host.innerHTML='<div class="tnm-score-error">'+esc(e.message)+'</div>';}
 }


 function applyCompactScoreSpacing(osmd){
   const rules=osmd?.EngravingRules;if(!rules)return;
   // Only vertical Staff/System distance rules are reduced. Note size, staff-line
   // spacing, horizontal engraving and rhythmic spacing stay untouched.
   Object.keys(rules).forEach(k=>{
     if(!/(staff.*dist|dist.*staff|system.*dist|dist.*system)/i.test(k))return;
     if(/staff.?line/i.test(k))return;
     const v=rules[k];
     if(typeof v==='number'&&Number.isFinite(v)&&v>0)rules[k]=v*.88;
   });
 }
 function attachNoteNamesToDisplayXML(doc){
   const names={C:'Đô',D:'Rê',E:'Mi',F:'Fa',G:'Sol',A:'La',B:'Si'};
   const ns=doc.documentElement.namespaceURI||'http://www.musicxml.org/ns/musicxml';
   const lyricVerse=Math.max(0,...[...doc.querySelectorAll('lyric')].map(x=>Number(x.getAttribute('number'))||1))+1;
   const direct=(node,tag)=>[...node.children].find(el=>el.localName===tag);
   const asNum=(node,tag)=>Number(direct(node,tag)?.textContent||0);
   const steps={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
   // All voices share their measure timeline. MusicXML <backup>/<forward> can
   // move the current position, and chord notes share the previous note onset.
   doc.querySelectorAll('part > measure').forEach(measure=>{
     let clock=0,lastNoteOnset=0;
     const highest=new Map();
     const anchors=new Map();
     for(const el of measure.children){
       if(el.localName==='backup'){clock-=asNum(el,'duration');continue;}
       if(el.localName==='forward'){clock+=asNum(el,'duration');continue;}
       if(el.localName!=='note')continue;
       const isChord=!!direct(el,'chord');
       const isGrace=!!direct(el,'grace');
       const onset=isChord?lastNoteOnset:clock;
       if(!isChord)lastNoteOnset=onset;
       const duration=asNum(el,'duration');
       if(!isChord&&!isGrace)clock+=duration;
       if(direct(el,'rest')||isGrace)continue;
       const pitch=direct(el,'pitch');if(!pitch)continue;
       const step=direct(pitch,'step')?.textContent?.trim();
       if(!(step in names))continue;
       const octave=asNum(pitch,'octave');
       const alteration=asNum(pitch,'alter');
       const staff=direct(el,'staff')?.textContent?.trim()||'1';
       const key=staff+'|'+onset;
       const chromatic=octave*12+[0,2,4,5,7,9,11][steps[step]]+alteration;
       // Attach labels to the leading (non-chord) note so OSMD actually
       // renders the lyric; use the highest sounding pitch as its text.
       if(!isChord&&!anchors.has(key))anchors.set(key,el);
       const existing=highest.get(key);
       if(!existing||chromatic>existing.chromatic)highest.set(key,{el,step,chromatic});
     }
     highest.forEach(({el,step},key)=>{
       const attachTo=anchors.get(key)||el;
       const lyric=doc.createElementNS(ns,'lyric');
       lyric.setAttribute('number',String(lyricVerse));
       lyric.setAttribute('name','TNM-NOTE-NAMES');
       lyric.setAttribute('color','#19a7e0');
       lyric.setAttribute('font-size','16');
       const syllable=doc.createElementNS(ns,'syllabic');syllable.textContent='single';
       const label=doc.createElementNS(ns,'text');label.textContent=names[step];
       label.setAttribute('font-size','16');label.setAttribute('color','#19a7e0');
       lyric.append(syllable,label);
       attachTo.appendChild(lyric);
     });
   });
 }

 function prepareMusicXMLForDisplay(source,showLyrics=true,showHarmonies=true,showNoteNames=false){
   try{
     const doc=new DOMParser().parseFromString(String(source||''),'application/xml');
     if(doc.querySelector('parsererror'))return source;
     // V4-10: Keep the original MusicXML directions intact. Removing a
     // metronome child (but retaining its <sound>) can destabilize the first
     // measure in OSMD on some score exports. Suppress printed tempo via the
     // renderer option drawMetronomeMarks:false instead of mutating the score.
     // V3-45: lyric visibility is display-only. Never alter the stored/source MusicXML.
     if(showLyrics===false)doc.querySelectorAll('lyric').forEach(el=>el.remove());
     // Original sung lyrics are purple; added note-name labels remain sky blue.
     doc.querySelectorAll('lyric').forEach(el=>{
       el.setAttribute('color','#8541a6');
       el.querySelectorAll('text').forEach(t=>t.setAttribute('color','#8541a6'));
     });
     if(showNoteNames)attachNoteNamesToDisplayXML(doc);
     // Display-only MusicXML styling: one consistent typography and orange ink
     // for every Repeat & Jump command, including Segno/Coda symbols.
     // Keep all <sound> elements untouched so playback order stays identical.
     const navWords=['To Coda','Fine','D.S. al Coda','D.S. al Fine',
       'D.C. al Coda','D.C. al Fine','D.S.','D.C.'];
     const navigationInk='#e47716', navigationFont='Times New Roman';
     doc.querySelectorAll('direction-type > coda, direction-type > segno, direction-type > symbol').forEach(mark=>{
       mark.setAttribute('color',navigationInk);
       mark.setAttribute('font-size','12');
       mark.setAttribute('font-family',navigationFont);
     });
     doc.querySelectorAll('measure').forEach(measure=>{
       const directions=[...measure.querySelectorAll(':scope > direction')];
       const nav=[];
       directions.forEach(direction=>{
         const words=direction.querySelector(':scope > direction-type > words');
         if(!words)return;
         const name=String(words.textContent||'').trim().replace(/\s+/g,' ');
         if(!navWords.some(label=>label.toLowerCase()===name.toLowerCase()) &&
            !(/^to$/i.test(name)&&!!direction.querySelector('sound[tocoda]')))return;
         nav.push({direction,words,name});
       });
       nav.forEach(({direction,words},i)=>{
         direction.setAttribute('placement','above');
         words.setAttribute('color',navigationInk);
         words.setAttribute('font-family',navigationFont);
         words.setAttribute('font-size','12');
         words.setAttribute('font-weight','normal');
         // Only 14 units between adjacent commands: close, not overlapping.
         words.removeAttribute('default-y');
         words.setAttribute('relative-y',String(nav.length>1?(i===0?23:9):16));
       });
     });
     // Display-only engraving: MuseScore can export "To" plus a MusicXML
     // <symbol>coda</symbol>. OSMD does not reliably render the symbol text,
     // leaving only "To" visible. Show the complete navigational instruction.
     // Keep all <sound tocoda> data and original XML for playback intact.
     doc.querySelectorAll('direction').forEach(direction=>{
       const type=direction.querySelector(':scope > direction-type');
       if(!type)return;
       const hasToCoda=!!direction.querySelector('sound[tocoda]')||
         [...type.querySelectorAll(':scope > symbol')].some(s=>/coda/i.test(s.textContent||''));
       if(!hasToCoda)return;
       const words=[...type.querySelectorAll(':scope > words')];
       const toWord=words.find(w=>/^to\s*$/i.test((w.textContent||'').trim()));
       if(toWord)toWord.textContent='To Coda';
     });
     // REPEAT & JUMPS: engrave source repeat barlines and volta endings
     // in the same orange as direction words and musical road-map symbols.
     // These are display-only attributes; playback metadata remains intact.
     doc.querySelectorAll('barline').forEach(bar=>{
       if(!bar.querySelector(':scope > repeat, :scope > ending'))return;
       bar.setAttribute('color',navigationInk);
       bar.querySelectorAll(':scope > repeat, :scope > ending, :scope > bar-style').forEach(mark=>{
         mark.setAttribute('color',navigationInk);
         if(mark.localName==='ending'){
           mark.setAttribute('font-family',navigationFont);
           mark.setAttribute('font-size','13');
         }
       });
     });
     if(!showHarmonies)doc.querySelectorAll('harmony').forEach(el=>el.remove());
     // Hide explicit No Chord harmony symbols such as <kind text="N.C.">none</kind>.
     doc.querySelectorAll('harmony').forEach(h=>{
       // V3-25: chord/harmony symbols are intentionally red. MusicXML print-style
       // color is used instead of recoloring the whole SVG, so notes/lyrics/cursor stay unchanged.
       h.setAttribute('color','#c81925');h.setAttribute('font-style','italic');
       const kind=h.querySelector(':scope > kind');
       const kindText=String(kind?.textContent||'').trim().toLowerCase();
       const label=String(kind?.getAttribute('text')||'').trim().replace(/\s+/g,'').toUpperCase();
       const rootStep=String(h.querySelector(':scope > root > root-step')?.textContent||'').trim().toUpperCase();
       // MusicXML <kind>none</kind> with a real root is a MAJOR triad (G, C, D),
       // not N.C. Never discard the composer's major chord symbols.
       const isNC=label==='N.C.'||label==='NC'||rootStep==='N.C.'||rootStep==='NC'||(kindText==='none'&&!rootStep);
       if(isNC){h.remove();return;}
       // MuseScore exports plain major chords as <root>G</root><kind>none</kind>.
       // OSMD/VexFlow displays 'none' as N.C.; convert only the temporary
       // rendering XML to the standard <kind>major</kind> (G, C, D, ...).
       // True no-chord events above remain excluded, and the uploaded XML
       // (including every composer's symbol position) remains untouched.
       if(kind && kindText==='none' && /^[A-G]$/.test(rootStep)){
         kind.textContent='major';
         if(!String(kind.getAttribute('text')||'').trim())kind.removeAttribute('text');
       }
     });
     // Some editors export N.C. as plain direction words instead of harmony.
     doc.querySelectorAll('direction words').forEach(w=>{
       const text=String(w.textContent||'').trim().replace(/\s+/g,'').toUpperCase();
       if(text==='N.C.'||text==='NC')w.remove();
     });
     return new XMLSerializer().serializeToString(doc);
   }catch(_e){return source}
 }
 // OSMD prints a redundant 'Coda' caption next to the destination
 // coda glyph. Keep the glyph; only hide the redundant caption in the SVG.
 // Called after every render and by the existing re-render observer.
 function cleanCodaDestinationCaption(stage,displayXml){
   if(!/<coda(?:\s|\/|>)/i.test(displayXml||''))return;
   stage.querySelectorAll('svg text').forEach(node=>{
     if((node.textContent||'').trim()==='Coda')node.remove();
   });
 }
 // A final SVG-only styling/layout pass protects against OSMD versions
 // that ignore MusicXML print-style, and preserves readability after zoom.
 function arrangeNavigationDirections(stage){
   const svg=stage.querySelector('svg');if(!svg)return;
   svg.querySelectorAll('.tnm-nav-overlay').forEach(n=>n.remove());
   const ink='#e47716';
   // Color VexFlow repeat barlines, double-repeat dots and volta brackets.
   // Only navigation-specific SVG classes are selected: notes, clefs,
   // ordinary barlines, chords and lyrics keep their original colors.
   const repeatSelectors=[
     '.vf-repeat-begin','.vf-repeat-end','.vf-repeat-both',
     '.vf-staverepetition','.vf-stave-repetition',
     '.vf-volta','.vf-volta-bracket','.vf-stavevolta',
     '[class*="repeat-bar" i]','[class*="repeatbar" i]',
     '[class*="volta" i]','[class*="ending-bracket" i]',
     '[class*="repeat-dots" i]'
   ];
   svg.querySelectorAll(repeatSelectors.join(',')).forEach(mark=>{
     [mark,...mark.querySelectorAll('path,rect,circle,line,polyline,polygon,text,tspan,use')].forEach(node=>{
       node.style.setProperty('fill',ink,'important');
       node.style.setProperty('stroke',ink,'important');
       node.style.setProperty('color',ink,'important');
       node.setAttribute('fill',ink);
       if(node.hasAttribute('stroke'))node.setAttribute('stroke',ink);
     });
   });
   const font='"Bravura Text","Bravura","Times New Roman",Times,serif';
   const fontSize=13;
   const ns='http://www.w3.org/2000/svg';
   const normalizeLabel=(raw,meta='')=>{
     const text=String(raw||'').trim().replace(/\s+/g,' ');
     const probe=(text+' '+String(meta||'')).toLowerCase();
     if(/^to$/i.test(text)||/^to coda$/i.test(text))return 'To Coda';
     if(/^fine$/i.test(text))return 'Fine';
     if(/^d\.?\s*s\.?\s*al\s*coda$/i.test(text))return 'D.S. al Coda';
     if(/^d\.?\s*s\.?\s*al\s*fine$/i.test(text))return 'D.S. al Fine';
     if(/^d\.?\s*c\.?\s*al\s*coda$/i.test(text))return 'D.C. al Coda';
     if(/^d\.?\s*c\.?\s*al\s*fine$/i.test(text))return 'D.C. al Fine';
     if(/^d\.?\s*s\.?$/i.test(text))return 'D.S.';
     if(/^d\.?\s*c\.?$/i.test(text))return 'D.C.';
     if(text==='𝄋'||text==='§'||/\bsegno\b/.test(probe))return '𝄋';
     if(text==='𝄌'||/\bcoda\b/.test(probe))return '𝄌';
     return '';
   };
   const getBox=(el)=>{
     try{
       const box=el.getBBox();
       if(box && isFinite(box.x) && isFinite(box.y))return box;
     }catch(_e){}
     try{
       const r=el.getBoundingClientRect();
       const s=svg.getBoundingClientRect();
       return {x:r.left-s.left,y:r.top-s.top,width:r.width,height:r.height};
     }catch(_e){return null;}
   };
   const items=[];
   const pushItem=(el,label)=>{
     const box=getBox(el); if(!box) return;
     if(!(box.width||box.height)) return;
     items.push({
       el,label,
       x:box.x + (box.width||0)/2,
       y:box.y,
       bottom:box.y + (box.height||0),
       width:box.width||0,
       height:box.height||0
     });
   };
   svg.querySelectorAll('text').forEach(el=>{
     const label=normalizeLabel(el.textContent||'', (el.getAttribute('class')||'')+' '+(el.id||''));
     if(label)pushItem(el,label);
   });
   svg.querySelectorAll('[class*="segno" i], [class*="coda" i], [id*="segno" i], [id*="coda" i]').forEach(el=>{
     const label=normalizeLabel('', (el.getAttribute('class')||'')+' '+(el.id||''));
     if(label)pushItem(el,label);
   });
   svg.querySelectorAll('[class*="segno" i],[class*="coda" i],[id*="segno" i],[id*="coda" i]').forEach(mark=>{
     [mark,...mark.querySelectorAll('path,use,text,tspan,g')].forEach(el=>{
       el.style.setProperty('fill',ink,'important');
       el.style.setProperty('color',ink,'important');
       if(el.hasAttribute('stroke'))el.style.setProperty('stroke',ink,'important');
     });
   });
   const deduped=[];
   items.forEach(item=>{
     if(deduped.some(d=>d.label===item.label && Math.abs(d.x-item.x)<6 && Math.abs(d.y-item.y)<6))return;
     deduped.push(item);
   });
   const candidates=deduped;
   // Original Segno/Coda SVG glyphs are authoritative: retain their
   // musical font shape and paint it orange, rather than replacing them
   // with a system-font Unicode character that can render differently.
   const symbolSet=new Set(['𝄋','𝄌']);
   const orangeSymbol=(el)=>{
     [el,...el.querySelectorAll('path,use,text,tspan,g')].forEach(node=>{
       node.style.setProperty('opacity','1','important');
       node.style.setProperty('fill-opacity','1','important');
       node.style.setProperty('stroke-opacity','1','important');
       node.style.setProperty('fill',ink,'important');
       node.style.setProperty('color',ink,'important');
       if(node.hasAttribute('stroke'))node.style.setProperty('stroke',ink,'important');
     });
   };
   candidates.forEach(item=>{
     if(symbolSet.has(item.label)){orangeSymbol(item.el);return;}
     const hide=(node)=>{
       if(!node || node.classList?.contains('tnm-nav-overlay'))return;
       node.setAttribute('data-tnm-nav-hidden','1');
       node.style.setProperty('opacity','0','important');
       node.style.setProperty('fill-opacity','0','important');
       node.style.setProperty('stroke-opacity','0','important');
       node.setAttribute('fill-opacity','0');
       node.setAttribute('stroke-opacity','0');
       node.setAttribute('opacity','0');
     };
     hide(item.el);
     item.el.querySelectorAll?.('*').forEach(hide);
   });
   const consume=new Set();
   const groups=[];
   const pairUp=(topLabel,bottomLabel)=>{
     const tops=candidates.filter((it,idx)=>it.label===topLabel && !consume.has(idx));
     const bottoms=candidates.filter((it,idx)=>it.label===bottomLabel && !consume.has(idx));
     tops.forEach(top=>{
       let bestIdx=-1,bestScore=Infinity;
       bottoms.forEach((bottom,bi)=>{
         const idx=candidates.indexOf(bottom); if(consume.has(idx))return;
         const dx=Math.abs(top.x-bottom.x);
         const dy=Math.abs(top.y-bottom.y);
         if(dx>120 || dy>90) return;
         const score=dx + dy*0.5;
         if(score<bestScore){bestScore=score;bestIdx=idx;}
       });
       const topIdx=candidates.indexOf(top);
       if(bestIdx<0 || consume.has(topIdx))return;
       const bottom=candidates[bestIdx];
       consume.add(topIdx); consume.add(bestIdx);
       groups.push({
         kind:'stack',
         x:(top.x + bottom.x)/2,
         y:Math.min(top.y,bottom.y),
         labels:[topLabel,bottomLabel]
       });
     });
   };
   pairUp('To Coda','Fine');
   pairUp('D.S. al Coda','D.S. al Fine');
   pairUp('D.C. al Coda','D.C. al Fine');
   candidates.forEach((item,idx)=>{
     if(consume.has(idx)||symbolSet.has(item.label))return;
     groups.push({kind:'single',x:item.x,y:item.y,labels:[item.label]});
   });
   const overlay=document.createElementNS(ns,'g');
   overlay.setAttribute('class','tnm-nav-overlay');
   overlay.setAttribute('pointer-events','none');
   const addText=(x,y,content)=>{
     const text=document.createElementNS(ns,'text');
     text.setAttribute('x',String(x));
     text.setAttribute('y',String(y));
     text.setAttribute('text-anchor','middle');
     text.setAttribute('dominant-baseline','hanging');
     text.setAttribute('fill',ink);
     text.style.setProperty('fill',ink,'important');
     text.style.setProperty('color',ink,'important');
     text.style.setProperty('font-family',font,'important');
     text.style.setProperty('font-size',fontSize+'px','important');
     text.style.setProperty('font-weight','400','important');
     text.textContent=content;
     overlay.appendChild(text);
   };
   groups.sort((a,b)=>(a.y-b.y)||(a.x-b.x)).forEach(group=>{
     const x=group.x;
     const baseY=Math.max(6,group.y-2);
     if(group.kind==='stack' && group.labels.length>1){
       addText(x,baseY,group.labels[0]);
       addText(x,baseY+14,group.labels[1]);
     }else{
       addText(x,baseY,group.labels[0]);
     }
   });
   svg.appendChild(overlay);
 }
function arrangeScoreFingerings(stage){
   // Post-layout positioning is strictly visual: original MusicXML fingering
   // annotations and playback semantics are never touched.
   const svg=stage.querySelector('svg');if(!svg)return;
   const noteheads=[...svg.querySelectorAll('.vf-notehead')].filter(x=>x.getBoundingClientRect().width>0);
   if(!noteheads.length)return;
   const hasSourceFingerings=/<fingering(?:\s|>)/i.test(stage._tnmDisplayXML||'');
   const elements=[...svg.querySelectorAll('g.vf-fingering, g.vf-fingerings, text.vf-fingering')];
   if(hasSourceFingerings){
     // Some score editors' fingerings are rendered by OSMD as VexFlow
     // annotation text, not as .vf-fingering. Restrict fallback to isolated
     // single-digit annotations so chords and ordinary lyrics stay unchanged.
     svg.querySelectorAll('g.vf-annotation,text.vf-annotation').forEach(el=>{
       const word=String(el.textContent||'').trim();
       if(/^[1-5]$/.test(word)&&!elements.some(x=>x===el||x.contains(el)))elements.push(el);
     });
   }
   for(const el of elements){
     if(el.closest('[data-tnm-fingering-adjusted="1"]')||el.hasAttribute('data-tnm-fingering-adjusted'))continue;
     // Same finger-label format across all imported MusicXML files.
     // Only the annotation changes visually; the note and its MusicXML stay intact.
     el.style.setProperty('font-size','7px','important');
     el.style.setProperty('fill','#f28c28','important');
     el.style.setProperty('color','#f28c28','important');
     el.querySelectorAll('text,tspan,path').forEach(t=>{
       t.style.setProperty('font-size','7px','important');
       t.style.setProperty('fill','#f28c28','important');
       t.setAttribute('fill','#f28c28');
     });
     const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
     const centerX=r.left+r.width/2,centerY=r.top+r.height/2;
     let near=null,best=Infinity;
     for(const n of noteheads){
       const b=n.getBoundingClientRect();
       const dist=Math.abs(b.left+b.width/2-centerX)+Math.abs(b.top+b.height/2-centerY)*.6;
       if(dist<best){best=dist;near=b;}
     }
     if(!near||best>85)continue;
     const targetX=near.left-2-r.width;
     const targetY=near.top+(near.height-r.height)/2;
     const matrix=el.getScreenCTM?.();
     if(!matrix)continue;
     const sx=Math.hypot(matrix.a,matrix.b)||1,sy=Math.hypot(matrix.c,matrix.d)||1;
     const dx=(targetX-r.left)/sx,dy=(targetY-r.top)/sy;
     el.setAttribute('transform',(el.getAttribute('transform')||'')+' translate('+dx.toFixed(2)+' '+dy.toFixed(2)+')');
     el.setAttribute('data-tnm-fingering-adjusted','1');

   }
 }
 function installScoreLyricInk(stage,displayXml){
   // V7-7: Color at the SVG text-group level. VexFlow often splits one lyric
   // syllable over nested tspans and appends hyphenation marks. Matching only
   // leaf text misses those fragments (often the first word of a verse).
   const lyricTexts=new Set();
   const pitchNames=new Set(['Đô','Rê','Mi','Fa','Sol','La','Si']);
   let showNoteNames=false;
   try{
     const doc=new DOMParser().parseFromString(displayXml,'application/xml');
     doc.querySelectorAll('lyric').forEach(ly=>{
       if(ly.getAttribute('name')==='TNM-NOTE-NAMES'){
         showNoteNames=true;
         return;
       }
       ly.querySelectorAll('text').forEach(t=>{const v=(t.textContent||'').trim();if(v)lyricTexts.add(v);});
     });
   }catch(_e){}
   const norm=v=>String(v||'').normalize('NFC').toLocaleLowerCase('vi-VN')
     .replace(/[‐‑‒–—−]/g,'-').replace(/^[\s\-.,;:!?“”"'‘’()]+|[\s\-.,;:!?“”"'‘’()]+$/g,'')
     .replace(/\s+/g,' ').trim();
   const originals=new Set([...lyricTexts].map(norm).filter(Boolean));
   // Verse labels such as 1., 2), 1.lời1 are part of the sung lyric line.
   const lyricPrefixes=new Set();
   lyricTexts.forEach(raw=>{
     const m=String(raw).trim().match(/^(\d{1,2}[.)])(?:\s*|(?=\S))/);
     if(m)lyricPrefixes.add(m[1]);
   });
   const pitches=new Set([...pitchNames].map(norm));
   // Allow a split/melismatic syllable to match its word without painting
   // unrelated chord symbols, fingerings, metronome labels, or music glyphs.
   const fragments=new Set(originals);
   originals.forEach(word=>word.split(/[\s-]+/).forEach(v=>{if(v.length>1)fragments.add(v);}));
   const scoreTexts=[...stage.querySelectorAll('svg text')];
   scoreTexts.forEach(el=>{
     if(el.closest('[data-tnm-harmony="1"],.vf-fingering,.vf-fingerings,.vf-chordsymbol,.vf-chord-symbol'))return;
     const normalized=norm(el.textContent);
     if(!normalized && !/^\s*\d{1,2}[.)]\s*$/.test(el.textContent||''))return;
     let role='';
     if(lyricPrefixes.has((el.textContent||'').trim()) || /^\d{1,2}[.)]$/.test((el.textContent||'').trim()) && lyricPrefixes.size)role='lyric';
     if(!role&&showNoteNames&&pitches.has(normalized)&&!originals.has(normalized))role='note';
     else if(originals.has(normalized)||fragments.has(normalized))role='lyric';
     else if(showNoteNames&&pitches.has(normalized))role='note';
     if(!role){
       // Some VexFlow versions emit multiple syllables in one text group.
       const bits=normalized.split(/[\s-]+/).filter(Boolean);
       if(bits.length>1&&bits.every(v=>fragments.has(v)))role='lyric';
     }
     if(!role)return;
     const ink=role==='note'?'#19a7e0':'#8541a6';
     const nodes=[el,...el.querySelectorAll('tspan')];
     nodes.forEach(node=>{
       node.dataset.tnmLyricInk=role;
       node.setAttribute('fill',ink);
       node.style.setProperty('fill',ink,'important');
       node.style.setProperty('color',ink,'important');
       if(role==='note'){
         // V7-8: twice the readable V7-7 label size.
         node.style.setProperty('font-size','16px','important');
       }
     });
   });
 }
 function installHarmonyInk(box,stage,xml){
   if(box._harmonyInkObserver){box._harmonyInkObserver.disconnect();box._harmonyInkObserver=null;}
   if(!box._harmonyMode)return;
   const chordLabels=new Set();
   try{
     const doc=new DOMParser().parseFromString(xml,'application/xml');
     doc.querySelectorAll('harmony').forEach(h=>{
       const root=h.querySelector('root-step')?.textContent?.trim()||'';
       if(!/^[A-G]$/.test(root))return;
       const alt=Number(h.querySelector('root-alter')?.textContent||0);
       const name=root+(alt>0?'#':alt<0?'b':'');
       const kind=h.querySelector('kind');
       const label=(kind?.getAttribute('text')||'').trim();
       const mapped={'minor':'m','dominant':'7','major-seventh':'maj7','minor-seventh':'m7','diminished':'dim','half-diminished':'m7b5','diminished-seventh':'dim7'};
       const quality=label||mapped[kind?.textContent?.trim()]||'';
       const bass=h.querySelector('bass'),bassStep=bass?.querySelector('bass-step')?.textContent?.trim()||'';
       const bassAlt=Number(bass?.querySelector('bass-alter')?.textContent||0);
       const slash=/^[A-G]$/.test(bassStep)?'/'+bassStep+(bassAlt>0?'#':bassAlt<0?'b':''):'';
       chordLabels.add(name+quality+slash);
       chordLabels.add(name+label+slash);
       chordLabels.add(name+slash);
       chordLabels.add(name+quality);chordLabels.add(name);
       if(mapped[kind?.textContent?.trim()])chordLabels.add(name+mapped[kind.textContent.trim()]+slash);
     });
   }catch(_e){}
   const clean=v=>String(v||'').replace(/\s+/g,'').replace(/♭/g,'b').replace(/♯/g,'#');
   const paint=()=>{
     if(!box._harmonyMode)return;
     // Target the whole chord-symbol SVG group when OSMD/VexFlow exposes it.
     // Quality fragments (maj7, m7, etc.) are then recolored as well.
     stage.querySelectorAll('svg [class*="chordsymbol"],svg [class*="chord-symbol"],svg [class*="harmony"]').forEach(g=>{
       g.querySelectorAll('text,tspan').forEach(node=>{
         node.style.setProperty('fill','#c81925','important');
         node.style.setProperty('font-style','italic','important');
         node.style.setProperty('font-size','16px','important');
         node.setAttribute('fill','#c81925');
         node.setAttribute('data-tnm-harmony','1');
       });
     });
     // VexFlow may put the root and quality in separate tspan nodes.
     stage.querySelectorAll('svg text').forEach(t=>{
       const whole=clean(t.textContent);
       const pieces=[...t.querySelectorAll('tspan')];
       // Qualities may be split into several tspans (e.g. C + maj + 7).
       // The old single-alternative regex rejected Cmaj7, Cm7, etc.
       const isChordSpelling=/^[A-G](?:#|b)?(?:(?:maj|min|dim|aug|sus|add|m|M|ø|°)?[0-9#b+°ø/()A-G-]*)?$/.test(whole);
       const candidate=isChordSpelling && (chordLabels.has(whole) ||
         (pieces.length>0 && chordLabels.has(clean(pieces[0].textContent))) ||
         [...chordLabels].some(label=>label.length>=2 && (whole.startsWith(label)||whole===label)) ||
         (/^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add|M|[0-9+°ø#b]*)?(?:\/[A-G][#b]?)$/.test(whole)
           && chordLabels.has(whole.split('/')[0])));
       if(!candidate)return;
       [t,...pieces].forEach(node=>{
         node.style.setProperty('fill','#c81925','important');
         node.style.setProperty('font-style','italic','important');
         node.style.setProperty('font-size','16px','important');
         node.setAttribute('fill','#c81925');node.setAttribute('data-tnm-harmony','1');
       });
     });
   };
   paint();
   // Observe childList only: style writes must not recursively trigger the observer.
   const ob=new MutationObserver(()=>{if(box._harmonyMode && stage.isConnected)paint();});
   ob.observe(stage,{subtree:true,childList:true});
   box._harmonyInkObserver=ob;
 }
 async function renderMode(box,mode,d,preserveTransport=false){

   const host=$('.tnm-practice-score .tnm-osmd',box);
   if(!host) throw Error('Không tìm thấy vùng hiển thị bản nhạc.');
   const revision=box._renderRevision=(box._renderRevision||0)+1;
   const transport=preserveTransport?box._scoreTransport:null;
   transport?._tick?.(1.0);
   const stage=document.createElement('div');
   // V7-19: OSMD must measure with the *same CSS and width* as the live staff.
   // The former anonymous absolute stage used different layout rules in
   // fullscreen and often became visible only after the exit resize/reflow.
   stage.className=host.className;
   const liveWidth=Math.max(280,Math.round(host.getBoundingClientRect().width||host.clientWidth||host.parentElement.clientWidth));
   stage.style.cssText='position:absolute!important;visibility:hidden!important;pointer-events:none!important;'
     +'left:0!important;top:0!important;width:'+liveWidth+'px!important;max-width:none!important;'
     +'box-sizing:border-box!important;overflow:visible!important;';
   host.parentElement.appendChild(stage);
   $$('.tnm-hand-tabs button[data-mode]',box).forEach(btn=>{const on=btn.dataset.mode===mode;btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',on?'true':'false');});
   if(!transport)host.innerHTML='<div class="tnm-score-loading">Đang hiển thị bản nhạc…</div>';
   const transpose=Math.max(-12,Math.min(12,Number(box._transposeSemitones)||0));
   const renderKey=String(mode||'both')+'|'+String(transpose)+'|'+String(box._harmonyMode||'off')+'|'+String(box._autoPianoOn?'piano':'');
   box._renderXmlCache=box._renderXmlCache instanceof Map?box._renderXmlCache:new Map();
   let xml=box._renderXmlCache.get(renderKey)||'';
   if(!xml){
     xml=mode==='both'?box._sourceXML:filterMusicXML(box._sourceXML,mode);
     if(transpose)xml=transposeMusicXML(xml,transpose);
     box._renderXmlCache.set(renderKey,xml);
   }
   const showLyrics=box._showLyrics!==false;
   try{
     await loadOSMD();
     if(revision!==box._renderRevision){stage.remove();return;}
     const O=window.opensheetmusicdisplay.OpenSheetMusicDisplay;
     const showMeasureNumbers=String(d?.show_measure_numbers??'0')==='1'||d?.show_measure_numbers===true;
     const options={
       autoResize:true,backend:'svg',drawTitle:false,drawSubtitle:false,drawComposer:false,
       drawLyricist:false,drawPartNames:false,drawMeasureNumbers:showMeasureNumbers,followCursor:false,
       stretchLastSystemLine:false,spacingFactorSoftmaxSpringForce:.88,
       drawingParameters:'default',coloringEnabled:true,drawFingerings:true,
       drawMetronomeMarks:false,newSystemFromXML:false,newPageFromXML:false
     };
     const osmd=new O(stage,options);
     let pianoXml=xml;
     if(box._autoPianoOn&&window.TNMAccompaniment){
       try{const result=window.TNMAccompaniment.generate(xml,{style:d.auto_piano_style,level:d.auto_piano_level,melody:d.auto_piano_melody,left:d.auto_piano_left,form:d.auto_piano_form});pianoXml=result.xml;box._autoPianoWarning=result.warning||'';}
       catch(e){box._autoPianoOn=false;box._autoPianoWarning=e.message;const button=box.querySelector('.tnm-auto-piano-btn');if(button){button.classList.remove('active');button.setAttribute('aria-pressed','false');}alert('Chưa tạo được đệm Piano: '+e.message);}
     }
     const chordXml=(box._harmonyMode&&window.TNMHarmony?.transform)?window.TNMHarmony.transform(pianoXml,box._harmonyMode):pianoXml;
     const displayXml=prepareMusicXMLForDisplay(chordXml,showLyrics,!!box._harmonyMode,box._showNoteNames===true);
     await osmd.load(displayXml);
     if(revision!==box._renderRevision){osmd.setOptions?.({autoResize:false});stage.remove();return;}
     applyCompactScoreSpacing(osmd);
     const firstZoom=Number.isFinite(Number(box._xmlZoom))&&Number(box._xmlZoom)>0?Number(box._xmlZoom):defaultScoreZoom();
     box._xmlZoom=firstZoom;osmd.zoom=firstZoom;
     transport?._tick?.(1.0);
     await osmd.render();
     stage._tnmDisplayXML=displayXml;
     arrangeScoreFingerings(stage);
     installScoreLyricInk(stage,displayXml);cleanCodaDestinationCaption(stage,displayXml);arrangeNavigationDirections(stage);
     // Persist harmony coloring through OSMD's SVG rebuilds (zoom, resize, fullscreen).
     installHarmonyInk(box,stage,displayXml);
     try{box._fingeringObserver?.disconnect();}catch(_e){}
     // V8 stability fix: overlays added/removed by arrangeNavigationDirections()
     // must never trigger another redraw through this MutationObserver.
     // Otherwise the observer repeatedly deletes and recreates the SVG layer,
     // consuming CPU/RAM until iPad Safari may terminate the learning page.
     let fingerRefreshQueued=false;
     const fingerObserverOptions={subtree:true,childList:true};
     const refreshAfterOSMDRedraw=()=>{
       fingerRefreshQueued=false;
       if(!stage.isConnected)return;
       const observer=box._fingeringObserver;
       // Disconnect while our own styling functions mutate the SVG tree.
       observer?.disconnect();
       try{
         arrangeScoreFingerings(stage);
         installScoreLyricInk(stage,displayXml);
         cleanCodaDestinationCaption(stage,displayXml);
         arrangeNavigationDirections(stage);
       }finally{
         if(box._fingeringObserver===observer && stage.isConnected){
           observer.observe(stage,fingerObserverOptions);
         }
       }
     };
     box._fingeringObserver=new MutationObserver(records=>{
       if(fingerRefreshQueued||!stage.isConnected)return;
       // Ignore mutations entirely within the self-managed navigation overlay,
       // and changes that only add/remove that overlay (not OSMD content).
       const externalChange=records.some(record=>{
         if(record.target?.closest?.('.tnm-nav-overlay'))return false;
         const changes=[...record.addedNodes,...record.removedNodes];
         return changes.some(node=>{
           if(node.nodeType===1 && node.classList?.contains('tnm-nav-overlay'))return false;
           return true;
         });
       });
       if(!externalChange)return;
       fingerRefreshQueued=true;
       requestAnimationFrame(refreshAfterOSMDRedraw);
     });
     box._fingeringObserver.observe(stage,fingerObserverOptions);
     if(revision!==box._renderRevision){osmd.setOptions?.({autoResize:false});stage.remove();return;}
     try{box._osmd?.setOptions?.({autoResize:false})}catch(e){}
     stage.className=host.className;stage.style.cssText=host.style.cssText;
     // Remove any staging-only geometry; the swapped stage must be visible in
     // the current fullscreen container before OSMD cursor is recalculated.
     stage.style.removeProperty('visibility');
     stage.style.removeProperty('pointer-events');
     host.replaceWith(stage);
     box._currentRenderKey=renderKey;box._currentXml=xml;
     box._osmd=osmd;box._osmdCursorGroup=NaN;box._scoreNoteMap=[]; box._mode=mode;
     box._tnmSourceToNativeStep=null;box._tnmSourceToNativeRevision=-1;
     box._fsCursorSourceCorrections=new Map();box._scoreCursorRectCache=new Map();box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1;box._scoreMonkeyRectsByStaff={};
     box._displayedXML=displayXml;
     clearFullscreenClickCursor(box);
     const zlabel=$('.xml-zoom',box);if(zlabel)zlabel.textContent=Math.round(firstZoom*100)+'%';
     const score=$('.tnm-practice-score',box),osmdHost=$('.tnm-osmd',box);
     if(score)score.style.position='relative';
     if(osmdHost){osmdHost.style.width='100%';osmdHost.style.maxWidth='100%';osmdHost.style.margin='0 auto';osmdHost.style.display='block';osmdHost.style.overflow='visible';}
     if(!transport)scoreTransportInit(box,displayXml);
     ensureScoreMonkeys(box,Math.max(1,scoreStaffKeys(box).length));
     try{box._osmd.cursor.show();cursorUpdate(box._osmd.cursor);}catch(e){}
     const commitScoreLayout=()=>{
       if(revision!==box._renderRevision||!stage.isConnected)return;
       box._scoreCursorRectCache=new Map();
       box._scoreMeasureHits=null;box._scorePointHits=null;box._scorePointHitSize=null;
       box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1;
       buildScoreNoteMap(box);buildScoreActivityCache(box);
       const gi=box._scoreTransport?.actualGroup||0,g=box._scoreTransport?.groups?.[gi];
       box._osmdCursorGroup=NaN;
       syncCursorToEvent(box,g?.sourceGroupIndex??gi);updateVisualCursor(box,gi);
       setupScoreMeasurePointer(box);paintScoreLoopMarkers(box);
       box._syncModeIconStates?.();
     };
     requestAnimationFrame(async()=>{
       if(revision!==box._renderRevision||!stage.isConnected)return;
       try{
         // Fullscreen CSS can modify the width AFTER inserting the new SVG.
         // Re-render only when the measured width truly changed; otherwise
         // update immediately instead of waiting for an exit/resize event.
         const committedWidth=Math.round(stage.getBoundingClientRect().width||stage.clientWidth);
         if(Math.abs(committedWidth-liveWidth)>3){
           osmd.zoom=box._xmlZoom||firstZoom;
           await osmd.render();
           if(revision!==box._renderRevision)return;
           arrangeScoreFingerings(stage);
           installScoreLyricInk(stage,displayXml);cleanCodaDestinationCaption(stage,displayXml);arrangeNavigationDirections(stage);
         }
       }catch(e){console.warn('MusicXML fullscreen layout:',e);}
       commitScoreLayout();
       requestAnimationFrame(commitScoreLayout);
     });
   }catch(e){
     stage.remove();
     if(revision!==box._renderRevision)return;
     if(!transport)host.innerHTML='<div class="tnm-score-error">'+esc(e.message||'Không thể hiển thị bản nhạc.')+'</div>';
     throw e;
   }
 }
 function transposeMusicXML(source,semitones){
   semitones=Math.max(-12,Math.min(12,Math.trunc(Number(semitones)||0)));
   if(!semitones)return source;
   const doc=new DOMParser().parseFromString(source,'application/xml');
   if(doc.querySelector('parsererror'))throw Error('Không đọc được MusicXML để transpose.');

   const stepToPc={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
   const sharpNames=[['C',0],['C',1],['D',0],['D',1],['E',0],['F',0],['F',1],['G',0],['G',1],['A',0],['A',1],['B',0]];
   const flatNames=[['C',0],['D',-1],['D',0],['E',-1],['E',0],['F',0],['G',-1],['G',0],['A',-1],['A',0],['B',-1],['B',0]];
   const normPc=n=>((Number(n)%12)+12)%12;

   // First transpose written key signatures. Their new sign also guides
   // enharmonic spelling for notes and harmony symbols.
   let firstTargetFifths=null;
   doc.querySelectorAll('key > fifths').forEach(f=>{
     const old=Number(f.textContent||0);
     const tonic=normPc(7*old),nt=normPc(tonic+semitones);
     const candidates=[];
     for(let n=-7;n<=7;n++)if(normPc(7*n)===nt)candidates.push(n);
     if(candidates.length){
       const next=candidates.sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
       f.textContent=String(next);
       if(firstTargetFifths===null)firstTargetFifths=next;
     }
   });
   const globalPreferFlat=firstTargetFifths!==null?firstTargetFifths<0:semitones<0;
   const nameFor=(pc,preferFlat)=>(preferFlat?flatNames:sharpNames)[normPc(pc)];

   doc.querySelectorAll('note').forEach(note=>{
     if(note.querySelector('rest')||note.querySelector('unpitched'))return;
     const pitch=note.querySelector('pitch');if(!pitch)return;
     const st=pitch.querySelector('step'),oc=pitch.querySelector('octave');if(!st||!oc)return;
     const oldAlt=Number(pitch.querySelector('alter')?.textContent||0);
     const midi=(Number(oc.textContent)+1)*12+(stepToPc[st.textContent.trim()]??0)+oldAlt+semitones;
     const pc=normPc(midi),octave=Math.floor(midi/12)-1;
     const [ns,na]=nameFor(pc,globalPreferFlat||oldAlt<0);
     st.textContent=ns;oc.textContent=String(octave);
     let ae=pitch.querySelector('alter');
     if(na){
       if(!ae){ae=doc.createElement('alter');pitch.insertBefore(ae,oc);}
       ae.textContent=String(na);
     }else if(ae)ae.remove();
     note.querySelectorAll('accidental').forEach(x=>x.remove());
   });

   // MusicXML harmony is separate from <note><pitch>. Transpose chord roots
   // and slash-bass notes by the exact same semitone amount as the score.
   const transposeHarmonyPitch=(parent,stepTag,alterTag)=>{
     if(!parent)return;
     const st=parent.querySelector(stepTag);if(!st)return;
     const ae=parent.querySelector(alterTag);
     const oldAlt=Number(ae?.textContent||0);
     const pc=(stepToPc[(st.textContent||'').trim()]??0)+oldAlt+semitones;
     const [ns,na]=nameFor(pc,globalPreferFlat||oldAlt<0);
     st.textContent=ns;
     if(na){
       let a=ae;
       if(!a){
         a=doc.createElement(alterTag);
         parent.insertBefore(a,st.nextSibling);
       }
       a.textContent=String(na);
     }else if(ae)ae.remove();
   };
   doc.querySelectorAll('harmony').forEach(h=>{
     transposeHarmonyPitch(h.querySelector('root'),'root-step','root-alter');
     transposeHarmonyPitch(h.querySelector('bass'),'bass-step','bass-alter');
   });

   return new XMLSerializer().serializeToString(doc);
 }
 function filterMusicXML(source,mode){
   if(mode==='both')return source;
   const doc=new DOMParser().parseFromString(source,'application/xml');
   if(doc.querySelector('parsererror'))throw Error('Không đọc được MusicXML.');
   const score=doc.documentElement;
   const parts=[...score.children].filter(n=>n.localName==='part');
   // MusicXML may represent two hands as two staves of one part OR as
   // two independent one-staff parts. Select by score-wide staff order.
   const lanes=[];
   for(const part of parts){
     const nums=new Set();
     part.querySelectorAll('attributes > staves').forEach(n=>{const count=Number(n.textContent);if(count>0&&count<=16)for(let i=1;i<=count;i++)nums.add(i)});
     part.querySelectorAll('note > staff').forEach(n=>{const k=Number(n.textContent);if(k>0)nums.add(k)});
     part.querySelectorAll('attributes > clef[number]').forEach(n=>{const k=Number(n.getAttribute('number'));if(k>0)nums.add(k)});
     if(!nums.size)nums.add(1);
     [...nums].sort((x,y)=>x-y).forEach(staff=>lanes.push({part,staff}));
   }
   const chosen=lanes[mode==='left'&&lanes.length>1?1:0];
   if(!chosen)return source;
   for(const part of parts){
     if(part!==chosen.part){part.remove();continue;}
     const wanted=String(chosen.staff);
     part.querySelectorAll(':scope > measure').forEach(measure=>{
       [...measure.querySelectorAll(':scope > note')].forEach(n=>{
         const st=n.querySelector(':scope > staff');
         const number=st?st.textContent.trim():'1';
         if(number!==wanted)n.remove();
         else if(st)st.textContent='1';
       });
       // Normalize the retained clef to staff 1; preserve its original shape.
       measure.querySelectorAll('attributes').forEach(attrs=>{
         const staves=attrs.querySelector(':scope > staves');if(staves)staves.textContent='1';
         const clefs=[...attrs.querySelectorAll(':scope > clef')];
         clefs.forEach(c=>{if((c.getAttribute('number')||'1')!==wanted)c.remove();else c.setAttribute('number','1')});
         attrs.querySelectorAll(':scope > staff-details').forEach(n=>{if((n.getAttribute('print-object')||'yes')==='no')n.remove();else n.setAttribute('number','1')});
       });
     });
   }
   // Remove unused part-list entries, keeping the score-partwise valid.
   const partList=score.querySelector(':scope > part-list');
   if(partList){
     const remaining=new Set([...score.children].filter(x=>x.localName==='part').map(x=>x.getAttribute('id')));
     partList.querySelectorAll(':scope > score-part').forEach(x=>{if(!remaining.has(x.getAttribute('id')))x.remove()});
   }
   return new XMLSerializer().serializeToString(doc);
 }
 function defaultScoreZoom(){
   const vw=Math.max(window.innerWidth||0,document.documentElement?.clientWidth||0);
   return vw<=700 ? .40 : (vw<=1180 ? .55 : .90);
 }
 async function fitScore(box){
   const osmd=box._osmd, score=$('.tnm-practice-score',box);
   if(!osmd||!score)return;
   await new Promise(r=>requestAnimationFrame(r));
   // Điện thoại <= 700px: 40% | Tablet/iPad <= 1180px: 55% | PC/Laptop: 90%.
   let z=defaultScoreZoom();
   box._xmlZoom=z; osmd.zoom=z; box._scoreCursorRectCache=new Map();box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1; await osmd.render();
   const zlabel=$('.xml-zoom',box);
   if(zlabel) zlabel.textContent=Math.round(z*100)+'%';
   const osmdHost=$('.tnm-osmd',score);
   if(osmdHost){
     osmdHost.style.width='100%';
     osmdHost.style.maxWidth='100%';
     osmdHost.style.margin='0 auto';
     osmdHost.style.display='block';
     osmdHost.style.overflow='visible';
     osmdHost.querySelectorAll('svg').forEach(svg=>{svg.style.display='block';svg.style.margin='0 auto';svg.style.maxWidth='100%';});
   }
   score.style.position='relative';
   score._pinScoreViewTools?.();
   box._scoreMeasureHits=null;box._scoreMeasureHitSize=null;box._scorePointHits=null;box._scorePointHitSize=null;prepareScoreMeasureHitMap(box);refreshScoreFollowersAfterLayout(box);
}
 function showCursor(box,start){
   const c=box._osmd?.cursor; if(!c)return;
   try{c.show(); if(start)c.start(); else c.reset();}catch(e){}
 }




 function fracValue(v){
   if(v==null)return null;
   if(typeof v==='number'&&Number.isFinite(v))return v;
   if(typeof v.RealValue==='number')return v.RealValue;
   if(typeof v.realValue==='number')return v.realValue;
   const n=Number(v);return Number.isFinite(n)?n:null;
 }
 function cursorUpdate(c){
   if(!c)return;
   try{c.update();return;}catch(e){}
   try{c.show();}catch(e){}
 }
 function cursorReset(c){
   if(!c)return;
   try{c.reset();cursorUpdate(c);return;}catch(e){}
 }
 function cursorStop(c){try{c?.stop?.();}catch(e){}}
 function cursorNext(c){try{c?.next?.();cursorUpdate(c);return true;}catch(e){return false}}
 function cursorPrev(c){try{c?.previous?.();cursorUpdate(c);return true;}catch(e){return false}}

 /* Parse the actual MusicXML currently displayed. This creates a lightweight
    score clock and WebAudio instrument; MP3 is never used by section 03. */
 function parseScoreEvents(xml){
   const doc=new DOMParser().parseFromString(xml,'application/xml');
   if(doc.querySelector('parsererror'))throw Error('Không đọc được MusicXML.');
   const divByPart=[], parts=[...doc.querySelectorAll('score-partwise > part')];
   const raw=[], rests=[], timeline=[];
   const measuresByPart=parts.map(p=>[...p.querySelectorAll(':scope > measure')]);
   const measureCount=Math.max(0,...measuresByPart.map(a=>a.length));
   let globalMeasureStart=0;
   const pitchPc={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
   // V10.3: sắc thái (dynamics, hairpin), dấu nhấn/ngắt (articulation), fermata, nốt hoa mỹ, rải hợp âm, trill/mordent như phần mềm soạn nhạc.
   const DYN={pppp:16,ppp:26,pp:38,p:50,mp:64,mf:80,f:96,ff:112,fff:124,ffff:127,sf:100,sfz:104,sfp:100,fp:96,fz:104,rfz:104,rf:100};
   const dynMarks=parts.map(()=>[]),wedges=parts.map(()=>[]),openWedge=parts.map(()=>null);

   for(let mi=0;mi<measureCount;mi++){
     let measureDurQ=.25;
     parts.forEach((part,pi)=>{
       const measure=measuresByPart[pi][mi];if(!measure)return;
       let divisions=divByPart[pi]||1;
       const divNode=measure.querySelector(':scope > attributes > divisions');
       if(divNode)divisions=Math.max(1,Number(divNode.textContent)||1);
       divByPart[pi]=divisions;

       let pos=0,lastNoteStart=0,arpIdx=-1,graceRun=[];
       [...measure.children].forEach(el=>{
         if(el.tagName==='backup'){
           pos=Math.max(0,pos-(Number(el.querySelector(':scope > duration')?.textContent)||0));
           return;
         }
         if(el.tagName==='forward'){
           const fd=Number(el.querySelector(':scope > duration')?.textContent)||0;
           pos+=fd;measureDurQ=Math.max(measureDurQ,pos/divisions);
           return;
         }
         if(el.tagName==='direction'){
           const dt=globalMeasureStart+pos/divisions;
           el.querySelectorAll('direction-type > dynamics > *').forEach(d=>{
             const name=d.tagName.toLowerCase();
             if(DYN[name]!=null)dynMarks[pi].push({t:dt,vel:DYN[name],spot:/^(sf|sfz|fz|rfz|rf|sfp)$/.test(name),to:name==='fp'?50:(name==='sfp'?50:null)});
           });
           el.querySelectorAll('direction-type > wedge').forEach(w=>{
             const ty=String(w.getAttribute('type')||'');
             if(ty==='crescendo'||ty==='diminuendo'){openWedge[pi]={t0:dt,type:ty};}
             else if(ty==='stop'&&openWedge[pi]){wedges[pi].push({t0:openWedge[pi].t0,t1:Math.max(dt,openWedge[pi].t0+.01),type:openWedge[pi].type});openWedge[pi]=null;}
           });
           const sd=el.querySelector(':scope > sound[dynamics]');
           if(sd&&!el.querySelector('direction-type > dynamics')){const pct=Number(sd.getAttribute('dynamics'));if(pct>0)dynMarks[pi].push({t:dt,vel:Math.max(12,Math.min(127,Math.round(90*pct/100))),spot:false});}
           return;
         }
         if(el.tagName!=='note')return;

         const durDiv=Number(el.querySelector(':scope > duration')?.textContent)||0;
         const chord=!!el.querySelector(':scope > chord');
         const startDiv=chord?lastNoteStart:pos;
         const tq=globalMeasureStart+(startDiv/divisions);
         const dq=Math.max(.0001,durDiv/divisions);
         const staff=Math.max(0,(Number(el.querySelector(':scope > staff')?.textContent)||1)-1);
         const voice=String(el.querySelector(':scope > voice')?.textContent||'1');
         const rest=!!el.querySelector(':scope > rest');
         timeline.push({t:tq,d:dq,part:pi,staff,voice,measure:mi,rest});

         if(rest){
           rests.push({part:pi,staff,voice,t:tq,d:dq,measure:mi});
         }else{
           const pitch=el.querySelector(':scope > pitch');
           const step=pitch?.querySelector(':scope > step')?.textContent?.trim();
           const alter=Number(pitch?.querySelector(':scope > alter')?.textContent)||0;
           const octave=Number(pitch?.querySelector(':scope > octave')?.textContent);
           if(step&&Number.isFinite(octave)){
             const midi=(pitchPc[step]??0)+alter+12*(octave+1);
             const velocity=Number(el.querySelector(':scope > velocity')?.textContent)||78;
             const tieStart=!!el.querySelector(':scope > tie[type="start"],:scope > notations tied[type="start"]');
             const tieStop=!!el.querySelector(':scope > tie[type="stop"],:scope > notations tied[type="stop"]');
             const isGrace=!!el.querySelector(':scope > grace');
             const art=el.querySelector(':scope > notations > articulations'),orn=el.querySelector(':scope > notations > ornaments');
             const has=(root,n)=>!!(root&&root.querySelector(':scope > '+n));
             let gate=1,boost=0;
             if(has(art,'staccatissimo')){gate=.3}else if(has(art,'staccato')){gate=.5}
             if(has(art,'detached-legato')){gate=Math.min(gate,.72)}
             if(has(art,'accent'))boost+=14;
             if(has(art,'strong-accent')){boost+=24;gate=Math.min(gate,.82)}
             if(el.querySelector(':scope > notations > fermata'))gate=Math.max(gate,1.85);
             const noteDyn=Number(el.getAttribute('dynamics'));
             const ev0={t:tq,d:dq,midi,velocity,part:pi,staff,voice,measure:mi,tieStart,tieStop,gate,boost};
             if(Number.isFinite(noteDyn)&&noteDyn>0)ev0.fixedVel=Math.max(12,Math.min(127,Math.round(90*noteDyn/100)));
             if(chord){arpIdx+=1}else{arpIdx=0}
             // Mọi hiệu ứng chỉ thay đổi ÂM THANH (ev.seq); thời điểm/nhóm nốt vẫn như bản nhạc để con trỏ chạy đúng.
             const seq=[];const q8=.125;
             if(el.querySelector(':scope > notations > arpeggiate')&&arpIdx>0){seq.push({dt:arpIdx*.04,d:Math.max(.05,dq-arpIdx*.04),midi,gate:ev0.gate});}
             if(isGrace){graceRun.push({midi,velocity});}
             else{
               if(has(orn,'trill-mark')&&dq>=.5&&!tieStop){
                 const n=Math.max(2,Math.floor(dq/q8));
                 for(let k=0;k<n;k++){const lastN=k===n-1;seq.push({dt:k*q8,d:lastN?Math.max(q8,dq-k*q8):q8,midi:midi+(k%2?2:0),gate:1});}
               }else if((has(orn,'mordent')||has(orn,'inverted-mordent'))&&dq>=.25&&!tieStop){
                 const up=has(orn,'inverted-mordent');
                 seq.push({dt:0,d:q8,midi,gate:1},{dt:q8,d:q8,midi:midi+(up?2:-2),gate:1},{dt:2*q8,d:Math.max(q8,dq-2*q8),midi,gate:ev0.gate});
               }else if(has(orn,'turn')&&dq>=.5&&!tieStop){
                 seq.push({dt:0,d:q8,midi:midi+2,gate:1},{dt:q8,d:q8,midi,gate:1},{dt:2*q8,d:q8,midi:midi-2,gate:1},{dt:3*q8,d:Math.max(q8,dq-3*q8),midi,gate:ev0.gate});
               }
               if(graceRun.length&&!chord){
                 const n=graceRun.length;
                 const pre=graceRun.map((g,i)=>({dt:-(n-i)*.0625,d:.0625,midi:g.midi,gate:1}));
                 if(!seq.length)seq.push({dt:0,d:dq,midi,gate:ev0.gate});
                 seq.unshift(...pre);graceRun=[];
               }
               if(seq.length&&!(seq.length===1&&seq[0].dt>0&&arpIdx===0))ev0.seq=seq;
               raw.push(ev0);
             }
           }
         }
         lastNoteStart=startDiv;
         if(!chord)pos+=durDiv;
         measureDurQ=Math.max(measureDurQ,pos/divisions,(startDiv+durDiv)/divisions);
       });
     });
     globalMeasureStart+=Math.max(.25,measureDurQ);
   }

   raw.sort((a,b)=>a.t-b.t||a.part-b.part||a.staff-b.staff||String(a.voice).localeCompare(String(b.voice))||a.midi-b.midi);
   const events=[], openTies=new Map();
   raw.forEach(ev=>{
     const key=[ev.part,ev.staff,ev.voice,ev.midi].join(':');
     const prior=openTies.get(key);
     if(ev.tieStop&&prior){
       // A continuation of a tie extends the original attack. It must never
       // retrigger at the next bar line.
       prior.d=Math.max(prior.d,(ev.t+ev.d)-prior.t);
       prior.tied=true;
       if(ev.tieStart)openTies.set(key,prior);else openTies.delete(key);
       return;
     }
     const out={...ev};
     delete out.tieStart;delete out.tieStop;
     events.push(out);
     if(ev.tieStart)openTies.set(key,out);
     else if(ev.tieStop)openTies.delete(key);
   });

   // Gán độ mạnh theo sắc thái (dynamics + crescendo/diminuendo) cho từng nốt
   const anyMarks=dynMarks.find(a=>a.length)||[],anyWedges=wedges.find(a=>a.length)||[];
   events.forEach(ev=>{
     const marks=dynMarks[ev.part]&&dynMarks[ev.part].length?dynMarks[ev.part]:anyMarks;
     const wds=dynMarks[ev.part]&&dynMarks[ev.part].length?wedges[ev.part]:anyWedges;
     let base=80,spot=0,last=null;
     for(const m of marks){if(m.t<=ev.t+1e-6){last=m}else break;}
     if(last){base=last.vel;if(last.spot&&Math.abs(last.t-ev.t)<1e-3)spot=14;else if(last.to!=null&&ev.t>last.t+.2)base=last.to;if(last.spot&&!(Math.abs(last.t-ev.t)<1e-3))base=Math.min(base,96);}
     let v=base;
     const w=wds.find(x=>ev.t>=x.t0-1e-6&&ev.t<x.t1);
     if(w){
       const next=marks.find(m=>m.t>=w.t1-.25);
       const target=next?next.vel:(w.type==='crescendo'?Math.min(127,base+30):Math.max(16,base-30));
       v=base+(target-base)*Math.max(0,Math.min(1,(ev.t-w.t0)/(w.t1-w.t0)));
     }
     if(ev.fixedVel)v=ev.fixedVel;
     ev.velocity=Math.max(14,Math.min(127,Math.round(v+(ev.boost||0)+spot)));
     delete ev.fixedVel;
   });
   timeline.sort((a,b)=>a.t-b.t||a.part-b.part||a.staff-b.staff);
   return {events,duration:globalMeasureStart,rests,timeline};
 }
 function midiFreq(n){return 440*Math.pow(2,(n-69)/12)}
 function createScoreAudio(){
   if(window.TNMPianoAudio?.getAudioState){
     const s=window.TNMPianoAudio.getAudioState();
     return {shared:true,ctx:s.ctx};
   }
   const AC=window.AudioContext||window.webkitAudioContext;
   if(!AC)return null;
   const ctx=new AC({latencyHint:'interactive'});
   return {ctx,shared:false};
 }
 function noteOn(audio,ev,when,tempo){
   if(!audio||!ev)return;
   const dur=Math.max(.05,(Number(ev.d)||.25)*(Number(ev.gate)>0?Number(ev.gate):1)*60/Math.max(20,tempo));
   const velocity=Math.max(.14,Math.min(1,(Number(ev.velocity)||82)/127));
   if(window.TNMPianoAudio?.noteAt){
     return window.TNMPianoAudio.noteAt(Number(ev.midi),when,dur,velocity);
   }
   const ctx=audio.ctx;if(!ctx)return;
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   const osc=ctx.createOscillator(), harm=ctx.createOscillator(), gain=ctx.createGain();
   const now=Math.max(ctx.currentTime,when);
   osc.type='triangle';harm.type='sine';
   osc.frequency.value=midiFreq(ev.midi);harm.frequency.value=midiFreq(ev.midi)*2;
   gain.gain.setValueAtTime(.0001,now);
   gain.gain.exponentialRampToValueAtTime(Math.max(.025,velocity*.20),now+.008);
   gain.gain.exponentialRampToValueAtTime(.0001,now+dur+.18);
   osc.connect(gain);harm.connect(gain);gain.connect(ctx.destination);
   osc.start(now);harm.start(now);osc.stop(now+dur+.25);harm.stop(now+dur+.25);
 }
 function stopScoreAudio(box){
   if(window.TNMPianoAudio?.stopAll){try{window.TNMPianoAudio.stopAll(.055)}catch(e){}}
   const a=box._scoreAudio;
   if(a?.master){try{a.master.gain.cancelScheduledValues(a.ctx.currentTime);a.master.gain.setTargetAtTime(.0001,a.ctx.currentTime,.012);setTimeout(()=>{try{a.master.gain.setValueAtTime(.18,a.ctx.currentTime)}catch(e){}},60);}catch(e){}}
 }
 function getMusicXMLTempo(xml){
   try{
     const doc=new DOMParser().parseFromString(xml,'application/xml'), vals=[];
     doc.querySelectorAll('sound[tempo]').forEach(n=>vals.push(Number(n.getAttribute('tempo'))));
     doc.querySelectorAll('direction-type metronome').forEach(n=>{
       const v=Number(n.querySelector('per-minute')?.textContent);
       if(Number.isFinite(v)&&v>0)vals.push(v);
     });
     return vals.find(v=>Number.isFinite(v)&&v>0)||null;
   }catch(e){return null;}
 }
function paintXmlTempoTrack(tempo){
   if(!tempo)return;
   const min=Number(tempo.min||30),max=Number(tempo.max||300),value=Number(tempo.value||min);
   const pct=Math.max(0,Math.min(100,((value-min)/Math.max(1,max-min))*100));
   tempo.style.setProperty('--tnm-tempo-pct',pct.toFixed(3)+'%');
}
function applyXmlTempoControl(box,lessonTempo){
   const tempo=$('.tempo',box), bpm=$('.bpm',box);
   const standard=Math.max(30,Math.min(300,Math.round(Number(lessonTempo)||60)));
   box._lessonTempo=standard;
   if(!tempo)return standard;
   tempo.min='30';tempo.max='300';tempo.step='1';tempo.value=String(standard);
   paintXmlTempoTrack(tempo);
   if(bpm)bpm.textContent=standard+' BPM';
   const small=tempo.parentElement?.querySelector('small');
   if(small)small.textContent='Tempo mặc định: '+standard+' BPM';
   return standard;
}
function getXmlTimeSignature(xml){
   try{
     const doc=new DOMParser().parseFromString(xml||'','application/xml');
     const ts=doc.querySelector('attributes time');
     const beats=Number(ts?.querySelector('beats')?.textContent||4);
     const beatType=Number(ts?.querySelector('beat-type')?.textContent||4);
     return {beats:Math.max(1,beats),beatType:Math.max(1,beatType)};
   }catch(e){return {beats:4,beatType:4}}
 }
 function getXmlTimeSignatureMap(xml){
   try{
     const doc=new DOMParser().parseFromString(xml||'','application/xml');
     const part=doc.querySelector('score-partwise > part');
     if(!part)return [];
     let current={beats:4,beatType:4};
     return [...part.querySelectorAll(':scope > measure')].map(m=>{
       const t=m.querySelector(':scope > attributes > time');
       if(t){
         const beats=Number(t.querySelector(':scope > beats')?.textContent||current.beats||4);
         const beatType=Number(t.querySelector(':scope > beat-type')?.textContent||current.beatType||4);
         current={beats:Math.max(1,beats),beatType:Math.max(1,beatType)};
       }
       return {...current};
     });
   }catch(e){return []}
 }
 function metronomeBeatSecondsForSignature(ts,bpm){
   ts=ts||{beats:4,beatType:4};
   return (60/Math.max(20,Number(bpm)||60))*(4/Math.max(1,Number(ts.beatType)||4));
 }
 function getActiveMetronomeTimeSignature(box){
   const st=box?._scoreTransport,groups=st?.groups||[];
   const gi=Math.max(0,Math.min(groups.length-1,Number.isFinite(st?.actualGroup)?st.actualGroup:(Number.isFinite(st?.currentGroup)?st.currentGroup:0)));
   const measure=Number(groups[gi]?.measure||0);
   return box?._timeSignatureMap?.[measure]||box?._timeSignature||{beats:4,beatType:4};
 }
 const tnmCountBuffers=new Map();
 const tnmFrontScript=document.currentScript?.src||[...document.scripts].map(s=>s.src||'').find(s=>/\/assets\/front\.js(?:\?|$)/.test(s))||'';
 const tnmCountBase=tnmFrontScript?new URL('count-in-v58/',tnmFrontScript).href:'assets/count-in-v58/';
 function tnmDecodeAudio(ac,ab){
   // Safari/iPhone cũ chỉ hỗ trợ dạng callback; dạng Promise có thể trả về undefined.
   return new Promise((res,rej)=>{let done=false;const ok=b=>{if(!done&&b){done=true;res(b)}},bad=e=>{if(!done){done=true;rej(e||Error('decode'))}};
     try{const p=ac.decodeAudioData(ab,ok,bad);if(p&&typeof p.then==='function')p.then(ok,bad);}catch(e){bad(e)}});
 }
 async function warmCountInNumbers(box){
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;if(!ac)return;
   try{if(window.HNCount&&await window.HNCount.load(ac,'basic'))return;}catch(_e){}
   await Promise.all([90,170,280,420,'and','and-fast'].map(async ms=>{
     if(tnmCountBuffers.has(ms))return tnmCountBuffers.get(ms);
     const job=fetch(tnmCountBase+(ms==='and'?'count-and.wav':ms==='and-fast'?'count-and-fast.wav':'count-'+ms+'.wav'),{cache:'force-cache'}).then(r=>{
       if(!r.ok)throw Error('count-in '+r.status);return r.arrayBuffer();
     }).then(ab=>tnmDecodeAudio(ac,ab)).then(buffer=>{tnmCountBuffers.set(ms,buffer);return buffer}).catch(()=>{tnmCountBuffers.delete(ms);return null});
     tnmCountBuffers.set(ms,job);return job;
   }));
 }
 function scheduleCountInNumber(box,when,beatNumber,beatSeconds=.5,deadline=Infinity){
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box?._scoreAudio?.ctx;if(!ac)return;
   const hc=window.HNCount;
   if(hc&&hc.ready(ac)){
     const slot=Math.min(.86*beatSeconds,deadline-when-.012);
     if(slot<.07)return;
     const r=hc.say(ac,ac.destination,when,String(Math.max(1,Math.min(16,Math.round(beatNumber)))),slot,{gain:tnmMixerLevel(box,'tempo',.75)*1.05});
     if(r){box._countSources=(box._countSources||[]).filter(v=>v.end>ac.currentTime);box._countSources.push({at:when,end:r.end,nodes:[r.src]});return;}
   }
   const available=Math.min(.73*beatSeconds,deadline-when-.012,.32);
   if(available<.045)return;
   const ms=[90,170,280,420].find(n=>n/1000>=available-1e-7)||420;
   const buffer=tnmCountBuffers.get(ms);
   // A failed sample load leaves the precise wooden cue; never queue OS speech.
   if(!buffer||typeof buffer.getChannelData!=='function')return;
   const src=ac.createBufferSource(),gain=ac.createGain();src.buffer=buffer;
   const length=ms/1000,rate=Math.max(1,length/available),duration=length/rate;
   src.playbackRate.setValueAtTime(rate,when);
   gain.gain.setValueAtTime(tnmMixerLevel(box,'tempo',.75)*.92,when);
   gain.gain.setValueAtTime(tnmMixerLevel(box,'tempo',.75)*.92,when+Math.max(0,duration-.006));
   gain.gain.linearRampToValueAtTime(0,when+duration);
   const presence=ac.createBiquadFilter();presence.type='highpass';presence.frequency.value=105;
   src.connect(presence);presence.connect(gain);gain.connect(ac.destination);
   src.start(when,(Math.max(1,Math.min(16,Math.round(beatNumber)))-1)*.5,length);
   src.stop(when+duration);
   box._countSources=(box._countSources||[]).filter(v=>v.end>ac.currentTime);
   box._countSources.push({at:when,end:when+duration,nodes:[src]});
 }


 function scheduleCountInAnd(box,when,stepSeconds=.25,deadline=Infinity){
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box?._scoreAudio?.ctx;
   if(!ac)return;
   const hc=window.HNCount;
   if(hc&&hc.ready(ac)){
     const slot=Math.min(stepSeconds*.92,deadline-when-.008);
     if(slot<.07)return;
     const r=hc.say(ac,ac.destination,when,'and',slot,{gain:tnmMixerLevel(box,'tempo',.75)*.9});
     if(r){box._countSources=(box._countSources||[]).filter(v=>v.end>ac.currentTime);box._countSources.push({at:when,end:r.end,nodes:[r.src]});return;}
   }
   const available=Math.min(stepSeconds*.88,deadline-when-.008,.26);
   if(available<.055)return;
   // Use a separately mastered short utterance for quick eighth-note counts.
   // Avoid changing playbackRate unless the available subdivision is exceptionally short.
   const key=available<.205?'and-fast':'and';
   const buffer=tnmCountBuffers.get(key);
   if(!buffer||typeof buffer.getChannelData!=='function')return;
   const src=ac.createBufferSource(),gain=ac.createGain(),filter=ac.createBiquadFilter();
   src.buffer=buffer;filter.type='highpass';filter.frequency.value=105;
   const duration=Math.min(buffer.duration,available);
   src.playbackRate.setValueAtTime(Math.max(1,buffer.duration/duration),when);
   const vol=tnmMixerLevel(box,'tempo',.75)*.83;
   gain.gain.setValueAtTime(vol,when);
   gain.gain.setValueAtTime(vol,when+Math.max(0,duration-.012));
   gain.gain.linearRampToValueAtTime(0,when+duration);
   src.connect(filter);filter.connect(gain);gain.connect(ac.destination);
   src.start(when);src.stop(when+duration);
   box._countSources=(box._countSources||[]).filter(v=>v.end>ac.currentTime);
   box._countSources.push({at:when,end:when+duration,nodes:[src]});
 }

 function getTwoBarCountGrid(ts,unitSec){
   if(window.HNCount&&window.HNCount.plan)return window.HNCount.plan(ts?.beats,ts?.beatType,unitSec);
   const beats=Math.max(1,Math.min(16,Number(ts?.beats)||4));
   const denominator=Math.max(1,Number(ts?.beatType)||4);
   // Grid is in written beat units: an eighth-notated measure has 6 slots in 6/8.
   // Quarter-note count on bar one, eighth-note subdivisions on bar two.
   const quarterStep=Math.max(.25,denominator/4);
   const eighthStep=Math.max(.125,denominator/8);
   const hits=[];
   let number=0;
   for(let offset=0;offset<beats-1e-7;offset+=quarterStep){
     hits.push({offset,number:++number,accent:offset===0,subdivision:false});
   }
   number=0;
   for(let offset=0;offset<beats-1e-7;offset+=eighthStep){
     const isDownbeat=Math.abs(offset/quarterStep-Math.round(offset/quarterStep))<1e-6;
     hits.push({offset:beats+offset,number:isDownbeat?++number:null,accent:offset===0,subdivision:!isDownbeat});
   }
   return {beats,hits};
 }

 function getMetronomeBeatSeconds(box,bpm){
   return metronomeBeatSecondsForSignature(box._timeSignature||{beats:4,beatType:4},bpm);
 }
 function getCountInBeats(box){
   const ts=box._timeSignature||{beats:4,beatType:4};
   // Count one complete written measure so the spoken numbers match the score's meter:
   // 3/4 -> 1..3, 4/4 -> 1..4, 6/8 -> 1..6, etc.
   return Math.max(1,Math.min(16,Number(ts.beats)||4));
 }
 function getPickupCountInfo(box){
   const ts=box?._timeSignature||{beats:4,beatType:4};
   const beats=Math.max(1,Math.min(16,Number(ts.beats)||4));
   const beatType=Math.max(1,Number(ts.beatType)||4);
   const unitQuarter=4/beatType;
   const xml=String(box?._currentXml||'');
   const none={isPickup:false,pickupBeats:0,preBeats:0,startPosition:0,startBeat:1};
   if(!xml)return none;
   try{
     const doc=new DOMParser().parseFromString(xml,'application/xml');
     const measure=doc.querySelector('score-partwise > part > measure');
     if(!measure)return none;
     let divisions=Math.max(1,Number(measure.querySelector(':scope > attributes > divisions')?.textContent)||1);
     let pos=0,maxPos=0,lastStart=0;
     [...measure.children].forEach(el=>{
       if(el.tagName==='attributes'){
         const d=Number(el.querySelector(':scope > divisions')?.textContent);if(d>0)divisions=d;
         return;
       }
       if(el.tagName==='backup'){
         pos=Math.max(0,pos-(Number(el.querySelector(':scope > duration')?.textContent)||0));return;
       }
       if(el.tagName==='forward'){
         pos+=Number(el.querySelector(':scope > duration')?.textContent)||0;maxPos=Math.max(maxPos,pos);return;
       }
       if(el.tagName!=='note')return;
       const dur=Number(el.querySelector(':scope > duration')?.textContent)||0;
       const chord=!!el.querySelector(':scope > chord');
       const start=chord?lastStart:pos;
       maxPos=Math.max(maxPos,start+dur);
       if(!chord){lastStart=start;pos+=dur;maxPos=Math.max(maxPos,pos);}
     });
     const actualQuarter=maxPos/divisions;
     const fullQuarter=beats*unitQuarter;
     const implicit=String(measure.getAttribute('implicit')||'').toLowerCase()==='yes';
     // Chỉ coi là ô lấy đà khi ô đầu ngắn hơn một ô nhịp thật sự.
     if(!(actualQuarter>0) || (!implicit && actualQuarter>=fullQuarter-.06))return none;
     const pickupBeats=Math.max(.001,Math.min(beats,actualQuarter/unitQuarter));
     const preBeats=Math.max(0,Math.min(beats-0.001,beats-pickupBeats));
     return {isPickup:true,pickupBeats,preBeats,startPosition:preBeats,startBeat:(Math.floor(preBeats+1e-6)%beats)+1};
   }catch(_e){return none}
 }
 function getCountInPlan(box){
   const ts=box?._timeSignature||{beats:4,beatType:4};
   const grid=getTwoBarCountGrid(ts,(4/Math.max(1,Number(ts.beatType)||4))*60/Math.max(30,Math.min(300,Number(box?._lessonTempo)||60)));
   const pickup=getPickupCountInfo(box);
   // Keep two FULL written measures of count-in before the first score event.
   // Pickup is played immediately after the count-in; no notes are discarded.
   const preRollBeats=grid.beats*2;
   return {baseBeats:grid.beats,pickup,pickupPreBeats:0,preRollBeats,totalBeats:preRollBeats,hits:grid.hits};
 }
 function getLeadRestCountHits(box){
   const ts=box?._timeSignature||{beats:4,beatType:4};
   const beats=Math.max(1,Math.min(16,Number(ts.beats)||4));
   const unitQuarter=4/Math.max(1,Number(ts.beatType)||4);
   const first=box?._scoreMap?.events?.find?.(ev=>Number.isFinite(Number(ev?.t)));
   if(!first)return [];
   const rawLeadBeats=Math.max(0,Number(first.t||0)/unitQuarter);
   if(rawLeadBeats<=1e-6)return [];
   // Chỉ báo trong tối đa nửa ô đầu tiên. Nếu bản nhạc có 2, 3... ô nghỉ
   // trước melody thì không tiếp tục đếm xuyên suốt các ô nghỉ đó.
   const leadBeats=Math.min(rawLeadBeats,Math.max(.5,beats/2));
   const pickup=getPickupCountInfo(box);
   const startPos=pickup.isPickup?Math.max(0,Number(pickup.startPosition)||0):0;
   let x=Math.max(0,Math.ceil(startPos-1e-7)-startPos);
   const hits=[];
   while(x<leadBeats-1e-6&&hits.length<Math.ceil(beats/2)+1){
     const absolute=startPos+x;
     const number=(Math.floor(absolute+1e-6)%beats)+1;
     hits.push({offset:x,number});x+=1;
   }
   return hits;
 }
 function getMetronomeStartAfterCount(box,scoreStart,beatSeconds){
   const ts=box?._timeSignature||{beats:4,beatType:4};
   const beats=Math.max(1,Math.min(16,Number(ts.beats)||4));
   const pickup=getPickupCountInfo(box);
   const pos=pickup.isPickup?Math.max(0,Number(pickup.startPosition)||0):0;
   const next=Math.ceil(pos-1e-7);
   const offset=Math.max(0,next-pos);
   return {time:scoreStart+offset*beatSeconds,startBeat:(Math.floor(next+1e-6)%beats)};
 }

 function musicXmlPlaybackMeasureOrder(xml,measureCount){
   const natural=Array.from({length:measureCount},(_,i)=>i);
   try{
     const doc=new DOMParser().parseFromString(xml||'','application/xml');
     // Navigation markings can be stored in a different part than the melody.
     const navParts=[...doc.querySelectorAll('score-partwise > part')];
     if(!navParts.length)return natural;
     const partMeasures=navParts.map(p=>[...p.querySelectorAll(':scope > measure')]);
     const ms=partMeasures[0];if(!ms.length)return natural;
     // A repeat/roadmap marking may be exported into any staff or part.
     const meta=ms.map((m,i)=>{
       const navMeasures=partMeasures.map(arr=>arr[i]).filter(Boolean);
       const nav=selector=>navMeasures.flatMap(x=>[...x.querySelectorAll(selector)]);
       const has=selector=>nav(selector).length>0;
       const endingNums=new Set();
       nav('barline > ending').forEach(e=>{
         String(e.getAttribute('number')||'').split(/[\s,]+/).forEach(x=>{const n=parseInt(x,10);if(n>0)endingNums.add(n)});
       });
       const snd=nav('direction > sound');
       const words=nav('direction-type words').map(x=>(x.textContent||'').trim().toLowerCase()).join(' ');
       return {
         forward:has('barline repeat[direction="forward"]'),
         backward:has('barline repeat[direction="backward"]'),
         times:Math.max(2,Number(nav('barline repeat[direction="backward"]')[0]?.getAttribute('times'))||2),
         endingNums,
         segno:has('direction-type segno')||snd.some(s=>s.hasAttribute('segno'))||/\bsegno\b/.test(words),
         coda:has('direction-type coda')||snd.some(s=>s.hasAttribute('coda'))||/\bcoda\b/.test(words),
         dc:snd.some(s=>String(s.getAttribute('dacapo')||'').toLowerCase()==='yes')||/\bd\.?\s*c\.?\b/.test(words),
         ds:snd.some(s=>s.hasAttribute('dalsegno'))||/\bd\.?\s*s\.?\b/.test(words),
         jumpToCoda:/\bd\.?\s*s\.?\s*al\s+coda|\bd\.?\s*c\.?\s*al\s+coda/.test(words),
         jumpToFine:/\bd\.?\s*s\.?\s*al\s+fine|\bd\.?\s*c\.?\s*al\s+fine/.test(words),
         toCoda:snd.some(s=>s.hasAttribute('tocoda'))||/to\s+coda/.test(words),
         fine:snd.some(s=>String(s.getAttribute('fine')||'').toLowerCase()==='yes')||/\bfine\b/.test(words)
       };
     });
     let activeEnding=new Set();
     for(let i=0;i<meta.length;i++){
       const starts=partMeasures.flatMap(arr=>arr[i]?[...arr[i].querySelectorAll('barline > ending[type="start"]')]:[]);
       if(starts.length){
         activeEnding=new Set();
         starts.forEach(e=>String(e.getAttribute('number')||'').split(/[\s,]+/).forEach(x=>{const n=parseInt(x,10);if(n>0)activeEnding.add(n)}));
       }
       if(activeEnding.size)activeEnding.forEach(n=>meta[i].endingNums.add(n));
       if(partMeasures.some(arr=>arr[i]?.querySelector('barline > ending[type="stop"],barline > ending[type="discontinue"]')))activeEnding=new Set();
     }

     const segnoIndex=Math.max(0,meta.findIndex(x=>x.segno));
     const codaIndex=meta.findIndex(x=>x.coda);
     const order=[];let pc=0,repeatStart=0,repeatPass=1,repeatTaken=new Map();
     // A MuseScore roadmap may place both D.S. al Coda and D.S. al Fine
     // on the same final bar. They are sequential commands for successive
     // visits: first go to Segno, then via To Coda; on the next visit go
     // to Segno and end at Fine. Never execute both on one visit.
     let dcVisits=0,dsVisits=0,codaArmed=false,jumpedCoda=false,afterJump=false;
     const MAX=Math.max(64,measureCount*12);
     for(let guard=0;guard<MAX && pc>=0 && pc<measureCount;guard++){
       const m=meta[pc]||{};

       // V3-18: Repeat Forward chỉ khởi tạo vòng lặp ở lần đi tới tự nhiên.
       // Khi Repeat Backward đưa playback quay lại đúng đầu repeat, phải giữ nguyên
       // repeatPass=2/3... để Ending 1/2/3 được chọn chính xác như MuseScore.
       if(m.forward && !(pc===repeatStart && repeatPass>1)){
         repeatStart=pc;repeatPass=1;
       }

       const endings=m.endingNums||new Set();
       const playThisMeasure=!endings.size || endings.has(repeatPass);

       // Một ô nằm trong volta/ending không thuộc lượt hiện tại phải được bỏ qua
       // hoàn toàn, kể cả Repeat Backward / D.S. / D.C. nằm trong chính ô đó.
       // Đây là lỗi cũ làm lượt 2 vẫn xử lý backward của Ending 1 rồi lệch timeline.
       if(!playThisMeasure){pc++;continue;}

       order.push(pc);

       if(afterJump && m.fine && !codaArmed)break;
       if(afterJump && codaArmed && !jumpedCoda && m.toCoda && codaIndex>=0){
         // Coda destination is an introduction in this score. A fresh
         // natural reading resumes there and may reach the final D.S. again.
         pc=codaIndex;jumpedCoda=true;afterJump=false;codaArmed=false;
         repeatStart=codaIndex;repeatPass=1;repeatTaken.clear();continue;
       }
       if(m.ds && dsVisits<(m.jumpToCoda&&m.jumpToFine?2:1)){
         const firstOfTwo=m.jumpToCoda&&m.jumpToFine&&dsVisits===0;
         codaArmed=firstOfTwo || (m.jumpToCoda&&!m.jumpToFine);
         dsVisits++;afterJump=true;jumpedCoda=false;
         pc=segnoIndex;repeatStart=segnoIndex;repeatPass=1;repeatTaken.clear();continue;
       }
       if(m.dc && dcVisits<1){
         dcVisits++;afterJump=true;codaArmed=!!m.jumpToCoda;
         pc=0;repeatStart=0;repeatPass=1;repeatTaken.clear();continue;
       }
       if(m.backward){
         const key=pc+':'+repeatStart;
         const taken=repeatTaken.get(key)||1;
         if(taken<m.times){
           repeatTaken.set(key,taken+1);repeatPass=taken+1;pc=repeatStart;continue;
         }else{
           repeatTaken.delete(key);repeatPass=1;
         }
       }

       // Sau khi đã phát xong Ending 2/3... và ô kế tiếp không còn thuộc một
       // ending nào, kết thúc ngữ cảnh repeat để repeat sau bắt đầu sạch từ lượt 1.
       const nextEndings=(pc+1<measureCount?(meta[pc+1]?.endingNums||new Set()):new Set());
       if(endings.size && !nextEndings.size && repeatPass>1){
         repeatPass=1;
         repeatTaken.clear();
       }
       pc++;
     }
     return order.length?order:natural;
   }catch(e){return natural;}
 }
 function buildPlaybackGroupsFromXml(box,xml){
   const evs=box._scoreMap?.events||[], timeline=box._scoreMap?.timeline||[];
   const eventByTime=new Map();
   evs.forEach((ev,eventIndex)=>{
     const key=Number(ev.t).toFixed(8);
     if(!eventByTime.has(key))eventByTime.set(key,[]);
     eventByTime.get(key).push({ev,eventIndex});
   });

   const source=[];let last=null;
   const marks=timeline.length?timeline:evs.map(e=>({t:e.t,measure:e.measure,part:e.part,staff:e.staff,rest:false}));
   marks.forEach(mark=>{
     const key=Number(mark.t).toFixed(8);
     if(!last||last.key!==key){
       const at=eventByTime.get(key)||[];
       last={key,t:Number(mark.t)||0,events:at.map(x=>x.ev),firstEventIndex:at.length?at[0].eventIndex:-1,
         measure:Number(mark.measure)||0,marks:[]};
       source.push(last);
     }
     last.marks.push(mark);
   });
   if(!source.length)return [];
   source.forEach((g,i)=>g.sourceGroupIndex=i);

   const byMeasure=new Map();
   source.forEach(g=>{if(!byMeasure.has(g.measure))byMeasure.set(g.measure,[]);byMeasure.get(g.measure).push(g)});
   const measureCount=Math.max(0,...source.map(g=>g.measure))+1;
   const starts=[];
   for(let m=0;m<measureCount;m++){
     const a=byMeasure.get(m)||[];
     starts[m]=a.length?a[0].t:(m?starts[m-1]:0);
   }
   const total=Math.max(Number(box._scoreMap?.duration)||0,source[source.length-1].t+.25);
   const durations=[];
   for(let m=0;m<measureCount;m++){
     const next=m+1<measureCount?starts[m+1]:total;
     durations[m]=Math.max(.25,next-starts[m]);
   }
   const order=musicXmlPlaybackMeasureOrder(xml,measureCount);
   const groups=[];let playT=0;
   order.forEach((m,playMeasureIndex)=>{
     const a=byMeasure.get(m)||[], ms=starts[m]||0;
     a.forEach(g=>groups.push({
       key:'p'+groups.length,t:playT+(g.t-ms),sourceT:g.t,events:g.events,marks:g.marks,
       firstEventIndex:g.firstEventIndex,measure:m,sourceGroupIndex:g.sourceGroupIndex,playMeasureIndex,
       measureStartQ:playT,measureEndQ:playT+durations[m]
     }));
     playT+=durations[m]||.25;
   });
   return groups;
 }
 function scoreTransportInit(box,xml){
   const cache=box._transportParseCache instanceof Map?box._transportParseCache:(box._transportParseCache=new Map());
   const key=String(box._currentRenderKey||'current');
   let parsed=cache.get(key)||null;
   if(parsed){
     box._scoreMap=parsed.scoreMap;box._timeSignature=parsed.timeSignature;box._timeSignatureMap=parsed.timeSignatureMap||getXmlTimeSignatureMap(xml);
   }else{
     try{box._scoreMap=parseScoreEvents(xml)}catch(e){box._scoreMap={events:[],duration:0,rests:[]}}
     box._timeSignature=getXmlTimeSignature(xml);box._timeSignatureMap=getXmlTimeSignatureMap(xml);
   }
   box._scoreTransport={playing:false,timer:null,index:0,eventIndex:0,currentGroup:0,activeGroup:0,actualGroup:0,resumeIndex:0,bpm:Number(box._xmlTempo||$('.tempo',box)?.value||60),startWall:0};
   box._scoreActivity=null;buildScoreActivityCache(box);
   if(parsed)box._scoreTransport.groups=parsed.groups;
   else{
     box._scoreTransport.groups=buildPlaybackGroupsFromXml(box,xml);
     cache.set(key,{scoreMap:box._scoreMap,timeSignature:box._timeSignature,timeSignatureMap:box._timeSignatureMap,groups:box._scoreTransport.groups});
   }
   box._scoreTransport.mapTranspose=Number(box._transposeSemitones)||0;
   box._scoreTransport.pitch=Number(box._transposeSemitones)||0;
   prepareScoreBeatGrid(box);
   box._scoreTransport.currentGroup=0;box._scoreTransport.resumeIndex=0;
   box._scoreAudio=null;
 }
 function scoreMeasureInfo(xml){
   const doc=new DOMParser().parseFromString(xml,'application/xml');
   const parts=[...doc.querySelectorAll('score-partwise > part')];
   const measures=parts[0]?[...parts[0].querySelectorAll(':scope > measure')]:[];
   return measures.map(m=>String(m.getAttribute('number')||''));
 }
 function stopScoreTransport(box){
   box._playRequest=(box._playRequest||0)+1;
   clearTimeout(box._practiceResyncTimer);
   const st=box._scoreTransport;if(st){st.playing=false;if(st.timer){clearTimeout(st.timer);st.timer=null;}if(st._visualRAF){cancelAnimationFrame(st._visualRAF);st._visualRAF=0;}if(Array.isArray(st._loopAudioTimers)){st._loopAudioTimers.forEach(clearTimeout);st._loopAudioTimers=[];}st._scheduled=[];}
   stopScoreAudio(box);
   cancelPracticeEndingTail(box,false);
   stopPracticeAudio(box,false);
   stopScoreMetronome(box);
   cancelCountInVoice(box);
   cursorStop(box._osmd?.cursor);
   updateVisualCursor(box,box._scoreTransport?.index||0);
 }
 function paintTransportButton(btn,name,active=false){
   if(!btn)return;
   const c=active?(name==='play'?'#18a566':(name==='prev'||name==='next'?'#f59e0b':'#df3441')):'#ffffff';
   const bc=active?(name==='play'?'#148a55':(name==='prev'||name==='next'?'#d97706':'#c62834')):'#dfe5ea';
   btn.style.setProperty('background',c,'important');
   btn.style.setProperty('background-color',c,'important');
   btn.style.setProperty('border-color',bc,'important');
   btn.style.setProperty('color',active?'#ffffff':'#26313b','important');
   btn.style.setProperty('box-shadow','none','important');
   const icon=btn.querySelector('.tnm-transport-icon');
   if(icon){
     const normal={restart:'#607d8b',play:'#1976f3',stop:'#455a64',prev:'#7b3fc6',next:'#1976d2'}[name]||'#455a64';
     icon.style.setProperty('color',active?'#ffffff':normal,'important');
   }
 }
 function clearTransportStates(box,except=''){
   ['restart','play','stop','prev','next'].forEach(name=>{
     if(name===except)return;
     const b=$('.'+name,box);if(!b)return;
     b.classList.remove('active');b.setAttribute('aria-pressed','false');
     paintTransportButton(b,name,false);
     if(b._tnmPulseTimer){clearTimeout(b._tnmPulseTimer);b._tnmPulseTimer=null;}
   });
 }
 function setTransportActive(box,name,on=true){
   const btn=$('.'+name,box);if(!btn)return;
   if(on)clearTransportStates(box,name);
   btn.classList.toggle('active',!!on);btn.setAttribute('aria-pressed',on?'true':'false');
   paintTransportButton(btn,name,!!on);
 }
 function pulseTransport(box,name){
   const btn=$('.'+name,box);if(!btn)return;
   clearTransportStates(box,name);
   btn.classList.add('active');btn.setAttribute('aria-pressed','true');
   paintTransportButton(btn,name,true);
   clearTimeout(btn._tnmPulseTimer);
   btn._tnmPulseTimer=setTimeout(()=>{btn.classList.remove('active');btn.setAttribute('aria-pressed','false');paintTransportButton(btn,name,false);btn._tnmPulseTimer=null;},320);
 }
 // V7-29: a source note index is NOT always an OSMD cursor step index.
 // In fullscreen, reflow may expose an extra iterator position (rests/voices)
 // that leaves the real playback cursor a beat to the left. Compare the musical
 // timestamp of the OSMD iterator with the timestamp of the MusicXML onset.
 // Normal lesson view retains the unchanged source-index behavior.
 function osmdCursorMusicTime(c){
   const it=c?.Iterator||c?.iterator;
   const stamp=it?.CurrentTimeStamp||it?.currentTimeStamp;
   const value=fracValue(stamp);
   return Number.isFinite(value)?value:null;
 }
 function seekFullscreenCursorByTime(box,c,sourceIndex){
   const groups=box._scoreTransport?.groups||[];
   const group=groups.find(g=>Number(g.sourceGroupIndex)===sourceIndex);
   const sourceQ=Number(group?.sourceT);
   if(!Number.isFinite(sourceQ))return false;
   const target=sourceQ/4; // MusicXML parser uses quarter notes; OSMD uses whole notes.
   let index=Number(box._osmdCursorGroup);
   let time=osmdCursorMusicTime(c);
   if(time===null)return false;
   // Seek backward by resetting the iterator, never by a screen-space offset.
   if(!Number.isFinite(index)||time>target+1e-6){
     cursorReset(c);index=0;time=osmdCursorMusicTime(c);
     if(time===null)return false;
   }
   let bestIndex=index,bestError=Math.abs(time-target);
   // OSMD's cursor timestamps may repeat at chords or multiple voices.
   // Choose the first matching onset and never advance into the next beat.
   const maxSteps=Math.min(14000,Math.max(groups.length+160,sourceIndex+160));
   for(let k=0;k<maxSteps&&time<target-1e-6;k++){
     if(c?.Iterator?.EndReached===true||c?.iterator?.EndReached===true)break;
     if(!cursorNext(c))break;
     index++;
     const next=osmdCursorMusicTime(c);
     if(next===null)break;
     time=next;
     const error=Math.abs(time-target);
     if(error<bestError){bestError=error;bestIndex=index;}
     if(time>=target-1e-6)break;
   }
   // Refuse the timestamp mapping if the library does not expose compatible
   // time units, so other MusicXML files still get their previous behavior.
   if(bestError>1e-4)return false;
   if(index!==bestIndex){
     cursorReset(c);index=0;
     while(index<bestIndex){if(!cursorNext(c))break;index++;}
   }
   box._osmdCursorGroup=index;
   return true;
 }
 // V7-32: Screen reflow does not change the MusicXML onset, but the number
 // of steps in OSMD's internal iterator need not equal our source-group index.
 // In fullscreen, resolve the real iterator step from each note's timestamp.
 // Keep ordinary viewing mode untouched.
 function isScoreFullscreen(box){
   const score=$('.tnm-practice-score',box);
   return !!(score&&(score.classList.contains('tnm-score-pseudo-fullscreen')||
     score.classList.contains('tnm-native-fullscreen-overlay')||
     document.fullscreenElement===score||document.webkitFullscreenElement===score));
 }
 function fullscreenNativeStep(box,sourceIndex){
   if(!isScoreFullscreen(box))return null;
   const map=box._tnmSourceToNativeStep;
   if(!(map instanceof Map)||box._tnmSourceToNativeRevision!==(Number(box._scoreLayoutRevision)||0))return null;
   const step=map.get(Number(sourceIndex));
   return Number.isInteger(step)?step:null;
 }
 function syncCursorToEvent(box,index){
   const c=box._osmd?.cursor;if(!c)return;
   // V7-31: use the *same* proven source-group → native OSMD cursor
   // mapping in normal view and fullscreen. The extra fullscreen time-seek
   // and per-click correction could advance/rewind to an adjacent beat.
   const source=Math.max(0,Math.floor(Number(index)||0));
   const mapped=fullscreenNativeStep(box,source);
   const target=mapped===null?source:mapped;
   let current=Number(box._osmdCursorGroup);
   const backward=Number.isFinite(current)&&target<current;
   if(!Number.isFinite(current)||backward){
     cursorReset(c);current=0;
     if(backward)box._scoreMonkeyRectsByStaff={};
   }
   while(current<target){if(!cursorNext(c))break;current++;}
   box._osmdCursorGroup=current;
 }



 function buildScoreNoteMap(box){
   const host=$('.tnm-practice-score .tnm-osmd',box), events=box._scoreMap?.events||[];
   if(!host||!events.length)return [];
   const svg=host.querySelector('svg'); if(!svg)return [];
   const els=[...svg.querySelectorAll('.vf-notehead,.vf-stavenote .vf-notehead,[class*="notehead"]')]
     .filter(el=>{const r=el.getBoundingClientRect();return r.width>2&&r.height>2&&r.width<40&&r.height<40;});
   const map=els.slice(0,events.length).map((el,eventIndex)=>({eventIndex,el,rect:el.getBoundingClientRect()}));
   box._scoreNoteMap=map; return map;
}

function measureHitRectAdd(map,measure,rect,hostRect){
   if(!rect||!rect.width||!rect.height)return;
   const m=Number(measure);if(!Number.isFinite(m))return;
   const x1=rect.left-hostRect.left,x2=rect.right-hostRect.left;
   const y1=rect.top-hostRect.top,y2=rect.bottom-hostRect.top;
   let h=map.get(m);
   if(!h){h={measure:m,left:x1,right:x2,top:y1,bottom:y2};map.set(m,h);}
   else{
     h.left=Math.min(h.left,x1);h.right=Math.max(h.right,x2);
     h.top=Math.min(h.top,y1);h.bottom=Math.max(h.bottom,y2);
   }
}
function buildMeasureHitsFromCurrentNotes(box){
   const host=$('.tnm-practice-score .tnm-osmd',box),evs=box._scoreMap?.events||[];
   if(!host||!evs.length)return [];
   const hr=host.getBoundingClientRect(),map=new Map();
   const noteMap=buildScoreNoteMap(box);
   noteMap.forEach(x=>{
     const ev=evs[x.eventIndex];
     if(ev)measureHitRectAdd(map,ev.measure,x.rect,hr);
   });
   return [...map.values()];
}
function prepareScoreMeasureHitMap(box,immediate=false){
   // Layout changes invalidate queued idle hit maps. An immediate request
   // supersedes them instead of silently keeping pre-fullscreen coordinates.
   if(box._measureHitBuilding&&!immediate)return;
   const request=box._measureHitRequest=(box._measureHitRequest||0)+1;
   const host=$('.tnm-practice-score .tnm-osmd',box),cursor=box._osmd?.cursor;
   const groups=box._scoreTransport?.groups||[];
   if(!host||!cursor||!groups.length)return;
   box._measureHitBuilding=true;
   const run=()=>{
     if(request!==box._measureHitRequest)return;
     try{
       if(box._scoreTransport?.playing)return;
       const hr=host.getBoundingClientRect(),map=new Map(),pointHits=[];
       const sourceMap=new Map();
       groups.forEach(g=>{
         const si=Number.isFinite(g.sourceGroupIndex)?g.sourceGroupIndex:null;
         if(si!==null&&!sourceMap.has(si))sourceMap.set(si,g);
       });
       const source=[...sourceMap.entries()].sort((a,b)=>a[0]-b[0]);
       const st=box._scoreTransport;
       const currentGi=Math.max(0,Math.min(groups.length-1,
         Number.isFinite(st?.actualGroup)?st.actualGroup:(Number.isFinite(st?.currentGroup)?st.currentGroup:0)));
       const restoreSource=Number.isFinite(groups[currentGi]?.sourceGroupIndex)?groups[currentGi].sourceGroupIndex:0;

       try{cursor.hide?.()}catch(e){}
       cursorReset(cursor);box._osmdCursorGroup=0;
       const nativeSteps=new Map();
       if(isScoreFullscreen(box)){
         // The parser's source index counts distinct score onsets. The OSMD
         // iterator also visits its own rest/voice/measure positions: indexing
         // both with the same integer is what moved the green bar one beat.
         // Match their musical timestamps (quarter notes vs whole notes).
         const onsetGroups=new Map();
         source.forEach(([si,g])=>{
           const onset=Number(g.sourceT);
           const key=Number.isFinite(onset)?Math.round(onset*1000000):null;
           if(key!==null){
             if(!onsetGroups.has(key))onsetGroups.set(key,[]);
             onsetGroups.get(key).push([si,g]);
           }
         });
         let step=0,previousStamp=null,stagnant=0;
         const maxSteps=Math.max(100,Math.min(25000,source.length*5+200));
         while(step<maxSteps){
           const time=osmdCursorMusicTime(cursor);
           if(time!==null){
             const key=Math.round(time*4*1000000);
             const matches=onsetGroups.get(key)||[];
             if(matches.length){
               const rects=getCursorGraphicalRects(box);
               for(const [si,g] of matches){
                 // A source onset may occur on more than one staff. Save the
                 // first drawable iterator entry, not a guessed source index.
                 if(!nativeSteps.has(si)||(!pointHits.some(h=>h.sourceGroupIndex===si)&&rects.length)){
                   nativeSteps.set(si,step);
                 }
                 if(rects.length&&!pointHits.some(h=>h.sourceGroupIndex===si)){
                   rects.forEach(r=>measureHitRectAdd(map,g.measure,r,hr));
                   pointHits.push({sourceGroupIndex:si,measure:g.measure,
                     rects:rects.map(r=>({left:r.left-hr.left,right:r.right-hr.left,
                       top:r.top-hr.top,bottom:r.bottom-hr.top}))});
                 }
               }
             }
           }
           const it=cursor.Iterator||cursor.iterator;
           if(it?.EndReached===true||it?.endReached===true)break;
           // Do not redraw on every iterator step; repaint once on restoration.
           try{cursor.next();}catch(_e){break;}
           step++;
           const nextStamp=osmdCursorMusicTime(cursor);
           if(nextStamp===previousStamp){stagnant++;if(stagnant>source.length+32)break;}
           else stagnant=0;
           previousStamp=nextStamp;
         }
         box._tnmSourceToNativeStep=nativeSteps;
         box._tnmSourceToNativeRevision=Number(box._scoreLayoutRevision)||0;
       }else{
         // Preserve the validated ordinary-mode source-index behaviour.
         let ci=0;
         source.forEach(([si,g])=>{
           while(ci<si){if(!cursorNext(cursor))break;ci++;}
           const rects=getCursorGraphicalRects(box);
           rects.forEach(r=>measureHitRectAdd(map,g.measure,r,hr));
           if(rects.length){
             pointHits.push({sourceGroupIndex:si,measure:g.measure,
               rects:rects.map(r=>({left:r.left-hr.left,right:r.right-hr.left,
                 top:r.top-hr.top,bottom:r.bottom-hr.top}))});
           }
         });
         box._tnmSourceToNativeStep=null;
       }

       cursorReset(cursor);box._osmdCursorGroup=0;
       syncCursorToEvent(box,restoreSource);
       try{cursor.show?.();cursorUpdate(cursor)}catch(e){}

       const hits=[...map.values()];
       box._scoreMeasureHits=hits.length?hits:buildMeasureHitsFromCurrentNotes(box);
       box._scoreMeasureHitSize={w:hr.width,h:hr.height};
       box._scorePointHits=pointHits;
       box._scorePointHitSize={w:hr.width,h:hr.height,revision:Number(box._scoreLayoutRevision)||0};
     }catch(e){
       box._scoreMeasureHits=buildMeasureHitsFromCurrentNotes(box);
       box._scorePointHits=[];box._scorePointHitSize=null;
     }finally{
       if(request===box._measureHitRequest)box._measureHitBuilding=false;
     }
   };
   if(immediate)run();
   else if('requestIdleCallback' in window)requestIdleCallback(run,{timeout:1200});
   else setTimeout(run,140);
}
function scoreMeasureAtPoint(box,clientX,clientY){
   const host=$('.tnm-practice-score .tnm-osmd',box);if(!host)return null;
   const hr=host.getBoundingClientRect(),sz=box._scoreMeasureHitSize;
   let hits=box._scoreMeasureHits||[];
   if(!hits.length||!sz||Math.abs(sz.w-hr.width)>2||Math.abs(sz.h-hr.height)>2){
     hits=buildMeasureHitsFromCurrentNotes(box);
     box._scoreMeasureHits=hits;box._scoreMeasureHitSize={w:hr.width,h:hr.height};
     prepareScoreMeasureHitMap(box);
   }
   if(!hits.length)return null;
   const x=clientX-hr.left,y=clientY-hr.top;
   let best=null,bestScore=Infinity;
   hits.forEach(h=>{
     const l=h.left-20,r=h.right+20,t=h.top-34,b=h.bottom+34;
     const dx=x<l?l-x:(x>r?x-r:0);
     const dy=y<t?t-y:(y>b?y-b:0);
     const score=dx+dy*2.8;
     if(score<bestScore){bestScore=score;best=h;}
   });
   return best?.measure ?? null;
}
function selectScoreMeasure(box,measure){
   const st=box._scoreTransport,groups=ensureTransportGroups(box);
   if(!st||!groups.length||!Number.isFinite(Number(measure)))return false;
   const wanted=Number(measure),current=Math.max(0,Math.min(groups.length-1,
     Number.isFinite(st.actualGroup)?st.actualGroup:(Number.isFinite(st.currentGroup)?st.currentGroup:0)));
   const candidates=[];
   groups.forEach((g,i)=>{if(Number(g.measure ?? g.events?.[0]?.measure ?? -1)===wanted)candidates.push(i)});
   if(!candidates.length)return false;
   let target=candidates[0];
   candidates.forEach(i=>{if(Math.abs(i-current)<Math.abs(target-current))target=i;});

   if(st.playing)stopScoreTransport(box);
   const start=findMeasureStartGroup(box,target),g=groups[start];
   st.index=start;
   if(Number.isFinite(g?.firstEventIndex)&&g.firstEventIndex>=0)st.eventIndex=g.firstEventIndex;
   st.currentGroup=start;st.activeGroup=start;st.actualGroup=start;st.resumeIndex=start;
   st.currentOnset=NaN;st._scheduled=[];
   const sourceIndex=Number.isFinite(g?.sourceGroupIndex)?g.sourceGroupIndex:start;
   syncCursorToEvent(box,sourceIndex);
   updateVisualCursor(box,start);
   setTransportActive(box,'play',false);
   if(box._refineStatus)box._refineStatus.textContent='Đã chọn ô nhịp '+(wanted+1)+' · Phát/Lùi/Tiến sẽ bắt đầu từ ô này';
   return true;
}
function playbackGroupForSource(box,sourceGroupIndex,opts={}){
   const groups=ensureTransportGroups(box);if(!groups.length||!Number.isFinite(Number(sourceGroupIndex)))return null;
   const source=Number(sourceGroupIndex),candidates=[];
   groups.forEach((g,i)=>{if(Number(g.sourceGroupIndex)===source)candidates.push(i)});
   if(!candidates.length)return null;
   const after=Number(opts?.after);
   if(Number.isFinite(after)){
     const later=candidates.filter(i=>i>after);
     if(later.length)return later[0];
   }
   const st=box._scoreTransport||{};
   const current=Math.max(0,Math.min(groups.length-1,
     Number.isFinite(st.actualGroup)?st.actualGroup:(Number.isFinite(st.currentGroup)?st.currentGroup:0)));
   return candidates.reduce((a,b)=>Math.abs(b-current)<Math.abs(a-current)?b:a,candidates[0]);
}
function preciseScoreSourceAtPoint(box,clientX,clientY){
   const host=$('.tnm-practice-score .tnm-osmd',box);if(!host)return null;
   const hr=host.getBoundingClientRect();
   let pointHits=box._scorePointHits||[],psz=box._scorePointHitSize;
   const stale=!pointHits.length||!psz||psz.revision!==(Number(box._scoreLayoutRevision)||0)||Math.abs(psz.w-hr.width)>2||Math.abs(psz.h-hr.height)>2;
   if(stale){prepareScoreMeasureHitMap(box,true);pointHits=box._scorePointHits||[];psz=box._scorePointHitSize;}
   if(!pointHits.length)return null;
   const x=clientX-hr.left,y=clientY-hr.top;
   const anchors=pointHits.map(h=>{
     const rs=(h.rects||[]).filter(r=>Number.isFinite(r.left)&&Number.isFinite(r.right)&&Number.isFinite(r.top)&&Number.isFinite(r.bottom));
     if(!rs.length)return null;
     const left=Math.min(...rs.map(r=>r.left)),right=Math.max(...rs.map(r=>r.right));
     const top=Math.min(...rs.map(r=>r.top)),bottom=Math.max(...rs.map(r=>r.bottom));
     // Chord/nhiều khuông cùng thời điểm vẫn chỉ là một mốc thời gian. Dùng trung vị X
     // để tránh một nốt bè xa làm lệch vị trí chạm.
     const xs=rs.map(r=>(r.left+r.right)/2).sort((a,b)=>a-b);
     const cx=xs[Math.floor(xs.length/2)];
     const dy=y<top-14?(top-14-y):(y>bottom+14?(y-(bottom+14)):0);
     const dx=Math.abs(x-cx);
     return {h,left,right,top,bottom,cx,dx,dy};
   }).filter(Boolean);
   if(!anchors.length)return null;
   // Bước 1: khóa đúng dòng/hệ thống nhạc theo Y. Bước 2: chỉ snap theo X trong hệ đó.
   const minDy=Math.min(...anchors.map(a=>a.dy));
   const row=anchors.filter(a=>a.dy<=minDy+10);
   let best=null,bestScore=Infinity;
   row.forEach(a=>{
     const insideX=x>=a.left-5&&x<=a.right+5;
     const edgeDx=insideX?0:Math.min(Math.abs(x-(a.left-5)),Math.abs(x-(a.right+5)));
     const score=edgeDx*1.0+a.dx*.12+a.dy*9;
     if(score<bestScore){bestScore=score;best=a;}
   });
   return best?Number(best.h.sourceGroupIndex):null;
}
function scoreGroupAtPoint(box,clientX,clientY,opts={}){
   const host=$('.tnm-practice-score .tnm-osmd',box),events=box._scoreMap?.events||[],groups=ensureTransportGroups(box);
   if(!host||!events.length||!groups.length)return null;
   const preciseSource=preciseScoreSourceAtPoint(box,clientX,clientY);
   if(Number.isFinite(preciseSource)){
     const exact=playbackGroupForSource(box,preciseSource,{after:opts?.after});
     if(exact!==null)return exact;
   }
   // Fallback chỉ dùng khi OSMD chưa tạo được cursor hit-map.
   const wantedMeasure=scoreMeasureAtPoint(box,clientX,clientY);
   const noteMap=box._scoreNoteMap?.length?box._scoreNoteMap:buildScoreNoteMap(box);
   if(!noteMap.length)return null;
   let best=null,bestScore=Infinity;
   noteMap.forEach(x=>{
     const ev=events[x.eventIndex];if(wantedMeasure!==null&&ev&&Number(ev.measure)!==Number(wantedMeasure))return;
     const r=x.el?.getBoundingClientRect?.()||x.rect;if(!r)return;
     const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
     const dx=Math.abs(clientX-cx),dy=Math.abs(clientY-cy);
     const score=dx+dy*7;if(score<bestScore){bestScore=score;best=x;}
   });
   if(!best)return null;
   const ev=events[best.eventIndex];if(!ev)return null;
   const sourceCandidates=[];
   groups.forEach((g,i)=>{const sameMeasure=Number(g.measure ?? g.events?.[0]?.measure ?? -1)===Number(ev.measure);const sameTime=Math.abs(Number(g.sourceT ?? g.t)-Number(ev.t))<1e-6;if(sameMeasure&&sameTime)sourceCandidates.push(i);});
   if(!sourceCandidates.length)return null;
   const after=Number(opts?.after);
   if(Number.isFinite(after)){
     const later=sourceCandidates.filter(i=>i>after);if(later.length)return later[0];
   }
   const st=box._scoreTransport||{},current=Math.max(0,Math.min(groups.length-1,Number.isFinite(st.actualGroup)?st.actualGroup:(Number.isFinite(st.currentGroup)?st.currentGroup:0)));
   return sourceCandidates.reduce((a,b)=>Math.abs(b-current)<Math.abs(a-current)?b:a,sourceCandidates[0]);
}

// V7-26: The native OSMD playback cursor is the ONLY green cursor.
// Remove any old synthetic fullscreen cursor left by earlier versions.
function clearFullscreenClickCursor(box){
   const host=$('.tnm-practice-score .tnm-osmd',box);
   if(!host)return;
   host.classList.remove('tnm-fs-exact-click-cursor');
   host.querySelectorAll('.tnm-fs-click-cursor').forEach(el=>el.remove());
}
// After a fullscreen click, seek the existing graphical cursor to the
// clicked note's actual on-screen location, rather than drawing a second line.
// The musical selection and A/B boundaries are deliberately left unchanged.
// V7-30: When the user actually points at a note in fullscreen, resolve the
// displayed OSMD cursor from the *graphical notehead*, not a reconstructed
// timestamp. MusicXML source-time and OSMD Iterator indices are not identical
// for repeats, rests or multiple voices. Do not modify normal viewing mode.
function alignNativeCursorToSelection(box,groupIndex,sourceIndex,pointer){
   const c=box._osmd?.cursor;
   if(!c)return false;
   const anchor=loopMarkerRect(box,groupIndex);
   const validPointer=pointer&&Number.isFinite(pointer.x)&&Number.isFinite(pointer.y);
   if(!validPointer&&!anchor)return false;
   const targetX=validPointer?pointer.x:(anchor.left+anchor.right)/2;
   const targetY=validPointer?pointer.y:(anchor.top+anchor.bottom)/2;
   const preferred=Math.max(0,Math.floor(Number(sourceIndex)||0));
   // First seek via the original ordinary-mode map. Then compare actual SVG
   // notehead positions in a local window on either side of that location.
   // All measurements are in viewport CSS pixels, so Safari's fullscreen
   // scale or page zoom cannot introduce a beat-sized coordinate offset.
   const minIndex=Math.max(0,preferred-20),maxIndex=preferred+20;
   let chosen=-1,bestCost=Infinity;
   cursorReset(c);
   let position=0;
   while(position<minIndex){
     if(c?.Iterator?.EndReached===true||c?.iterator?.EndReached===true)break;
     if(!cursorNext(c))break;
     position++;
   }
   for(let i=position;i<=maxIndex;i++){
     if(i>position){
       if(c?.Iterator?.EndReached===true||c?.iterator?.EndReached===true)break;
       if(!cursorNext(c))break;
       position=i;
     }
     const gs=typeof c.GNotesUnderCursor==='function'?(c.GNotesUnderCursor()||[]):[];
     const heads=[];
     gs.forEach(g=>{
       const el=g?.getSVGElement?.()||g?.getSVGGElement?.();
       if(!el)return;
       const notes=el.matches?.('.vf-notehead,[class*="notehead"]')?[el]:
         [...el.querySelectorAll?.('.vf-notehead,[class*="notehead"]')||[]];
       (notes.length?notes:[el]).forEach(n=>{
         const r=n.getBoundingClientRect?.();
         if(r?.width>0&&r?.height>0)heads.push(r);
       });
     });
     // OSMD does not expose noteheads on every notation backend.
     const rects=heads.length?heads:getCursorGraphicalRects(box);
     if(!rects.length)continue;
     const cost=Math.min(...rects.map(r=>{
       const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
       return Math.abs(cx-targetX)+Math.abs(cy-targetY)*.6;
     }));
     if(cost<bestCost){bestCost=cost;chosen=i;}
   }
   // A click far from the actual score is not enough to override its cursor.
   if(chosen<0||bestCost>100){
     syncCursorToEvent(box,preferred);
     return false;
   }
   const map=box._fsCursorSourceCorrections instanceof Map?
     box._fsCursorSourceCorrections:(box._fsCursorSourceCorrections=new Map());
   map.set(preferred,chosen-preferred);
   cursorReset(c);
   for(let i=0;i<chosen;i++){
     if(c?.Iterator?.EndReached===true||c?.iterator?.EndReached===true)break;
     if(!cursorNext(c))break;
   }
   box._osmdCursorGroup=chosen;
   try{c.show?.();cursorUpdate(c)}catch(_e){}
   return true;
}
function selectScoreGroup(box,target,statusText=true,pointer=null){
   const st=box._scoreTransport,groups=ensureTransportGroups(box);
   if(!st||!groups.length||!Number.isFinite(Number(target)))return false;
   const gi=Math.max(0,Math.min(groups.length-1,Math.round(Number(target)))),g=groups[gi];
   if(st.playing)stopScoreTransport(box);
   st.index=gi;st.currentGroup=gi;st.activeGroup=gi;st.actualGroup=gi;st.resumeIndex=gi;
   // V3-6: nhớ chính xác vị trí con trỏ do người học vừa click/chạm.
   // Nút A/B có thể dùng trực tiếp vị trí này, không phải suy đoán lại tọa độ.
   box._scoreSelectedGroup=gi;box._scoreSelectedAt=performance.now();
   st.currentOnset=NaN;st._scheduled=[];st.pausedExact=true;st.skipCountInOnce=false;
   if(Number.isFinite(g?.firstEventIndex)&&g.firstEventIndex>=0)st.eventIndex=g.firstEventIndex;
   const sourceIndex=Number.isFinite(g?.sourceGroupIndex)?g.sourceGroupIndex:gi;
   syncCursorToEvent(box,sourceIndex);updateVisualCursor(box,gi);setTransportActive(box,'play',false);
   // V7-31: do not re-seek by screen pixels in fullscreen. The source-index
   // seek above is already the exact operation used by normal lesson view.
   // Re-seeking in a delayed animation frame caused the one-beat drift.
   clearFullscreenClickCursor(box);
   try{box._osmd?.cursor?.show?.();cursorUpdate(box._osmd?.cursor)}catch(_e){}
   if(statusText&&box._refineStatus)box._refineStatus.textContent='Đã chọn vị trí nốt · lần Phát tiếp theo bắt đầu tại đây';
   return true;
}
function loopMarkerRect(box,groupIndex){
   const host=$('.tnm-practice-score .tnm-osmd',box),groups=ensureTransportGroups(box),events=box._scoreMap?.events||[];
   if(!host||!groups.length||!Number.isInteger(groupIndex))return null;
   const g=groups[Math.max(0,Math.min(groups.length-1,groupIndex))],sourceIndex=Number.isFinite(g?.sourceGroupIndex)?Number(g.sourceGroupIndex):null;
   const hostRect=host.getBoundingClientRect();
   let pointHits=Array.isArray(box._scorePointHits)?box._scorePointHits:[];
   const psz=box._scorePointHitSize;
   const currentLayout=Number(box._scoreLayoutRevision)||0;
   if(!psz||psz.revision!==currentLayout||Math.abs(psz.w-hostRect.width)>2||Math.abs(psz.h-hostRect.height)>2){
     // Rebuild the exact source-index/note geometry after entering/exiting fullscreen.
     if(!box._measureHitBuilding)prepareScoreMeasureHitMap(box,true);
     pointHits=Array.isArray(box._scorePointHits)?box._scorePointHits:[];
   }
   if(sourceIndex!==null&&pointHits.length){
     const hit=pointHits.find(h=>Number(h?.sourceGroupIndex)===sourceIndex&&Array.isArray(h.rects)&&h.rects.length);
     if(hit){
       const rects=hit.rects.map(r=>({left:hostRect.left+Number(r.left||0),right:hostRect.left+Number(r.right||0),top:hostRect.top+Number(r.top||0),bottom:hostRect.top+Number(r.bottom||0)}));
       if(rects.length){
         const centers=rects.map(r=>(r.left+r.right)/2).sort((a,b)=>a-b);
         const x=centers[Math.floor(centers.length/2)];
         return {left:x,right:x,top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom))};
       }
     }
   }
   const t=Number(g?.sourceT ?? g?.t);
   const measure=Number(g?.measure ?? g?.events?.[0]?.measure ?? NaN);
   const map=box._scoreNoteMap?.length?box._scoreNoteMap:buildScoreNoteMap(box);
   let rects=map.filter(x=>{
     const ev=events[x.eventIndex];
     if(!ev)return false;
     const sameTime=Math.abs(Number(ev.t)-t)<1e-6;
     const sameMeasure=!Number.isFinite(measure)||Number(ev.measure)===measure;
     return sameTime&&sameMeasure;
   }).map(x=>x.el?.getBoundingClientRect?.()||x.rect).filter(Boolean);
   if(!rects.length&&sourceIndex!==null){
     rects=map.filter(x=>Number(events[x.eventIndex]?.sourceGroupIndex)===sourceIndex).map(x=>x.el?.getBoundingClientRect?.()||x.rect).filter(Boolean);
   }
   if(!rects.length)return null;
   return {left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right)),top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom))};
}
function paintScoreLoopMarkers(box){
   const host=$('.tnm-practice-score .tnm-osmd',box);if(!host)return;
   if(getComputedStyle(host).position==='static')host.style.position='relative';
   const hr=host.getBoundingClientRect();
   const points=[{name:'A',gi:box._loopA},{name:'B',gi:box._loopB}];
   points.forEach(p=>p.rect=Number.isInteger(p.gi)?loopMarkerRect(box,p.gi):null);

   // Hai điểm cùng một hệ thống nhạc sẽ được đặt cùng độ cao để nhìn cân đối.
   // Nếu A/B ở hai dòng khác nhau thì mỗi móc bám phía trên đúng dòng nhạc của mình.
   const ar=points[0].rect,br=points[1].rect;
   const aMid=ar?(ar.top+ar.bottom)/2:NaN,bMid=br?(br.top+br.bottom)/2:NaN;
   const sameSystem=ar&&br&&Math.abs(aMid-bMid)<150;
   const sharedTop=sameSystem?Math.max(hr.top+2,Math.min(ar.top,br.top)-30):null;

   points.forEach(p=>{
     let m=host.querySelector('.tnm-loop-score-marker[data-point="'+p.name+'"]');
     if(!Number.isInteger(p.gi)||!p.rect){m?.remove();return;}
     const r=p.rect;
     if(!m){
       m=document.createElement('span');m.className='tnm-loop-score-marker';m.dataset.point=p.name;
       m.innerHTML='<b>'+p.name+'</b>';host.appendChild(m);
     }
     const top=sharedTop??Math.max(hr.top+2,r.top-30);
     const x=(r.left+r.right)/2;
     const hookH=Math.max(12,r.top-top-13);
     m.style.left=Math.max(0,x-hr.left-11)+'px';
     m.style.top=Math.max(0,top-hr.top)+'px';
     m.style.setProperty('--tnm-loop-hook',Math.round(hookH)+'px');
   });
}
function closeScorePointMenu(box){
   const m=box?._scorePointMenu;if(m){m.remove();box._scorePointMenu=null;}
}
function showScorePointMenu(box,clientX,clientY,groupIndex){
   closeScorePointMenu(box);selectScoreGroup(box,groupIndex,false,{x:clientX,y:clientY});
   const menu=document.createElement('div');menu.className='tnm-score-point-menu';
   menu.innerHTML='<button type="button" data-point="A">Chọn điểm A</button><button type="button" data-point="B">Chọn điểm B</button>';
   document.body.appendChild(menu);box._scorePointMenu=menu;
   const pad=8,w=176,h=86;
   menu.style.left=Math.max(pad,Math.min(innerWidth-w-pad,clientX+6))+'px';
   menu.style.top=Math.max(pad,Math.min(innerHeight-h-pad,clientY+6))+'px';
   menu.addEventListener('click',e=>{
     const b=e.target.closest('button[data-point]');if(!b)return;
     if(b.dataset.point==='A')box._setLoopPointA?.(groupIndex,true);
     else box._setLoopPointB?.(groupIndex,true);
     box._loopPointArmed=null;box._paintLoopPoints?.();
     closeScorePointMenu(box);
   });
   setTimeout(()=>document.addEventListener('pointerdown',function away(e){
     if(menu.contains(e.target))return;
     document.removeEventListener('pointerdown',away,true);closeScorePointMenu(box);
   },true),0);
}
function setupScoreMeasurePointer(box){
   const host=$('.tnm-practice-score .tnm-osmd',box);if(!host||host._tnmMeasurePointerBound)return;
   host._tnmMeasurePointerBound=true;
   let down=null,longTimer=null;
   const clearLong=()=>{if(longTimer){clearTimeout(longTimer);longTimer=null;}};
   host.addEventListener('pointerdown',e=>{
     if(e.pointerType==='mouse'&&e.button!==0)return;
     closeScorePointMenu(box);
     if(!box._scorePointHits?.length)prepareScoreMeasureHitMap(box,true);
     down={id:e.pointerId,x:e.clientX,y:e.clientY,long:false};
     if(e.pointerType==='touch'){
       clearLong();
       longTimer=setTimeout(()=>{
         if(!down||down.id!==e.pointerId)return;
         const gi=scoreGroupAtPoint(box,down.x,down.y);if(gi===null)return;
         down.long=true;showScorePointMenu(box,down.x,down.y,gi);
         try{navigator.vibrate?.(18)}catch(_e){}
       },560);
     }
   },{passive:true});
   host.addEventListener('pointermove',e=>{
     if(!down||down.id!==e.pointerId)return;
     if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>12){clearLong();down=null;}
   },{passive:true});
   host.addEventListener('pointerup',e=>{
     if(!down||down.id!==e.pointerId)return;
     clearLong();const d=down;down=null;if(d.long)return;
     if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>14)return;
     const armed=box._loopPointArmed;
     const gi=scoreGroupAtPoint(box,e.clientX,e.clientY,{after:armed==='B'&&Number.isInteger(box._loopA)?box._loopA:undefined});
     if(gi!==null){
       selectScoreGroup(box,gi,!armed,{x:e.clientX,y:e.clientY});
       if(armed==='A')box._setLoopPointA?.(gi,false);
       else if(armed==='B')box._setLoopPointB?.(gi,false);
       if(armed){box._loopPointArmed=null;box._paintLoopPoints?.();}
       host._tnmLastSeekAt=performance.now();
     }
   },{passive:true});
   host.addEventListener('click',e=>{
     if(performance.now()-(host._tnmLastSeekAt||0)<220||e.button!==0)return;
     const armed=box._loopPointArmed;
     const gi=scoreGroupAtPoint(box,e.clientX,e.clientY,{after:armed==='B'&&Number.isInteger(box._loopA)?box._loopA:undefined});
     if(gi!==null){
       selectScoreGroup(box,gi,!armed,{x:e.clientX,y:e.clientY});
       if(armed==='A')box._setLoopPointA?.(gi,false);
       else if(armed==='B')box._setLoopPointB?.(gi,false);
       if(armed){box._loopPointArmed=null;box._paintLoopPoints?.();}
       host._tnmLastSeekAt=performance.now();
     }
   });
   host.addEventListener('pointercancel',()=>{clearLong();down=null},{passive:true});
   host.addEventListener('contextmenu',e=>{
     const gi=scoreGroupAtPoint(box,e.clientX,e.clientY);if(gi===null)return;
     e.preventDefault();showScorePointMenu(box,e.clientX,e.clientY,gi);
   });
   if('requestIdleCallback' in window)requestIdleCallback(()=>prepareScoreMeasureHitMap(box,false),{timeout:1800});
   else setTimeout(()=>prepareScoreMeasureHitMap(box,false),500);
}
function monkeyRectForEvent(box,index){
   const evs=box._scoreMap?.events||[], idx=Math.max(0,Math.min(evs.length-1,Number(index)||0)), ev=evs[idx];
   if(!ev)return null;
   try{
     const c=box._osmd?.cursor;
     if(c&&typeof c.GNotesUnderCursor==='function'){
       const rs=(c.GNotesUnderCursor()||[]).map(g=>(g?.getSVGElement?.()||g?.getSVGGElement?.())?.getBoundingClientRect?.()).filter(r=>r&&r.width&&r.height);
       if(rs.length)return {left:Math.min(...rs.map(r=>r.left)),right:Math.max(...rs.map(r=>r.right)),top:Math.min(...rs.map(r=>r.top)),bottom:Math.max(...rs.map(r=>r.bottom))};
     }
   }catch(e){}
   const map=box._scoreNoteMap||buildScoreNoteMap(box), t=Number(ev.t);
   const rs=evs.map((x,i)=>({x,i})).filter(o=>Math.abs(Number(o.x.t)-t)<1e-8)
     .map(o=>map.find(x=>x.eventIndex===o.i)?.rect).filter(Boolean);
   if(rs.length)return {left:Math.min(...rs.map(r=>r.left)),right:Math.max(...rs.map(r=>r.right)),top:Math.min(...rs.map(r=>r.top)),bottom:Math.max(...rs.map(r=>r.bottom))};
   return map.find(x=>x.eventIndex===idx)?.rect||null;
}
function monkeySvg(){
   return '<svg viewBox="0 0 64 72" role="presentation"><circle cx="14" cy="25" r="10" class="ear"/><circle cx="50" cy="25" r="10" class="ear"/><circle cx="32" cy="28" r="19" class="head"/><ellipse cx="32" cy="39" rx="13" ry="9" class="muzzle"/><circle cx="25" cy="27" r="2.5" class="eye"/><circle cx="39" cy="27" r="2.5" class="eye"/><path d="M25 43 Q32 50 39 43" class="smile"/><ellipse cx="32" cy="61" rx="16" ry="8" class="body"/><path d="M18 56 Q7 48 8 40 M46 56 Q57 48 56 40" class="limb"/></svg>';
}
function ensureScoreMonkeys(box,count=1){
   const wanted=Math.max(1,Number(count)||1);
   if(box._scoreMonkeys&&box._scoreMonkeyCount===wanted&&box._scoreMonkeys.every(m=>m?.isConnected)){
     return box._scoreMonkeys;
   }
   const host=$('.tnm-practice-score .tnm-osmd',box);
   if(!host)return [];
   if(!host._tnmMonkeyPositionReady){
     if(getComputedStyle(host).position==='static')host.style.position='relative';
     host._tnmMonkeyPositionReady=true;
   }
   let layer=host.querySelector('.tnm-score-monkeys-layer');
   if(!layer){
     layer=document.createElement('div');layer.className='tnm-score-monkeys-layer';
     host.appendChild(layer);
   }
   const arr=[];
   for(let i=0;i<wanted;i++){
     let m=layer.querySelector('.tnm-score-monkey-live[data-monkey="'+i+'"]');
     if(!m){
       m=document.createElement('span');m.className='tnm-score-monkey-live';
       m.dataset.monkey=String(i);m.setAttribute('aria-hidden','true');m.innerHTML=monkeySvg();
       layer.appendChild(m);
     }
     arr.push(m);
   }
   [...layer.querySelectorAll('.tnm-score-monkey-live')].forEach((m,i)=>m.classList.toggle('unused',i>=wanted));
   box._scoreMonkeys=arr;box._scoreMonkeyCount=wanted;
   return arr;
}
function ensureScoreMonkey(box){return ensureScoreMonkeys(box,2)[0]||null;}
function getCursorGraphicalRects(box){
   const c=box._osmd?.cursor;
   if(!c)return [];
   try{
     const gs=typeof c.GNotesUnderCursor==='function'?(c.GNotesUnderCursor()||[]):[];
     return gs.map(g=>{
       const el=g?.getSVGElement?.()||g?.getSVGGElement?.();
       return el?.getBoundingClientRect?.();
     }).filter(r=>r&&r.width>0&&r.height>0);
   }catch(e){return [];}
}

function followerCursorRects(box,sourceGroup,hostRect){
   const key=Number(sourceGroup);
   const live=getCursorGraphicalRects(box);
   if(live.length){
     if(Number.isFinite(key)){
       const cache=box._scoreCursorRectCache instanceof Map?box._scoreCursorRectCache:(box._scoreCursorRectCache=new Map());
       cache.set(key,live.map(r=>({
         left:r.left-hostRect.left,right:r.right-hostRect.left,
         top:r.top-hostRect.top,bottom:r.bottom-hostRect.top
       })));
     }
     return live;
   }
   const cached=box._scoreCursorRectCache instanceof Map?box._scoreCursorRectCache.get(key):null;
   if(!cached?.length)return [];
   return cached.map(r=>({
     left:r.left+hostRect.left,right:r.right+hostRect.left,
     top:r.top+hostRect.top,bottom:r.bottom+hostRect.top,
     width:r.right-r.left,height:r.bottom-r.top
   }));
}
function refreshScoreFollowersAfterLayout(box){
   const st=box._scoreTransport;if(!st)return;
   const groups=st.groups||[];if(!groups.length)return;
   const gi=Math.max(0,Math.min(groups.length-1,
     Number.isFinite(st.actualGroup)?st.actualGroup:(Number.isFinite(st.currentGroup)?st.currentGroup:0)));
   const source=Number.isFinite(groups[gi]?.sourceGroupIndex)?groups[gi].sourceGroupIndex:gi;
   requestAnimationFrame(()=>{
     // OSMD can rebuild cursor graphics on zoom/reflow. Re-seek only the visual
     // cursor; WebAudio/MusicXML timing continues on the master audio clock.
     box._osmdCursorGroup=NaN;
     syncCursorToEvent(box,source);
     updateVisualCursor(box,gi);
     paintScoreLoopMarkers(box);
   });
}
function buildScoreActivityCache(box){
   const evs=box._scoreMap?.events||[], rests=box._scoreMap?.rests||[];
   const byStaff=new Map(), restByStaff=new Map(), keys=[];
   [...evs,...rests].forEach(e=>{
     const k=String(e.part??0)+':'+String(e.staff??0);
     if(!keys.includes(k))keys.push(k);
   });
   keys.sort((a,b)=>{const [ap,as]=a.split(':').map(Number),[bp,bs]=b.split(':').map(Number);return ap-bp||as-bs});
   keys.forEach(k=>{byStaff.set(k,[]);restByStaff.set(k,[])});
   evs.forEach(e=>{const k=String(e.part??0)+':'+String(e.staff??0);(byStaff.get(k)||[]).push(e)});
   rests.forEach(e=>{const k=String(e.part??0)+':'+String(e.staff??0);(restByStaff.get(k)||[]).push(e)});
   box._scoreActivity={keys,byStaff,restByStaff};
   return box._scoreActivity;
}
function activeStaffEventAt(box,key,t){
   const cache=box._scoreActivity||buildScoreActivityCache(box);
   const a=cache.byStaff.get(key)||[];
   // Arrays are short per staff and sorted by score time. Search backwards from
   // the last onset <= t so sustained/tied notes remain active.
   let lo=0,hi=a.length-1,best=-1;
   while(lo<=hi){const mid=(lo+hi)>>1;if(Number(a[mid].t)<=t+1e-7){best=mid;lo=mid+1}else hi=mid-1}
   for(let i=best;i>=0&&i>=best-8;i--){
     const e=a[i], d=Math.max(.0001,Number(e.d)||.0001);
     if(t>=Number(e.t)-1e-7&&t<Number(e.t)+d-1e-7)return e;
   }
   return null;
}
function scoreStaffKeys(box){
   return [...(box._scoreActivity||buildScoreActivityCache(box)).keys];
}
function syncPlaybackKeyboard(box,t){
   const on=!!$('.tnm-key-sync-check',box)?.checked;
   const pianoKeys=[...box.querySelectorAll('.tnm-piano-keys button[data-midi]')];
   const wasActive=new Set(pianoKeys.filter(k=>k.classList.contains('playback-active')).map(k=>Number(k.dataset.midi)));
   if(box._keyRetriggerTimers){box._keyRetriggerTimers.forEach(id=>clearTimeout(id));}
   box._keyRetriggerTimers=[];
   const clearKey=k=>{k.classList.remove('playback-active');k.style.removeProperty('--tnm-playback-color');k.style.removeProperty('--tnm-playback-color-2')};
   pianoKeys.forEach(clearKey);
   if(!on)return;
   const evs=box._scoreMap?.events||[];
   const transpose=(Number(box._transposeSemitones)||0)-(Number(box._scoreTransport?.mapTranspose)||0);
   // Staff colours follow the visible score order: top/RH = green, second/LH = yellow,
   // then blue, purple, cyan, orange... for any extra staves.
   const staffKeys=scoreStaffKeys(box);
   const palette=['#45c96b','#f3c52f','#3f8cff','#9b59e6','#22b8cf','#ff8a3d','#e75480','#42a5a5'];
   const staffColor=new Map(staffKeys.map((k,i)=>[k,palette[i%palette.length]]));
   const byMidi=new Map(), attacks=new Set();
   evs.forEach(e=>{
     const et=Number(e.t), dur=Math.max(.03,Number(e.d)||.03);
     if(!(t>=et-1e-7 && t<et+dur-1e-7))return;
     const midi=Number(e.midi)+transpose;
     const sk=String(e.part??0)+':'+String(e.staff??0);
     const color=staffColor.get(sk)||palette[0];
     if(!byMidi.has(midi))byMidi.set(midi,[]);
     if(!byMidi.get(midi).includes(color))byMidi.get(midi).push(color);
     // A fresh MusicXML note-on must visibly release/re-press even when the
     // preceding note has exactly the same pitch.
     if(Math.abs(t-et)<1e-5)attacks.add(midi);
   });
   const paint=(k,colors)=>{
     if(!colors?.length)return;
     k.classList.add('playback-active');
     k.style.setProperty('--tnm-playback-color',colors[0]);
     if(colors[1])k.style.setProperty('--tnm-playback-color-2',colors[1]);
   };
   pianoKeys.forEach(k=>{
     const midi=Number(k.dataset.midi), colors=byMidi.get(midi);
     if(!colors?.length)return;
     if(attacks.has(midi)&&wasActive.has(midi)){
       // Short key-up gap makes repeated notes read like a real finger lift,
       // without changing audio timing or the written duration.
       const id=setTimeout(()=>{if($('.tnm-key-sync-check',box)?.checked)paint(k,colors)},32);
       box._keyRetriggerTimers.push(id);
     }else paint(k,colors);
   });
}
function updateVisualCursor(box,index){
   const enabled=!!$('.tnm-monkey-check',box)?.checked;
   const keys=scoreStaffKeys(box),count=Math.max(1,keys.length);
   const monkeys=ensureScoreMonkeys(box,count);
   const host=$('.tnm-practice-score .tnm-osmd',box);if(!host)return;
   const groups=box._scoreTransport?.groups||[];
   const gi=Math.max(0,Math.min(groups.length-1,Number(index)||0)),tg=groups[gi];
   const t=Number(tg?.sourceT ?? tg?.t ?? box._scoreMap?.events?.[box._scoreTransport?.eventIndex||0]?.t ?? 0);
   syncPlaybackKeyboard(box,t);
   if(!enabled){monkeys.forEach(m=>m.classList.remove('show','hop'));return;}

   const hr=host.getBoundingClientRect();
   const laneEvent=new Map(),attackKeys=[];
   keys.forEach(k=>{
     const ev=activeStaffEventAt(box,k,t);
     if(!ev)return;
     laneEvent.set(k,ev);
     if(Math.abs(Number(ev.t)-t)<1e-5)attackKeys.push(k);
   });

   const sourceKey=Number.isFinite(tg?.sourceGroupIndex)?tg.sourceGroupIndex:gi;
   const rects=followerCursorRects(box,sourceKey,hr);
   const visualGroups=[];
   rects.forEach(r=>{
     const cy=(r.top+r.bottom)/2;
     let g=visualGroups.find(x=>Math.abs(x.cy-cy)<24);
     if(!g){g={cy,rects:[]};visualGroups.push(g)}
     g.rects.push(r);
   });
   visualGroups.sort((a,b)=>a.cy-b.cy);

   // Only a staff with a fresh note attack should move to a new cursor rectangle.
   // A staff sustaining a tied/long note keeps its own last rectangle.
   const sortedAttacks=attackKeys.slice().sort((a,b)=>keys.indexOf(a)-keys.indexOf(b));
   const assigned=new Map();
   if(sortedAttacks.length&&visualGroups.length){
     if(sortedAttacks.length===visualGroups.length){
       sortedAttacks.forEach((k,i)=>assigned.set(k,visualGroups[i]));
     }else if(sortedAttacks.length===1){
       const k=sortedAttacks[0],idx=keys.indexOf(k),prev=box._scoreMonkeyRectsByStaff?.[k];
       let g=null;
       // Prefer the graphical group that is nearest this staff's previous lane.
       if(prev?.cy!=null){
         g=visualGroups.reduce((a,b)=>Math.abs(b.cy-prev.cy)<Math.abs(a.cy-prev.cy)?b:a,visualGroups[0]);
       }else{
         // If there is no previous lane yet, use staff order only when several
         // graphical groups are visible; otherwise the single group is exact.
         g=visualGroups[Math.min(idx,visualGroups.length-1)]||visualGroups[0];
       }
       assigned.set(k,g);
     }else{
       // When OSMD exposes fewer graphical groups than simultaneous attacks,
       // map by staff order and never borrow a rectangle from another staff.
       sortedAttacks.forEach((k,i)=>{
         const staffIndex=keys.indexOf(k);
         const g=visualGroups[Math.min(staffIndex,visualGroups.length-1)];
         if(g)assigned.set(k,g);
       });
     }
   }

   box._scoreMonkeyRectsByStaff=box._scoreMonkeyRectsByStaff||{};
   box._scoreMonkeyLastGroup=box._scoreMonkeyLastGroup||{};
   const revision=Number(box._scoreLayoutRevision)||0;

   keys.forEach((k,i)=>{
     const m=monkeys[i];if(!m)return;
     const ev=laneEvent.get(k);
     if(!ev){m.classList.remove('show','hop');return;}

     const g=assigned.get(k);
     const prev=box._scoreMonkeyRectsByStaff[k];
     let r=g?{
       left:Math.min(...g.rects.map(x=>x.left)),
       right:Math.max(...g.rects.map(x=>x.right)),
       top:Math.min(...g.rects.map(x=>x.top)),
       bottom:Math.max(...g.rects.map(x=>x.bottom))
     }:((prev&&prev.revision===revision)?prev:null);

     if(!r){m.classList.remove('show','hop');return;}

     // Prevent cross-staff swaps inside the same layout only. Zoom/reflow starts
     // a new revision, so an old Y position can never hold the monkey back.
     if(prev&&prev.revision===revision&&g){
       const newCy=(r.top+r.bottom)/2;
       if(Math.abs(newCy-prev.cy)>70&&Math.abs(r.left-prev.left)<220)r=prev;
     }

     const left=Math.max(0,r.left-hr.left+(r.right-r.left)/2-15);
     const top=Math.max(0,r.top-hr.top-30);
     m.style.left=left+'px';m.style.top=top+'px';m.classList.add('show');

     const mark=k+'|'+Number(ev.t);
     if(box._scoreMonkeyLastGroup[k]!==mark){
       box._scoreMonkeyLastGroup[k]=mark;
       try{
         m.getAnimations?.().forEach(a=>{if(a.id==='tnmMonkeyHop')a.cancel()});
         const a=m.animate(
           [{transform:'translateY(0) scale(.99)'},{transform:'translateY(-4px) scale(1.025)'},{transform:'translateY(0) scale(1)'}],
           {duration:105,easing:'ease-out'}
         );a.id='tnmMonkeyHop';
       }catch(e){}
     }
     box._scoreMonkeyRectsByStaff[k]={...r,cy:(r.top+r.bottom)/2,revision};
   });
   box._scoreMonkeyRects=rects;
}
function findMeasureStartGroup(box,groupIndex){
   const groups=box._scoreTransport?.groups||[];
   if(!groups.length)return 0;
   const gi=Math.max(0,Math.min(groups.length-1,Number(groupIndex)||0));
   const measure=Number(groups[gi]?.measure ?? groups[gi]?.events?.[0]?.measure ?? 0);
   for(let i=gi;i>=0;i--){
     if(Number(groups[i]?.measure ?? groups[i]?.events?.[0]?.measure ?? 0)!==measure)return i+1;
   }
   return 0;
 }
 function getCurrentMeasureStartGroup(box){
   const st=box._scoreTransport, groups=st?.groups||[];
   if(!groups.length)return 0;
   const gi=Math.max(0,Math.min(groups.length-1,
     Number.isFinite(st.activeGroup)?st.activeGroup:(Number.isFinite(st.currentGroup)?st.currentGroup:(Number.isFinite(st.index)?Math.max(0,st.index-1):0))));
   return findMeasureStartGroup(box,gi);
 }
 function preparePlaybackFromMeasure(box,groupIndex){
   const st=box._scoreTransport, groups=st?.groups||[];
   if(!st||!groups.length)return 0;
   const gi=Math.max(0,Math.min(groups.length-1,Number(groupIndex)||0));
   const start=findMeasureStartGroup(box,gi);
   st.index=start; st.eventIndex=0; st.currentGroup=start; st.activeGroup=start; st.actualGroup=start; st.resumeIndex=start;
   syncCursorToEvent(box,start);
   updateVisualCursor(box,start);
   return start;
 }
 function preparePlaybackFromGroup(box,groupIndex){
   const st=box._scoreTransport, groups=st?.groups||[];
   if(!st||!groups.length)return 0;
   const gi=Math.max(0,Math.min(groups.length-1,Number(groupIndex)||0));
   st.index=gi;st.eventIndex=Number(groups[gi]?.firstEventIndex)||0;st.currentGroup=gi;st.activeGroup=gi;st.actualGroup=gi;st.resumeIndex=gi;
   const visualIndex=Number.isFinite(groups[gi]?.sourceGroupIndex)?groups[gi].sourceGroupIndex:gi;
   syncCursorToEvent(box,visualIndex);updateVisualCursor(box,gi);
   return gi;
 }
 function ensureTransportGroups(box){
   const st=box._scoreTransport;
   if(!st)return [];
   if(st.groups?.length)return st.groups;
   const events=box._scoreMap?.events||[];
   const groups=[]; let last=null;
   events.forEach((ev,eventIndex)=>{
     const key=Number(ev.t).toFixed(8);
     if(!last || last.key!==key){last={key,t:ev.t,events:[],firstEventIndex:eventIndex};groups.push(last);}
     last.events.push(ev);
   });
   st.groups=groups;
   return groups;
 }
 function seekMeasure(box,dir){
   const ev=box._scoreMap?.events||[];
   const st=box._scoreTransport;
   if(!ev.length||!st)return false;
   const wasPlaying=!!st.playing;
   if(wasPlaying)stopScoreTransport(box);
   const groups=ensureTransportGroups(box);
   if(!groups.length)return false;
   const currentGroup=Math.max(0,Math.min(groups.length-1,
     Number.isFinite(st.actualGroup)?st.actualGroup:(Number.isFinite(st.activeGroup)?st.activeGroup:(Number.isFinite(st.currentGroup)?st.currentGroup:0))));
   const currentMeasure=Number(groups[currentGroup]?.measure ?? groups[currentGroup]?.events?.[0]?.measure ?? 0);
   let targetGroup=currentGroup;
   if(dir<0){
     for(let g=currentGroup-1;g>=0;g--){
       if(Number(groups[g]?.events?.[0]?.measure||0)<currentMeasure){
         targetGroup=findMeasureStartGroup(box,g); break;
       }
     }
   }else{
     for(let g=currentGroup+1;g<groups.length;g++){
       if(Number(groups[g]?.events?.[0]?.measure||0)>currentMeasure){
         targetGroup=findMeasureStartGroup(box,g); break;
       }
     }
   }
   const moved=targetGroup!==currentGroup;
   preparePlaybackFromMeasure(box,targetGroup);
   st.resumeIndex=targetGroup;st.pausedExact=false;st.skipCountInOnce=false;
   return moved;
 }
 function nextMeasureMetronomeSync(box){
   return nextScoreBeat(box);
 }

 function toggleScoreMetronome(box){
   const m=box._metronome=box._metronome||{on:false};m.on=!m.on;
   const btn=$('.tnm-metronome-toggle',box);
   if(btn){btn.classList.toggle('active',m.on);btn.setAttribute('aria-pressed',String(m.on));}
   if(m.on&&box._scoreTransport?.playing)startScoreMetronome(box);
   else stopScoreMetronome(box);
 }

 function tnmMixerLevel(box,key,fallback){
   const v=Number(box?._mixerVolumes?.[key]);
   return Number.isFinite(v)?Math.max(0,Math.min(1,v)):fallback;
 }
 function setupPracticeMixer(box,backingAudio,demoAudio){
   const mixer=$('.tnm-practice-mixer',box);if(!mixer)return;
   const defaults={tempo:.75,melody:.88,beat:.80,demo:.80};
   let saved={};
   try{saved=JSON.parse(localStorage.getItem('tnmPracticeMixerV33')||'{}')||{}}catch(e){}
   box._mixerVolumes={...defaults,...saved};
   const apply=(key,val)=>{
     const v=Math.max(0,Math.min(1,Number(val)));
     box._mixerVolumes[key]=v;
     if(key==='melody'&&window.TNMPianoAudio?.setMasterVolume)window.TNMPianoAudio.setMasterVolume(v);
     if(key==='beat'&&backingAudio)backingAudio.volume=v;
     if(key==='demo'&&demoAudio)demoAudio.volume=v;
     if((key==='beat'||key==='demo')&&box._practiceTracks)updatePracticeTrackGain(box,key);
     try{localStorage.setItem('tnmPracticeMixerV33',JSON.stringify(box._mixerVolumes))}catch(e){}
   };
   mixer.querySelectorAll('input[data-mix]').forEach(sl=>{
     const key=sl.dataset.mix;
     const v=Number(box._mixerVolumes[key]??defaults[key]??.8);
     sl.value=String(Math.round(v*100));
     const out=sl.closest('label')?.querySelector('b');
     if(out)out.textContent=sl.value+'%';
     apply(key,v);
     sl.addEventListener('input',()=>{
       const nv=Math.max(0,Math.min(1,Number(sl.value)/100));
       if(out)out.textContent=Math.round(nv*100)+'%';
       apply(key,nv);
     });
   });
 }
 function cancelCountInVoice(box,from=0){
   box._countSources=(box._countSources||[]).filter(v=>{
     if(v.end<from)return true;
     v.nodes.forEach(n=>{try{n.stop(Math.max(from,0))}catch(e){}});return false;
   });
   if(Array.isArray(box?._countInVoiceTimers)){box._countInVoiceTimers.forEach(clearTimeout);box._countInVoiceTimers=[];}
   try{window.speechSynthesis?.cancel()}catch(_e){}
 }

 function stopScoreMetronome(box){
   const m=box._metronome;if(!m)return;
   m.running=false;
   if(m.timer)clearInterval(m.timer);m.timer=null;
   (m.sources||[]).forEach(v=>v.nodes.forEach(n=>{try{n.stop()}catch(e){}}));m.sources=[];
 }

 function startScoreMetronome(box){
   const m=box._metronome=box._metronome||{on:false};
   stopScoreMetronome(box);
   if(!m.on||!box._scoreTransport?.playing)return;
   const ac=box._scoreAudio?.ctx;if(!ac)return;
   m.running=true;m.from=Math.max(ac.currentTime+.018,box._scoreTransport._clock?.at||0);
   // A separate cursor, but the exact same score clock and beat grid as melody.
   box._scoreTransport._tick?.();
 }

 function playMetronomeClickAt(box,t,accent){
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;
   if(!ac)return;
   const o=ac.createOscillator(),g=ac.createGain();
   const noise=ac.createBufferSource();
   const buf=ac.createBuffer(1,Math.max(1,Math.floor(ac.sampleRate*.032)),ac.sampleRate);
   const d=buf.getChannelData(0);
   for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(ac.sampleRate*.0035));
   noise.buffer=buf;
   o.type='triangle';o.frequency.setValueAtTime(accent?1900:1500,t);
   g.gain.setValueAtTime(.0001,t);
   const mix=tnmMixerLevel(box,'tempo',.75);if(mix<=.001)return;
   g.gain.exponentialRampToValueAtTime((accent?.16:.11)*mix,t+.001);
   g.gain.exponentialRampToValueAtTime(.0001,t+.032);
   o.connect(g);noise.connect(g);g.connect(ac.destination);
   o.start(t);noise.start(t);o.stop(t+.038);noise.stop(t+.038);
   const m=box._metronome=box._metronome||{};
   m.sources=(m.sources||[]).filter(v=>v.at+.05>ac.currentTime);
   m.sources.push({at:t,nodes:[o,noise]});
 }
 function playCountInAt(box,t,accent,last,beatNumber=null,beatSeconds=.5,deadline=Infinity){
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;
   if(!ac)return;
   // Count-in cue: two wooden drumsticks/claves striking each other.
   // It is intentionally different from the regular metronome click used
   // after playback starts. The final count is slightly stronger.
   const hit=(when,freq,level,dur)=>{
     const o=ac.createOscillator(),g=ac.createGain(),noise=ac.createBufferSource();
     const buf=ac.createBuffer(1,Math.max(1,Math.floor(ac.sampleRate*dur)),ac.sampleRate);
     const d=buf.getChannelData(0);
     for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/(ac.sampleRate*.0018));
     noise.buffer=buf;
     o.type='triangle'; o.frequency.setValueAtTime(freq,when);
     g.gain.setValueAtTime(.0001,when);
     g.gain.exponentialRampToValueAtTime(level,when+.0006);
     g.gain.exponentialRampToValueAtTime(.0001,when+dur);
     o.connect(g); noise.connect(g); g.connect(ac.destination);
     o.start(when); noise.start(when); o.stop(when+dur+.005); noise.stop(when+dur+.005);
     box._countSources=box._countSources||[];box._countSources.push({at:when,end:when+dur+.005,nodes:[o,noise]});
   };
   const mix=tnmMixerLevel(box,'tempo',.75);if(mix<=.001)return;
   const strength=(last?.22:(accent?.18:.13))*mix;
   hit(t,1180,strength,.026);
   hit(t+.010,860,strength*.82,.022);
   if(beatNumber!==null&&beatNumber!==undefined&&Number.isFinite(Number(beatNumber)))scheduleCountInNumber(box,t,Number(beatNumber),beatSeconds,deadline);
 }




 function practiceAudioElements(box){
   return {beat:$('.tnm-backing',box),demo:$('.tnm-demo-audio',box)};
 }
 function practiceAudioBaseTempo(box){
   return Math.max(30,Math.min(300,Number(box._lessonTempo||box._xmlTempo||60)));
 }
 function practiceTempoRate(box){
   const current=Math.max(30,Math.min(300,Number((box._scoreTransport?.playing?box._scoreTransport.bpm:$('.tempo',box)?.value)||practiceAudioBaseTempo(box))));
   return Math.max(.25,Math.min(4,current/practiceAudioBaseTempo(box)));
 }
 function practicePitchRatio(box){
   const st=Math.max(-12,Math.min(12,Number(box._scoreTransport?.playing?box._scoreTransport.pitch:box._transposeSemitones)||0));
   return Math.pow(2,st/12);
 }
 function practiceEnabledModes(box){
   if(!(box._practiceAudioEnabled instanceof Set))box._practiceAudioEnabled=new Set();
   return box._practiceAudioEnabled;
 }
 function practiceAudioFallbackNotice(box){
   const fallback=[...practiceEnabledModes(box)].filter(mode=>{
     const tr=practiceTrackState(box,mode);return tr.fallback&&!tr.buffer;
   });
   return fallback.length?' · '+fallback.map(m=>m==='beat'?'Beat':'Vocal').join('/')+': chế độ âm thanh dự phòng, chưa đổi tone hoặc đồng bộ chính xác. Hãy dùng file upload lên website hoặc nguồn cho phép CORS.':'';
 }
 function practiceTrackState(box,mode){
   box._practiceTracks=box._practiceTracks||{};
   if(!box._practiceTracks[mode]){
     box._practiceTracks[mode]={
       buffer:null,loading:null,fallback:false,media:null,url:'',
       gain:null,master:null,source:null,grainTimer:null,grainSources:new Set(),
       nextWhen:0,nextSource:0,tempoRate:1,pitchRatio:1,prevGrainSource:null
     };
   }
   return box._practiceTracks[mode];
 }
 function practiceTrackUrl(box,mode){
   const a=practiceAudioElements(box)[mode];
   return a?.currentSrc||a?.getAttribute('src')||'';
 }
 function practiceCurrentScoreQ(box,when=null){
   const st=box._scoreTransport,ac=box._scoreAudio?.ctx;
   if(st?.playing&&st._clock&&ac)return scoreClockAt(box,when??ac.currentTime).q;
   return Number(st?.groups?.[st.actualGroup||0]?.t)||0;
 }

 function tnmDeviceSyncMs(){try{const v=Number(localStorage.getItem('hn-sync-ms'));return Number.isFinite(v)?Math.max(-400,Math.min(400,v)):0}catch(e){return 0}}
 function tnmSetDeviceSyncMs(v){try{localStorage.setItem('hn-sync-ms',String(Math.round(v)))}catch(e){}}
 function practiceAudioOffsetSeconds(box,scoreQ,mode){
   // V10.2: độ lệch căn beat/vocal (giây = vị trí ô nhịp 1 trong file), lưu ở data/audio_offsets.json
   const lead=(Number(box._audioOffsets&&box._audioOffsets[mode])||0)+tnmDeviceSyncMs()/1000;
   return Math.max(0,Number(scoreQ||0)*60/practiceAudioBaseTempo(box)+lead);
 }
 function updatePracticeTrackGain(box,mode){
   const tr=practiceTrackState(box,mode);
   const v=Math.max(0,Math.min(1,Number(box._mixerVolumes?.[mode]??.8)));
   const node=tr.master||tr.gain;
   if(node?.gain){
     const ac=node.context;
     try{
       node.gain.cancelScheduledValues(ac.currentTime);
       node.gain.setTargetAtTime(v,ac.currentTime,.012);
     }catch(e){node.gain.value=v}
   }
   if(tr.media)tr.media.volume=v;
 }
 async function loadPracticeTrackBuffer(box,mode){
   const tr=practiceTrackState(box,mode),url=practiceTrackUrl(box,mode);
   if(!url)return null;
   if(tr.buffer&&tr.url===url)return tr.buffer;
   if(tr.loading&&tr.url===url)return tr.loading;
   tr.url=url;tr.buffer=null;tr.fallback=false;
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;
   if(!ac)return null;
   tr.loading=(async()=>{
     try{
       const r=await fetch(url,{credentials:'same-origin',cache:'default'});
       if(!r.ok)throw Error('HTTP '+r.status);
       const ab=await r.arrayBuffer();
       const decoded=await tnmDecodeAudio(ac,ab.slice(0));
       tr.buffer=decoded;tr.fallback=false;return decoded;
     }catch(e){
       // Non-CORS external hosts cannot enter the shared WebAudio DSP path.
       tr.fallback=true;tr.media=practiceAudioElements(box)[mode]||null;
       return null;
     }finally{tr.loading=null}
   })();
   return tr.loading;
 }
 function clearPracticeGrains(tr,fade=0,at=null){
   if(tr.grainTimer){clearInterval(tr.grainTimer);tr.grainTimer=null;}
   const master=tr.master,ac=master?.context||tr.gain?.context;
   const sources=[...(tr.grainSources||new Set())];if(tr.source)sources.push(tr.source);
   tr.source=null;tr.master=null;tr.gain=null;tr.grainSources=new Set();tr.prevGrainSource=null;
   if(!ac){sources.forEach(s=>{try{s.stop()}catch(e){}});return;}
   const when=Math.max(ac.currentTime,Number(at)||ac.currentTime),end=when+Math.max(0,fade);
   try{
     master.gain.cancelScheduledValues(when);
     master.gain.setValueAtTime(Math.max(.0001,master.gain.value),when);
     master.gain.exponentialRampToValueAtTime(.0001,Math.max(when+.001,end));
   }catch(e){}
   sources.forEach(source=>{try{source.stop(end+.002)}catch(e){}});
   const retired=tr.retired=(tr.retired||[]).filter(r=>r.end>ac.currentTime);
   const record={sources,master,end};retired.push(record);
   setTimeout(()=>{
     sources.forEach(source=>{try{source.disconnect()}catch(e){}});
     try{master?.disconnect()}catch(e){}
     tr.retired=(tr.retired||[]).filter(r=>r!==record);
   },Math.max(0,(end-ac.currentTime+.03)*1000));
 }

 function stopPracticeTrack(box,mode,reset=false){
   const tr=practiceTrackState(box,mode);
   tr.generation=(tr.generation||0)+1;
   if(tr.startTimer)clearTimeout(tr.startTimer);tr.startTimer=null;
   clearPracticeGrains(tr,reset?0:.012);
   (tr.retired||[]).forEach(r=>{
     const ac=r.master?.context,now=ac?.currentTime||0,cut=now+(reset?0:.012);
     try{r.master.gain.cancelScheduledValues(now);r.master.gain.setValueAtTime(Math.max(.0001,r.master.gain.value),now);r.master.gain.exponentialRampToValueAtTime(.0001,cut+.001)}catch(e){}
     r.sources.forEach(s=>{try{s.stop(cut+.002)}catch(e){}});
     setTimeout(()=>{try{r.master?.disconnect()}catch(e){}},reset?5:25);
   });tr.retired=[];
   if(tr.media){
     try{tr.media.pause();if(reset)tr.media.currentTime=0}catch(e){}
   }
 }
 function stopPracticeAudio(box,reset=false){
   ['beat','demo'].forEach(mode=>stopPracticeTrack(box,mode,reset));
   if(box._practiceDriftTimer){clearInterval(box._practiceDriftTimer);box._practiceDriftTimer=null}
 }
 function cancelPracticeEndingTail(box,stopNow=false){
   if(box?._practiceEndingTimers){box._practiceEndingTimers.forEach(clearTimeout);box._practiceEndingTimers=[];}
   if(box?._practiceEndingIntervals){box._practiceEndingIntervals.forEach(clearInterval);box._practiceEndingIntervals=[];}
   if(stopNow&&box)stopPracticeAudio(box,true);
 }
 function finishPracticeAudioWithTail(box){
   if(!box)return;
   cancelPracticeEndingTail(box,false);
   const enabled=[...practiceEnabledModes(box)];
   if(!enabled.length){stopPracticeAudio(box,true);return;}
   if(box._practiceDriftTimer){clearInterval(box._practiceDriftTimer);box._practiceDriftTimer=null;}
   const st=box._scoreTransport||{};
   const ts=getActiveMetronomeTimeSignature(box)||box._timeSignature||{beats:4,beatType:4};
   const bpm=Math.max(20,Number(st.bpm||$('.tempo',box)?.value||box._lessonTempo||60));
   const beatSec=metronomeBeatSecondsForSignature(ts,bpm);
   // Cho Beat/Vocal chạy thêm 4.5 ô; 2 ô cuối fade dần để phần kết không bị cụt.
   const totalSec=Math.max(.8,beatSec*Math.max(1,Number(ts.beats)||4)*4.5);
   const fadeSec=Math.min(totalSec*.55,Math.max(.6,beatSec*Math.max(1,Number(ts.beats)||4)*2));
   const fadeStart=Math.max(0,totalSec-fadeSec);
   box._practiceEndingTimers=[];box._practiceEndingIntervals=[];
   const startFade=()=>{
     enabled.forEach(mode=>{
       const tr=practiceTrackState(box,mode),base=Math.max(0,Math.min(1,Number(box._mixerVolumes?.[mode]??.8)));
       const node=tr.master||tr.gain;
       if(node?.gain){
         try{
           const ac=node.context,now=ac.currentTime,val=Math.max(.0001,Number(node.gain.value)||base||.0001);
           node.gain.cancelScheduledValues(now);node.gain.setValueAtTime(val,now);node.gain.exponentialRampToValueAtTime(.0001,now+fadeSec);
         }catch(_e){}
       }
       if(tr.media&&!tr.media.paused){
         const a=tr.media,startVol=Math.max(0,Math.min(1,Number(a.volume)||base));
         const started=performance.now();
         const iv=setInterval(()=>{
           const p=Math.max(0,Math.min(1,(performance.now()-started)/(fadeSec*1000)));
           try{a.volume=startVol*(1-p)}catch(_e){}
           if(p>=1){clearInterval(iv);box._practiceEndingIntervals=box._practiceEndingIntervals.filter(x=>x!==iv);}
         },45);
         box._practiceEndingIntervals.push(iv);
       }
     });
   };
   box._practiceEndingTimers.push(setTimeout(startFade,Math.round(fadeStart*1000)));
   box._practiceEndingTimers.push(setTimeout(()=>{
     enabled.forEach(mode=>{
       const tr=practiceTrackState(box,mode);
       if(tr.media){try{tr.media.pause();tr.media.currentTime=0;tr.media.volume=Math.max(0,Math.min(1,Number(box._mixerVolumes?.[mode]??.8)))}catch(_e){}}
       clearPracticeGrains(tr,0);
     });
     box._practiceEndingTimers=[];
   },Math.round(totalSec*1000)+80));
 }
 function applyPracticeAudioRate(box){
   const rate=practiceTempoRate(box);
   ['beat','demo'].forEach(mode=>{
     const tr=practiceTrackState(box,mode);
     if(tr.media){
       try{
         tr.media.preservesPitch=true;
         if('webkitPreservesPitch' in tr.media)tr.media.webkitPreservesPitch=true;
         tr.media.playbackRate=rate;
       }catch(e){}
     }
   });
 }
 async function warmPracticeAudioMode(box,mode,forceDecode=false){
   const a=practiceAudioElements(box)[mode];if(!a)return false;
   const tr=practiceTrackState(box,mode);tr.media=a;
   updatePracticeTrackGain(box,mode);
   // Keep long Beat/Vocal files light: metadata/media streaming is enough for
   // normal playback and tempo changes. Full decode is deferred until a real
   // pitch transpose is requested, where the WebAudio path is required.
   const needsDecode=!!forceDecode||Math.abs(Number(box._transposeSemitones)||0)>.0001||Math.abs(practiceTempoRate(box)-1)>.008;
   if(needsDecode){
     const b=await loadPracticeTrackBuffer(box,mode);if(b)return true;
   }
   // Streaming media path: keep drift correction active without holding a fully
   // decoded copy of long audio in memory.
   tr.fallback=true;
   try{a.preload='metadata';if(a.readyState<1)a.load()}catch(e){}
   if(a.readyState>=1)return true;
   return new Promise(resolve=>{
     let done=false;
     const finish=v=>{if(done)return;done=true;clearTimeout(timer);a.removeEventListener('loadedmetadata',ok);a.removeEventListener('canplay',ok);a.removeEventListener('error',bad);resolve(v)};
     const ok=()=>finish(true),bad=()=>finish(false),timer=setTimeout(()=>finish(a.readyState>=1),1300);
     a.addEventListener('loadedmetadata',ok,{once:true});a.addEventListener('canplay',ok,{once:true});a.addEventListener('error',bad,{once:true});
   });
 }
 function warmEnabledPracticeAudio(box){
   const force=true; // Shared AudioContext for both neutral and transposed playback.
   return Promise.all([...practiceEnabledModes(box)].map(mode=>warmPracticeAudioMode(box,mode,force)));
 }
 function preloadAllPracticeAudio(box,forceDecode=false){
   const jobs=[];
   const els=practiceAudioElements(box);
   ['beat','demo'].forEach(mode=>{if(els[mode])jobs.push(warmPracticeAudioMode(box,mode,forceDecode))});
   return Promise.allSettled(jobs);
 }

 const TNM_HANN_CURVE=(()=>{
   const n=96,a=new Float32Array(n);
   for(let i=0;i<n;i++)a[i]=Math.max(.0001,.5-.5*Math.cos(2*Math.PI*i/(n-1)));
   return a;
 })();
 function tnmCreateTrackMaster(box,tr,when,fadeIn=.045){
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;if(!ac)return null;
   const master=ac.createGain(),vol=Math.max(.0001,Math.min(1,Number(box._mixerVolumes?.[tr===practiceTrackState(box,'beat')?'beat':'demo']??.8)));
   master.gain.setValueAtTime(.0001,Math.max(ac.currentTime,when));
   master.gain.exponentialRampToValueAtTime(vol,Math.max(ac.currentTime,when)+fadeIn);
   master.connect(ac.destination);tr.master=master;tr.gain=master;
   return master;
 }
 function tnmWsolaSnapOffset(tr,buf,expected,pitch,hop){
   if(!Number.isFinite(tr.prevGrainSource))return Math.max(0,expected);
   const ch=buf.getChannelData(0),sr=buf.sampleRate;
   const target=tr.prevGrainSource+hop*pitch;
   const ref0=Math.max(0,Math.floor(target*sr));
   const base=Math.max(0,Math.floor(expected*sr));
   const search=Math.max(4,Math.floor(sr*.006));   // ±6 ms only: quality correction, not timing drift.
   const step=Math.max(2,Math.floor(sr*.0015));
   const len=Math.max(48,Math.floor(sr*.0035));
   let best=base,bestScore=-Infinity;
   for(let off=-search;off<=search;off+=step){
     const c=base+off;if(c<0||c+len>=ch.length||ref0+len>=ch.length)continue;
     let dot=0,aa=0,bb=0;
     for(let i=0;i<len;i+=2){
       const x=ch[ref0+i],y=ch[c+i];dot+=x*y;aa+=x*x;bb+=y*y;
     }
     const score=dot/Math.sqrt((aa+.000001)*(bb+.000001));
     if(score>bestScore){bestScore=score;best=c}
   }
   return Math.max(0,best/sr);
 }
 function startDirectPracticeTrack(box,mode,when,offset){
   const tr=practiceTrackState(box,mode),buf=tr.buffer;
   if(!buf||offset>=buf.duration-.01)return false;
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;if(!ac)return false;
   const start=Math.max(ac.currentTime+.001,Number(when)||ac.currentTime+.001);
   const master=tnmCreateTrackMaster(box,tr,start,.04);if(!master)return false;
   const src=ac.createBufferSource();src.buffer=buf;src.playbackRate.setValueAtTime(1,start);
   src.connect(master);tr.source=src;tr.startedAt=start;tr.offset=offset;
   src.onended=()=>{if(tr.source===src)tr.source=null};
   src.start(start,Math.max(0,offset));
   return true;
 }
 function scheduleGranularTrack(box,mode){
   const tr=practiceTrackState(box,mode),buf=tr.buffer;
   if(!buf||!practiceEnabledModes(box).has(mode))return;
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;if(!ac)return;

   // High-quality OLA/WSOLA: longer Hann-window grains give much cleaner
   // polyphonic Beat/Vocal than the old 100 ms trapezoid grains. Scheduling
   // 300 ms ahead keeps the audio thread independent from UI/cursor rendering.
   const pitch=Math.max(.5,Math.min(2,Number(tr.pitchRatio)||1));
   const deviation=Math.max(Math.abs(Math.log2(pitch))*12,Math.abs(Number(tr.tempoRate||1)-1)*8);
   const GRAIN=deviation>4?.220:.180;
   const HOP=GRAIN/6;
   const AHEAD=Math.max(.300,(box._scoreTransport?._workAhead||0)-ac.currentTime+.25);
   if(!tr.master)tnmCreateTrackMaster(box,tr,tr.nextWhen,.035);
   if(tr.nextWhen<ac.currentTime-.020){
     const skipped=Math.ceil((ac.currentTime+.005-tr.nextWhen)/HOP);
     tr.nextWhen+=skipped*HOP;tr.nextSource+=skipped*HOP*tr.tempoRate;
   }
   while(tr.nextWhen<ac.currentTime+AHEAD){
     const expected=Math.max(0,Number(tr.nextSource)||0);
     if(expected>=buf.duration-.02){clearPracticeGrains(tr,.035);return}
     const sourcePos=tnmWsolaSnapOffset(tr,buf,expected,pitch,HOP);
     const inputDur=Math.min(GRAIN*pitch,Math.max(.001,buf.duration-sourcePos));
     const src=ac.createBufferSource(),g=ac.createGain();
     src.buffer=buf;src.playbackRate.setValueAtTime(pitch,tr.nextWhen);
     // Hann curve removes clicks/phasiness at grain boundaries; 6-way overlap
     // is normalized by 1/3 so level stays essentially unchanged.
     g.gain.setValueCurveAtTime(TNM_HANN_CURVE,tr.nextWhen,GRAIN);
     g.gain.setValueAtTime(.0001,tr.nextWhen+GRAIN);
     src.connect(g);g.connect(tr.master);
     tr.grainSources.add(src);
     src.onended=()=>{tr.grainSources.delete(src);try{src.disconnect();g.disconnect()}catch(e){}};
     try{src.start(tr.nextWhen,sourcePos,inputDur)}catch(e){}
     tr.prevGrainSource=sourcePos;
     tr.nextWhen+=HOP;
     // Canonical source cursor is never altered by WSOLA snapping, so the track
     // stays exactly locked to MusicXML time over the whole song.
     tr.nextSource=expected+HOP*tr.tempoRate;
   }
 }
 function startGranularTrackAt(box,mode,when,offset){
   const tr=practiceTrackState(box,mode);if(!tr.buffer)return false;
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;if(!ac)return false;
   tr.nextWhen=Math.max(ac.currentTime+.001,Number(when)||ac.currentTime+.001);
   tr.nextSource=Math.max(0,Number(offset)||0);
   tr.tempoRate=practiceTempoRate(box);
   tr.pitchRatio=practicePitchRatio(box);
   tr.prevGrainSource=null;
   tnmCreateTrackMaster(box,tr,tr.nextWhen,.045);
   scheduleGranularTrack(box,mode);
   tr.grainTimer=setInterval(()=>{
     if(!practiceEnabledModes(box).has(mode)){clearPracticeGrains(tr,.035);return}
     scheduleGranularTrack(box,mode);
   },36);
   return true;
 }
 function startPracticeTrackAt(box,mode,scheduledContextTime,scoreQ){
   if(!practiceEnabledModes(box).has(mode))return;
   const tr=practiceTrackState(box,mode);
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;if(!ac)return;
   const requested=Number(scheduledContextTime)||ac.currentTime+.025;
   const when=Math.max(ac.currentTime+.001,requested);
   const offset=practiceAudioOffsetSeconds(box,scoreQ,mode)+(when-requested)*practiceTempoRate(box);
   tr.generation=(tr.generation||0)+1;const generation=tr.generation;
   if(tr.startTimer)clearTimeout(tr.startTimer);tr.startTimer=null;
   clearPracticeGrains(tr,.008,when);
   if(tr.media&&!tr.media.paused)tr.media.pause();
   updatePracticeTrackGain(box,mode);

   if(tr.buffer){
     const neutralTempo=Math.abs(practiceTempoRate(box)-1)<.0005;
     const neutralPitch=Math.abs(practicePitchRatio(box)-1)<.0005;
     if(neutralTempo&&neutralPitch)startDirectPracticeTrack(box,mode,when,offset);
     else startGranularTrackAt(box,mode,when,offset);
     return;
   }
   if(tr.media){
     // Fallback for external servers that block CORS. Tempo remains synchronized,
     // but exact independent pitch-shift requires the decoded WebAudio path.
     const a=tr.media,rate=practiceTempoRate(box);
     try{
       a.preservesPitch=true;
       if('webkitPreservesPitch' in a)a.webkitPreservesPitch=true;
       a.playbackRate=rate;
       a.volume=Math.max(0,Math.min(1,Number(box._mixerVolumes?.[mode]??.8)));
       a.currentTime=Math.min(offset,Number.isFinite(a.duration)&&a.duration>0?Math.max(0,a.duration-.04):offset);
     }catch(e){}
     const delay=Math.max(0,(when-ac.currentTime)*1000);
     const go=()=>{
       tr.startTimer=null;
       if(tr.generation!==generation||!box._scoreTransport?.playing||!practiceEnabledModes(box).has(mode))return;
       try{a.currentTime=offset+Math.max(0,ac.currentTime-when)*rate}catch(e){}
       a.play().catch(()=>{});
     };
     if(delay>1)tr.startTimer=setTimeout(go,delay);else go();
   }
 }
 function startPracticeAudioWithScore(box,groupIndex,scheduledContextTime){
   const groups=ensureTransportGroups(box);
   const g=groups[Math.max(0,Math.min(groups.length-1,Number(groupIndex)||0))];
   const scoreQ=Math.max(0,Number(g?.t||0));
   [...practiceEnabledModes(box)].forEach(mode=>startPracticeTrackAt(box,mode,scheduledContextTime,scoreQ));
   startPracticeDriftGuard(box);
 }
 function syncPracticeAudioToCurrentScore(box,modes=null,at=null){
   const st=box._scoreTransport,ac=box._scoreAudio?.ctx;if(!st?.playing||!ac)return;
   const when=Math.max(ac.currentTime+.025,st._clock.at,Number(at)||0);
   const q=practiceCurrentScoreQ(box,when);
   (modes||[...practiceEnabledModes(box)]).forEach(mode=>startPracticeTrackAt(box,mode,when,q));
   // Reconcile any A–B edges already scheduled inside the look-ahead window.
   scoreClockSpans(box,when+.000001,st._horizon).forEach(span=>{
     if(!span.wrap)return;
     (modes||[...practiceEnabledModes(box)]).forEach(mode=>startPracticeTrackAt(box,mode,span.from,span.q));
   });
   startPracticeDriftGuard(box);
 }

 function startPracticeDriftGuard(box){
   if(box._practiceDriftTimer)clearInterval(box._practiceDriftTimer);
   box._practiceDriftTimer=setInterval(()=>{
     const st=box._scoreTransport;if(!st?.playing)return;
     const nominal=practiceTempoRate(box);
     practiceEnabledModes(box).forEach(mode=>{
       const desired=practiceAudioOffsetSeconds(box,practiceCurrentScoreQ(box),mode);
       const tr=practiceTrackState(box,mode);
       // Granular WebAudio tracks share the master clock and need no drift repair.
       if(tr.buffer)return;
       if(!tr.fallback||!tr.media||tr.media.paused)return;
       const a=tr.media,err=Number(a.currentTime)-desired;
       // Tempo chuẩn: giữ playbackRate đúng 1.0 để file gốc không bị nhòe/dao động pha.
       if(Math.abs(nominal-1)<.001){
         if(Math.abs(err)>.120){try{a.currentTime=desired}catch(e){}}
         try{a.playbackRate=1}catch(e){}
       }else if(Math.abs(err)>.080){
         try{a.currentTime=desired;a.playbackRate=nominal}catch(e){}
       }else{
         const correction=Math.max(-.004,Math.min(.004,-err*.035));
         try{a.playbackRate=nominal*(1+correction)}catch(e){}
       }
     });
   },160);
 }
 function schedulePracticeAudioResync(box){
   clearTimeout(box._practiceResyncTimer);
   box._practiceResyncTimer=setTimeout(()=>retimeScoreTransport(box),50);
 }

 function autoScrollScoreDuringPlayback(box,groupIndex){
   if(!box||!Number.isInteger(groupIndex))return;
   const now=performance.now();if(now-(box._tnmAutoScrollAt||0)<220)return;
   let r=loopMarkerRect(box,groupIndex);
   if(box._scoreTransport?.playing&&box._scoreTransport.actualGroup===groupIndex){
     const live=getCursorGraphicalRects(box);
     if(live.length)r={top:Math.min(...live.map(x=>x.top)),bottom:Math.max(...live.map(x=>x.bottom))};
   }
   if(!r)return;
   const scoreBox=$('.tnm-practice-score',box);if(!scoreBox)return;
   const viewport=scoreBox.querySelector('.tnm-score-viewport')||scoreBox;
   const br=viewport.getBoundingClientRect(),height=viewport.clientHeight;
   const top=Math.max(br.top,0),bottom=Math.min(br.bottom,innerHeight);
   if(r.top>=top+height*.08&&r.bottom<=bottom-height*.10)return;
   box._tnmAutoScrollAt=now;
   const local=r.top-br.top;
   // At the lower boundary the next system moves upward by about 2/3 of
   // the score viewport, retaining the previous system as visual context.
   const raw=viewport.scrollTop+local-height*.24;
   const target=Math.max(0,Math.min(viewport.scrollHeight-height,raw));
   try{viewport.scrollTo({top:target,behavior:Math.abs(target-viewport.scrollTop)>height?'auto':'smooth'});}catch(_e){viewport.scrollTop=target;}
   if(br.top<0||br.top>innerHeight*.45){
     try{scoreBox.scrollIntoView({block:'start',behavior:'smooth'});}catch(_e){}
   }

 }

 // V3-53: one score clock, expressed in quarter notes on AudioContext time.
 // UI rendering and requestAnimationFrame never advance this clock.
 function prepareScoreBeatGrid(box){
   const st=box._scoreTransport;if(!st)return;
   const seen=new Set(),measures=[];
   const pickup=getPickupCountInfo(box);
   (st.groups||[]).forEach(g=>{
     if(seen.has(g.playMeasureIndex))return;seen.add(g.playMeasureIndex);
     const ts=box._timeSignatureMap?.[g.measure]||box._timeSignature||{beats:4,beatType:4};
     const unit=4/Math.max(1,Number(ts.beatType)||4),beats=Math.max(1,Number(ts.beats)||4);
     const start=Number(g.measureStartQ??g.t),end=Number(g.measureEndQ??(start+unit*beats));
     const phase=g.measure===0&&pickup.isPickup?Number(pickup.startPosition)||0:0;
     measures.push({start,end,origin:start-phase*unit,unit,beats,measure:g.measure});
   });
   st.measures=measures;st.duration=measures.at(-1)?.end||0;
 }
 function scoreLoopRange(box){
   const groups=box._scoreTransport?.groups||[],a=box._loopA,b=box._loopB;
   if(!box._loopEnabled||!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>=groups.length)return null;
   const start=Number(groups[a].t),end=Number(groups[b+1]?.t??box._scoreTransport.duration);
   return end>start?{start,end}:null;
 }
 function scoreClockAt(box,time){
   const c=box._scoreTransport._clock;
   const raw=c.q+Math.max(0,time-c.at)*c.bpm/60;
   let q=raw,cycle=0;
   if(c.loop&&raw>=c.loop.end-1e-8){
     const length=c.loop.end-c.loop.start;
     cycle=Math.max(1,Math.floor((raw-c.loop.start+1e-8)/length));
     q=raw-cycle*length;
     if(q<c.loop.start&&c.loop.start-q<1e-7)q=c.loop.start;
   }
   return {q,cycle};
 }
 function scoreClockSpans(box,from,to){
   const st=box._scoreTransport,c=st?._clock;if(!c||to<=from)return [];
   const spans=[];let at=Math.max(from,c.at),guard=0;
   while(at<to-1e-8&&guard++<512){
     const pos=scoreClockAt(box,at),limit=c.loop?.end??st.duration;
     if(pos.q>=limit-1e-8)break;
     const end=Math.min(to,at+(limit-pos.q)*60/c.bpm);
     if(end<=at+1e-9)break;
     spans.push({from:at,to:end,q:pos.q,endQ:pos.q+(end-at)*c.bpm/60,
       cycle:pos.cycle,wrap:pos.cycle>0&&Math.abs(pos.q-c.loop.start)<1e-7});
     at=end;
   }
   return spans;
 }
 function scoreGroupAt(box,q){
   const groups=box._scoreTransport.groups;let lo=0,hi=groups.length-1,best=0;
   while(lo<=hi){const mid=(lo+hi)>>1;if(groups[mid].t<=q+1e-7){best=mid;lo=mid+1}else hi=mid-1}
   return best;
 }
 function forScoreBeats(box,span,visit){
   const bpm=box._scoreTransport._clock.bpm;
   box._scoreTransport.measures.forEach(m=>{
     const start=Math.max(m.start,span.q),end=Math.min(m.end,span.endQ);
     if(end<=start+1e-9)return;
     let k=Math.ceil((start-m.origin)/m.unit-1e-7);
     for(let q=m.origin+k*m.unit;q<end-1e-7;q=m.origin+(++k)*m.unit){
       const beat=((k%m.beats)+m.beats)%m.beats;
       visit(span.from+(q-span.q)*60/bpm,beat,q);
     }
   });
 }
 function nextScoreBeat(box){
   const st=box._scoreTransport,ac=box._scoreAudio?.ctx;if(!st?.playing||!ac)return null;
   const unit=Math.max(...st.measures.map(m=>m.unit),1);
   let found=null;
   scoreClockSpans(box,Math.max(ac.currentTime+.018,st._clock.at),ac.currentTime+unit*60/st.bpm+2).forEach(span=>{
     forScoreBeats(box,span,(time,beat,q)=>{if(!found)found={time,beat,group:scoreGroupAt(box,q)};});
   });
   return found;
 }
 function scheduleSharedMetronome(box,to){
   const m=box._metronome,ac=box._scoreAudio?.ctx;
   if(!m?.running||!m.on||!ac)return;
   const from=Math.max(m.from,ac.currentTime+.001);
   scoreClockSpans(box,from,to).forEach(span=>forScoreBeats(box,span,(when,beat)=>playMetronomeClickAt(box,when,beat===0)));
   m.from=Math.max(from,to);
 }
 function scheduleScoreNote(box,ev,when,durationQ=ev.d){
   const st=box._scoreTransport;
   if(Array.isArray(ev.seq)&&ev.seq.length&&durationQ>=(Number(ev.d)||0)-1e-6){
     ev.seq.forEach(x=>{
       const at=when+x.dt*60/st.bpm,c2={...ev,seq:null,d:Math.max(.001,x.d),gate:x.gate,midi:Number(x.midi)+st.pitch-st.mapTranspose};
       const id2=noteOn(box._scoreAudio,c2,at,st.bpm);
       st.voices.push({id:id2,midi:Number(x.midi),at,end:at+c2.d*60/st.bpm+.28});
     });
     return;
   }
   const copy={...ev,d:Math.max(.001,durationQ),midi:Number(ev.midi)+st.pitch-st.mapTranspose};
   const id=noteOn(box._scoreAudio,copy,when,st.bpm);
   st.voices.push({id,midi:Number(ev.midi),at:when,end:when+copy.d*60/st.bpm+.28});
 }
 function cancelScoreFuture(box,when){
   const st=box._scoreTransport;
   (st.voices||[]).forEach(v=>{if(v.end>when)window.TNMPianoAudio?.stopAt?.(v.id,when)});
   st.voices=(st.voices||[]).filter(v=>v.end<=when);
   const m=box._metronome;
   if(m){
     m.sources=(m.sources||[]).filter(v=>{if(v.at<when)return true;v.nodes.forEach(n=>{try{n.stop(when)}catch(e){}});return false;});
     m.from=when;
   }
 }
 function countInForPosition(box,q,bpm){
   const st=box._scoreTransport,m=st.measures.find(m=>q>=m.start-1e-7&&q<m.end-1e-7)||st.measures[0];
   const ts=box._timeSignatureMap?.[m?.measure]||box._timeSignature||{beats:4,beatType:4};
   const unit=4/Math.max(1,Number(ts.beatType)||4);
   const grid=getTwoBarCountGrid(ts,unit*60/bpm);
   return {unit,beats:grid.beats,preBeats:grid.beats*2,hits:grid.hits,beatSeconds:unit*60/bpm};
 }
 function scheduleTransportCount(box,from=-Infinity){
   const st=box._scoreTransport,c=st._clock;
   for(const hit of st.countHits||[]){
     const at=c.at+hit.q*60/c.bpm;
     if(at<from-1e-7)continue;
     const seconds=st.countUnit*60/c.bpm*(hit.span||1);
     if(hit.subdivision){
       playCountInAt(box,at,false,false,null,seconds,c.at);
       scheduleCountInAnd(box,at,seconds,c.at);
     }else playCountInAt(box,at,hit.accent,false,hit.number,seconds,c.at);
   }
 }
 function transposeLiveScore(box){
   const st=box._scoreTransport;if(!st)return;
   const pitch=Math.max(-12,Math.min(12,Number(box._transposeSemitones)||0));
   if(!st.playing){st.pitch=pitch;return;}
   const ac=box._scoreAudio.ctx,when=Math.max(ac.currentTime+.025,st._clock.at);
   st.pitch=pitch;
   (st.voices||[]).forEach(v=>{if(v.end>when)window.TNMPianoAudio?.tuneAt?.(v.id,v.midi+pitch-st.mapTranspose,when)});
   syncPracticeAudioToCurrentScore(box,null,when);
 }
 function retimeScoreTransport(box){
   const st=box._scoreTransport;if(!st)return;
   const bpm=Math.max(30,Math.min(300,Number($('.tempo',box)?.value||st.bpm||60)));
   if(!st.playing){st.bpm=bpm;applyPracticeAudioRate(box);return;}
   const ac=box._scoreAudio.ctx,when=ac.currentTime+.030,old=st._clock;
   const counting=when<old.at;
   const q=scoreClockAt(box,when).q;
   const start=counting?when+(old.at-when)*old.bpm/bpm:when;
   cancelScoreFuture(box,when);
   cancelCountInVoice(box,when);
   st.bpm=bpm;st._clock={at:start,q,bpm,loop:scoreLoopRange(box)};
   st._horizon=start;st._lastVisualKey='';
   if(box._metronome?.running)box._metronome.from=start;
   if(counting)scheduleTransportCount(box,when);
   else{
     // Notes sustained through a tempo change continue at the same score position.
     st.groups.forEach(g=>{
       if(g.t>=q-1e-7)return;
       g.events.forEach(ev=>{
         const remaining=g.t+ev.d-q;
         if(remaining>1e-7)scheduleScoreNote(box,ev,start,Math.min(remaining,(st._clock.loop?.end??st.duration)-q));
       });
     });
   }
   syncPracticeAudioToCurrentScore(box,null,start);
   st._tick?.();
 }
 function playScoreTransport(box){
   const st=box._scoreTransport;if(!st||st.playing||!box._scoreMap?.events?.length)return;
   const audio=box._scoreAudio||(box._scoreAudio=createScoreAudio()),ctx=audio?.ctx;if(!ctx)return;
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   // V10.3: báo nhịp phải sẵn sàng trước khi phát. Nếu giọng chung chưa tải xong thì chờ tối đa ~2,5 giây rồi mới bắt đầu.
   if(!box._countVoiceGate&&window.HNCount&&!window.HNCount.ready(ctx)){
     box._countVoiceGate=true;
     Promise.race([window.HNCount.load(ctx,'basic'),new Promise(r=>setTimeout(r,2500))]).catch(()=>{}).then(()=>playScoreTransport(box));
     return;
   }
   box._countVoiceGate=false;
   const groups=ensureTransportGroups(box);if(!groups.length)return;
   prepareScoreBeatGrid(box);
   st.playing=true;st.bpm=Math.max(30,Math.min(300,Number($('.tempo',box)?.value||box._xmlTempo||60)));
   st.pitch=Number(box._transposeSemitones)||0;
   const gi=Math.max(0,Math.min(groups.length-1,Number.isFinite(st.resumeIndex)?st.resumeIndex:st.index||0));
   st.index=gi;st.currentGroup=gi;st.activeGroup=gi;st.actualGroup=gi;st.voices=[];st._scheduled=[];
   cancelCountInVoice(box);stopScoreMetronome(box);cancelPracticeEndingTail(box,true);
   const plan=countInForPosition(box,groups[gi].t,st.bpm),t0=ctx.currentTime+.08;
   const firstOnset=t0+plan.preBeats*plan.beatSeconds;
   st._clock={at:firstOnset,q:groups[gi].t,bpm:st.bpm,loop:scoreLoopRange(box)};
   st.countUnit=plan.unit;st.countHits=plan.hits.map(h=>({q:(h.offset-plan.preBeats)*plan.unit,number:h.number,accent:h.accent,subdivision:h.subdivision,span:h.span||1}));
   scheduleTransportCount(box);
   st._horizon=firstOnset;st._lastVisualKey='';
   startPracticeAudioWithScore(box,gi,firstOnset);
   const schedule=(lookAhead=.200)=>{
     if(st.timer){clearTimeout(st.timer);st.timer=null;}
     if(!st.playing||box._scoreTransport!==st)return;
     const loop=scoreLoopRange(box),was=st._clock.loop;
     if(loop?.start!==was?.start||loop?.end!==was?.end){retimeScoreTransport(box);return;}
     const now=ctx.currentTime,to=now+Math.max(.200,Number(lookAhead)||.200);
     st._workAhead=Math.max(st._horizon,to);
     // Fill active grains before retiring them at any future loop edge.
     practiceEnabledModes(box).forEach(mode=>{const tr=practiceTrackState(box,mode);if(tr.grainTimer)scheduleGranularTrack(box,mode);});
     st.voices=st.voices.filter(v=>v.end>now);
     // A blocked main thread skips stale attacks instead of stacking late notes.
     const from=Math.max(st._horizon,now+.001);
     if(st._horizon<now&&scoreClockAt(box,now).cycle!==scoreClockAt(box,st._horizon-.000001).cycle)syncPracticeAudioToCurrentScore(box);
     scoreClockSpans(box,from,to).forEach(span=>{
       if(span.wrap)startPracticeAudioWithScore(box,scoreGroupAt(box,span.q),span.from);
       const limit=st._clock.loop?.end??st.duration;
       const startIndex=scoreGroupAt(box,span.q);
       for(let i=startIndex;i<groups.length&&groups[i].t<span.endQ-1e-7;i++){
         const g=groups[i];if(g.t<span.q-1e-7)continue;
         const onset=span.from+(g.t-span.q)*60/st.bpm;
         g.events.forEach(ev=>scheduleScoreNote(box,ev,onset,Math.min(ev.d,limit-g.t)));
       }
     });
     st._horizon=Math.max(st._horizon,to);scheduleSharedMetronome(box,to);
     if(!st._clock.loop&&now>=st._clock.at+(st.duration-st._clock.q)*60/st.bpm){
       st.playing=false;st.resumeIndex=0;st.currentGroup=0;st.activeGroup=0;st.actualGroup=0;st.index=0;st.eventIndex=0;st.pausedExact=false;
       stopScoreMetronome(box);finishPracticeAudioWithTail(box);setTransportActive(box,'play',false);return;
     }
     st.timer=setTimeout(schedule,24);
   };
   st._tick=schedule;
   if(box._metronome?.on)startScoreMetronome(box);else schedule();
   const visual=()=>{
     if(!st.playing||box._scoreTransport!==st)return;
     const pos=scoreClockAt(box,ctx.currentTime),i=scoreGroupAt(box,pos.q),g=groups[i];
     const key=pos.cycle+':'+i;
     if(ctx.currentTime>=st._clock.at&&key!==st._lastVisualKey){
       st._lastVisualKey=key;st.currentGroup=i;st.activeGroup=i;st.actualGroup=i;st.index=i;
       st.currentOnset=ctx.currentTime-(pos.q-g.t)*60/st.bpm;
       if(g.firstEventIndex>=0)st.eventIndex=g.firstEventIndex;
       syncCursorToEvent(box,g.sourceGroupIndex??i);updateVisualCursor(box,i);autoScrollScoreDuringPlayback(box,i);
     }
     st._visualRAF=requestAnimationFrame(visual);
   };
   st._visualRAF=requestAnimationFrame(visual);
 }

 function playMetronomeClick(box,accent){
   const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;
   if(ac)playMetronomeClickAt(box,ac.currentTime+.005,!!accent);
 }
 window.TNMStandaloneShowLesson=showLesson;window.TNMOpenDirectLesson=(id,course)=>post('tnm_lesson',{id,course_id:course}).then(showLesson).catch(e=>{const modal=$('#tnm-modal');modal.classList.add('show');const box=$('#tnm-lesson');box.textContent=e.message;});


 function formatIndependentTime(sec){
   sec=Math.max(0,Number(sec)||0);const m=Math.floor(sec/60),s=Math.floor(sec%60);
   return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
 }
 function stopIndependentPlayers(box,reset=false){
   cancelCountInVoice(box);
   $$('.tnm-independent-player',box).forEach(row=>{
     row._tnmCountToken=(row._tnmCountToken||0)+1;
     if(row._tnmStartTimer){clearTimeout(row._tnmStartTimer);row._tnmStartTimer=null}
     const a=$('.tnm-independent-audio',row),btn=$('.tnm-ind-play',row),prog=$('.tnm-ind-progress',row),tm=$('.tnm-ind-time',row);
     try{a?.pause();if(reset&&a){a.currentTime=0}}catch(e){}
     if(btn){btn.textContent='▶ Phát';btn.classList.remove('counting','playing')}
     if(reset&&prog)prog.value='0';
     if(tm&&a)tm.textContent=formatIndependentTime(a.currentTime)+' / '+formatIndependentTime(Number.isFinite(a.duration)?a.duration:0);
   });
 }
 function setupIndependentPlayers(box){
   const rows=$$('.tnm-independent-player',box);if(!rows.length)return;
   rows.forEach(row=>{
     if(row._tnmReady)return;row._tnmReady=true;
     const a=$('.tnm-independent-audio',row),play=$('.tnm-ind-play',row),stop=$('.tnm-ind-stop',row),
       progress=$('.tnm-ind-progress',row),time=$('.tnm-ind-time',row),vol=$('.tnm-ind-volume input',row);
     if(!a||!play||!stop)return;
     a.volume=Math.max(0,Math.min(1,Number(vol?.value||90)/100));
     const paint=()=>{
       const dur=Number.isFinite(a.duration)&&a.duration>0?a.duration:0;
       if(progress&&!progress.matches(':active'))progress.value=dur?String(Math.round((a.currentTime/dur)*1000)):'0';
       if(time)time.textContent=formatIndependentTime(a.currentTime)+' / '+formatIndependentTime(dur);
       play.textContent=a.paused?'▶ Phát':'⏸ Tạm dừng';
       play.classList.toggle('playing',!a.paused);
     };
     ['loadedmetadata','durationchange','timeupdate','play','pause','ended'].forEach(ev=>a.addEventListener(ev,paint));
     if(vol)vol.addEventListener('input',()=>{a.volume=Math.max(0,Math.min(1,Number(vol.value)/100))});
     if(progress)progress.addEventListener('input',()=>{
       const dur=Number.isFinite(a.duration)&&a.duration>0?a.duration:0;
       if(dur)a.currentTime=(Number(progress.value)/1000)*dur;paint();
     });
     stop.addEventListener('click',()=>{
       row._tnmCountToken=(row._tnmCountToken||0)+1;
       if(row._tnmStartTimer){clearTimeout(row._tnmStartTimer);row._tnmStartTimer=null}
       try{a.pause();a.currentTime=0}catch(e){}
       play.classList.remove('counting','playing');paint();
     });
     play.addEventListener('click',async()=>{
       if(!a.paused){
         row._tnmCountToken=(row._tnmCountToken||0)+1;
         try{a.pause()}catch(e){}paint();return;
       }
       const token=(row._tnmCountToken||0)+1;row._tnmCountToken=token;
       play.classList.add('counting');play.textContent='♩ Đếm nhịp…';
       const state=window.TNMPianoAudio?.getAudioState?.();
       const ac=state?.ctx||box._scoreAudio?.ctx;
       if(ac?.state==='suspended')try{await ac.resume()}catch(e){}
       await warmCountInNumbers(box);
       if(row._tnmCountToken!==token)return;
       const tempo=Math.max(30,Math.min(300,Number(box._lessonTempo||60)));
       cancelCountInVoice(box);
       const countPlan=getCountInPlan(box),beatSec=getMetronomeBeatSeconds(box,tempo);
       let t0=0;
       if(ac){
         t0=ac.currentTime+.07;
         countPlan.hits.forEach(h=>{
           const at=t0+h.offset*beatSec,deadline=t0+countPlan.preRollBeats*beatSec;
           if(h.subdivision){playCountInAt(box,at,false,false,null,beatSec*(h.span||1),deadline);scheduleCountInAnd(box,at,beatSec*(h.span||1),deadline);}
           else playCountInAt(box,at,h.accent,false,h.number,beatSec*(h.span||1),deadline);
         });
       }
       const wait=Math.max(70,Math.round(countPlan.preRollBeats*beatSec*1000+70));
       row._tnmStartTimer=setTimeout(async()=>{
         row._tnmStartTimer=null;
         if(row._tnmCountToken!==token)return;
         play.classList.remove('counting');
         try{
           await a.play();
           if(ac){
             const leadHits=getLeadRestCountHits(box),audioStart=ac.currentTime+.01;
             leadHits.forEach((h,i)=>playCountInAt(box,audioStart+h.offset*beatSec,h.number===1,i===leadHits.length-1,h.number));
           }
         }catch(e){play.textContent='▶ Phát'}
         paint();
       },wait);
     });
     paint();
   });
 }
 function setupPractice(box,d){
   const tempo=$('.tempo',box), bpm=$('.bpm',box), audio=$('.tnm-backing',box), demoAudio=$('.tnm-demo-audio',box);
   const tabs=$$('.tnm-hand-tabs button[data-mode]',box), audioTabs=$$('.tnm-audio-tabs button[data-audio]',box);
   const practiceStatus=null;
   const refineStatus=$('.tnm-refine-status',box);
   const playBtn=$('.play',box), restartBtn=$('.restart',box);
   const listenBtn=$('.listen',box), prevBtn=$('.prev',box), nextBtn=$('.next',box), loopABtn=$('.loop-a',box), loopBBtn=$('.loop-b',box), loopToggleBtn=$('.loop-ab-toggle',box);
   const fitBtn=$('.fit',box), zoomIn=$('.zoomin',box), zoomOut=$('.zoomout',box);
   const xmlFit=$('.xml-fit',box), xmlPlus=$('.xml-plus',box), xmlMinus=$('.xml-minus',box);
   const xmlZoom=$('.xml-zoom',box), xmlTranspose=$('.xml-transpose',box), xmlFullscreen=$('.xml-fullscreen',box);
   const lyricBtn=$('.tnm-lyric-toggle',box), noteNamesBtn=$('.tnm-note-names-toggle',box);
   const pianoButton=$('.tnm-auto-piano-btn',box);
   if(pianoButton)pianoButton.addEventListener('click',()=>{
     box._autoPianoOn=!box._autoPianoOn;
     pianoButton.classList.toggle('active',box._autoPianoOn);
     pianoButton.setAttribute('aria-pressed',String(box._autoPianoOn));
     if(box._scoreTransport?.playing)stopScoreTransport(box);
     if(box._sourceXML)renderMode(box,'both',d,false).catch(console.error);
   });
   const harmonyBtns=$$('.tnm-harmony-btn',box);
   // Sync the visible state to the default before the user clicks either HA button.
   const syncHarmonyButtons=()=>harmonyBtns.forEach(b=>{
     const on=box._harmonyMode===b.dataset.harmony;
     b.classList.toggle('active',on);
     b.setAttribute('aria-pressed',String(on));
     b.style.setProperty('background-color',on?'#ffebbb':'#ffffff','important');
     b.style.setProperty('border-color',on?'#bc8528':'#d3dae3','important');
   });
   syncHarmonyButtons();
   harmonyBtns.forEach(btn=>btn.addEventListener('click',()=>{
     const was=box._harmonyMode;box._harmonyMode=was===btn.dataset.harmony?'':btn.dataset.harmony;
     syncHarmonyButtons();
     if(box._sourceXML)renderMode(box,box._mode||'both',d,!!box._scoreTransport?.playing).catch(console.error);
   }));
   const keyboard=$('.tnm-keyboard',box);
   // V2-5: MuseScore-like learning layout: all playback controls above the score,
   // keyboard directly under the score. Keep existing controls/functions intact.
   const practiceRoot=$('#piano-practice',box), scoreBox=$('.tnm-practice-score',box);
   const notice=scoreBox?.querySelector('.tnm-score-copyright-notice'),noticeTrigger=notice?.querySelector('.tnm-notice-trigger');
   if(notice&&noticeTrigger&&!notice._bound){
     notice._bound=true;
     const expanded=()=>noticeTrigger.setAttribute('aria-expanded',String(notice.classList.contains('is-hover-open')||notice.contains(document.activeElement)||notice.classList.contains('is-intro-open')||notice.classList.contains('is-pinned-open')));
     setTimeout(()=>{notice.classList.remove('is-intro-open');expanded();},3000);
     noticeTrigger.addEventListener('mouseenter',()=>{notice.classList.add('is-hover-open');expanded();});notice.addEventListener('mouseleave',()=>{notice.classList.remove('is-hover-open');expanded();});
     notice.addEventListener('focusin',expanded);notice.addEventListener('focusout',()=>setTimeout(expanded,0));
     noticeTrigger.addEventListener('click',()=>{notice.classList.toggle('is-pinned-open');expanded();});
     box.addEventListener('pointerdown',e=>{if(!notice.contains(e.target)){notice.classList.remove('is-pinned-open');if(notice.contains(document.activeElement))document.activeElement.blur();expanded();}});
   }
   const practiceTopline=$('.tnm-practice-topline',box);
   const mobileLessonUI=!!window.matchMedia?.('(max-width:700px)')?.matches;
   const touchLessonUI=!!window.matchMedia?.('(pointer:coarse)')?.matches||('ontouchstart' in window);
   const transport=$('.tnm-transport',box), mixer=$('.tnm-practice-mixer',box), keyboardShell=$('.tnm-keyboard-shell',box);
   if(practiceTopline){
     practiceTopline.classList.add('tnm-icon-toolbar');
   }
   if(practiceRoot&&scoreBox&&transport){practiceRoot.insertBefore(transport,scoreBox);transport.classList.add('tnm-transport-top');}
   // V2-59: thanh công cụ xanh nhẹ, fullscreen nằm trên toolbar; giữ nguyên chức năng.
   // V3-4 khóa thứ tự học viên trên mọi kích thước:
   // Phát lại | Phát/Dừng | Lùi | Tiến | A | B | Metronome | Khỉ | Bàn phím ảo |
   // Transpose | Hai tay | Tay phải | Tay trái | Beat | Vocal/Melody | Tempo | Toàn màn hình.
   if(transport&&practiceTopline){
     const handWrap=$('.tnm-hand-tabs',practiceTopline)||$('.tnm-hand-tabs',box);
     const audioWrap=$('.tnm-audio-tabs',practiceTopline)||$('.tnm-audio-tabs',box);
     // V10.3b: iPhone/iPad - chỉ hiện 4 nút chính, phần còn lại trong "Tùy chọn".
     if(!transport.querySelector('.tnm-opt-toggle')){
       const ob=document.createElement('button');ob.type='button';ob.className='tnm-opt-toggle';ob.setAttribute('aria-expanded','false');ob.setAttribute('aria-label','Tùy chọn');
       ob.innerHTML='<span class="ic">⚙</span><span class="lb">Tùy chọn</span>';
       ob.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const o=!transport.classList.contains('tnm-opt-open');transport.classList.toggle('tnm-opt-open',o);ob.setAttribute('aria-expanded',o?'true':'false');ob.querySelector('.lb').textContent=o?'Thu gọn':'Tùy chọn';ob.setAttribute('aria-label',o?'Thu gọn':'Tùy chọn');ob.title=o?'Thu gọn':'Tùy chọn';ob.querySelector('.ic').innerHTML=o?'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>':'⚙';});
       transport.appendChild(ob);
       const mq=window.matchMedia?.('(pointer:coarse)');
       const apply=()=>{const on=!!(mq&&mq.matches);transport.classList.toggle('tnm-opt-compact',on);if(!on)transport.classList.remove('tnm-opt-open');};
       apply();try{mq.addEventListener('change',apply)}catch(_e){try{mq.addListener(apply)}catch(_e2){}}
     }
     if(false&&audioWrap&&!audioWrap.querySelector('.tnm-sync-nudge')){
       const w=document.createElement('span');w.className='tnm-sync-nudge';
       w.innerHTML='<button type="button" class="tnm-sync-btn" title="Căn độ trễ Beat/Vocal trên thiết bị này" aria-label="Căn độ trễ Beat/Vocal">⏱</button><div class="tnm-sync-pop" hidden><b>Căn Beat/Vocal cho thiết bị này</b><small>Nghe Beat/Vocal bị trễ so với nốt → kéo sang +. Bị sớm → kéo sang −. Áp dụng từ lần phát sau.</small><div class="row"><input type="range" min="-400" max="400" step="10" aria-label="Độ lệch mili giây"><output></output><button type="button" class="reset">0</button></div></div>';
       const rng=w.querySelector('input'),out=w.querySelector('output'),pop=w.querySelector('.tnm-sync-pop');
       const paint=()=>{rng.value=String(tnmDeviceSyncMs());out.textContent=(tnmDeviceSyncMs()>0?'+':'')+tnmDeviceSyncMs()+' ms';w.classList.toggle('on',tnmDeviceSyncMs()!==0)};
       rng.addEventListener('input',()=>{tnmSetDeviceSyncMs(Number(rng.value));paint()});
       w.querySelector('.reset').addEventListener('click',()=>{tnmSetDeviceSyncMs(0);paint()});
       w.querySelector('.tnm-sync-btn').addEventListener('click',e=>{e.stopPropagation();pop.hidden=!pop.hidden});
       document.addEventListener('click',e=>{if(!w.contains(e.target))pop.hidden=true});
       paint();audioWrap.appendChild(w);
     }
     const transposeTool=$('.tnm-transpose-tool',practiceTopline)||$('.tnm-transpose-tool',box);
     const tempoControl=$('.tnm-tempo-control',transport);
     const metroTools=$('.tnm-metronome-tools',transport);
     const oldStrip=transport.querySelector('.tnm-mode-icon-strip');
     if(oldStrip){[...oldStrip.children].forEach(el=>transport.appendChild(el));oldStrip.remove();}

     // 5 nút chế độ: biểu tượng trên, chữ nhỏ dưới.
     const paintModeButton=(btn,symbol,label)=>{
       if(!btn)return;
       btn.innerHTML='<span class="tnm-mode-symbol" aria-hidden="true">'+symbol+'</span><span class="tnm-mode-label">'+label+'</span>';
       btn.title=label;btn.setAttribute('aria-label',label);
     };
     paintModeButton(handWrap?.querySelector('button[data-mode="both"]'),'🤲','Hai tay');
     paintModeButton(handWrap?.querySelector('button[data-mode="right"]'),'👉','Tay phải');
     paintModeButton(handWrap?.querySelector('button[data-mode="left"]'),'👈','Tay trái');
     paintModeButton(lyricBtn,'📝','Lyric');
     paintModeButton(noteNamesBtn,'🎼','Tên nốt');
     paintModeButton(pianoButton,'<svg class="tnm-grand-piano-icon" viewBox="0 0 52 40" aria-hidden="true" focusable="false"><path d="M11 18L35 1Q39 -1 42 3Q44 5 41 8L18 24H6Q4 24 5 21Z" fill="currentColor"/><path d="M8 24H38Q40 24 41 27V29H6V26Q6 24 8 24Z" fill="currentColor"/><path d="M17 18H30Q32 18 32 21V25H16V20Q16 18 17 18Z" fill="currentColor"/><path d="M36 8L43 25" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 29H13L11 39H8Z M35 29H39L43 39H39Z M19 29H22V39H20Z" fill="currentColor"/><path d="M22 31H28V33H22Z M23 33V39 M27 33V39" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M5 29H41" stroke="white" stroke-width="1.25"/></svg>','Đệm Piano');
     // Clear, recognisable swinging mechanical metronome, distinct from piano.
     const metroIcon=transport.querySelector('.tnm-metronome-svg');
     if(metroIcon)metroIcon.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 26 L13 9 Q13.5 7 15 7 H19 Q20.5 7 21 9 L24 26 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6 27 H27" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M16.5 21 L25 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="21.8" y="7" width="5" height="4" rx="1" transform="rotate(25 24.3 9)" fill="currentColor" stroke="none"/><path d="M16 12 V21" stroke="currentColor" stroke-width="1"/></svg>';
     harmonyBtns.forEach(b=>{
       const basic=b.dataset.harmony==='basic';
       // Fixed vector artwork: same shape on Windows/iOS/Safari, independent of emoji fonts.
       const singleNote='<svg viewBox="0 0 32 32" class="tnm-ha-note" aria-hidden="true" focusable="false"><path d="M20 5 V22 C20 25.1 16.7 27.2 13.1 27.2 C9.9 27.2 7.5 25.5 7.5 23.3 C7.5 20.9 10 19.2 13.2 19.2 C14.7 19.2 16.1 19.5 17 20.1 V7.8 Z" fill="currentColor"/></svg>';
       const doubleNote='<svg viewBox="0 0 32 32" class="tnm-ha-note" aria-hidden="true" focusable="false"><path d="M12.5 6 V22 C12.5 24.7 9.7 26.5 6.8 26.5 C4.2 26.5 2.3 25.1 2.3 23.1 C2.3 21.1 4.5 19.6 7.1 19.6 C8.3 19.6 9.2 19.8 10 20.3 V7.4 L26.8 4.2 V18.6 C26.8 21.3 24 23.2 21 23.2 C18.4 23.2 16.5 21.7 16.5 19.8 C16.5 17.8 18.7 16.3 21.4 16.3 C22.5 16.3 23.5 16.6 24.3 17.1 V9.3 L12.5 11.7 Z" fill="currentColor"/></svg>';
       paintModeButton(b,basic?singleNote:'<span class="tnm-ha-chord-symbol" aria-hidden="true">C⁷</span>',basic?'HA cơ bản':'HA nâng cao');
       b.title=basic?'Hợp âm cơ bản':'Hợp âm nâng cao';
       b.setAttribute('aria-label',b.title);
       b.classList.add('tnm-ha-compact');
       // V4-6: never allow the legacy iOS grid to expand a harmony button to a full row.
       const compactHarmony=()=>{
         const w=64;
         b.style.setProperty('grid-column','auto','important');
         b.style.setProperty('grid-row','auto','important');
         b.style.setProperty('flex','0 0 '+w+'px','important');
         for(const prop of ['width','min-width','max-width'])b.style.setProperty(prop,w+'px','important');
         b.style.setProperty('justify-self','start','important');
       };
       b._tnmCompactHarmony=compactHarmony;
       // Dimensions and alignment are owned by the shared toolbar CSS, not inline overrides.
       ['height','min-height','max-height','align-self'].forEach(k=>b.style.removeProperty(k));
       b._tnmCompactHarmony();
     });
     paintModeButton(audioWrap?.querySelector('button[data-audio="beat"]'),'🎵','Beat');
     paintModeButton(audioWrap?.querySelector('button[data-audio="demo"]'),'🎤','Vocal/Melody');

     // V2-59: fullscreen lên thanh công cụ; Transpose nằm sau Vocal/Melody.
     const sequence=[restartBtn,playBtn,prevBtn,nextBtn,loopABtn,loopBBtn,loopToggleBtn,metroTools,transposeTool,handWrap,audioWrap,...harmonyBtns,tempoControl,xmlFullscreen].filter(Boolean);
     sequence.forEach((el,i)=>{
       transport.appendChild(el);
       try{el.style.setProperty('order',String(i+1),'important')}catch(_e){}
       el.dataset.tnmToolbarOrder=String(i+1);
     });
     if(xmlFullscreen){
       xmlFullscreen.textContent='⛶';
       xmlFullscreen.title='Toàn màn hình';
       xmlFullscreen.setAttribute('aria-label','Toàn màn hình');
       xmlFullscreen.classList.remove('tnm-score-fullscreen-bottom');
       xmlFullscreen.classList.add('tnm-toolbar-fullscreen');
     }
     // V2-65 mobile/tablet: khóa thứ tự từng icon và cho toolbar tự chia đúng 2 hàng.
     const applyCompactToolbarOrder=()=>{
       // After V7-11 builds the physical sequence, resize/fullscreen must not
       // restore the old grouped order or the old display:contents layout.
       if(transport.classList.contains('tnm-v711-canonical-toolbar')){
         box._tnmSyncCanonicalToolbar?.();
         [...transport.children].forEach((el,i)=>{
           el.dataset.tnmToolbarOrder=String(i+1);
           el.style.setProperty('order','0','important');
           if(el.classList.contains('tnm-v711-single-icon-group'))
             el.style.setProperty('display','inline-flex','important');
         });
         return;
       }
       const narrow=!!window.matchMedia?.('(max-width:900px)')?.matches;
       const touchCompact=touchLessonUI&&!!window.matchMedia?.('(max-width:1180px)')?.matches;
       const compact=narrow||touchCompact;
       // V7-10: One stable row-wrapping flex sequence on PC, iPad and phone.
       transport.classList.add('tnm-v710-ordered-toolbar');
       transport.classList.toggle('tnm-mobile-toolbar-grid',!!compact);
       transport.classList.toggle('tnm-touch-toolbar-grid',!!touchCompact);
       const metroBtn=metroTools?.querySelector('.tnm-metronome-toggle');
       const monkeyBtn=metroTools?.querySelector('.tnm-monkey-toggle');
       const pianoBtn=metroTools?.querySelector('.tnm-piano-toggle');
       const bothBtn=handWrap?.querySelector('button[data-mode="both"]');
       const rightBtn=handWrap?.querySelector('button[data-mode="right"]');
       const leftBtn=handWrap?.querySelector('button[data-mode="left"]');
       const beatBtn=audioWrap?.querySelector('button[data-audio="beat"]');
       const vocalBtn=audioWrap?.querySelector('button[data-audio="demo"]');
       const atomic=[restartBtn,playBtn,prevBtn,nextBtn,loopABtn,loopBBtn,loopToggleBtn,metroBtn,monkeyBtn,pianoBtn,transposeTool,bothBtn,rightBtn,leftBtn,lyricBtn,noteNamesBtn,beatBtn,vocalBtn,...harmonyBtns,tempoControl,xmlFullscreen].filter(Boolean);
       atomic.forEach((el,i)=>{const ord=i+1;try{el.style.setProperty('order',String(ord),'important')}catch(_e){}el.dataset.tnmAtomicOrder=String(ord);});
       // Group order for wide layouts is the same semantic order as V2-69.
       [restartBtn,playBtn,prevBtn,nextBtn,loopABtn,loopBBtn,loopToggleBtn,metroTools,transposeTool,handWrap,audioWrap,...harmonyBtns,tempoControl,xmlFullscreen].filter(Boolean).forEach((el,i)=>{
         const ord=i+1;try{el.style.setProperty('order',String(ord),'important')}catch(_e){}el.dataset.tnmToolbarOrder=String(ord);
       });
       // V7-9: each button is a separate visual flex item. A whole group must
       // never force an early line break while free space remains. Atomic order
       // is stable across iPad portrait/landscape and normal/fullscreen views.
       [metroTools,handWrap,audioWrap].filter(Boolean).forEach(el=>{
         el.classList.add('tnm-atomic-toolbar-group');
         el.classList.remove('tnm-mobile-toolbar-group');
         // display:contents lets each button wrap like text while preserving
         // its actual parent for event delegation and state updates.
         el.style.setProperty('display','contents','important');
       });
     };
     applyCompactToolbarOrder();
     window.addEventListener('resize',()=>{harmonyBtns.forEach(b=>b._tnmCompactHarmony?.());applyCompactToolbarOrder();},{passive:true});
     box._tnmApplyCompactToolbarOrder=applyCompactToolbarOrder;
     // Giữ ba icon Metronome | Khỉ | Phím ảo đúng thứ tự bên trong nhóm.
     if(metroTools){
       const m=$('.tnm-metronome-toggle',metroTools),mon=$('.tnm-monkey-toggle',metroTools),piano=$('.tnm-piano-toggle',metroTools);
       [m,mon,piano].filter(Boolean).forEach(el=>metroTools.appendChild(el));
     }
     // V7-11: Build the REAL DOM order once, instead of relying on CSS order
     // across nested display:contents groups (inconsistent in Safari/WebKit).
     // A one-button wrapper preserves all the original .tnm-hand-tabs,
     // .tnm-audio-tabs and .tnm-metronome-tools selectors and button handlers.
     const canonical=[
       restartBtn,playBtn,prevBtn,nextBtn,loopABtn,loopBBtn,loopToggleBtn,
       metroTools?.querySelector('.tnm-metronome-toggle'),
       metroTools?.querySelector('.tnm-monkey-toggle'),
       metroTools?.querySelector('.tnm-piano-toggle'),
       transposeTool,
       handWrap?.querySelector('button[data-mode="both"]'),
       handWrap?.querySelector('button[data-mode="right"]'),
       handWrap?.querySelector('button[data-mode="left"]'),
       lyricBtn,noteNamesBtn,
       audioWrap?.querySelector('button[data-audio="beat"]'),
       audioWrap?.querySelector('button[data-audio="demo"]'),
       ...harmonyBtns,pianoButton,tempoControl,xmlFullscreen
     ].filter(Boolean);
     const groupedSelector='.tnm-metronome-tools,.tnm-hand-tabs,.tnm-audio-tabs';
     canonical.forEach((item,i)=>{
       let itemHost=item;
       const parent=item.parentElement;
       if(parent?.matches?.(groupedSelector)){
         // Exactly one icon per group: no group can push later icons to a
         // new line while unused horizontal room is available.
         if(parent.children.length===1){itemHost=parent;}
         else{
           const solo=parent.cloneNode(false);
           solo.removeAttribute('id');
           solo.appendChild(item);
           itemHost=solo;
         }
       }
       transport.appendChild(itemHost);
       itemHost.dataset.tnmToolbarOrder=String(i+1);
       itemHost.style.setProperty('order',String(i+1),'important');
       item.dataset.tnmAtomicOrder=String(i+1);
       item.style.setProperty('order','0','important');
       if(itemHost!==item){
         itemHost.classList.add('tnm-v711-single-icon-group');
         itemHost.classList.remove('tnm-atomic-toolbar-group');
         itemHost.style.setProperty('display','inline-flex','important');
       }
     });
     // Remove now-empty old groups and any obsolete CSS spacer.
     [...transport.querySelectorAll(groupedSelector)].forEach(g=>{
       if(g.children.length===0)g.remove();
     });
     transport.classList.add('tnm-v711-canonical-toolbar');
     // V7-12: preserve each item's native parent/handler, and use one stable
     // source of truth for BOTH the normal and fullscreen toolbar.
     const canonicalHosts=canonical.map(item=>item.closest('.tnm-v711-single-icon-group')||item);
     const syncCanonicalToolbar=()=>{
       if(!transport.isConnected)return;
       // V7-20: DO NOT detach/reinsert live controls on every fullscreen
       // resize, scroll or score repaint. Reparenting a touched button before
       // pointerup/click loses its activation (especially on iOS Safari).
       const expected=canonicalHosts.filter(host=>host===xmlFullscreen?host.parentElement===transport:true);
       expected.forEach((host,i)=>{
         if(host.parentElement!==transport)transport.appendChild(host);
         host.dataset.tnmToolbarOrder=String(canonicalHosts.indexOf(host)+1);
         // The physical DOM sequence defines toolbar order in both views.
         if(host.style.getPropertyValue('order')!=='0'||host.style.getPropertyPriority('order')!=='important')
           host.style.setProperty('order','0','important');
         {const gc=host.classList.contains('tnm-tempo-control')&&window.matchMedia?.('(max-width:640px),(pointer:coarse)')?.matches?'1 / -1':'auto';if(host.style.getPropertyValue('grid-column')!==gc)host.style.setProperty('grid-column',gc,'important');}
         if(host.style.getPropertyValue('grid-row')!=='auto')host.style.setProperty('grid-row','auto','important');
       });
       // Only correct an actual ordering mismatch. An unconditional appendChild
       // loop used to cancel clicks while the fullscreen toolbar was syncing.
       const actual=[...transport.children].filter(el=>expected.includes(el));
       if(actual.length===expected.length&&actual.some((el,i)=>el!==expected[i])){
         expected.forEach((host,i)=>{
           const now=[...transport.children].filter(el=>expected.includes(el));
           if(now[i]!==host)transport.insertBefore(host,now[i]||null);
         });
       }
     };
     box._tnmSyncCanonicalToolbar=syncCanonicalToolbar;
     syncCanonicalToolbar();
     practiceTopline.classList.add('tnm-empty-topline');
     practiceTopline.innerHTML='';
     practiceTopline.style.cssText='display:none!important;height:0!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;overflow:hidden!important';
   }
   if(practiceRoot&&scoreBox&&mixer){practiceRoot.insertBefore(mixer,scoreBox);mixer.classList.add('tnm-mixer-top');}
   if(scoreBox&&!scoreBox.querySelector('.tnm-score-viewport')){
     const viewport=document.createElement('div');viewport.className='tnm-score-viewport';
     [...scoreBox.children].filter(el=>el.classList.contains('tnm-osmd')||el.classList.contains('tnm-score-copyright-notice')).forEach(el=>viewport.appendChild(el));
     scoreBox.prepend(viewport);
   }
   if(scoreBox&&keyboardShell){scoreBox.appendChild(keyboardShell);keyboardShell.classList.add('tnm-keyboard-under-score');}

   // V2-53: gom các nút hiển thị bản nhạc về cùng một cụm ở góc phải dưới.
   // Các nút nằm ngoài SVG nên zoom bản nhạc không làm đổi kích thước icon.
   let fsControlToggle=null;
   let fsMixerToggle=null;
   let scoreViewTools=null;
   if(scoreBox){
     scoreViewTools=document.createElement('div');
     scoreViewTools.className='tnm-score-view-tools';
     scoreViewTools.setAttribute('aria-label','Điều khiển hiển thị bản nhạc');
     if(xmlFit){xmlFit.innerHTML='<span>Vừa<br>trang</span>';xmlFit.title='Vừa trang';xmlFit.setAttribute('aria-label','Vừa trang');scoreViewTools.appendChild(xmlFit);}
     if(xmlMinus){xmlMinus.title='Thu nhỏ bản nhạc';xmlMinus.setAttribute('aria-label','Thu nhỏ bản nhạc');scoreViewTools.appendChild(xmlMinus);}
     if(xmlZoom){xmlZoom.title='Mức zoom hiện tại';scoreViewTools.appendChild(xmlZoom);}
     if(xmlPlus){xmlPlus.title='Phóng to bản nhạc';xmlPlus.setAttribute('aria-label','Phóng to bản nhạc');scoreViewTools.appendChild(xmlPlus);}
     scoreBox.appendChild(scoreViewTools);
     scoreViewTools.addEventListener('pointerdown',e=>e.stopPropagation());
     scoreViewTools.addEventListener('click',e=>e.stopPropagation());
     // V2-64: ghim cụm Vừa trang/Zoom vào góc phải dưới của phần khung MusicXML đang nhìn thấy.
     // Dùng tọa độ viewport để PC/iPad/iPhone cùng một vị trí, kể cả khi cuộn trang hoặc cuộn trong khung nhạc.
     const pinScoreViewTools=()=>{
       if(!scoreBox||!scoreViewTools)return;
       const keyControls=scoreBox.querySelector('.tnm-keyboard-shell:not(.tnm-keyboard-hidden) .tnm-piano-controls');
       if(keyControls){
         if(scoreViewTools.parentElement!==keyControls)keyControls.appendChild(scoreViewTools);
         // The keyboard header owns this control row; never pin it over sheet music.
         ['position','left','top','right','bottom','transform','z-index'].forEach(k=>scoreViewTools.style.removeProperty(k));
         scoreViewTools.style.setProperty('position','relative','important');
         scoreViewTools.style.setProperty('display','flex','important');
         scoreViewTools.classList.add('tnm-score-view-tools-docked');
         if(xmlFit)xmlFit.innerHTML='<span>Vừa trang</span>';
         return;
       }
       scoreViewTools.classList.remove('tnm-score-view-tools-docked');
       if(xmlFit)xmlFit.innerHTML='<span>Vừa<br>trang</span>';
       if(scoreViewTools.parentElement!==scoreBox)scoreBox.appendChild(scoreViewTools);
       const vw=Math.max(window.innerWidth||0,document.documentElement?.clientWidth||0);
       const vh=Math.max(window.innerHeight||0,document.documentElement?.clientHeight||0);
       const rect=(scoreBox.querySelector('.tnm-score-viewport')||scoreBox).getBoundingClientRect();
       const margin=vw<=700?8:12;
       const toolW=Math.max(108,scoreViewTools.offsetWidth||132);
       const toolH=Math.max(26,scoreViewTools.offsetHeight||32);
       const visLeft=Math.max(0,rect.left), visRight=Math.min(vw,rect.right);
       const visTop=Math.max(0,rect.top), visBottom=Math.min(vh,rect.bottom);
       const visible=(visRight-visLeft>80)&&(visBottom-visTop>80);
       scoreViewTools.style.setProperty('position','fixed','important');
       scoreViewTools.style.setProperty('transform','none','important');
       scoreViewTools.style.setProperty('right','auto','important');
       scoreViewTools.style.setProperty('bottom','auto','important');
       scoreViewTools.style.setProperty('z-index','2147483005','important');
       if(visible){
         const left=Math.max(visLeft+margin,visRight-toolW-margin);
         const top=Math.max(visTop+margin,visBottom-toolH-margin);
         scoreViewTools.style.setProperty('display','flex','important');
         scoreViewTools.style.setProperty('left',left+'px','important');
         scoreViewTools.style.setProperty('top',top+'px','important');
       }else{
         scoreViewTools.style.setProperty('display','none','important');
       }
       if(fsControlToggle){
         const fsActive=scoreBox.classList.contains('tnm-score-pseudo-fullscreen')||document.fullscreenElement===scoreBox||document.fullscreenElement===document.documentElement||scoreBox.closest('#mod-lesson')?.classList.contains('tnm-lesson-fullscreen-root-active');
         fsControlToggle.style.setProperty('display',fsActive?'flex':'none','important');
         if(fsActive && fsControlToggle.parentElement?.classList.contains('tnm-fs-action-rail')){
           // The dedicated action rail owns both fullscreen buttons. Never pin over the score.
           ['position','left','right','top','bottom','transform'].forEach(k=>fsControlToggle.style.removeProperty(k));
         }else if(fsActive){
           const tw=Math.max(32,fsControlToggle.offsetWidth||38);
           const left=Math.max(8,Math.min(vw-tw-8,visRight-tw-10));
           const top=Math.max(8,visTop+10);
           fsControlToggle.style.setProperty('position','fixed','important');
           fsControlToggle.style.setProperty('transform','none','important');
           fsControlToggle.style.setProperty('left',left+'px','important');
           fsControlToggle.style.setProperty('top',top+'px','important');
           fsControlToggle.style.setProperty('right','auto','important');
           fsControlToggle.style.setProperty('bottom','auto','important');
           fsControlToggle.style.setProperty('z-index','2147483010','important');
         }
       }
     };
     scoreBox._pinScoreViewTools=pinScoreViewTools;
     requestAnimationFrame(()=>{pinScoreViewTools();requestAnimationFrame(pinScoreViewTools)});
     if('ResizeObserver' in window){
       try{
         const ro=new ResizeObserver(()=>requestAnimationFrame(pinScoreViewTools));
         ro.observe(scoreBox);const scrollView=scoreBox.querySelector('.tnm-score-viewport');if(scrollView)ro.observe(scrollView);
         const osmdHost=$('.tnm-osmd',scoreBox);if(osmdHost)ro.observe(osmdHost);
         scoreBox._tnmScoreViewRO=ro;
       }catch(_e){}
     }
     window.addEventListener('resize',pinScoreViewTools,{passive:true});
   }

   // Fullscreen on every device can fold/unfold the floating controls.
   if(scoreBox){
     fsControlToggle=document.createElement('button');
     fsControlToggle.type='button';
     fsControlToggle.className='tnm-fs-menu-toggle';
     fsControlToggle.textContent='⌃';
     fsControlToggle.title='Ẩn/hiện điều khiển';
     fsControlToggle.setAttribute('aria-label','Ẩn/hiện điều khiển');
     fsControlToggle.addEventListener('click',e=>{
       e.stopPropagation();
       const active=document.fullscreenElement===scoreBox||document.fullscreenElement===document.documentElement||
         scoreBox.closest('#mod-lesson')?.classList.contains('tnm-lesson-fullscreen-root-active')||
         scoreBox.classList.contains('tnm-score-pseudo-fullscreen')||
         scoreBox.classList.contains('tnm-native-fullscreen-overlay')||
         scoreBox.classList.contains('tnm-touch-fullscreen-locked');
       if(!active)return;
       const hidden=scoreBox.classList.toggle('tnm-fs-controls-hidden');
       fsControlToggle.textContent=hidden?'☰':'⌃';
       fsControlToggle.title=hidden?'Mở điều khiển':'Ẩn điều khiển';
       fsControlToggle.setAttribute('aria-label',fsControlToggle.title);
       if(typeof fullscreenToolbarShell!=='undefined'&&fullscreenToolbarShell){
         fullscreenToolbarShell.style.setProperty('display',hidden?'none':'block','important');
       }
       // V3-17: khi ẩn toolbar, trả toàn bộ phần đầu viewport cho MusicXML.
       if(hidden){scoreBox.style.setProperty('padding-top','0px','important');}
       else if(typeof forceFullscreenToolbarVisible==='function')forceFullscreenToolbarVisible();
       requestAnimationFrame(()=>scoreBox._pinScoreViewTools?.());
     });
     scoreBox.appendChild(fsControlToggle);
     scoreBox._pinScoreViewTools?.();
   }

   // V7-15: retain an independent visible handle even when the panel is closed.
   const placeFullscreenMixerHandle=()=>{
     if(!fsMixerToggle||!scoreBox)return;
     // V10.12: the handle belongs to fullscreen only; outside it, clear the inline styles
     // so the normal view never shows a stray mixer icon.
     const fe=document.fullscreenElement||document.webkitFullscreenElement||null;
     const inFs=scoreBox.classList.contains('tnm-score-pseudo-fullscreen')||(fe&&(fe===scoreBox||fe.contains(scoreBox)||scoreBox.contains(fe)));
     if(!inFs){['display','visibility','opacity','pointer-events','position','z-index','top','left','transform'].forEach(k=>fsMixerToggle.style.removeProperty(k));fsMixerToggle.style.setProperty('display','none','important');return;}
     const hidden=scoreBox.classList.contains('tnm-fs-mixer-hidden');
     fsMixerToggle.style.setProperty('display','flex','important');
     fsMixerToggle.style.setProperty('visibility','visible','important');
     fsMixerToggle.style.setProperty('opacity','1','important');
     fsMixerToggle.style.setProperty('pointer-events','auto','important');
     fsMixerToggle.style.setProperty('position','fixed','important');
     fsMixerToggle.style.setProperty('z-index','2147483645','important');
     // V7-16: align handle to the TOP RIGHT corner *inside* the mixer panel.
     // When hidden, preserve a visible small tab at the middle of the left edge.
     if(!hidden&&mixer){
       const r=mixer.getBoundingClientRect();
       fsMixerToggle.style.setProperty('top',Math.max(4,Math.round(r.top+5))+'px','important');
       fsMixerToggle.style.setProperty('left',Math.max(4,Math.round(r.right-36))+'px','important');
       fsMixerToggle.style.setProperty('transform','none','important');
       fsMixerToggle.textContent='×';
     }else{
       fsMixerToggle.style.setProperty('top','50%','important');
       fsMixerToggle.style.setProperty('left','6px','important');
       fsMixerToggle.style.setProperty('transform','translateY(-50%)','important');
       fsMixerToggle.textContent='🎚';
     }
   };
   // V2-71: Mixer fullscreen có nút ẩn/hiện riêng, độc lập với toolbar.
   if(scoreBox&&mixer){
     fsMixerToggle=document.createElement('button');
     fsMixerToggle.type='button';
     fsMixerToggle.className='tnm-fs-mixer-toggle';
     fsMixerToggle.textContent='🎚';
     fsMixerToggle.title='Ẩn/hiện Mixer';
     fsMixerToggle.setAttribute('aria-label','Ẩn/hiện Mixer');
     fsMixerToggle.setAttribute('aria-expanded','true');
     fsMixerToggle.addEventListener('click',e=>{
       e.preventDefault();e.stopPropagation();
       const hidden=scoreBox.classList.toggle('tnm-fs-mixer-hidden');
       // Fullscreen CSS in old versions contains overlapping display rules.
       // Apply visibility explicitly and keep this handle clickable on the left.
       mixer.style.setProperty('display',hidden?'none':'flex','important');
       mixer.style.setProperty('visibility',hidden?'hidden':'visible','important');
       mixer.style.setProperty('pointer-events',hidden?'none':'auto','important');
       fsMixerToggle.textContent=hidden?'🎚':'×';
       fsMixerToggle.title=hidden?'Hiện Mixer':'Ẩn Mixer';
       fsMixerToggle.setAttribute('aria-label',fsMixerToggle.title);
       fsMixerToggle.setAttribute('aria-expanded',hidden?'false':'true');
       placeFullscreenMixerHandle();
     });
     scoreBox.appendChild(fsMixerToggle);
     // Leave the handle in the fullscreen box and above the music viewport.
     fsMixerToggle.addEventListener('pointerdown',e=>e.stopPropagation(),true);
   }
   setupPracticeMixer(box,audio,demoAudio);
   setupIndependentPlayers(box);
   // V2-67: bỏ preload sampler ngay khi mở bài.
   // Initial page load stays light: only audio metadata is warmed when the browser
   // is idle. Full Beat/Vocal decoding happens lazily only when actually needed.
   const warmPracticeAssets=()=>{
     const els=practiceAudioElements(box);
     Object.values(els).forEach(a=>{if(!a)return;try{a.preload='metadata';if(a.readyState<1)a.load()}catch(e){}});
   };
   if('requestIdleCallback' in window)box._tnmAudioIdle=requestIdleCallback(warmPracticeAssets,{timeout:1200});
   else box._tnmAudioIdle=setTimeout(warmPracticeAssets,420);
   box._xmlZoom=defaultScoreZoom();
   box._lessonTempo=Math.max(30,Math.min(300,Number(d.tempo)||60));
   box._audioOffsets=(d&&d.audio_offsets&&typeof d.audio_offsets==='object')?d.audio_offsets:{};
   box._transposeSemitones=0;
   box._practiceAudioEnabled=new Set();
   if(typeof box._showLyrics!=='boolean')box._showLyrics=true;
   if(typeof box._showNoteNames!=='boolean')box._showNoteNames=false;
   const syncModeIconStates=()=>{
     const handMode=box._mode||'both';
     tabs.forEach(btn=>{
       const on=String(btn.dataset.mode||'')===handMode;
       btn.classList.toggle('active',on);
       btn.setAttribute('aria-pressed',on?'true':'false');
     });
     const enabled=box._practiceAudioEnabled instanceof Set?box._practiceAudioEnabled:new Set();
     audioTabs.forEach(btn=>{
       const on=enabled.has(String(btn.dataset.audio||''));
       btn.classList.toggle('active',on);
       btn.setAttribute('aria-pressed',on?'true':'false');
     });
     if(noteNamesBtn){
       const on=box._showNoteNames===true;
       noteNamesBtn.classList.toggle('active',on);
       noteNamesBtn.setAttribute('aria-pressed',on?'true':'false');
       noteNamesBtn.title=on?'Ẩn tên nốt':'Hiện tên nốt';
     }
     if(lyricBtn){
       const on=box._showLyrics!==false;
       lyricBtn.classList.toggle('active',on);
       lyricBtn.setAttribute('aria-pressed',on?'true':'false');
       lyricBtn.title=on?'Ẩn lời hát':'Hiện lời hát';
     }
   };
   box._syncModeIconStates=syncModeIconStates;
   box._pianoVisible=88;
   box._pianoBuilt=false;

   box._scoreTransport=box._scoreTransport||{playing:false,timer:null,index:0,currentGroup:0,activeGroup:0,actualGroup:0,resumeIndex:0,bpm:Number(box._xmlTempo||d.tempo||60)};
   box._scoreTransport.playing=false;
   box._scoreTransport.timer=null;
   box._scoreTransport.index=0;
   box._scoreTransport.bpm=Number(box._xmlTempo||d.tempo||60);
   box._refineStatus=refineStatus;
   box._metronome=box._metronome||{on:false,beat:0};
   $$('.tnm-transport *',box).forEach(el=>{if(el.childNodes.length===1&&el.childNodes[0].nodeType===3&&/^[\s♪♩♫]+$/.test(el.textContent||''))el.remove();});
   clearTransportStates(box);
   syncModeIconStates();
   if(xmlTranspose){const tt=xmlTranspose.closest('.tnm-transpose-tool');if(tt){tt.classList.remove('active');tt.setAttribute('aria-pressed','false');}}
   const metroBtn=$('.tnm-metronome-toggle',box);
   const monkeyCheck=$('.tnm-monkey-check',box);
   const keySyncCheck=$('.tnm-key-sync-check',box);
   const monkeyToggle=monkeyCheck?.closest('.tnm-monkey-toggle');
   if(monkeyToggle){const on=!!monkeyCheck.checked;monkeyToggle.classList.toggle('active',on);monkeyToggle.setAttribute('aria-pressed',on?'true':'false');}
   if(metroBtn)metroBtn.addEventListener('click',()=>toggleScoreMetronome(box));
   if(monkeyCheck)monkeyCheck.addEventListener('change',()=>{
     const toggle=monkeyCheck.closest('.tnm-monkey-toggle');
     const on=!!monkeyCheck.checked;
     if(toggle){toggle.classList.toggle('active',on);toggle.setAttribute('aria-pressed',on?'true':'false');}
     ensureScoreMonkeys(box,Math.max(1,scoreStaffKeys(box).length));
     updateVisualCursor(box,box._scoreTransport?.eventIndex||0);
   });
   const ensureVirtualKeyboard=()=>{
     if(keyboard&&!box._pianoBuilt){buildPianoKeyboard(keyboard,box);box._pianoBuilt=true;}
   };
   const syncKeyboardPlacement=()=>{
     if(!keyboardShell)return;
     const on=!!keySyncCheck?.checked;
     if(on)ensureVirtualKeyboard();
     keyboardShell.classList.toggle('tnm-keyboard-hidden',!on);
     const toggle=keySyncCheck?.closest('.tnm-piano-toggle');
     if(toggle){toggle.classList.toggle('active',on);toggle.setAttribute('aria-pressed',on?'true':'false');}
     if(scoreBox&&keyboardShell.parentElement!==scoreBox)scoreBox.appendChild(keyboardShell);
     keyboardShell.classList.remove('tnm-keyboard-fullscreen');
     scoreBox?.classList.toggle('tnm-score-with-keyboard',on);
     // Re-dock zoom in the keyboard header or restore its normal floating position.
     scoreBox?._pinScoreViewTools?.();

   };
   if(keySyncCheck)keySyncCheck.addEventListener('change',()=>{
     if(!keySyncCheck.checked)box.querySelectorAll('.tnm-piano-keys button.playback-active').forEach(k=>k.classList.remove('playback-active'));
     syncKeyboardPlacement();
     if(keySyncCheck.checked)updateVisualCursor(box,box._scoreTransport?.eventIndex||0);
   });
   const tempoStandard=$('.tnm-tempo-standard',box);
   if(tempo){
     let tnmTempoLast=Number(tempo.value)||0;
     const tempoTickFeedback=()=>{
       const now=Number(tempo.value)||0;if(now===tnmTempoLast)return;tnmTempoLast=now;
       try{if(navigator.vibrate)navigator.vibrate(4)}catch(_e){}
       tempo.classList.remove('tnm-tempo-tick');void tempo.offsetWidth;tempo.classList.add('tnm-tempo-tick');
       if(bpm){bpm.classList.remove('tnm-tempo-bump');void bpm.offsetWidth;bpm.classList.add('tnm-tempo-bump');}
     };
     tempo.addEventListener('input',()=>{
       if(bpm)bpm.textContent=tempo.value+' BPM';
       paintXmlTempoTrack(tempo);
       tempoTickFeedback();
       schedulePracticeAudioResync(box);

     });
   }
     if(tempoStandard){
       const resetTempo=()=>{
         const standard=Math.max(30,Math.min(300,Number(tempoStandard.dataset.standard||box._lessonTempo||box._xmlTempo||60)));
         tempo.value=String(standard);
         tempo.dispatchEvent(new Event('input',{bubbles:true}));
         tempo.dispatchEvent(new Event('change',{bubbles:true}));
         try{if(navigator.vibrate)navigator.vibrate([7,18,7])}catch(_e){}
         tempoStandard.classList.remove('tnm-tempo-standard-hit');void tempoStandard.offsetWidth;tempoStandard.classList.add('tnm-tempo-standard-hit');
         if(refineStatus)refineStatus.textContent='Tempo mặc định: '+standard+' BPM';
       };
       tempoStandard.addEventListener('click',resetTempo);
       tempoStandard.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();resetTempo();}});
     }


   const primePracticeAudioOnTouch=(mode)=>{
     const isIOS=/iPad|iPhone|iPod/i.test(navigator.userAgent||'') ||
       (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
     if(!isIOS)return;
     const ac=window.TNMPianoAudio?.getAudioState?.()?.ctx||box._scoreAudio?.ctx;
     if(ac?.state==='suspended')try{ac.resume().catch(()=>{});}catch(_e){}
     const media=practiceAudioElements(box)[mode];
     if(!media||!media.paused)return;
     // iOS Safari requires play() while click's user activation is still active.
     // Start silently once, then pause. The existing score-clock scheduler owns
     // all actual Beat/Vocal starts and offsets after the gesture is unlocked.
     const oldMuted=media.muted;
     try{
       media.muted=true;
       const promise=media.play();
       Promise.resolve(promise).then(()=>{
         try{media.pause();media.muted=oldMuted;}catch(_e){}
       }).catch(()=>{media.muted=oldMuted;});
     }catch(_e){media.muted=oldMuted;}
   };
   audioTabs.forEach(btn=>btn.addEventListener('click',async()=>{
     const mode=btn.dataset.audio||'';if(!mode)return;
     const enabled=practiceEnabledModes(box);
     if(enabled.has(mode)){
       enabled.delete(mode);if(box._audioToggleRevision)box._audioToggleRevision[mode]=(box._audioToggleRevision[mode]||0)+1;stopPracticeTrack(box,mode,false);
     }else{
       enabled.add(mode);
       primePracticeAudioOnTouch(mode);
       syncModeIconStates();
       const revision=box._audioToggleRevision=(box._audioToggleRevision||{});
       const token=revision[mode]=(revision[mode]||0)+1;
       await warmPracticeAudioMode(box,mode,true);
       if(enabled.has(mode)&&token===revision[mode]&&box._scoreTransport?.playing)syncPracticeAudioToCurrentScore(box,[mode]);
     }
     syncModeIconStates();
     if(refineStatus){
       const hand=box._mode==='right'?'Tay phải':box._mode==='left'?'Tay trái':'Hai tay';
       const names=[...enabled].map(x=>x==='beat'?'Beat':'Vocal / Melody');
       refineStatus.textContent=(names.length?('Đang chọn '+hand+' + '+names.join(' + ')):('Chỉ phát '+hand))+practiceAudioFallbackNotice(box);
     }
   }));

   if(noteNamesBtn)noteNamesBtn.addEventListener('click',async()=>{
     box._showNoteNames=!box._showNoteNames;
     syncModeIconStates();
     try{await renderMode(box,box._mode||'both',d,true);syncModeIconStates();}
     catch(e){box._showNoteNames=!box._showNoteNames;syncModeIconStates();if(refineStatus)refineStatus.textContent='⚠ '+e.message;}
   });
   if(lyricBtn)lyricBtn.addEventListener('click',async()=>{
     box._showLyrics=!(box._showLyrics!==false);
     syncModeIconStates();
     try{
       await renderMode(box,box._mode||'both',d,true);
       syncModeIconStates();
       if(refineStatus)refineStatus.textContent=(box._showLyrics!==false?'Đã bật lời hát':'Đã ẩn lời hát')+' · '+((box._mode||'both')==='both'?'Hai tay':box._mode==='right'?'Tay phải':'Tay trái');
     }catch(e){
       box._showLyrics=!box._showLyrics;
       syncModeIconStates();
       if(refineStatus)refineStatus.textContent='⚠ '+e.message;
     }
   });

   tabs.forEach(btn=>btn.addEventListener('click',async()=>{
     const mode=btn.dataset.mode;
     box._mode=mode||'both';
     syncModeIconStates();
     try{
       stopScoreTransport(box);
       setTransportActive(box,'play',false);
       
       await renderMode(box,mode,d);
       syncModeIconStates();
       try{scoreTransportInit(box,box._displayedXML||box._currentXml||'');}catch(e){}

       if(refineStatus)refineStatus.textContent='Sẵn sàng · '+(mode==='both'?'Hai tay':mode==='right'?'Tay phải':'Tay trái')+' · Tempo '+(tempo?.value||d.tempo_start||60)+' BPM';
       saveProgress(d,mode,25);
     }catch(e){
       if(refineStatus)refineStatus.textContent='⚠ '+e.message;
     }
   }));

   /* 03 — Transport controls ONLY the interactive MusicXML score. */
   const currentTransportGroup=()=>{
     const st=box._scoreTransport,groups=ensureTransportGroups(box);if(!st||!groups.length)return 0;
     return Math.max(0,Math.min(groups.length-1,Number.isFinite(st.actualGroup)?st.actualGroup:(Number.isFinite(st.activeGroup)?st.activeGroup:(Number.isFinite(st.resumeIndex)?st.resumeIndex:0))));
   };
   const paintLoopStateButton=(btn,on,ready=false)=>{
     if(!btn)return;
     const active=!!on;
     // V2-50: selected state is deliberately subtle — a pale purple tint only.
     const bg=active?'#f0e8ff':'#ffffff';
     const border=active?'#c6afea':'#dfe5ea';
     const color=active?'#6540a9':'#26313b';
     btn.style.setProperty('background-color',bg,'important');
     btn.style.setProperty('background',bg,'important');
     btn.style.setProperty('border-color',border,'important');
     btn.style.setProperty('color',color,'important');
     btn.style.setProperty('box-shadow',active?'0 0 0 1px rgba(117,67,199,.08)':'none','important');
     const icon=btn.querySelector('.tnm-transport-icon');
     if(icon)icon.style.setProperty('color',active?'#7543c7':'#56616c','important');
   };
   const paintLoopPoints=()=>{
     const aSet=Number.isInteger(box._loopA),bSet=Number.isInteger(box._loopB);
     const armA=box._loopPointArmed==='A',armB=box._loopPointArmed==='B';
     if(loopABtn){loopABtn.classList.toggle('is-set',aSet);loopABtn.classList.toggle('is-armed',armA);loopABtn.setAttribute('aria-pressed',(aSet||armA)?'true':'false');paintLoopStateButton(loopABtn,aSet||armA,false);}
     if(loopBBtn){loopBBtn.classList.toggle('is-set',bSet);loopBBtn.classList.toggle('is-armed',armB);loopBBtn.setAttribute('aria-pressed',(bSet||armB)?'true':'false');paintLoopStateButton(loopBBtn,bSet||armB,false);}
     if(loopToggleBtn){
       const ready=aSet&&bSet&&box._loopB>box._loopA;
       loopToggleBtn.classList.toggle('is-ready',ready);
       loopToggleBtn.classList.toggle('is-active',!!box._loopEnabled);
       loopToggleBtn.setAttribute('aria-pressed',box._loopEnabled?'true':'false');
       paintLoopStateButton(loopToggleBtn,!!box._loopEnabled,false);
     }
     paintScoreLoopMarkers(box);
   };
   box._paintLoopPoints=paintLoopPoints;
   box._loopA=null;box._loopB=null;box._loopASource=null;box._loopBSource=null;box._loopEnabled=false;box._loopPointArmed=null;
   box._unsetLoopPointA=()=>{
     // V3-5: A là mốc gốc của vòng lặp; bỏ A thì B cũng phải nhả luôn.
     box._loopA=null;box._loopASource=null;box._loopB=null;box._loopBSource=null;box._loopEnabled=false;box._loopPointArmed=null;paintLoopPoints();
     if(refineStatus)refineStatus.textContent='A/B · Đã bỏ điểm chọn';
     return true;
   };
   box._unsetLoopPointB=()=>{
     box._loopB=null;box._loopBSource=null;box._loopEnabled=false;paintLoopPoints();
     if(refineStatus)refineStatus.textContent='B · Đã bỏ điểm chọn';
     return true;
   };
   box._setLoopPointA=(value=currentTransportGroup(),toggleSame=false)=>{
     const groups=ensureTransportGroups(box),a=Math.max(0,Math.min(groups.length-1,Number(value)||0));
     if(toggleSame&&Number.isInteger(box._loopA)&&box._loopA===a)return box._unsetLoopPointA();
     box._loopA=a;box._loopASource=Number.isFinite(groups[a]?.sourceGroupIndex)?Number(groups[a].sourceGroupIndex):a;
     if(Number.isInteger(box._loopB)&&box._loopB<=a){box._loopB=null;box._loopBSource=null;box._loopEnabled=false;}
     paintLoopPoints();
     if(refineStatus)refineStatus.textContent='A · Đã đánh dấu điểm bắt đầu';
     return true;
   };
   box._setLoopPointB=(value=currentTransportGroup(),toggleSame=false)=>{
     const groups=ensureTransportGroups(box),b=Math.max(0,Math.min(groups.length-1,Number(value)||0)),a=box._loopA;
     if(toggleSame&&Number.isInteger(box._loopB)&&box._loopB===b)return box._unsetLoopPointB();
     if(!Number.isInteger(a)){if(refineStatus)refineStatus.textContent='Hãy chọn A trước.';return false;}
     const bSource=Number.isFinite(groups[b]?.sourceGroupIndex)?Number(groups[b].sourceGroupIndex):b;
     const aSource=Number.isFinite(box._loopASource)?Number(box._loopASource):(Number.isFinite(groups[a]?.sourceGroupIndex)?Number(groups[a].sourceGroupIndex):a);
     if(b<=a||bSource<=aSource){if(refineStatus)refineStatus.textContent='B phải nằm ở vị trí phía sau A trên bản nhạc.';return false;}
     box._loopB=b;box._loopBSource=bSource;
     // V3-6: đủ A+B là tự động lặp, không cần icon AB riêng.
     box._loopEnabled=true;paintLoopPoints();
     if(refineStatus)refineStatus.textContent='B · Đã đánh dấu điểm kết thúc · Tự động lặp A–B';
     return true;
   };
   paintLoopPoints();
   if(playBtn)playBtn.addEventListener('click',async()=>{
     clearFullscreenClickCursor(box);
     if(!box._scoreMap?.events?.length){if(refineStatus)refineStatus.textContent='Bản nhạc tương tác chưa sẵn sàng.';return;}
     const st=box._scoreTransport,groups=ensureTransportGroups(box);if(!groups.length)return;
     if(st.playing){
       const active=currentTransportGroup();
       stopScoreTransport(box);
       st.resumeIndex=active;st.currentGroup=active;st.activeGroup=active;st.actualGroup=active;st.pausedExact=true;st.skipCountInOnce=false;
       preparePlaybackFromGroup(box,active);st.pausedExact=true;st.skipCountInOnce=false;
       setTransportActive(box,'play',false);
       if(refineStatus)refineStatus.textContent='⏸ Dừng tại vị trí hiện tại · bấm Phát để tiếp tục từ đây';
       return;
     }
     const request=box._playRequest=(box._playRequest||0)+1;
     const enabledAudio=[...practiceEnabledModes(box)];
     if(refineStatus)refineStatus.textContent=enabledAudio.length?'Đang nạp Piano + '+enabledAudio.map(x=>x==='beat'?'Beat':'Vocal / Melody').join(' + ')+'…':'Đang nạp Piano…';
     await Promise.all([window.TNMPianoAudio?.ready?.()||Promise.resolve(true),warmEnabledPracticeAudio(box),warmCountInNumbers(box)]);
     if(request!==box._playRequest||st!==box._scoreTransport||!box.isConnected)return;
     const exact=!!st.pausedExact;
     let target=Number.isFinite(st.resumeIndex)?st.resumeIndex:0;
     const la=box._loopA,lb=box._loopB,loopOn=!!box._loopEnabled&&Number.isInteger(la)&&Number.isInteger(lb)&&la>=0&&lb>la&&lb<groups.length;
     if(loopOn&&!exact&&(target<la||target>lb))target=la;
     if(exact){preparePlaybackFromGroup(box,target);st.skipCountInOnce=false;}else{preparePlaybackFromMeasure(box,target);st.skipCountInOnce=false;}
     st.pausedExact=false;
     setTransportActive(box,'play',true);
     if(refineStatus)refineStatus.textContent='▶ Đang phát bản nhạc'+(loopOn?' · Lặp A–B':'')+' · '+(tempo?.value||60)+' BPM'+practiceAudioFallbackNotice(box);
     playScoreTransport(box);saveProgress(d,'practice',50);
   });
   if(restartBtn)restartBtn.addEventListener('click',()=>{
     if(!box._scoreMap?.events?.length)return;
     stopScoreTransport(box);
     const groups=ensureTransportGroups(box);
     const hasAB=Number.isInteger(box._loopA)&&Number.isInteger(box._loopB)&&box._loopB>box._loopA;
     const target=hasAB?box._loopA:0;
     const g=groups[target];
     box._scoreTransport.index=target;box._scoreTransport.eventIndex=Number.isFinite(g?.firstEventIndex)?g.firstEventIndex:0;
     box._scoreTransport.currentGroup=target;box._scoreTransport.activeGroup=target;box._scoreTransport.actualGroup=target;box._scoreTransport.resumeIndex=target;box._scoreTransport.pausedExact=true;box._scoreTransport.skipCountInOnce=false;
     syncCursorToEvent(box,Number.isFinite(g?.sourceGroupIndex)?g.sourceGroupIndex:target);updateVisualCursor(box,target);
     setTransportActive(box,'play',false);pulseTransport(box,'restart');
     if(refineStatus)refineStatus.textContent=hasAB?'↻ Đã về điểm A':'↻ Đã về đầu bản nhạc';
   });
   if(prevBtn)prevBtn.addEventListener('click',()=>{
     if(!box._scoreMap?.events?.length)return;
     const moved=seekMeasure(box,-1);
     setTransportActive(box,'play',false);pulseTransport(box,'prev');
     if(refineStatus)refineStatus.textContent=moved?'← Lùi 1 ô nhịp':'← Đã ở đầu bản nhạc';
   });
   if(nextBtn)nextBtn.addEventListener('click',()=>{
     if(!box._scoreMap?.events?.length)return;
     const moved=seekMeasure(box,1);
     setTransportActive(box,'play',false);pulseTransport(box,'next');
     if(refineStatus)refineStatus.textContent=moved?'→ Tiến 1 ô nhịp':'→ Đã ở cuối bản nhạc';
   });
   if(loopABtn)loopABtn.addEventListener('click',()=>{
     if(!box._scoreMap?.events?.length)return;
     if(Number.isInteger(box._loopA)){box._unsetLoopPointA?.();return;}
     // V3-5: nếu người học vừa đưa con trỏ/click vào một vị trí cụ thể,
     // bấm A sẽ lấy CHÍNH vị trí con trỏ đó (cùng kết quả với chuột phải/giữ cảm ứng).
     const selected=Number.isInteger(box._scoreSelectedGroup)?box._scoreSelectedGroup:currentTransportGroup();
     if(Number.isInteger(selected)){
       box._loopPointArmed=null;box._setLoopPointA?.(selected,false);
       if(refineStatus)refineStatus.textContent='A · Đã đặt đúng tại vị trí con trỏ hiện tại';
       return;
     }
     box._loopPointArmed='A';paintLoopPoints();
     if(refineStatus)refineStatus.textContent='A · Chạm/click vị trí trên bản nhạc để đặt điểm A';
   });
   if(loopBBtn)loopBBtn.addEventListener('click',()=>{
     if(!box._scoreMap?.events?.length)return;
     if(Number.isInteger(box._loopB)){box._unsetLoopPointB?.();return;}
     if(!Number.isInteger(box._loopA)){
       box._loopPointArmed='A';paintLoopPoints();
       if(refineStatus)refineStatus.textContent='Hãy chọn A trước';
       return;
     }
     const selected=Number.isInteger(box._scoreSelectedGroup)?box._scoreSelectedGroup:currentTransportGroup();
     if(Number.isInteger(selected)&&selected>box._loopA){
       box._loopPointArmed=null;box._setLoopPointB?.(selected,false);
       if(refineStatus)refineStatus.textContent='B · Đã đặt đúng tại vị trí con trỏ hiện tại';
       return;
     }
     box._loopPointArmed='B';paintLoopPoints();
     if(refineStatus)refineStatus.textContent='B · Chạm/click một vị trí phía sau A để đặt điểm B';
   });
   // V3-6: bỏ icon AB; vòng lặp tự bật khi đủ hai điểm A và B.


   /* Legacy hidden Listen button is not part of section 03 transport. */
   if(listenBtn)listenBtn.setAttribute('aria-hidden','true');

   // Virtual piano is lazy-built only when the learner enables the piano icon.
   syncKeyboardPlacement();
   if(fitBtn)fitBtn.addEventListener('click',()=>fitScore(box));
   if(zoomIn)zoomIn.addEventListener('click',async()=>{
     const o=box._osmd;if(!o)return;o.zoom=Math.min(1.5,o.zoom+.1);box._xmlZoom=o.zoom;box._scoreCursorRectCache=new Map();box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1;await o.render();box._scoreMeasureHits=null;box._scorePointHits=null;box._scorePointHitSize=null;prepareScoreMeasureHitMap(box);refreshScoreFollowersAfterLayout(box);
     const z=$('.zoomlabel',box);if(z)z.textContent=Math.round(o.zoom*100)+'%';
   });
   if(zoomOut)zoomOut.addEventListener('click',async()=>{
     const o=box._osmd;if(!o)return;o.zoom=Math.max(.30,o.zoom-.1);box._xmlZoom=o.zoom;box._scoreCursorRectCache=new Map();box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1;await o.render();box._scoreMeasureHits=null;box._scorePointHits=null;box._scorePointHitSize=null;prepareScoreMeasureHitMap(box);refreshScoreFollowersAfterLayout(box);
     const z=$('.zoomlabel',box);if(z)z.textContent=Math.round(o.zoom*100)+'%';
   });
   if(xmlFit)xmlFit.addEventListener('click',()=>fitScore(box));
   if(xmlPlus)xmlPlus.addEventListener('click',async()=>{
     const o=box._osmd;if(!o)return;o.zoom=Math.min(1.5,o.zoom+.1);box._xmlZoom=o.zoom;box._scoreCursorRectCache=new Map();box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1;await o.render();box._scoreMeasureHits=null;box._scorePointHits=null;box._scorePointHitSize=null;prepareScoreMeasureHitMap(box);refreshScoreFollowersAfterLayout(box);
     if(xmlZoom)xmlZoom.textContent=Math.round(o.zoom*100)+'%';
   });
   if(xmlMinus)xmlMinus.addEventListener('click',async()=>{
     const o=box._osmd;if(!o)return;o.zoom=Math.max(.30,o.zoom-.1);box._xmlZoom=o.zoom;box._scoreCursorRectCache=new Map();box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1;await o.render();box._scoreMeasureHits=null;box._scorePointHits=null;box._scorePointHitSize=null;prepareScoreMeasureHitMap(box);refreshScoreFollowersAfterLayout(box);
     if(xmlZoom)xmlZoom.textContent=Math.round(o.zoom*100)+'%';
   });
   if(xmlTranspose)xmlTranspose.addEventListener('change',async()=>{
     box._transposeSemitones=Number(xmlTranspose.value||0);
     const transposeTool=xmlTranspose.closest('.tnm-transpose-tool');
     const transposeOn=Math.abs(box._transposeSemitones)>.0001;
     if(transposeTool){transposeTool.classList.toggle('active',transposeOn);transposeTool.setAttribute('aria-pressed',transposeOn?'true':'false');}
     box._practiceAudioTranspose=box._transposeSemitones;
     transposeLiveScore(box);
     if(refineStatus)refineStatus.textContent='Đang chuyển tông '+(box._transposeSemitones>0?'+':'')+box._transposeSemitones+'…';
     try{await renderMode(box,box._mode||'both',d,true); if(refineStatus)refineStatus.textContent='Transpose '+(box._transposeSemitones>0?'+':'')+box._transposeSemitones+(box._scoreTransport?.playing?' · Đang phát':' · Sẵn sàng')+practiceAudioFallbackNotice(box);}
     catch(e){if(refineStatus)refineStatus.textContent='⚠ '+e.message;}
   });
   const syncFullscreenButtonState=active=>{
     if(!xmlFullscreen)return;
     xmlFullscreen.classList.toggle('is-exit',!!active);
     xmlFullscreen.classList.toggle('active',!!active);
     xmlFullscreen.setAttribute('aria-pressed',active?'true':'false');
     // In fullscreen the top icon remains the fullscreen symbol; the explicit
     // close X is a separate accessible button immediately below it.
     xmlFullscreen.textContent='⛶';
     xmlFullscreen.title=active?'Thoát toàn màn hình':'Toàn màn hình';
     xmlFullscreen.setAttribute('aria-label',xmlFullscreen.title);
   };
   let fullscreenToolbarShell=null;
   let fullscreenActionRail=null;
   let fsExitClose=null;
   const ensureFullscreenActionRail=()=>{
     if(!scoreBox||!fsControlToggle||!xmlFullscreen)return;
     if(!fullscreenActionRail||!fullscreenActionRail.isConnected){
       fullscreenActionRail=document.createElement('div');
       fullscreenActionRail.className='tnm-fs-action-rail';
       scoreBox.appendChild(fullscreenActionRail);
     }
     if(!fsExitClose){
       fsExitClose=document.createElement('button');
       fsExitClose.type='button';
       fsExitClose.className='tnm-fs-exit-close';
       fsExitClose.textContent='×';
       fsExitClose.title='Thoát toàn màn hình';
       fsExitClose.setAttribute('aria-label','Thoát toàn màn hình');
       fsExitClose.addEventListener('click',event=>{
         event.preventDefault();event.stopPropagation();
         // Use the fullscreen exit routine directly; synthetic button clicks
         // can be swallowed by the lesson's interaction handlers on Safari.
         closeLessonFullscreenOnly();
       });
     }
     // V7-19: Menu toggle, fullscreen, then close (top to bottom).
     // V7-22: the fullscreen button belongs to the normal toolbar only.
     // While already fullscreen, show ONLY toolbar visibility and close.
     fullscreenActionRail.appendChild(fsControlToggle);
     fullscreenActionRail.appendChild(fsExitClose);
     if(xmlFullscreen.parentElement!==transport)transport.appendChild(xmlFullscreen);
     xmlFullscreen.style.setProperty('display','none','important');
     fsControlToggle.hidden=false;
     fsControlToggle.style.setProperty('display','flex','important');
     fsControlToggle.style.setProperty('visibility','visible','important');
     fullscreenActionRail.setAttribute('role','group');
     fullscreenActionRail.setAttribute('aria-label','Điều khiển toàn màn hình và thanh công cụ');
     for(const b of [fsControlToggle,xmlFullscreen]){
       ['position','top','right','bottom','left','transform','margin'].forEach(k=>b.style.removeProperty(k));
     }
   };
   const ensureFullscreenToolbarShell=()=>{
     if(!scoreBox||!transport)return null;
     if(!fullscreenToolbarShell||!fullscreenToolbarShell.isConnected){
       fullscreenToolbarShell=document.createElement('div');
       fullscreenToolbarShell.className='tnm-fullscreen-toolbar-shell';
       // First child of scrollable score: the toolbar occupies real height,
       // instead of covering the opening staff as a fixed overlay.
       scoreBox.prepend(fullscreenToolbarShell);
     }
     return fullscreenToolbarShell;
   };
   const forceFullscreenToolbarVisible=()=>{
     if(!transport||!scoreBox)return;
     // Only update passive visual state. A toolbar DOM reorder during an
     // active click can cancel the browser's click delivery on Safari.
     box._tnmSyncCanonicalToolbar?.();
     box._syncModeIconStates?.();
     const shell=ensureFullscreenToolbarShell();if(!shell)return;
     if(transport.parentElement!==shell)shell.appendChild(transport);
     box._tnmSyncCanonicalToolbar?.();
     const vw=Math.max(window.innerWidth||0,document.documentElement?.clientWidth||0);
     const compact=vw<=1180, phone=vw<=700;
     const hidden=scoreBox.classList.contains('tnm-fs-controls-hidden');
     shell.style.setProperty('display',hidden?'none':'block','important');
     if(hidden)return;
     // Sticky is in-flow, reserving its own height ahead of the first staff.
     // The dedicated action rail is exactly 41px wide beside the shell.
     shell.style.setProperty('position','sticky','important');
     shell.style.setProperty('left','0px','important');
     shell.style.setProperty('right','auto','important');
     shell.style.setProperty('width','calc(100% - 41px)','important');
     shell.style.setProperty('max-width','none','important');
     shell.style.setProperty('box-sizing','border-box','important');
     shell.style.setProperty('top','0px','important');
     shell.style.setProperty('z-index','2147483000','important');
     shell.style.setProperty('padding','0','important');
     shell.style.setProperty('background','transparent','important');
     shell.style.setProperty('pointer-events','auto','important');

     // V7-9: use one flattened ordered flow for every touchscreen fullscreen,
     // not a grouped row layout on tablet and a separate layout on phone.
     [metroTools,handWrap,audioWrap].filter(Boolean).forEach(el=>{
       if(transport.classList.contains('tnm-v711-canonical-toolbar'))return;
       el.classList.add('tnm-atomic-toolbar-group');
       el.style.setProperty('display','contents','important');
       ['flex','width','min-width','max-width','gap'].forEach(prop=>el.style.removeProperty(prop));
     });
     const allAtomic=transport.querySelectorAll('[data-tnm-atomic-order]');
     allAtomic.forEach(el=>{
       const ord=Number(el.dataset.tnmAtomicOrder||0);
       if(ord&&!transport.classList.contains('tnm-v711-canonical-toolbar'))el.style.setProperty('order',String(ord),'important');
     });
     transport.style.setProperty('display','flex','important');
     transport.style.setProperty('width','100%','important');
     transport.style.setProperty('max-width','100%','important');
     transport.style.setProperty('box-sizing','border-box','important');
     if(phone){
       transport.style.removeProperty('grid-template-columns');
       transport.style.removeProperty('grid-auto-flow');
       transport.style.removeProperty('grid-auto-rows');
     }
     transport.style.setProperty('visibility','visible','important');
     transport.style.setProperty('opacity','1','important');
     transport.style.setProperty('pointer-events','auto','important');
     transport.style.setProperty('touch-action','manipulation','important');
     transport.style.setProperty('position','relative','important');
     transport.style.setProperty('left','auto','important');
     transport.style.setProperty('right','auto','important');
     transport.style.setProperty('top','auto','important');
     transport.style.setProperty('bottom','auto','important');
     transport.style.setProperty('transform','none','important');
     transport.style.setProperty('width','100%','important');
     transport.style.setProperty('max-width','none','important');
     transport.style.setProperty('height','auto','important');
     transport.style.setProperty('min-height',compact?'auto':'46px','important');
     transport.style.setProperty('overflow','visible','important');
     transport.style.setProperty('flex-wrap','wrap','important');
     transport.style.setProperty('align-items','center','important');
     transport.style.setProperty('align-content','center','important');
     transport.style.setProperty('justify-content',compact?'flex-start':'center','important');
     transport.style.setProperty('gap',compact?'1px':'3px','important');
     transport.style.setProperty('row-gap',compact?'3px':'4px','important');
     transport.style.setProperty('padding',phone?'4px':(compact?'5px':'6px 8px'),'important');
     if(!phone){
       transport.style.removeProperty('grid-template-columns');
       transport.style.removeProperty('grid-auto-flow');
       transport.style.removeProperty('grid-auto-rows');
     }
     transport.style.setProperty('background','rgba(236,247,255,.90)','important');
     transport.style.setProperty('border','1px solid rgba(126,170,205,.38)','important');
     transport.style.setProperty('border-radius','12px','important');
     transport.style.setProperty('box-shadow','none','important');
     transport.style.setProperty('backdrop-filter','blur(8px)','important');

     [...transport.children].forEach((el,idx)=>{
       const ord=transport.classList.contains('tnm-v711-canonical-toolbar')?0:Number(el.dataset.tnmToolbarOrder||idx+1);
       el.style.setProperty('order',String(ord),'important');
       el.style.setProperty('visibility','visible','important');
       el.style.setProperty('opacity','1','important');
       if(phone&&(el.classList.contains('tnm-metronome-tools')||el.classList.contains('tnm-hand-tabs')||el.classList.contains('tnm-audio-tabs'))){
         // V3-17: chỉ ở fullscreen điện thoại, bung wrapper về display:contents để
         // từng icon tự lấp đầy hàng theo đúng thứ tự. Icon ẩn không chiếm chỗ.
         el.style.setProperty('display','contents','important');
         ['gap','flex','width','min-width','max-width'].forEach(k=>el.style.removeProperty(k));
       }else if(phone&&el.classList.contains('tnm-transpose-tool')){
         el.style.setProperty('display','flex','important');
         el.style.setProperty('flex','0 0 58px','important');
         el.style.setProperty('width','58px','important');
         el.style.setProperty('min-width','58px','important');
         el.style.setProperty('max-width','58px','important');
       }else if(phone&&el.classList.contains('tnm-tempo-control')){
         el.style.setProperty('display','grid','important');
         el.style.setProperty('flex','0 0 118px','important');
         el.style.setProperty('width','118px','important');
         el.style.setProperty('min-width','118px','important');
         el.style.setProperty('max-width','118px','important');
       }else if(phone){
         el.style.setProperty('display','inline-flex','important');
         el.style.setProperty('flex','0 0 36px','important');
         el.style.setProperty('width','36px','important');
         el.style.setProperty('min-width','36px','important');
         el.style.setProperty('max-width','36px','important');
         el.style.setProperty('height','30px','important');
         el.style.setProperty('min-height','30px','important');
       }else if(el.classList.contains('tnm-hand-tabs')||el.classList.contains('tnm-audio-tabs')||el.classList.contains('tnm-metronome-tools')){
         el.style.setProperty('display','flex','important');
         el.style.setProperty('align-items','center','important');
         el.style.setProperty('gap','3px','important');
         el.style.setProperty('flex','0 0 auto','important');
       }else if(el.classList.contains('tnm-tempo-control')){
         el.style.setProperty('display','grid','important');
         el.style.setProperty('flex',compact?'0 1 320px':'1 1 260px','important');
         el.style.setProperty('width',compact?'320px':'auto','important');
         el.style.setProperty('min-width',compact?'220px':'220px','important');
         el.style.setProperty('max-width',compact?'min(320px,100%)':'330px','important');
         el.style.removeProperty('grid-column');
       }else if(el.classList.contains('tnm-transpose-tool')){
         el.style.setProperty('display','flex','important');
         el.style.setProperty('flex','0 0 auto','important');
       }else{
         el.style.setProperty('display','inline-flex','important');
         el.style.setProperty('flex','0 0 auto','important');
       }
       // V4-5: mobile toolbar must never stretch either harmony button.
       if(el.classList.contains('tnm-harmony-btn')){
         el.style.setProperty('display','inline-flex','important');
         el.style.setProperty('flex','0 0 82px','important');
         el.style.setProperty('width','82px','important');
         el.style.setProperty('min-width','82px','important');
         el.style.setProperty('max-width','82px','important');
         el.style.setProperty('align-self','center','important');
       }
     });

     if(phone){
       // V3-17: mọi icon thật sự tham gia cùng một luồng flex, kích thước khoảng 2/3 V3-16.
       // dataset atomic giữ thứ tự ngay cả khi Beat/Vocal hoặc icon tương lai bị ẩn.
       [...transport.querySelectorAll('[data-tnm-atomic-order]')].forEach(el=>{
         const ord=Number(el.dataset.tnmAtomicOrder||0);if(ord)el.style.setProperty('order',String(ord),'important');
         if(el.classList.contains('tnm-tempo-control'))return;
         if(el.classList.contains('tnm-transpose-tool'))return;
         el.style.setProperty('display','inline-flex','important');
         el.style.setProperty('flex','0 0 36px','important');
         el.style.setProperty('width','36px','important');
         el.style.setProperty('min-width','36px','important');
         el.style.setProperty('max-width','36px','important');
         el.style.setProperty('height','30px','important');
         el.style.setProperty('min-height','30px','important');
         el.style.setProperty('margin','0','important');
         if(el.classList.contains('tnm-harmony-btn')){
           el.style.setProperty('flex','0 0 72px','important');
           for(const key of ['width','min-width','max-width'])el.style.setProperty(key,'72px','important');
         }
       });
     }

     // Apply atom ordering LAST, after previous fullscreen width/order overrides.
     // Tempo stays the last wider item and may wrap onto its own line.
     [metroTools,handWrap,audioWrap].filter(Boolean).forEach(g=>{if(!transport.classList.contains('tnm-v711-canonical-toolbar'))g.style.setProperty('display','contents','important');});
     allAtomic.forEach(el=>{
       const ord=Number(el.dataset.tnmAtomicOrder||0);
       if(ord&&!transport.classList.contains('tnm-v711-canonical-toolbar'))el.style.setProperty('order',String(ord),'important');
     });
     // V7-22: equal height for each toolbar item, regardless of label width.
     const toolbarHeight=window.innerWidth<=700?34:window.innerWidth<=1180?40:46;
     transport.querySelectorAll('button, .tnm-transpose-tool, .tnm-tempo-control, .tnm-metronome-tools > label').forEach(item=>{
       if(item===xmlFullscreen)return;
       item.style.setProperty('height',toolbarHeight+'px','important');
       item.style.setProperty('min-height',toolbarHeight+'px','important');
       item.style.setProperty('max-height',toolbarHeight+'px','important');
       item.style.setProperty('box-sizing','border-box','important');
     });
     // No synthetic top padding: toolbar's natural layout height creates the gap.
     scoreBox.style.setProperty('padding-top','0px','important');
     requestAnimationFrame(()=>scoreBox._pinScoreViewTools?.());
     scoreBox.style.setProperty('width','100vw','important');
     scoreBox.style.setProperty('height','100dvh','important');
     scoreBox.style.setProperty('max-width','none','important');
     requestAnimationFrame(()=>scoreBox._pinScoreViewTools?.());
   };
   // iPad Safari uses app-level fullscreen, so surrounding admin navigation
   // must be hidden explicitly. Preserve every original inline display value.
   const adminChromeHidden=new Map();
   const setFullscreenAdminChrome=(on)=>{
     if(!on){adminChromeHidden.forEach((display,el)=>{
       if(el?.isConnected){if(display===null)el.style.removeProperty('display');
       else el.style.setProperty('display',display.value,display.priority);}
     });adminChromeHidden.clear();return;}
     document.querySelectorAll('header,nav,[class*="admin-header"],[class*="admin-nav"],.topbar,.navbar').forEach(el=>{
       if(el.contains(scoreBox)||scoreBox.contains(el)||adminChromeHidden.has(el))return;
       // Only site-level navigation, never controls inside the music lesson.
       if(el.closest('#mod-lesson,.tnm-practice-score'))return;
       if(el.getBoundingClientRect().height>200)return;
       const value=el.style.getPropertyValue('display');
       const priority=el.style.getPropertyPriority('display');
       adminChromeHidden.set(el,value?{value,priority}:null);
       el.style.setProperty('display','none','important');
     });
   };
   // V7-21: Portal the LESSON CONTROLLER ROOT, not #mod-lesson alone.
   // All handlers/renderMode/score transport resolve controls with $(selector, box),
   // where box is #tnm-lesson. V7-17..20 moved #mod-lesson OUTSIDE box; clicks
   // still fired but their targets could no longer be found, so fullscreen
   // harmony/lyrics/note names/transport appeared unresponsive.
   // Keep the entire live lesson subtree attached to box in both modes.
   let fullscreenLessonAnchor=null;
   let fullscreenLessonRoot=null;
   let fullscreenLessonModule=null;
   const mountLessonFullscreenRoot=()=>{
     const moduleRoot=scoreBox?.closest('#mod-lesson');
     if(!moduleRoot||!box?.contains(moduleRoot)||!document.body)return;
     if(!fullscreenLessonAnchor){
       fullscreenLessonAnchor=document.createComment('TNM lesson fullscreen restore point');
       box.parentNode?.insertBefore(fullscreenLessonAnchor,box);
       fullscreenLessonRoot=box;
       fullscreenLessonModule=moduleRoot;
     }
     if(box.parentNode!==document.body)document.body.appendChild(box);
     box.classList.add('tnm-lesson-fullscreen-root-active');
     moduleRoot.classList.add('tnm-lesson-fullscreen-root-active');
   };
   const unmountLessonFullscreenRoot=()=>{
     if(!fullscreenLessonRoot)return;
     fullscreenLessonModule?.classList.remove('tnm-lesson-fullscreen-root-active');
     fullscreenLessonRoot.classList.remove('tnm-lesson-fullscreen-root-active');
     if(fullscreenLessonAnchor?.parentNode){
       fullscreenLessonAnchor.parentNode.insertBefore(fullscreenLessonRoot,fullscreenLessonAnchor);
       fullscreenLessonAnchor.remove();
     }
     fullscreenLessonAnchor=null;
     fullscreenLessonRoot=null;
     fullscreenLessonModule=null;
   };
   const enterFullscreenTools=()=>{
     if(!scoreBox||!transport)return;
     mountLessonFullscreenRoot();
     setFullscreenAdminChrome(true);
     transport.classList.add('tnm-fullscreen-transport');
     scoreBox.classList.remove('tnm-fs-controls-hidden');
     if(mixer){
       if(mixer.parentElement!==scoreBox)scoreBox.appendChild(mixer);
       mixer.classList.add('tnm-fullscreen-mixer');
       // V2-72: căn chính panel Mixer vào giữa chiều cao viewport, không chỉ căn nút toggle.
       mixer.style.setProperty('position','fixed','important');
       mixer.style.setProperty('top','50vh','important');
       mixer.style.setProperty('bottom','auto','important');
       mixer.style.setProperty('transform','translateY(-50%)','important');
       mixer.style.setProperty('margin','0','important');
       mixer.style.setProperty('left','8px','important');
       mixer.style.setProperty('right','auto','important');
       // V7-12: override the original normal-view five-column mixer grid
       // with the V7-1 floating vertical mixer, including Safari fullscreen.
       const compactMixer=!!window.matchMedia?.('(max-width:700px)')?.matches;
       const mw=compactMixer?112:164;
       const panel={display:'flex','flex-direction':'column','flex-wrap':'nowrap',
         'align-items':'stretch','align-content':'stretch',
         'grid-template-columns':'none','grid-template-rows':'none',
         'grid-auto-flow':'row','width':mw+'px','min-width':'0',
         'max-width':mw+'px','height':'auto','max-height':'calc(100dvh - 100px)',
         'overflow-x':'hidden','overflow-y':'auto','box-sizing':'border-box',
         'padding':compactMixer?'7px 6px':'9px 8px',
         'gap':'7px'};
       Object.entries(panel).forEach(([k,v])=>mixer.style.setProperty(k,v,'important'));
       mixer.querySelectorAll('label').forEach(label=>{
         label.style.setProperty('display','grid','important');
         label.style.setProperty('grid-template-columns','minmax(0,1fr) auto','important');
         label.style.setProperty('width','100%','important');
         label.style.setProperty('margin','0','important');
         const slider=label.querySelector('input[type="range"]');
         if(slider){slider.style.setProperty('grid-column','1 / -1','important');slider.style.setProperty('width','100%','important');}
       });
     }
     scoreBox.classList.add('tnm-fullscreen-mixer-active');
     scoreBox.classList.remove('tnm-fs-mixer-hidden');
     if(mixer){
       mixer.style.setProperty('display','flex','important');
       mixer.style.setProperty('visibility','visible','important');
       mixer.style.setProperty('pointer-events','auto','important');
     }
     if(fsMixerToggle){
       fsMixerToggle.textContent='×';fsMixerToggle.title='Ẩn Mixer';
       fsMixerToggle.setAttribute('aria-label','Ẩn Mixer');
       fsMixerToggle.setAttribute('aria-expanded','true');
       placeFullscreenMixerHandle();
       requestAnimationFrame(placeFullscreenMixerHandle);
     }
     // V4-14: both controls always share a dedicated rail beside (not over) the toolbar.
     if(xmlFullscreen){
       xmlFullscreen.classList.add('tnm-touch-fs-exit');
       ensureFullscreenActionRail();
     }
     forceFullscreenToolbarVisible();
     if(fsControlToggle){fsControlToggle.textContent='⌃';fsControlToggle.title='Ẩn điều khiển';fsControlToggle.setAttribute('aria-label','Ẩn điều khiển');}
     syncFullscreenButtonState(true);
     syncKeyboardPlacement();
     requestAnimationFrame(()=>{prepareScoreMeasureHitMap(box,true);scoreBox._pinScoreViewTools?.();});
   };
   // V3-9: chống overscroll/rubber-band ở mép vùng bản nhạc trong fullscreen.
   // Không tạo bất kỳ gesture vuốt-thoát nào; vuốt giữa trang vẫn dùng để cuộn bản nhạc.
   const disableFullscreenEdgeGuard=()=>{
     if(!scoreBox)return;
     if(box._tnmFsTouchStart)scoreBox.removeEventListener('touchstart',box._tnmFsTouchStart,{passive:true});
     if(box._tnmFsTouchMove)scoreBox.removeEventListener('touchmove',box._tnmFsTouchMove,{passive:false});
     box._tnmFsTouchStart=null;box._tnmFsTouchMove=null;box._tnmFsTouchY=null;
   };
   const enableFullscreenEdgeGuard=()=>{
     if(!scoreBox||box._tnmFsTouchMove)return;
     box._tnmFsTouchStart=(e)=>{if(e.touches?.length===1)box._tnmFsTouchY=e.touches[0].clientY;};
     box._tnmFsTouchMove=(e)=>{
       if(!e.cancelable||e.touches?.length!==1)return;
       const y=e.touches[0].clientY;
       const prev=Number(box._tnmFsTouchY);
       box._tnmFsTouchY=y;
       if(!Number.isFinite(prev))return;
       const dy=y-prev;
       const scrollArea=scoreBox.querySelector('.tnm-score-viewport')||scoreBox;
       const top=scrollArea.scrollTop<=0;
       const bottom=scrollArea.scrollTop+scrollArea.clientHeight>=scrollArea.scrollHeight-1;
       if((top&&dy>0)||(bottom&&dy<0))e.preventDefault();
     };
     scoreBox.addEventListener('touchstart',box._tnmFsTouchStart,{passive:true});
     scoreBox.addEventListener('touchmove',box._tnmFsTouchMove,{passive:false});
   };
   const restoreFullscreenTools=()=>{
     setFullscreenAdminChrome(false);
     if(!scoreBox||!transport)return;
     disableFullscreenEdgeGuard();
     transport.classList.remove('tnm-fullscreen-transport');
     transport.classList.add('tnm-v710-ordered-toolbar');
     if(mixer){
       mixer.classList.remove('tnm-fullscreen-mixer');
       ['position','top','bottom','left','right','transform','margin','display','flex-direction',
         'flex-wrap','align-items','align-content','grid-template-columns','grid-template-rows',
         'grid-auto-flow','width','min-width','max-width','height','max-height',
         'overflow-x','overflow-y','box-sizing','padding','gap','visibility','pointer-events'].forEach(k=>mixer.style.removeProperty(k));
       mixer.querySelectorAll('label').forEach(label=>{
         ['display','grid-template-columns','width','margin'].forEach(k=>label.style.removeProperty(k));
         const slider=label.querySelector('input[type="range"]');
         if(slider)['grid-column','width'].forEach(k=>slider.style.removeProperty(k));
       });
       if(practiceRoot&&mixer.parentElement!==practiceRoot)practiceRoot.insertBefore(mixer,scoreBox);
     }
     scoreBox.classList.remove('tnm-fullscreen-mixer-active','tnm-fs-mixer-hidden');
     if(fsMixerToggle){
       fsMixerToggle.textContent='🎚';fsMixerToggle.title='Ẩn/hiện Mixer';
       fsMixerToggle.setAttribute('aria-label','Ẩn/hiện Mixer');
       fsMixerToggle.setAttribute('aria-expanded','true');
       ['display','left'].forEach(k=>fsMixerToggle.style.removeProperty(k));
     }
     if(fullscreenActionRail){
       if(fsControlToggle)scoreBox.appendChild(fsControlToggle);
       fullscreenActionRail.remove();fullscreenActionRail=null;
     }
     if(fsExitClose){fsExitClose.remove();fsExitClose=null;}
     if(xmlFullscreen){
       xmlFullscreen.classList.remove('tnm-touch-fs-exit');
       xmlFullscreen.style.removeProperty('display');
       if(xmlFullscreen.parentElement!==transport)transport.appendChild(xmlFullscreen);
     }
     ['display','visibility','opacity','position','left','right','top','bottom','transform','width','max-width','height','min-height','z-index','overflow','overflow-x','overflow-y','flex-wrap','align-items','align-content','justify-content','gap','row-gap','padding','background','border','border-radius','box-shadow','backdrop-filter'].forEach(k=>transport.style.removeProperty(k));
     [...transport.children].forEach(el=>['display','visibility','opacity','flex','width','min-width','max-width','order','align-items','gap','grid-column','grid-template-columns'].forEach(k=>el.style.removeProperty(k)));
     transport.querySelectorAll('button, .tnm-transpose-tool, .tnm-tempo-control, .tnm-metronome-tools > label').forEach(item=>
       ['height','min-height','max-height','box-sizing'].forEach(prop=>item.style.removeProperty(prop)));
     ['padding-top','width','height','max-width'].forEach(k=>scoreBox.style.removeProperty(k));
     if(practiceRoot&&transport.parentElement!==practiceRoot)practiceRoot.insertBefore(transport,(mixer&&mixer.parentElement===practiceRoot)?mixer:scoreBox);
     if(fullscreenToolbarShell){fullscreenToolbarShell.remove();fullscreenToolbarShell=null;}
     scoreBox.classList.remove('tnm-fs-controls-hidden','tnm-touch-fullscreen-locked','tnm-ipad-app-fullscreen');
     try{screen.orientation?.unlock?.()}catch(_e){}
     box._tnmApplyCompactToolbarOrder?.();
     box._tnmSyncCanonicalToolbar?.();
     syncFullscreenButtonState(false);
     syncKeyboardPlacement();
     unmountLessonFullscreenRoot();
     requestAnimationFrame(()=>scoreBox._pinScoreViewTools?.());
   };
   // Explicit close is not a toggle: it must never call enterFullscreenTools().
   const closeLessonFullscreenOnly=async()=>{
     if(!scoreBox)return;
     clearFullscreenClickCursor(box);
     // Source-onset anchors are retained until a new MusicXML is loaded.
     box._scoreMeasureHits=null;box._scoreMeasureHitSize=null;
     box._scorePointHits=null;box._scorePointHitSize=null;
     box._scoreCursorRectCache=new Map();
     scoreBox.dataset.tnmFullscreenExiting='1';
     const fsEl=document.fullscreenElement||document.webkitFullscreenElement||document.msFullscreenElement;
     // First clear the pseudo state so a late fullscreenchange cannot re-enable it.
     scoreBox.classList.remove('tnm-score-pseudo-fullscreen','tnm-touch-fullscreen-locked',
       'tnm-ipad-app-fullscreen','tnm-native-fullscreen-overlay');
     document.documentElement.classList.remove('tnm-score-lock-page');
     disableFullscreenEdgeGuard();
     // Restore immediately for Safari iPad's simulated fullscreen, even if the
     // platform fullscreen API rejects an exit request.
     restoreFullscreenTools();
     try{placeFullscreenMixerHandle()}catch(_e){}
     syncFullscreenButtonState(false);
     if(fsEl){
       try{
         const fn=document.exitFullscreen||document.webkitExitFullscreen||document.msExitFullscreen;
         if(fn)await fn.call(document);
       }catch(_e){}
     }
     delete scoreBox.dataset.tnmFullscreenExiting;
     requestAnimationFrame(()=>{resyncFullscreenCursor();scoreBox._pinScoreViewTools?.();});
   };
   // V7-18: fullscreen moves the score between DOM/layout contexts. Recompute
   // its graphical cursor AFTER OSMD has completed its asynchronous render.
   let fsCursorLayoutToken=0;
   // V7-28: all screen-space rectangles are disposable. A/B and the cursor
   // are anchored by MusicXML source onset, not by pixels from an old viewport.
   let fsGeometryJob=Promise.resolve();
   const resyncFullscreenCursor=()=>{
     const token=++fsCursorLayoutToken;
     box._scoreCursorRectCache=new Map();
     box._scoreMeasureHits=null;box._scoreMeasureHitSize=null;
     box._scorePointHits=null;box._scorePointHitSize=null;
     box._scoreLayoutRevision=(Number(box._scoreLayoutRevision)||0)+1;
     box._tnmSourceToNativeStep=null;box._tnmSourceToNativeRevision=-1;
     box._measureHitRequest=(box._measureHitRequest||0)+1;
     box._measureHitBuilding=false;
     // Serialize OSMD renders; a stale resize must not commit after a newer one.
     fsGeometryJob=fsGeometryJob.catch(()=>{}).then(async()=>{
       if(token!==fsCursorLayoutToken)return;
       await fitScore(box);
       if(token!==fsCursorLayoutToken)return;
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
       if(token!==fsCursorLayoutToken)return;
       const st=box._scoreTransport,groups=ensureTransportGroups(box);
       // Resolve A/B from the immutable MusicXML source group each time.
       const bySource=(source,fallback)=>{
         if(!Number.isFinite(source))return fallback;
         const i=groups.findIndex(g=>Number(g.sourceGroupIndex)===Number(source));
         return i>=0?i:fallback;
       };
       box._loopA=bySource(box._loopASource,box._loopA);
       box._loopB=bySource(box._loopBSource,box._loopB);
       box._scoreCursorRectCache=new Map();
       box._scoreMeasureHits=null;box._scoreMeasureHitSize=null;
       box._scorePointHits=null;box._scorePointHitSize=null;
       prepareScoreMeasureHitMap(box,true);
       // Geometry sampling moves the OSMD iterator. Put it back on the
       // musical event selected by the user or the transport clock.
       const index=Math.max(0,Math.min(groups.length-1,
         Number.isInteger(box._scoreSelectedGroup)&&!st?.playing&&st?.pausedExact?box._scoreSelectedGroup:
         Number.isFinite(st?.actualGroup)?st.actualGroup:Number(st?.currentGroup)||0));
       const source=Number.isFinite(groups[index]?.sourceGroupIndex)?groups[index].sourceGroupIndex:index;
       box._osmdCursorGroup=NaN;
       syncCursorToEvent(box,source);
       try{box._osmd?.cursor?.show?.();cursorUpdate(box._osmd?.cursor)}catch(_e){}
       updateVisualCursor(box,index);
       paintScoreLoopMarkers(box);
     });
   };
   const exitLessonFullscreen=async()=>{
     if(!scoreBox)return;
     const active=!!(document.fullscreenElement||document.webkitFullscreenElement||document.msFullscreenElement)
       ||scoreBox.classList.contains('tnm-score-pseudo-fullscreen')
       ||scoreBox.classList.contains('tnm-native-fullscreen-overlay');
     if(active){await closeLessonFullscreenOnly();return;}
     enterFullscreenTools();
     // V3-4: ưu tiên Fullscreen API trên mọi thiết bị để che cả thanh địa chỉ khi browser cho phép.
     // Không gắn bất kỳ gesture vuốt-thoát nào của ứng dụng; thoát chủ động bằng nút ✕.
     const requestFs=async(target)=>{
       const req=target?.requestFullscreen||target?.webkitRequestFullscreen||target?.msRequestFullscreen;
       if(!req)return false;
       try{
         try{await req.call(target,{navigationUI:'hide'});}catch(_e){await req.call(target);}
         return true;
       }catch(_e){return false;}
     };
     // V3-10: iPad Safari native fullscreen luôn có gesture hệ thống "vuốt xuống để thoát".
     // Website không thể vô hiệu hóa gesture cấp hệ điều hành đó, nên trên iPad dùng
     // fullscreen lớp ứng dụng để vuốt chỉ còn là thao tác xem bản nhạc. Khi chạy từ
     // Add to Home Screen/PWA lớp này vẫn phủ toàn bộ màn hình vì không còn browser chrome.
     const ua=String(navigator.userAgent||'');
     const isiPad=/iPad/i.test(ua)||(navigator.platform==='MacIntel'&&Number(navigator.maxTouchPoints||0)>1);
     const standalone=!!(window.matchMedia?.('(display-mode: standalone)')?.matches||window.navigator.standalone===true);
     let nativeOk=false;
     if(!isiPad){nativeOk=await requestFs(scoreBox);}
     if(!nativeOk&&!isiPad){
       nativeOk=await requestFs(document.documentElement);
       if(nativeOk)scoreBox.classList.add('tnm-native-fullscreen-overlay');
     }
     if(nativeOk){
       document.documentElement.classList.add('tnm-score-lock-page');
       enableFullscreenEdgeGuard();
       enterFullscreenTools();syncFullscreenButtonState(true);
       setTimeout(()=>{resyncFullscreenCursor();scoreBox._pinScoreViewTools?.()},100);
       return;
     }
     scoreBox.classList.add('tnm-score-pseudo-fullscreen');
     if(isiPad)scoreBox.classList.add('tnm-ipad-app-fullscreen');
     if(touchLessonUI)scoreBox.classList.add('tnm-touch-fullscreen-locked');
     document.documentElement.classList.add('tnm-score-lock-page');
     enableFullscreenEdgeGuard();
     enterFullscreenTools();syncFullscreenButtonState(true);
     setTimeout(()=>{try{window.scrollTo(0,1)}catch(_e){}resyncFullscreenCursor();scoreBox._pinScoreViewTools?.()},100);
   };
   if(xmlFullscreen)xmlFullscreen.addEventListener('click',exitLessonFullscreen);
   // V7-22 desktop keyboard shortcuts: forward Space to the EXISTING play button.
   // Escape exits only this lesson's fullscreen; no action in normal view.
   // Ignore forms, editing and modifier keys; never interfere with mobile soft keyboards.
   if(box._tnmLessonKeyboardHandler)document.removeEventListener('keydown',box._tnmLessonKeyboardHandler,true);
   box._tnmLessonKeyboardHandler=event=>{
     if(event.defaultPrevented||event.isComposing||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
     if(!box.isConnected||!box.contains(scoreBox))return;
     const target=event.target;
     if(target?.closest?.('input,textarea,select,[contenteditable], [role="textbox"], [role="slider"]'))return;
     if(event.code==='Space'||event.key===' '){
       // Preserve keyboard accessibility for focused buttons and links.
       if(target?.closest?.('button,a,[role="button"]'))return;
       if(!playBtn||playBtn.disabled||!box._scoreMap?.events?.length)return;
       event.preventDefault();playBtn.click();
     }else if(event.key==='Escape'){
       const active=!!(document.fullscreenElement||document.webkitFullscreenElement||document.msFullscreenElement)
         ||scoreBox.classList.contains('tnm-score-pseudo-fullscreen')
         ||scoreBox.classList.contains('tnm-native-fullscreen-overlay')
         ||box.classList.contains('tnm-lesson-fullscreen-root-active');
       if(!active)return;
       event.preventDefault();event.stopPropagation();closeLessonFullscreenOnly();
     }
   };
   document.addEventListener('keydown',box._tnmLessonKeyboardHandler,true);
   if(box._tnmFullscreenHandler)document.removeEventListener('fullscreenchange',box._tnmFullscreenHandler);
   box._tnmFullscreenHandler=()=>{
     if(!scoreBox||scoreBox.dataset.tnmFullscreenExiting==='1')return;
     const fsEl=document.fullscreenElement||document.webkitFullscreenElement||document.msFullscreenElement;
     const active=!!fsEl&&(fsEl===scoreBox||scoreBox.classList.contains('tnm-native-fullscreen-overlay'));
     if(active){
       enableFullscreenEdgeGuard();
       enterFullscreenTools();
     }else if(!scoreBox.classList.contains('tnm-score-pseudo-fullscreen')){
       scoreBox.classList.remove('tnm-native-fullscreen-overlay');
       document.documentElement.classList.remove('tnm-score-lock-page');
       restoreFullscreenTools();
     }
     syncFullscreenButtonState(active||scoreBox.classList.contains('tnm-score-pseudo-fullscreen'));
     setTimeout(resyncFullscreenCursor,90);
   };
   document.addEventListener('fullscreenchange',box._tnmFullscreenHandler);document.addEventListener('webkitfullscreenchange',box._tnmFullscreenHandler);
   if(box._tnmResizeHandler)window.removeEventListener('resize',box._tnmResizeHandler);
   box._tnmResizeHandler=()=>{box._tnmApplyCompactToolbarOrder?.();resyncFullscreenCursor();if(scoreBox&&(((document.fullscreenElement||document.webkitFullscreenElement)===scoreBox)||scoreBox.classList.contains('tnm-score-pseudo-fullscreen')))setTimeout(forceFullscreenToolbarVisible,20);setTimeout(()=>{scoreBox?._pinScoreViewTools?.();placeFullscreenMixerHandle();},30)};
   window.addEventListener('resize',box._tnmResizeHandler,{passive:true});
   if(box._tnmViewportPinHandler){
     window.removeEventListener('scroll',box._tnmViewportPinHandler,true);
     scoreBox?.removeEventListener('scroll',box._tnmViewportPinHandler,{passive:true});
   }
   box._tnmViewportPinHandler=()=>{scoreBox?._pinScoreViewTools?.()};
   window.addEventListener('scroll',box._tnmViewportPinHandler,true);
   scoreBox?.addEventListener('scroll',box._tnmViewportPinHandler,{passive:true});
   setTimeout(()=>scoreBox?._pinScoreViewTools?.(),40);
}
 function buildPianoKeyboard(keyboard,box){
   box._pianoHands?.destroy?.();box._pianoHands=null;
   keyboard.innerHTML='';

   const wrap=document.createElement('div');
   wrap.className='tnm-piano-wrap';

   const controls=document.createElement('div');
   controls.className='tnm-piano-controls';
   controls.innerHTML =
     '<button type="button" class="piano-minus" aria-label="Giảm phạm vi bàn phím">−</button>' +
     '<b class="piano-range">88 phím</b>' +
     '<button type="button" class="piano-plus" aria-label="Tăng phạm vi bàn phím">+</button>';

   const piano=document.createElement('div');
   piano.className='tnm-piano-keys';

   const whites=document.createElement('div');
   whites.className='tnm-piano-whites';

   const blacks=document.createElement('div');
   blacks.className='tnm-piano-blacks';

   piano.appendChild(whites);
   piano.appendChild(blacks);
   wrap.appendChild(controls);
   wrap.appendChild(piano);
   keyboard.appendChild(wrap);
   // Keep range and hand controls together on the left, leaving the right side
   // of the same row for the MusicXML zoom toolbar.
   controls.classList.add('tnm-piano-controls-unified');
   box.querySelector('.tnm-practice-score')?._pinScoreViewTools?.();

   /*
    * REAL PIANO GEOMETRY
    * A0 = MIDI 21, C8 = MIDI 108.
    * The visible range is always a contiguous MIDI range whose first and
    * last notes are WHITE. Black keys never get "re-spaced"; their position
    * is derived from the actual neighbouring white keys.
    */
   const BLACK_PC=new Set([1,3,6,8,10]);
   const isBlack=m=>BLACK_PC.has(m%12);
   const isWhite=m=>!isBlack(m);

   // Exact presets. "64 phím" means 64 actual piano notes, not 64 white keys.
   // Each range starts/ends on a white key so the outside edges look natural.
   const PRESETS={
     25:{start:48,end:72},   // C3–C5
     37:{start:36,end:72},   // C2–C5
     49:{start:36,end:84},   // C2–C6
     64:{start:29,end:92},   // F1–F#6 (64 MIDI notes, visually balanced)
     76:{start:24,end:99},   // C2–D#7
     88:{start:21,end:108}   // A0–C8
   };
   const STEPS=[25,37,49,64,76,88];

   function makeRange(count){
     const custom=box._pianoHandsRange;
     if(custom&&box._pianoHands?.enabled)return custom;
     const p=PRESETS[count] || PRESETS[88];
     return {start:p.start,end:p.end};
   }

   function getCurrentCount(){
     return Math.max(25,Math.min(88,box._pianoVisible||88));
   }

   function render(){
     whites.innerHTML='';
     blacks.innerHTML='';

     const requested=getCurrentCount();
     const range=makeRange(requested);
     const first=range.start;
     const last=range.end;

     const notes=[];
     for(let midi=first;midi<=last;midi++) notes.push(midi);

     const whiteNotes=notes.filter(isWhite);
     const whiteCount=whiteNotes.length;
     piano.style.setProperty('--tnm-black-width',((.62/whiteCount)*100).toFixed(6)+'%');
     const whiteIndex=new Map();
     whiteNotes.forEach((m,i)=>whiteIndex.set(m,i));

     // WHITE LAYER: exact equal widths.
     whiteNotes.forEach(midi=>{
       const key=document.createElement('button');
       key.type='button';
       key.className='white';
       key.dataset.midi=midi;
       key.setAttribute('aria-label','MIDI '+midi);

       const pc=midi%12;
       if(midi===21) key.dataset.label='A0';
       else if(midi===60) key.dataset.label='C4';
       else if(midi===108) key.dataset.label='C8';
       else if(pc===0 && requested<=64) key.dataset.label='C'+(Math.floor(midi/12)-1);

       const press=()=>{
         key.classList.add('pressed');
         if(window.TNMPianoAudio?.noteOn) window.TNMPianoAudio.noteOn(midi,.92); else playPianoNote(midi);
       };
       key._tnmPress=press;
       whites.appendChild(key);
     });

     /*
      * BLACK LAYER:
      * For every black note, use the boundary between MIDI-1 and MIDI+1.
      * Since those are both white notes, its centre is:
      *   (leftWhiteIndex + 1) / whiteCount
      * This guarantees the black key centre sits exactly on the white-key line.
      */
     notes.filter(isBlack).forEach(midi=>{
       const leftIndex=whiteIndex.get(midi-1);
       const rightIndex=whiteIndex.get(midi+1);
       if(leftIndex===undefined || rightIndex===undefined) return;

       const key=document.createElement('button');
       key.type='button';
       key.className='black';
       key.dataset.midi=midi;
       key.setAttribute('aria-label','MIDI '+midi);

       const boundaryPercent=((leftIndex+1)/whiteCount)*100;
       key.style.left=boundaryPercent.toFixed(6)+'%';

       const press=()=>{
         key.classList.add('pressed');
         if(window.TNMPianoAudio?.noteOn) window.TNMPianoAudio.noteOn(midi,.92); else playPianoNote(midi);
       };
       key._tnmPress=press;
       blacks.appendChild(key);
     });

     const label=controls.querySelector('.piano-range');
     if(label) label.textContent=(last-first+1)+' phím';

     piano.dataset.start=String(first);
     piano.dataset.end=String(last);
     piano.setAttribute('aria-label','Bàn phím piano '+(last-first+1)+' phím');
     box._pianoHands?.invalidateGeometry?.();
   }


   // V2-9: true mouse/touch glissando. While the pointer is held down,
   // every piano key crossed is triggered once, on both mouse and touch.
   let dragPointer=null, dragMidi=null, dragKey=null;
   const keyAtPoint=(x,y)=>{
     const el=document.elementFromPoint(x,y);
     return el?.closest?.('.tnm-piano-keys .white, .tnm-piano-keys .black')||null;
   };
   const releaseDragKey=()=>{ if(dragKey)dragKey.classList.remove('pressed'); dragKey=null; };
   const triggerDragKey=key=>{
     if(!key)return;
     const midi=Number(key.dataset.midi); if(!Number.isFinite(midi)||midi===dragMidi)return;
     releaseDragKey(); dragMidi=midi; dragKey=key; key.classList.add('pressed');
     if(window.TNMPianoAudio?.noteOn) window.TNMPianoAudio.noteOn(midi,.92); else playPianoNote(midi);
   };
   piano.addEventListener('pointerdown',e=>{
     const key=e.target.closest?.('.white,.black'); if(!key)return;
     e.preventDefault(); dragPointer=e.pointerId; dragMidi=null;
     try{piano.setPointerCapture(e.pointerId)}catch(_){}
     triggerDragKey(key);
   });
   piano.addEventListener('pointermove',e=>{
     if(dragPointer!==e.pointerId)return;
     e.preventDefault(); triggerDragKey(keyAtPoint(e.clientX,e.clientY));
   });
   const endDrag=e=>{
     if(dragPointer!==null && e.pointerId!==undefined && dragPointer!==e.pointerId)return;
     releaseDragKey(); dragPointer=null; dragMidi=null;
   };
   piano.addEventListener('pointerup',endDrag);
   piano.addEventListener('pointercancel',endDrag);
   piano.addEventListener('lostpointercapture',endDrag);
   piano.style.touchAction='none';

   function changeByStep(direction){
     const current=getCurrentCount();
     let index=STEPS.indexOf(current);
     if(index<0){
       index=STEPS.reduce((best,v,i)=>
         Math.abs(v-current)<Math.abs(STEPS[best]-current)?i:best,0);
     }
     index=Math.max(0,Math.min(STEPS.length-1,index+direction));
     box._pianoVisible=STEPS[index];
     box._pianoHands?.chooseRange?.(STEPS[index]);
     render();
   }

   controls.querySelector('.piano-minus').addEventListener('click',()=>changeByStep(-1));
   controls.querySelector('.piano-plus').addEventListener('click',()=>changeByStep(1));

   // Start at the full piano unless the learner already selected a range.
   box._pianoVisible=STEPS.includes(box._pianoVisible)?box._pianoVisible:88;
   render();
   box._pianoHands=window.TNMPianoHands?.mount?.(keyboard,box,{
     renderRange:render,
     getPlayback:()=>{
       const st=box._scoreTransport,ctx=box._scoreAudio?.ctx;
       if(!st)return null;
       const running=!!st.playing&&!!ctx&&ctx.currentTime>=st._clock?.at;
       const position=st.playing&&ctx&&st._clock?scoreClockAt(box,ctx.currentTime):null;
       return {transport:st,groups:st.groups||[],events:box._scoreMap?.events||[],
         xml:box._sourceXML||'',mapTranspose:Number(st.mapTranspose)||0,
         pitch:st.playing?Number(st.pitch)||0:Number(box._transposeSemitones)||0,
         q:position?.q??(Number(st.groups?.[st.actualGroup||0]?.t)||0),
         cycle:position?.cycle||0,playing:running,mode:box._mode||'both',
         loop:st._clock?.loop||null};
     }
   })||null;
}
 function playPianoNote(midi){
   try{
     if(window.TNMPianoAudio?.noteOn){window.TNMPianoAudio.noteOn(Number(midi),.92);return;}
     playTone(Number(midi));
   }catch(e){}
 }
  function saveProgress(d,stage,value){
   if(!d?.id)return;
   post('tnm_progress',{lesson:d.id,stage,value}).catch(()=>{});
 }
});
})();
document.addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('.tnm-student-open').forEach(btn=>{
    btn.addEventListener('click',()=>btn.closest('.tnm-student-card')?.querySelector('.tnm-student-detail')?.classList.toggle('show'));
  });
  document.querySelectorAll('.tnm-save-note').forEach(btn=>{
    btn.addEventListener('click',async()=>{
      const card=btn.closest('.tnm-student-card'), detail=card?.querySelector('.tnm-student-detail');
      const textarea=detail?.querySelector('textarea'), select=detail?.querySelector('select');
      if(!textarea?.value.trim()) return alert('Vui lòng nhập nhận xét.');
      btn.disabled=true;
      try{
        await post('tnm_teacher_note',{student:btn.dataset.student,class:btn.dataset.class,lesson:0,note:textarea.value.trim(),status:select?.value||'note'});
        const notes=detail.querySelector('.tnm-notes'), item=document.createElement('div');
        item.className='tnm-note-item'; item.innerHTML='<b>Đã lưu nhận xét</b><span>'+esc(new Date().toLocaleString('vi-VN'))+'</span>';
        notes.prepend(item); textarea.value='';
      }catch(e){alert(e.message||'Không thể lưu nhận xét.');}
      finally{btn.disabled=false;}
    });
  });
});

/* V2-48 — compact acoustic-grand multi-sample piano.
   Local Acoustic Grand samples keep first-play loading small while avoiding the
   clavinet-like oscillator timbre. Sixteen anchors mean at most ~3 semitones of
   pitch-shift across the full 88-key range. Playback is still scheduled only on
   the AudioContext clock, so sample decoding/rendering cannot alter score tempo. */
(function(){
  let ctx=null,master=null,compressor=null,masterVolume=.88;
  const active=new Map(),buffers=new Map(),loading=new Map();
  // V10.4: Salamander Grand Piano (Yamaha C5, CC-BY 3.0) - 30 mẫu thật, cách nhau 3 nửa cung (A0..C8).
  const ANCHOR_MIDI=Array.from({length:30},(_,i)=>21+i*3);
  const SAL_NAMES=['A','C','Ds','Fs'];
  const salFile=m=>{const k=(m-21)/3,n=SAL_NAMES[k%4];return n+(n==='A'?Math.floor(k/4):Math.floor(k/4)+1)+'.mp3';};
  const ANCHORS=ANCHOR_MIDI.map(m=>({midi:m,file:salFile(m)}));
  const scriptSrc=document.currentScript?.src||[...document.scripts].map(s=>s.src||'').find(s=>/\/assets\/front\.js(?:\?|$)/.test(s))||'';
  const assetBase=scriptSrc?new URL('piano-salamander/',scriptSrc).href:'assets/piano-salamander/';
  const AC=()=>window.AudioContext||window.webkitAudioContext;
  // Safari/iPhone cũ chỉ hỗ trợ decodeAudioData dạng callback.
  function decodeAB(ac,ab){return new Promise((res,rej)=>{let done=false;const ok=b=>{if(!done&&b){done=true;res(b)}},bad=e=>{if(!done){done=true;rej(e||Error('decode'))}};try{const p=ac.decodeAudioData(ab,ok,bad);if(p&&typeof p.then==='function')p.then(ok,bad);}catch(e){bad(e)}});}
  function getCtx(){
    if(!ctx){
      const C=AC();if(!C)return null;
      ctx=new C({latencyHint:'interactive'});
      master=ctx.createGain();master.gain.value=masterVolume;
      const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=145;low.gain.value=1.5;
      const high=ctx.createBiquadFilter();high.type='highshelf';high.frequency.value=7800;high.gain.value=-.5;
      compressor=ctx.createDynamicsCompressor();
      compressor.threshold.value=-8;compressor.knee.value=12;compressor.ratio.value=1.55;compressor.attack.value=.006;compressor.release.value=.22;
      master.connect(low);low.connect(high);high.connect(compressor);compressor.connect(ctx.destination);
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    return ctx;
  }
  function nearest(midi){return ANCHORS.reduce((a,b)=>Math.abs(b.midi-midi)<Math.abs(a.midi-midi)?b:a,ANCHORS[0])}
  async function loadAnchor(a){
    if(!a)return null;
    if(buffers.has(a.midi))return buffers.get(a.midi);
    if(loading.has(a.midi))return loading.get(a.midi);
    const ac=getCtx();if(!ac)return null;
    const promise=fetch(assetBase+a.file,{cache:'force-cache'})
      .then(r=>{if(!r.ok)throw Error('sample '+a.midi);return r.arrayBuffer()})
      .then(ab=>decodeAB(ac,ab.slice(0)))
      .then(b=>{buffers.set(a.midi,b);loading.delete(a.midi);return b})
      .catch(()=>{loading.delete(a.midi);return null});
    loading.set(a.midi,promise);return promise;
  }
  function cleanup(id,delayMs){setTimeout(()=>active.delete(id),Math.max(80,delayMs||100))}
  function fallbackVoice(midi,when,velocity,duration){
    const ac=getCtx();if(!ac||!master)return null;
    const t=Math.max(ac.currentTime+.001,Number.isFinite(when)?when:ac.currentTime+.001);
    const f=440*Math.pow(2,(Number(midi)-69)/12),g=ac.createGain(),o=ac.createOscillator(),filter=ac.createBiquadFilter();
    if(!ac._tnmFallbackWave){
      const real=new Float32Array(9),imag=new Float32Array(9);imag[1]=1;imag[2]=.27;imag[3]=.13;imag[4]=.065;imag[5]=.032;imag[6]=.016;imag[7]=.008;imag[8]=.004;
      ac._tnmFallbackWave=ac.createPeriodicWave(real,imag,{disableNormalization:false});
    }
    o.setPeriodicWave(ac._tnmFallbackWave);o.frequency.setValueAtTime(f,t);
    filter.type='lowpass';filter.frequency.setValueAtTime(Math.min(9500,2600+f*3.2),t);filter.Q.value=.18;
    const peak=Math.max(.025,Math.min(.34,.05+Number(velocity||.9)*.26));
    const rel=t+Math.max(.08,Number(duration)||.8);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.006);g.gain.exponentialRampToValueAtTime(.0001,rel+.22);
    o.connect(filter);filter.connect(g);g.connect(master);o.start(t);o.stop(rel+.26);
    const id=Symbol(),v={id,midi:Number(midi),gain:g,source:o,start:t};active.set(id,v);cleanup(id,(rel+.28-ac.currentTime)*1000);return id;
  }
  function sampleVoice(midi,when,duration,velocity,buf,anchor){
    const ac=getCtx();if(!ac||!master||!buf)return fallbackVoice(midi,when,velocity,duration);
    const t=Math.max(ac.currentTime+.001,Number.isFinite(when)?when:ac.currentTime+.001);
    const source=ac.createBufferSource(),tone=ac.createBiquadFilter(),g=ac.createGain();
    source.buffer=buf;
    const rate=Math.pow(2,(Number(midi)-anchor.midi)/12);source.playbackRate.setValueAtTime(rate,t);
    const vel=Math.max(.18,Math.min(1,Number(velocity||.9)));
    tone.type='lowpass';tone.Q.value=.12;tone.frequency.setValueAtTime(7200+vel*5000,t);
    const peak=Math.max(.035,Math.min(.72,.08+vel*.57));
    const written=Math.max(.07,Number(duration)||.8),natural=buf.duration/Math.max(.35,rate);
    const releaseStart=t+Math.min(written,Math.max(.10,natural-.18));
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.0045);g.gain.setValueAtTime(peak,Math.max(t+.006,releaseStart));g.gain.exponentialRampToValueAtTime(.0001,releaseStart+.22);
    source.connect(tone);tone.connect(g);g.connect(master);source.start(t);
    try{source.stop(Math.min(t+natural+.03,releaseStart+.26))}catch(e){}
    const id=Symbol(),v={id,midi:Number(midi),gain:g,source,start:t,anchor:anchor.midi};active.set(id,v);source.addEventListener?.('ended',()=>active.delete(id),{once:true});cleanup(id,(t-ac.currentTime+Math.min(natural,written+.28)+.3)*1000);return id;
  }
  function noteAt(midi,when,duration=.8,velocity=.9){const a=nearest(Number(midi)),buf=buffers.get(a.midi);return buf?sampleVoice(Number(midi),when,duration,velocity,buf,a):fallbackVoice(Number(midi),when,velocity,duration)}
  function on(midi,velocity=.9){
    const m=Number(midi),a=nearest(m),ac=getCtx();if(!ac)return Promise.resolve(null);
    const have=buffers.get(a.midi);if(have)return Promise.resolve(sampleVoice(m,ac.currentTime+.002,1.45,velocity,have,a));
    return loadAnchor(a).then(buf=>buf?sampleVoice(m,getCtx().currentTime+.002,1.45,velocity,buf,a):fallbackVoice(m,getCtx().currentTime+.002,velocity,1.3));
  }
  function off(idOrMidi,release=.11){
    const ac=getCtx();if(!ac)return;const now=ac.currentTime;
    for(const [id,v] of [...active]){
      if(idOrMidi!==undefined&&idOrMidi!==v.midi&&idOrMidi!==id)continue;
      try{v.gain.gain.cancelScheduledValues(now);v.gain.gain.setValueAtTime(Math.max(.0001,v.gain.gain.value||.04),now);v.gain.gain.exponentialRampToValueAtTime(.0001,now+release);v.source.stop(now+release+.03)}catch(e){}active.delete(id);
    }
  }
  function tuneAt(id,midi,when){
    const v=active.get(id),ac=getCtx();if(!v||!ac)return;
    const t=Math.max(ac.currentTime,Number(when)||0,v.start);
    const p=v.source.playbackRate||v.source.frequency;
    const value=v.source.playbackRate?Math.pow(2,(midi-v.anchor)/12):440*Math.pow(2,(midi-69)/12);
    p.cancelScheduledValues(t);p.setValueAtTime(value,t);v.midi=midi;
  }
  function stopAt(id,when){
    const v=active.get(id),ac=getCtx();if(!v||!ac)return;
    const t=Math.max(ac.currentTime,Number(when)||0);
    try{
      v.gain.gain.cancelScheduledValues(t);
      if(v.start>=t){v.gain.gain.setValueAtTime(.0001,t);v.source.stop(t);}
      else{v.gain.gain.setValueAtTime(Math.max(.0001,v.gain.gain.value),t);v.gain.gain.exponentialRampToValueAtTime(.0001,t+.008);v.source.stop(t+.01);}
    }catch(e){}
  }
  function stopAll(release=.065){off(undefined,release)}
  function setMasterVolume(v){masterVolume=Math.max(0,Math.min(1,Number(v)));const ac=getCtx();if(master&&ac)master.gain.setTargetAtTime(Math.max(.0001,masterVolume),ac.currentTime,.014)}
  async function preload(){getCtx();await Promise.all([48,54,60,66,72,78,84].map(m=>loadAnchor(ANCHORS.find(a=>a.midi===m))));return true}
  async function preloadAll(){getCtx();await Promise.all(ANCHORS.map(loadAnchor));return true}
  async function ready(){return preloadAll()}
  function getAudioState(){return {ctx:getCtx(),master}}
  window.TNMPianoAudio={tuneAt,stopAt,noteOn:on,noteOff:off,noteAt,getAudioState,setMasterVolume,stopAll,preload,preloadAll,ready,sampleStatus:()=>({loaded:buffers.size,total:ANCHORS.length,engine:'salamander-grand-v104',bytesApprox:2000000})};
})();
document.addEventListener('DOMContentLoaded',()=>{
  const btn=document.getElementById('tnm-activate-code'); if(!btn) return;
  btn.addEventListener('click',async()=>{
    const input=document.getElementById('tnm-student-code'), out=document.getElementById('tnm-code-result');
    const code=(input?.value||'').trim().toUpperCase();
    if(!code){out.textContent='Vui lòng nhập mã học viên.';out.className='tnm-code-result error';return;}
    btn.disabled=true;out.textContent='Đang kiểm tra mã…';out.className='tnm-code-result';
    try{const r=await post('tnm_activate_student_code',{code});out.textContent=r.message||'Kích hoạt thành công.';out.className='tnm-code-result success';setTimeout(()=>location.reload(),800);}
    catch(e){out.textContent=e.message||'Mã không hợp lệ.';out.className='tnm-code-result error';}
    finally{btn.disabled=false;}
  });
});

// Standalone bridge: index.html can dispatch lesson data without WordPress.
window.addEventListener('tnm-lesson-open',e=>{
  const d=e.detail;
  if(!d)return;
  const modal=document.querySelector('#tnm-modal'),box=document.querySelector('#tnm-lesson');
  if(!modal||!box)return;
  // Reuse the same lesson renderer by invoking the internal standalone renderer below.
  window.TNMStandaloneShowLesson?.(d);
});
