<?php
if (session_status() !== PHP_SESSION_ACTIVE) {
  $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
  session_set_cookie_params([
    'lifetime'=>0, 'path'=>'/', 'secure'=>$secure, 'httponly'=>true, 'samesite'=>'Lax'
  ]);
  session_start();
}
const DATA_DIR = __DIR__ . '/../data';
const UPLOAD_DIR = __DIR__ . '/../uploads';
const TNM_PRIMARY_HOST = 'hocnhac.net';
const TNM_LEGACY_HOST = 'hocnhac.thanhnammusic.com';
/* V3-2 · Chuẩn hóa mọi URL cũ sang tên miền chính mà không làm thay đổi cấu trúc dữ liệu. */
function tnm_normalize_domain_value($value){
 if(is_array($value)){foreach($value as $k=>$v)$value[$k]=tnm_normalize_domain_value($v);return $value;}
 if(is_string($value))return str_ireplace(['www.'.TNM_LEGACY_HOST,TNM_LEGACY_HOST],TNM_PRIMARY_HOST,$value);
 return $value;
}
/* V3 · Cache JSON trong phạm vi 1 request: giảm đọc đĩa lặp lại nhưng không thay đổi dữ liệu. */
$GLOBALS['TNM_JSON_CACHE']=$GLOBALS['TNM_JSON_CACHE']??[];
function json_read($name,$default=[]){
 $name=basename((string)$name);if(array_key_exists($name,$GLOBALS['TNM_JSON_CACHE']))return $GLOBALS['TNM_JSON_CACHE'][$name];
 $p=DATA_DIR.'/'.$name;if(!is_file($p))return $GLOBALS['TNM_JSON_CACHE'][$name]=$default;
 $raw=@file_get_contents($p);if($raw===false)return $GLOBALS['TNM_JSON_CACHE'][$name]=$default;
 $d=json_decode($raw,true);$d=is_array($d)?tnm_normalize_domain_value($d):$default;return $GLOBALS['TNM_JSON_CACHE'][$name]=$d;
}
function json_write($name,$data){
 $name=basename((string)$name);$data=tnm_normalize_domain_value($data);$p=DATA_DIR.'/'.$name;if(!is_dir(DATA_DIR)&&!mkdir(DATA_DIR,0755,true))api_error('Không thể tạo thư mục dữ liệu.',500);$tmp=$p.'.tmp';$json=json_encode($data,JSON_UNESCAPED_UNICODE|JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES);if($json===false)api_error('Không thể mã hóa dữ liệu để lưu.',500);if(file_put_contents($tmp,$json,LOCK_EX)===false)api_error('Không thể ghi dữ liệu. Hãy kiểm tra quyền ghi thư mục data trên hosting.',500);if(!@rename($tmp,$p)){@unlink($tmp);api_error('Không thể cập nhật file dữ liệu. Hãy kiểm tra quyền ghi file data/'.$name.' trên hosting.',500);}$GLOBALS['TNM_JSON_CACHE'][$name]=$data;return true;
}
function tnm_migrate_legacy_domain_once(){
 if(!is_dir(DATA_DIR))return;
 $marker=DATA_DIR.'/.v3-2-domain-migrated';
 if(is_file($marker))return;
 foreach(glob(DATA_DIR.'/*.json')?:[] as $path){
   $raw=@file_get_contents($path);if($raw===false||stripos($raw,TNM_LEGACY_HOST)===false)continue;
   $d=json_decode($raw,true);if(!is_array($d))continue;
   json_write(basename($path),tnm_normalize_domain_value($d));
 }
 @file_put_contents($marker,date('c'),LOCK_EX);
}
function tnm_lower($v){return function_exists('mb_strtolower')?mb_strtolower((string)$v,'UTF-8'):strtolower((string)$v);}
function tnm_strlen($v){return function_exists('mb_strlen')?mb_strlen((string)$v,'UTF-8'):strlen((string)$v);}
function uid($prefix='id_'){return $prefix.bin2hex(random_bytes(6));}
function current_user(){
 $s=$_SESSION['hocnhac_user']??null;if(!$s)return null;
 $id=(string)($s['id']??'');
 if($id!=='')foreach(json_read('users.json') as $u)if(($u['id']??'')===$id){
   // V2-87: Học viên chỉ được online trên một phiên/thiết bị tại một thời điểm.
   if(($u['role']??'')==='student'){
     $stored=(string)($u['active_session_token']??'');$sessionToken=(string)($s['session_token']??'');
     if($stored!==''&&($sessionToken===''||!hash_equals($stored,$sessionToken))){
       unset($_SESSION['hocnhac_user']);return null;
     }
   }
   unset($u['password']);return array_merge($s,$u);
 }
 return $s;
}
function user_is_active($u){$v=$u['active']??true;if($v===true||$v===1)return true;if($v===false||$v===0||$v===null)return false;$s=strtolower(trim((string)$v));return in_array($s,['1','true','yes','active','approved','hoat_dong','đang học','dang hoc','đang dạy','dang day'],true);}
function require_auth(){$u=current_user();if(!$u)api_error('Bạn cần đăng nhập.',401);$role=(string)($u['role']??'');$approval=strtolower(trim((string)($u['approval_status']??'')));if(in_array($role,['student','teacher'],true)&&$approval!=='approved'){if(session_status()===PHP_SESSION_ACTIVE)unset($_SESSION['hocnhac_user']);api_error($approval==='rejected'?'Tài khoản đã bị từ chối. Vui lòng liên hệ Admin quản trị.':'Tài khoản đang chờ Admin quản trị duyệt.',403);}if(!user_is_active($u))api_error('Tài khoản đang tạm khóa hoặc tạm nghỉ.',403);}
function require_role($roles){require_auth();$u=current_user();if(!in_array($u['role'],$roles,true))api_error('Bạn không có quyền thực hiện thao tác này.',403);}
function api_error($message,$status=400){http_response_code($status);echo json_encode(['success'=>false,'data'=>['message'=>$message]],JSON_UNESCAPED_UNICODE);exit;}
function api_ok($data=[]){if(session_status()===PHP_SESSION_ACTIVE)session_write_close();echo json_encode(['success'=>true,'data'=>$data],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);exit;}
function csrf(){if(empty($_SESSION['csrf']))$_SESSION['csrf']=bin2hex(random_bytes(16));return $_SESSION['csrf'];}
function check_csrf($token){if(!$token || !hash_equals(csrf(),$token))api_error('Phiên bảo mật đã hết. Hãy tải lại trang.',419);}
function user_by_id($id){foreach(json_read('users.json') as $u)if($u['id']===$id)return $u;return null;}
function save_user($u){$a=json_read('users.json');$found=false;foreach($a as &$x){if($x['id']===$u['id']){$x=$u;$found=true;break;}}if(!$found)$a[]=$u;json_write('users.json',$a);}
function code_find($code,$type=null){$needle=strtoupper(trim($code));foreach(json_read('codes.json') as $c)if(empty($c['used_at'])&&($c['active']??true)&&strtoupper($c['code'])===$needle&&(!$type||($c['type']??'')===$type))return $c;return null;}
function code_mark_used($id,$userId){$a=json_read('codes.json');foreach($a as &$c)if($c['id']===$id){$c['used_at']=date('c');$c['used_by']=$userId;$c['active']=false;}json_write('codes.json',$a);}
function role_label($r){return ['admin'=>'Admin quản trị','teacher'=>'Quyền giáo viên','student'=>'Phòng học'][$r]??$r;}
function teacher_approved($u){return ($u['role']??'')==='teacher' && (($u['approval_status']??'pending')==='approved') && user_is_active($u) && agreement_signed((string)($u['id']??''),'teacher_contract') && (($u['teaching_status']??'active')!=='paused');}
function agreement_contract_path($type){
 if($type==='teacher_contract')return __DIR__.'/../content/teacher_contract_v1.txt';
 if($type==='student_terms')return __DIR__.'/../content/student_terms_v1.txt';
 return '';
}
function agreement_terms_state($type){$all=json_read('agreement_terms.json',[]);$x=$all[$type]??null;return is_array($x)?$x:[];}
function agreement_content($type){$x=agreement_terms_state($type);$c=trim((string)($x['content']??''));if($c!=='')return $c;$p=agreement_contract_path($type);return ($p&&is_file($p))?(string)file_get_contents($p):'';}
function agreement_version($type){$x=agreement_terms_state($type);$v=trim((string)($x['revision']??''));return $v!==''?$v:'1.0';}
function agreement_hash($type){$c=agreement_content($type);return $c!==''?hash('sha256',$c):'';}
function agreement_needs_reaccept($userId,$type){$latest=agreement_latest($userId,$type);return $latest&&!agreement_signed($userId,$type);}
function agreement_latest($userId,$type){$rows=json_read('agreements.json',[]);$best=null;foreach($rows as $r)if(($r['user_id']??'')===$userId&&($r['type']??'')===$type){if(!$best||strcmp((string)($r['accepted_at']??''),(string)($best['accepted_at']??''))>0)$best=$r;}return $best;}
function agreement_signed($userId,$type){$r=agreement_latest($userId,$type);if(!$r)return false;return ($r['version']??'')===agreement_version($type)&&($r['document_hash']??'')===agreement_hash($type)&&!empty($r['accepted_at']);}
function agreement_save_signature($user,$type,$legalName,$signatureName){
 $rows=json_read('agreements.json',[]);$r=['id'=>uid('agr_'),'user_id'=>$user['id'],'role'=>$user['role'],'type'=>$type,'version'=>agreement_version($type),'document_hash'=>agreement_hash($type),'legal_name'=>$legalName,'signature_name'=>$signatureName,'phone'=>phone_digits($user['phone']??''),'access_code'=>$user['access_code']??'','accepted_at'=>date('c'),'ip_address'=>$_SERVER['REMOTE_ADDR']??'','user_agent'=>$_SERVER['HTTP_USER_AGENT']??'','auth_evidence'=>'account_password + verified_phone_account'];$rows[]=$r;json_write('agreements.json',$rows);return $r;
}
function post_auth_redirect_for($u){
 if(!$u)return '/login.php';
 $role=$u['role']??'';
 if($role==='admin')return '/admin/';
 // V2-89: GV chỉ vào khu Giáo viên sau khi đã ký cam kết VÀ được Admin quản trị duyệt.
 if($role==='teacher'){
   if(!agreement_signed((string)$u['id'],'teacher_contract'))return '/teacher_contract.php';
   return (($u['approval_status']??'pending')==='approved')?'/teacher.php':'/teacher_contract.php?pending=1';
 }
 if($role==='student')return (!student_terms_required()||agreement_signed((string)$u['id'],'student_terms'))?'/learn.php':'/student_terms.php';
 return '/login.php';
}
function user_onboarded($u){return (bool)($u['onboarding_done']??false);}
function require_teacher_admin(){require_role(['teacher']); $u=current_user(); if(!teacher_approved($u)) api_error('Hồ sơ giáo viên chưa được Admin quản trị duyệt.',403); return $u;}

