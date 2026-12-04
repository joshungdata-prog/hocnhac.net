/* TNM module: Bảng trắng. Independent render layer; stable key = whiteboard. */
(function(){'use strict';
 const key="whiteboard";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module"><div class="tnm-section-title">${no}<div><h3>📝 Bảng trắng</h3><small>Giáo viên viết, vẽ, ký hiệu; chỉ cho học viên thao tác khi được bật</small></div></div><div class="v2-whiteboard"><div class="wb-tools"><button data-tool="pen">✏️ Bút</button><button data-tool="erase">⌫ Tẩy</button><button class="wb-clear">Xóa bảng</button><label>Cho học viên viết/vẽ <input type="checkbox" class="wb-student"></label></div><canvas class="wb-canvas"></canvas></div></section>`;
  }
  ,mount:function(box,d){const wb=box.querySelector('.wb-canvas');if(!wb)return;const c=wb.getContext('2d');let down=false,allow=false,tool='pen';const resize=()=>{if(!wb.isConnected)return;const r=wb.getBoundingClientRect(),old=wb.toDataURL();wb.width=Math.max(400,r.width);wb.height=360;if(old){const im=new Image();im.onload=()=>{if(wb.isConnected)c.drawImage(im,0,0)};im.src=old;}};resize();window.addEventListener('resize',resize);const pos=e=>{const r=wb.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};wb.onpointerdown=e=>{if(e.pointerType==='touch'&&!allow)return;down=true;const [x,y]=pos(e);c.beginPath();c.moveTo(x,y)};wb.onpointermove=e=>{if(!down)return;const [x,y]=pos(e);c.lineWidth=tool==='erase'?22:3;c.strokeStyle=tool==='erase'?'#fff':'#20252b';c.lineTo(x,y);c.stroke()};wb.onpointerup=()=>down=false;box.querySelector('.wb-student').onchange=e=>allow=e.target.checked;box.querySelector('.wb-clear').onclick=()=>c.clearRect(0,0,wb.width,wb.height);box.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>tool=b.dataset.tool);return ()=>{window.removeEventListener('resize',resize);wb.onpointerdown=wb.onpointermove=wb.onpointerup=null};}
 };
})();
