/* Học Nhạc · App shell V10.3 */
(function(){'use strict';
 const P={
  home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  library:'<path d="M4 4h4v16H4z"/><path d="M10 4h4v16h-4z"/><path d="M16.5 5.5l3.5.9-3.1 13.6-3.5-.9"/>',
  piano:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 12v7"/><path d="M8 5v7"/><path d="M16 5v7"/>',
  guitar:'<path d="M20 4l-7.2 7.2"/><path d="M18 3l3 3"/><circle cx="9.5" cy="14.5" r="5.5"/><circle cx="9.5" cy="14.5" r="1.4"/>',
  drum:'<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9"/><path d="M7 3.5l4 3.3"/><path d="M17 3.5l-4 3.3"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0"/><path d="M12 18v3"/><path d="M9 21h6"/>',
  brass:'<path d="M3 12h9"/><path d="M12 9l8.5-4v14L12 15z"/><path d="M3 12v3a2 2 0 002 2h3"/><path d="M6 9v3"/><path d="M9 9v3"/>',
  solfege:'<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  band:'<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16.5 14a5 5 0 014.5 5"/>',
  live:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  play:'<path d="M7 4l13 8-13 8z"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
  mixer:'<path d="M5 4v16"/><path d="M12 4v16"/><path d="M19 4v16"/><path d="M3 9h4"/><path d="M10 15h4"/><path d="M17 7h4"/>',
  metronome:'<path d="M8 21h8l-2-17h-4z"/><path d="M12 14l4-7"/>',
  download:'<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
  align:'<path d="M4 4v16"/><path d="M8 9h12"/><path d="M8 15h8"/><path d="M8 12h12"/>',
  plus:'<path d="M12 5v14"/><path d="M5 12h14"/>',
  up:'<path d="M6 14l6-6 6 6"/>',down:'<path d="M6 10l6 6 6-6"/>',trash:'<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  wave:'<path d="M3 12h2"/><path d="M7 8v8"/><path d="M11 4v16"/><path d="M15 8v8"/><path d="M19 10v4"/><path d="M21 12h0"/>'
 };
 const HN=window.HN=window.HN||{};
 HN.icons=P;
 HN.icon=(n,cls)=>'<svg class="hn-ic'+(cls?' '+cls:'')+'" viewBox="0 0 24 24" aria-hidden="true">'+(P[n]||'')+'</svg>';

 try{const m=document.querySelector('meta[name=viewport]');if(m&&!/viewport-fit/.test(m.content))m.content+=',viewport-fit=cover';}catch(e){}


 const path=location.pathname.replace(/\/+$/,'')||'/';
 const file=(path.split('/').pop()||'index.php').toLowerCase();
 const SHOW=['','index.php','blog.php','thu-vien.php','learn.php','teacher.php','brass.php','band-studio.php'];
 const WORK=['learn.php','teacher.php','brass.php','band-studio.php'];
 const hidden=/\/admin(\/|$)/.test(path)||!SHOW.includes(file==='hocnhac.net'?'':file);
 const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const ua=navigator.userAgent||'';
 const ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const inApp=/FBAN|FBAV|Zalo|Instagram|Line\/|MicroMessenger|Messenger/i.test(ua);
 const ipad=/iPad/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const safari=ios&&/Safari/.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)&&!inApp;
 const store=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
 const put=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};

 // ---------- Cài app: 1 chạm ----------
 let deferred=null;
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;document.documentElement.classList.add('hn-can-install');sheetMaybe();});
 window.addEventListener('appinstalled',()=>{deferred=null;put('hn-installed','1');closeSheet();});
 function canOffer(){return !standalone&&store('hn-installed')!=='1';}
 function recentlyDismissed(){const t=+store('hn-install-t')||0;return t&&Date.now()-t<7*864e5;}
 function closeSheet(){const b=document.querySelector('.hn-sheet');if(b)b.remove();const q=document.querySelector('.hn-pointer');if(q)q.remove();}
 async function doInstall(){
  if(deferred){deferred.prompt();try{const r=await deferred.userChoice;if(r&&r.outcome==='accepted')put('hn-installed','1');}catch(e){}deferred=null;closeSheet();return;}
  if(ios){
   // Bảng Chia sẻ mở từ trang web KHÔNG có mục "Thêm vào Màn hình chính" (Apple chỉ đưa mục này vào bảng Chia sẻ của chính Safari).
   // Vì vậy chỉ hướng dẫn trực quan: mũi tên chỉ đúng thanh Safari + dòng mẫu giống hệt trong bảng Chia sẻ.
   const g=document.querySelector('.hn-sheet .hn-guide');if(g){g.hidden=false;const r=g.querySelector('.hn-row');if(r){r.classList.remove('hn-flash');void r.offsetWidth;r.classList.add('hn-flash');}}
   const q=document.querySelector('.hn-pointer');if(q){q.classList.remove('hn-flash');void q.offsetWidth;q.classList.add('hn-flash');}
   return;
  }
  const g=document.querySelector('.hn-sheet .hn-guide');if(g){g.hidden=false;}
 }
 function showSheet(force){
  if(hidden||standalone||document.querySelector('.hn-sheet'))return;
  if(!force&&(!canOffer()||recentlyDismissed()))return;
  const el=document.createElement('div');el.className='hn-sheet';el.setAttribute('role','dialog');el.setAttribute('aria-label','Thêm Học Nhạc vào màn hình chính');
  let guide;
  if(inApp)guide='Trình duyệt này không cho cài app. Bấm menu <b>⋯</b> và chọn <b>Mở bằng '+(ios?'Safari':'Chrome')+'</b>, rồi quay lại đây.';
  else if(ios)guide='<div class="hn-ios">'+'<div class="hn-step"><i>1</i><div>Bấm <b>Chia sẻ</b> <span class="hn-shareic"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/></svg></span> '+(ipad?'ở góc trên bên phải thanh Safari.':'trên thanh Safari bên dưới. Nếu thanh dưới chỉ có nút <b>≡</b> cạnh thanh địa chỉ: bấm <b>≡</b> rồi chọn <b>Chia sẻ</b>.')+'</div></div>'+'<div class="hn-step"><i>2</i><div>Kéo bảng lên và bấm đúng dòng này:<div class="hn-row"><span class="hn-rowic"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg></span><b>Thêm vào Màn hình chính</b></div></div></div>'+'<div class="hn-step"><i>3</i><div>Bấm <b class="hn-blue">Thêm</b> ở góc trên bên phải. Biểu tượng Học Nhạc xuất hiện trên màn hình chính.</div></div></div><button type="button" class="hn-sheet-done">Tôi đã thêm xong</button>';
  else guide='Mở menu <b>⋮</b> của trình duyệt và chọn <b>Cài đặt ứng dụng</b> / <b>Thêm vào màn hình chính</b>.';
  el.innerHTML='<div class="hn-sheet-card"><img src="assets/icons/icon-192.png" alt="" width="56" height="56"><div class="hn-sheet-t"><b>Thêm Học Nhạc vào màn hình</b><span>Mở nhanh như một ứng dụng, học toàn màn hình.</span></div>'+
   '<button type="button" class="hn-sheet-go">'+(inApp?'Xem cách mở':'Thêm vào màn hình chính')+'</button><button type="button" class="hn-sheet-x" aria-label="Để sau">Để sau ✕</button>'+
   '<div class="hn-guide"'+((inApp||ios)?'':' hidden')+'>'+guide+'</div></div>';
  el.querySelector('.hn-sheet-x').onclick=()=>{put('hn-install-t',String(Date.now()));closeSheet();};
  el.querySelector('.hn-sheet-go').onclick=()=>{if(inApp){el.querySelector('.hn-guide').hidden=false;}else doInstall();};
  const dn=el.querySelector('.hn-sheet-done');if(dn)dn.onclick=()=>{put('hn-installed','1');closeSheet();const f=document.querySelector('.hn-fly-install');if(f)f.remove();};
  document.body.appendChild(el);
  if(ios&&!inApp&&!document.querySelector('.hn-pointer')){const q=document.createElement('div');q.className='hn-pointer'+(ipad?' hn-top':'');q.setAttribute('aria-hidden','true');q.innerHTML=ipad?'<span>Nút Chia sẻ ở góc này</span><b>▲</b>':'<span>Nút Chia sẻ của Safari ở thanh dưới</span><b>▼</b>';document.body.appendChild(q);}
  requestAnimationFrame(()=>el.classList.add('on'));
 }
 function sheetMaybe(){if(document.body)setTimeout(()=>showSheet(false),900);}
 HN.install=()=>showSheet(true);

 // ---------- Thanh điều hướng ----------
 const MON=[
  ['ken','brass','Kèn'],['trong','drum','Trống'],['piano','piano','Piano'],
  ['keyboard','keyboard','Keyboard'],['band','band','Band Studio'],['xuongam','solfege','Xướng Âm']
 ];
 P.keyboard='<rect x="2.5" y="9" width="19" height="9" rx="1.8"/><path d="M7 9v5"/><path d="M12 9v5"/><path d="M17 9v5"/><path d="M6 6h12"/>';
 P.learn='<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c0 1.2 2.2 2.5 5 2.5s5-1.3 5-2.5v-4.5"/>';
 function tab(href,icon,label,on,extra){return '<a class="hn-tab'+(on?' on':'')+(extra||'')+'" href="'+href+'">'+HN.icon(icon)+'<span>'+label+'</span></a>';}
 function monHref(k,staff){return (k==='band'&&staff)?'band-studio.php':'thu-vien.php?mon='+k;}
 function build(user){
  if(hidden||document.querySelector('.hn-tabbar'))return;
  const role=user&&user.role;
  const isHome=(file===''||file==='index.php');
  const staff=role==='admin'||role==='teacher';
  const nav=document.createElement('nav');nav.className='hn-tabbar'+(WORK.includes(file)?' hn-work':'');nav.setAttribute('aria-label','Điều hướng chính');
  const last=!user?['login.php','user','Đăng nhập',file==='login.php']
   :role==='admin'?['admin/','user','Quản trị',false]
   :role==='teacher'?['teacher.php','live','Lớp dạy',file==='teacher.php']
   :['learn.php','piano','Luyện tập',file==='learn.php'];
  const monOn=file==='band-studio.php'||/[?&]mon=/.test(location.search);
  nav.innerHTML=tab('index.php','home','Trang chủ',isHome)+tab('thu-vien.php','library','Thư viện',file==='thu-vien.php'&&!monOn)+
   '<div class="hn-tab-wrap"><button type="button" class="hn-tab hn-tab-main'+(monOn?' on':'')+'" aria-haspopup="true" aria-expanded="false">'+HN.icon('learn')+'<span>Học Nhạc</span></button>'+
   '<div class="hn-fly" role="menu" aria-label="Bộ môn">'+MON.map(m=>'<a role="menuitem" href="'+monHref(m[0],staff)+'">'+HN.icon(m[1])+'<span>'+m[2]+'</span></a>').join('')+
   (canOffer()?'<button type="button" class="hn-fly-install">'+HN.icon('download')+'<span>'+(ios?'Thêm vào màn hình chính':'Cài ứng dụng')+'</span></button>':'')+'</div></div>'+
   tab(last[0],last[1],last[2],last[3]);
  document.body.appendChild(nav);document.body.classList.add('hn-has-tabbar');
  const wrap=nav.querySelector('.hn-tab-wrap'),btn=nav.querySelector('.hn-tab-main');
  const set=o=>{wrap.classList.toggle('open',o);btn.setAttribute('aria-expanded',o?'true':'false');};
  let t=null;const fine=matchMedia('(hover:hover) and (pointer:fine)');
  wrap.addEventListener('mouseenter',()=>{if(fine.matches){clearTimeout(t);set(true);}});
  wrap.addEventListener('mouseleave',()=>{if(fine.matches){t=setTimeout(()=>set(false),180);}});
  btn.addEventListener('click',e=>{e.stopPropagation();set(!wrap.classList.contains('open'));});
  document.addEventListener('click',e=>{if(!wrap.contains(e.target))set(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')set(false);});
  const fi=nav.querySelector('.hn-fly-install');if(fi)fi.onclick=()=>{set(false);showSheet(true);};
  let solidT=null;const solid=()=>{nav.classList.add('hn-solid');clearTimeout(solidT);solidT=setTimeout(()=>nav.classList.remove('hn-solid'),4500);};
  ['pointerdown','touchstart'].forEach(ev=>nav.addEventListener(ev,solid,{passive:true}));
 }
 function init(){
  fetch('api/index.php?action=session',{credentials:'same-origin'}).then(r=>r.json()).then(j=>build((j&&j.data&&j.data.user)||null)).catch(()=>build(null));
  if('serviceWorker' in navigator)navigator.serviceWorker.register('service-worker.js').catch(()=>{});
  if(ios||(/Android|Mobile/i.test(ua)&&!('onbeforeinstallprompt' in window)))sheetMaybe();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