function phone_digits($phone){return preg_replace('/\D+/','',(string)$phone);}
function user_birth_year($u){
 $y=(int)($u['birth_year']??0);if($y>=1900&&$y<=(int)date('Y'))return $y;
 $age=(int)($u['age']??0);return $age>0?max(1900,(int)date('Y')-$age):0;
}
function mask_phone($phone){$d=phone_digits($phone);$n=strlen($d);if($n<=5)return $d;if($n<8)return substr($d,0,1).str_repeat('x',max(1,$n-3)).substr($d,-2);return substr($d,0,1).str_repeat('x',max(1,$n-5)).substr($d,-4);}
function user_nickname($u){
 $n=trim((string)($u['nickname']??''));if($n!=='')return $n;
 $name=trim((string)($u['name']??''));$phone=phone_digits($u['phone']??'');
 if($name!==''&&phone_digits($name)!==$phone)return $name;
 if($phone!=='')return mask_phone($phone);
 return trim((string)($u['username']??''));
}
function user_avatar($u){$v=trim((string)($u['avatar']??''));if($v!=='')return $v;return default_avatar_for((string)($u['role']??'student'),(string)($u['gender']??'other'));}
function upload_avatar_file($field,$role,$userId=''){
 if(empty($_FILES[$field])||($_FILES[$field]['error']??UPLOAD_ERR_NO_FILE)===UPLOAD_ERR_NO_FILE)return '';
 if(($_FILES[$field]['error']??UPLOAD_ERR_OK)!==UPLOAD_ERR_OK)api_error('Upload ảnh đại diện thất bại.');
 if((int)($_FILES[$field]['size']??0)>5*1024*1024)api_error('Ảnh đại diện tối đa 5MB.');
 $tmp=(string)($_FILES[$field]['tmp_name']??'');if($tmp===''||@getimagesize($tmp)===false)api_error('File ảnh đại diện không hợp lệ.');
 return upload_file($field,['jpg','jpeg','png','webp'],'avatars/'.safe_path_segment($role,'user').'/'.safe_path_segment($userId?:'new','user'));
}
function access_suffix($len=4){$chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';$out='';for($i=0;$i<$len;$i++)$out.=$chars[random_int(0,strlen($chars)-1)];return $out;}
function generate_role_code($role,$phone){$prefix=$role==='teacher'?'GV':'HV';$digits=phone_digits($phone);if($digits==='')$digits='0000000000';return $prefix.'-'.$digits;}
function sync_user_role_code($u){if(!is_array($u)||!in_array(($u['role']??''),['teacher','student'],true))return $u;$old=(string)($u['access_code']??'');$new=generate_role_code($u['role'],$u['phone']??'');$u['access_code']=$new;if($old!==''&&$old!==$new){$codes=json_read('codes.json');foreach($codes as &$c)if(($c['user_id']??'')===($u['id']??'')||strtoupper((string)($c['code']??''))===strtoupper($old))$c['code']=$new;unset($c);json_write('codes.json',$codes);$reqs=json_read('teacher_requests.json');foreach($reqs as &$r)if(($r['user_id']??'')===($u['id']??'')||($r['student_id']??'')===($u['id']??'')||strtoupper((string)($r['code']??''))===strtoupper($old))$r['code']=$new;unset($r);json_write('teacher_requests.json',$reqs);}return $u;}
function avatar_library(){return json_read('avatar_library.json',[]);}
function default_avatar_for($role,$gender='other'){
 $role=in_array($role,['teacher','student'],true)?$role:'student';$gender=in_array($gender,['male','female','other'],true)?$gender:'other';$all=avatar_library();
 $candidates=array_values(array_filter($all,fn($x)=>($x['active']??true)&&in_array(($x['role']??'all'),[$role,'all'],true)&&in_array(($x['gender']??'other'),[$gender,'all'],true)));
 foreach($candidates as $x)if(!empty($x['is_default']))return (string)($x['url']??'');
 return (string)($candidates[0]['url']??'');
}
function otp_settings(){
 $s=json_read('otp_settings.json',['test_mode'=>true,'ttl_minutes'=>5,'resend_seconds'=>60,'brand'=>'HOC NHAC','webhook_url'=>'','bearer_token'=>'']);
 $env=getenv('TNM_SMS_OTP_WEBHOOK');if($env!==false&&trim($env)!=='')$s['webhook_url']=trim($env);
 $bearer=getenv('TNM_SMS_OTP_BEARER');if($bearer!==false&&trim($bearer)!=='')$s['bearer_token']=trim($bearer);
 $test=getenv('TNM_OTP_TEST_MODE');if($test!==false&&$test!=='')$s['test_mode']=!in_array(strtolower(trim($test)),['0','false','off','no'],true);
 return $s;
}
function otp_send_webhook($phone,$code,$purpose,$settings){
 $url=trim((string)($settings['webhook_url']??''));if($url==='')return false;
 $msg=(string)($settings['brand']??'HOC NHAC').': Ma OTP '.$code.' co hieu luc '.max(1,(int)($settings['ttl_minutes']??5)).' phut.';
 $payload=json_encode(['phone'=>$phone,'otp'=>$code,'purpose'=>$purpose,'message'=>$msg],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
 $headers=['Content-Type: application/json'];if(!empty($settings['bearer_token']))$headers[]='Authorization: Bearer '.$settings['bearer_token'];
 if(function_exists('curl_init')){$ch=curl_init($url);curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>$payload,CURLOPT_HTTPHEADER=>$headers,CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>12]);curl_exec($ch);$ok=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE)>=200&&(int)curl_getinfo($ch,CURLINFO_HTTP_CODE)<300;curl_close($ch);return $ok;}
 $ctx=stream_context_create(['http'=>['method'=>'POST','header'=>implode("\r\n",$headers),'content'=>$payload,'timeout'=>12,'ignore_errors'=>true]]);$res=@file_get_contents($url,false,$ctx);return $res!==false;
}
function student_terms_required(){$s=json_read('settings.json',[]);return !empty($s['student_terms_required']);}
function otp_request_code($phone,$purpose){
 $phone=phone_digits($phone);if(strlen($phone)<9)api_error('Số điện thoại chưa hợp lệ.');$purpose=in_array($purpose,['register','forgot'],true)?$purpose:'register';$settings=otp_settings();$now=time();$rows=json_read('otp_codes.json',[]);$kept=[];$last=0;foreach($rows as $r){if((int)($r['expires_at']??0)>$now-300)$kept[]=$r;if(($r['phone']??'')===$phone&&($r['purpose']??'')===$purpose)$last=max($last,(int)($r['created_at']??0));}$wait=max(10,(int)($settings['resend_seconds']??60));if($last&&$now-$last<$wait)api_error('Vui lòng chờ '.($wait-($now-$last)).' giây trước khi gửi lại OTP.',429);
 $code=(string)random_int(100000,999999);$ttl=max(2,min(15,(int)($settings['ttl_minutes']??5)));$kept[]=['id'=>uid('otp_'),'phone'=>$phone,'purpose'=>$purpose,'code_hash'=>password_hash($code,PASSWORD_DEFAULT),'created_at'=>$now,'expires_at'=>$now+$ttl*60,'attempts'=>0,'used_at'=>null];json_write('otp_codes.json',$kept);
 $sent=otp_send_webhook($phone,$code,$purpose,$settings);if(!$sent&&empty($settings['test_mode']))api_error('Chưa cấu hình dịch vụ SMS OTP. Hãy cấu hình TNM_SMS_OTP_WEBHOOK hoặc bật chế độ test.',503);
 if(!$sent&&$purpose==='forgot'&&empty($settings['allow_test_otp_forgot']))api_error('Hệ thống chưa gửi được SMS để lấy lại mật khẩu. Vui lòng liên hệ Admin để được đặt lại mật khẩu.',503);
 $leak=!empty($settings['test_mode'])&&($purpose==='register'||!empty($settings['allow_test_otp_forgot']));
 return ['phone'=>mask_phone($phone),'expires_in'=>$ttl*60,'test_otp'=>$leak?$code:null,'sent'=>$sent||$leak];
}
function otp_verify_code($phone,$purpose,$code){
 $phone=phone_digits($phone);$code=trim((string)$code);$purpose=in_array($purpose,['register','forgot'],true)?$purpose:'register';$now=time();$rows=json_read('otp_codes.json',[]);$ok=false;$changed=false;
 for($i=count($rows)-1;$i>=0;$i--){$r=&$rows[$i];if(($r['phone']??'')!==$phone||($r['purpose']??'')!==$purpose||!empty($r['used_at']))continue;if((int)($r['expires_at']??0)<$now)break;if((int)($r['attempts']??0)>=6)api_error('OTP đã bị khóa do nhập sai quá nhiều lần. Hãy yêu cầu mã mới.',429);$r['attempts']=(int)($r['attempts']??0)+1;$changed=true;if(password_verify($code,(string)($r['code_hash']??''))){$r['used_at']=$now;$ok=true;}break;}unset($r);if($changed)json_write('otp_codes.json',$rows);if(!$ok)api_error('Mã OTP không đúng hoặc đã hết hạn.',403);return true;
}
function make_student_session_token(){return bin2hex(random_bytes(24));}
function enrollment_user_id($e){return (string)($e['user_id']??($e['student_id']??''));}
function enrollment_for($userId,$courseId){$uid=(string)$userId;$cid=(string)$courseId;foreach(json_read('enrollments.json') as $e)if(enrollment_user_id($e)===$uid&&(string)($e['course_id']??'')===$cid)return $e;return null;}
function teacher_can_assign_course($teacherId,$courseId){
 $u=user_by_id($teacherId);if(!$u||($u['role']??'')!=='teacher')return false;
 $c=course_by_id($courseId);if(!$c)return false;
 if(($c['owner_id']??'')===$teacherId)return true;
 $en=enrollment_for($teacherId,$courseId);
 return $en&&($en['share_type']??'')==='teacher_teaching'&&(($en['share_scope']??'all')==='all'||!empty($en['lesson_ids']));
}
function tnm_teacher_lesson_granted($teacherId,$lesson){
 if(!is_array($lesson))return false;
 if(tnm_lesson_is_free_ready($lesson))return true;
 foreach(lesson_course_ids_safe($lesson) as $cid){$c=course_by_id($cid);if($c&&($c['owner_id']??'')===$teacherId)return true;$en=enrollment_for($teacherId,$cid);if(!$en||!in_array(($en['share_type']??''),['teacher_readonly','teacher_teaching'],true))continue;if(($en['share_scope']??'all')==='all'||in_array((string)($lesson['id']??''),array_map('strval',$en['lesson_ids']??[]),true))return true;}
 return false;
}
function teacher_can_use_course($teacherId,$courseId){$u=user_by_id($teacherId);if(!$u||($u['role']??'')!=='teacher')return false;$c=course_by_id($courseId);if(!$c)return false;if(($c['owner_id']??'')===$teacherId)return true;return ($en=enrollment_for($teacherId,$courseId))!==null&&(($en['share_scope']??'all')==='all');}
function tnm_content_approval_status($item){
 // V3-1: dữ liệu cũ chưa có trường duyệt được coi là đã duyệt để không làm gián đoạn bài đang chạy.
 $s=strtolower(trim((string)($item['approval_status']??'')));
 return in_array($s,['pending','approved','rejected'],true)?$s:'approved';
}
function tnm_content_is_approved($item){return is_array($item)&&tnm_content_approval_status($item)==='approved';}
function tnm_course_is_student_ready($course){return tnm_content_is_approved($course);}
function tnm_lesson_is_student_ready($lesson){return tnm_content_is_approved($lesson);}
function lesson_course_ids_safe($lesson){
 $ids=[];
 if(isset($lesson['course_ids'])&&is_array($lesson['course_ids']))foreach($lesson['course_ids'] as $id){$id=(string)$id;if($id!==''&&!in_array($id,$ids,true))$ids[]=$id;}
 $primary=(string)($lesson['course_id']??'');if($primary!==''&&!in_array($primary,$ids,true))array_unshift($ids,$primary);return $ids;
}
function lesson_in_course_safe($lesson,$courseId){return in_array((string)$courseId,lesson_course_ids_safe($lesson),true);}
function lesson_order_for_course_safe($lesson,$courseId){$cid=(string)$courseId;$orders=$lesson['course_orders']??[];if(is_array($orders)&&isset($orders[$cid]))return (int)$orders[$cid];return (int)($lesson['order']??999999);}
function student_course_enrollment($studentId,$courseId){$e=enrollment_for($studentId,$courseId);if(!$e)return null;$u=user_by_id($studentId);return $u&&($u['role']??'')==='student'?$e:null;}
function student_lesson_allowed($studentId,$courseId,$lesson){
 // V3-1: học viên chỉ nhận nội dung của Giáo viên sau khi Admin quản trị duyệt cả Giáo trình và Bài học.
 $course=course_by_id($courseId);if(!$course||!tnm_course_is_student_ready($course)||!tnm_lesson_is_student_ready($lesson))return false;
 // V3-31: Giáo trình FREE mở toàn bộ nội dung cho học viên đã đăng ký, không cần cấp/share.
 if(($course['access_type']??'private')==='free')return true;
 // Bài FREE vẫn mở độc lập cho học viên đã đăng ký khi truy cập trực tiếp.
 if(($lesson['access_type']??'')==='free')return true;
 $e=student_course_enrollment($studentId,$courseId);if(!$e)return false;
 // Nếu giáo viên chỉ được duyệt một số bài, học viên không thể mở ngoài phạm vi đó.
 $grantTeacher=(string)($e['teacher_id']??'');if($grantTeacher!==''){$grant=enrollment_for($grantTeacher,$courseId);$teacherCourse=course_by_id($courseId);if($teacherCourse&&($teacherCourse['owner_id']??'')!==$grantTeacher&&$grant&&($grant['share_scope']??'all')==='lessons'&&!in_array((string)($lesson['id']??''),array_map('strval',$grant['lesson_ids']??[]),true))return false;}
 $overrides=is_array($e['lesson_overrides']??null)?$e['lesson_overrides']:[];$lid=(string)($lesson['id']??'');
 if($lid!==''&&array_key_exists($lid,$overrides))return (bool)$overrides[$lid];
 if(($e['open_mode']??'progressive')==='all')return true;$through=max(1,(int)($e['open_through_order']??1));return lesson_order_for_course_safe($lesson,$courseId)<=$through;
}
function save_enrollment($item){$a=json_read('enrollments.json');$found=false;foreach($a as &$x)if(($x['id']??'')===($item['id']??'')){$x=$item;$found=true;break;}unset($x);if(!$found)$a[]=$item;json_write('enrollments.json',$a);return $item;}
function ensure_access_request($user,$type=null){$type=$type?:((($user['role']??'')==='teacher')?'teacher_access':'student_access');$a=json_read('teacher_requests.json');foreach($a as $x)if(($x['type']??'')===$type&&($x['user_id']??'')===($user['id']??'')&&in_array(($x['status']??'pending'),['pending','approved'],true))return $x;$r=['id'=>uid('areq_'),'type'=>$type,'user_id'=>$user['id'],'teacher_id'=>$type==='teacher_access'?$user['id']:'','student_id'=>$type==='student_access'?$user['id']:'','student_name'=>$type==='student_access'?($user['name']??$user['username']??''):'','student_phone'=>$type==='student_access'?($user['phone']??''):'','status'=>'pending','created_at'=>date('c')];$a[]=$r;json_write('teacher_requests.json',$a);return $r;}
function mark_access_requests($userId,$status,$extra=[]){$a=json_read('teacher_requests.json');foreach($a as &$x)if(($x['user_id']??'')===$userId&&in_array(($x['type']??''),['teacher_access','student_access'],true)&&($x['status']??'pending')==='pending'){$x['status']=$status;foreach($extra as $k=>$v)$x[$k]=$v;}unset($x);json_write('teacher_requests.json',$a);}

