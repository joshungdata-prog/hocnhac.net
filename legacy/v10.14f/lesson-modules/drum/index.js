/* HocNhac V9 / Thành Nam Drum Studio V3. Isolated stage, engraved MusicXML, shared audio transport. */
(function(){'use strict';
const KEY='drum',clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function config(raw){try{return JSON.parse(raw||'{}')||{}}catch(_){return {}}}
const gm={35:'kick2',36:'kick',37:'sidestick',38:'snare',39:'handclap',40:'snare2',41:'tomlowfloor',42:'hh',43:'tomhighfloor',44:'hhpedal',45:'floor',46:'hhopen',47:'tomlow',48:'tom2',49:'crash',50:'tom1',51:'ride',52:'china',53:'ridebell',54:'tambourine',55:'splash',56:'cowbell',57:'crash2',58:'vibraslap',59:'ride2'};
function view(d,no){const mod=(d.modules||[]).find(m=>m.key===KEY),cfg=config(mod?.content);return `<section class="v2-module tnm-drum" data-drum="1"><div class="tnm-section-title">${no?'<span>'+esc(no)+'</span>':''}<div><h3>🥁 HỌC TRỐNG - Hocnhac.net</h3></div></div><div class="dr-app"><div class="dr-sheet-head"><div class="dr-sheet-title">${esc(d.title||d.name||"HỌC TRỐNG")}</div><div class="dr-sheet-head-tools"><button type="button" data-act="hide-toolbar" title="Ẩn/hiện thanh menu" aria-label="Ẩn/hiện thanh menu">▴</button><button type="button" data-act="exitfull" title="Đóng tổng phổ" aria-label="Đóng tổng phổ">×</button></div></div><div class="dr-top"><span class="dr-message">Đang chuẩn bị bộ trống…</span></div><div class="dr-kit-layout"><div class="dr-kit-palette" aria-label="Chọn màu tang trống"><strong>Màu trống</strong><button type="button" data-kit-color="blue" title="Xanh" aria-pressed="false" style="--sw:#2a90cf">Xanh</button><button type="button" data-kit-color="red" title="Đỏ" aria-pressed="true" style="--sw:#a72042">Đỏ</button><button type="button" data-kit-color="purple" title="Tím" aria-pressed="false" style="--sw:#8546a9">Tím</button><button type="button" data-kit-color="pink" title="Hồng" aria-pressed="false" style="--sw:#e28db0">Hồng</button><button type="button" data-kit-color="clear" title="Không màu" aria-pressed="false" style="--sw:#b5c0cc">Không màu</button></div><div class="dr-stage" aria-label="Bộ trống cơ Học Nhạc tương tác"><div class="dr-stage-loading">Đang tải ảnh bộ trống Học Nhạc…</div></div><div class="dr-kit-presets" aria-label="Phong cách tiếng trống"><strong>STYLE</strong><button type="button" data-kit-sound="basic" aria-pressed="true">Basic &amp; Pop</button><button type="button" data-kit-sound="ballad" aria-pressed="false">Ballad</button><button type="button" data-kit-sound="rock" aria-pressed="false">Rock</button><button type="button" data-kit-sound="latin" aria-pressed="false">Latin</button></div></div><div class="dr-mixer-wrap"><button type="button" class="dr-mixer-collapse" data-act="mixer" aria-expanded="true" aria-controls="dr-mixer-panel" aria-label="Ẩn/hiện Mixer" title="Ẩn/hiện Mixer"><span aria-hidden="true">🎚</span><span class="dr-mixer-arrow"></span></button><div class="dr-mixer-panel" id="dr-mixer-panel"><div class="dr-mixer-title">🎚 Mixer</div><label><span class="dr-volume-name">Metronome</span> <input type="range" min="0" max="100" step="1" value="85" data-volume="metro"><output data-volume-output="metro">85%</output></label><label><span class="dr-volume-name">Tiếng trống</span> <input type="range" min="0" max="100" step="1" value="85" data-volume="drum"><output data-volume-output="drum">85%</output></label><label><span class="dr-volume-name">Nhạc Beat</span> <input type="range" min="0" max="100" step="1" value="80" data-volume="beat"><output data-volume-output="beat">80%</output></label></div></div><div class="dr-toolbar"><button type="button" data-act="reset" title="Phát lại" aria-label="Phát lại"><span class="dr-mini-glyph">↺</span> Phát lại</button><button type="button" data-act="play" title="Phát/Dừng" aria-label="Phát/Dừng"><span class="dr-mini-glyph">▶</span> Phát/Dừng</button><button type="button" data-act="back" title="Lùi một ô nhịp" aria-label="Lùi một ô nhịp"><span class="dr-mini-glyph">◀</span> Lùi</button><button type="button" data-act="forward" title="Tiến một ô nhịp" aria-label="Tiến một ô nhịp">Tiến <span class="dr-mini-glyph">▶</span></button><button type="button" data-act="set-a" title="Chọn điểm A để phát vòng lặp AB">A</button><button type="button" data-act="set-b" title="Chọn điểm B để phát vòng lặp AB">B</button><label><input type="checkbox" data-act="metro" checked> Metronome</label><label><input type="checkbox" data-act="beat"> Beat</label><button type="button" data-act="drum-map" aria-pressed="false"><span class="dr-mini-glyph">🥁</span> Drum Map</button><button type="button" data-act="practice"><span class="dr-mini-glyph">🎯</span> Luyện tập</button><button type="button" data-act="fullscore"><span class="dr-mini-glyph">▣</span> Tổng phổ</button><div class="dr-tempo-group"><span>Tempo</span> <input data-act="bpm" type="range" min="40" max="220" value="${clamp(+cfg.bpm||+d.tempo||90,40,220)}"><b class="dr-bpm"></b><button type="button" data-act="tempo-default" title="Khôi phục tempo chuẩn của bài">Tempo mặc định</button></div></div><div class="dr-scorebar"><span class="dr-stats">Đang tải…</span></div><div class="dr-score-scroll" aria-label="Bản nhạc trống MusicXML"></div><div class="dr-position-indicator" aria-live="off">Vị trí: ô 1</div><div class="dr-full-zoom"><button type="button" data-act="zoomreset">Vừa trang</button><button type="button" data-act="zoomout">−</button><span class="dr-zoom-level">100%</span><button type="button" data-act="zoomin">+</button></div><div class="dr-footer"><span class="dr-feedback">Sẵn sàng</span></div><audio class="dr-beat-audio" preload="metadata" src="${esc(cfg.beat||d.backing||'')}"></audio></div></section>`;}
const CSS=`.tnm-drum .dr-count-label{border-color:#8c693d!important;background:#2b3440!important}.tnm-drum .dr-score-follow-line{position:absolute;top:0;height:140px;width:2px;background:#22b26c;pointer-events:none;z-index:40;box-shadow:0 0 0 1px #ffffff88;transition:left 45ms linear}.tnm-drum .dr-score-follow-line:before{display:none}.tnm-drum .dr-engraved-score{position:relative;}.tnm-drum .dr-stage{height:auto!important;aspect-ratio:1672/941;background:#89949d!important}.tnm-drum .dr-real-kit{position:relative;width:100%;height:100%;overflow:hidden}.tnm-drum .dr-real-image{display:block;width:100%;height:100%;object-fit:contain;user-select:none;-webkit-user-drag:none}.tnm-drum .dr-real-controls{position:absolute;inset:0}.tnm-drum .dr-real-hit{position:absolute;transform:translate(-50%,-50%);border:0;outline:0;background:transparent;border-radius:50%;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.tnm-drum .dr-real-hit:focus-visible{outline:3px solid #ffc86b}.tnm-drum .dr-real-hit.is-hit{background:transparent;box-shadow:none}.tnm-drum .dr-photo-error{position:absolute;left:0;right:0;bottom:0;background:#842b2b;color:#fff;padding:8px}.tnm-drum .dr-score-scroll{height:174px!important;min-height:174px!important;max-height:174px!important;overflow-x:hidden!important;overflow-y:hidden!important;padding:0 8px!important}.tnm-drum .dr-engraved-score{max-width:100%!important;width:100%!important;overflow:hidden}.tnm-drum .dr-engraved-score svg{display:block;max-width:none!important}.tnm-drum .dr-score-label{font-size:11px;color:#586d80;padding:5px 0 0 10px}.tnm-drum .dr-score-scroll .dr-engraving-error{padding:18px}.tnm-drum .dr-score-scroll .dr-engraving-wait{padding:30px 10px}.tnm-drum .dr-scorebar{padding-top:8px}.tnm-drum .dr-score-scroll .osmd-cursor{pointer-events:none}.tnm-drum{color:#edf6ff}.tnm-drum .dr-app{background:#101b29;border-radius:16px;padding:12px;font-family:system-ui,sans-serif;overflow:hidden}.tnm-drum .dr-top,.tnm-drum .dr-scorebar,.tnm-drum .dr-footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:9px}.tnm-drum .dr-top{padding:5px 7px 10px;font-size:13px}.tnm-drum .dr-message{color:#aec8df;font-size:12px}.tnm-drum .dr-stage{height:clamp(320px,42vw,530px);border-radius:13px;overflow:hidden;position:relative;background:radial-gradient(ellipse at 50% 45%,#677888,#232e3d)}.tnm-drum .dr-stage-loading{position:absolute;top:45%;left:0;right:0;text-align:center;color:#eef5ff}.tnm-drum .dr-toolbar{display:flex;align-items:stretch;flex-wrap:wrap;gap:7px;padding:14px 0 11px;margin-top:6px}.tnm-drum .dr-toolbar button,.tnm-drum .dr-toolbar label,.tnm-drum .dr-tempo-group{border:1px solid #465d77;border-radius:9px;background:#1e344e;color:#f4f8ff;padding:8px 10px;min-height:42px;height:42px;box-sizing:border-box;font-size:12px}.tnm-drum .dr-toolbar button{cursor:pointer;display:flex;align-items:center;justify-content:center}.tnm-drum .dr-toolbar button.on{background:#2875a4}.tnm-drum .dr-toolbar label{display:flex;align-items:center;gap:5px;white-space:nowrap}.tnm-drum .dr-toolbar input[type=range]{width:108px}.tnm-drum .dr-tempo-group{display:flex;align-items:center;gap:8px;flex-wrap:nowrap}.tnm-drum .dr-tempo-group button{min-height:24px;height:auto;padding:3px 8px}.tnm-drum .dr-mixer-wrap{margin-top:8px}.tnm-drum .dr-full-close{display:none}.tnm-drum .dr-scorebar{font-size:12px;padding:7px 2px}.tnm-drum .dr-score-scroll{position:relative;overflow:auto;min-height:200px;max-height:325px;background:#fff;color:#223;border-radius:10px;padding:12px}.tnm-drum .dr-engraved-score{width:max-content;min-width:100%;max-width:none}.tnm-drum .dr-engraved-score svg{max-width:none!important}.tnm-drum .dr-engraving-wait,.tnm-drum .dr-engraving-error{padding:40px 20px;color:#526276;text-align:center}.tnm-drum .dr-engraving-error{color:#a1242c}.tnm-drum .dr-footer{padding:9px 2px 2px;color:#b9cede;font-size:11px}.tnm-drum .dr-feedback{color:#ffd083;font-weight:700}@media(max-width:600px){.tnm-drum .dr-app{padding:7px}.tnm-drum .dr-stage{height:310px}.tnm-drum .dr-toolbar{gap:5px}.tnm-drum .dr-toolbar button,.tnm-drum .dr-toolbar label{font-size:11px;padding:7px}.tnm-drum .dr-score-scroll{min-height:180px;max-height:270px;padding:6px}}`;

const CSS_V91=`.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none!important;scroll-behavior:auto!important}.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll::-webkit-scrollbar{display:none!important}.tnm-drum:not(.dr-sheet-mode) .dr-engraved-score{max-width:none!important;overflow:visible!important;min-width:100%;width:max-content}.tnm-drum:not(.dr-sheet-mode) .dr-engraved-score svg{max-width:none!important}.tnm-drum .dr-score-follow-line{transition:none!important}`;
const CSS_V8=`.tnm-drum .dr-extra-kit{display:none!important}.tnm-drum .dr-kit-label{display:none;position:absolute;left:var(--mx);top:var(--my);transform:translate(-50%,-50%);pointer-events:none;z-index:7;color:#fff;font:700 clamp(9px,1.1vw,14px)/1.2 system-ui,sans-serif;white-space:nowrap;text-align:center;text-shadow:0 1px 3px #000,0 0 5px #000;background:#16263caa;padding:3px 6px;border-radius:6px}.tnm-drum.dr-map-on .dr-kit-label{display:block}.tnm-drum .dr-toolbar [data-act=drum-map]{white-space:nowrap}.tnm-drum .dr-score-scroll{padding:0 7px!important;height:178px!important;min-height:178px!important;max-height:178px!important}.tnm-drum .dr-score-label{font-size:11px}.tnm-drum .dr-engraved-score{overflow:visible!important}.tnm-drum.dr-sheet-mode .dr-score-scroll{height:auto!important;max-height:none!important}.tnm-drum .dr-score-follow-line{transition:left 35ms linear!important;box-shadow:0 0 0 2px #d1fae5!important}.tnm-drum .dr-score-scroll .osmd-cursor{display:none!important}`;
const CSS_V7=`.tnm-drum .dr-extra-kit{display:flex;flex-wrap:wrap;gap:4px;padding:7px 0 1px}.tnm-drum .dr-extra-kit button{color:#d4e8fa;background:#1a3047;border:1px solid #425d78;border-radius:6px;padding:5px 9px;cursor:pointer;font-size:11px;min-height:29px}.tnm-drum .dr-extra-kit button:active{background:#366b92}`;
const CSS_V6=`.tnm-drum .dr-stage{aspect-ratio:auto!important;height:clamp(250px,32vw,385px)!important;max-height:385px!important;display:flex!important;align-items:center!important;justify-content:center!important}.tnm-drum .dr-real-image{object-fit:contain!important}.tnm-drum .dr-real-kit{width:min(100%,680px)!important;height:auto!important;aspect-ratio:1672/941!important;margin:0 auto!important}.tnm-drum .dr-toolbar{align-items:stretch!important;gap:6px!important}.tnm-drum .dr-toolbar>button,.tnm-drum .dr-toolbar>label{box-sizing:border-box!important;min-height:36px!important;height:36px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;padding:5px 9px!important;margin:0!important;line-height:1.1!important;white-space:nowrap!important}.tnm-drum .dr-toolbar label input[type=checkbox]{margin:0 3px 0 0}.tnm-drum .dr-toolbar .dr-tempo-group{height:57px!important;display:grid!important;grid-template-columns:auto minmax(70px,110px) auto;grid-template-rows:20px 21px;gap:0 7px!important;padding:5px 9px!important;align-items:center!important}.tnm-drum .dr-tempo-group>span{grid-column:1;grid-row:1}.tnm-drum .dr-tempo-group input{grid-column:2;grid-row:1}.tnm-drum .dr-tempo-group b{grid-column:3;grid-row:1}.tnm-drum .dr-tempo-group button{grid-column:1/-1;grid-row:2;background:transparent;border:0;color:#b9e0ff;text-align:center;text-decoration:underline;cursor:pointer;font-size:11px;min-height:18px;padding:0}.tnm-drum .dr-toolbar .dr-full-zoom{display:none;align-items:center;gap:5px}.tnm-drum.dr-sheet-mode{position:fixed!important;inset:0!important;z-index:999999!important;background:#fff!important;overflow-y:auto!important;overflow-x:hidden!important;color:#1c2939!important;padding:0!important}.tnm-drum.dr-sheet-mode>.tnm-section-title{display:none!important}.tnm-drum.dr-sheet-mode .dr-app{border-radius:0!important;min-height:100vh!important;background:#e8e9eb!important;display:flex!important;flex-direction:column!important;padding:0!important;color:#1e293b!important}.tnm-drum.dr-sheet-mode .dr-top{display:none!important}.tnm-drum.dr-sheet-mode .dr-stage,.tnm-drum.dr-sheet-mode .dr-footer{display:none!important}.tnm-drum.dr-sheet-mode .dr-toolbar{position:sticky!important;top:0;z-index:100;background:#18293e;padding:9px!important;color:#fff!important;box-shadow:0 2px 7px #0002}.tnm-drum.dr-sheet-mode .dr-toolbar .dr-full-zoom{display:flex!important}.tnm-drum.dr-sheet-mode .dr-toolbar .dr-tempo-group{height:57px!important}.tnm-drum.dr-sheet-mode .dr-scorebar{color:#1e293b;padding:11px 20px}.tnm-drum.dr-sheet-mode .dr-score-scroll{flex:1!important;overflow:auto!important;height:auto!important;max-height:none!important;min-height:calc(100vh - 130px)!important;background:#e8e9eb!important;border-radius:0!important;display:flex!important;justify-content:center;align-items:flex-start;padding:14px!important}.tnm-drum.dr-sheet-mode .dr-engraved-score{margin:0 auto!important;width:max-content!important;max-width:none!important;background:white!important;padding:8px!important;box-shadow:0 2px 12px #0002}.tnm-drum.dr-sheet-mode .dr-score-label{display:none!important}.tnm-drum.dr-sheet-mode .dr-score-follow-line{height:100px}.tnm-drum.dr-sheet-mode .dr-score-scroll svg{max-width:none!important}@media(max-width:800px){.tnm-drum .dr-stage{max-height:310px!important}.tnm-drum .dr-toolbar>button,.tnm-drum .dr-toolbar>label{font-size:11px!important}.tnm-drum.dr-sheet-mode .dr-toolbar{top:0}}`;
const CSS_V6_UNIFORM=`.tnm-drum .dr-toolbar{align-items:flex-start!important;padding-bottom:24px!important}.tnm-drum .dr-toolbar .dr-tempo-group{position:relative!important;height:36px!important;min-height:36px!important;display:flex!important;align-items:center!important;gap:6px!important;padding:5px 8px!important}.tnm-drum .dr-tempo-group>span,.tnm-drum .dr-tempo-group input,.tnm-drum .dr-tempo-group b{display:inline-block!important;white-space:nowrap}.tnm-drum .dr-tempo-group input{width:84px!important}.tnm-drum .dr-tempo-group>button{position:absolute!important;left:0!important;right:0!important;top:36px!important;text-align:center!important;display:block!important;grid-column:auto!important;grid-row:auto!important;background:transparent!important;color:#a5cffa!important}.tnm-drum.dr-sheet-mode .dr-toolbar .dr-tempo-group{height:36px!important}.tnm-drum.dr-sheet-mode .dr-tempo-group>button{color:#cceaff!important}.tnm-drum .dr-toolbar>button,.tnm-drum .dr-toolbar>label{height:36px!important;min-height:36px!important}.tnm-drum.dr-sheet-mode .dr-toolbar{padding-bottom:26px!important}`;
const CSS_V92=`.tnm-drum .dr-score-follow-line{height:68px!important;width:3px!important;transition:none!important}.tnm-drum .dr-mixer-wrap{position:relative;display:inline-flex;align-items:center;z-index:35}.tnm-drum .dr-mixer-wrap>button{border:1px solid #465d77;border-radius:9px;background:#1e344e;color:#f4f8ff;padding:5px 10px;min-height:36px;height:36px;cursor:pointer;white-space:nowrap;font-size:12px}.tnm-drum .dr-mixer-wrap>button.on{background:#286d99}.tnm-drum .dr-mixer-panel{position:absolute;top:calc(100% + 8px);right:0;width:min(310px,85vw);background:#f7fbff;color:#192c40;border:1px solid #b9ccdc;border-radius:12px;padding:13px;box-shadow:0 10px 24px #0005;z-index:40}.tnm-drum .dr-mixer-panel[hidden]{display:none!important}.tnm-drum .dr-mixer-title{font-size:12px;font-weight:800;margin-bottom:10px}.tnm-drum .dr-mixer-panel label{display:grid!important;grid-template-columns:92px 1fr 38px;align-items:center!important;gap:8px;min-height:38px!important;height:auto!important;border:0!important;background:transparent!important;color:#1f344b!important;padding:2px!important;margin:0!important;font-size:12px!important}.tnm-drum .dr-mixer-panel label input[type=range]{width:100%!important;min-width:60px}.tnm-drum .dr-mixer-panel output{text-align:right;font-variant-numeric:tabular-nums;font-size:11px}.tnm-drum.dr-sheet-mode .dr-mixer-panel{position:fixed;top:75px;right:12px}.tnm-drum .dr-score-follow-line:before{top:-2px}`;
let sheet=null;const CSS_V93=`.tnm-drum .dr-stage{background:radial-gradient(ellipse at center,#33465a,#101b29)!important}.tnm-drum .dr-mixer-wrap{position:relative!important;top:auto!important;right:auto!important;z-index:32!important;display:block!important;width:100%!important;margin:0 0 3px!important;background:#17283c!important;border:1px solid #334c65!important;border-radius:9px!important;padding:5px 10px!important;box-sizing:border-box!important}.tnm-drum .dr-mixer-collapse{display:none!important}.tnm-drum .dr-mixer-panel{position:static!important;display:flex!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:center!important;justify-content:flex-start!important;gap:9px 16px!important;width:100%!important;max-width:none!important;background:transparent!important;color:#eaf4ff!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:0!important;box-sizing:border-box!important}.tnm-drum .dr-mixer-panel[hidden]{display:none!important}.tnm-drum .dr-mixer-title{font-size:11px!important;color:#b9d9f3!important;margin:0!important;white-space:nowrap!important}.tnm-drum .dr-mixer-panel label{display:grid!important;grid-template-columns:auto minmax(55px,120px) 36px!important;align-items:center!important;gap:7px!important;color:#ecf5ff!important;background:transparent!important;padding:0!important;margin:0!important;border:0!important;min-height:26px!important;font-size:12px!important}.tnm-drum .dr-mixer-panel input[type=range]{width:100%!important;min-width:55px!important}.tnm-drum .dr-mixer-panel output{color:#bed7ec!important}.tnm-drum .dr-toolbar [data-act=set-a].on,.tnm-drum .dr-toolbar [data-act=set-b].on,.tnm-drum .dr-toolbar [data-act=loop].on{background:#226b55!important}.tnm-drum .dr-toolbar [data-act=clear-ab]{font-size:11px!important}.tnm-drum .dr-score-follow-line{height:auto!important;box-shadow:none!important;width:2.4px!important;background:#16aa68!important}.tnm-drum .dr-score-follow-line:before{display:none!important}.tnm-drum .dr-ab-mark{position:absolute;pointer-events:none;z-index:26;font:800 12px/1 system-ui,sans-serif;color:#fff;background:#176fb0;padding:3px 4px;border-radius:3px}.tnm-drum .dr-ab-mark[data-marker=b]{background:#a3458b}.tnm-drum.dr-sheet-mode .dr-mixer-wrap{position:fixed!important;top:50%!important;left:12px!important;right:auto!important;width:258px!important;max-width:calc(100vw - 24px)!important;transform:translateY(-50%)!important;margin:0!important;padding:6px!important;background:#182b43!important;z-index:125!important;box-shadow:0 10px 24px #0005!important}.tnm-drum.dr-sheet-mode .dr-mixer-collapse{display:flex!important;justify-content:space-between!important;align-items:center!important;width:100%!important;height:34px!important;color:#fff!important;background:#244666!important;border:1px solid #446685!important;border-radius:6px!important;padding:5px 9px!important;cursor:pointer!important}.tnm-drum.dr-sheet-mode .dr-mixer-panel{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:9px!important;padding:10px 3px 4px!important}.tnm-drum.dr-sheet-mode .dr-mixer-panel[hidden]{display:none!important}.tnm-drum.dr-sheet-mode .dr-mixer-panel label{grid-template-columns:76px minmax(65px,1fr) 35px!important}.tnm-drum.dr-sheet-mode .dr-mixer-title{display:none!important}.tnm-drum.dr-sheet-mode .dr-score-scroll{min-height:calc(100vh - 120px)!important}.tnm-drum.dr-sheet-mode .dr-engraved-score{cursor:crosshair}@media(max-width:650px){.tnm-drum.dr-sheet-mode .dr-toolbar{flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;max-height:72px!important;scrollbar-width:thin!important}.tnm-drum.dr-sheet-mode .dr-toolbar>*{flex:0 0 auto!important}.tnm-drum .dr-mixer-panel{gap:5px 12px!important}.tnm-drum .dr-mixer-panel label{grid-template-columns:76px minmax(52px,1fr) 33px!important;flex:1 1 185px!important}.tnm-drum.dr-sheet-mode .dr-mixer-wrap{width:210px!important;left:6px!important}.tnm-drum.dr-sheet-mode .dr-toolbar{padding:5px!important}}`;
const CSS_V94='\n/* V9-4: isolated, reliable visual layers */\n.tnm-drum .dr-score-follow-line{display:block!important;visibility:visible!important;opacity:1!important;position:absolute!important;z-index:999!important;background:#13ad65!important;width:3px!important;min-height:18px!important;max-height:none!important;pointer-events:none!important;transition:none!important;box-shadow:0 0 0 1px #ffffffb8!important}\n.tnm-drum .dr-score-follow-line:before,.tnm-drum .dr-score-follow-line:after{display:none!important;content:none!important}\n.tnm-drum .dr-engraved-score{overflow:visible!important}\n.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{min-height:212px!important;height:212px!important;max-height:212px!important}\n.tnm-drum.dr-sheet-mode .dr-mixer-wrap{position:fixed!important;left:0!important;top:50%!important;transform:translate(calc(-100% + 33px),-50%)!important;width:268px!important;z-index:300!important;transition:transform .22s ease!important;overflow:visible!important;border-radius:0 9px 9px 0!important;box-shadow:none!important}\n.tnm-drum.dr-sheet-mode.dr-mixer-open .dr-mixer-wrap{transform:translate(0,-50%)!important;box-shadow:0 8px 28px #0005!important}\n.tnm-drum.dr-sheet-mode .dr-mixer-collapse{position:absolute!important;right:0!important;top:50%!important;transform:translateY(-50%)!important;width:33px!important;height:78px!important;padding:4px!important;display:flex!important;flex-direction:column!important;justify-content:center!important;gap:1px!important;font-size:10px!important;writing-mode:vertical-rl!important}\n.tnm-drum.dr-sheet-mode .dr-mixer-panel{display:flex!important;margin-right:32px!important;opacity:0!important;pointer-events:none!important;transition:opacity .15s!important}\n.tnm-drum.dr-sheet-mode.dr-mixer-open .dr-mixer-panel{opacity:1!important;pointer-events:auto!important}\n.tnm-drum.dr-sheet-mode .dr-full-zoom{position:fixed!important;display:flex!important;align-items:center!important;gap:3px!important;right:16px!important;bottom:14px!important;z-index:301!important;border-radius:9px!important;padding:4px 6px!important;background:#172a3e99!important;backdrop-filter:blur(5px)!important;color:white!important;opacity:.48!important;transition:opacity .15s!important}\n.tnm-drum.dr-sheet-mode .dr-full-zoom:hover,.tnm-drum.dr-sheet-mode .dr-full-zoom:focus-within{opacity:1!important}\n.tnm-drum .dr-full-zoom{display:none}\n.tnm-drum.dr-sheet-mode .dr-full-zoom button{cursor:pointer;border:1px solid #d6e4f944;background:#1c334cb2;color:white;border-radius:6px;padding:6px 9px;min-height:30px}\n.tnm-drum.dr-sheet-mode .dr-zoom-level{min-width:42px;text-align:center;font-size:12px}\n.tnm-drum.dr-sheet-mode .dr-full-close{display:block!important}\n.tnm-drum:not(.dr-sheet-mode) .dr-full-close{display:none!important}\n.tnm-drum .dr-top{min-height:19px!important;padding:0 6px 5px!important}\n.tnm-drum .dr-ab-mark{pointer-events:auto!important;cursor:pointer!important;z-index:1001!important}\n@media(max-width:600px){.tnm-drum.dr-sheet-mode .dr-mixer-wrap{width:240px!important}.tnm-drum.dr-sheet-mode .dr-full-zoom{right:5px!important;bottom:6px!important}.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{height:195px!important;min-height:195px!important;max-height:195px!important}}\n';
const CSS_V95=`
/* V9-5: exact independent layout; preserve sheet/fullscreen positions */
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-wrap{margin-top:11px!important;margin-bottom:7px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-toolbar{padding-top:9px!important;padding-bottom:11px!important}
.tnm-drum .dr-toolbar{align-items:center!important}
.tnm-drum .dr-toolbar>button,.tnm-drum .dr-toolbar>label{min-height:38px!important;height:38px!important;box-sizing:border-box!important;white-space:nowrap!important}
.tnm-drum.dr-sheet-mode .dr-mixer-collapse{height:41px!important;width:32px!important;font-size:9px!important;padding:2px!important;line-height:1!important}
.tnm-drum.dr-sheet-mode:not(.dr-mixer-open) .dr-mixer-collapse{border-radius:0 6px 6px 0!important}
.tnm-drum.dr-sheet-mode .dr-mixer-wrap{transform:translate(calc(-100% + 32px),-50%)!important}
.tnm-drum.dr-sheet-mode.dr-mixer-open .dr-mixer-wrap{transform:translate(0,-50%)!important}
.tnm-drum .dr-score-follow-line{width:4px!important;background:#0ca55d!important;box-shadow:none!important}
.tnm-drum .dr-real-physics{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
.tnm-drum .dr-real-controls{z-index:4}
@media(max-width:700px){.tnm-drum .dr-toolbar{gap:5px!important}.tnm-drum .dr-toolbar>button{padding-inline:7px!important}.tnm-drum .dr-real-physics{will-change:contents}}
`;
const CSS_V97=`
/* V9-7: Playhead is translucent so rest and noteheads stay legible. */
.tnm-drum .dr-score-follow-line{width:4px!important;background:rgba(14,181,83,.56)!important;box-shadow:none!important;opacity:1!important}
.tnm-drum .dr-score-follow-line::before,.tnm-drum .dr-score-follow-line::after{display:none!important;content:none!important}
`;
const CSS_V98=`
/* V9-8: lesson cursor triple the old fixed 68px; full score keeps staff-relative height */
.tnm-drum:not(.dr-sheet-mode) .dr-score-follow-line{height:204px!important;width:4px!important;background:rgba(14,181,83,.73)!important;opacity:1!important;max-height:none!important}
.tnm-drum.dr-sheet-mode .dr-score-follow-line{height:var(--dr-cursor-staff-height,80px)!important;background:rgba(14,181,83,.73)!important;opacity:1!important}
.tnm-drum .dr-score-follow-line::before,.tnm-drum .dr-score-follow-line::after{display:none!important}
`;
const CSS_V99=`
/* V9-9: same proportional playhead in lesson and full score, each
   limited to its current five-line staff; do not cross lower systems. */
.tnm-drum:not(.dr-sheet-mode) .dr-score-follow-line,
.tnm-drum.dr-sheet-mode .dr-score-follow-line{
 height:var(--dr-cursor-staff-height,58px)!important;
 max-height:none!important;
}
`;

const CSS_V940=`
.tnm-drum .dr-kit-layout{display:grid;grid-template-columns:minmax(54px,85px) minmax(0,1fr) minmax(78px,108px);gap:8px;align-items:stretch}
.tnm-drum .dr-kit-layout .dr-stage{width:100%;min-width:0}
.tnm-drum .dr-kit-palette,.tnm-drum .dr-kit-presets{display:flex;flex-direction:column;gap:9px;justify-content:center;align-items:stretch}
.tnm-drum .dr-kit-palette strong,.tnm-drum .dr-kit-presets strong{font:700 11px system-ui;color:#a8c6de;text-align:center}
.tnm-drum [data-kit-color],.tnm-drum [data-kit-sound]{min-height:33px;color:#e8f5ff;background:#1b3047;border:1px solid #49617a;border-radius:8px;font:11px system-ui;cursor:pointer;transition:background .15s;white-space:normal}
.tnm-drum [data-kit-color]::before{content:'';display:block;margin:0 auto 2px;width:17px;height:17px;border-radius:50%;background:var(--sw);border:1px solid #ffffff6a}
.tnm-drum [data-kit-color][aria-pressed=true],.tnm-drum [data-kit-sound][aria-pressed=true]{background:#236292;border-color:#7ed4ff;box-shadow:inset 0 0 0 1px #8bd1ff}
.tnm-drum .dr-sheet-head{display:none}
.tnm-drum.dr-sheet-mode .dr-app{overflow:visible!important}.tnm-drum.dr-sheet-mode .tnm-section-title{display:none!important}.tnm-drum.dr-sheet-mode .dr-sheet-head{display:flex!important;position:sticky!important;top:0!important;align-items:center;justify-content:space-between;z-index:600!important;background:#eaf0f4;color:#152b40;padding:3px 9px!important;min-height:33px}
.tnm-drum.dr-sheet-mode .dr-sheet-title{font:700 clamp(13px,1.6vw,18px)/1.25 system-ui;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.tnm-drum.dr-sheet-mode .dr-sheet-head-tools{display:flex;gap:5px;flex-shrink:0}
.tnm-drum.dr-sheet-mode .dr-sheet-head-tools button{border:1px solid #acbece;border-radius:6px;background:#f5fafc;color:#203f54;height:28px;min-width:28px;font-size:19px;cursor:pointer}
.tnm-drum.dr-sheet-mode .dr-toolbar{position:sticky!important;top:33px!important;z-index:590!important;background:#17273b!important;box-shadow:0 3px 4px #1c344322}
.tnm-drum.dr-sheet-mode.dr-menu-hidden .dr-toolbar{display:none!important}
.tnm-drum.dr-sheet-mode .dr-top{display:none!important}
.tnm-drum.dr-sheet-mode .dr-mixer-wrap{width:132px!important;padding:29px 6px 7px!important;border-radius:8px!important;background:#f0f7faf3!important;color:#234!important;transform:translate(calc(-100% + 27px),-50%)!important}
.tnm-drum.dr-sheet-mode.dr-mixer-open .dr-mixer-wrap{transform:translate(0,-50%)!important}
.tnm-drum.dr-sheet-mode .dr-mixer-collapse{top:3px!important;right:3px!important;height:23px!important;width:24px!important;transform:none!important;writing-mode:horizontal-tb!important;font-size:9px!important;padding:1px!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel{margin:0!important;flex-direction:column!important;align-items:stretch!important;gap:7px!important;color:#193b55!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel label{display:flex!important;flex-direction:column!important;align-items:center!important;font-size:10px!important;gap:4px!important;min-height:0!important;height:auto!important;background:transparent!important;color:#183649!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel label input{width:100%!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel output{font-size:10px!important}
.tnm-drum.dr-sheet-mode .dr-sheet-head-tools [data-act=exitfull]{font-weight:700}
.tnm-drum .dr-score-scroll .dr-engraved-score{cursor:crosshair}
@media(max-width:680px){.tnm-drum .dr-kit-layout{grid-template-columns:1fr;gap:3px}.tnm-drum .dr-kit-palette,.tnm-drum .dr-kit-presets{flex-direction:row;flex-wrap:wrap;justify-content:center;gap:4px}.tnm-drum .dr-kit-palette strong,.tnm-drum .dr-kit-presets strong{width:100%;text-align:left}.tnm-drum [data-kit-color]{min-height:28px;flex:1;font-size:10px}.tnm-drum [data-kit-color]::before{width:11px;height:11px}.tnm-drum [data-kit-sound]{min-height:30px;flex:1;font-size:10px}.tnm-drum.dr-sheet-mode .dr-toolbar{top:33px!important}}
`;

const CSS_V941=`
/* V9-41: style palette only in lesson mode, independent responsive stage */
.tnm-drum.dr-sheet-mode .dr-kit-layout,.tnm-drum.dr-sheet-mode .dr-top,
.tnm-drum.dr-sheet-mode .dr-scorebar strong{display:none!important}
.tnm-drum.dr-sheet-mode .dr-scorebar{display:none!important}
.tnm-drum .dr-kit-presets strong{text-transform:uppercase}
.tnm-drum.dr-sheet-mode .dr-sheet-head{position:sticky!important;top:0!important;z-index:1800!important}
.tnm-drum.dr-sheet-mode .dr-toolbar{position:sticky!important;top:33px!important;z-index:1790!important}
.tnm-drum.dr-sheet-mode .dr-mixer-wrap{width:156px!important;padding:29px 6px 12px!important;background:rgba(246,249,252,.96)!important;color:#111!important;box-shadow:0 3px 12px #0003!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel{display:flex!important;flex-direction:row!important;justify-content:space-evenly;align-items:stretch;min-height:174px;gap:2px!important}
.tnm-drum.dr-sheet-mode .dr-mixer-title{display:none!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel label{display:flex!important;flex:1;flex-direction:column!important;justify-content:space-between!important;align-items:center!important;gap:4px!important;color:#111!important;font-weight:650!important;font-size:10px!important;background:transparent!important;padding:0!important;margin:0!important;white-space:nowrap!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel .dr-volume-name{color:#111!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel label input[type=range]{writing-mode:vertical-lr!important;direction:rtl!important;appearance:slider-vertical!important;-webkit-appearance:slider-vertical!important;width:18px!important;height:106px!important;min-height:106px!important;margin:3px 0!important;touch-action:none!important}
.tnm-drum.dr-sheet-mode .dr-mixer-panel output{font-size:10px!important;color:#111!important}
.tnm-drum.dr-sheet-mode .dr-mixer-collapse{width:23px!important;height:26px!important;font-size:0!important;color:#111!important;background:transparent!important;border:0!important}
.tnm-drum.dr-sheet-mode .dr-mixer-collapse:after{content:'❯';font:700 14px system-ui;position:absolute;inset:0;display:grid;place-items:center}
.tnm-drum.dr-sheet-mode.dr-mixer-open .dr-mixer-collapse:after{content:'❮'}
.tnm-drum.dr-sheet-mode .dr-mixer-arrow{display:none!important}
.tnm-drum.dr-sheet-mode .dr-mixer-wrap{transform:translate(calc(-100% + 23px),-50%)!important}
.tnm-drum.dr-sheet-mode.dr-mixer-open .dr-mixer-wrap{transform:translate(0,-50%)!important}
.tnm-drum .dr-score-follow-line{width:6px!important;transition:none!important;will-change:left;box-shadow:0 0 0 1px #ffffff6b!important}
.tnm-drum.dr-drummer-on .dr-real-image,.tnm-drum.dr-drummer-on .dr-real-physics,.tnm-drum.dr-drummer-on .dr-real-controls{transform:scale(.9);transform-origin:50% 54%}
.tnm-drum .dr-player-figure{overflow:visible}
@media(max-width:680px){.tnm-drum .dr-kit-layout{grid-template-columns:1fr!important}.tnm-drum .dr-kit-palette,.tnm-drum .dr-kit-presets{gap:3px!important}}
`;

const CSS_V943=`
/* V9-43: notehead-based cursor and compact full-score chrome. */
.tnm-drum .dr-score-follow-line{width:12px!important;background:rgba(22,184,138,.35)!important;box-shadow:none!important;border:0!important}
.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{padding-top:15px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-score-label{margin-bottom:7px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-scorebar:empty{display:none!important}
.tnm-drum.dr-sheet-mode{padding:0!important;margin:0!important;inset:0!important}
.tnm-drum.dr-sheet-mode .dr-app{padding:0!important;margin:0!important;gap:0!important}
.tnm-drum.dr-sheet-mode .dr-sheet-head{top:0!important;margin:0!important;padding:1px 8px!important;min-height:30px!important;border:0!important}
.tnm-drum.dr-sheet-mode .dr-toolbar{top:30px!important;margin:0!important;padding-top:2px!important;padding-bottom:2px!important;box-shadow:none!important}
.tnm-drum.dr-sheet-mode .dr-score-scroll{margin:0!important}
.tnm-drum.dr-sheet-mode .dr-mixer-wrap{width:156px!important;transform:translate(calc(-100% + 24px),-50%)!important}
.tnm-drum.dr-sheet-mode:not(.dr-mixer-open) .dr-mixer-wrap{background:transparent!important;border-color:transparent!important;box-shadow:none!important}
.tnm-drum.dr-sheet-mode:not(.dr-mixer-open) .dr-mixer-collapse{width:23px!important;height:25px!important;background:#e7f0f7!important;border:1px solid #9cabbc!important;border-radius:4px!important;right:0!important}
.tnm-drum.dr-sheet-mode.dr-mixer-open .dr-mixer-wrap{transform:translate(0,-50%)!important}
`;
const CSS_V944=`
.tnm-drum .dr-score-follow-line{width:3px!important;min-height:0!important;max-height:74px!important;height:var(--dr-cursor-staff-height,64px)!important;background:rgba(20,171,99,.85)!important;box-shadow:none!important;transition:none!important}
.tnm-drum.dr-sheet-mode .dr-score-follow-line{max-height:74px!important}
`;

const CSS_V945=`
/* V9-45: compact single-line score, centered staff, staff-height cursor. */
.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{
  height:100px!important;min-height:100px!important;max-height:100px!important;
  padding:0 8px!important;box-sizing:border-box!important;overflow-y:hidden!important;
}
.tnm-drum:not(.dr-sheet-mode) .dr-score-label{font-size:10px!important;margin:0!important;padding:1px 0 0 8px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-engraved-score{margin-top:-15px!important}
.tnm-drum .dr-score-follow-line{
  width:6px!important;background:rgba(19,180,101,.52)!important;
  max-height:none!important;height:var(--dr-cursor-staff-height,50px)!important;
  border:0!important;box-shadow:none!important;border-radius:1px!important;
}
.tnm-drum.dr-sheet-mode .dr-score-follow-line{height:var(--dr-cursor-staff-height,50px)!important;max-height:none!important}
.tnm-drum .dr-stick-layer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;overflow:visible}
.tnm-drum.dr-drummer-on .dr-stick-layer{display:none}
`;
const CSS_V946_PATCH=`
/* Mobile lesson: kit + STYLE, score, controls, then mixer. Total score unchanged. */
@media (max-width:700px){
 .tnm-drum:not(.dr-sheet-mode) .dr-app{display:flex!important;flex-direction:column!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-sheet-head{order:0!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-top{order:1!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-kit-layout{order:2!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{order:3!important;
   height:152px!important;min-height:152px!important;max-height:152px!important;
   box-sizing:border-box!important;padding:3px 8px!important;margin:8px 0 4px!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-engraved-score{margin-top:13px!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-toolbar{order:4!important;margin-top:4px!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-mixer-wrap{order:5!important;margin-top:5px!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-mixer-title{display:none!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-scorebar{order:6!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-full-zoom{order:7!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-footer{order:8!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-beat-audio{order:9!important}
}
/* Desktop/tablet: center the staff in its score window without touching XML. */
@media (min-width:701px){
 .tnm-drum:not(.dr-sheet-mode) .dr-engraved-score{margin-top:4px!important}
}
`;
const CSS_V947=`
/* V9-47: Drum-only component isolation; never override generic player styles. */
.tnm-drum:not(.dr-sheet-mode) > .tnm-section-title{display:none!important}
.tnm-drum:not(.dr-sheet-mode) .dr-top{display:none!important}
.tnm-drum:not(.dr-sheet-mode) .dr-app{padding-top:5px!important}
/* Staff: enough top breathing room for upper stems; preserve notehead/beam scale. */
.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{
 height:128px!important;min-height:128px!important;max-height:128px!important;
 padding:3px 8px!important;overflow-y:hidden!important;
}
.tnm-drum:not(.dr-sheet-mode) .dr-score-label{padding-top:1px!important;margin:0!important}
.tnm-drum:not(.dr-sheet-mode) .dr-engraved-score{margin-top:18px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-stage{aspect-ratio:1672/1015!important}
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-title{font-weight:700!important}
/* Only the iPhone-sized layout is ordered vertically; iPad/PC keep original. */
@media(max-width:700px){
 .tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{
   height:161px!important;min-height:161px!important;max-height:161px!important;
   padding:4px 8px!important;margin:6px 0 4px!important;
 }
 .tnm-drum:not(.dr-sheet-mode) .dr-engraved-score{margin-top:23px!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-stage{aspect-ratio:1672/1005!important}
}
`;
const CSS_V948=`
/* V9-48: Lesson-only centering and compact title. Total score is untouched. */
.tnm-drum:not(.dr-sheet-mode) .dr-engraved-score{
 margin-top:0!important;
}
.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{
 position:relative!important;
}
.tnm-drum:not(.dr-sheet-mode) .tnm-section-title{
 min-height:0!important;height:0!important;margin:0!important;padding:0!important;
 overflow:hidden!important;border:0!important;
}
.tnm-drum:not(.dr-sheet-mode) .dr-sheet-head{
 min-height:0!important;padding:0!important;margin:0!important;
}
`;

const CSS_DRUM_NEXT=`
/* Scoped to the ordinary Drum lesson; full score keeps its established layout. */
.tnm-drum:not(.dr-sheet-mode) .dr-app{display:flex!important;flex-direction:column!important;gap:5px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-kit-layout{order:10!important}
.tnm-drum:not(.dr-sheet-mode) .dr-scorebar{order:20!important}
.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{order:21!important}
.tnm-drum:not(.dr-sheet-mode) .dr-toolbar{order:30!important}
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-wrap{order:40!important}
.tnm-drum:not(.dr-sheet-mode) .dr-footer{order:50!important}
.tnm-drum:not(.dr-sheet-mode) .dr-beat-audio{order:60!important}
.tnm-drum:not(.dr-sheet-mode) .dr-top{order:0!important}
.tnm-drum:not(.dr-sheet-mode) .dr-sheet-head{order:0!important}
/* Active = persistent controls; button feedback on press remains temporary. */
.tnm-drum .dr-toolbar [aria-pressed="true"],
.tnm-drum .dr-toolbar button.on,
.tnm-drum .dr-toolbar label:has(input:checked),
.tnm-drum .dr-toolbar button[data-act="play"].dr-is-playing{
 background:#1675a9!important;border-color:#6bd5ff!important;color:#fff!important;
 box-shadow:inset 0 0 0 1px #a5e4ff,0 0 12px rgba(47,174,246,.23)!important;
}
.tnm-drum .dr-toolbar button:active,.tnm-drum .dr-toolbar label:active{
 background:#2476a8!important;color:white!important;transform:translateY(1px);
}
.tnm-drum [data-kit-color],.tnm-drum [data-kit-sound]{
 transition:background .17s ease,border-color .17s ease,box-shadow .17s ease,transform .17s ease!important;
}
.tnm-drum [data-kit-color]:hover,.tnm-drum [data-kit-sound]:hover{
 transform:translateY(-2px);border-color:#b0e4ff!important;
}
.tnm-drum [data-kit-color][aria-pressed="true"],.tnm-drum [data-kit-sound][aria-pressed="true"]{
 background:linear-gradient(135deg,#235e92,#2386b7)!important;border-color:#87dfff!important;
 box-shadow:0 0 0 2px #59b9e066,0 2px 12px #2fb9fa33!important;
}
.tnm-drum [data-kit-color][aria-pressed="true"]::before{box-shadow:0 0 0 2px #fff8,0 0 9px var(--sw)}
@media(prefers-reduced-motion:reduce){.tnm-drum [data-kit-color],.tnm-drum [data-kit-sound]{transition:none!important}}
`;

const CSS_V950=`
/* V9-50: only the lesson view changes; full score stays as shipped. */
.tnm-drum:not(.dr-sheet-mode) .dr-scorebar{justify-content:flex-end!important;text-align:right!important}
.tnm-drum:not(.dr-sheet-mode) .dr-stats{margin-left:auto!important;text-align:right!important}
.tnm-drum:not(.dr-sheet-mode) .dr-position-indicator{
 order:22!important;display:block!important;align-self:flex-start!important;
 margin:-5px 0 0 4px!important;padding:0!important;
 color:#b6d6f0!important;font:600 12px/1.4 system-ui,sans-serif!important;
}
.tnm-drum:not(.dr-sheet-mode) .dr-footer{display:none!important}
.tnm-drum.dr-sheet-mode .dr-position-indicator{display:none!important}
`;

const CSS_V951=`
/* V9-51: Lesson-only responsive mixer, compact controls and a little more air around the kit. */
.tnm-drum:not(.dr-sheet-mode) .dr-real-kit{transform:scale(.91)!important;transform-origin:50% 50%!important}
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel{display:flex!important;flex-wrap:wrap!important;gap:7px 10px!important;align-items:center!important;width:100%!important;justify-content:space-between!important}
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel label{
  display:grid!important;grid-template-columns:max-content minmax(55px,1fr) max-content!important;
  gap:5px!important;align-items:center!important;flex:1 1 205px!important;
  min-width:0!important;margin:0!important;padding:0!important;
}
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel label input[type=range]{width:100%!important;min-width:45px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel output{white-space:nowrap!important}
@media(max-width:1100px){.tnm-drum:not(.dr-sheet-mode) .dr-mixer-title{display:none!important}}
@media (max-width:740px), (max-height:510px) and (pointer:coarse), (min-width:741px) and (max-width:1100px) and (orientation:portrait){
  .tnm-drum:not(.dr-sheet-mode) .dr-toolbar .dr-mini-glyph{display:none!important}
  .tnm-drum:not(.dr-sheet-mode) .dr-toolbar{gap:4px!important}
  .tnm-drum:not(.dr-sheet-mode) .dr-toolbar>button,.tnm-drum:not(.dr-sheet-mode) .dr-toolbar>label{padding:5px 7px!important}
}
@media(min-width:650px) and (max-width:1100px){
  .tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel label{flex:1 1 27%!important;font-size:11px!important}
  .tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel{flex-wrap:nowrap!important;gap:5px!important}
  .tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel label{grid-template-columns:max-content minmax(43px,1fr) max-content!important;gap:3px!important}
}
@media(max-width:540px){
  .tnm-drum:not(.dr-sheet-mode) .dr-mixer-panel label{flex:1 1 100%!important}
  .tnm-drum:not(.dr-sheet-mode) .dr-real-kit{transform:scale(.89)!important}
}
`;
const CSS_V952=`
/* V9-52: Only the ordinary Drum lesson changes. Full score is untouched. */
.tnm-drum:not(.dr-sheet-mode) .dr-toolbar{justify-content:center!important;align-content:center!important}
.tnm-drum:not(.dr-sheet-mode) .dr-score-region{order:21!important;position:relative!important;min-width:0;width:100%}
.tnm-drum:not(.dr-sheet-mode) .dr-score-region .dr-score-scroll{width:100%!important;box-sizing:border-box!important}
.tnm-drum:not(.dr-sheet-mode) .dr-score-region .dr-position-indicator{
 position:absolute!important;left:11px!important;bottom:4px!important;z-index:50!important;
 margin:0!important;padding:0!important;display:block!important;
 background:transparent!important;color:#586d80!important;
 font:400 11px/1.2 system-ui,sans-serif!important;pointer-events:none!important;
}
.tnm-drum:not(.dr-sheet-mode) .dr-app{padding-top:5px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-top{min-height:0!important;padding-top:0!important;padding-bottom:0!important;margin:0!important}
.tnm-drum:not(.dr-sheet-mode) .tnm-section-title{min-height:0!important;padding:2px 4px!important;margin:0!important;line-height:1.15!important}
.tnm-drum.dr-sheet-mode .dr-score-region{display:contents!important}
`;
const CSS_V953=`
/* V9-53: compact the parent title only when displaying the Drum lesson. */
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220{
 padding-top:1px!important;padding-bottom:5px!important;margin-bottom:2px!important;min-height:0!important;
}
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 h2{
 margin-top:2px!important;margin-bottom:3px!important;line-height:1.15!important;
}
#tnm-lesson:has(.tnm-drum) > .tnm-v2-modules > .tnm-drum{
 margin-top:5px!important;
}
`;

const CSS_V954=`
/* V9-54: cursor twice as wide but transparent. Both score modes share the same position. */
.tnm-drum .dr-score-follow-line{
 width:12px!important;background:rgba(16,177,96,.42)!important;
 box-shadow:none!important;opacity:1!important;border:0!important;
}
/* Allow scroll gestures within the active Drum lesson, do not chain to admin behind it. */
.tnm-drum,.tnm-drum .dr-app,.tnm-drum .dr-score-scroll{
 overscroll-behavior:contain!important;
}
.tnm-drum .dr-app{touch-action:pan-y!important}
.tnm-drum .dr-score-scroll{touch-action:pan-x pan-y!important}
`;
const CSS_V955=`
/* V9-55: centered, clearly visible translucent playhead over the engraved glyph. */
.tnm-drum .dr-score-follow-line{
 width:15px!important;min-width:15px!important;max-width:15px!important;
 transform:translateX(-50%)!important;
 background:rgba(16,177,96,.35)!important;box-shadow:none!important;
 border:0!important;opacity:1!important;pointer-events:none!important;
}
`;

const CSS_V958=`
/* V9-58: Only the normal drum lesson uses the shared module order. */
.tnm-drum:not(.dr-sheet-mode) .dr-app{display:flex!important;flex-direction:column!important;gap:5px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-sheet-head{order:0!important}
.tnm-drum:not(.dr-sheet-mode) .dr-top{order:0!important}
.tnm-drum:not(.dr-sheet-mode) .dr-mixer-wrap{order:1!important;margin-top:0!important}
.tnm-drum:not(.dr-sheet-mode) .dr-toolbar{order:2!important;margin-top:0!important;padding-top:5px!important;padding-bottom:5px!important}
.tnm-drum:not(.dr-sheet-mode) .dr-kit-layout{order:3!important}
.tnm-drum:not(.dr-sheet-mode) .dr-scorebar{order:4!important}
.tnm-drum:not(.dr-sheet-mode) .dr-score-region{order:5!important;width:100%!important}
.tnm-drum:not(.dr-sheet-mode) .dr-score-scroll{order:5!important}
.tnm-drum:not(.dr-sheet-mode) .dr-position-indicator{order:6!important}
.tnm-drum:not(.dr-sheet-mode) .dr-footer{order:7!important}
.tnm-drum:not(.dr-sheet-mode) .dr-full-zoom{order:8!important}
/* Preserve the 15px translucent cursor, and keep full-score styles unchanged. */
`;
const CSS_V959=`
/* Keep a small gap between the lesson title and the Drum mixer, only in normal view. */
#tnm-lesson:has(.tnm-drum:not(.dr-sheet-mode)) > .tnm-lesson-head-v220{margin-bottom:7px!important;padding-bottom:4px!important}
#tnm-lesson:has(.tnm-drum:not(.dr-sheet-mode)) > .tnm-v2-modules > .tnm-drum{margin-top:7px!important}
`;

const CSS_V960=`
/* V9-60 Drum: no global admin/module changes. */
.tnm-drum:not(.dr-practice-on) .dr-stats{visibility:hidden!important}
.tnm-drum.dr-practice-on .dr-stats{visibility:visible!important}
/* Capture mobile lesson within its own modal, not the admin page beneath it. */
@media (pointer:coarse){
 #tnm-modal.show:has(.tnm-drum){position:fixed!important;inset:0!important;z-index:2147480000!important;overflow-y:auto!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important}
 #tnm-modal.show:has(.tnm-drum) #tnm-lesson{overscroll-behavior:contain!important;touch-action:pan-y!important}
 .tnm-drum:not(.dr-sheet-mode) .dr-app{overscroll-behavior:contain!important}
 .tnm-drum .dr-toolbar [data-act='metro'],.tnm-drum .dr-toolbar [data-act='beat']{cursor:pointer}
}
/* iPhone only: compact controls and keep user-adjustable mixer on demand. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-kit-palette,
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-kit-presets{display:none!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-kit-layout{display:block!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-stage{width:100%!important}
.tnm-drum.dr-iphone .dr-toolbar label:has(input[data-act='metro']),
.tnm-drum.dr-iphone .dr-toolbar label:has(input[data-act='beat']){display:flex!important;align-items:center!important;justify-content:center!important}
.tnm-drum.dr-iphone .dr-toolbar input[data-act='metro'],
.tnm-drum.dr-iphone .dr-toolbar input[data-act='beat']{position:absolute!important;opacity:0!important;width:1px!important;height:1px!important;pointer-events:none!important}
.tnm-drum.dr-iphone .dr-toolbar label:has(input:checked){background:#217eab!important;border-color:#64caff!important;color:#fff!important;box-shadow:0 0 0 1px #68caff66 inset!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-collapse{display:flex!important;width:100%!important;height:30px!important;position:static!important;transform:none!important;writing-mode:horizontal-tb!important;justify-content:space-between!important;align-items:center!important;padding:4px 9px!important;border-radius:6px!important;background:#243e59!important;color:#fff!important;font:600 12px system-ui!important;border:1px solid #55718b!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-collapse .dr-mixer-arrow{display:inline!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-wrap{position:relative!important;transform:none!important;padding:5px!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode):not(.dr-mobile-mixer-open) .dr-mixer-panel{display:none!important}
.tnm-drum.dr-iphone.dr-mobile-mixer-open:not(.dr-sheet-mode) .dr-mixer-panel{display:flex!important;flex-direction:column!important;gap:8px!important;padding:7px 3px!important}
.tnm-drum.dr-iphone.dr-mobile-mixer-open:not(.dr-sheet-mode) .dr-mixer-panel label{width:100%!important;flex:1 1 100%!important}
.tnm-drum.dr-iphone.dr-sheet-mode .dr-mixer-wrap{display:block!important}
`;
const CSS_V961=`
/* V9-61: overrides live only within the Drum lesson; desktop layout unchanged. */
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-progress{display:none!important}
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info{display:flex!important;flex-flow:row wrap!important;align-items:baseline!important;justify-content:center!important;column-gap:12px!important;row-gap:2px!important;width:100%!important}
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info > .tnm-lesson-no{display:inline-block!important;flex:0 0 auto!important;margin:0!important;white-space:nowrap!important}
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info > h2{flex:0 1 auto!important;width:auto!important;margin:0!important;min-width:0!important}
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info > .tnm-lesson-summary{flex-basis:100%!important}
/* Tempo: keep the same enclosing control, move reset link up close to the slider. */
.tnm-drum .dr-toolbar .dr-tempo-group{position:relative!important}
.tnm-drum .dr-tempo-group > button[data-act='tempo-default']{top:29px!important;line-height:14px!important;min-height:14px!important;margin:0!important;padding:0!important}
/* Mobile only. Browser-owned navigation bar still depends on OS and browser. */
@media (pointer:coarse){
 html:has(#tnm-modal.show .tnm-drum),body:has(#tnm-modal.show .tnm-drum){overscroll-behavior:none!important}
 #tnm-modal.show:has(.tnm-drum){position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;max-height:100dvh!important;overflow:auto!important;padding:0!important;margin:0!important;z-index:2147480000!important;overscroll-behavior:contain!important}
 #tnm-modal.show:has(.tnm-drum) #tnm-lesson{width:100%!important;max-width:none!important;min-height:100dvh!important;box-sizing:border-box!important}
 #tnm-modal.show:has(.tnm-drum) .tnm-drum.dr-sheet-mode{height:100dvh!important;max-height:100dvh!important}
}
/* iPhone only: left-side mixer drawer in the lesson, like the Full Score mixer. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-wrap{
 position:fixed!important;left:0!important;right:auto!important;top:50dvh!important;
 width:min(236px,82vw)!important;max-width:82vw!important;margin:0!important;
 padding:31px 7px 8px!important;z-index:2147480100!important;overflow:visible!important;
 transform:translate(calc(-100% + 28px),-50%)!important;
 transition:transform .2s ease!important;box-shadow:0 4px 15px #0003!important;
 background:#eaf2f9!important;border:1px solid #98b0c4!important;border-radius:0 8px 8px 0!important;
}
.tnm-drum.dr-iphone.dr-mobile-mixer-open:not(.dr-sheet-mode) .dr-mixer-wrap{transform:translate(0,-50%)!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-collapse{
 position:absolute!important;top:3px!important;right:0!important;left:auto!important;
 display:grid!important;place-items:center!important;width:27px!important;height:29px!important;
 border-radius:4px!important;padding:0!important;font-size:0!important;
 color:#1b415e!important;background:#e6f2fb!important;border:1px solid #879fb4!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-collapse::after{content:'❯'!important;font:700 14px/1 system-ui!important;display:block!important}
.tnm-drum.dr-iphone.dr-mobile-mixer-open:not(.dr-sheet-mode) .dr-mixer-collapse::after{content:'❮'!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-collapse .dr-mixer-arrow{display:none!important}
.tnm-drum.dr-iphone.dr-mobile-mixer-open:not(.dr-sheet-mode) .dr-mixer-panel{width:100%!important;box-sizing:border-box!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-panel label{color:#152f45!important}
/* Compact symbolic metronome and beat on iPhone, preserving native checkbox state. */
.tnm-drum.dr-iphone .dr-toolbar label:has(input[data-act='metro']),
.tnm-drum.dr-iphone .dr-toolbar label:has(input[data-act='beat']){
 position:relative!important;min-width:35px!important;width:35px!important;max-width:35px!important;
 padding:4px!important;font-size:0!important;line-height:1!important;
}
.tnm-drum.dr-iphone .dr-toolbar label:has(input[data-act='metro'])::after{content:'♩'!important;font:700 20px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar label:has(input[data-act='beat'])::after{content:'♫'!important;font:700 20px/1 system-ui!important}
`;
const CSS_V962=`
/* V9-62: Drum-only lesson head, Tempo and touch controls. */
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info{
  position:relative!important;width:100%!important;min-height:30px!important;
  display:flex!important;align-items:center!important;justify-content:center!important;
  padding-inline:77px!important;box-sizing:border-box!important;
}
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info > .tnm-lesson-no{
  position:absolute!important;left:0!important;top:50%!important;transform:translateY(-50%)!important;
  flex:none!important;margin:0!important;white-space:nowrap!important;
}
#tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info > h2{
  margin:0 auto!important;text-align:center!important;min-width:0!important;max-width:100%!important;
}
/* Keep original 36px Tempo frame; move range/label upwards to make room for the reset text. */
.tnm-drum .dr-toolbar .dr-tempo-group{height:36px!important;min-height:36px!important;box-sizing:border-box!important;overflow:hidden!important;padding-top:3px!important;padding-bottom:3px!important;align-items:flex-start!important}
.tnm-drum .dr-tempo-group > span,
.tnm-drum .dr-tempo-group > input[data-act='bpm'],
.tnm-drum .dr-tempo-group > .dr-bpm{transform:translateY(-1px)!important;align-self:flex-start!important;line-height:15px!important}
.tnm-drum .dr-tempo-group > input[data-act='bpm']{margin-top:1px!important}
.tnm-drum .dr-tempo-group > button[data-act='tempo-default']{
  position:absolute!important;top:21px!important;bottom:auto!important;left:4px!important;right:4px!important;
  height:12px!important;min-height:0!important;max-height:12px!important;
  line-height:12px!important;font-size:10px!important;padding:0!important;margin:0!important;
  text-align:center!important;white-space:nowrap!important;
}
/* iPhone only; one size for the eight first transport/loop/timing controls. */
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='reset'],
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='play'],
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='back'],
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='forward'],
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='set-a'],
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='set-b'],
.tnm-drum.dr-iphone .dr-toolbar > label:has(input[data-act='metro']),
.tnm-drum.dr-iphone .dr-toolbar > label:has(input[data-act='beat']){
  display:inline-flex!important;align-items:center!important;justify-content:center!important;
  flex:0 0 42px!important;width:42px!important;max-width:42px!important;min-width:42px!important;
  height:42px!important;min-height:42px!important;max-height:42px!important;
  padding:0!important;margin:0!important;box-sizing:border-box!important;
  position:relative!important;font-size:0!important;line-height:1!important;touch-action:manipulation!important;
}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='reset']::after{content:'↺';font:600 25px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='play']::after{content:'▶';font:600 22px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='play'].dr-is-playing::after{content:'⏸';font:700 24px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='back']::after{content:'◀';font:600 22px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='forward']::after{content:'▶';font:600 22px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='set-a']::after{content:'A';font:600 20px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='set-b']::after{content:'B';font:600 20px/1 system-ui!important}
.tnm-drum.dr-iphone .dr-toolbar > label:has(input[data-act='metro'])::after{
  content:''!important;display:block!important;width:25px!important;height:25px!important;
  background-image:url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%221.75%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M9.2%203.2h5.6l5.1%2017.4H4.1L9.2%203.2Z%22%2F%3E%3Cpath%20d%3D%22m12.3%205.4%203.2%2010.2%22%2F%3E%3Cpath%20d%3D%22m13.5%2010.8%205.8-4.2%22%2F%3E%3Ccircle%20cx%3D%2215.3%22%20cy%3D%229.5%22%20r%3D%221%22%20fill%3D%22white%22%20stroke%3D%22none%22%2F%3E%3Cpath%20d%3D%22M6.5%2020.6h11%22%2F%3E%3C%2Fsvg%3E')!important;background-size:contain!important;background-position:center!important;background-repeat:no-repeat!important;
}
.tnm-drum.dr-iphone .dr-toolbar > label:has(input[data-act='beat'])::after{content:'♫'!important;font:700 23px/1 system-ui!important}
/* Other function buttons keep the exact same 42px height on iPhone. */
.tnm-drum.dr-iphone .dr-toolbar > button:not([data-act='tempo-default']),
.tnm-drum.dr-iphone .dr-toolbar > label{height:42px!important;min-height:42px!important;box-sizing:border-box!important}
/* Do not let earlier font rules revive text or hide our standardized symbols. */
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='reset'] .dr-mini-glyph,
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='play'] .dr-mini-glyph,
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='back'] .dr-mini-glyph,
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='forward'] .dr-mini-glyph{display:none!important}
@media(max-width:520px){
 #tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info{padding-inline:59px!important}
 #tnm-lesson:has(.tnm-drum) > .tnm-lesson-head-v220 .tnm-lesson-info > .tnm-lesson-no{font-size:10px!important}
}
`;
const CSS_V963=`
/* V9-64 – refined iPhone transport icons and more compact lower controls; desktop/iPad unchanged. */
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='back']::after,
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='forward']::after{
 content:''!important;display:block!important;width:24px!important;height:24px!important;
 background-size:contain!important;background-repeat:no-repeat!important;background-position:center!important;
}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='back']::after{
 background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect x='8' y='12' width='5' height='40' rx='2.5' fill='white'/%3E%3Cpath d='M37 16a3 3 0 0 1 4.8 2.4v27.2A3 3 0 0 1 37 48L19 34.6a3 3 0 0 1 0-4.8L37 16Z' fill='white'/%3E%3Cpath d='M57 16a3 3 0 0 1 4.8 2.4v27.2A3 3 0 0 1 57 48L39 34.6a3 3 0 0 1 0-4.8L57 16Z' fill='white'/%3E%3C/svg%3E")!important;
}
.tnm-drum.dr-iphone .dr-toolbar > button[data-act='forward']::after{
 background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M24 16a3 3 0 0 0-4.8 2.4v27.2A3 3 0 0 0 24 48l18-13.4a3 3 0 0 0 0-4.8L24 16Z' fill='white'/%3E%3Cpath d='M44 16a3 3 0 0 0-4.8 2.4v27.2A3 3 0 0 0 44 48l18-13.4a3 3 0 0 0 0-4.8L44 16Z' transform='translate(-17 0)' fill='white'/%3E%3Crect x='51' y='12' width='5' height='40' rx='2.5' fill='white'/%3E%3C/svg%3E")!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar{
 column-gap:4px!important;row-gap:5px!important;
}
/* The final four items stay on one neat row and leave room for the tempo slider. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > .dr-tempo-group{
 height:40px!important;min-height:40px!important;max-height:40px!important;
 box-sizing:border-box!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{
 flex:0 0 auto!important;min-width:0!important;max-width:none!important;
 padding:0 6px!important;font-size:10px!important;line-height:1.05!important;white-space:nowrap!important;
 border-radius:8px!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map']{width:66px!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice']{width:68px!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{width:66px!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > .dr-tempo-group{
 flex:0 0 112px!important;width:112px!important;min-width:0!important;max-width:112px!important;
 padding:2px 5px!important;gap:3px!important;overflow:hidden!important;border-radius:8px!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > span{font-size:10px!important;line-height:13px!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > input[data-act='bpm']{
 width:42px!important;min-width:32px!important;flex:1 1 42px!important;margin:0!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > .dr-bpm{
 font-size:9px!important;line-height:13px!important;white-space:nowrap!important;flex:0 0 auto!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > button[data-act='tempo-default']{
 font-size:9px!important;top:23px!important;left:2px!important;right:2px!important;
}
@media(max-width:380px){
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map']{width:58px!important}
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice']{width:58px!important}
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{width:58px!important}
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > .dr-tempo-group{flex-basis:100px!important;width:100px!important;max-width:100px!important}
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map'],
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice'],
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{font-size:9px!important;padding:0 3px!important}
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar{column-gap:3px!important}
}
`;
const CSS_V966=`
/* iPhone V9-66: fix only the Next arrow, tempo width, and phone viewport. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='forward']::after{
  content:''!important;width:25px!important;height:25px!important;display:block!important;
  background-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cpath%20d%3D%22M5%2015%20Q2%2013%202%2018%20V46%20Q2%2051%206%2049%20L25%2035%20Q29%2032%2025%2029%20Z%22%20fill%3D%22white%22%2F%3E%3Cpath%20d%3D%22M26%2015%20Q23%2013%2023%2018%20V46%20Q23%2051%2027%2049%20L46%2035%20Q50%2032%2046%2029%20Z%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%2254%22%20y%3D%2212%22%20width%3D%226%22%20height%3D%2240%22%20rx%3D%223%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E")!important;
  background-position:center!important;background-size:contain!important;background-repeat:no-repeat!important;
  padding:0!important;letter-spacing:normal!important;
}
/* The 4 lower controls form one row while the tempo slider gets priority. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{
  flex:0 0 61px!important;width:61px!important;min-width:0!important;max-width:61px!important;
  padding:0 3px!important;height:40px!important;min-height:40px!important;
  font-size:10px!important;box-sizing:border-box!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > .dr-tempo-group{
  flex:0 0 150px!important;width:150px!important;min-width:150px!important;max-width:150px!important;
  height:40px!important;min-height:40px!important;max-height:40px!important;
  box-sizing:border-box!important;padding:2px 5px!important;
  display:grid!important;grid-template-columns:31px minmax(42px,1fr) 38px!important;
  grid-template-rows:17px 16px!important;column-gap:3px!important;row-gap:1px!important;
  align-items:center!important;overflow:hidden!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > span{
  grid-column:1!important;grid-row:1!important;white-space:nowrap!important;
  font-size:9px!important;line-height:15px!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > input[data-act='bpm']{
  grid-column:2!important;grid-row:1!important;width:100%!important;min-width:42px!important;
  max-width:none!important;flex:none!important;margin:0!important;padding:0!important;
  justify-self:stretch!important;display:block!important;visibility:visible!important;opacity:1!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > .dr-bpm{
  grid-column:3!important;grid-row:1!important;font-size:9px!important;
  line-height:15px!important;justify-self:end!important;white-space:nowrap!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > button[data-act='tempo-default']{
  grid-column:1/-1!important;grid-row:2!important;position:static!important;
  transform:none!important;font-size:9px!important;line-height:13px!important;
  height:14px!important;min-height:0!important;max-height:14px!important;
  padding:0!important;margin:0!important;text-align:center!important;
}
@media(max-width:380px){
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map'],
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice'],
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{
  flex-basis:53px!important;width:53px!important;max-width:53px!important;font-size:9px!important;
 }
 .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > .dr-tempo-group{
  flex-basis:137px!important;width:137px!important;min-width:137px!important;max-width:137px!important;
  grid-template-columns:30px minmax(38px,1fr) 35px!important;
 }
}
@media(pointer:coarse){
 #tnm-modal.show:has(.tnm-drum){height:100dvh!important;max-height:100dvh!important;inset:0!important;}
 #tnm-modal.show:has(.tnm-drum) #tnm-lesson{min-height:100dvh!important;}
}
`;
const CSS_V967=`
/* V9-67: iPhone lesson-only grid. Eight equal transport buttons, second row:
   Drum Map | Practice | flexible Tempo | Full score. Preserve audio/control logic. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar{
 display:grid!important;grid-template-columns:repeat(16,minmax(0,1fr))!important;
 grid-auto-flow:row!important;justify-content:stretch!important;justify-items:stretch!important;
 align-items:stretch!important;column-gap:4px!important;row-gap:5px!important;
 width:100%!important;min-width:0!important;box-sizing:border-box!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='reset'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='play'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='back'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='forward'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='set-a'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='set-b'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > label:has(input[data-act='metro']),
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > label:has(input[data-act='beat']){
 grid-column:span 2!important;flex:none!important;justify-self:stretch!important;
 width:100%!important;min-width:0!important;max-width:none!important;
 height:40px!important;min-height:40px!important;max-height:40px!important;
 box-sizing:border-box!important;padding:0!important;margin:0!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice'],
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{
 flex:none!important;width:100%!important;min-width:0!important;max-width:none!important;
 height:40px!important;min-height:40px!important;max-height:40px!important;
 font-size:10px!important;line-height:1.05!important;padding:0 2px!important;margin:0!important;
 box-sizing:border-box!important;white-space:nowrap!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='drum-map']{grid-column:span 3!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='practice']{grid-column:span 3!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{grid-column:span 3!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > .dr-tempo-group{
 grid-column:span 7!important;flex:none!important;width:100%!important;
 min-width:0!important;max-width:none!important;
 height:40px!important;min-height:40px!important;max-height:40px!important;
 padding:2px 4px!important;margin:0!important;box-sizing:border-box!important;
 grid-template-columns:31px minmax(0,1fr) 38px!important;
 grid-template-rows:17px 16px!important;gap:1px 3px!important;
 display:grid!important;overflow:hidden!important;
}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > input[data-act='bpm']{
 width:100%!important;min-width:0!important;max-width:none!important;
 display:block!important;visibility:visible!important;opacity:1!important;
 grid-column:2!important;grid-row:1!important;
 appearance:auto!important;-webkit-appearance:auto!important;
 touch-action:pan-x!important;pointer-events:auto!important;
}
/* iPhone landscape: lesson modal itself is the scroll container, not the admin below. */
@media (orientation:landscape) and (max-height:600px){
  #tnm-modal.show:has(.tnm-drum.dr-iphone){
   position:fixed!important;inset:0!important;height:100dvh!important;max-height:100dvh!important;
   width:100vw!important;overflow-x:hidden!important;overflow-y:auto!important;
   -webkit-overflow-scrolling:touch!important;overscroll-behavior:contain!important;
   touch-action:pan-y!important;padding:0!important;margin:0!important;
   z-index:2147480000!important;
  }
  #tnm-modal.show:has(.tnm-drum.dr-iphone) #tnm-lesson{
   position:relative!important;height:auto!important;min-height:100dvh!important;
   max-height:none!important;overflow:visible!important;width:100%!important;
   max-width:100%!important;margin:0!important;box-sizing:border-box!important;
  }
  .tnm-drum.dr-iphone:not(.dr-sheet-mode),
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-app{
   height:auto!important;min-height:0!important;max-height:none!important;
   overflow:visible!important;box-sizing:border-box!important;
  }
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-kit-layout,
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-score-region{
   display:block!important;position:relative!important;min-width:0!important;
   width:100%!important;visibility:visible!important;
  }
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-stage{
   display:flex!important;visibility:visible!important;
   height:clamp(195px,56dvh,255px)!important;min-height:195px!important;
   max-height:255px!important;aspect-ratio:auto!important;
   overflow:hidden!important;
  }
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-real-kit{
   max-height:100%!important;width:min(100%,510px)!important;
   aspect-ratio:1672/941!important;
  }
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-score-region .dr-score-scroll{
   display:block!important;visibility:visible!important;
   height:144px!important;min-height:144px!important;max-height:144px!important;
   overflow-x:auto!important;overflow-y:hidden!important;
   touch-action:pan-x!important;-webkit-overflow-scrolling:touch!important;
  }
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar{
   position:relative!important;top:auto!important;overflow:visible!important;
   max-height:none!important;
  }
  .tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-mixer-wrap{
   position:fixed!important;top:50dvh!important;
  }
}
`;
const CSS_V968=`
/* V9-68: iPad lesson transport controls use the same recognizable symbols as iPhone.
   Scoped to iPad and normal lesson, never to the full-score interface or other modules. */
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='reset'],
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='play'],
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='back'],
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='forward'],
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='set-a'],
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='set-b'],
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='metro']),
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='beat']){
 width:44px!important;min-width:44px!important;max-width:44px!important;
 height:44px!important;min-height:44px!important;max-height:44px!important;
 padding:0!important;margin:0!important;flex:0 0 44px!important;
 position:relative!important;display:inline-flex!important;align-items:center!important;
 justify-content:center!important;box-sizing:border-box!important;
 font-size:0!important;line-height:1!important;touch-action:manipulation!important;
}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='reset'] .dr-mini-glyph,
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='play'] .dr-mini-glyph,
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='back'] .dr-mini-glyph,
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='forward'] .dr-mini-glyph{display:none!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='reset']::after{content:'↺';font:600 26px/1 system-ui!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='play']::after{content:'▶';font:600 22px/1 system-ui!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='play'].dr-is-playing::after{content:'⏸';font:700 24px/1 system-ui!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='set-a']::after{content:'A';font:600 20px/1 system-ui!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='set-b']::after{content:'B';font:600 20px/1 system-ui!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='back']::after,
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='forward']::after{
 content:''!important;display:block!important;width:29px!important;height:29px!important;
 background-repeat:no-repeat!important;background-size:contain!important;background-position:center!important;
}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='back']::after{background-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Crect%20x%3D%225%22%20y%3D%2213%22%20width%3D%226%22%20height%3D%2238%22%20rx%3D%223%22%20fill%3D%22white%22%2F%3E%3Cpath%20d%3D%22M35%2016L15%2031a2%202%200%200%200%200%203l20%2015c3%202%205%200%205-3V19c0-3-2-5-5-3Z%22%20fill%3D%22white%22%2F%3E%3Cpath%20d%3D%22M58%2016L38%2031a2%202%200%200%200%200%203l20%2015c3%202%205%200%205-3V19c0-3-2-5-5-3Z%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E")!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > button[data-act='forward']::after{background-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cpath%20d%3D%22M5%2016L25%2031a2%202%200%200%201%200%203L5%2049c-3%202-5%200-5-3V19c0-3%202-5%205-3Z%22%20transform%3D%22translate%285%200%29%22%20fill%3D%22white%22%2F%3E%3Cpath%20d%3D%22M28%2016L48%2031a2%202%200%200%201%200%203L28%2049c-3%202-5%200-5-3V19c0-3%202-5%205-3Z%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%2255%22%20y%3D%2213%22%20width%3D%226%22%20height%3D%2238%22%20rx%3D%223%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E")!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='metro']),
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='beat']){cursor:pointer!important;gap:0!important}
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='metro']) input,
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='beat']) input{
 position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;
 pointer-events:none!important;
}
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='metro'])::after{
 content:''!important;display:block!important;width:27px!important;height:27px!important;
 background-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22M12%204h8l8%2025H4L12%204Z%22%2F%3E%3Cpath%20d%3D%22M16%207l4%2017M19%2016l8-7%22%2F%3E%3Ccircle%20cx%3D%2219.5%22%20cy%3D%2215.5%22%20r%3D%221.7%22%20fill%3D%22white%22%20stroke%3D%22none%22%2F%3E%3Cpath%20d%3D%22M8%2029h16%22%2F%3E%3C%2Fsvg%3E")!important;background-repeat:no-repeat!important;
 background-size:contain!important;background-position:center!important;
}
.tnm-drum:not(.dr-iphone) .dr-toolbar > label:has(input[data-act='beat'])::after{
 content:'♫'!important;font:700 25px/1 system-ui!important;
}
`;
const CSS_V969=`
/* V9-69: standard icon family on desktop, tablet, phone, in lesson and total score. */
/* Make PC/laptop action icons visible next to their text. */
@media(pointer:fine){
 .tnm-drum .dr-toolbar > button[data-act='drum-map'] .dr-mini-glyph,
 .tnm-drum .dr-toolbar > button[data-act='practice'] .dr-mini-glyph,
 .tnm-drum .dr-toolbar > button[data-act='fullscore'] .dr-mini-glyph{
  display:inline!important;font-size:15px!important;line-height:1!important;margin-right:5px!important;
 }
 .tnm-drum .dr-toolbar > button[data-act='drum-map'],
 .tnm-drum .dr-toolbar > button[data-act='practice'],
 .tnm-drum .dr-toolbar > button[data-act='fullscore']{
  display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:2px!important;
  white-space:nowrap!important;
 }
}
/* Keep final tool order consistent even if old CSS adds order overrides. */
.tnm-drum .dr-toolbar > button[data-act='drum-map']{order:10!important}
.tnm-drum .dr-toolbar > button[data-act='practice']{order:11!important}
.tnm-drum .dr-toolbar > button[data-act='fullscore']{order:12!important}
.tnm-drum .dr-toolbar > .dr-tempo-group{order:13!important}
/* Earlier transport items come before the final four across all layouts. */
.tnm-drum .dr-toolbar > button[data-act='reset'],
.tnm-drum .dr-toolbar > button[data-act='play'],
.tnm-drum .dr-toolbar > button[data-act='back'],
.tnm-drum .dr-toolbar > button[data-act='forward'],
.tnm-drum .dr-toolbar > button[data-act='set-a'],
.tnm-drum .dr-toolbar > button[data-act='set-b'],
.tnm-drum .dr-toolbar > label:has(input[data-act='metro']),
.tnm-drum .dr-toolbar > label:has(input[data-act='beat']){order:0!important}
/* On phones, Tempo is the rightmost element and receives all spare horizontal width. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > button[data-act='fullscore']{grid-column:span 3!important}
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-toolbar > .dr-tempo-group{grid-column:span 7!important}
/* Keep conventional mixer/tempo controls touchable. */
.tnm-drum.dr-iphone:not(.dr-sheet-mode) .dr-tempo-group > input[data-act='bpm']{
 display:block!important;visibility:visible!important;opacity:1!important;min-width:0!important;
 pointer-events:auto!important;touch-action:pan-x!important;
}
`;
function ensureCSS(){if(sheet)return;sheet=document.createElement('style');sheet.textContent=CSS+CSS_V6+CSS_V6_UNIFORM+CSS_V7+CSS_V8+CSS_V91+CSS_V92+CSS_V93+CSS_V94+CSS_V95+CSS_V97+CSS_V98+CSS_V99+CSS_V940+CSS_V941+CSS_V943+CSS_V944+CSS_V945+CSS_V946_PATCH+CSS_V947+CSS_V948+CSS_DRUM_NEXT+CSS_V950+CSS_V951+CSS_V952+CSS_V953+CSS_V954+CSS_V955+CSS_V958+CSS_V959+CSS_V960+CSS_V961+CSS_V962+CSS_V963+CSS_V966+CSS_V967+CSS_V968+CSS_V969;sheet.dataset.drumStyles='drum-new';document.head.appendChild(sheet);}
const scripts={};function loadScript(path,globalName){if(window[globalName])return Promise.resolve();if(scripts[path])return scripts[path];scripts[path]=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=path;s.async=true;s.onload=()=>window[globalName]?resolve():reject(Error('Không khởi tạo '+globalName));s.onerror=()=>reject(Error('Không tải được '+path));document.head.appendChild(s);}).catch(err=>{delete scripts[path];throw err});return scripts[path];}
function mount(root,d){ensureCSS();const host=root.querySelector('.tnm-drum');if(!host)return ()=>{};
 const $=s=>host.querySelector(s),cfg=config((d.modules||[]).find(m=>m.key===KEY)?.content),stage=$('.dr-stage'),scroll=$('.dr-score-scroll'),beat=$('.dr-beat-audio');
 // Block touch-event delegation to the underlying admin while this lesson is visible.
 // Do not preventDefault: vertical scrolling and controls within the lesson remain usable.
 const isIPhone=/iPhone|iPod/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&Math.min(screen.width,screen.height)<=450&&navigator.maxTouchPoints>1);
 const isTouchDevice=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
 const isIPad=!isIPhone&&(/iPad/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1&&Math.min(screen.width,screen.height)>450));
 host.classList.toggle('dr-iphone',isIPhone);
 host.classList.toggle('dr-ipad',isIPad);
 host.classList.toggle('dr-touch-device',isTouchDevice);
 // Fullscreen is permitted only after a user gesture and where the browser supports it.
 // In iOS Safari this may not be supported for arbitrary elements; CSS uses the visible viewport.
 const lessonModal=host.closest('#tnm-modal');
 let requestedDrumFullscreen=false;
 const requestDrumFullscreen=()=>{
  if(!isTouchDevice||!lessonModal||document.fullscreenElement||!lessonModal.requestFullscreen)return;
  requestedDrumFullscreen=true;
  lessonModal.requestFullscreen({navigationUI:'hide'}).catch(()=>{requestedDrumFullscreen=false;});
 };
 if(isTouchDevice&&lessonModal)host.addEventListener('pointerup',requestDrumFullscreen,{once:true,passive:true});
 for(const [action,title] of [['metro','Bật/tắt Metronome'],['beat','Bật/tắt Beat']]){
  const el=host.querySelector(`.dr-toolbar label:has(input[data-act="${action}"])`);
  if(el){el.title=title;el.setAttribute('aria-label',title);}
 }
 const bodyOverflowBefore=document.body.style.overflow;
 if(isTouchDevice){document.body.style.overflow='hidden';document.documentElement.classList.add('tnm-drum-touch-active');}
 const touchShield=e=>{if(host.isConnected)e.stopPropagation();};
 for(const type of ['touchstart','touchmove','touchend','touchcancel'])host.addEventListener(type,touchShield,{passive:true});

 // Keep the live position indicator inside the white score frame, never
 // inside its horizontally moving MusicXML engraving.
 if(scroll&&!scroll.parentElement?.classList.contains('dr-score-region')){
  const position=host.querySelector('.dr-position-indicator');
  const region=document.createElement('div');region.className='dr-score-region';
  scroll.parentNode.insertBefore(region,scroll);region.appendChild(scroll);
  if(position)region.appendChild(position);
 }

 let disposed=false,scene=null,viewer=null,sampler=null,score=null,ctx=null,noise=null,drumBus=null,metroBus=null,presetFilter=null,presetLow=null,kitSound="basic",volumes={drum:.85,metro:.85,beat:.8},countNodes=[],beatStarted=false,counting=false,countUntil=0,voiceBuffers={},voiceReady=null,fullScore=false,priorBodyOverflow=null,pendingStart=false,run=false,practice=false,correct=0,miss=0,done=new Set(),scheduled=new Set(),raf=0,timer=0,offsetSeconds=0,startContextTime=0,lastClick=-1,baseBpm=+cfg.bpm||+d.tempo||90,bpm=baseBpm,secondsPerScore=1,animSet=new Set(),lastBeatCheck=0,navState=null,navIndex=0,abA=null,abB=null,loopAB=false,selectAB=null,lastSelectedQuarter=null;
 const inform=t=>{$('.dr-message').textContent=t},feedback=t=>{$('.dr-feedback').textContent=t};const factor=()=>bpm/(score?.bpm||baseBpm||90);
 const audio=()=>{if(!ctx){ctx=new(window.AudioContext||window.webkitAudioContext)();drumBus=ctx.createGain();drumBus.gain.value=volumes.drum;presetLow=ctx.createBiquadFilter();presetLow.type="lowshelf";presetLow.frequency.value=180;presetFilter=ctx.createBiquadFilter();presetFilter.type="peaking";presetFilter.frequency.value=2100;presetFilter.Q.value=.7;const presetProfile={basic:[0,0],ballad:[2,-2],rock:[5,3],latin:[-2,3]}[kitSound]||[0,0];presetLow.gain.value=presetProfile[0];presetFilter.gain.value=presetProfile[1];drumBus.connect(presetLow);presetLow.connect(presetFilter);presetFilter.connect(ctx.destination);metroBus=ctx.createGain();metroBus.gain.value=volumes.metro;metroBus.connect(ctx.destination);noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;}if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx;};
 function tone(f,when,duration,amp,target,drop){const a=audio(),o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.setValueAtTime(f,when);if(drop)o.frequency.exponentialRampToValueAtTime(f*drop,when+Math.min(duration,.15));g.gain.setValueAtTime(Math.max(.001,amp),when);g.gain.exponentialRampToValueAtTime(.0001,when+duration);o.connect(g);g.connect(target);o.start(when);o.stop(when+duration+.01);}
 function hiss(kind,f,when,duration,amp,target){const a=audio(),s=a.createBufferSource(),b=a.createBiquadFilter(),g=a.createGain();s.buffer=noise;b.type=kind;b.frequency.value=f;g.gain.setValueAtTime(Math.max(.001,amp),when);g.gain.exponentialRampToValueAtTime(.0001,when+duration);s.connect(b);b.connect(g);g.connect(target);s.start(when);s.stop(when+duration+.01);}
 function playDrum(inst,velocity=90,when){const vAdj=kitSound==='ballad'?.82:kitSound==='rock'?1.17:kitSound==='latin'?.94:1;velocity=Math.max(1,Math.min(127,Math.round(velocity*vAdj)));if(sampler?.hit(inst,velocity,when))return;try{const a=audio(),t=when??a.currentTime,v=clamp(velocity/127,.15,1),out=a.createGain();out.gain.value=.75;out.connect(drumBus||a.destination);
  // Synthesized acoustic approximation; recorded multi-velocity sampler packs may replace this engine independently.
  if(inst==='kick'){tone(145,t,.26,.8*v,out,.32);hiss('highpass',3000,t,.024,.065*v,out);}else if(inst==='snare'){tone(195,t,.16,.15*v,out,.73);hiss('bandpass',1700,t,.22,.42*v,out);hiss('highpass',4800,t,.055,.12*v,out);}else if(inst==='hh'){hiss('highpass',6200,t,.10,.22*v,out);}else if(inst==='crash'){hiss('highpass',4300,t,1.3,.30*v,out);}else if(inst==='ride'){hiss('bandpass',4300,t,.73,.20*v,out);}else{const freq=inst==='floor'?100:inst==='tom2'?140:180;tone(freq,t,.28,.38*v,out,.58);hiss('bandpass',1100,t,.075,.055*v,out);}
 }catch(err){inform('Không thể phát Audio: '+err.message);}}
 function notePosition(seconds){if(!score)return 0;const segs=score.segments;let seg=segs[0];for(const s of segs){if(s.seconds>seconds)break;seg=s;}return clamp(seg.quarter+(seconds-seg.seconds)*seg.bpm/60,0,score.total);}
 const currentSeconds=()=>run?offsetSeconds+(audio().currentTime-startContextTime)*factor():offsetSeconds;
 const clearCount=()=>{for(const n of countNodes){try{n.stop();}catch(_){}}countNodes=[];counting=false;countUntil=0;};
 const voiceWords='one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen and'.split(' ');
 function loadCountVoice(){if(voiceReady)return voiceReady;const a=audio();if(window.HNCount){voiceReady=window.HNCount.load(a,'all').then(ok=>ok?true:loadLegacyVoice()).catch(()=>loadLegacyVoice());return voiceReady;}return loadLegacyVoice();}
 function loadLegacyVoice(){const a=audio();voiceReady=Promise.all(voiceWords.flatMap(word=>['','-fast','-veryfast','-ultrafast'].map(async suffix=>{try{const response=await fetch('lesson-modules/drum/count-voice-brass/'+word+suffix+'.wav?v=940',{credentials:'same-origin'});if(!response.ok)throw Error('HTTP '+response.status);voiceBuffers[word+suffix]=await a.decodeAudioData(await response.arrayBuffer());}catch(_){voiceBuffers[word+suffix]=null;}})));return voiceReady;}
 function clickAt(when,accent=false){const a=audio(),o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=accent?1120:800;g.gain.setValueAtTime(.0001,when);g.gain.exponentialRampToValueAtTime(.95,when+.002);g.gain.exponentialRampToValueAtTime(.0001,when+.075);o.connect(g);g.connect(metroBus||a.destination);o.start(when);o.stop(when+.083);countNodes.push(o);}
 function spokenAt(word,when,accent,slot){const a=audio();if(window.HNCount&&window.HNCount.ready(a)){const r=window.HNCount.say(a,metroBus||a.destination,when,word,slot*.95,{gain:accent?.95:.85,accent});if(r){countNodes.push(r.src);return;}}let b=voiceBuffers[word];for(const suffix of ['-fast','-veryfast','-ultrafast'])if(b&&b.duration>slot*.9&&voiceBuffers[word+suffix])b=voiceBuffers[word+suffix];if(b){const src=a.createBufferSource(),g=a.createGain();src.buffer=b;g.gain.value=accent?.56:.48;src.connect(g);g.connect(metroBus||a.destination);src.start(when);countNodes.push(src);}else clickAt(when,accent);}
 function scheduleCountIn(){const a=audio(),bar=score.bars[Math.max(0,score.bars.findIndex(b=>notePosition(offsetSeconds)<b.start+b.length))]||score.bars[0],beats=bar?.beats||4,beatType=bar?.beatType||4,nominal=beats*4/beatType,step=60/bpm,start=a.currentTime+.15,duration=nominal*2*step;startContextTime=start+duration;countUntil=startContextTime;counting=true;beatStarted=false;
  if(window.HNCount&&window.HNCount.plan){const unit=4/beatType,unitSec=unit*step,pl=window.HNCount.plan(beats,beatType,unitSec);for(const h of pl.hits){spokenAt(h.subdivision?'and':(voiceWords[h.number-1]||'one'),start+h.offset*unitSec,h.accent,(h.span||1)*unitSec);}}
  else for(let pass=0;pass<2;pass++){const spacing=pass?.5:1;for(let q=0;q<nominal-.001;q+=spacing){const beatIndex=Math.floor(q),word=q%1?'and':(voiceWords[beatIndex]||'one');spokenAt(word,start+(pass*nominal+q)*step,q===0,spacing*step);}}
  inform('Báo phách 2 ô · giọng Kèn & Hòa Tấu');return duration;}

 let lastPositionBar=-1;
 function updateBarPosition(q){
  if(!score)return;
  const idx=score.bars.findIndex(b=>q < b.start+b.length-0.00001);
  const number=1+Math.max(0,idx<0?score.bars.length-1:idx);
  if(number===lastPositionBar)return;
  lastPositionBar=number;
  const display=$('.dr-position-indicator');if(display)display.textContent='Vị trí: ô '+number;
 }
 function stats(){if(score)$('.dr-stats').textContent=`Đúng ${correct} · Lỗi ${miss} · ${score.hits.length} nốt · ${score.bars.length} ô nhịp`;}

 function hit(inst,vel=96){if(disposed)return;playDrum(inst,vel);scene?.hit(inst,vel);if(practice&&run&&score){const q=notePosition(currentSeconds());let best=-1,diff=Infinity;score.hits.forEach((n,i)=>{const delta=Math.abs(n.seconds-currentSeconds())/factor();if(n.inst===inst&&!done.has(i)&&delta<diff){best=i;diff=delta;}});if(best>=0&&diff<=.16){done.add(best);correct++;feedback('✓ Đúng · '+inst);}else{miss++;feedback('Sai hoặc lệch nhịp · '+inst);}}else feedback('Đã đánh · '+inst);stats();}
 function beatFollow(sec){if(sec<0||!beatStarted||!beat.getAttribute('src')||!$('[data-act="beat"]').checked)return;const target=sec+Number(cfg.beat_offset||0);const now=performance.now();if(now-lastBeatCheck>450&&Math.abs(beat.currentTime-target)>.085&&Number.isFinite(beat.duration)){lastBeatCheck=now;beat.currentTime=Math.max(0,target);} }
 function step(){if(!run||disposed||!score)return;const sec=currentSeconds(),q=notePosition(Math.max(0,sec)),lookAhead=.12;
  // Resolve repeat/jump only at the printed bar boundary; bypass during A-B looping.
  if(!counting&&!loopAB&&score.navigation&&navState){
   const bar=score.bars[navIndex];
   if(bar&&q>=bar.start+bar.length-.0001){
    const target=score.navigation.next(navIndex,navState);
    if(target===null){pause();inform('Đã hoàn thành trình tự bài nhạc');return;}
    navIndex=target;
    if(target!==score.bars.findIndex(b=>b.start>=bar.start+bar.length-.0001)){
     seekQuarter(score.bars[target].start,true,true,true);return;
    }
   }
  }
  if(counting&&audio().currentTime>=countUntil){counting=false;countUntil=0;beatStarted=true;if($('[data-act="beat"]').checked)playBeatNow();inform(practice?'Đang luyện tập':'Đang biểu diễn mẫu');}
  if(counting&&audio().currentTime<countUntil){viewer?.follow(score,notePosition(offsetSeconds));raf=requestAnimationFrame(step);return;}
  if(sec<0){viewer?.follow(score,notePosition(offsetSeconds));raf=requestAnimationFrame(step);return;}
  if(!practice){score.hits.forEach((n,i)=>{if(!scheduled.has(i)&&n.seconds>=sec-.045&&n.seconds<sec+lookAhead*factor()){scheduled.add(i);const delay=Math.max(0,(n.seconds-sec)/factor());const t=audio().currentTime+delay;playDrum(n.inst,n.velocity,t);scene?.prepare?.(n.inst,n.velocity,Math.round(delay*1000));}});}
  score.hits.forEach((n,i)=>{if(!animSet.has(i)&&n.seconds<=sec+.015){animSet.add(i);if(!practice)scene?.hit(n.inst,n.velocity);}if(practice&&n.seconds<sec-.18*factor()&&!done.has(i)){done.add(i);miss++;}});
  if($('[data-act="metro"]').checked){const tick=Math.floor(q+.001);if(tick!==lastClick){lastClick=tick;const a=audio(),t=a.currentTime,o=a.createOscillator(),g=a.createGain();o.frequency.value=(tick%(score.beats||4))===0?980:670;g.gain.setValueAtTime(.72,t);g.gain.exponentialRampToValueAtTime(.0001,t+.035);o.connect(g);g.connect(metroBus||a.destination);o.start(t);o.stop(t+.04);}}
  if(loopAB&&abA!==null&&abB!==null&&abB>abA&&q>=abB){seekQuarter(abA,true,true);return;}
  viewer?.follow(score,q);updateBarPosition(q);beatFollow(sec);if(sec>=score.seconds){pause();inform('Đã hoàn thành bản nhạc');feedback(practice?`Đúng ${correct}, lỗi ${miss}`:'Đã phát xong');return;}stats();raf=requestAnimationFrame(step);
 }
 function pause(){pendingStart=false;if(run&&!counting)offsetSeconds=clamp(currentSeconds(),0,score?.seconds||0);run=false;clearCount();cancelAnimationFrame(raf);beat.pause();$('[data-act="play"]').innerHTML='<span class="dr-mini-glyph">▶</span> Phát/Dừng';$('[data-act="play"]').classList.remove('dr-is-playing');}
 function stop(){pause();navState=score?.navigation?.newState?.()||null;navIndex=0;offsetSeconds=0;beatStarted=false;correct=miss=0;done.clear();scheduled.clear();animSet.clear();lastClick=-1;viewer?.follow(score||{hits:[]},0);updateBarPosition(0);stats();feedback('Sẵn sàng');}
 function seekQuarter(q,keepPlaying=run,skipCount=false,preserveNavigation=false){
  if(!score)return;const quarter=clamp(Number(q)||0,0,score.total),sec=score.elapsed(quarter);lastSelectedQuarter=quarter;
  if(!preserveNavigation){navState=score.navigation?.newState?.()||null;navIndex=Math.max(0,score.bars.findIndex(b=>quarter<b.start+b.length));}
  const resume=!!keepPlaying;pause();offsetSeconds=clamp(sec,0,score.seconds);counting=false;pendingStart=false;beatStarted=false;
  // Rebuild scheduler state relative to the seek point; played notes are never re-triggered.
  scheduled=new Set(score.hits.flatMap((n,i)=>n.seconds<offsetSeconds-.002?[i]:[]));
  animSet=new Set(scheduled);done.clear();lastClick=Math.floor(quarter)-1;lastBeatCheck=-1;
  viewer?.follow(score,quarter,true);
  if(resume&&offsetSeconds<score.seconds){if(skipCount){const a=audio();startContextTime=a.currentTime;run=true;beatStarted=true;if($('[data-act="beat"]').checked)playBeatNow();$('[data-act="play"]').innerHTML='<span class="dr-mini-glyph">⏸</span> Phát/Dừng';$('[data-act="play"]').classList.add('dr-is-playing');raf=requestAnimationFrame(step);}else play();}
  else{$('[data-act="play"]').innerHTML='<span class="dr-mini-glyph">▶</span> Phát/Dừng';$('[data-act="play"]').classList.remove('dr-is-playing');}
  updateBarPosition(quarter);feedback('Đã chọn điểm phát');
 }
 function setAB(which,q){if(!score)return;q=clamp(q,0,score.total);if(which==='a')abA=q;else abB=q;selectAB=null;
  if(abA!==null&&abB!==null&&abB<=abA){abB=null;loopAB=false;inform('Điểm B phải sau điểm A; hãy chọn lại.');}else if(abA!==null&&abB!==null){loopAB=true;inform('Đã bật lặp tự động A–B');}
  else inform('Đã đặt '+which.toUpperCase()+' tại ô '+(score.bars.findIndex(b=>q<b.start+b.length)+1));
  host.querySelector('[data-act="set-a"]')?.classList.toggle('on',abA!==null);
  host.querySelector('[data-act="set-b"]')?.classList.toggle('on',abB!==null);
  viewer?.setMarkers?.(abA,abB);}
 function play(){if(!score){inform('Đang chờ đọc MusicXML…');return;}if(pendingStart){pendingStart=false;inform('Đã hủy báo phách');return;}if(run){pause();return;}try{audio();}catch(err){inform('Trình duyệt không hỗ trợ Web Audio');return;}if(offsetSeconds>=score.seconds)stop();const a=audio();startContextTime=a.currentTime;run=true;lastBeatCheck=-1;beatStarted=false;
  const doCount=true;
  if(doCount){inform('Đang chuẩn bị giọng đếm…');run=false;pendingStart=true;loadCountVoice().then(()=>{if(disposed||!pendingStart)return;pendingStart=false;run=true;scheduleCountIn();$('[data-act="play"]').innerHTML='<span class="dr-mini-glyph">⏸</span> Phát/Dừng';$('[data-act="play"]').classList.add('dr-is-playing');raf=requestAnimationFrame(step);});return;}else {beatStarted=true;if($('[data-act="beat"]').checked)playBeatNow();inform(practice?'Đang luyện tập':'Đang biểu diễn mẫu');}
  $('[data-act="play"]').innerHTML='<span class="dr-mini-glyph">⏸</span> Phát/Dừng';$('[data-act="play"]').classList.add('dr-is-playing');raf=requestAnimationFrame(step);
 }
 function setScore(next){stop();navState=next.navigation?.newState?.()||null;navIndex=0;abA=abB=null;loopAB=false;selectAB=null;lastSelectedQuarter=null;host.querySelector('[data-act="set-a"]')?.classList.remove('on');host.querySelector('[data-act="set-b"]')?.classList.remove('on');score=next;lastPositionBar=-1;updateBarPosition(0);baseBpm=next.bpm||baseBpm;if(!cfg.bpm){bpm=clamp(Math.round(baseBpm),40,220);$('[data-act="bpm"]').value=bpm;$('.dr-bpm').textContent=bpm+' BPM';}inform(`Đã đọc ${score.bars.length} ô nhịp · tempo gốc ${score.bpm} BPM`);stats();viewer?.show(score);}
 const binds=[];function bind(el,evt,cb){el?.addEventListener(evt,cb);if(el)binds.push(()=>el.removeEventListener(evt,cb));}
 bind($('[data-act="play"]'),'click',play);bind($('[data-act="stop"]'),'click',stop);bind($('[data-act="reset"]'),'click',()=>{const playing=run||pendingStart;stop();if(playing)play();});
 bind($('[data-act="mixer"]'),'click',e=>{if(!fullScore && !host.classList.contains('dr-iphone'))return;const cls=fullScore?'dr-mixer-open':'dr-mobile-mixer-open';const opening=!host.classList.contains(cls);host.classList.toggle(cls,opening);e.currentTarget.setAttribute('aria-expanded',String(opening));});
 for(const input of host.querySelectorAll('[data-volume]'))bind(input,'input',()=>{const channel=input.dataset.volume,value=clamp(Number(input.value)/100,0,1);volumes[channel]=value;const out=host.querySelector(`[data-volume-output="${channel}"]`);if(out)out.textContent=Math.round(value*100)+'%';if(channel==='drum'&&drumBus)drumBus.gain.setTargetAtTime(value,ctx.currentTime,.012);if(channel==='metro'&&metroBus)metroBus.gain.setTargetAtTime(value,ctx.currentTime,.012);if(channel==='beat')beat.volume=value;});
 beat.volume=volumes.beat;
 const presetSettings={basic:[0,0],ballad:[3,-4],rock:[6,5],latin:[-3,5]};
 const setSound=kind=>{kitSound=kind;const [lo,hi]=presetSettings[kind]||presetSettings.basic;if(presetLow&&ctx){presetLow.gain.setTargetAtTime(lo,ctx.currentTime,.025);presetFilter.gain.setTargetAtTime(hi,ctx.currentTime,.025);}host.querySelectorAll('[data-kit-sound]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kitSound===kind)));};
 host.querySelectorAll('[data-kit-sound]').forEach(b=>bind(b,'click',()=>setSound(b.dataset.kitSound)));
 host.querySelectorAll('[data-kit-color]').forEach(b=>bind(b,'click',()=>{host.querySelectorAll('[data-kit-color]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));scene?.setColor?.(b.dataset.kitColor);}));

 bind($('[data-act="drum-map"]'),'click',e=>{const active=host.classList.toggle('dr-map-on');e.currentTarget.classList.toggle('on',active);e.currentTarget.setAttribute('aria-pressed',String(active));});
 bind($('[data-act="practice"]'),'click',e=>{stop();practice=!practice;host.classList.toggle('dr-practice-on',practice);e.currentTarget.classList.toggle('on',practice);e.currentTarget.innerHTML=practice?'<span class="dr-mini-glyph">🎯</span> Đang luyện':'<span class="dr-mini-glyph">🎯</span> Luyện tập';});
 bind($('[data-act="bpm"]'),'input',e=>{const was=run;if(was)pause();bpm=Number(e.target.value);$('.dr-bpm').textContent=bpm+' BPM';if(was)play();});$('.dr-bpm').textContent=bpm+' BPM';

 bind($('[data-act="tempo-default"]'),'click',()=>{const original=clamp(Math.round(Number(cfg.bpm||score?.bpm||d.tempo||90)),40,220);const was=run;if(was)pause();bpm=original;$('[data-act="bpm"]').value=original;$('.dr-bpm').textContent=original+' BPM';if(was)play();});
 function setFull(mode){if(fullScore===mode)return;fullScore=mode;host.classList.toggle('dr-sheet-mode',mode);if(mode){priorBodyOverflow=document.body.style.overflow;document.body.style.overflow='hidden';host.classList.add('dr-mixer-open');}else{document.body.style.overflow=isTouchDevice?'hidden':(priorBodyOverflow??'');}viewer?.setFull?.(mode,score);if(score)viewer?.follow(score,Math.max(0,notePosition(currentSeconds())));}
 function cursorQuarter(){return lastSelectedQuarter===null?notePosition(Math.max(0,currentSeconds())):lastSelectedQuarter;}
 bind($('[data-act="set-a"]'),'click',()=>{
  if(abA!==null){abA=abB=null;loopAB=false;viewer?.setMarkers?.(null,null);host.querySelector('[data-act="set-a"]')?.classList.remove('on');host.querySelector('[data-act="set-b"]')?.classList.remove('on');inform('Đã xóa điểm A và B');return;}
  setAB('a',cursorQuarter());inform('Đã chọn A tại vị trí cursor');
 });
 bind($('[data-act="set-b"]'),'click',()=>{
  if(abB!==null){abB=null;loopAB=false;viewer?.setMarkers?.(abA,null);host.querySelector('[data-act="set-b"]')?.classList.remove('on');inform('Đã tắt lặp A–B');return;}
  if(abA===null){inform('Cần đặt A trước khi đặt B');return;}
  setAB('b',cursorQuarter());
 });
 bind($('[data-act="back"]'),'click',()=>{
  if(!score)return;const q=notePosition(Math.max(0,currentSeconds()));const index=score.bars.findIndex(b=>q<b.start+b.length);
  const current=Math.max(0,index<0?score.bars.length-1:index);const dest=score.bars[Math.max(0,current-(q<=score.bars[current].start+.03?1:0))].start;
  seekQuarter(dest,run);lastSelectedQuarter=dest;
 });
 bind($('[data-act="forward"]'),'click',()=>{
  if(!score)return;const q=notePosition(Math.max(0,currentSeconds()));const index=score.bars.findIndex(b=>q<b.start+b.length);
  const dest=score.bars[Math.min(score.bars.length-1,Math.max(0,index)+1)]?.start??score.total;
  seekQuarter(dest,run);lastSelectedQuarter=dest;
 });
 bind($('[data-act="hide-toolbar"]'),'click',()=>{const hidden=host.classList.toggle('dr-menu-hidden');$('[data-act="hide-toolbar"]').textContent=hidden?'▾':'▴';});bind($('[data-act="fullscore"]'),'click',()=>setFull(!fullScore));bind($('[data-act="exitfull"]'),'click',()=>setFull(false));
 bind($('[data-act="zoomin"]'),'click',()=>viewer?.zoomBy?.(1.16));bind($('[data-act="zoomout"]'),'click',()=>viewer?.zoomBy?.(1/1.16));bind($('[data-act="zoomreset"]'),'click',()=>viewer?.zoomReset?.());
 bind($('.dr-file'),'change',async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>10e6)throw Error('Tệp tối đa 10 MB');const txt=await file.text();if(!disposed&&window.TNMDrumScoreV5)setScore(window.TNMDrumScoreV5.parse(txt));}catch(err){inform('MusicXML lỗi: '+err.message);}});
 bind($('[data-act="beat"]'),'change',e=>{if(!e.target.checked)beat.pause();else if(run)playBeatNow();});
 function playBeatNow(){if(!beat.getAttribute('src')||!$('[data-act="beat"]').checked)return;beat.playbackRate=factor();beat.currentTime=Math.max(0,currentSeconds()+Number(cfg.beat_offset||0));beat.play().catch(()=>inform('Beat không phát được.'));}
 host.querySelectorAll('[data-extra]').forEach(el=>bind(el,'pointerdown',event=>{event.preventDefault();hit(el.dataset.extra);}));
 const keys={KeyA:'kick',KeyS:'snare',KeyD:'hh',KeyF:'tom1',KeyG:'tom2',KeyH:'floor',KeyJ:'crash',KeyK:'ride',KeyL:'crash2',KeyQ:'hhopen',KeyW:'hhpedal',KeyE:'ridebell'};
 const keydown=e=>{if(!host.isConnected||!host.matches(':hover')||e.repeat||/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName||''))return;const inst=keys[e.code];if(inst){e.preventDefault();hit(inst);}};document.addEventListener('keydown',keydown);
 let midiHandlers=[];if(navigator.requestMIDIAccess){navigator.requestMIDIAccess().then(access=>{if(disposed)return;for(const input of access.inputs.values()){const cb=e=>{const [status,note,vel]=e.data||[];if((status&0xf0)===0x90&&vel>0&&gm[note])hit(gm[note],vel);};input.addEventListener('midimessage',cb);midiHandlers.push(()=>input.removeEventListener('midimessage',cb));}}).catch(()=>{});}
 Promise.all([loadScript('lesson-modules/drum/drum-scene.js?v=drum-v9-59','TNMDrumSceneV5'),loadScript('lesson-modules/drum/drum-score.js?v=drum-v9-59','TNMDrumScoreV5'),loadScript('lesson-modules/drum/drum-sampler.js?v=drum-v9-59','TNMDrumSamplerStandard')]).then(async()=>{if(disposed)return;sampler=window.TNMDrumSamplerStandard.create(audio,inform,()=>drumBus||audio().destination,()=>kitSound);const preloadSamples=()=>{if(disposed)return;sampler.load().then(count=>{if(!disposed&&(!score||!score.hits?.length))inform(count?('Đã nạp bộ tiếng Standard: '+count+' samples'):'Không nạp được bộ tiếng Standard, đang dùng tiếng dự phòng');});};const sampleTimer=setTimeout(preloadSamples,1500);binds.push(()=>clearTimeout(sampleTimer));stage.innerHTML='';scene=window.TNMDrumSceneV5.mount(stage,hit);scene.setColor?.("red");viewer=window.TNMDrumScoreV5.createViewer(scroll,inform,(q)=>{const x=scroll.scrollLeft,y=scroll.scrollTop;seekQuarter(q,run);scroll.scrollLeft=x;scroll.scrollTop=y;},(which)=>{if(which==='a'){abA=abB=null;}else{abB=null;}loopAB=false;selectAB=null;viewer?.setMarkers?.(abA,abB);inform('Đã tắt lặp A–B');});const url=String(cfg.xml||d.xml||'').trim();if(url&&!/^javascript:/i.test(url)){try{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw Error('HTTP '+r.status);const xml=await r.text();if(!disposed)setScore(window.TNMDrumScoreV5.parse(xml));}catch(err){if(!disposed){inform('Không tải được MusicXML: '+err.message);setScore(window.TNMDrumScoreV5.example());}}}else{setScore(window.TNMDrumScoreV5.example());}}).catch(err=>{if(!disposed)inform('Lỗi Module Drum: '+err.message);});
 return ()=>{disposed=true;host.removeEventListener('pointerup',requestDrumFullscreen);for(const type of ['touchstart','touchmove','touchend','touchcancel'])host.removeEventListener(type,touchShield);pause();binds.forEach(f=>f());document.removeEventListener('keydown',keydown);midiHandlers.forEach(f=>f());scene?.dispose();viewer?.dispose();sampler?.dispose();if(isTouchDevice){document.body.style.overflow=bodyOverflowBefore;document.documentElement.classList.remove('tnm-drum-touch-active');}else if(fullScore)document.body.style.overflow=priorBodyOverflow??'';beat.pause();beat.removeAttribute('src');beat.load();if(ctx){ctx.close().catch(()=>{});ctx=null;}};
}
(window.TNMLessonPlugins=window.TNMLessonPlugins||{})[KEY]={render:view,mount};
})();

