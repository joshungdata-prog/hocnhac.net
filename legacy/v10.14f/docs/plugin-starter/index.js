(function(){'use strict';const id='my-first-game';
(window.TNMLessonPlugins=window.TNMLessonPlugins||{})[id]={
 render(d,label,helpers){return '<section class="v2-module" data-plugin="my-first-game"><h3>Game mẫu</h3><button type="button">Chơi</button></section>';},
 mount(box){const node=box.querySelector('[data-plugin="my-first-game"]');if(!node)return;const b=node.querySelector('button');const click=()=>{b.textContent='Hoạt động';};b.addEventListener('click',click);return()=>b.removeEventListener('click',click)}
};})();