/* V3-2 · Dọn yêu cầu/mã cấp quyền mồ côi khi tài khoản liên quan đã bị xóa. */
function tnm_request_has_orphan_user_ref($r,$ids=null){
 if($ids===null){$ids=[];foreach(json_read('users.json') as $u){$id=(string)($u['id']??'');if($id!=='')$ids[$id]=true;}}
 foreach(['user_id','student_id','teacher_id'] as $k){$rid=trim((string)($r[$k]??''));if($rid!==''&&!isset($ids[$rid]))return true;}return false;
}
function tnm_cleanup_orphan_account_records(){
 $users=json_read('users.json');$ids=[];$phones=[];
 foreach($users as $u){$id=(string)($u['id']??'');if($id!=='')$ids[$id]=true;$ph=phone_digits($u['phone']??'');if($ph!=='')$phones[$ph]=true;}
 $reqs=json_read('teacher_requests.json');$clean=[];$orphanPhones=[];$orphanCodes=[];$removedReq=0;
 foreach($reqs as $r){
   $status=strtolower(trim((string)($r['status']??'pending')));$orphan=tnm_request_has_orphan_user_ref($r,$ids);
   $pending=in_array($status,['','pending','pending_teacher','forwarded'],true);
   if($orphan&&$pending){$removedReq++;$ph=phone_digits($r['student_phone']??($r['recipient_phone']??''));if($ph!==''&&!isset($phones[$ph]))$orphanPhones[$ph]=true;$cd=strtoupper(trim((string)($r['code']??'')));if($cd!=='')$orphanCodes[$cd]=true;continue;}
   $clean[]=$r;
 }
 if($removedReq)json_write('teacher_requests.json',array_values($clean));
 $codes=json_read('codes.json');$cleanCodes=[];$removedCodes=0;
 foreach($codes as $c){
   $missingRef=false;
   foreach(['user_id','used_by','owner_id'] as $k){$rid=trim((string)($c[$k]??''));if($rid!==''&&!isset($ids[$rid])){$missingRef=true;break;}}
   $ph=phone_digits($c['recipient_phone']??'');$cd=strtoupper(trim((string)($c['code']??'')));$active=(bool)($c['active']??false);$unused=empty($c['used_at']);
   $orphan=($missingRef&&($active||$unused));
   if(!$orphan&&$active&&$ph!==''&&isset($orphanPhones[$ph])&&!isset($phones[$ph]))$orphan=true;
   if(!$orphan&&$active&&$cd!==''&&isset($orphanCodes[$cd]))$orphan=true;
   if($orphan){$removedCodes++;continue;}$cleanCodes[]=$c;
 }
 if($removedCodes)json_write('codes.json',array_values($cleanCodes));
 return ['requests'=>$removedReq,'codes'=>$removedCodes];
}

