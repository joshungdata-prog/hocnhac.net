(function(){'use strict';
  const key='my-game';
  (window.TNMLessonPlugins=window.TNMLessonPlugins||{})[key]={
    render(d,no,helpers){return '<section class="v2-module" id="mod-my-game"><h3>Trò chơi mới</h3></section>';},
    mount(box,d){const root=box.querySelector('#mod-my-game');if(!root)return;return ()=>{/* release listeners, audio, timers */};}
  };
})();
