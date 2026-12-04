<?php
require __DIR__.'/web.php';
$u=web_require(['admin','teacher']);
if(($u['role']??'')==='teacher' && !teacher_approved($u)){http_response_code(403);exit('Tài khoản giáo viên chưa được duyệt.');}

function omr_h($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function omr_json($ok,$data=[],$status=200){http_response_code($status);header('Content-Type: application/json; charset=utf-8');echo json_encode(['success'=>$ok,'data'=>$data],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);exit;}
function omr_err($m,$s=400){omr_json(false,['message'=>$m],$s);}
function omr_safe_name($name){$base=pathinfo((string)$name,PATHINFO_FILENAME);$base=preg_replace('/[^\pL\pN._-]+/u','-',$base);$base=trim($base,'-.');return $base!==''?$base:'score';}
function omr_owner_dir($u){$id=preg_replace('/[^A-Za-z0-9_-]/','',(string)($u['id']??'user'));return 'omr/'.$id;}
function omr_register_media($u,$url,$orig,$category='Bản nhạc tương tác'){
  $a=json_read('media.json',[]);foreach($a as $x)if(($x['url']??'')===$url)return $x;
  $path=parse_url($url,PHP_URL_PATH)?:$url;$full=realpath(__DIR__.$path);$ext=strtolower(pathinfo($path,PATHINFO_EXTENSION));
  $kind=in_array($ext,['jpg','jpeg','png','webp','gif'],true)?'image':(in_array($ext,['mp3','wav','ogg','m4a','aac','flac'],true)?'audio':'document');
  $it=['id'=>uid('media_'),'name'=>basename($path),'original_name'=>basename((string)$orig),'title'=>pathinfo((string)$orig,PATHINFO_FILENAME),'alt'=>'','category'=>$category,'url'=>$url,'folder'=>dirname($url),'library_folder_id'=>'','ext'=>$ext,'kind'=>$kind,'size'=>($full&&is_file($full))?(int)filesize($full):0,'owner_id'=>$u['id']??'','owner_role'=>$u['role']??'','owner_name'=>user_nickname($u),'owner_code'=>$u['access_code']??'','source'=>'omr','created_at'=>date('c')];
  $a[]=$it;json_write('media.json',$a);return $it;
}
function omr_extract_mxl($mxl,$dest){
  if(!class_exists('ZipArchive'))return false;$z=new ZipArchive();if($z->open($mxl)!==true)return false;$xml='';
  for($i=0;$i<$z->numFiles;$i++){ $n=$z->getNameIndex($i); if(!$n||str_starts_with($n,'META-INF/')||!preg_match('/\.(xml|musicxml)$/i',$n))continue; $raw=$z->getFromIndex($i); if(stripos($raw,'score-partwise')!==false||stripos($raw,'score-timewise')!==false){$xml=$raw;break;} }
  $z->close();if($xml==='')return false;return file_put_contents($dest,$xml,LOCK_EX)!==false;
}
function omr_prepare_lyrics($path){
  if(!class_exists('DOMDocument'))return null;
  libxml_use_internal_errors(true);$doc=new DOMDocument();
  $raw=file_get_contents($path);
  if(preg_match('/<!ENTITY/i',$raw)||!$doc->loadXML($raw,LIBXML_NONET))return null;
  $count=0;
  foreach($doc->getElementsByTagName('lyric') as $lyric){
    foreach($lyric->getElementsByTagName('text') as $text){
      $text->setAttribute('font-family','Arial');
      if(trim($text->textContent)!=='')$count++;
    }
  }
  $doc->encoding='UTF-8';
  if($doc->doctype)$doc->removeChild($doc->doctype);
  file_put_contents($path,$doc->saveXML(),LOCK_EX);
  return $count;
}
function omr_valid_musicxml($path){if(!is_file($path)||filesize($path)<20)return false;$s=(string)file_get_contents($path,false,null,0,200000);return stripos($s,'<score-partwise')!==false||stripos($s,'<score-timewise')!==false;}
function omr_engine_settings(){
  $d=json_read('omr_engine_settings.json',[]);return is_array($d)?$d:[];
}
function omr_api_url(){
  $env=trim((string)(getenv('TNM_OMR_API_URL')?:''));if($env!=='')return $env;
  $d=omr_engine_settings();return trim((string)($d['api_url']??''));
}
function omr_call_api($api,$pdf,$out){
  @set_time_limit(300);
  if(!function_exists('curl_init'))return 'Máy chủ chưa bật cURL.';
  $ch=curl_init($api);$post=['file'=>new CURLFile($pdf,'application/pdf',basename($pdf))];curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>$post,CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>15,CURLOPT_TIMEOUT=>240]);$raw=curl_exec($ch);$code=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE);$err=curl_error($ch);curl_close($ch);if($raw===false||$code<200||$code>=300)return 'OMR API lỗi'.($err?': '.$err:'').' (HTTP '.$code.')';
  $j=json_decode($raw,true);if(is_array($j)){
    $xml=(string)($j['musicxml']??$j['xml']??'');if($xml!==''&&str_contains($xml,'<score-')){file_put_contents($out,$xml,LOCK_EX);return true;}
    $b64=(string)($j['musicxml_base64']??'');if($b64!==''){file_put_contents($out,base64_decode($b64),LOCK_EX);return true;}
    $url=(string)($j['url']??$j['musicxml_url']??'');if($url!==''&&function_exists('curl_init')){$c=curl_init($url);curl_setopt_array($c,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>60]);$d=curl_exec($c);$hc=(int)curl_getinfo($c,CURLINFO_HTTP_CODE);curl_close($c);if($d!==false&&$hc>=200&&$hc<300){file_put_contents($out,$d,LOCK_EX);return true;}}
  }
  if(str_contains((string)$raw,'<score-partwise')||str_contains((string)$raw,'<score-timewise')){file_put_contents($out,$raw,LOCK_EX);return true;}
  return 'OMR API trả về dữ liệu không nhận dạng được.';
}
function omr_call_audiveris($bin,$pdf,$outDir,$out){
  if(!function_exists('exec'))return 'Hosting đang khóa hàm exec nên không thể chạy Audiveris trực tiếp.';
  @mkdir($outDir,0755,true);$cmd=escapeshellarg($bin).' -batch -export -output '.escapeshellarg($outDir).' '.escapeshellarg($pdf).' 2>&1';$lines=[];$code=1;@set_time_limit(300);exec($cmd,$lines,$code);if($code!==0)return "Audiveris lỗi: ".implode("\n",array_slice($lines,-12));
  $cands=array_merge(glob($outDir.'/*.musicxml')?:[],glob($outDir.'/*.xml')?:[],glob($outDir.'/*.mxl')?:[]);if(!$cands)return 'Audiveris đã chạy nhưng chưa tìm thấy file MusicXML đầu ra.';
  usort($cands,fn($a,$b)=>filemtime($b)<=>filemtime($a));$src=$cands[0];$ext=strtolower(pathinfo($src,PATHINFO_EXTENSION));if($ext==='mxl'){if(!omr_extract_mxl($src,$out))return 'Không giải nén được file MXL từ Audiveris.';}else{copy($src,$out);}return true;
}
function omr_teacher_can_edit_lesson($u,$lesson){if(($u['role']??'')==='admin')return true;foreach((array)($lesson['course_ids']??[$lesson['course_id']??'']) as $cid){foreach(json_read('courses.json',[]) as $c)if(($c['id']??'')===$cid&&($c['owner_id']??'')===($u['id']??''))return true;}return false;}

