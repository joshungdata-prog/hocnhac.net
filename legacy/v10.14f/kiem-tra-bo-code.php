<?php
// Standalone deployment check: no application bootstrap, authentication, data or uploads.
header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Robots-Tag: noindex, nofollow');
$root=__DIR__;
$critical=array('index.php','web.php','login.php','register.php','forgot.php','teacher.php','learn.php','thu-vien.php','admin/index.php','api/config.php','api/index.php','catalog-lib.php','home_layout.php','icon_posts.php','lesson-access.php','lesson-media-save.php','media-stream.php','lesson-modules/loader.php','assets/front.js','lesson-modules/brass/index.js','lesson-modules/brass/read-music.js','lesson-modules/brass/voices/manifest.txt');
$manifestFile=$root.'/core/install-v939.json';
$manifest=is_readable($manifestFile)?json_decode(file_get_contents($manifestFile),true):null;
$expected=is_array($manifest)&&isset($manifest['version'])&&$manifest['version']==='V9-39-FULL'&&isset($manifest['files'])&&is_array($manifest['files'])?$manifest['files']:array();
$checked=0;$missing=array();$unreadable=array();$different=array();
if(!$expected)$missing[]='core/install-v939.json';
$paths=$expected?$expected:array_fill_keys($critical,'');
foreach($paths as $relative=>$hash){
 if(!is_string($relative)||strpos($relative,'..')!==false||substr($relative,0,1)==='/')continue;
 // The package deliberately excludes private lesson data and uploaded media.
 if(strpos($relative,'data/')===0||strpos($relative,'uploads/')===0)continue;
 $checked++;$file=$root.'/'.$relative;
 if(!is_file($file))$missing[]=$relative;
 elseif(!is_readable($file))$unreadable[]=$relative;
 elseif($hash!==''&&!hash_equals((string)$hash,(string)hash_file('sha256',$file)))$different[]=$relative;
}
$ok=$expected&&!$missing&&!$unreadable&&!$different;
function tnm_install_text($s){return htmlspecialchars((string)$s,ENT_QUOTES,'UTF-8');}
?><!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kiểm tra bộ FULL V9-39</title><style>body{font:15px/1.6 system-ui;color:#24364a;max-width:1050px;margin:28px auto;padding:0 16px}h1{font-size:25px}.result{padding:16px;border-radius:10px;background:#fff0dc}.ok{background:#e6f4ec}li{overflow-wrap:anywhere}code{background:#edf1f4;padding:2px 5px}a{color:#1d6296}table{border-collapse:collapse;width:100%}td{padding:7px;border:1px solid #d5dfe6}</style></head><body><h1>Kiểm tra bộ FULL V9-39</h1><p>Trang này hoạt động độc lập, kể cả khi trang chủ hoặc đăng nhập chưa mở được. Chỉ đọc tệp chương trình; không khởi tạo ứng dụng và không truy cập dữ liệu bài học, tài khoản hay uploads.</p><div class="result <?=$ok?'ok':''?>"><?php if($ok): ?><strong>ĐỦ VÀ KHỚP BỘ V9-39 FULL.</strong> Đã kiểm tra <?=$checked?> tệp.<?php else: ?><strong>BỘ CODE CHƯA ĐẦY ĐỦ HOẶC CHƯA KHỚP V9-39.</strong><br>Đã kiểm tra <?=$checked?> tệp: <?=count($missing)?> thiếu, <?=count($unreadable)?> không đọc được, <?=count($different)?> khác phiên bản.<?php endif; ?></div>
<?php foreach(array('Thiếu tệp'=>$missing,'Không đọc được'=>$unreadable,'Khác bộ V9-39 (có thể chưa chép đè hoặc đã tùy chỉnh)'=>$different) as $title=>$items): if(!$items)continue; ?><h2><?=tnm_install_text($title)?></h2><ul><?php foreach($items as $file): ?><li><?=tnm_install_text($file)?></li><?php endforeach; ?></ul><?php endforeach; ?>
<?php if(!$ok): ?><p>Giải nén lại toàn bộ ZIP vào <code>public_html/</code>, chọn chép đè tệp chương trình. <code>web.php</code>, <code>login.php</code> và <code>index.php</code> phải nằm cùng cấp. Nếu báo thiếu nhiều tệp, kiểm tra tiến trình giải nén đã hoàn tất và đúng thư mục website. Giữ nguyên <code>data/</code> và <code>uploads/</code>.</p><?php endif; ?>
<h2>Môi trường</h2><table><tr><td>PHP</td><td><?=tnm_install_text(PHP_VERSION)?> — <?=version_compare(PHP_VERSION,'8.0','>=')?'đáp ứng PHP 8+':'ứng dụng cần PHP 8+'?></td></tr><?php foreach(array('json','session','mbstring','dom','curl') as $ext): ?><tr><td><?=tnm_install_text($ext)?></td><td><?=extension_loaded($ext)?'Có':'Chưa bật — kiểm tra cấu hình PHP cho chức năng có sử dụng'?></td></tr><?php endforeach; ?></table><p>Kiểm tra đủ tệp không thay thế việc kiểm tra cấu hình hoặc nhật ký lỗi. Nếu đã đủ tệp mà vẫn lỗi 500, cần dòng PHP Fatal error đúng thời điểm mở trang.</p><p><a href="index.php">Trang chủ</a> · <a href="login.php">Đăng nhập</a> · <a href="admin/">Quản trị</a> · <a href="thu-vien.php">Thư viện</a></p></body></html>
