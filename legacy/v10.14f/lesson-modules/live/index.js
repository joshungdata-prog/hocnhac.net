/* TNM module: Live. Independent render layer; stable key = live. */
(function(){'use strict';
 const key="live";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module"><div class="tnm-section-title">${no}<div><h3>📹 Live</h3><small>Phòng học trực tiếp · giáo viên và tối đa 5 học viên</small></div></div><div class="v2-live"><video class="live-local" autoplay muted playsinline></video><div class="live-actions"><button class="live-start">Bật camera & microphone</button><button class="live-stop">Dừng</button><span class="live-status">Chưa kết nối</span></div><div class="muted">Bản nền WebRTC. Khi triển khai lớp nhiều người sẽ kết nối SFU/Signaling.</div></div></section>`;
  }
  ,mount:function(box,d){const ls=box.querySelector('.live-local');if(!ls)return;let disposed=false;const stop=()=>{ls.srcObject?.getTracks().forEach(t=>t.stop());ls.srcObject=null};const begin=box.querySelector('.live-start');if(begin)begin.onclick=async()=>{try{const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:true});if(disposed){stream.getTracks().forEach(t=>t.stop());return}ls.srcObject=stream;box.querySelector('.live-status').textContent='Camera & microphone đang hoạt động.'}catch(e){if(!disposed)box.querySelector('.live-status').textContent='Không thể truy cập camera/microphone.'}};const end=box.querySelector('.live-stop');if(end)end.onclick=stop;return ()=>{disposed=true;stop()};}
 };
})();
