<?php
require __DIR__.'/web.php';
$lessonId=(string)($_GET['lesson']??'');$lesson=lesson_by_id($lessonId);
if(!$lesson||($lesson['access_type']??'')!=='free'||empty($lesson['guest_preview'])||!tnm_lesson_is_student_ready($lesson)){http_response_code(404);exit('Bài học xem thử không tồn tại.');}
$ids=lesson_course_ids_safe($lesson);$course=null;foreach($ids as $cid){$c=course_by_id($cid);if($c&&tnm_course_is_student_ready($c)){$course=$c;break;}}
$previewStart=max(1,min(999,(int)($lesson['preview_start_measure']??1)));$previewEnd=max($previewStart,min(999,(int)($lesson['preview_end_measure']??($lesson['preview_measures']??8))));$title=$lesson['title']??'Bài học miễn phí';$excerpt=strip_tags((string)($lesson['excerpt']??''));
?>
<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title><?=h($title)?> · Xem thử</title><style>
*{box-sizing:border-box}body{margin:0;background:#f6f8fb;color:#1f2937;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}.wrap{max-width:1100px;margin:auto;padding:18px}.top{display:flex;justify-content:space-between;gap:12px;align-items:center}.brand{font-weight:900}.card{background:#fff;border:1px solid #e2e8f0;border-radius:18px;padding:18px;margin-top:16px;box-shadow:0 8px 28px rgba(15,23,42,.05)}.badge{display:inline-block;background:#eaf8ef;color:#1c7a45;border-radius:999px;padding:6px 10px;font-size:12px;font-weight:800}.score{min-height:320px;overflow:auto;border:1px solid #e5e7eb;border-radius:14px;padding:10px;margin-top:14px;background:#fff}.cta{margin-top:16px;padding:16px;border-radius:14px;background:#f0f4ff;text-align:center}.cta a{display:inline-block;text-decoration:none;padding:10px 14px;border-radius:10px;font-weight:800;margin:4px}.primary{background:#243b80;color:#fff}.soft{background:#fff;color:#243b80;border:1px solid #cfd8ee}.muted{color:#667085;font-size:13px;line-height:1.6}h1{font-size:28px;margin:10px 0 6px}@media(max-width:640px){.wrap{padding:10px}.card{padding:12px}h1{font-size:21px}.score{padding:5px}}
</style></head><body><div class="wrap"><div class="top"><div class="brand">🎵 HỌC NHẠC</div><a href="index.php" style="text-decoration:none;color:#344054">← Trang chủ</a></div><div class="card"><span class="badge">FREE · XEM THỬ</span><h1><?=h($title)?></h1><?php if($course):?><div class="muted"><?=h($course['name']??'')?><?=!empty($course['instrument'])?' · '.h($course['instrument']):''?></div><?php endif;?><?php if($excerpt):?><p class="muted"><?=h($excerpt)?></p><?php endif;?><div class="muted"><b>Đang xem thử từ ô nhịp <?=h($previewStart)?> đến ô nhịp <?=h($previewEnd)?>.</b> Đăng ký miễn phí để mở toàn bộ bài học và các chức năng luyện tập.</div><div id="score" class="score"><div class="muted">Đang tải bản nhạc xem thử…</div></div><div class="cta"><b>Muốn học tiếp toàn bộ bài?</b><div class="muted">Chỉ cần đăng ký tài khoản. Bài FREE không cần được cấp giáo trình.</div><a class="primary" href="register.php">Đăng ký miễn phí</a><a class="soft" href="login.php">Đã có tài khoản</a></div></div></div><script>
function loadPreviewOSMD(){
  if(window.opensheetmusicdisplay?.OpenSheetMusicDisplay) return Promise.resolve(window.opensheetmusicdisplay);
  const urls=[
    'assets/osmd/opensheetmusicdisplay.min.js',
    'https://cdn.jsdelivr.net/npm/opensheetmusicdisplay@1.8.7/build/opensheetmusicdisplay.min.js',
    'https://unpkg.com/opensheetmusicdisplay@1.8.7/build/opensheetmusicdisplay.min.js'
  ];
  return new Promise((resolve,reject)=>{
    let i=0;
    const next=()=>{
      if(i>=urls.length) return reject(Error('Không tải được bộ hiển thị bản nhạc.'));
      const tag=document.createElement('script');
      tag.src=urls[i++]; tag.async=true;
      let done=false;
      const finish=ok=>{
        if(done)return; done=true; clearTimeout(timer); tag.onload=tag.onerror=null;
        if(ok&&window.opensheetmusicdisplay?.OpenSheetMusicDisplay) resolve(window.opensheetmusicdisplay);
        else { tag.remove(); next(); }
      };
      const timer=setTimeout(()=>finish(false),6500);
      tag.onload=()=>finish(true); tag.onerror=()=>finish(false);
      document.head.appendChild(tag);
    };
    next();
  });
}
(async()=>{const box=document.getElementById('score');try{await loadPreviewOSMD();const r=await fetch('preview_musicxml.php?lesson=<?=rawurlencode($lessonId)?>',{cache:'no-store'});if(!r.ok)throw Error(await r.text());let xml=await r.text();
// V3-25: preview uses the same clean web layout and red harmony symbols as the lesson viewer.
try{const doc=new DOMParser().parseFromString(xml,'application/xml');if(!doc.querySelector('parsererror')){doc.querySelectorAll('harmony').forEach(h=>h.setAttribute('color','#d71920'));xml=new XMLSerializer().serializeToString(doc);}}catch(_e){}
box.innerHTML='';const osmd=new window.opensheetmusicdisplay.OpenSheetMusicDisplay(box,{autoResize:true,backend:'svg',drawingParameters:'compact',stretchLastSystemLine:false,spacingFactorSoftmaxSpringForce:.88,newSystemFromXML:false,newPageFromXML:false});await osmd.load(xml);osmd.Zoom=0.85;osmd.render();}catch(e){box.innerHTML='<div class="muted">'+String(e.message||e)+'</div>';}})();
</script></body></html>
