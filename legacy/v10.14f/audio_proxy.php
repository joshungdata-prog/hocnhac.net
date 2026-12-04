<?php
require __DIR__.'/web.php';
web_require(); // only logged-in users may use the stream proxy

$id = preg_replace('/[^A-Za-z0-9_-]/','', (string)($_GET['id'] ?? ''));
if ($id === '') { http_response_code(400); exit('Missing Google Drive file id'); }

$url = 'https://drive.usercontent.google.com/download?id='.rawurlencode($id).'&export=download&confirm=t';
$range = $_SERVER['HTTP_RANGE'] ?? '';
$finalHeaders = [];
$status = 200;
$sent = false;

$ch = curl_init($url);
curl_setopt_array($ch, [
  CURLOPT_FOLLOWLOCATION => true,
  CURLOPT_MAXREDIRS => 8,
  CURLOPT_CONNECTTIMEOUT => 8,
  CURLOPT_TIMEOUT => 0,
  CURLOPT_RETURNTRANSFER => false,
  CURLOPT_USERAGENT => 'Mozilla/5.0 Thành Nam Music Audio Stream',
  CURLOPT_HTTPHEADER => array_values(array_filter([
    $range ? 'Range: '.$range : null,
    'Accept: audio/*,application/octet-stream;q=0.9,*/*;q=0.5'
  ])),
  CURLOPT_HEADERFUNCTION => function($ch,$line) use (&$finalHeaders,&$status,&$sent) {
    $len = strlen($line);
    $trim = trim($line);
    if (preg_match('#^HTTP/\S+\s+(\d+)#i',$trim,$m)) {
      $status = (int)$m[1];
      $finalHeaders = [];
    } elseif (strpos($trim,':') !== false) {
      [$k,$v] = array_map('trim',explode(':',$trim,2));
      $finalHeaders[strtolower($k)] = $v;
    }
    return $len;
  },
  CURLOPT_WRITEFUNCTION => function($ch,$data) use (&$finalHeaders,&$status,&$sent) {
    if (!$sent) {
      $sent = true;
      if ($status >= 200 && $status < 600) http_response_code($status);
      $ct = $finalHeaders['content-type'] ?? 'application/octet-stream';
      if (stripos($ct,'text/html') !== false) $ct = 'application/octet-stream';
      header('Content-Type: '.$ct);
      foreach (['content-length'=>'Content-Length','content-range'=>'Content-Range','accept-ranges'=>'Accept-Ranges','etag'=>'ETag','last-modified'=>'Last-Modified'] as $k=>$out) {
        if (!empty($finalHeaders[$k])) header($out.': '.$finalHeaders[$k]);
      }
      header('Cache-Control: private, max-age=3600');
      header('X-Content-Type-Options: nosniff');
    }
    echo $data;
    @ob_flush(); @flush();
    return strlen($data);
  }
]);
$ok = curl_exec($ch);
if ($ok === false && !$sent) { http_response_code(502); echo 'Không tải được audio từ Google Drive.'; }
curl_close($ch);
