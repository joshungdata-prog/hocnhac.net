<?php
// Read-only deployment verification. Only the signed-in site administrator can see it.
require_once __DIR__.'/api/config.php';
$user=current_user();
if(!$user){header('Location: /login.php');exit;}
if(($user['role']??'')!=='admin'||!user_is_active($user)){http_response_code(403);exit('Không có quyền truy cập.');}
header('Content-Type: text/html; charset=UTF-8');header('Cache-Control: no-store');header('X-Robots-Tag: noindex, nofollow');
$manifestPath=__DIR__.'/core/install-v939.json';
$manifest=is_file($manifestPath)?json_decode((string)file_get_contents($manifestPath),true):null;
$issues=[];$checked=0;
if(!is_array($manifest)||!is_array($manifest['files']??null))$issues[]=['core/install-v939.json','Thiếu danh sách kiểm tra V9-39. Chép đủ thư mục core/.'];
else foreach($manifest['files'] as $relative=>$expected){
 if(!is_string($relative)||strpos($relative,'..')!==false||substr($relative,0,1)==='/')continue;
 $file=__DIR__.'/'.$relative;$checked++;
 if(!is_file($file))$issues[]=[$relative,'THIẾU TỆP'];
 elseif(!is_readable($file))$issues[]=[$relative,'KHÔNG ĐỌC ĐƯỢC'];
 elseif(!hash_equals((string)$expected,(string)hash_file('sha256',$file)))$issues[]=[$relative,'KHÁC BỘ V9-39 — có thể chưa chép đè hoặc đã tùy chỉnh.'];
}
$e=fn($s)=>htmlspecialchars((string)$s,ENT_QUOTES,'UTF-8');
?><!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kiểm tra bộ code V9-39</title><style>body{font:15px/1.6 system-ui;margin:24px auto;padding:0 16px;max-width:1100px;color:#233346}h1{font-size:24px}table{border-collapse:collapse;width:100%}td,th{padding:9px;border:1px solid #d2dee7;text-align:left;overflow-wrap:anywhere}.status{padding:14px;background:#eaf4ef;border-radius:9px}.warn{background:#fff0df}a{color:#246493}</style><h1>Kiểm tra bộ code V9-39 FULL</h1><p>Chỉ đọc tệp chương trình; không sửa dữ liệu, học liệu hay tài khoản.</p><p class="status <?=$issues?'warn':''?>"><?php if($issues): ?>Phát hiện <?=count($issues)?> tệp cần kiểm tra trong <?=$checked?> tệp. Chép lại đúng tệp từ bộ FULL vào vị trí tương ứng.<?php else: ?>Đã kiểm tra <?=$checked?> tệp: đủ và khớp bộ V9-39.<?php endif; ?></p>
<?php if($issues): ?><table><tr><th>Tệp</th><th>Kết quả</th></tr><?php foreach($issues as [$file,$message]): ?><tr><td><?=$e($file)?></td><td><?=$e($message)?></td></tr><?php endforeach; ?></table><?php endif; ?>
<h2>Môi trường</h2><table><tr><td>PHP</td><td><?=$e(PHP_VERSION)?> <?=version_compare(PHP_VERSION,'8.0','>=')?'':'— cần PHP 8.0 trở lên'?></td></tr><?php foreach(['json','session','mbstring','dom','curl'] as $ext): ?><tr><td><?=$e($ext)?></td><td><?=extension_loaded($ext)?'Có':'Chưa bật — kiểm tra cấu hình PHP trên hosting'?></td></tr><?php endforeach; ?><?php foreach(['data','uploads'] as $dir): ?><tr><td><?=$e($dir)?></td><td><?=!is_dir(__DIR__.'/'.$dir)?'Không thấy thư mục':(is_writable(__DIR__.'/'.$dir)?'Có quyền ghi':'Không có quyền ghi')?></td></tr><?php endforeach; ?></table><p>Đủ tệp không có nghĩa mọi dữ liệu và cấu hình hosting đều hợp lệ. Nếu trang còn lỗi 500, cần đối chiếu dòng PHP Fatal error đúng lúc mở trang.</p><p><a href="index.php">Trang chủ</a> · <a href="thu-vien.php">Thư viện</a> · <a href="admin/">Quản trị</a> · <a href="learn.php">Phòng học</a></p></html>
