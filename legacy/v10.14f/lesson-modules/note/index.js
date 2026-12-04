/* TNM module: Ghi chú. Independent render layer; stable key = note. */
(function(){'use strict';
 const key="note";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module" id="mod-note"><div class="tnm-section-title">${no}<div><h3>📝 Ghi chú</h3><small>Ghi chú của bài học</small></div></div>${d.content?`<div class="tnm-content">${d.content}</div>`:'<div class="tnm-muted">Chưa có ghi chú.</div>'}</section>`;
  }
 };
})();