/* V10.4: iPhone/iPad - thanh công cụ gọn: nút chính + "Tùy chọn" (ẩn/hiện phần còn lại). PC/laptop giữ nguyên. */
(function(){
 const NS='drum',SEL='.tnm-drum .dr-toolbar',KEEP=/Phát lại|Phát\/Dừng|Lùi|Tiến|Tổng phổ/,AFTER=/Tiến/,FS=/Tổng phổ/;
 if(window['__hnOpt_'+NS])return;window['__hnOpt_'+NS]=1;
 const mq=window.matchMedia?matchMedia('(pointer:coarse)'):null;
 if(!document.getElementById('hn-opt-css-'+NS)){const st=document.createElement('style');st.id='hn-opt-css-'+NS;
  st.textContent=SEL+'[data-hn-opt]:not(.hn-opt-compact)>.hn-opt-btn{display:none!important}'+
  SEL+'[data-hn-opt].hn-opt-compact:not(.hn-opt-open)>*:not([data-hn-keep]):not(.hn-opt-btn){display:none!important}'+
  SEL+'[data-hn-opt].hn-opt-compact{gap:6px!important}'+
  SEL+'>.hn-opt-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:38px;padding:0 10px;border-radius:10px;border:1px solid #9bb8d6;background:#e8f2ff;color:#0b57d0;font:600 12px system-ui;cursor:pointer;white-space:nowrap}'+
  SEL+'[data-hn-opt].hn-opt-open>.hn-opt-btn{order:99;flex:1 0 100%}'+
  ''+'.tnm-drum.dr-sheet-mode .dr-toolbar>[data-hn-fs]{display:none!important}';
  document.head.appendChild(st);}
 function decorate(bar){
  if(bar.dataset.hnOpt)return;
  const btns=[...bar.children].filter(e=>e.tagName==='BUTTON');
  let anchor=null;
  btns.forEach(b=>{const t=(b.getAttribute('aria-label')||'')+' '+b.textContent;if(KEEP.test(t)){b.dataset.hnKeep='1';if(FS.test(t))b.dataset.hnFs='1';if(AFTER.test(t))anchor=b;}});
  if(!anchor)return;
  bar.dataset.hnOpt='1';
  const ob=document.createElement('button');ob.type='button';ob.className='hn-opt-btn';ob.setAttribute('aria-expanded','false');ob.setAttribute('aria-label','Tùy chọn');
  ob.innerHTML='<span>⚙</span><span class="lb">Tùy chọn</span>';
  ob.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const o=!bar.classList.contains('hn-opt-open');bar.classList.toggle('hn-opt-open',o);ob.setAttribute('aria-expanded',o?'true':'false');ob.firstChild.innerHTML=o?'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>':'⚙';ob.setAttribute('aria-label',o?'Thu gọn':'Tùy chọn');ob.title=o?'Thu gọn':'Tùy chọn';ob.querySelector('.lb').textContent=o?'Thu gọn':'Tùy chọn';});
  anchor.after(ob);
  const apply=()=>{const on=!!(mq&&mq.matches);bar.classList.toggle('hn-opt-compact',on);if(!on)bar.classList.remove('hn-opt-open');};
  apply();try{mq.addEventListener('change',apply)}catch(_e){try{mq.addListener(apply)}catch(_e2){}}
 }
 let raf=0;const scan=()=>{raf=0;document.querySelectorAll(SEL).forEach(decorate);};
 const kick=()=>{if(!raf)raf=requestAnimationFrame(scan);};
 try{new MutationObserver(kick).observe(document.documentElement,{childList:true,subtree:true});}catch(_e){}
 kick();
})();