if($_SERVER['REQUEST_METHOD']==='POST'){
  $action=(string)($_POST['action']??'');check_csrf($_POST['csrf']??'');
  if($action==='pair_engine'){
    if(($u['role']??'')!=='admin')omr_err('Chỉ Admin được ghép nối.',403);
    if(getenv('TNM_OMR_API_URL'))omr_err('Hãy bỏ biến TNM_OMR_API_URL cũ trước khi ghép nối tự động.');
    $settings=omr_engine_settings();$settings['pairing_key']=bin2hex(random_bytes(32));$settings['last_pairing_timestamp']=0;
    json_write('omr_engine_settings.json',$settings);
    $host=(string)($_SERVER['HTTP_HOST']??'');
    if(!preg_match('/^[a-zA-Z0-9.-]+(?::[0-9]+)?$/D',$host))omr_err('Tên miền không hợp lệ.');
    omr_json(true,['endpoint'=>'https://'.$host.'/omr-connect.php','key'=>$settings['pairing_key']]);
  }
  if($action==='save_edited_xml'){
    $source=(string)($_POST['source_url']??'');
    $media=json_read('media.json',[]);$allowed=false;
    foreach($media as $m)if(($m['url']??'')===$source && (($u['role']??'')==='admin'||($m['owner_id']??'')===($u['id']??''))){$allowed=true;break;}
    if(!$allowed)omr_err('Không có quyền chỉnh bản nhạc này.',403);
    $xml=(string)($_POST['xml_text']??'');
    if(strlen($xml)>10*1024*1024)omr_err('MusicXML tối đa 10 MB.');
    if(preg_match('/<!DOCTYPE|<!ENTITY/i',$xml))omr_err('Hãy bỏ khai báo DOCTYPE/ENTITY trước khi lưu.');
    if(!class_exists('DOMDocument'))omr_err('Hosting cần bật PHP DOM/XML.',500);
    libxml_use_internal_errors(true);$doc=new DOMDocument();
    if(!$doc->loadXML($xml,LIBXML_NONET)||$doc->documentElement->localName!=='score-partwise')omr_err('MusicXML không hợp lệ.');
    $doc->encoding='UTF-8';
    $rel=omr_owner_dir($u);$dir=UPLOAD_DIR.'/'.$rel;
    if(!is_dir($dir)&&!mkdir($dir,0755,true))omr_err('Không tạo được thư mục.',500);
    $name='edited-'.date('Ymd-His').'-'.bin2hex(random_bytes(4)).'.musicxml';
    if(file_put_contents($dir.'/'.$name,$doc->saveXML(),LOCK_EX)===false)omr_err('Không lưu được bản sửa.',500);
    $url='/uploads/'.$rel.'/'.$name;omr_register_media($u,$url,$name);
    omr_json(true,['xml_url'=>$url,'message'=>'Đã lưu bản sửa mới. Bấm Gắn vào bài học nếu muốn sử dụng.']);
  }
  if($action==='save_engine'){
    if(($u['role']??'')!=='admin')omr_err('Chỉ Admin quản trị được cấu hình OMR Engine.',403);
    $url=trim((string)($_POST['api_url']??''));
    if($url!=='' && !filter_var($url,FILTER_VALIDATE_URL))omr_err('Địa chỉ OMR Engine không hợp lệ.');
    if($url!=='' && !preg_match('#^https?://#i',$url))omr_err('OMR Engine phải dùng địa chỉ http:// hoặc https://.');
    $settings=omr_engine_settings();$settings['api_url']=$url;$settings['updated_at']=date('c');$settings['updated_by']=$u['id']??'';json_write('omr_engine_settings.json',$settings);
    omr_json(true,['message'=>$url!==''?'Đã lưu địa chỉ OMR Engine.':'Đã xóa cấu hình OMR Engine.']);
  }
  if($action==='upload_scan'){
    if(empty($_FILES['pdf']['tmp_name'])||!is_uploaded_file($_FILES['pdf']['tmp_name']))omr_err('Hãy chọn file PDF.');
    if((int)($_FILES['pdf']['size']??0)>25*1024*1024)omr_err('PDF tối đa 25 MB trong bản thử.');
    $orig=(string)($_FILES['pdf']['name']??'score.pdf');if(strtolower(pathinfo($orig,PATHINFO_EXTENSION))!=='pdf')omr_err('Chỉ nhận file PDF.');
    $head=(string)file_get_contents($_FILES['pdf']['tmp_name'],false,null,0,5);if($head!=='%PDF-')omr_err('File tải lên không phải PDF hợp lệ.');
    $rel=omr_owner_dir($u);$dir=UPLOAD_DIR.'/'.$rel;if(!is_dir($dir)&&!mkdir($dir,0755,true))omr_err('Không tạo được thư mục OMR trên hosting.',500);
    $token=date('Ymd-His').'-'.bin2hex(random_bytes(3));$base=omr_safe_name($orig).'-'.$token;$pdfPath=$dir.'/'.$base.'.pdf';if(!move_uploaded_file($_FILES['pdf']['tmp_name'],$pdfPath))omr_err('Không lưu được PDF.',500);$pdfUrl='/uploads/'.$rel.'/'.$base.'.pdf';omr_register_media($u,$pdfUrl,$orig,'Tài liệu đính kèm');
    $xmlPath=$dir.'/'.$base.'.musicxml';$xmlUrl='/uploads/'.$rel.'/'.$base.'.musicxml';$engine='none';$result='Chưa kết nối OMR engine.';
    $api=omr_api_url();$bin=trim((string)(getenv('TNM_AUDIVERIS_BIN')?:''));
    if($api!==''){$engine='api';$result=omr_call_api($api,$pdfPath,$xmlPath);}elseif($bin!==''){$engine='audiveris';$result=omr_call_audiveris($bin,$pdfPath,$dir.'/audiveris-'.$token,$xmlPath);}
    $ready=$result===true&&omr_valid_musicxml($xmlPath);if($ready){$lyricCount=omr_prepare_lyrics($xmlPath);omr_register_media($u,$xmlUrl,pathinfo($orig,PATHINFO_FILENAME).'.musicxml','Bản nhạc tương tác');$result=($lyricCount===0?'Đã nhận nốt nhưng XML chưa có lời ca. Cài OCR V4 và quét lại, hoặc bổ sung tại Chỉnh sửa cơ bản.':'Nhận dạng xong. Hãy kiểm tra lời Việt, cao độ và ký hiệu trước khi dùng.');}elseif(is_file($xmlPath))@unlink($xmlPath);
    $job=['id'=>uid('omr_'),'owner_id'=>$u['id']??'','owner_name'=>user_nickname($u),'pdf_url'=>$pdfUrl,'xml_url'=>$ready?$xmlUrl:'','original_name'=>$orig,'status'=>$ready?'ready':'waiting_engine','engine'=>$engine,'message'=>(string)$result,'created_at'=>date('c')];$jobs=json_read('omr_jobs.json',[]);array_unshift($jobs,$job);$jobs=array_slice($jobs,0,200);json_write('omr_jobs.json',$jobs);
    omr_json(true,['job'=>$job,'engine_connected'=>($api!==''||$bin!=='')]);
  }
  if($action==='manual_xml'){
    if(empty($_FILES['xml']['tmp_name'])||!is_uploaded_file($_FILES['xml']['tmp_name']))omr_err('Hãy chọn file MusicXML/XML/MXL.');$orig=(string)($_FILES['xml']['name']??'score.musicxml');$ext=strtolower(pathinfo($orig,PATHINFO_EXTENSION));if(!in_array($ext,['xml','musicxml','mxl'],true))omr_err('Chỉ nhận XML, MusicXML hoặc MXL.');
    $rel=omr_owner_dir($u);$dir=UPLOAD_DIR.'/'.$rel;if(!is_dir($dir))mkdir($dir,0755,true);$base=omr_safe_name($orig).'-'.date('Ymd-His').'-'.bin2hex(random_bytes(2));$out=$dir.'/'.$base.'.musicxml';if($ext==='mxl'){$tmp=$dir.'/'.$base.'.mxl';move_uploaded_file($_FILES['xml']['tmp_name'],$tmp);$ok=omr_extract_mxl($tmp,$out);@unlink($tmp);if(!$ok)omr_err('Không đọc được MXL.');}else move_uploaded_file($_FILES['xml']['tmp_name'],$out);if(!omr_valid_musicxml($out)){@unlink($out);omr_err('File không phải MusicXML hợp lệ.');}$url='/uploads/'.$rel.'/'.$base.'.musicxml';omr_register_media($u,$url,$orig,'Bản nhạc tương tác');omr_json(true,['xml_url'=>$url]);
  }
  if($action==='attach_lesson'){
    $lid=(string)($_POST['lesson_id']??'');$url=(string)($_POST['xml_url']??'');if(!preg_match('#^/uploads/.+\.(musicxml|xml)$#i',$url))omr_err('Đường dẫn MusicXML không hợp lệ.');$lessons=json_read('lessons.json',[]);$found=false;foreach($lessons as &$l)if(($l['id']??'')===$lid){if(!omr_teacher_can_edit_lesson($u,$l))omr_err('Bạn không có quyền sửa bài học này.',403);$l['xml']=$url;$l['xml_source']=$url;$l['updated_at']=date('c');if(($u['role']??'')==='teacher'){$l['approval_status']='pending';$l['approval_requested_at']=date('c');}$found=true;break;}unset($l);if(!$found)omr_err('Không tìm thấy bài học.',404);json_write('lessons.json',$lessons);omr_json(true,['message'=>'Đã gắn MusicXML vào bài học.']);
  }
  omr_err('Thao tác không hợp lệ.');
}

