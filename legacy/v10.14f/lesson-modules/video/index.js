/* TNM module: Video mẫu. Independent render layer; stable key = video. */
(function(){'use strict';
 const key="video";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module" id="mod-video"><div class="tnm-section-title">${no}<div><h3>🎬 Video mẫu</h3><small>Video, bản nhạc và hướng dẫn của giáo viên</small></div></div><div class="tnm-guide-grid"><div class="tnm-guide-video">${video?`<div class="tnm-video"><iframe loading="lazy" src="${esc(video)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`:'<div class="tnm-muted">Chưa có video mẫu.</div>'}</div><div class="tnm-guide-pdf">${d.pdf?`<iframe loading="lazy" class="tnm-pdf" src="${esc(protectedPdfPreview(d.pdf))}" title="Bản nhạc"></iframe>`:'<div class="tnm-muted">Chưa có PDF bản nhạc.</div>'}</div></div>${d.content?`<div class="tnm-content">${d.content}</div>`:''}</section>`;
  }
 };
})();
