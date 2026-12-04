(()=>{'use strict';
// Discourage native Save controls. Browser-delivered media cannot be made unrecordable.
function protect(root){const media=[];if(root.matches?.('audio,video'))media.push(root);media.push(...root.querySelectorAll?.('audio,video')||[]);for(const el of media){if(el.dataset.tnmProtectedMedia)return;el.dataset.tnmProtectedMedia='1';el.setAttribute('controlslist','nodownload noremoteplayback');el.setAttribute('disableremoteplayback','');el.addEventListener('contextmenu',e=>e.preventDefault());}}
function boot(){const host=document.querySelector('#tnm-lesson');if(!host)return;protect(host);const observer=new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)if(node.nodeType===1)protect(node);});observer.observe(host,{childList:true,subtree:true});window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});}
document.addEventListener('DOMContentLoaded',boot);
})();
