<?php
/* Học Nhạc · Web App Manifest (V10.2).
   Dùng .php thay cho manifest.json vì .htaccess chặn mọi file .json (trả 403). */
header('Content-Type: application/manifest+json; charset=utf-8');
header('Cache-Control: public, max-age=3600');
echo json_encode(array(
  'id' => '/',
  'name' => 'Học Nhạc – Thành Nam Music',
  'short_name' => 'Học Nhạc',
  'description' => 'Vững nền tảng – Thỏa đam mê. Piano, đệm hát, band, kèn, trống, xướng âm.',
  'start_url' => './?source=pwa',
  'scope' => './',
  'display' => 'standalone',
  'display_override' => array('standalone', 'minimal-ui'),
  'orientation' => 'any',
  'background_color' => '#f5f7fb',
  'theme_color' => '#0b57d0',
  'lang' => 'vi',
  'categories' => array('education', 'music'),
  'icons' => array(
    array('src' => 'assets/icons/icon-192.png', 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'),
    array('src' => 'assets/icons/icon-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'),
    array('src' => 'assets/icons/icon-maskable-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'),
  ),
  'shortcuts' => array(
    array('name' => 'Luyện tập', 'url' => './learn.php', 'icons' => array(array('src' => 'assets/icons/icon-192.png', 'sizes' => '192x192'))),
    array('name' => 'Thư viện', 'url' => './thu-vien.php', 'icons' => array(array('src' => 'assets/icons/icon-192.png', 'sizes' => '192x192'))),
  ),
), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
