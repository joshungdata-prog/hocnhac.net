<?php
/* Học Nhạc · Tạo bản WebP thu nhỏ cho ảnh lớn (V10.3). Chỉ phục vụ ảnh PNG/JPG trong uploads/ và assets/. */
$root = __DIR__;
$rel = isset($_GET['f']) ? (string)$_GET['f'] : '';
$w = isset($_GET['w']) ? (int)$_GET['w'] : 0;
if (!in_array($w, array(480, 720, 900, 1280, 1400, 1600), true)) { $w = 900; }
function hn_orig($rel) { header('Location: ' . str_replace('%2F', '/', rawurlencode($rel)), true, 302); exit; }
if ($rel === '' || strpos($rel, '..') !== false || strpos($rel, "\0") !== false || !preg_match('#^(uploads|assets)/#', $rel) || strpos($rel, 'imgcache/') !== false || !preg_match('#\.(png|jpe?g)$#i', $rel)) {
  http_response_code(404); exit;
}
$abs = $root . '/' . $rel;
if (!is_file($abs)) { http_response_code(404); exit; }
$real = realpath($abs);
$base = realpath($root);
if ($real === false || $base === false || strpos($real, $base . DIRECTORY_SEPARATOR) !== 0) { http_response_code(404); exit; }
require_once $root . '/hn-perf.php';
if (!hn_img_enabled()) { hn_orig($rel); }
$m = (int)filemtime($abs);
$cacheRel = hn_img_cache_rel($rel, $w, $m);
$cache = $root . '/' . $cacheRel;
function hn_send($file) {
  header('Content-Type: image/webp');
  header('Cache-Control: public, max-age=31536000, immutable');
  header('Content-Length: ' . filesize($file));
  readfile($file); exit;
}
if (is_file($cache) && filesize($cache) > 0) { hn_send($cache); }
@set_time_limit(60);
@ini_set('memory_limit', '512M');
$info = @getimagesize($abs);
if (!$info || $info[0] < 1 || $info[1] < 1 || $info[0] * $info[1] > 40000000) { hn_orig($rel); }
$src = $info[2] === IMAGETYPE_PNG ? @imagecreatefrompng($abs) : ($info[2] === IMAGETYPE_JPEG ? @imagecreatefromjpeg($abs) : false);
if (!$src) { hn_orig($rel); }
$sw = imagesx($src); $sh = imagesy($src);
if ($sw > $w) {
  $nh = max(1, (int)round($sh * $w / $sw));
  $dst = imagecreatetruecolor($w, $nh);
  imagealphablending($dst, false); imagesavealpha($dst, true);
  imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
  imagecopyresampled($dst, $src, 0, 0, 0, 0, $w, $nh, $sw, $sh);
  imagedestroy($src); $src = $dst;
} else {
  if (!imageistruecolor($src)) { imagepalettetotruecolor($src); }
  imagealphablending($src, false); imagesavealpha($src, true);
}
$dir = dirname($cache);
if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
$tmp = $cache . '.' . getmypid() . '.tmp';
$ok = is_dir($dir) && is_writable($dir) && @imagewebp($src, $tmp, 80);
imagedestroy($src);
if ($ok && is_file($tmp) && filesize($tmp) > 0 && filesize($tmp) < filesize($abs)) {
  @rename($tmp, $cache);
  if (is_file($cache)) { hn_send($cache); }
}
@unlink($tmp);
hn_orig($rel);
