/* TNM module: Kỹ năng tiết tấu. Independent render layer; stable key = rhythm. */
(function(){'use strict';
 const key="rhythm";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module"><div class="tnm-section-title">${no}<div><h3>🥁 Kỹ năng tiết tấu</h3><small>Nghe mẫu, gõ theo nhịp và luyện với metronome</small></div></div><div class="v2-rhythm"><div class="rhythm-pattern">♩ ♪ ♪ ♩ &nbsp; | &nbsp; ♫ ♩ ♪ ♩</div><div><label>Tempo <input class="rhythm-bpm" type="range" min="40" max="160" value="60"></label><b class="rhythm-value">60 BPM</b></div><button class="rhythm-start">▶ Bắt đầu</button><div class="rhythm-pad">TAP</div><div class="rhythm-score">Sẵn sàng</div></div></section>`;
  }
  ,mount:function(box,d){const rb=box.querySelector('.rhythm-bpm');if(rb)rb.oninput=()=>box.querySelector('.rhythm-value').textContent=rb.value+' BPM';const start=box.querySelector('.rhythm-start');if(start)start.onclick=()=>{const st=box.querySelector('.rhythm-score');st.textContent='Đang luyện… gõ vào TAP';box.querySelector('.rhythm-pad').onclick=()=>st.textContent='Đã ghi nhận nhịp gõ.'};}
 };
})();
