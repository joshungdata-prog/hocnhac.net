/* HocNhac Standard Drum Sampler: licensed TimGM6mb-derived GM sample bank, no global app dependencies. */
(function(){'use strict';
const names=['kick','kick2','sidestick','snare','handclap','snare2','tomlowfloor','hh','tomhighfloor','hhpedal','floor','hhopen','tomlow','tom2','crash','tom1','ride','china','ridebell','tambourine','splash','cowbell','crash2','vibraslap','ride2'];
function create(getContext,report,getOutput,getStyle){
 const buffers=new Map(),active=new Set();let loading=null,closed=false,openHat=null,lastRound=0;
 function load(){if(loading)return loading;const ctx=getContext();loading=Promise.all(names.flatMap(name=>['soft','hard'].map(async level=>{
  try{const r=await fetch('lesson-modules/drum/samples/standard/'+name+'-'+level+'.ogg',{credentials:'same-origin'});if(!r.ok)throw Error(r.status);buffers.set(name+'-'+level,await ctx.decodeAudioData(await r.arrayBuffer()));}catch(e){report?.('Không nạp được sample '+name+': '+e.message);}
 }))).then(()=>buffers.size).catch(()=>0);return loading;}
 function hit(name,velocity=90,when){if(closed)return false;const ctx=getContext(),level=velocity<=84?'soft':'hard',buf=buffers.get(name+'-'+level)||buffers.get(name+'-hard')||buffers.get(name+'-soft');if(!buf){load();return false;}
  const src=ctx.createBufferSource(),gain=ctx.createGain(),panner=ctx.createStereoPanner?ctx.createStereoPanner():null;
  const isCym=/^(crash|ride|china|splash)/.test(name),v=Math.max(.12,Math.min(1.12,velocity/110)),style=getStyle?.()||'basic';
  src.buffer=buf;const tune={basic:1,ballad:.965,rock:1.045,latin:1.025}[style]||1;
  src.playbackRate.value=(.987+((lastRound++%5)*.006))*tune;
  const styleGain={basic:1,ballad:.82,rock:1.12,latin:.92}[style]||1;
  gain.gain.value=v*(isCym?.77:1)*styleGain;
  src.connect(gain);if(panner){gain.connect(panner);const pan={hh:-.35,hhopen:-.35,hhpedal:-.35,crash:-.28,crash2:.28,ride:.32,ride2:.32,tom1:-.14,tom2:.14,floor:.28,tomlowfloor:.45}[name]||0;panner.pan.value=pan;panner.connect(getOutput?.()||ctx.destination);}else gain.connect(getOutput?.()||ctx.destination);
  if(name==='hh'||name==='hhpedal'){if(openHat){try{openHat.gain.gain.setTargetAtTime(.0001,ctx.currentTime,.012);}catch(_){}}}
  if(name==='hhopen'){openHat={gain,src};}
  const start=Math.max(ctx.currentTime,when??ctx.currentTime);src.start(start);active.add(src);src.onended=()=>{active.delete(src);try{src.disconnect();gain.disconnect();panner?.disconnect();}catch(_){}};return true;
 }
 function dispose(){closed=true;for(const src of active){try{src.stop();}catch(_){}}active.clear();buffers.clear();}
 return {load,hit,dispose,loaded:()=>buffers.size};
}
window.TNMDrumSamplerStandard={create};
})();
