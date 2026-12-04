/* TNM module: Nhận xét & Đánh giá. Independent render layer; stable key = review. */
(function(){'use strict';
 const key="review";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module"><div class="tnm-section-title">${no}<div><h3>📊 Nhận xét &amp; Đánh giá</h3><small>Giáo viên tổng hợp ngay sau buổi học</small></div></div><div class="v2-review"><div class="review-grid">${['Kỹ thuật','Nhịp điệu','Đọc nhạc','Hai tay','Biểu cảm'].map(x=>`<label>${x}<input type="range" min="1" max="5" value="4"><b>4/5</b></label>`).join('')}</div><textarea placeholder="Nhận xét giáo viên"></textarea><textarea placeholder="Bài tập về nhà"></textarea><textarea placeholder="Mục tiêu buổi sau"></textarea><button class="review-save">💾 Lưu nhận xét</button></div></section>`;
  }
  ,mount:function(box,d){box.querySelectorAll('.review-grid input').forEach(i=>i.oninput=()=>i.nextElementSibling.textContent=i.value+'/5');}
 };
})();
