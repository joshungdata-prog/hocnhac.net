/* TNM module: Học nhạc cùng trợ lý AI. Independent render layer; stable key = ai. */
(function(){'use strict';
 const key="ai";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module"><div class="tnm-section-title">${no}<div><h3>🤖 Học nhạc cùng trợ lý AI</h3><small>Trợ lý, phân tích luyện tập, cá nhân hóa và nhạc lý</small></div></div><div class="v2-ai-grid">${['🎤 AI Vocal','🤖 AI trợ lý học nhạc','📊 Phân tích quá trình luyện tập','🎯 Cá nhân hóa bài tập','🎵 Tạo backing track','📝 AI giải thích nhạc lý'].map(x=>`<button class="ai-card">${x}</button>`).join('')}</div><div class="ai-chat"><div class="ai-output">Xin chào! Tôi có thể hỗ trợ bạn học nhạc.</div><input class="ai-input" placeholder="Hỏi trợ lý học nhạc..."><button class="ai-send">Gửi</button></div></section>`;
  }
  ,mount:function(box,d){const send=box.querySelector('.ai-send');if(send)send.onclick=()=>{const i=box.querySelector('.ai-input'),o=box.querySelector('.ai-output');if(i.value.trim()){o.textContent='Trợ lý AI (bản nền): '+i.value+' — hãy kết nối AI API để phân tích chuyên sâu.';i.value=''}};}
 };
})();