function teacher_profile($id){foreach(json_read('teacher_profiles.json') as $p)if(($p['user_id']??'')===$id)return $p;return null;}
function save_teacher_profile($profile){$a=json_read('teacher_profiles.json');$found=false;foreach($a as &$x)if(($x['user_id']??'')===$profile['user_id']){$x=$profile;$found=true;break;}if(!$found)$a[]=$profile;json_write('teacher_profiles.json',$a);}
function student_enrollments_for_teacher($teacherId){$out=[];$users=json_read('users.json');$emap=[];foreach($users as $u)$emap[$u['id']]=$u;foreach(json_read('enrollments.json') as $e){$sid=enrollment_user_id($e);if(($e['teacher_id']??'')!==$teacherId||$sid===''||!isset($emap[$sid]))continue;$x=$e;$x['student']=$emap[$sid];$x['course']=course_by_id($e['course_id']??'');$out[]=$x;}return $out;}
function teacher_requests_for($teacherId=''){return array_values(array_filter(json_read('teacher_requests.json'),fn($x)=>$teacherId===''||($x['teacher_id']??'')===$teacherId));}
function safe_filename($name){$name=preg_replace('/[^A-Za-z0-9._-]+/','-',basename($name));return trim($name,'-')?:'file';}
function safe_path_segment($name,$fallback='khac'){$name=preg_replace('/[^A-Za-z0-9._-]+/','-',trim((string)$name));$name=trim($name,'.-_');return $name!==''?$name:$fallback;}
function upload_file($field,$allowed,$subdir=''){
 if(empty($_FILES[$field])||$_FILES[$field]['error']===UPLOAD_ERR_NO_FILE)return '';
 if($_FILES[$field]['error']!==UPLOAD_ERR_OK)api_error('Upload file thất bại.');
 $name=safe_filename($_FILES[$field]['name']);$ext=strtolower(pathinfo($name,PATHINFO_EXTENSION));
 if(!in_array($ext,$allowed,true))api_error('Định dạng file không được phép: '.$ext);
 if($_FILES[$field]['size']>80*1024*1024)api_error('File quá lớn (tối đa 80MB).');
 $rel='';
 if(trim((string)$subdir)!==''){
   $parts=array_values(array_filter(preg_split('~[\\/]+~',(string)$subdir),fn($x)=>trim((string)$x)!==''));
   $parts=array_map(fn($x)=>safe_path_segment($x),$parts);$rel=implode('/',$parts);
 }
 if($rel==='')$rel=date('Y/m');
 $dir=UPLOAD_DIR.'/'.$rel;if(!is_dir($dir)&&!mkdir($dir,0755,true))api_error('Không thể tạo thư mục upload.',500);
 // V2-72: tên file dễ quản lý: tên gốc trước, mã phân biệt ở sau, ngày-tháng-năm ở cuối.
 // Ví dụ: Turkish-March-a1b2c3-04-10-2026.musicxml
 $stem=pathinfo($name,PATHINFO_FILENAME);$extPart=pathinfo($name,PATHINFO_EXTENSION);
 $stem=safe_path_segment($stem,'file');$uniq=bin2hex(random_bytes(3));$dateTail=date('d-m-Y');
 $finalName=$stem.'-'.$uniq.'-'.$dateTail.($extPart!==''?'.'.strtolower($extPart):'');
 $final=$dir.'/'.$finalName;
 if(!move_uploaded_file($_FILES[$field]['tmp_name'],$final))api_error('Không thể lưu file.');
 return 'uploads/'.$rel.'/'.basename($final);
}
function courses_for_user($u){
 $courses=json_read('courses.json');$en=json_read('enrollments.json');if(($u['role']??'')==='admin')return $courses;
 $uid=(string)($u['id']??'');$ids=[];
 foreach($en as $e){$eid=enrollment_user_id($e);$cid=(string)($e['course_id']??'');if($uid!==''&&$eid===$uid&&$cid!==''&&!(($u['role']??'')==='teacher'&&($e['share_scope']??'all')==='lessons'))$ids[$cid]=true;}
 foreach($courses as $c)if((string)($c['owner_id']??'')===$uid)$ids[(string)($c['id']??'')]=true;
 /* V3-32: FREE được xác định ở CẤP GIÁO TRÌNH, không suy ngược từ bài FREE để tránh lộ giáo trình gốc.
    Mọi học viên đã đăng ký được quyền đọc giáo trình access_type=free đã duyệt. */
 if(($u['role']??'')==='student')foreach($courses as $c){$cid=(string)($c['id']??'');if($cid!==''&&($c['access_type']??'private')==='free'&&tnm_course_is_student_ready($c))$ids[$cid]=true;}
 $out=array_values(array_filter($courses,fn($c)=>isset($ids[(string)($c['id']??'')])));
 if(($u['role']??'')==='student')$out=array_values(array_filter($out,fn($c)=>tnm_course_is_student_ready($c)));
 return $out;
}

