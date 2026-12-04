/* TNM module: Kỹ năng thẩm âm. Independent render layer; stable key = ear. */
(function(){'use strict';
 const key="ear";
 (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
  render:function(d,numLabel,helpers){
   const {esc,youtube,protectedPdfPreview,audioStreamUrl}=helpers;
   const no=numLabel?'<span>'+esc(numLabel)+'</span>':'';
   const video=youtube(d.video);
   return `<section class="v2-module"><div class="tnm-section-title">${no}<div><h3>👂 Kỹ năng thẩm âm</h3><small>Nghe trước, trả lời, sau đó mới hiện đáp án</small></div></div><div class="v2-ear"><button class="ear-play">🔊 Phát âm</button><div class="ear-answers"><button>C</button><button>D</button><button>E</button><button>G</button><button>A</button></div><button class="ear-answer">👁 Hiện đáp án</button><div class="ear-result">Hãy nghe và cảm nhận trước.</div></div></section>`;
  }
  ,mount:function(box,d){let ac=null,osc=null;const play=box.querySelector('.ear-play');if(play)play.onclick=()=>{try{ac=new (window.AudioContext||window.webkitAudioContext)();osc=ac.createOscillator();osc.frequency.value=261.63;osc.connect(ac.destination);osc.start();osc.stop(ac.currentTime+0.7);osc.onended=()=>{ac?.close().catch(()=>{});ac=null;osc=null}}catch(e){}};const answer=box.querySelector('.ear-answer');if(answer)answer.onclick=()=>box.querySelector('.ear-result').textContent='Đáp án mẫu: C4';return ()=>{try{osc?.stop()}catch(e){}try{ac?.close()}catch(e){}};}
 };
})();
