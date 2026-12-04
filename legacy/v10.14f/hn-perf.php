<?php
/* Học Nhạc · Tối ưu ảnh tự động (V10.3).
   - Ảnh PNG/JPG lớn trong uploads/ và assets/ được thay bằng bản WebP đã thu nhỏ (cache tại imgcache/).
   - Không sửa dữ liệu, không đổi file gốc. Nếu thiếu GD/WebP hoặc có lỗi gì → giữ nguyên ảnh gốc.
   - Tắt toàn bộ: tạo file data/perf_off.flag hoặc đặt HN_IMG_OPT=0 trong môi trường. */
if (!function_exists('hn_img_enabled')) {
  function hn_img_enabled() {
    static $on = null;
    if ($on !== null) { return $on; }
    $on = function_exists('imagewebp') && function_exists('imagecreatefrompng') && function_exists('imagecreatefromjpeg')
      && getenv('HN_IMG_OPT') !== '0' && !is_file(__DIR__ . '/data/perf_off.flag');
    return $on;
  }
  function hn_img_key($rel, $w, $mtime) { return substr(sha1($rel . '|' . $w . '|' . $mtime), 0, 20); }
  function hn_img_cache_rel($rel, $w, $mtime) { return 'imgcache/' . hn_img_key($rel, $w, $mtime) . '-' . $w . '.webp'; }
  /* Trả về URL tối ưu (tương đối) hoặc null nếu giữ ảnh gốc. */
  function hn_img_variant($url, $w) {
    if (!hn_img_enabled()) { return null; }
    $u = html_entity_decode($url, ENT_QUOTES, 'UTF-8');
    if ($u === '' || preg_match('#^(?:[a-z][a-z0-9+.-]*:|//|data:)#i', $u)) { return null; }
    $path = ltrim(preg_replace('#[?\#].*$#', '', $u), '/');
    if (!preg_match('#^(uploads|assets)/#', $path) || strpos($path, '..') !== false || strpos($path, 'imgcache/') !== false) { return null; }
    if (!preg_match('#\.(png|jpe?g)$#i', $path)) { return null; }
    $abs = __DIR__ . '/' . rawurldecode($path);
    $size = @filesize($abs);
    if ($size === false || $size < 150000) { return null; }
    $m = (int)@filemtime($abs);
    $cache = hn_img_cache_rel(rawurldecode($path), $w, $m);
    if (is_file(__DIR__ . '/' . $cache) && filesize(__DIR__ . '/' . $cache) > 0) { return $cache; }
    return 'img.php?f=' . rawurlencode(rawurldecode($path)) . '&w=' . (int)$w . '&m=' . $m;
  }
  function hn_img_filter($html) {
    if (!is_string($html) || $html === '' || !hn_img_enabled()) { return $html; }
    try {
      $out = preg_replace_callback('#<img\b[^>]*>#i', function ($mm) {
        $tag = $mm[0];
        $lazy = stripos($tag, 'loading="lazy"') !== false || stripos($tag, "loading='lazy'") !== false;
        return preg_replace_callback('#\bsrc=(["\'])([^"\']+)\1#i', function ($m2) use ($lazy) {
          $v = hn_img_variant($m2[2], $lazy ? 900 : 1400);
          return $v ? 'src=' . $m2[1] . htmlspecialchars($v, ENT_QUOTES, 'UTF-8') . $m2[1] : $m2[0];
        }, $tag);
      }, $html);
      if ($out === null) { return $html; }
      $html = $out;
      $out = preg_replace_callback('#\b(data-bg=(["\']))([^"\']+)\2#i', function ($m) {
        $v = hn_img_variant($m[3], 1600);
        return $v ? $m[1] . htmlspecialchars($v, ENT_QUOTES, 'UTF-8') . $m[2] : $m[0];
      }, $html);
      if ($out === null) { return $html; }
      $html = $out;
      $out = preg_replace_callback('#url\((\\\\?[\'"]?)([^\'")\s]+)(\\\\?[\'"]?)\)#i', function ($m) {
        $v = hn_img_variant($m[2], 1600);
        return $v ? 'url(' . $m[1] . $v . $m[3] . ')' : $m[0];
      }, $html);
      if ($out === null) { return $html; }
      $html = $out;
      $out = preg_replace_callback('#(<link\b[^>]*\brel=["\']preload["\'][^>]*\bhref=)(["\'])([^"\']+)\2#i', function ($m) {
        $v = hn_img_variant($m[3], 1600);
        return $v ? $m[1] . $m[2] . htmlspecialchars($v, ENT_QUOTES, 'UTF-8') . $m[2] : $m[0];
      }, $html);
      return $out === null ? $html : $out;
    } catch (Throwable $e) { return $html; }
  }
  function hn_perf_start() {
    static $started = false;
    if ($started || !hn_img_enabled()) { return; }
    if (PHP_SAPI === 'cli') { return; }
    $started = true;
    ob_start('hn_img_filter');
  }
}
