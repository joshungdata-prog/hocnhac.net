<?php
/* Học Nhạc — kiểm tra triển khai ĐỘC LẬP (không nạp web.php, không đọc dữ liệu người dùng).
   Mở: /hn-check.php   — XÓA file này sau khi dùng xong. */
@ini_set('display_errors', '1');
error_reporting(E_ALL);
header('Content-Type: text/html; charset=UTF-8');
header('X-Robots-Tag: noindex');
$root = __DIR__;
function hn_e($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

$rows = array();
$rows[] = array('Phiên bản PHP (cần >= 8.0)', PHP_VERSION, version_compare(PHP_VERSION, '8.0.0', '>='));
foreach (array('mbstring', 'curl', 'zip', 'fileinfo', 'json', 'tokenizer') as $x) {
  $rows[] = array('Extension ' . $x, extension_loaded($x) ? 'có' : 'THIẾU', extension_loaded($x));
}
foreach (array('data', 'uploads') as $d) {
  $p = $root . '/' . $d;
  $rows[] = array('Thư mục ' . $d . ' (tồn tại, ghi được)', !is_dir($p) ? 'THIẾU' : (is_writable($p) ? 'có, ghi được' : 'có nhưng KHÔNG ghi được'), is_dir($p) && is_writable($p));
}
foreach (array('.htaccess', 'index.php', 'web.php', 'api/config.php', 'api/index.php', 'learn.php', 'manifest.php', 'app-head.php', 'lesson-modules/loader.php', 'lesson-modules/band/index.js', 'data/users.json') as $f) {
  $ok = is_file($root . '/' . $f);
  $rows[] = array('File ' . $f, $ok ? 'có' : 'THIẾU', $ok);
}

/* 1) Toàn vẹn file theo danh sách SHA-256 đi kèm gói (phát hiện giải nén dở / ghi đè nhầm) */
$mf = $root . '/core/install-v103.json';
$expected = array();
if (is_readable($mf)) { $j = json_decode((string)file_get_contents($mf), true); if (is_array($j) && isset($j['files']) && is_array($j['files'])) { $expected = $j['files']; } }
$missing = array(); $different = array(); $checked = 0;
foreach ($expected as $rel => $hash) {
  if (!is_string($rel) || strpos($rel, '..') !== false) { continue; }
  $checked++;
  $f = $root . '/' . $rel;
  if (!is_file($f)) { $missing[] = $rel; }
  elseif (!hash_equals((string)$hash, (string)hash_file('sha256', $f))) { $different[] = $rel; }
}

/* 2) Cú pháp PHP của mọi file .php (trên đúng phiên bản PHP của hosting) */
$bad = array(); $lint = 0;
if (function_exists('token_get_all')) {
  $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
  foreach ($it as $fi) {
    $path = $fi->getPathname();
    if (substr($path, -4) !== '.php') { continue; }
    $rel = str_replace($root . '/', '', $path);
    if (strpos($rel, 'uploads/') === 0) { continue; }
    $lint++;
    try { token_get_all((string)file_get_contents($path), defined('TOKEN_PARSE') ? TOKEN_PARSE : 0); }
    catch (Throwable $t) { $bad[] = array($rel, $t->getMessage(), $t->getLine()); }
  }
}

/* 3) File LẠ không thuộc bản phát hành (file tạm/rác do trình giải nén, bản sao "(1)", ._tên, .tmp...). Chỉ LIỆT KÊ, không xóa. */
$extra = array();
if ($expected) {
  $skip = array('data', 'uploads', 'imgcache', 'htaccess-mau', 'cgi-bin', '.well-known');
  $it2 = new RecursiveIteratorIterator(new RecursiveCallbackFilterIterator(
    new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
    function ($cur) use ($root, $skip) {
      $rel = str_replace($root . '/', '', $cur->getPathname());
      if ($cur->isDir()) { return !in_array(explode('/', $rel)[0], $skip, true); }
      return true;
    }
  ));
  foreach ($it2 as $fi) {
    $rel = str_replace($root . '/', '', $fi->getPathname());
    if (isset($expected[$rel]) || $rel === 'core/install-v103.json' || $rel === 'core/remove-list.txt' || strpos($rel, 'htaccess-mau/') === 0 || $rel === 'imgcache/README.txt' || preg_match('/\.zip$/i', $rel) || $rel === 'hn-unzip.php' || $rel === 'hn-fix.php' || strpos($rel, 'README') === 0 || basename($rel) === '.htaccess' || $rel === 'error_log' || $rel === 'php_errorlog') { continue; }
    $extra[] = $rel . '  (' . (int)$fi->getSize() . ' B)';
    if (count($extra) >= 300) { break; }
  }
  sort($extra);
}
?><!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kiểm tra Học Nhạc</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:18px;background:#f5f7fb;color:#0f172a}table{border-collapse:collapse;width:100%;max-width:820px;background:#fff;margin-bottom:6px}td,th{padding:8px 10px;border:1px solid #e3e9f2;text-align:left;word-break:break-all}.ok{color:#0a7a3b;font-weight:700}.no{color:#c5221f;font-weight:700}h2{margin:22px 0 8px}</style></head><body>
<h1>Kiểm tra triển khai Học Nhạc V10.14</h1>
<table><tr><th>Mục</th><th>Kết quả</th><th></th></tr>
<?php foreach ($rows as $r): ?><tr><td><?php echo hn_e($r[0]); ?></td><td><?php echo hn_e($r[1]); ?></td><td class="<?php echo $r[2] ? 'ok' : 'no'; ?>"><?php echo $r[2] ? 'OK' : 'LỖI'; ?></td></tr><?php endforeach; ?>
</table>

<h2>Toàn vẹn file (<?php echo (int)$checked; ?> file)</h2>
<?php if (!$expected): ?><p class="no">Không đọc được core/install-v103.json.</p>
<?php elseif (!$missing && !$different): ?><p class="ok">Tất cả file khớp với bản phát hành.</p>
<?php else: ?>
  <?php if ($missing): ?><p class="no">Thiếu <?php echo count($missing); ?> file (giải nén chưa xong?):</p><ul><?php foreach (array_slice($missing, 0, 40) as $m): ?><li><?php echo hn_e($m); ?></li><?php endforeach; ?></ul><?php endif; ?>
  <?php if ($different): ?><p class="no">Khác bản phát hành <?php echo count($different); ?> file (bị sửa hoặc tải dở):</p><ul><?php foreach (array_slice($different, 0, 40) as $m): ?><li><?php echo hn_e($m); ?></li><?php endforeach; ?></ul><?php endif; ?>
<?php endif; ?>

<h2>File lạ không thuộc bản phát hành</h2>
<?php if (!$expected): ?><p class="no">Không có danh sách để so sánh.</p>
<?php elseif (!$extra): ?><p class="ok">Không có file lạ.</p>
<?php else: ?><p class="no"><?php echo count($extra); ?> file lạ (có thể là file rác do giải nén; kiểm tra rồi xóa tay trong File Manager, KHÔNG xóa data/ và uploads/):</p><ul><?php foreach ($extra as $m): ?><li><?php echo hn_e($m); ?></li><?php endforeach; ?></ul><?php endif; ?>

<h2>Cú pháp PHP (<?php echo (int)$lint; ?> file, PHP <?php echo hn_e(PHP_VERSION); ?>)</h2>
<?php if (!function_exists('token_get_all')): ?><p class="no">Không có extension tokenizer — bỏ qua bước này.</p>
<?php elseif (!$bad): ?><p class="ok">Không file nào lỗi cú pháp.</p>
<?php else: ?><table><tr><th>File</th><th>Lỗi</th><th>Dòng</th></tr><?php foreach ($bad as $b): ?><tr><td><?php echo hn_e($b[0]); ?></td><td class="no"><?php echo hn_e($b[1]); ?></td><td><?php echo (int)$b[2]; ?></td></tr><?php endforeach; ?></table><?php endif; ?>

<p style="color:#5b6b82;max-width:820px">Nếu mọi mục đều OK mà web vẫn lỗi 500: xem <code>error_log</code> trong public_html (hoặc hPanel → Advanced → Error logs) và gửi vài dòng cuối.</p>
</body></html>
