<?php
function tnm_media_deny($message='Không có quyền truy cập học liệu.',$status=403){
  http_response_code($status);header('Cache-Control: no-store, private');header('Content-Type: text/plain; charset=utf-8');exit($message);
}
function tnm_drive_id_from_url($url){
  $url=trim((string)$url);if($url==='')return '';
  $p=@parse_url($url);$host=strtolower((string)($p['host']??''));
  if(strpos($host,'drive.google.com')===false&&strpos($host,'drive.usercontent.google.com')===false)return '';
  if(preg_match('~/file/d/([A-Za-z0-9_-]+)~',(string)($p['path']??''),$m))return $m[1];
  parse_str((string)($p['query']??''),$q);$id=(string)($q['id']??'');
  return preg_replace('/[^A-Za-z0-9_-]/','',$id);
}
function tnm_media_mime($path){
  if(function_exists('mime_content_type')){$m=@mime_content_type($path);if($m&&$m!=='application/octet-stream')return $m;}
  $e=strtolower(pathinfo($path,PATHINFO_EXTENSION));
  return [
    'xml'=>'application/xml; charset=utf-8','musicxml'=>'application/vnd.recordare.musicxml+xml','mxl'=>'application/vnd.recordare.musicxml',
    'mid'=>'audio/midi','midi'=>'audio/midi','mp3'=>'audio/mpeg','wav'=>'audio/wav','m4a'=>'audio/mp4','aac'=>'audio/aac','ogg'=>'audio/ogg',
    'mp4'=>'video/mp4','webm'=>'video/webm','pdf'=>'application/pdf','mscz'=>'application/octet-stream','enc'=>'application/octet-stream'
  ][$e]??'application/octet-stream';
}
function tnm_stream_local_inline($file){
  header('Cache-Control: private, max-age=0, must-revalidate');$size=filesize($file);$start=0;$end=max(0,$size-1);$status=200;
  $etag='"'.hash('sha256',$file.'|'.$size.'|'.filemtime($file)).'"';header('ETag: '.$etag);if(empty($_SERVER['HTTP_RANGE'])&&trim((string)($_SERVER['HTTP_IF_NONE_MATCH']??''))===$etag){http_response_code(304);exit;}
  $range=(string)($_SERVER['HTTP_RANGE']??'');
  if($range!==''&&preg_match('/bytes=(\d*)-(\d*)/i',$range,$m)){
    if($m[1]===''&&$m[2]!==''){$len=min($size,(int)$m[2]);$start=max(0,$size-$len);}else{$start=$m[1]!==''?(int)$m[1]:0;$end=$m[2]!==''?min($end,(int)$m[2]):$end;}
    if($start>$end||$start>=$size){header('Content-Range: bytes */'.$size);tnm_media_deny('Khoảng dữ liệu không hợp lệ.',416);}
    $status=206;
  }
  http_response_code($status);header('Content-Type: '.tnm_media_mime($file));header('Accept-Ranges: bytes');
  header('Content-Length: '.(($end-$start)+1));if($status===206)header('Content-Range: bytes '.$start.'-'.$end.'/'.$size);
  header('Content-Disposition: inline');
  header('Cache-Control: private, max-age=0, must-revalidate');header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow, noarchive');header('Cross-Origin-Resource-Policy: same-origin');
  if($_SERVER['REQUEST_METHOD']==='HEAD')exit;
  $fp=fopen($file,'rb');if(!$fp)tnm_media_deny('Không mở được học liệu.',500);fseek($fp,$start);$remain=($end-$start)+1;
  while($remain>0&&!feof($fp)){$buf=fread($fp,min(1024*256,$remain));if($buf===false||$buf==='')break;echo $buf;$remain-=strlen($buf);@ob_flush();@flush();}
  fclose($fp);exit;
}
function tnm_stream_drive_inline($id){
  if(!function_exists('curl_init'))tnm_media_deny('Máy chủ chưa hỗ trợ truyền học liệu.',500);
  $url='https://drive.usercontent.google.com/download?id='.rawurlencode($id).'&export=download&confirm=t';$range=(string)($_SERVER['HTTP_RANGE']??'');$headers=[];$status=200;$sent=false;
  $ch=curl_init($url);curl_setopt_array($ch,[CURLOPT_FOLLOWLOCATION=>true,CURLOPT_MAXREDIRS=>8,CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>0,CURLOPT_RETURNTRANSFER=>false,CURLOPT_USERAGENT=>'Mozilla/5.0 Hoc Nhac Protected Lesson Stream',CURLOPT_HTTPHEADER=>array_values(array_filter([$range?'Range: '.$range:null,'Accept: audio/*,video/*,application/pdf,application/xml,application/octet-stream;q=0.9,*/*;q=0.5'])),
    CURLOPT_HEADERFUNCTION=>function($ch,$line)use(&$headers,&$status,&$sent){$len=strlen($line);$trim=trim($line);if(preg_match('#^HTTP/\S+\s+(\d+)#i',$trim,$m)){$status=(int)$m[1];$headers=[];}elseif(strpos($trim,':')!==false){[$k,$v]=array_map('trim',explode(':',$trim,2));$headers[strtolower($k)]=$v;}return $len;},
    CURLOPT_WRITEFUNCTION=>function($ch,$data)use(&$headers,&$status,&$sent){if(!$sent){$sent=true;http_response_code($status>=200&&$status<600?$status:200);$ct=$headers['content-type']??'application/octet-stream';if(stripos($ct,'text/html')!==false)$ct='application/octet-stream';header('Content-Type: '.$ct);foreach(['content-length'=>'Content-Length','content-range'=>'Content-Range','accept-ranges'=>'Accept-Ranges','etag'=>'ETag','last-modified'=>'Last-Modified'] as $k=>$out)if(!empty($headers[$k]))header($out.': '.$headers[$k]);header('Content-Disposition: inline');header('Cache-Control: private, max-age=0, must-revalidate');header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow, noarchive');header('Cross-Origin-Resource-Policy: same-origin');}echo $data;@ob_flush();@flush();return strlen($data);}
  ]);$ok=curl_exec($ch);if($ok===false&&!$sent){curl_close($ch);tnm_media_deny('Không tải được học liệu từ nguồn lưu trữ.',502);}curl_close($ch);exit;
}

