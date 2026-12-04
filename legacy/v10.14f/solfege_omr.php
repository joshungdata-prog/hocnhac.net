<?php
require __DIR__.'/web.php';
web_require(['admin','teacher','student']);
header('Content-Type: application/json; charset=utf-8');
function sfj($ok,$data=[],$status=200){http_response_code($status);echo json_encode($ok?['success'=>true]+$data:['success'=>false]+$data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);exit;}
function sf_safe_name($name){$base=pathinfo((string)$name,PATHINFO_FILENAME);$base=preg_replace('/[^\pL\pN._-]+/u','-',$base);$base=trim($base,'-.');return $base!==''?$base:'score';}
function sf_api_url(){ $env=trim((string)(getenv('TNM_OMR_API_URL')?:'')); if($env!=='') return $env; $path=__DIR__.'/data/omr_engine_settings.json'; if(is_file($path)){ $d=json_decode((string)file_get_contents($path),true); $u=trim((string)($d['api_url']??'')); if($u!=='') return $u; } return ''; }
function sf_extract_mxl($mxl){ if(!class_exists('ZipArchive')) return null; $z=new ZipArchive(); if($z->open($mxl)!==true) return null; $xml=''; for($i=0;$i<$z->numFiles;$i++){ $n=$z->getNameIndex($i); if(!$n||str_starts_with($n,'META-INF/')||!preg_match('/\.(xml|musicxml)$/i',$n)) continue; $raw=$z->getFromIndex($i); if(stripos($raw,'score-partwise')!==false||stripos($raw,'score-timewise')!==false){ $xml=$raw; break; } } $z->close(); return $xml!==''?$xml:null; }
function sf_omr_call_api($api,$filePath,$fileName,$mime){
  if(!function_exists('curl_init')) return ['error'=>'Máy chủ chưa bật cURL để gọi OMR engine.'];
  $post=['file'=>new CURLFile($filePath,$mime,$fileName)];
  $ch=curl_init($api);
  curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>$post,CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>15,CURLOPT_TIMEOUT=>240]);
  $raw=curl_exec($ch); $code=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE); $err=curl_error($ch); curl_close($ch);
  if($raw===false||$code<200||$code>=300) return ['error'=>'OMR engine lỗi'.($err?': '.$err:'').' (HTTP '.$code.')'];
  $j=json_decode($raw,true);
  if(is_array($j)){
    $xml=(string)($j['musicxml']??$j['xml']??'');
    if($xml!=='' && (str_contains($xml,'<score-partwise')||str_contains($xml,'<score-timewise'))) return ['xml'=>$xml];
    $b64=(string)($j['musicxml_base64']??'');
    if($b64!==''){ $dec=base64_decode($b64,true); if($dec!==false && (str_contains($dec,'<score-partwise')||str_contains($dec,'<score-timewise'))) return ['xml'=>$dec]; }
    $url=(string)($j['url']??$j['musicxml_url']??'');
    if($url!=='' && function_exists('curl_init')){ $c=curl_init($url); curl_setopt_array($c,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>60]); $d=curl_exec($c); $hc=(int)curl_getinfo($c,CURLINFO_HTTP_CODE); curl_close($c); if($d!==false&&$hc>=200&&$hc<300&&(str_contains($d,'<score-partwise')||str_contains($d,'<score-timewise'))) return ['xml'=>$d]; }
  }
  if(str_contains((string)$raw,'<score-partwise')||str_contains((string)$raw,'<score-timewise')) return ['xml'=>$raw];
  return ['error'=>'OMR engine chưa trả về MusicXML hợp lệ.'];
}
if($_SERVER['REQUEST_METHOD']!=='POST') sfj(false,['message'=>'POST required'],405);
$action=(string)($_POST['action']??'');
if($action!=='scan') sfj(false,['message'=>'Action không hợp lệ'],400);
if(empty($_FILES['score']['tmp_name']) || !is_uploaded_file($_FILES['score']['tmp_name'])) sfj(false,['message'=>'Hãy chọn file bản nhạc'],400);
$file=$_FILES['score'];
if((int)($file['size']??0)>20*1024*1024) sfj(false,['message'=>'File tối đa 20MB'],400);
$name=(string)($file['name']??'score'); $ext=strtolower(pathinfo($name,PATHINFO_EXTENSION));
$allow=['xml','musicxml','mxl','jpg','jpeg','png','webp','pdf'];
if(!in_array($ext,$allow,true)) sfj(false,['message'=>'Chỉ nhận .musicxml, .xml, .mxl, .jpg, .png, .webp hoặc .pdf'],400);
if(in_array($ext,['xml','musicxml'],true)){
  $xml=(string)file_get_contents($file['tmp_name']);
  if(!str_contains($xml,'<score-partwise')&&!str_contains($xml,'<score-timewise')) sfj(false,['message'=>'File XML chưa đúng định dạng MusicXML'],400);
  sfj(true,['xml_text'=>$xml,'source'=>'musicxml']);
}
if($ext==='mxl'){
  $xml=sf_extract_mxl($file['tmp_name']);
  if(!$xml) sfj(false,['message'=>'Không giải nén được file MXL'],400);
  sfj(true,['xml_text'=>$xml,'source'=>'mxl']);
}
$api=sf_api_url();
if($api==='') sfj(false,['message'=>'Hosting chưa kết nối OMR engine nên chưa quét được JPG/PDF. Hãy nối OMR engine trước.'],503);
$mime=(string)($file['type']??'application/octet-stream');
$dir=UPLOAD_DIR.'/solfege_omr'; if(!is_dir($dir)) @mkdir($dir,0755,true);
$base=sf_safe_name($name).'-'.date('Ymd-His').'-'.bin2hex(random_bytes(3));
$tmp=$dir.'/'.$base.'.'.$ext;
if(!move_uploaded_file($file['tmp_name'],$tmp)) sfj(false,['message'=>'Không lưu được file quét tạm'],500);
$out=sf_omr_call_api($api,$tmp,basename($tmp),$mime);
if(!empty($out['error'])) sfj(false,['message'=>$out['error']],500);
$xml=(string)($out['xml']??'');
if($xml==='') sfj(false,['message'=>'OMR không tạo được MusicXML'],500);
file_put_contents($dir.'/'.$base.'.musicxml',$xml,LOCK_EX);
sfj(true,['xml_text'=>$xml,'xml_url'=>'/uploads/solfege_omr/'.$base.'.musicxml','source'=>'scan']);
