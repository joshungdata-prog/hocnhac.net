/* Optional scoped lifecycle for new plugins; does not mutate legacy TNM modules. */
(function(root){'use strict';
  const live=new Map();
  function scope(id){
    const cleanups=[];let closed=false;
    const api={
      on(target,type,fn,opts){if(closed)throw Error('closed');target.addEventListener(type,fn,opts);cleanups.push(()=>target.removeEventListener(type,fn,opts));return fn},
      interval(fn,delay){if(closed)throw Error('closed');const h=setInterval(fn,delay);cleanups.push(()=>clearInterval(h));return h},
      timeout(fn,delay){if(closed)throw Error('closed');const h=setTimeout(fn,delay);cleanups.push(()=>clearTimeout(h));return h},
      audio(el){if(closed)throw Error('closed');cleanups.push(()=>{try{el.pause();el.currentTime=0}catch(e){}});return el},
      stream(media){if(closed)throw Error('closed');cleanups.push(()=>media.getTracks().forEach(t=>t.stop()));return media},
      dispose(fn){if(typeof fn==='function')cleanups.push(fn)},
      destroy(){if(closed)return;closed=true;cleanups.reverse().forEach(fn=>{try{fn()}catch(e){console.warn('Plugin cleanup',id,e)}});cleanups.length=0}
    };return api;
  }
  root.TNMPluginRuntime=Object.freeze({
    mount(id,plugin,el,context){this.unmount(id);const ctx=scope(id);try{let result=plugin.mount?.(el,context,ctx);if(typeof result==='function')ctx.dispose(result);live.set(id,ctx);return true}catch(e){ctx.destroy();console.error('Plugin error:',id,e);return false}},
    unmount(id){const ctx=live.get(id);if(ctx){ctx.destroy();live.delete(id)}},
    unmountAll(){Array.from(live.keys()).reverse().forEach(id=>this.unmount(id))}
  });
})(window);