$api=omr_api_url();$bin=trim((string)(getenv('TNM_AUDIVERIS_BIN')?:''));$engine=$api!==''?'OMR API':($bin!==''?'Audiveris local':'Chưa kết nối');
$jobs=array_values(array_filter(json_read('omr_jobs.json',[]),fn($j)=>($u['role']??'')==='admin'||($j['owner_id']??'')===($u['id']??'')));
$lessons=array_values(array_filter(json_read('lessons.json',[]),fn($l)=>omr_teacher_can_edit_lesson($u,$l)));
?><!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Quét bản nhạc / OMR · Học Nhạc</title>
<style>
:root{--ink:#17212b;--muted:#66737d;--line:#dfe5e9;--bg:#f4f6f8;--green:#2f7a4b;--red:#a64236;--gold:#8a633a}*{box-sizing:border-box}body{margin:0;background:var(--bg);font:14px "Segoe UI",Arial,sans-serif;color:var(--ink)}header{position:sticky;top:0;z-index:5;background:#18212a;color:#fff;padding:12px 18px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}header b{font-size:17px}header a{color:#fff;text-decoration:none;background:#ffffff16;padding:8px 10px;border-radius:9px}.wrap{max-width:1500px;margin:auto;padding:18px}.grid{display:grid;grid-template-columns:380px 1fr;gap:16px}.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:17px;margin-bottom:14px;box-shadow:0 4px 20px #17212b08}.card h2{margin:0 0 7px;font:500 23px Georgia,serif}.muted{color:var(--muted);line-height:1.55}.status{display:inline-flex;padding:5px 9px;border-radius:99px;background:#eef2f5;font-weight:700}.status.ok{background:#e8f5ec;color:#2d6c41}.status.wait{background:#fff4dc;color:#91600f}.input,.select{width:100%;padding:10px 11px;border:1px solid #d6dee3;border-radius:10px;background:#fff;margin:5px 0 10px}.btn{border:0;border-radius:10px;padding:10px 13px;background:var(--ink);color:#fff;font-weight:700;cursor:pointer}.btn.green{background:var(--green)}.btn.light{background:#eef2f5;color:var(--ink)}.btn:disabled{opacity:.55;cursor:not-allowed}.viewer{min-height:650px;border:1px solid var(--line);border-radius:13px;background:#fafafa;overflow:auto;position:relative}.viewer iframe{width:100%;height:650px;border:0}.score{padding:14px;min-height:650px;background:#fff}.tabs{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:10px}.tabs button{border:1px solid var(--line);background:#fff;border-radius:9px;padding:8px 11px;cursor:pointer}.tabs button.active{background:var(--ink);color:#fff}.job{border:1px solid var(--line);border-radius:12px;padding:11px;margin:8px 0}.job b{display:block}.actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:8px}.msg{display:none;margin-bottom:12px;padding:11px 13px;border-radius:11px;background:#eef7ef;border:1px solid #cee5d2}.msg.err{background:#fff0ee;border-color:#f0d4cf;color:#8e372f}.attach{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:end;margin-top:10px}@media(max-width:900px){.grid{grid-template-columns:1fr}.viewer,.viewer iframe,.score{min-height:480px;height:480px}}
</style></head><body><header><b>🎼 Quét bản nhạc / OMR</b><span><?=omr_h(user_nickname($u))?></span><a href="<?=($u['role']??'')==='admin'?'/admin/':'/teacher.php'?>">← Quay lại quản trị</a><a href="/<?=($u['role']??'')==='admin'?'admin/#media':'teacher.php#media'?>">🗂 Thư viện Media</a></header>
<div class="wrap"><div id="msg" class="msg"></div><div class="grid"><div>
<?php if(($u['role']??'')==='admin'):?>
<div class="card"><h2>⚙ Kết nối OMR Engine trên máy tính</h2><p class="muted">Mở START-OMR.bat trên máy tính, copy địa chỉ API mà chương trình cung cấp rồi dán vào đây. Ví dụ: <code>https://xxxxx.trycloudflare.com/omr?token=...</code></p><button type="button" class="btn light" onclick="pairEngine()">Ghép nối tự động — tải cấu hình</button><p class="muted">Tải file <b>omr-pairing.json</b>, đặt vào thư mục OMR-PC V4. Từ lần sau START tự cập nhật kết nối; không cần copy URL. Tải lại cấu hình sẽ thay khóa ghép nối cũ.</p><form id="engineForm"><input class="input" name="api_url" id="engineUrl" value="<?=omr_h($api)?>" placeholder="https://.../omr?token=..."><button class="btn green">Lưu kết nối</button></form><div id="engineSaveMsg" class="muted" style="margin-top:8px"></div></div>
<?php endif;?>
<div class="card"><h2>1. Upload PDF</h2><p class="muted">PDF rõ, xuất trực tiếp từ MuseScore/Sibelius thường nhận dạng tốt hơn bản scan ảnh.</p><div class="status <?=$engine==='Chưa kết nối'?'wait':'ok'?>">Engine: <?=omr_h($engine)?></div><form id="scanForm"><input type="file" class="input" name="pdf" accept="application/pdf,.pdf" required><button class="btn green">🔎 Quét & tạo MusicXML</button></form><?php if($engine==='Chưa kết nối'):?><p class="muted"><b>Bản thử vẫn dùng được phần quản lý.</b> Hosting hiện chưa có OMR engine, nên upload PDF sẽ được lưu vào Media nhưng chưa tự sinh XML. Có thể nối Audiveris/API sau mà không đổi giao diện.</p><?php endif;?></div>
<div class="card"><h2>2. Có MusicXML sẵn?</h2><p class="muted">Dùng để kiểm tra toàn bộ luồng ngay cả khi OMR engine chưa kết nối.</p><form id="xmlForm"><input type="file" class="input" name="xml" accept=".xml,.musicxml,.mxl" required><button class="btn">Tải MusicXML để xem thử</button></form></div>
<div class="card"><h2>Lịch sử</h2><div id="jobs"><?php foreach(array_slice($jobs,0,12) as $j):?><div class="job" data-pdf="<?=omr_h($j['pdf_url']??'')?>" data-xml="<?=omr_h($j['xml_url']??'')?>"><b><?=omr_h($j['original_name']??'Bản nhạc')?></b><span class="muted"><?=omr_h($j['message']??'')?></span><div class="actions"><button class="btn light" type="button" onclick="showPdf(this)">PDF</button><?php if(!empty($j['xml_url'])):?><button class="btn light" type="button" onclick="showXml(this)">MusicXML</button><?php endif;?></div></div><?php endforeach;?></div></div>
</div><div><div class="card"><div class="tabs"><button id="tabPdf" class="active" onclick="switchTab('pdf')">PDF gốc</button><button id="tabXml" onclick="switchTab('xml')">Bản tương tác</button><button id="tabEdit" onclick="switchTab('edit')">Chỉnh sửa cơ bản</button><button id="tabDownload" onclick="switchTab('download')">Tải xuống</button></div><div id="pdfViewer" class="viewer"><div style="padding:30px" class="muted">Upload PDF để xem bản gốc tại đây.</div></div><div id="xmlViewer" class="viewer" style="display:none"><div id="score" class="score"><div class="muted">Khi có MusicXML, bản nhạc sẽ hiển thị tương tác ở đây.</div></div></div><div id="editViewer" class="viewer" style="display:none;padding:16px">
<p class="muted">Chọn bè, ô nhịp và dòng lời để sửa. Ô trống có thể nhập thêm lời Việt. Nốt nối/tie sửa cao độ bằng phần mềm biên tập. Trường độ, repeat/coda giữ nguyên.</p>
<label>Tên bài<input id="editTitle" class="input"></label>
<div class="actions"><label>Bè<select id="editPart" class="select"></select></label><label>Ô nhịp<select id="editMeasure" class="select"></select></label><label>Dòng lời<input id="editVerse" type="number" min="1" max="20" value="1" class="input"></label></div>
<div id="editRows"></div><div class="actions"><button class="btn light" onclick="previewEdits()">Xem bản sửa</button><button class="btn green" onclick="saveEdits()">Lưu bản sửa mới</button><button class="btn light" onclick="discardEdits()">Bỏ sửa chưa lưu</button></div>
<p id="lyricStatus" class="muted"></p></div>
<div id="downloadViewer" class="viewer" style="display:none;padding:20px;min-height:250px">
<h3>Tải về máy tính</h3><p>Mở MusicXML bằng MuseScore hoặc phần mềm biên tập để chỉnh sâu hơn. Sau đó xuất MusicXML và tải lại tại mục “Có MusicXML sẵn?”.</p>
<button class="btn green" onclick="downloadXml()">Tải MusicXML (gồm sửa chưa lưu)</button>
<p class="muted">Tải xuống không tự cập nhật bài học. Muốn cập nhật web, chọn Lưu bản sửa mới rồi Gắn vào bài học.</p></div>
<div class="attach"><select id="lessonSelect" class="select"><option value="">— Chọn bài học để gắn MusicXML —</option><?php foreach($lessons as $l):?><option value="<?=omr_h($l['id']??'')?>"><?=omr_h($l['title']??'Bài học')?></option><?php endforeach;?></select><button id="attachBtn" class="btn green" disabled onclick="attachLesson()">Gắn vào bài học</button></div><p class="muted">Sau khi gắn, MusicXML đi vào đúng player hiện tại của hocnhac.net. Nên kiểm tra cao độ, trường độ, dấu hóa, lời, repeat/coda trước khi cho học viên học.</p></div></div></div></div>
<script>
const csrf=<?=json_encode(csrf())?>;let currentXml='';let osmdLoading=null;const msg=(t,err=false)=>{const e=document.getElementById('msg');e.className='msg'+(err?' err':'');e.style.display='block';e.textContent=t;scrollTo({top:0,behavior:'smooth'})};
async function postForm(form,action){const fd=new FormData(form);fd.append('action',action);fd.append('csrf',csrf);const r=await fetch('omr.php',{method:'POST',body:fd});const j=await r.json();if(!j.success)throw Error(j.data?.message||'Có lỗi xảy ra.');return j.data}
const engineForm=document.getElementById('engineForm');if(engineForm)engineForm.addEventListener('submit',async(e)=>{e.preventDefault();const box=document.getElementById('engineSaveMsg');try{const d=await postForm(engineForm,'save_engine');box.textContent=d.message||'Đã lưu.';box.style.color='#15803d';setTimeout(()=>location.reload(),500);}catch(err){box.textContent=err.message;box.style.color='#b91c1c';}});
function switchTab(t){for(const [name,panel,tab] of [['pdf','pdfViewer','tabPdf'],['xml','xmlViewer','tabXml'],['edit','editViewer','tabEdit'],['download','downloadViewer','tabDownload']]){document.getElementById(panel).style.display=t===name?'block':'none';document.getElementById(tab).classList.toggle('active',t===name)}}

function setPdf(url){if(!url)return;document.getElementById('pdfViewer').innerHTML='<iframe src="'+url.replace(/"/g,'&quot;')+'#toolbar=1&navpanes=0"></iframe>';switchTab('pdf')}
function loadOSMD(){if(window.opensheetmusicdisplay?.OpenSheetMusicDisplay)return Promise.resolve();if(osmdLoading)return osmdLoading;osmdLoading=new Promise((resolve,reject)=>{const urls=['/assets/osmd/opensheetmusicdisplay.min.js','https://cdn.jsdelivr.net/npm/opensheetmusicdisplay@1.9.2/build/opensheetmusicdisplay.min.js','https://unpkg.com/opensheetmusicdisplay@1.9.2/build/opensheetmusicdisplay.min.js'];let i=0;const next=()=>{if(i>=urls.length)return reject(Error('Không tải được bộ hiển thị MusicXML.'));const s=document.createElement('script');s.src=urls[i++];s.onload=()=>window.opensheetmusicdisplay?.OpenSheetMusicDisplay?resolve():next();s.onerror=next;document.head.appendChild(s)};next()});return osmdLoading}
async function setXml(url){if(!url)return;if(editorDirty&&!confirm('Bỏ các sửa chưa lưu để mở bản nhạc khác?'))return;
const response=await fetch(url+'?v='+Date.now());if(!response.ok)throw Error('Không tải được MusicXML.');
const raw=await response.text();const parsed=new DOMParser().parseFromString(raw,'application/xml');
if(parsed.querySelector('parsererror'))throw Error('MusicXML không đọc được.');
currentXml=url;xmlDocument=parsed;originalXml=raw;editorDirty=false;
document.getElementById('attachBtn').disabled=false;setupEditor();await renderDocument();}

function showPdf(b){setPdf(b.closest('.job').dataset.pdf)}function showXml(b){setXml(b.closest('.job').dataset.xml)}
document.getElementById('scanForm').addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;b.textContent='Đang xử lý...';try{const d=await postForm(e.target,'upload_scan');setPdf(d.job.pdf_url);if(d.job.xml_url){await setXml(d.job.xml_url);msg(document.getElementById('lyricStatus').textContent)}else msg(d.job.message||'PDF đã được lưu. OMR engine chưa kết nối.',true);}catch(x){msg(x.message,true)}finally{b.disabled=false;b.textContent='🔎 Quét & tạo MusicXML'}});
document.getElementById('xmlForm').addEventListener('submit',async e=>{e.preventDefault();try{const d=await postForm(e.target,'manual_xml');await setXml(d.xml_url);msg('Đã tải MusicXML và mở bản xem thử.')}catch(x){msg(x.message,true)}});
async function attachLesson(){if(editorDirty){msg('Hãy Lưu bản sửa mới trước khi gắn vào bài học.',true);return;}const lid=document.getElementById('lessonSelect').value;if(!lid||!currentXml){msg('Hãy chọn bài học và MusicXML.',true);return;}const fd=new FormData();fd.append('action','attach_lesson');fd.append('csrf',csrf);fd.append('lesson_id',lid);fd.append('xml_url',currentXml);try{const r=await fetch('omr.php',{method:'POST',body:fd});const j=await r.json();if(!j.success)throw Error(j.data?.message||'Không gắn được.');msg('Đã gắn MusicXML vào bài học.')}catch(e){msg(e.message,true)}}
</script><script src="/assets/omr-editor-v49.js"></script></body></html>
