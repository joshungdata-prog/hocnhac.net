<?php
/* Học Nhạc · App shell (V10.3). Được chèn trước </head> của các trang người dùng.
   Chỉ in thẻ HTML, không đọc dữ liệu, không bắt đầu session. An toàn nếu bị include nhiều lần. */
if (!defined('HN_APP_HEAD')) {
  define('HN_APP_HEAD', 1);
  if (is_file(__DIR__ . '/hn-perf.php')) { require_once __DIR__ . '/hn-perf.php'; if (function_exists('hn_perf_start')) { hn_perf_start(); } }
  $hnV = function ($f) { $p = __DIR__ . '/' . $f; return is_file($p) ? substr(md5_file($p), 0, 10) : '1'; };
?>
<link rel="manifest" href="manifest.php">
<link rel="icon" type="image/png" sizes="32x32" href="assets/icons/favicon-32.png">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Học Nhạc">
<meta name="format-detection" content="telephone=no">
<link rel="stylesheet" href="assets/app-shell.css?v=<?php echo $hnV('assets/app-shell.css'); ?>">
<link rel="stylesheet" href="assets/hn-ui.css?v=<?php echo $hnV('assets/hn-ui.css'); ?>">
<script defer src="assets/hn-count.js?v=<?php echo $hnV('assets/hn-count.js'); ?>"></script>
<script defer src="assets/app-shell.js?v=<?php echo $hnV('assets/app-shell.js'); ?>"></script>
<?php if (basename(isset($_SERVER['SCRIPT_NAME']) ? $_SERVER['SCRIPT_NAME'] : '') === 'index.php') { ?>
<link rel="stylesheet" href="assets/home-fx.css?v=<?php echo $hnV('assets/home-fx.css'); ?>">
<script defer src="assets/home-fx.js?v=<?php echo $hnV('assets/home-fx.js'); ?>"></script>
<?php } ?>
<?php } ?>