/* V3-33 · Nhóm ảo cho các bài FREE nằm trong giáo trình nội bộ.
   Mục tiêu: học viên đã được duyệt vẫn thấy mọi bài FREE mà không lộ tên giáo trình gốc dùng để phân loại Admin. */
if(!defined('TNM_FREE_LESSONS_COURSE_ID'))define('TNM_FREE_LESSONS_COURSE_ID','__tnm_free_lessons__');
function tnm_lesson_is_free_ready($lesson){return is_array($lesson)&&(($lesson['access_type']??'')==='free')&&tnm_lesson_is_student_ready($lesson);}
function tnm_first_source_course_for_free_lesson($lesson){foreach(lesson_course_ids_safe($lesson) as $cid){$c=course_by_id((string)$cid);if($c&&tnm_course_is_student_ready($c))return (string)$c['id'];}return null;}
function tnm_classroom_orphan_free_lessons($u){
 if(($u['role']??'')!=='student'||strtolower((string)($u['approval_status']??''))!=='approved')return [];
 $visible=[];foreach(classroom_courses_for_user_base($u) as $c)$visible[(string)($c['id']??'')]=true;
 $out=[];foreach(json_read('lessons.json') as $l){if(!tnm_lesson_is_free_ready($l))continue;$ids=lesson_course_ids_safe($l);$covered=false;$source='';foreach($ids as $cid){$c=course_by_id((string)$cid);if(!$c||!tnm_course_is_student_ready($c))continue;if($source==='')$source=(string)$cid;if(isset($visible[(string)$cid])){$covered=true;break;}}if($covered||$source==='')continue;$x=$l;$x['_free_source_course_id']=$source;$x['order']=lesson_order_for_course_safe($l,$source);$out[]=$x;}
 usort($out,fn($a,$b)=>(int)($a['order']??0)<=>(int)($b['order']??0));return $out;
}

