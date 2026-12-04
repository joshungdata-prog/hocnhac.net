<?php
/* Band Studio — trang thử nghiệm độc lập (V10.1). Dành cho Admin / Giáo viên.
   Mở: /band-studio.php  hoặc  /band-studio.php?lesson=ID_BÀI_HỌC
   Không cần bật module trong từng bài học; dùng để kiểm tra nhanh trên Hostinger / iPhone. */
require __DIR__ . '/web.php';
$u = web_require();
$role = $u['role'] ?? '';
if (!in_array($role, ['admin', 'teacher'], true)) { http_response_code(403); exit('Trang này chỉ dành cho Giáo viên / Quản trị.'); }

$allLessons = json_read('lessons.json');
$myCourseIds = [];
if ($role === 'teacher') { foreach (courses_for_user($u) as $c) { $myCourseIds[] = (string)($c['id'] ?? ''); } }
$options = [];
foreach ($allLessons as $l) {
  if (empty($l['xml'])) continue;
  if ($role === 'teacher') {
    $ids = isset($l['course_ids']) && is_array($l['course_ids']) ? $l['course_ids'] : [(string)($l['course_id'] ?? '')];
    if (!array_intersect(array_map('strval', $ids), $myCourseIds)) continue;
  }
  $options[] = $l;
}
$sel = (string)($_GET['lesson'] ?? '');
$d = null;
foreach ($options as $l) { if (($l['id'] ?? '') === $sel) { $d = $l; break; } }
if (!$d) { $d = ['id' => 'demo', 'title' => 'Bản nhạc mẫu', 'xml' => 'content/demo.xml', 'tempo' => 90]; }
$json = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
?><!doctype html>
<html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Band Studio · Học Nhạc</title>
<meta name="theme-color" content="#0b57d0">
<?php if (is_file(__DIR__ . '/app-head.php')) { include __DIR__ . '/app-head.php'; } ?>
<style>body{margin:0;background:var(--hn-bg,#f5f7fb);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a}
.wrap{max-width:860px;margin:0 auto;padding:calc(14px + env(safe-area-inset-top)) 14px 40px}
h1{font-size:20px;margin:6px 0 12px;display:flex;align-items:center;gap:8px}select{max-width:100%;min-height:40px;border:1px solid #e3e9f2;border-radius:10px;padding:0 10px;background:#fff}
.v2-module{background:transparent}.tnm-section-title{display:flex;gap:10px;align-items:center;margin-bottom:10px}.tnm-section-title h3{margin:0}.tnm-section-title small{color:#5b6b82}</style></head>
<body><div class="wrap">
<h1>Band Studio</h1>
<form method="get" style="margin-bottom:14px"><select name="lesson" onchange="this.form.submit()">
<option value="">— Bản nhạc mẫu —</option>
<?php foreach ($options as $l): ?><option value="<?= htmlspecialchars((string)$l['id'], ENT_QUOTES) ?>"<?= ($l['id'] ?? '') === $sel ? ' selected' : '' ?>><?= htmlspecialchars((string)($l['title'] ?? $l['id']), ENT_QUOTES) ?></option><?php endforeach; ?>
</select></form>
<div id="box"></div></div>
<script src="lesson-modules/band/index.js?v=<?= substr(md5_file(__DIR__ . '/lesson-modules/band/index.js'), 0, 10) ?>"></script>
<script>
(function(){var d=<?= $json ?>;var box=document.getElementById('box');var P=window.TNMLessonPlugins&&window.TNMLessonPlugins.band;
if(!P){box.textContent='Không nạp được module band.';return;}
box.innerHTML=P.render(d,'',{audioStreamUrl:function(u){return u;}});P.mount(box,d);})();
</script></body></html>
