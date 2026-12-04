/* Học Nhạc · Hiệu ứng trang chủ V10.3 — thêm lớp trang trí, mũi tên, vuốt và dải bộ môn. Lỗi ở đây không ảnh hưởng trang. */
(function(){'use strict';
 function init(){
  const hero=document.querySelector('.hero#trang-chu');
  if(hero&&!hero.dataset.fx){
   hero.dataset.fx='1';
   const a=document.createElement('div');a.className='hero-aurora';a.setAttribute('aria-hidden','true');a.innerHTML='<i></i><i></i><i></i>';
   const n=document.createElement('div');n.className='hero-notes';n.setAttribute('aria-hidden','true');
   const g=['♪','♫','♩','♬','𝄞','♪','♫','♩','♬','♪'];
   n.innerHTML=g.map((c,i)=>'<b style="left:'+(6+i*9.5)+'%;font-size:'+(20+(i*7)%22)+'px;animation-duration:'+(11+(i*3)%9)+'s;animation-delay:-'+((i*2.3)%11).toFixed(1)+'s">'+c+'</b>').join('');
   hero.insertBefore(a,hero.firstChild);hero.insertBefore(n,a.nextSibling);
   const dots=[...hero.querySelectorAll('[data-hero-dot]')];
   if(dots.length>1){
    const cur=()=>Math.max(0,dots.findIndex(d=>d.classList.contains('active')));
    const go=k=>dots[(k+dots.length)%dots.length].click();
    ['prev','next'].forEach(d=>{const b=document.createElement('button');b.type='button';b.className='hero-arrow '+d;b.setAttribute('aria-label',d==='prev'?'Slide trước':'Slide sau');b.textContent=d==='prev'?'‹':'›';b.onclick=()=>go(cur()+(d==='prev'?-1:1));hero.appendChild(b);});
    let x0=null,y0=0;
    hero.addEventListener('touchstart',e=>{const t=e.touches[0];x0=t.clientX;y0=t.clientY;},{passive:true});
    hero.addEventListener('touchend',e=>{if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)go(cur()+(dx<0?1:-1));},{passive:true});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){const c=cur();dots[c].click();}});
   }
  }
  if(hero&&!document.querySelector('.hn-spot')){
   const S=(d)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
   const I=window.HN&&HN.icons||{};
   const items=[
    ['piano','Piano · có beat đồng hành','Từ cơ bản đến nâng cao, luyện cùng beat và tiết tấu chuẩn.','linear-gradient(135deg,#0b57d0,#00a2ff)','thu-vien.php?mon=piano'],
    ['keyboard','Keyboard · Đệm hát','Học đệm hát với beat và giọng hát mẫu, tập ca khúc yêu thích.','linear-gradient(135deg,#7b2ff7,#c471ed)','thu-vien.php?mon=keyboard'],
    ['band','Band Studio · Tổng phổ','Tự tạo trống, bass, backing track cho cả ban nhạc.','linear-gradient(135deg,#ff6a3d,#ffb347)','thu-vien.php?mon=band'],
    ['brass','Kèn đồng · Hòa tấu','Luyện kèn, đọc nhạc và hòa tấu cùng nhau.','linear-gradient(135deg,#d99a00,#f5d04a)','thu-vien.php?mon=ken'],
    ['drum','Trống · Beat & sheet','Học trống qua beat, sheet drum và nhịp mẫu.','linear-gradient(135deg,#e5383b,#ff7b7b)','thu-vien.php?mon=trong'],
    ['solfege','Xướng âm','Rèn tai nghe, đọc cao độ và tiết tấu từng bước.','linear-gradient(135deg,#0f9b8e,#43e0c2)','thu-vien.php?mon=xuongam']
   ];
   const sec=document.createElement('section');sec.className='hn-spot';sec.setAttribute('aria-label','Bộ môn');
   sec.innerHTML='<div class="hn-spot-track">'+items.map((it,k)=>'<a class="hn-card2" href="'+it[4]+'" style="--g:'+it[3]+'"><span class="hn-wave" aria-hidden="true">'+[8,16,11,22,13,18,9].map(h=>'<i style="height:'+h+'px;animation-delay:-'+(h/10).toFixed(1)+'s"></i>').join('')+'</span><span class="ic">'+S(I[it[0]]||'')+'</span><h3>'+it[1]+'</h3><p>'+it[2]+'</p><span class="go">Xem giáo trình →</span></a>').join('')+'</div>';
   hero.insertAdjacentElement('afterend',sec);
   const old=document.getElementById('bo-mon');if(old)old.classList.add('hn-gone');
   const tr=sec.querySelector('.hn-spot-track');let hov=false,t=null;
   sec.addEventListener('mouseenter',()=>hov=true);sec.addEventListener('mouseleave',()=>hov=false);sec.addEventListener('touchstart',()=>hov=true,{passive:true});
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches)t=setInterval(()=>{if(hov||document.hidden)return;const c=tr.querySelector('.hn-card2'),step=c.getBoundingClientRect().width+14;
    if(tr.scrollLeft+tr.clientWidth>=tr.scrollWidth-4)tr.scrollTo({left:0,behavior:'smooth'});else tr.scrollBy({left:step,behavior:'smooth'});},3800);
  }
 }
 const run=()=>{try{init()}catch(e){}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