/* V3-31 · Phòng học HV hiển thị theo quyền ở CẤP GIÁO TRÌNH:
   - FREE: tự hiện cho mọi học viên đã đăng ký.
   - Theo quyền / Thương mại: chỉ hiện khi đã được cấp/share/mở quyền.
   Không còn suy ra một giáo trình là FREE chỉ vì nó chứa một bài FREE, nên giáo trình gốc dùng để phân loại không bị lộ ngoài ý muốn. */
function classroom_courses_for_user_base($u){
 if(($u['role']??'')!=='student')return courses_for_user($u);
 $uid=(string)($u['id']??'');if($uid==='')return [];
 $ids=[];foreach(json_read('enrollments.json') as $e){$eid=enrollment_user_id($e);$cid=(string)($e['course_id']??'');if($eid===$uid&&$cid!=='')$ids[$cid]=true;}
 $out=[];foreach(json_read('courses.json') as $c){$cid=(string)($c['id']??'');if($cid===''||!tnm_course_is_student_ready($c))continue;$type=(string)($c['access_type']??'private');if($type==='free'||isset($ids[$cid]))$out[]=$c;}
 return $out;
}
function classroom_courses_for_user($u){
 $out=classroom_courses_for_user_base($u);if(($u['role']??'')!=='student')return $out;
 if(strtolower((string)($u['approval_status']??''))==='approved'&&count(tnm_classroom_orphan_free_lessons($u))>0)$out[]=['id'=>TNM_FREE_LESSONS_COURSE_ID,'name'=>'BÀI HỌC DÀNH CHO BẠN','access_type'=>'free','virtual'=>true,'owner_id'=>''];
 return $out;
}
function can_edit_course($u,$course){return $u['role']==='admin'||($u['role']==='teacher'&&$course['owner_id']===$u['id']);}
function course_by_id($id){foreach(json_read('courses.json') as $c)if($c['id']===$id)return $c;return null;}
function lesson_by_id($id){foreach(json_read('lessons.json') as $l)if($l['id']===$id)return $l;return null;}
// Bảo mật V10.14F-S1: không còn mật khẩu admin mặc định viết cứng trong code.
// Khi cần tạo/khôi phục admin, sinh mật khẩu ngẫu nhiên và ghi vào data/ (thư mục đã chặn truy cập web bằng .htaccess).
// Chủ web mở file qua hPanel > File Manager, đăng nhập, đổi mật khẩu rồi XÓA file.
function tnm_admin_bootstrap_password(){
 $pass=rtrim(strtr(base64_encode(random_bytes(12)),'+/','-_'),'=');
 if(!is_dir(DATA_DIR))@mkdir(DATA_DIR,0755,true);
 $file=DATA_DIR.'/ADMIN-MAT-KHAU-TAM-'.date('Ymd-His').'.txt';
 @file_put_contents($file,"Tai khoan: admin\nMat khau tam: ".$pass."\nTao luc: ".date('c')."\nHay dang nhap, doi mat khau ngay, roi XOA file nay.\n",LOCK_EX);
 @chmod($file,0600);
 error_log('[hocnhac] Da tao mat khau admin tam thoi trong data/ (xem file ADMIN-MAT-KHAU-TAM-*.txt).');
 return $pass;
}
function ensure_admin(){
 $users=json_read('users.json');$found=-1;
 // V3: chỉ bảo đảm luôn tồn tại một tài khoản Admin hợp lệ; không tự reset mật khẩu đang dùng.
 foreach($users as $i=>$u)if((string)($u['id']??'')==='usr_admin'){$found=$i;break;}
 if($found<0)foreach($users as $i=>$u)if(strtolower(trim((string)($u['username']??'')))==='admin'){$found=$i;break;}
 if($found<0)foreach($users as $i=>$u)if(($u['role']??'')==='admin'){$found=$i;break;}
 if($found<0){$users[]=['id'=>'usr_admin','username'=>'admin','email'=>'','name'=>'Quản trị viên','password'=>password_hash(tnm_admin_bootstrap_password(),PASSWORD_DEFAULT),'role'=>'admin','active'=>true,'created_at'=>date('c')];json_write('users.json',$users);return;}
 $changed=false;$u=$users[$found];
 if(($u['role']??'')!=='admin'){$u['role']='admin';$changed=true;}
 if(trim((string)($u['username']??''))===''){$u['username']='admin';$changed=true;}
 if(!array_key_exists('active',$u)||!user_is_active($u)){$u['active']=true;$changed=true;}
 $stored=(string)($u['password']??'');
 if($stored!==''&&password_get_info($stored)['algo']===0){$u['password']=password_hash($stored,PASSWORD_DEFAULT);$changed=true;}
 if($stored===''){$u['password']=password_hash(tnm_admin_bootstrap_password(),PASSWORD_DEFAULT);$changed=true;}
 if($changed){$users[$found]=$u;json_write('users.json',$users);}
}
tnm_migrate_legacy_domain_once();
ensure_admin();

require_once dirname(__DIR__).'/lesson-access.php';

require_once dirname(__DIR__).'/lesson-media-save.php';
