/* TNM module: Hoàn thiện & Củng cố (legacy). Independent render layer; stable key = refine. */
(function(){'use strict';
 const key="refine";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return '';
  }
 };
})();
