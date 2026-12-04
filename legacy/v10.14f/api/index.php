<?php
require __DIR__.'/config.php';
require_once __DIR__.'/../catalog-lib.php';
header('Content-Type: application/json; charset=utf-8');
$action=$_POST['action']??$_GET['action']??'';
/* V3 · Giải phóng session lock cho API đã đăng nhập không cần ghi session.
   Giúp nhiều request dashboard/media chạy song song thay vì chờ nhau. */
$tnmSessionWriteActions=['tnm_lesson','login','logout','register','student_update_profile','teacher_update_account','admin_update_own_account'];
if(session_status()===PHP_SESSION_ACTIVE&&!in_array($action,$tnmSessionWriteActions,true)&&!empty($_SESSION['hocnhac_user'])){current_user();if(session_status()===PHP_SESSION_ACTIVE)session_write_close();}

// V2-48: Giáo viên được quyền duyệt học viên trực tiếp vào lớp.
// Admin 1 vẫn giữ toàn quyền quản trị tài khoản, trạng thái, giáo trình và liên kết học viên.
function teacher_finalize_student_access($teacher,$student,$course){
 if(!$teacher||($teacher['role']??'')!=='teacher'||!$student||($student['role']??'')!=='student'||!$course)api_error('Dữ liệu giáo viên, học viên hoặc giáo trình không hợp lệ.');
 if(!teacher_can_assign_course($teacher['id'],$course['id']))api_error('Giáo viên chỉ được tham khảo giáo trình này, không được cấp cho học viên.');
 if(!tnm_course_is_student_ready($course))api_error('Giáo trình đang chờ Admin quản trị duyệt nên chưa thể cấp cho học viên.',409);
 if(tnm_student_has_other_companion($student['id'],$teacher['id']))api_error('Học viên đang có Giáo viên đồng hành khác. Học viên cần xin nghỉ và được giáo viên hiện tại duyệt trước khi chuyển giáo viên.');
 $codes=json_read('codes.json');$code=generate_role_code('student',$student['phone']??'');$reused=-1;
 foreach($codes as $i=>$c)if(($c['type']??'')==='student_invite'&&($c['owner_id']??'')===$teacher['id']&&phone_digits($c['recipient_phone']??'')===phone_digits($student['phone']??'')&&empty($c['used_at'])&&($c['active']??true)){$reused=$i;break;}
 $exists=false;foreach($codes as $c)if(strtoupper((string)($c['code']??''))===strtoupper($code)){$exists=true;break;}
 if($reused>=0){$codes[$reused]['user_id']=$student['id'];$codes[$reused]['used_at']=date('c');$codes[$reused]['used_by']=$student['id'];$codes[$reused]['active']=false;$codes[$reused]['course_id']=$course['id'];json_write('codes.json',$codes);}
 else if(!$exists){$codes[]=['id'=>uid('code_'),'code'=>$code,'type'=>'student_access','role'=>'student','course_id'=>$course['id'],'owner_id'=>$teacher['id'],'user_id'=>$student['id'],'recipient_phone'=>$student['phone']??'','student_name'=>user_nickname($student),'created_by'=>$teacher['id'],'created_at'=>date('c'),'active'=>true];json_write('codes.json',$codes);}
 $student['approval_status']='approved';$student['active']=true;$student['access_code']=$code;$student['onboarding_done']=true;save_user($student);
 $en=enrollment_for($student['id'],$course['id']);
 if(!$en)$en=['id'=>uid('enr_'),'user_id'=>$student['id'],'course_id'=>$course['id'],'teacher_id'=>$teacher['id'],'created_by'=>$teacher['id'],'created_at'=>date('c')];
 $en['teacher_id']=$teacher['id'];$en['open_mode']=$en['open_mode']??'progressive';$en['open_through_order']=max(1,(int)($en['open_through_order']??1));$en['teacher_approved_at']=date('c');save_enrollment($en);
 mark_access_requests($student['id'],'approved',['approved_by'=>$teacher['id'],'approved_at'=>date('c'),'code'=>$code]);
 return [$student,$code,$en];
}
function tnm_student_companion_teacher_ids($studentId){
 $ids=[];foreach(json_read('enrollments.json') as $e){$sid=(string)($e['user_id']??($e['student_id']??''));$tid=(string)($e['teacher_id']??'');if($sid===(string)$studentId&&$tid!=='')$ids[$tid]=true;}return array_keys($ids);
}
function tnm_student_active_companion_id($studentId){
 $ids=tnm_student_companion_teacher_ids($studentId);return $ids[0]??'';
}
function tnm_student_has_other_companion($studentId,$teacherId){
 foreach(tnm_student_companion_teacher_ids($studentId) as $tid)if((string)$tid!==(string)$teacherId)return true;return false;
}
if($action==='session'){$cu=current_user();api_ok(['user'=>$cu,'csrf'=>csrf(),'next'=>$cu?post_auth_redirect_for($cu):'/login.php']);}
if($action==='request_otp'){
 check_csrf($_POST['csrf']??'');$phone=phone_digits($_POST['phone']??'');$purpose=(string)($_POST['purpose']??'register');
 if(!in_array($purpose,['register','forgot'],true))api_error('Mục đích OTP không hợp lệ.');
 $exists=null;foreach(json_read('users.json') as $x)if(phone_digits($x['phone']??'')===$phone){$exists=$x;break;}
 if($purpose==='register'&&$exists)api_error('Số điện thoại này đã có tài khoản. Hãy đăng nhập hoặc dùng Quên mật khẩu.');
 if($purpose==='forgot'){if(!$exists)api_error('Không tìm thấy tài khoản với số điện thoại này.');if(($exists['role']??'')==='admin')api_error('Admin quản trị không đặt lại mật khẩu qua OTP công khai.',403);}
 api_ok(otp_request_code($phone,$purpose));
}
if($action==='login'){
 check_csrf($_POST['csrf']??'');$login=trim($_POST['login']??'');$loginLower=strtolower($login);$loginPhone=phone_digits($login);$pass=$_POST['password']??'';
 foreach(json_read('users.json') as $u){
  $match=strtolower((string)($u['username']??''))===$loginLower||(($u['email']??'')!==''&&strtolower((string)$u['email'])===$loginLower)||($loginPhone!==''&&phone_digits($u['phone']??'')===$loginPhone);
  $storedPassword=(string)($u['password']??'');$passwordOk=$storedPassword!==''&&password_verify($pass,$storedPassword);
  if(!$passwordOk&&$storedPassword!==''&&password_get_info($storedPassword)['algo']===0&&hash_equals($storedPassword,(string)$pass)){$passwordOk=true;$u['password']=password_hash($pass,PASSWORD_DEFAULT);save_user($u);}
  if($match&&$passwordOk){
   $role=(string)($u['role']??'');$approval=strtolower(trim((string)($u['approval_status']??'')));
   if(in_array($role,['student','teacher'],true)&&$approval!=='approved'){
    if($approval==='rejected')api_error('Tài khoản đã bị từ chối. Vui lòng liên hệ Admin quản trị.',403);
    api_error('Tài khoản đang chờ Admin quản trị duyệt. Bạn chưa thể đăng nhập.',403);
   }
   if(!user_is_active($u))api_error('Tài khoản đang tạm khóa hoặc tạm nghỉ.',403);
   $token='';if($role==='student'){$token=make_student_session_token();$u['active_session_token']=$token;$u['active_session_at']=date('c');$u['active_session_agent_hash']=hash('sha256',(string)($_SERVER['HTTP_USER_AGENT']??''));save_user($u);}
   $_SESSION['hocnhac_user']=['id'=>$u['id'],'username'=>$u['username'],'name'=>user_nickname($u),'email'=>$u['email']??'','role'=>$u['role'],'session_token'=>$token];
    $next=post_auth_redirect_for($u);$entry=$_SESSION['tnm_lesson_after_login']??null;unset($_SESSION['tnm_lesson_after_login']);if(is_array($entry)&&time()-(int)($entry['time']??0)<600&&strpos((string)($entry['url']??''),'learn.php?')===0)$next=$entry['url'];
   api_ok(['user'=>current_user(),'csrf'=>csrf(),'next'=>$next]);
  }
 }
 api_error('Sai số điện thoại / tài khoản Admin hoặc mật khẩu.',401);
}
if($action==='logout'){$cu=current_user();if($cu&&($cu['role']??'')==='student'){$full=user_by_id($cu['id']);$tok=(string)($_SESSION['hocnhac_user']['session_token']??'');if($full&&$tok!==''&&hash_equals((string)($full['active_session_token']??''),$tok)){$full['active_session_token']='';save_user($full);}}session_destroy();api_ok();}
if($action==='forgot_password_reset'){
 check_csrf($_POST['csrf']??'');$phone=phone_digits($_POST['phone']??'');$otp=trim((string)($_POST['otp']??''));$pass=(string)($_POST['password']??'');$pass2=(string)($_POST['password_confirm']??'');
 if($phone===''||$otp===''||strlen($pass)<8||$pass!==$pass2)api_error('Vui lòng nhập SĐT, OTP và mật khẩu mới từ 8 ký tự; phần xác nhận phải trùng khớp.');
 $found=null;foreach(json_read('users.json') as $x)if(phone_digits($x['phone']??'')===$phone){$found=$x;break;}if(!$found)api_error('Không tìm thấy tài khoản.',404);if(($found['role']??'')==='admin')api_error('Admin quản trị không đặt lại bằng OTP công khai.',403);
 otp_verify_code($phone,'forgot',$otp);$found['password']=password_hash($pass,PASSWORD_DEFAULT);$found['password_reset_at']=date('c');$found['phone_verified_at']=$found['phone_verified_at']??date('c');save_user($found);api_ok(['message'=>'Đã đặt lại mật khẩu. Bạn có thể đăng nhập bằng số điện thoại và mật khẩu mới.']);
}
if($action==='register'){
 check_csrf($_POST['csrf']??'');$role=$_POST['role']??'student';if(!in_array($role,['student','teacher'],true))api_error('Loại tài khoản không hợp lệ.');
 $phone=trim($_POST['phone']??'');$digits=phone_digits($phone);$nickname=trim($_POST['nickname']??'');$birthYear=(int)($_POST['birth_year']??0);$gender=(string)($_POST['gender']??'other');if(!in_array($gender,['male','female','other'],true))$gender='other';$address=trim($_POST['address']??'');$pass=$_POST['password']??'';$pass2=$_POST['password_confirm']??'';$request=trim($_POST['personal_request']??'');$otp=trim((string)($_POST['otp']??''));
 $yearNow=(int)date('Y');$age=max(1,$yearNow-$birthYear);$identityOk=$birthYear>=1900&&$birthYear<=$yearNow&&($role!=='teacher'||$age>=18);$nicknameLen=function_exists('mb_strlen')?mb_strlen($nickname,'UTF-8'):strlen($nickname);
$simple=($role==='student');
 if($simple){$identityOk=$birthYear===0||($birthYear>=1900&&$birthYear<=$yearNow);$age=$birthYear>0?$age:0;$pass2=$pass;$otp='-';$gender='other';
  if(strlen($digits)<9||$nicknameLen<2||$nicknameLen>60||strlen($address)<2||strlen($pass)<6||!$identityOk)api_error('Vui lòng nhập số điện thoại, tên gọi (biệt danh), địa chỉ và mật khẩu từ 6 ký tự.');}
  if(!$simple&&(strlen($digits)<9||!$identityOk||$nicknameLen>60||strlen($address)<2||strlen($pass)<8||$pass!==$pass2||$otp===''))api_error('Vui lòng kiểm tra số điện thoại, OTP, biệt danh, năm sinh, giới tính, địa chỉ và mật khẩu xác nhận.');
 $users=json_read('users.json');foreach($users as $x)if(phone_digits($x['phone']??'')===$digits)api_error('Số điện thoại này đã có tài khoản.');if(!$simple)otp_verify_code($digits,'register',$otp);
 $username=$digits;$display=$nickname!==''?$nickname:mask_phone($digits);$userId=uid('usr_');$avatar=upload_avatar_file('avatar_file',$role,$userId);if($avatar==='')$avatar=default_avatar_for($role,$gender);$code=generate_role_code($role,$digits);
 $approvalSettings=json_read('settings.json',[]);$approvalRequired=$role==='teacher'?((int)($approvalSettings['teacher_approval_required']??1)===1):((int)($approvalSettings['student_approval_required']??1)===1);$initialApproval=$approvalRequired?'pending':'approved';
 // Bảo mật V10.14F-S2: học viên đăng ký không qua OTP thì số điện thoại CHƯA được xác minh.
 // Không tự kích hoạt tài khoản chưa xác minh (tránh mạo danh số điện thoại người khác); chuyển sang chờ Admin duyệt.
 // Muốn quay lại hành vi cũ: đặt "student_unverified_auto_approve": 1 trong data/settings.json.
 $phoneVerified=!$simple;
 if($simple&&!$approvalRequired&&(int)($approvalSettings['student_unverified_auto_approve']??0)!==1){$approvalRequired=true;$initialApproval='pending';}
 $u=['id'=>$userId,'username'=>$username,'email'=>'','name'=>$display,'nickname'=>$nickname,'phone'=>$digits,'gender'=>$gender,'age'=>$age,'birth_year'=>$birthYear,'address'=>$address,'avatar'=>$avatar,'personal_request'=>$request,'interest'=>trim((string)($_POST['interest']??'')),'password'=>password_hash($pass,PASSWORD_DEFAULT),'role'=>$role,'active'=>!$approvalRequired,'approval_status'=>$initialApproval,'onboarding_done'=>false,'access_code'=>$code,'phone_verified_at'=>$phoneVerified?date('c'):null,'created_at'=>date('c')];
 $sessionToken='';
 $codes=json_read('codes.json');$autoEnroll=[];if($role==='student'){foreach($codes as &$ci)if(($ci['type']??'')==='student_invite'&&phone_digits($ci['recipient_phone']??'')===$digits&&empty($ci['used_at'])&&($ci['active']??true)){$cid=(string)($ci['course_id']??'');if($cid!==''&&course_by_id($cid)){$autoEnroll[]=['course_id'=>$cid,'teacher_id'=>(string)($ci['owner_id']??'')];$ci['user_id']=$u['id'];}}unset($ci);}
 $users[]=$u;json_write('users.json',$users);$codes[]=['id'=>uid('code_'),'code'=>$code,'type'=>$role==='teacher'?'teacher_access':'student_access','role'=>$role,'user_id'=>$u['id'],'recipient_phone'=>$digits,'created_by'=>$u['id'],'created_at'=>date('c'),'active'=>true];json_write('codes.json',$codes);
 if($role==='teacher'){$p=['user_id'=>$u['id'],'display_name'=>$display,'nickname'=>$nickname,'phone'=>$digits,'gender'=>$gender,'birth_year'=>$birthYear,'age'=>$age,'address'=>$address,'avatar'=>$avatar,'specialties'=>'','bio'=>'','contract_mode'=>'','center'=>'','contract_note'=>$request,'approval_status'=>$initialApproval,'updated_at'=>date('c')];json_write('teacher_profiles.json',array_merge(json_read('teacher_profiles.json'),[$p]));if($approvalRequired)ensure_access_request($u,'teacher_access');}
 else{if($approvalRequired)ensure_access_request($u,'student_access');}
 $registerMessage=$approvalRequired?'Đăng ký thành công. Tài khoản đang chờ Admin quản trị duyệt.':'Đăng ký thành công. Tài khoản đã được tự động kích hoạt, bạn có thể đăng nhập ngay.';
 if($role==='student'&&!$approvalRequired){$tk=make_student_session_token();$u['active_session_token']=$tk;$u['active_session_at']=date('c');$u['active_session_agent_hash']=hash('sha256',(string)($_SERVER['HTTP_USER_AGENT']??''));save_user($u);$_SESSION['hocnhac_user']=['id'=>$u['id'],'username'=>$u['username'],'name'=>user_nickname($u),'email'=>'','role'=>$u['role'],'session_token'=>$tk];api_ok(['registered'=>true,'role'=>$role,'logged_in'=>true,'message'=>'Đăng ký thành công. Chào mừng bạn!','next'=>post_auth_redirect_for($u)]);}
 api_ok(['registered'=>true,'role'=>$role,'message'=>$registerMessage,'next'=>'/login.php?registered=1&role='.rawurlencode($role)]);
}
if($action==='sign_teacher_contract'){
 check_csrf($_POST['csrf']??'');require_role(['teacher']);$cu=current_user();$full=user_by_id($cu['id']);if(!$full)api_error('Không tìm thấy tài khoản giáo viên.');
 $legal=trim((string)($_POST['legal_name']??''));$phone=phone_digits($_POST['phone']??($full['phone']??''));$pass=(string)($_POST['current_password']??'');$agree=(string)($_POST['agree']??'');
 $specialties=trim((string)($_POST['specialties']??''));$experienceYears=(int)($_POST['experience_years']??0);$contractMode=trim((string)($_POST['contract_mode']??''));$center=trim((string)($_POST['center']??''));$contractNote=trim((string)($_POST['contract_note']??''));
 if($legal===''||$phone===''||$specialties===''||$experienceYears<0||$experienceYears>60||!in_array($contractMode,['online','center','both'],true)||$contractNote===''||$agree!=='1')api_error('Hãy điền đầy đủ Họ tên, Chuyên môn, Số năm kinh nghiệm, Hình thức giảng dạy, thông tin/thời gian có thể dạy và tick xác nhận hồ sơ.');
 if(in_array($contractMode,['center','both'],true)&&$center==='')api_error('Vui lòng nhập Trung tâm / cơ sở gần nhất khi chọn hình thức dạy tại Trung tâm.');
 if($phone!==phone_digits($full['phone']??''))api_error('Số điện thoại phải đúng với tài khoản đã đăng ký.',403);
 if(empty($full['password'])||!password_verify($pass,$full['password']))api_error('Mật khẩu tài khoản không đúng.',403);
 if(agreement_hash('teacher_contract')==='')api_error('Không tìm thấy văn bản hợp đồng trên hệ thống.',500);
 // Nếu đã ký đúng phiên bản hiện tại thì không tạo thêm bản ký trùng.
 $r=agreement_latest($full['id'],'teacher_contract');$wasApproved=(($full['approval_status']??'pending')==='approved');
 if(!agreement_signed($full['id'],'teacher_contract')){
   $full['legal_name']=$legal;$full['teacher_contract_signed_at']=date('c');$full['approval_status']=$wasApproved?'approved':'pending';$full['onboarding_done']=true;$full['experience_years']=$experienceYears;$full['contract_mode']=$contractMode;$full['center']=$center;$full['contract_note']=$contractNote;save_user($full);
   $r=agreement_save_signature($full,'teacher_contract',$legal,$legal);
 }else{
   $full['legal_name']=$legal;$full['approval_status']=$wasApproved?'approved':'pending';$full['onboarding_done']=true;$full['experience_years']=$experienceYears;$full['contract_mode']=$contractMode;$full['center']=$center;$full['contract_note']=$contractNote;save_user($full);
 }
 $p=teacher_profile($full['id'])??['user_id'=>$full['id']];$p['display_name']=$p['display_name']??user_nickname($full);$p['phone']=$full['phone']??'';$p['specialties']=$specialties;$p['experience_years']=$experienceYears;$p['contract_mode']=$contractMode;$p['center']=$center;$p['contract_note']=$contractNote;$p['approval_status']=$wasApproved?'approved':'pending';$p['updated_at']=date('c');save_teacher_profile($p);
 // Giáo viên mới cần Admin quản trị duyệt; GV đã được duyệt chỉ xác nhận lại điều khoản mới.
 if(!$wasApproved)ensure_access_request($full,'teacher_access');
 api_ok(['agreement'=>$r,'next'=>$wasApproved?'/teacher.php':'/teacher_contract.php?pending=1','message'=>$wasApproved?'Đã xác nhận điều khoản mới.':'Đã ký và gửi hồ sơ giảng dạy. Vui lòng chờ Admin quản trị duyệt.']);
}
if($action==='sign_student_terms'){
 check_csrf($_POST['csrf']??'');require_role(['student']);$cu=current_user();$full=user_by_id($cu['id']);if(!$full)api_error('Không tìm thấy tài khoản học viên.');
 $pass=(string)($_POST['current_password']??'');$agree=(string)($_POST['agree']??'');if($agree!=='1')api_error('Hãy xác nhận đã đọc và đồng ý với cam kết học tập.');if(empty($full['password'])||!password_verify($pass,$full['password']))api_error('Mật khẩu tài khoản không đúng.',403);
 if(agreement_hash('student_terms')==='')api_error('Không tìm thấy văn bản cam kết học viên.',500);$r=agreement_save_signature($full,'student_terms',user_nickname($full),user_nickname($full));api_ok(['agreement'=>$r,'next'=>'/learn.php']);
}
if($action==='admin_save_agreement_terms'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$type=trim((string)($_POST['type']??''));if(!in_array($type,['teacher_contract','student_terms'],true))api_error('Loại điều khoản không hợp lệ.');$content=trim((string)($_POST['content']??''));if(tnm_strlen($content)<50)api_error('Nội dung điều khoản quá ngắn.');
 $all=json_read('agreement_terms.json',[]);$cur=is_array($all[$type]??null)?$all[$type]:[];$oldContent=agreement_content($type);$rev=(int)preg_replace('/\D+/','',(string)($cur['revision']??'1'));if($rev<1)$rev=1;if($content!==$oldContent)$rev++;
 $all[$type]=['content'=>$content,'revision'=>(string)$rev,'updated_at'=>date('c'),'updated_by'=>current_user()['id']??'admin'];json_write('agreement_terms.json',$all);
 if($content!==$oldContent){$log=json_read('agreement_updates.json',[]);$log[]=['id'=>uid('term_'),'type'=>$type,'revision'=>(string)$rev,'document_hash'=>hash('sha256',$content),'updated_at'=>date('c'),'updated_by'=>current_user()['id']??'admin'];json_write('agreement_updates.json',$log);}
 api_ok(['type'=>$type,'revision'=>(string)$rev,'changed'=>$content!==$oldContent,'message'=>$content!==$oldContent?'Đã cập nhật điều khoản. GV/HV sẽ được yêu cầu xác nhận lại khi đăng nhập.':'Nội dung không thay đổi.']);
}
if($action==='teacher_onboarding_save'){
 require_role(['teacher']); $u=current_user(); $a=json_read('users.json'); foreach($a as &$x) if($x['id']===$u['id']){$x['onboarding_done']=true;$x['contract_mode']=trim($_POST['contract_mode']??'');$x['center']=trim($_POST['center']??'');$x['contract_note']=trim($_POST['contract_note']??'');} json_write('users.json',$a);
 $p=teacher_profile($u['id'])??['user_id'=>$u['id']]; $p['display_name']=trim($_POST['display_name']??($p['display_name']??$u['name']));$p['phone']=trim($_POST['phone']??($p['phone']??$u['phone']??''));$p['specialties']=trim($_POST['specialties']??($p['specialties']??''));$p['bio']=trim($_POST['bio']??($p['bio']??''));$p['contract_mode']=trim($_POST['contract_mode']??'');$p['center']=trim($_POST['center']??'');$p['contract_note']=trim($_POST['contract_note']??'');$p['approval_status']=$u['approval_status']??'pending';$p['updated_at']=date('c');save_teacher_profile($p);api_ok(['profile'=>$p]);
}
if($action==='student_onboarding_done'){require_role(['student']);$a=json_read('users.json');foreach($a as &$x)if($x['id']===current_user()['id']){$x['onboarding_done']=true;$x['trial_status']='trial';$x['trial_note']=trim($_POST['trial_note']??'');}unset($x);json_write('users.json',$a);api_ok();}
if($action==='student_request_teacher'){
 check_csrf($_POST['csrf']??'');require_role(['student']);$student=current_user();$activeTeacherId=tnm_student_active_companion_id($student['id']);if($activeTeacherId!=='')api_error('Bạn đang có Giáo viên đồng hành. Muốn đổi giáo viên, hãy gửi yêu cầu xin nghỉ và chờ giáo viên hiện tại duyệt.');$teacher=null;$teacherId=trim((string)($_POST['teacher_id']??''));$teacherQuery=trim((string)($_POST['teacher_query']??''));
 if($teacherId!=='')$teacher=user_by_id($teacherId);
 if(!$teacher&&$teacherQuery!==''){$qd=phone_digits($teacherQuery);$ql=strtolower($teacherQuery);$matches=[];foreach(json_read('users.json') as $x){if(($x['role']??'')!=='teacher'||!teacher_approved($x))continue;$ok=strtolower((string)($x['access_code']??''))===$ql||strtolower(user_nickname($x))===$ql||($qd!==''&&phone_digits($x['phone']??'')===$qd);if($ok)$matches[]=$x;}if(count($matches)>1)api_error('Có nhiều giáo viên trùng biệt danh. Hãy nhập mã GV hoặc số điện thoại để chọn chính xác.');$teacher=$matches[0]??null;}
 if(!$teacher||!teacher_approved($teacher))api_error('Không tìm thấy giáo viên phù hợp hoặc giáo viên chưa sẵn sàng nhận học viên.');
 foreach(json_read('enrollments.json') as $e){$sid=(string)($e['user_id']??($e['student_id']??''));if($sid===$student['id']&&(string)($e['teacher_id']??'')===$teacher['id'])api_error('Giáo viên này đã đồng hành cùng bạn trong lớp học hiện tại.');}
 $note=trim($_POST['note']??'');$a=json_read('teacher_requests.json');foreach($a as $r)if(($r['type']??'')==='student_teacher_join'&&($r['student_id']??'')===$student['id']&&in_array(($r['status']??''),['pending_teacher','forwarded'],true))api_error('Bạn đã có một yêu cầu đang chờ giáo viên xử lý.');
 $r=['id'=>uid('join_'),'type'=>'student_teacher_join','teacher_id'=>$teacher['id'],'student_id'=>$student['id'],'student_name'=>user_nickname($student),'student_phone'=>$student['phone']??'','note'=>$note,'status'=>'pending_teacher','created_at'=>date('c')];$a[]=$r;json_write('teacher_requests.json',$a);api_ok(['request'=>$r]);
}
if($action==='student_request_teacher_leave'){
 check_csrf($_POST['csrf']??'');require_role(['student']);$student=current_user();$teacherId=tnm_student_active_companion_id($student['id']);if($teacherId==='')api_error('Bạn hiện chưa có Giáo viên đồng hành.');
 $a=json_read('teacher_requests.json');foreach($a as $r)if(($r['type']??'')==='student_teacher_leave'&&($r['student_id']??'')===$student['id']&&($r['teacher_id']??'')===$teacherId&&($r['status']??'')==='pending_teacher')api_error('Yêu cầu xin nghỉ đang chờ giáo viên xác nhận.');
 $r=['id'=>uid('leave_'),'type'=>'student_teacher_leave','teacher_id'=>$teacherId,'student_id'=>$student['id'],'student_name'=>user_nickname($student),'student_phone'=>$student['phone']??'','note'=>trim($_POST['note']??''),'status'=>'pending_teacher','created_at'=>date('c')];$a[]=$r;json_write('teacher_requests.json',$a);api_ok(['request'=>$r]);
}
if($action==='student_request_full_course'){
 require_role(['student']); $teacher= user_by_id((string)($_POST['teacher_id']??'')); $course=course_by_id((string)($_POST['course_id']??'')); if(!$teacher||($teacher['role']??'')!=='teacher'||!$course||($course['owner_id']??'')!==$teacher['id']) api_error('Giáo viên hoặc giáo trình không hợp lệ.');
 $a=json_read('teacher_requests.json');$a[]=['id'=>uid('treq_'),'type'=>'student_full_course','teacher_id'=>$teacher['id'],'course_id'=>$course['id'],'student_id'=>current_user()['id'],'student_name'=>current_user()['name'],'note'=>trim($_POST['note']??''),'status'=>'pending','created_at'=>date('c')];json_write('teacher_requests.json',$a);api_ok(['request'=>end($a)]);
}
if($action==='student_onboarding_data'){
 require_role(['student']);$cu=current_user();$allUsers=json_read('users.json');$userMap=[];foreach($allUsers as $x)$userMap[$x['id']??'']=$x;
 $companions=[];$activeTeacherId=tnm_student_active_companion_id($cu['id']);if($activeTeacherId!==''){$t=$userMap[$activeTeacherId]??null;if($t&&($t['role']??'')==='teacher'&&!empty($t['access_code']))$companions[$activeTeacherId]=['id'=>$activeTeacherId,'code'=>$t['access_code'],'nickname'=>user_nickname($t),'avatar'=>user_avatar($t),'active'=>teacher_approved($t)];}
 $teachers=[];foreach($allUsers as $x)if(($x['role']??'')==='teacher'&&teacher_approved($x)&&!empty($x['access_code'])){$teachers[]=['id'=>$x['id'],'code'=>$x['access_code'],'nickname'=>user_nickname($x),'avatar'=>user_avatar($x),'is_current'=>isset($companions[$x['id']])];}
 $requests=array_values(array_filter(json_read('teacher_requests.json'),fn($r)=>($r['type']??'')==='student_teacher_join'&&($r['student_id']??'')===$cu['id']));usort($requests,fn($a,$b)=>strcmp((string)($b['created_at']??''),(string)($a['created_at']??'')));$latest=$requests[0]??null;if($latest){$t=user_by_id((string)($latest['teacher_id']??''));$latest['teacher_code']=$t['access_code']??'';$latest['teacher_nickname']=$t?user_nickname($t):'';}
 $leaveRequests=array_values(array_filter(json_read('teacher_requests.json'),fn($r)=>($r['type']??'')==='student_teacher_leave'&&($r['student_id']??'')===$cu['id']));usort($leaveRequests,fn($a,$b)=>strcmp((string)($b['created_at']??''),(string)($a['created_at']??'')));$leaveLatest=$leaveRequests[0]??null;
 api_ok(['teachers'=>$teachers,'companions'=>array_values($companions),'request'=>$latest,'leave_request'=>$leaveLatest]);
}
if($action==='student_search_teachers'){
 require_role(['student']);$cu=current_user();if(tnm_student_active_companion_id($cu['id'])!=='')api_error('Bạn đang có Giáo viên đồng hành. Hãy hoàn tất thủ tục xin nghỉ trước khi tìm giáo viên khác.');$q=trim((string)($_POST['q']??$_GET['q']??''));$ql=strtolower($q);$qd=phone_digits($q);$out=[];foreach(json_read('users.json') as $t){if(($t['role']??'')!=='teacher'||!teacher_approved($t)||empty($t['access_code']))continue;$nick=user_nickname($t);$match=$q===''||stripos((string)($t['access_code']??''),$q)!==false||stripos($nick,$q)!==false||($qd!==''&&str_contains(phone_digits($t['phone']??''),$qd));if(!$match)continue;$out[]=['id'=>$t['id'],'code'=>$t['access_code'],'nickname'=>$nick,'avatar'=>user_avatar($t)];if(count($out)>=30)break;}api_ok(['teachers'=>$out]);
}
if($action==='student_account_update'){
 check_csrf($_POST['csrf']??'');require_role(['student']);$cu=current_user();$u=user_by_id($cu['id']);if(!$u)api_error('Không tìm thấy tài khoản.');$nickname=trim($_POST['nickname']??($_POST['name']??''));$birthYear=(int)($_POST['birth_year']??0);$gender=(string)($_POST['gender']??($u['gender']??'other'));if(!in_array($gender,['male','female','other'],true))$gender='other';$address=trim($_POST['address']??'');$now=(int)date('Y');if($birthYear<1900||$birthYear>$now||strlen($address)<2)api_error('Vui lòng kiểm tra thông tin cá nhân.');$display=$nickname!==''?$nickname:mask_phone($u['phone']??'');$u['name']=$display;$u['nickname']=$nickname;$u['username']=phone_digits($u['phone']??($u['username']??''));$u['gender']=$gender;$u['birth_year']=$birthYear;$u['age']=max(1,$now-$birthYear);$u['address']=$address;$u=sync_user_role_code($u);$avatar=upload_avatar_file('avatar_file','student',$u['id']);if($avatar!=='')$u['avatar']=$avatar;elseif(empty($u['avatar']))$u['avatar']=default_avatar_for('student',$gender);$newPass=(string)($_POST['new_password']??'');if($newPass!==''){$current=(string)($_POST['current_password']??'');$confirm=(string)($_POST['confirm_password']??'');if(strlen($newPass)<8||$newPass!==$confirm)api_error('Mật khẩu mới phải từ 8 ký tự và phần xác nhận phải trùng khớp.');if(empty($u['password'])||!password_verify($current,$u['password']))api_error('Mật khẩu hiện tại không đúng.');$u['password']=password_hash($newPass,PASSWORD_DEFAULT);}save_user($u);$_SESSION['hocnhac_user']['username']=$u['username'];$_SESSION['hocnhac_user']['name']=user_nickname($u);$safe=$u;unset($safe['password']);api_ok(['user'=>$safe]);
}

function tnm_student_media_url($lesson,$courseId,$field){
 $src=trim((string)($lesson[$field]??''));if($src==='')return '';
 $isLocal=strpos(ltrim(str_replace('\\','/',$src),'/'),'uploads/')===0;
 $isDrive=(bool)preg_match('~^https?://(?:[^/]+\.)?(?:drive\.google\.com|drive\.usercontent\.google\.com)/~i',$src);
 if(!$isLocal&&!$isDrive)return $src;
 return '/lesson_media.php?lesson='.rawurlencode((string)($lesson['id']??'')).'&course='.rawurlencode((string)$courseId).'&field='.rawurlencode((string)$field);
}
function tnm_protect_lesson_for_student($lesson,$courseId){
 foreach(['xml','sample','backing','pdf','video'] as $field)$lesson[$field]=tnm_student_media_url($lesson,$courseId,$field);
 // File nguồn (.mxl/.mscz/...) chỉ phục vụ biên tập, không gửi cho học viên.
 $lesson['xml_source']='';
 return $lesson;
}

if($action==='tnm_favorites'){
 require_role(['student']);
 $u=current_user();$items=[];$fav=json_read('favorites.json');
 foreach($fav as $f){
  if(($f['user_id']??'')!==($u['id']??''))continue;
  $l=lesson_by_id((string)($f['lesson_id']??''));if(!$l)continue;
  $cid=(string)($f['course_id']??'');$c=$cid!==''?course_by_id($cid):null;
  if(!$c){$ids=lesson_course_ids_safe($l);$c=$ids?course_by_id((string)$ids[0]):null;$cid=$c['id']??'';}
  if(!$c)continue;
  $allowed=in_array($c['id'],array_column(courses_for_user($u),'id'),true)||tnm_lesson_is_free_ready($l);
  if($allowed&&!student_lesson_allowed($u['id'],$c['id'],$l))$allowed=false;
  if(!$allowed)continue;
  $items[]=['lesson_id'=>$l['id'],'course_id'=>$c['id'],'title'=>$l['title']??'Bài học','course_name'=>$c['name']??'','created_at'=>$f['created_at']??''];
 }
 usort($items,fn($a,$b)=>strcmp((string)($b['created_at']??''),(string)($a['created_at']??'')));
 api_ok(['items'=>$items]);
}
if($action==='tnm_favorite_toggle'){
 require_role(['student']);
 $u=current_user();$lessonId=(string)($_POST['lesson_id']??'');$courseId=(string)($_POST['course_id']??'');
 $l=lesson_by_id($lessonId);if(!$l)api_error('Bài học không tồn tại.',404);
 $ids=lesson_course_ids_safe($l);if($courseId===''||!in_array($courseId,$ids,true))$courseId=(string)($ids[0]??'');
 $c=$courseId!==''?course_by_id($courseId):null;if(!$c)api_error('Giáo trình không tồn tại.',404);
 $allowed=in_array($c['id'],array_column(courses_for_user($u),'id'),true)||tnm_lesson_is_free_ready($l);
 if($allowed&&!student_lesson_allowed($u['id'],$c['id'],$l))$allowed=false;
 if(!$allowed)api_error('Bạn chưa được cấp quyền bài học này.',403);
 $fav=json_read('favorites.json');$found=-1;
 foreach($fav as $i=>$f)if(($f['user_id']??'')===($u['id']??'')&&($f['lesson_id']??'')===$lessonId){$found=$i;break;}
 if($found>=0){array_splice($fav,$found,1);$active=false;}else{$fav[]=['id'=>uid('fav_'),'user_id'=>$u['id'],'lesson_id'=>$lessonId,'course_id'=>$c['id'],'created_at'=>date('c')];$active=true;}
 json_write('favorites.json',$fav);
 $items=[];
 foreach($fav as $f){
  if(($f['user_id']??'')!==($u['id']??''))continue;
  $fl=lesson_by_id((string)($f['lesson_id']??''));if(!$fl)continue;
  $fcid=(string)($f['course_id']??'');$fc=$fcid!==''?course_by_id($fcid):null;if(!$fc)continue;
  $fallowed=in_array($fc['id'],array_column(courses_for_user($u),'id'),true)||tnm_lesson_is_free_ready($fl);
  if($fallowed&&!student_lesson_allowed($u['id'],$fc['id'],$fl))$fallowed=false;if(!$fallowed)continue;
  $items[]=['lesson_id'=>$fl['id'],'course_id'=>$fc['id'],'title'=>$fl['title']??'Bài học','course_name'=>$fc['name']??'','created_at'=>$f['created_at']??''];
 }
 usort($items,fn($a,$b)=>strcmp((string)($b['created_at']??''),(string)($a['created_at']??'')));
 api_ok(['active'=>$active,'items'=>$items]);
}
if($action==='tnm_lessons'){
 require_auth();
 $requestedCourseId=(string)($_POST['id']??'');$u=current_user();
 if($requestedCourseId===TNM_FREE_LESSONS_COURSE_ID&&($u['role']??'')==='student'){
  $ls=tnm_classroom_orphan_free_lessons($u);$p=json_read('progress.json');
  foreach($ls as &$l){$source=(string)($l['_free_source_course_id']??'');unset($l['_free_source_course_id']);$l['order']=(int)($l['order']??1);$l['active_course_id']=$source;$l['progress']=['stage'=>'','value'=>0];foreach($p as $pr)if(($pr['user_id']??'')===$u['id']&&($pr['lesson_id']??'')===$l['id'])$l['progress']=['stage'=>$pr['stage'],'value'=>$pr['value']];$l=tnm_protect_lesson_for_student($l,$source);}unset($l);
  api_ok(['title'=>'BÀI HỌC DÀNH CHO BẠN','lessons'=>$ls,'course'=>['id'=>TNM_FREE_LESSONS_COURSE_ID,'name'=>'BÀI HỌC DÀNH CHO BẠN','access_type'=>'free','virtual'=>true]]);
 }
 $c=course_by_id($requestedCourseId);if(!$c)api_error('Giáo trình không tồn tại.',404);
 if(!can_edit_course($u,$c)&&!in_array($c['id'],array_column(courses_for_user($u),'id'),true)&&!(($u['role']??'')==='admin'&&($_POST['preview']??'')==='1'))api_error('Bạn chưa được cấp quyền.',403);
 $ls=array_values(array_filter(json_read('lessons.json'),fn($x)=>lesson_in_course_safe($x,$c['id'])));
 if(($u['role']??'')==='student')$ls=array_values(array_filter($ls,fn($x)=>student_lesson_allowed($u['id'],$c['id'],$x)));if(($u['role']??'')==='teacher')$ls=array_values(array_filter($ls,fn($x)=>tnm_teacher_lesson_granted($u['id'],$x)));
 usort($ls,fn($a,$b)=>lesson_order_for_course_safe($a,$c['id'])<=>lesson_order_for_course_safe($b,$c['id']));
 $p=json_read('progress.json');
 foreach($ls as &$l){
  $l['order']=lesson_order_for_course_safe($l,$c['id']);
  $l['active_course_id']=$c['id'];
  $l['progress']=['stage'=>'','value'=>0];
  foreach($p as $pr)if($pr['user_id']===$u['id']&&$pr['lesson_id']===$l['id'])$l['progress']=['stage'=>$pr['stage'],'value'=>$pr['value']];
  if(($u['role']??'')==='student')$l=tnm_protect_lesson_for_student($l,$c['id']);
 }
 api_ok(['title'=>$c['name'],'lessons'=>$ls,'course'=>$c]);
}
if($action==='tnm_audio_offsets_save'){
 require_auth();check_csrf($_POST['csrf']??'');$u=current_user();
 $l=lesson_by_id((string)($_POST['lesson']??''));if(!$l)api_error('Bài học không tồn tại.',404);
 $role=(string)($u['role']??'');$ok=($role==='admin');
 if(!$ok&&$role==='teacher'){foreach(lesson_course_ids_safe($l) as $cid){$c=course_by_id($cid);if($c&&($c['owner_id']??'')===$u['id']){$ok=true;break;}}}
 if(!$ok)api_error('Bạn không có quyền chỉnh bài học này.',403);
 $beat=(float)($_POST['beat']??0);$demo=(float)($_POST['demo']??$beat);
 $cl=function($v){$v=is_finite($v)?$v:0.0;return round(max(-30.0,min(30.0,$v)),3);};
 $all=json_read('audio_offsets.json',[]);if(!is_array($all))$all=[];
 $all[$l['id']]=['beat'=>$cl($beat),'demo'=>$cl($demo),'updated_at'=>date('c'),'updated_by'=>$u['id']];
 json_write('audio_offsets.json',$all);api_ok($all[$l['id']]);
}
if($action==='tnm_lesson'){
 require_auth();
 $l=lesson_by_id((string)($_POST['id']??''));if(!$l)api_error('Bài học không tồn tại.',404);
 $u=current_user();$ids=lesson_course_ids_safe($l);
 $requested=(string)($_POST['course_id']??'');
 if($requested===TNM_FREE_LESSONS_COURSE_ID&&($u['role']??'')==='student'&&tnm_lesson_is_free_ready($l))$requested=(string)(tnm_first_source_course_for_free_lesson($l)??'');
 if($requested===''||!in_array($requested,$ids,true))$requested=(string)($l['course_id']??($ids[0]??''));
 $active=tnm_lesson_access_course($u,$l,$requested);
 if(!$active)api_error('Bạn chưa được cấp quyền.',403);
 $p=json_read('progress.json');$l['progress']=['stage'=>'','value'=>0];
 foreach($p as $pr)if($pr['user_id']===$u['id']&&$pr['lesson_id']===$l['id'])$l['progress']=['stage'=>$pr['stage'],'value'=>$pr['value']];
 $l['active_course_id']=$active['id'];
 $l['order']=lesson_order_for_course_safe($l,$active['id']);
 $l=tnm_protect_playback_lesson($l,$active['id']);
 $ao=json_read('audio_offsets.json',[]);$l['audio_offsets']=(is_array($ao)&&isset($ao[$l['id']])&&is_array($ao[$l['id']]))?['beat'=>(float)($ao[$l['id']]['beat']??0),'demo'=>(float)($ao[$l['id']]['demo']??0)]:new stdClass();
 api_ok($l);
}
if($action==='tnm_progress'){require_auth();if(($_POST['preview']??'')==='1'&&in_array((current_user()['role']??''),['admin','teacher'],true)){api_ok(['preview'=>true]);}$lesson=(string)($_POST['lesson']??'');$l=lesson_by_id($lesson);if(!$l)api_error('Bài học không tồn tại.');$ok=false;$cu=current_user();$allowedIds=array_column(courses_for_user($cu),'id');foreach(lesson_course_ids_safe($l) as $cid){$c=course_by_id($cid);if(!$c)continue;$has=in_array($c['id'],$allowedIds,true)||can_edit_course($cu,$c)||(($cu['role']??'')==='student'&&($l['access_type']??'')==='free');if($has&&($cu['role']??'')==='student'&&!student_lesson_allowed($cu['id'],$c['id'],$l))$has=false;if($has){$ok=true;break;}}if(!$ok)api_error('Không có quyền.');$a=json_read('progress.json');$item=['user_id'=>current_user()['id'],'lesson_id'=>$lesson,'stage'=>trim($_POST['stage']??''),'value'=>max(0,min(100,(int)($_POST['value']??0))),'updated_at'=>date('c')];$found=false;foreach($a as &$x)if($x['user_id']===$item['user_id']&&$x['lesson_id']===$lesson){$x=$item;$found=true;}if(!$found)$a[]=$item;json_write('progress.json',$a);api_ok($item);}
if($action==='me_courses'){require_auth();$cu=current_user();$cs=(($cu['role']??'')==='student'?classroom_courses_for_user($cu):courses_for_user($cu));$users=json_read('users.json');$map=[];foreach($users as $x)$map[$x['id']]=$x;$enrollments=json_read('enrollments.json');foreach($cs as &$c){$tid='';$enr=null;foreach($enrollments as $e)if(enrollment_user_id($e)===$cu['id']&&($e['course_id']??'')===$c['id']){$tid=$e['teacher_id']??'';$enr=$e;break;}if(!$tid)$tid=$c['owner_id']??'';$t=$map[$tid]??null;$c['teacher']=$t?trim(user_nickname($t).(($t['access_code']??'')!==''?' · '.($t['access_code']??''):'')):'';$c['teacher_name']=$t?user_nickname($t):'';$c['teacher_code']=$t['access_code']??'';if($enr){$c['open_mode']=$enr['open_mode']??'progressive';$c['open_through_order']=(int)($enr['open_through_order']??1);}}unset($c);api_ok(['courses'=>$cs,'user'=>['approval_status'=>$cu['approval_status']??'pending','access_code'=>$cu['access_code']??'']]);}
if($action==='claim_course'){require_teacher_admin();$c=code_find($_POST['code']??'','course_access');if(!$c)api_error('Mã cấp giáo trình không hợp lệ.');$course=course_by_id($c['course_id']);if(!$course)api_error('Giáo trình không tồn tại.');$en=json_read('enrollments.json');foreach($en as $e)if($e['user_id']===current_user()['id']&&$e['course_id']===$course['id'])api_error('Bạn đã có quyền giáo trình này.');$en[]=['id'=>uid('enr_'),'user_id'=>current_user()['id'],'course_id'=>$course['id'],'teacher_id'=>$course['owner_id']??null,'created_at'=>date('c')];json_write('enrollments.json',$en);code_mark_used($c['id'],current_user()['id']);api_ok(['course'=>$course]);}
if($action==='teacher_profile_save'){check_csrf($_POST['csrf']??'');require_role(['teacher']);$u=current_user();$profile=teacher_profile($u['id'])??['user_id'=>$u['id']];$profile['display_name']=trim($_POST['display_name']??($profile['display_name']??$u['name']));$profile['phone']=trim($_POST['phone']??($profile['phone']??($u['phone']??'')));$profile['bio']=trim($_POST['bio']??($profile['bio']??''));$profile['contract_note']=trim($_POST['contract_note']??($profile['contract_note']??''));$profileUrl=trim($_POST['profile_url']??($profile['profile_url']??''));if($profileUrl!==''&&preg_match('/^[a-z][a-z0-9+.-]*:/i',$profileUrl)&&!preg_match('/^https?:/i',$profileUrl))api_error('Link hồ sơ chỉ hỗ trợ đường dẫn nội bộ hoặc http/https.');$profile['profile_url']=$profileUrl;$profile['updated_at']=date('c');save_teacher_profile($profile);api_ok(['profile'=>$profile]);}
if($action==='teacher_request_student_code'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$course=course_by_id((string)($_POST['course_id']??''));
 if(!$course||!teacher_can_assign_course($u['id'],$course['id']))api_error('Giáo trình này chưa được cấp cho giáo viên.');
 if(!tnm_course_is_student_ready($course))api_error('Giáo trình đang chờ Admin quản trị duyệt nên chưa thể cấp cho học viên.',409);
 $name=trim($_POST['student_name']??'');$phone=trim($_POST['student_phone']??'');if(strlen(phone_digits($phone))<6)api_error('Cần nhập đúng số điện thoại học viên.');if($name==='')$name=$phone;
 $student=null;foreach(json_read('users.json') as $x)if(($x['role']??'')==='student'&&phone_digits($x['phone']??'')===phone_digits($phone)){$student=$x;break;}
 $a=json_read('teacher_requests.json');
 if($student){
  if(tnm_student_has_other_companion($student['id'],$u['id']))api_error('Học viên đang có Giáo viên đồng hành khác. Chỉ có thể nhận sau khi học viên xin nghỉ và được giáo viên hiện tại duyệt.');
  [$student,$code,$en]=teacher_finalize_student_access($u,$student,$course);
  $r=['id'=>uid('treq_'),'type'=>'student_code','teacher_id'=>$u['id'],'course_id'=>$course['id'],'student_id'=>$student['id'],'student_name'=>user_nickname($student)?:$name,'student_phone'=>$phone,'note'=>trim($_POST['note']??''),'status'=>'approved','code'=>$code,'approved_by'=>$u['id'],'approved_at'=>date('c'),'created_at'=>date('c')];
 }else{
  $code=generate_role_code('student',$phone);$codes=json_read('codes.json');$codes[]=['id'=>uid('code_'),'code'=>$code,'type'=>'student_invite','role'=>'student','course_id'=>$course['id'],'owner_id'=>$u['id'],'user_id'=>'','recipient_phone'=>$phone,'student_name'=>$name,'created_by'=>$u['id'],'created_at'=>date('c'),'active'=>true];json_write('codes.json',$codes);
  $r=['id'=>uid('treq_'),'type'=>'student_code','teacher_id'=>$u['id'],'course_id'=>$course['id'],'student_id'=>'','student_name'=>$name,'student_phone'=>$phone,'note'=>trim($_POST['note']??''),'status'=>'approved','code'=>$code,'approved_by'=>$u['id'],'approved_at'=>date('c'),'created_at'=>date('c')];
 }
 $a[]=$r;json_write('teacher_requests.json',$a);api_ok(['request'=>$r,'code'=>$code,'student'=>$student??null]);
}
if($action==='teacher_accept_student_join'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$requestId=(string)($_POST['request_id']??'');$course=course_by_id((string)($_POST['course_id']??''));if(!$course||!teacher_can_assign_course($u['id'],$course['id']))api_error('Giáo trình này chưa được cấp cho giáo viên.');
 $a=json_read('teacher_requests.json');$req=null;$idx=-1;foreach($a as $i=>$x)if(($x['id']??'')===$requestId&&($x['type']??'')==='student_teacher_join'&&($x['teacher_id']??'')===$u['id']){if(!in_array(($x['status']??''),['pending_teacher','forwarded'],true))api_error('Yêu cầu này đã được xử lý.');$req=$x;$idx=$i;break;}if(!$req||$idx<0)api_error('Không tìm thấy yêu cầu học viên.');
 $student=user_by_id((string)($req['student_id']??''));if(!$student||($student['role']??'')!=='student')api_error('Không tìm thấy học viên.');if(tnm_student_has_other_companion($student['id'],$u['id']))api_error('Học viên đang có Giáo viên đồng hành khác. Học viên phải được giáo viên hiện tại duyệt nghỉ trước khi chuyển.');
 [$student,$code,$en]=teacher_finalize_student_access($u,$student,$course);
 $a[$idx]['status']='approved';$a[$idx]['course_id']=$course['id'];$a[$idx]['teacher_approved_at']=date('c');$a[$idx]['approved_by']=$u['id'];$a[$idx]['approved_at']=date('c');$a[$idx]['code']=$code;
 // Nếu còn yêu cầu mã cũ của cùng học viên/GV thì đánh dấu hoàn tất để Admin 1 không phải duyệt lại.
 foreach($a as &$x)if(($x['type']??'')==='student_code'&&($x['teacher_id']??'')===$u['id']&&(($x['student_id']??'')===$student['id']||phone_digits($x['student_phone']??'')===phone_digits($student['phone']??''))&&($x['status']??'')==='pending'){$x['status']='approved';$x['code']=$code;$x['approved_by']=$u['id'];$x['approved_at']=date('c');$x['student_id']=$student['id'];}unset($x);
 json_write('teacher_requests.json',$a);$safe=$student;unset($safe['password']);api_ok(['request'=>$a[$idx],'student'=>$safe,'code'=>$code,'enrollment'=>$en]);
}
if($action==='teacher_reject_student_join'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$requestId=(string)($_POST['request_id']??'');$a=json_read('teacher_requests.json');$found=false;foreach($a as &$x)if(($x['id']??'')===$requestId&&($x['type']??'')==='student_teacher_join'&&($x['teacher_id']??'')===$u['id']){if(!in_array(($x['status']??''),['pending_teacher','forwarded'],true))api_error('Yêu cầu này đã được xử lý.');$x['status']='teacher_rejected';$x['teacher_rejected_at']=date('c');$found=true;break;}unset($x);if(!$found)api_error('Không tìm thấy yêu cầu học viên.');json_write('teacher_requests.json',$a);api_ok();
}
if($action==='teacher_accept_student_leave'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$requestId=(string)($_POST['request_id']??'');$a=json_read('teacher_requests.json');$req=null;$idx=-1;foreach($a as $i=>$x)if(($x['id']??'')===$requestId&&($x['type']??'')==='student_teacher_leave'&&($x['teacher_id']??'')===$u['id']){if(($x['status']??'')!=='pending_teacher')api_error('Yêu cầu này đã được xử lý.');$req=$x;$idx=$i;break;}if(!$req||$idx<0)api_error('Không tìm thấy yêu cầu xin nghỉ.');
 $studentId=(string)($req['student_id']??'');$en=json_read('enrollments.json');foreach($en as &$e){$sid=(string)($e['user_id']??($e['student_id']??''));if($sid===$studentId&&(string)($e['teacher_id']??'')===$u['id']){$e['former_teacher_id']=$u['id'];$e['teacher_id']='';$e['teacher_released_at']=date('c');}}unset($e);json_write('enrollments.json',$en);
 $a[$idx]['status']='approved';$a[$idx]['teacher_approved_at']=date('c');$a[$idx]['approved_by']=$u['id'];json_write('teacher_requests.json',$a);api_ok(['request'=>$a[$idx]]);
}
if($action==='teacher_reject_student_leave'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$requestId=(string)($_POST['request_id']??'');$a=json_read('teacher_requests.json');$found=false;foreach($a as &$x)if(($x['id']??'')===$requestId&&($x['type']??'')==='student_teacher_leave'&&($x['teacher_id']??'')===$u['id']){if(($x['status']??'')!=='pending_teacher')api_error('Yêu cầu này đã được xử lý.');$x['status']='teacher_rejected';$x['teacher_rejected_at']=date('c');$found=true;break;}unset($x);if(!$found)api_error('Không tìm thấy yêu cầu xin nghỉ.');json_write('teacher_requests.json',$a);api_ok();
}
if($action==='teacher_save_schedule'){require_teacher_admin();$u=current_user();$a=json_read('schedules.json');$item=['id'=>trim($_POST['id']??'')?:uid('sch_'),'teacher_id'=>$u['id'],'date'=>trim($_POST['date']??''),'start'=>trim($_POST['start']??''),'end'=>trim($_POST['end']??''),'student_id'=>trim($_POST['student_id']??''),'course_id'=>trim($_POST['course_id']??''),'status'=>trim($_POST['status']??'scheduled'),'note'=>trim($_POST['note']??'')];if(!$item['date'])api_error('Chưa chọn ngày.');$found=false;foreach($a as &$x)if($x['id']===$item['id']&&$x['teacher_id']===$u['id']){$x=$item;$found=true;}if(!$found)$a[]=$item;json_write('schedules.json',$a);api_ok(['schedule'=>$item]);}
if($action==='teacher_delete_schedule'){require_teacher_admin();$id=(string)($_POST['id']??'');json_write('schedules.json',array_values(array_filter(json_read('schedules.json'),fn($x)=>!(($x['id']??'')===$id&&($x['teacher_id']??'')===current_user()['id']))));api_ok();}
if($action==='teacher_dashboard'){
 $u=require_teacher_admin();$profile=teacher_profile($u['id'])??['user_id'=>$u['id'],'display_name'=>$u['name'],'approval_status'=>'approved'];$students=student_enrollments_for_teacher($u['id']);$schedules=array_values(array_filter(json_read('schedules.json'),fn($x)=>($x['teacher_id']??'')===$u['id']));$allTeacherRequests=json_read('teacher_requests.json');$requests=array_values(array_filter($allTeacherRequests,fn($x)=>($x['teacher_id']??'')===$u['id']&&($x['type']??'')==='student_code'));$joinRequests=array_values(array_filter($allTeacherRequests,fn($x)=>($x['teacher_id']??'')===$u['id']&&($x['type']??'')==='student_teacher_join'));usort($joinRequests,fn($a,$b)=>strcmp((string)($b['created_at']??''),(string)($a['created_at']??'')));$leaveRequests=array_values(array_filter($allTeacherRequests,fn($x)=>($x['teacher_id']??'')===$u['id']&&($x['type']??'')==='student_teacher_leave'));usort($leaveRequests,fn($a,$b)=>strcmp((string)($b['created_at']??''),(string)($a['created_at']??'')));
 $today=date('Y-m-d');$totalTaught=0;foreach($schedules as $sch){$status=strtolower(trim((string)($sch['status']??'scheduled')));$date=(string)($sch['date']??'');$cancelled=in_array($status,['cancelled','canceled','cancel','huy','đã hủy'],true);$completed=in_array($status,['completed','complete','done','taught','finished','hoan_thanh','đã dạy'],true);if(!$cancelled&&($completed||($date!==''&&$date<$today)))$totalTaught++;}
 $courses=courses_for_user($u);foreach($courses as &$c){$c['_can_edit']=(($c['owner_id']??'')===$u['id']);$c['_shared']=!$c['_can_edit'];$c['_can_assign']=teacher_can_assign_course($u['id'],$c['id']);}unset($c);
 $allowedIds=array_column($courses,'id');$lessons=array_values(array_filter(json_read('lessons.json'),function($l)use($allowedIds,$u){if(tnm_teacher_lesson_granted($u['id'],$l))return true;foreach(lesson_course_ids_safe($l) as $cid)if(in_array($cid,$allowedIds,true))return true;return false;}));foreach($lessons as &$l){$editable=false;$viewCourseId='';$courseNames=[];foreach(lesson_course_ids_safe($l) as $cid){if(!in_array($cid,$allowedIds,true))continue;$c=course_by_id($cid);if(!$c)continue;if($viewCourseId==='')$viewCourseId=$cid;$courseNames[]=$c['name']??$cid;if(($c['owner_id']??'')===$u['id']){$editable=true;$viewCourseId=$cid;}}if($viewCourseId===''){foreach(lesson_course_ids_safe($l) as $candidate){if(course_by_id($candidate)){$viewCourseId=$candidate;break;}}}$l['_used_group']=(!$editable&&!array_intersect(lesson_course_ids_safe($l),$allowedIds))||(!array_intersect(lesson_course_ids_safe($l),$allowedIds)&&tnm_lesson_is_free_ready($l));$l['_can_edit']=$editable;$l['_shared']=!$editable;$l['_view_course_id']=$viewCourseId;$l['_course_names']=$courseNames;}unset($l);
 foreach($students as &$se){$cid=(string)($se['course_id']??'');$sid=(string)($se['user_id']??'');$se['lessons']=[];foreach($lessons as $ll)if(lesson_in_course_safe($ll,$cid)){$se['lessons'][]=['id'=>$ll['id'],'title'=>$ll['title']??'','order'=>lesson_order_for_course_safe($ll,$cid),'lesson_code'=>$ll['lesson_code']??'','access_type'=>$ll['access_type']??'private','price'=>(int)($ll['price']??0),'allowed'=>student_lesson_allowed($sid,$cid,$ll)];}usort($se['lessons'],fn($a,$b)=>($a['order']??0)<=>($b['order']??0));}unset($se);
 api_ok(['profile'=>$profile,'teacher_code'=>$u['access_code']??'','total_taught_lessons'=>$totalTaught,'students'=>$students,'schedules'=>$schedules,'requests'=>$requests,'join_requests'=>$joinRequests,'leave_requests'=>$leaveRequests,'courses'=>$courses,'lessons'=>$lessons,'teacher_module_keys'=>tnm_teacher_module_keys($u['id'])]);
}
if($action==='admin_set_teacher_modules'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);
 $id=trim((string)($_POST['teacher_id']??''));$user=user_by_id($id);
 if(!$user||($user['role']??'')!=='teacher')api_error('Không tìm thấy tài khoản giáo viên.',404);
 $all=['video','lesson','note','live','whiteboard','rhythm','brass','drum','solfege','band','ear','ai','review'];
 $inherit=(string)($_POST['inherit']??'0')==='1';
 if($inherit){unset($user['teacher_module_permissions']);}
 else {
  $selected=$_POST['modules']??[];if(!is_array($selected))api_error('Danh sách module không hợp lệ.',400);
  $selected=array_values(array_unique(array_map('strval',$selected)));
  foreach($selected as $key)if(!in_array($key,$all,true))api_error('Có module không hợp lệ.',400);
  $user['teacher_module_permissions']=array_values(array_filter($all,fn($key)=>in_array($key,$selected,true)));
 }
 save_user($user);
 api_ok(['teacher_id'=>$id,'inherits_default'=>$inherit,'modules'=>tnm_teacher_module_keys($id)]);
}
if($action==='admin_teacher_list'){
 require_role(['admin']);tnm_cleanup_orphan_account_records();$users=json_read('users.json');$courses=json_read('courses.json');$en=json_read('enrollments.json');$out=[];
 foreach($users as $u)if(($u['role']??'')==='teacher'){unset($u['password']);$u['profile']=teacher_profile($u['id']);$u['contract_signed']=agreement_signed($u['id'],'teacher_contract');$u['own_course_count']=count(array_filter($courses,fn($c)=>($c['owner_id']??'')===$u['id']));$u['shared_courses']=[];foreach($en as $ee)if(($ee['user_id']??'')===$u['id']&&in_array(($ee['share_type']??''),['teacher_readonly','teacher_teaching'],true)){foreach($courses as $cc)if(($cc['id']??'')===($ee['course_id']??'')){$u['shared_courses'][]=['id'=>$cc['id'],'name'=>$cc['name']??$cc['id'],'mode'=>(($ee['share_type']??'')==='teacher_teaching'?'teaching':'view'),'scope'=>$ee['share_scope']??'all','lesson_count'=>count($ee['lesson_ids']??[])];break;}}$u['shared_course_count']=count($u['shared_courses']);$studentIds=[];foreach($en as $e)if(($e['teacher_id']??'')===$u['id'])$studentIds[$e['user_id']??'']=true;$u['student_count']=count($studentIds);$out[]=$u;}
 $requests=array_values(array_filter(json_read('teacher_requests.json'),fn($r)=>($r['type']??'')==='student_code'&&!tnm_request_has_orphan_user_ref($r)));api_ok(['teachers'=>$out,'requests'=>$requests]);
}
if($action==='admin_approve_teacher'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$u=user_by_id($id);if(!$u||($u['role']??'')!=='teacher')api_error('Không tìm thấy giáo viên.');
 $u['approval_status']='approved';$u['active']=true;$u['teaching_status']='active';$u=sync_user_role_code($u);save_user($u);
 $p=teacher_profile($id)??['user_id'=>$id,'display_name'=>$u['name']];$p['approval_status']='approved';$p['approved_by']=current_user()['id'];$p['approved_at']=date('c');save_teacher_profile($p);
 $codes=json_read('codes.json');$exists=false;foreach($codes as $c)if(($c['code']??'')===$u['access_code']){$exists=true;break;}if(!$exists){$codes[]=['id'=>uid('code_'),'code'=>$u['access_code'],'type'=>'teacher_access','role'=>'teacher','user_id'=>$u['id'],'recipient_phone'=>$u['phone']??'','created_by'=>current_user()['id'],'created_at'=>date('c'),'active'=>true];json_write('codes.json',$codes);}mark_access_requests($u['id'],'approved',['approved_by'=>current_user()['id'],'approved_at'=>date('c'),'code'=>$u['access_code']]);$safe=$u;unset($safe['password']);api_ok(['teacher'=>$safe,'code'=>$u['access_code']]);
}
if($action==='admin_reject_teacher'){check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$u=user_by_id($id);if(!$u||($u['role']??'')!=='teacher')api_error('Không tìm thấy giáo viên.');$u['approval_status']='rejected';$u['active']=false;$u['teaching_status']='rejected';save_user($u);mark_access_requests($u['id'],'rejected',['approved_by'=>current_user()['id'],'approved_at'=>date('c')]);api_ok();}
if($action==='admin_update_teacher'){check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$u=user_by_id($id);if(!$u||($u['role']??'')!=='teacher')api_error('Không tìm thấy giáo viên.');$name=trim($_POST['name']??user_nickname($u));if($name==='')$name=$u['username']??'Giáo viên';$phone=trim($_POST['phone']??($u['phone']??''));if(strlen(phone_digits($phone))<6)api_error('Số điện thoại giáo viên không hợp lệ.');foreach(json_read('users.json') as $x){if(($x['id']??'')===$id)continue;if(phone_digits($x['phone']??'')===phone_digits($phone))api_error('Số điện thoại này đã có tài khoản khác.');}$u['name']=$name;$u['nickname']=$name;$u['phone']=$phone;$u=sync_user_role_code($u);$u['active']=($_POST['active']??(user_is_active($u)?'1':'0'))==='1';if(isset($_POST['teaching_status']))$u['teaching_status']=in_array($_POST['teaching_status'],['active','paused','rejected'],true)?$_POST['teaching_status']:'active';save_user($u);$p=teacher_profile($id)??['user_id'=>$id];$p['display_name']=trim($_POST['display_name']??$name);$p['nickname']=$name;$p['phone']=$phone;$p['specialties']=trim($_POST['specialties']??($p['specialties']??''));$p['contract_note']=trim($_POST['contract_note']??($p['contract_note']??''));save_teacher_profile($p);api_ok();}
if($action==='admin_approve_teacher_request'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$a=json_read('teacher_requests.json');$req=null;foreach($a as $x)if(($x['id']??'')===$id){$req=$x;break;}if(!$req)api_error('Không tìm thấy yêu cầu.');if(($req['type']??'')!=='student_code')api_error('Loại yêu cầu không hợp lệ.');
 $teacher=user_by_id((string)($req['teacher_id']??''));$course=course_by_id((string)($req['course_id']??''));if(!$teacher||!$course||!teacher_can_assign_course($teacher['id'],$course['id']))api_error('Giáo viên hoặc giáo trình không còn hợp lệ.');
 $student=null;if(!empty($req['student_id']))$student=user_by_id($req['student_id']);if(!$student)foreach(json_read('users.json') as $x)if(($x['role']??'')==='student'&&phone_digits($x['phone']??'')===phone_digits($req['student_phone']??'')){$student=$x;break;}
 $code=$student&&!empty($student['access_code'])?$student['access_code']:generate_role_code('student',$req['student_phone']??($student['phone']??''));
 $codes=json_read('codes.json');$exists=false;foreach($codes as $c)if(($c['code']??'')===$code){$exists=true;break;}if(!$exists)$codes[]=['id'=>uid('code_'),'code'=>$code,'type'=>'student_invite','role'=>'student','course_id'=>$course['id'],'owner_id'=>$teacher['id'],'user_id'=>$student['id']??'','recipient_phone'=>$req['student_phone']??($student['phone']??''),'student_name'=>$req['student_name']??'','created_by'=>current_user()['id'],'created_at'=>date('c'),'active'=>$student?false:true,'used_at'=>$student?date('c'):null,'used_by'=>$student['id']??null];json_write('codes.json',$codes);
 if($student){$student['approval_status']='approved';$student['active']=true;$student['access_code']=$code;$student['onboarding_done']=true;save_user($student);$en=enrollment_for($student['id'],$course['id']);if(!$en)$en=['id'=>uid('enr_'),'user_id'=>$student['id'],'course_id'=>$course['id'],'teacher_id'=>$teacher['id'],'created_by'=>current_user()['id'],'created_at'=>date('c')];$en['teacher_id']=$teacher['id'];$en['open_mode']=$en['open_mode']??'progressive';$en['open_through_order']=max(1,(int)($en['open_through_order']??1));save_enrollment($en);mark_access_requests($student['id'],'approved',['approved_by'=>current_user()['id'],'approved_at'=>date('c'),'code'=>$code]);}
 foreach($a as &$x)if(($x['id']??'')===$id){$x['status']='approved';$x['approved_by']=current_user()['id'];$x['approved_at']=date('c');$x['code']=$code;$x['student_id']=$student['id']??($x['student_id']??'');}if($student)foreach($a as &$x)if(($x['type']??'')==='student_teacher_join'&&($x['student_id']??'')===$student['id']&&($x['teacher_id']??'')===$teacher['id']&&in_array(($x['status']??''),['forwarded','pending_teacher'],true)){$x['status']='approved';$x['course_id']=$course['id'];$x['admin_approved_at']=date('c');}unset($x);json_write('teacher_requests.json',$a);$safeStudent=$student;if(is_array($safeStudent))unset($safeStudent['password']);api_ok(['code'=>$code,'request'=>$req,'student'=>$safeStudent]);
}
if($action==='admin_reject_teacher_request'){check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$a=json_read('teacher_requests.json');$sourceJoin='';foreach($a as &$x)if(($x['id']??'')===$id){$x['status']='rejected';$x['approved_by']=current_user()['id'];$x['approved_at']=date('c');$sourceJoin=(string)($x['source_join_id']??'');}unset($x);if($sourceJoin!=='')foreach($a as &$x)if(($x['id']??'')===$sourceJoin&&($x['type']??'')==='student_teacher_join'){$x['status']='admin_rejected';$x['admin_rejected_at']=date('c');}unset($x);json_write('teacher_requests.json',$a);api_ok();}

if($action==='admin_access_center'){
 require_role(['admin']);tnm_cleanup_orphan_account_records();$users=json_read('users.json');$reqs=json_read('teacher_requests.json');$changed=false;
 foreach($users as $u){if(($u['role']??'')!=='teacher')continue;if(($u['approval_status']??'pending')!=='pending')continue;$type='teacher_access';$found=false;foreach($reqs as $r)if(($r['type']??'')===$type&&($r['user_id']??'')===$u['id']&&($r['status']??'pending')==='pending'){$found=true;break;}if(!$found){$reqs[]=['id'=>uid('areq_'),'type'=>$type,'user_id'=>$u['id'],'teacher_id'=>$u['id'],'student_id'=>'','student_name'=>'','student_phone'=>'','status'=>'pending','created_at'=>date('c')];$changed=true;}}
 if($changed)json_write('teacher_requests.json',$reqs);$reqs=array_values(array_filter($reqs,fn($r)=>in_array(($r['type']??''),['teacher_access','student_access','student_code'],true)&&!tnm_request_has_orphan_user_ref($r)));$um=[];foreach($users as $u){unset($u['password']);$um[$u['id']]=$u;}$courses=json_read('courses.json');$cm=[];foreach($courses as $c)$cm[$c['id']]=$c;
 foreach($reqs as &$r){$uid=$r['user_id']??($r['student_id']??'');$tid=$r['teacher_id']??'';$r['user']=$um[$uid]??null;$r['teacher']=$um[$tid]??null;$r['course']=$cm[$r['course_id']??'']??null;}unset($r);usort($reqs,fn($a,$b)=>strcmp((string)($b['created_at']??''),(string)($a['created_at']??'')));api_ok(['requests'=>$reqs,'codes'=>json_read('codes.json')]);
}
if($action==='admin_approve_student_access'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$reqs=json_read('teacher_requests.json');$req=null;foreach($reqs as $r)if(($r['id']??'')===$id){$req=$r;break;}if(!$req||($req['type']??'')!=='student_access')api_error('Không tìm thấy yêu cầu học viên.');$u=user_by_id((string)($req['user_id']??$req['student_id']??''));if(!$u||($u['role']??'')!=='student')api_error('Không tìm thấy học viên.');$u['approval_status']='approved';$u['active']=true;$u=sync_user_role_code($u);save_user($u);$codes=json_read('codes.json');foreach($codes as &$invite)if(($invite['type']??'')==='student_invite'&&phone_digits($invite['recipient_phone']??'')===phone_digits($u['phone']??'')&&empty($invite['used_at'])&&($invite['active']??true)){$cid=(string)($invite['course_id']??'');$course=$cid!==''?course_by_id($cid):null;if($course){$en=enrollment_for($u['id'],$cid);if(!$en)$en=['id'=>uid('enr_'),'user_id'=>$u['id'],'course_id'=>$cid,'teacher_id'=>(string)($invite['owner_id']??''),'created_by'=>(string)($invite['owner_id']??current_user()['id']),'created_at'=>date('c')];$en['open_mode']=$en['open_mode']??'progressive';$en['open_through_order']=max(1,(int)($en['open_through_order']??1));save_enrollment($en);$invite['used_at']=date('c');$invite['used_by']=$u['id'];$invite['user_id']=$u['id'];$invite['active']=false;}}unset($invite);json_write('codes.json',$codes);$exists=false;foreach($codes as $c)if(($c['code']??'')===$u['access_code']){$exists=true;break;}if(!$exists){$codes[]=['id'=>uid('code_'),'code'=>$u['access_code'],'type'=>'student_access','role'=>'student','user_id'=>$u['id'],'recipient_phone'=>$u['phone']??'','created_by'=>current_user()['id'],'created_at'=>date('c'),'active'=>true];json_write('codes.json',$codes);}mark_access_requests($u['id'],'approved',['approved_by'=>current_user()['id'],'approved_at'=>date('c'),'code'=>$u['access_code']]);$safe=$u;unset($safe['password']);api_ok(['student'=>$safe,'code'=>$u['access_code']]);
}
if($action==='admin_reject_student_access'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$reqs=json_read('teacher_requests.json');$req=null;foreach($reqs as $r)if(($r['id']??'')===$id){$req=$r;break;}if(!$req||($req['type']??'')!=='student_access')api_error('Không tìm thấy yêu cầu học viên.');$u=user_by_id((string)($req['user_id']??$req['student_id']??''));if($u){$u['approval_status']='rejected';$u['active']=false;save_user($u);mark_access_requests($u['id'],'rejected',['approved_by'=>current_user()['id'],'approved_at'=>date('c')]);}api_ok();
}
if($action==='admin_set_teacher_status'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$status=(string)($_POST['status']??'active');if(!in_array($status,['active','paused'],true))api_error('Trạng thái không hợp lệ.');$u=user_by_id($id);if(!$u||($u['role']??'')!=='teacher')api_error('Không tìm thấy giáo viên.');$u['teaching_status']=$status;$u['active']=$status==='active';if($status==='active'&&($u['approval_status']??'')!=='approved')$u['approval_status']='approved';save_user($u);$safe=$u;unset($safe['password']);api_ok(['teacher'=>$safe]);
}
if($action==='admin_share_course_teacher'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$teacher=user_by_id((string)($_POST['teacher_id']??''));if(!$teacher||($teacher['role']??'')!=='teacher')api_error('Giáo viên không hợp lệ.');
 $mode=(string)($_POST['share_mode']??'view');if(!in_array($mode,['view','teaching'],true))api_error('Chế độ quyền không hợp lệ.');$ids=[];$raw=$_POST['course_ids']??'';if(is_string($raw)&&$raw!==''){$j=json_decode($raw,true);if(is_array($j))$ids=$j;}if(!$ids&&!empty($_POST['course_id']))$ids=[(string)$_POST['course_id']];$ids=array_values(array_unique(array_filter(array_map('strval',$ids))));if(!$ids)api_error('Hãy chọn ít nhất một giáo trình.');
 $scope=(string)($_POST['share_scope']??'all');if(!in_array($scope,['all','lessons'],true))api_error('Phạm vi không hợp lệ.');
 $selected=json_decode((string)($_POST['lesson_ids']??'[]'),true);if(!is_array($selected))$selected=[];$selected=array_values(array_unique(array_map('strval',$selected)));
 $shared=[];$unchanged=[];$skipped=[];foreach($ids as $courseId){$course=course_by_id($courseId);if(!$course||($course['owner_id']??'')===$teacher['id']){$skipped[]=$courseId;continue;}
 $available=array_values(array_map(fn($l)=>(string)$l['id'],array_filter(json_read('lessons.json'),fn($l)=>lesson_in_course_safe($l,$courseId))));$lessonIds=$scope==='lessons'?array_values(array_intersect($available,$selected)):[];
 if($scope==='lessons'&&!$lessonIds){$skipped[]=$courseId;continue;}
 $en=enrollment_for($teacher['id'],$course['id']);$newType=$mode==='teaching'?'teacher_teaching':'teacher_readonly';
 if($en&&($en['share_type']??'')===$newType&&($en['share_scope']??'all')===$scope&&($scope==='all'||(function($a,$b){sort($a);sort($b);return $a===$b;})(array_map('strval',$en['lesson_ids']??[]),$lessonIds))){$unchanged[]=$courseId;continue;}
 if(!$en)$en=['id'=>uid('enr_'),'user_id'=>$teacher['id'],'course_id'=>$course['id'],'teacher_id'=>$course['owner_id']??'','created_by'=>current_user()['id'],'created_at'=>date('c')];
 $en['share_type']=$newType;$en['share_scope']=$scope;$en['lesson_ids']=$lessonIds;$en['shared_by']=current_user()['id'];$en['shared_at']=date('c');save_enrollment($en);$shared[]=$course['id'];}
 api_ok(['shared_course_ids'=>$shared,'unchanged_course_ids'=>$unchanged,'skipped_course_ids'=>$skipped,'count'=>count($shared),'unchanged'=>count($unchanged),'skipped'=>count($skipped),'mode'=>$mode]);
}
if($action==='admin_revoke_course_teacher'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$teacherId=(string)($_POST['teacher_id']??'');$courseId=(string)($_POST['course_id']??'');$course=course_by_id($courseId);if($course&&($course['owner_id']??'')===$teacherId)api_error('Không thể thu hồi giáo trình do chính giáo viên tạo.');$a=json_read('enrollments.json');$a=array_values(array_filter($a,fn($e)=>!(($e['user_id']??'')===$teacherId&&($e['course_id']??'')===$courseId&&in_array(($e['share_type']??''),['teacher_readonly','teacher_teaching'],true))));json_write('enrollments.json',$a);api_ok();
}
if($action==='teacher_update_student_access'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$id=(string)($_POST['enrollment_id']??'');$mode=(string)($_POST['open_mode']??'progressive');$through=max(1,(int)($_POST['open_through_order']??1));if(!in_array($mode,['progressive','all'],true))api_error('Chế độ mở bài không hợp lệ.');$a=json_read('enrollments.json');$found=false;foreach($a as &$e)if(($e['id']??'')===$id&&($e['teacher_id']??'')===$u['id']){$student=user_by_id($e['user_id']??'');if(!$student||($student['role']??'')!=='student')continue;$e['open_mode']=$mode;$e['open_through_order']=$through;$e['updated_at']=date('c');$found=true;break;}unset($e);if(!$found)api_error('Không tìm thấy học viên thuộc quyền giáo viên.');json_write('enrollments.json',$a);api_ok();
}
if($action==='teacher_set_student_lesson_access'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$id=(string)($_POST['enrollment_id']??'');$lessonId=(string)($_POST['lesson_id']??'');$allow=(($_POST['allow']??'1')==='1');$a=json_read('enrollments.json');$found=false;
 foreach($a as &$e)if(($e['id']??'')===$id&&($e['teacher_id']??'')===$u['id']){$student=user_by_id($e['user_id']??'');$lesson=lesson_by_id($lessonId);if(!$student||($student['role']??'')!=='student'||!$lesson||!lesson_in_course_safe($lesson,(string)($e['course_id']??'')))continue;if(($lesson['access_type']??'')==='free'&&!$allow)api_error('Bài miễn phí luôn mở cho học viên đã đăng ký.');if(!isset($e['lesson_overrides'])||!is_array($e['lesson_overrides']))$e['lesson_overrides']=[];$e['lesson_overrides'][$lessonId]=$allow;$e['updated_at']=date('c');$found=true;break;}unset($e);if(!$found)api_error('Không tìm thấy quyền học viên thuộc giáo viên.');json_write('enrollments.json',$a);api_ok();
}
if($action==='teacher_revoke_student_course'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$id=(string)($_POST['enrollment_id']??'');$a=json_read('enrollments.json');$before=count($a);$a=array_values(array_filter($a,function($e)use($id,$u){if(($e['id']??'')!==$id||($e['teacher_id']??'')!==$u['id'])return true;$st=user_by_id($e['user_id']??'');return !($st&&($st['role']??'')==='student');}));if(count($a)===$before)api_error('Không tìm thấy quyền cần thu hồi.');json_write('enrollments.json',$a);api_ok();
}
if($action==='admin_set_student_lesson_access'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['enrollment_id']??'');$lessonId=(string)($_POST['lesson_id']??'');$allow=(($_POST['allow']??'1')==='1');$a=json_read('enrollments.json');$found=false;foreach($a as &$e)if(($e['id']??'')===$id){$student=user_by_id($e['user_id']??'');$lesson=lesson_by_id($lessonId);if(!$student||($student['role']??'')!=='student'||!$lesson||!lesson_in_course_safe($lesson,(string)($e['course_id']??'')))continue;if(($lesson['access_type']??'')==='free'&&!$allow)api_error('Bài miễn phí luôn mở cho học viên đã đăng ký.');if(!isset($e['lesson_overrides'])||!is_array($e['lesson_overrides']))$e['lesson_overrides']=[];$e['lesson_overrides'][$lessonId]=$allow;$e['updated_at']=date('c');$found=true;break;}unset($e);if(!$found)api_error('Không tìm thấy quyền học viên.');json_write('enrollments.json',$a);api_ok();
}
if($action==='admin_lock_student_course'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['enrollment_id']??'');$a=json_read('enrollments.json');$found=false;foreach($a as &$e)if(($e['id']??'')===$id){$student=user_by_id($e['user_id']??'');if(!$student||($student['role']??'')!=='student')continue;$cid=(string)($e['course_id']??'');$e['open_mode']='progressive';$e['open_through_order']=1;$e['lesson_overrides']=is_array($e['lesson_overrides']??null)?$e['lesson_overrides']:[];foreach(json_read('lessons.json') as $lesson)if(lesson_in_course_safe($lesson,$cid)&&($lesson['access_type']??'')!=='free')$e['lesson_overrides'][(string)($lesson['id']??'')]=false;$e['updated_at']=date('c');$found=true;break;}unset($e);if(!$found)api_error('Không tìm thấy quyền học viên.');json_write('enrollments.json',$a);api_ok();
}
if($action==='admin_revoke_student_course'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['enrollment_id']??'');$a=json_read('enrollments.json');$before=count($a);$a=array_values(array_filter($a,fn($e)=>(($e['id']??'')!==$id)));if(count($a)===$before)api_error('Không tìm thấy quyền cần thu hồi.');json_write('enrollments.json',$a);api_ok();
}
if($action==='admin_update_student_access'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['enrollment_id']??'');$mode=(string)($_POST['open_mode']??'progressive');$through=max(1,(int)($_POST['open_through_order']??1));if(!in_array($mode,['progressive','all'],true))api_error('Chế độ mở bài không hợp lệ.');$a=json_read('enrollments.json');$found=false;foreach($a as &$e)if(($e['id']??'')===$id){$student=user_by_id($e['user_id']??'');if(!$student||($student['role']??'')!=='student')continue;$e['open_mode']=$mode;$e['open_through_order']=$through;$e['updated_at']=date('c');$found=true;break;}unset($e);if(!$found)api_error('Không tìm thấy quyền học viên.');json_write('enrollments.json',$a);api_ok();
}

if($action==='admin_learning_overview'){require_role(['admin']);
 $users=json_read('users.json'); $profiles=json_read('teacher_profiles.json'); $courses=json_read('courses.json'); $lessons=json_read('lessons.json'); $en=json_read('enrollments.json'); $schedules=json_read('schedules.json'); $progress=json_read('progress.json');
 $um=[]; foreach($users as $u){unset($u['password']);$um[$u['id']]=$u;}
 $pm=[]; foreach($profiles as $pr)$pm[$pr['user_id']]=$pr;
 $out=[]; foreach($en as $e){$sid=$e['user_id']??'';$tid=$e['teacher_id']??'';$cid=$e['course_id']??'';$c=$um[$sid]??null;$t=$um[$tid]??null;$course=null;foreach($courses as $cc)if(($cc['id']??'')===$cid){$course=$cc;break;}if(!$c||!$course)continue;$ls=[];foreach($lessons as $l)if(lesson_in_course_safe($l,$cid)){$pr=null;foreach($progress as $pp)if(($pp['user_id']??'')===$sid&&($pp['lesson_id']??'')===($l['id']??'')){$pr=$pp;break;}$ls[]=['id'=>$l['id'],'title'=>$l['title'],'order'=>lesson_order_for_course_safe($l,$cid),'tempo'=>$l['tempo']??60,'lesson_code'=>$l['lesson_code']??'','access_type'=>$l['access_type']??'private','price'=>(int)($l['price']??0),'allowed'=>student_lesson_allowed($sid,$cid,$l),'progress'=>$pr?['stage'=>$pr['stage']??'','value'=>(int)($pr['value']??0)]:['stage'=>'','value'=>0]];}
 usort($ls,fn($a,$b)=>($a['order']??0)<=>($b['order']??0)); $out[]=['student'=>$c,'teacher'=>$t,'teacher_profile'=>$pm[$tid]??null,'course'=>$course,'enrollment'=>['id'=>$e['id']??'','open_mode'=>$e['open_mode']??'progressive','open_through_order'=>(int)($e['open_through_order']??1),'lesson_overrides'=>is_array($e['lesson_overrides']??null)?$e['lesson_overrides']:[]],'lessons'=>$ls]; }
 api_ok(['students'=>$out,'schedules'=>$schedules,'users'=>array_values($um),'courses'=>$courses,'lessons'=>$lessons]);}

if($action==='admin_content_approval_list'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);
 $users=json_read('users.json');$um=[];foreach($users as $x)$um[(string)($x['id']??'')]=$x;
 $courses=[];foreach(json_read('courses.json') as $c){$owner=$um[(string)($c['owner_id']??'')]??null;if(!$owner||($owner['role']??'')!=='teacher')continue;$x=$c;$x['_teacher_name']=user_nickname($owner);$x['_teacher_code']=$owner['access_code']??'';$x['_approval_status']=tnm_content_approval_status($c);$courses[]=$x;}
 $lessons=[];foreach(json_read('lessons.json') as $l){$owner=null;$ownerCourse=null;foreach(lesson_course_ids_safe($l) as $cid){$cc=course_by_id($cid);if(!$cc)continue;$ou=$um[(string)($cc['owner_id']??'')]??null;if($ou&&($ou['role']??'')==='teacher'){$owner=$ou;$ownerCourse=$cc;break;}}if(!$owner)continue;$x=$l;$x['_teacher_name']=user_nickname($owner);$x['_teacher_code']=$owner['access_code']??'';$x['_course_name']=$ownerCourse['name']??'';$x['_approval_status']=tnm_content_approval_status($l);$lessons[]=$x;}
 usort($courses,fn($a,$b)=>strcmp((string)($b['approval_requested_at']??$b['updated_at']??$b['created_at']??''),(string)($a['approval_requested_at']??$a['updated_at']??$a['created_at']??'')));
 usort($lessons,fn($a,$b)=>strcmp((string)($b['approval_requested_at']??$b['updated_at']??$b['created_at']??''),(string)($a['approval_requested_at']??$a['updated_at']??$a['created_at']??'')));
 api_ok(['courses'=>$courses,'lessons'=>$lessons]);
}
if($action==='admin_set_content_approval'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$type=(string)($_POST['type']??'');$id=(string)($_POST['id']??'');$status=(string)($_POST['status']??'');$note=trim((string)($_POST['note']??''));if(!in_array($type,['course','lesson'],true)||!in_array($status,['approved','rejected'],true)||$id==='')api_error('Yêu cầu duyệt không hợp lệ.');
 $file=$type==='course'?'courses.json':'lessons.json';$rows=json_read($file);$found=false;$now=date('c');
 foreach($rows as &$x)if((string)($x['id']??'')===$id){$ownerTeacher=false;if($type==='course'){$ou=user_by_id((string)($x['owner_id']??''));$ownerTeacher=$ou&&($ou['role']??'')==='teacher';}else{foreach(lesson_course_ids_safe($x) as $cid){$cc=course_by_id($cid);$ou=$cc?user_by_id((string)($cc['owner_id']??'')):null;if($ou&&($ou['role']??'')==='teacher'){$ownerTeacher=true;break;}}}if(!$ownerTeacher)api_error('Nội dung này không thuộc Giáo viên nên không cần quy trình duyệt.');$x['approval_status']=$status;$x['approval_note']=$note;$x['approval_reviewed_at']=$now;$x['approval_reviewed_by']=current_user()['id'];if($status==='approved'){$x['approved_at']=$now;$x['approved_by']=current_user()['id'];unset($x['rejected_at']);}else{$x['rejected_at']=$now;} $found=true;break;}unset($x);if(!$found)api_error('Không tìm thấy nội dung cần duyệt.',404);json_write($file,$rows);api_ok(['status'=>$status]);
}
if($action==='admin_overview'){require_role(['admin']);tnm_cleanup_orphan_account_records();$users=json_read('users.json');$teacherRequests=json_read('teacher_requests.json');$codes=json_read('codes.json');$schedules=json_read('schedules.json');$pendingTeachers=0;foreach($users as $u)if(($u['role']??'')==='teacher'&&($u['approval_status']??'pending')==='pending'&&agreement_signed($u['id'],'teacher_contract'))$pendingTeachers++;$pendingCodes=count(array_filter($teacherRequests,fn($x)=>($x['status']??'')==='pending'&&($x['type']??'')!=='teacher_access'));$teacherIds=[];foreach($users as $u)if(($u['role']??'')==='teacher')$teacherIds[(string)($u['id']??'')]=true;$pendingCourses=0;foreach(json_read('courses.json') as $c)if(isset($teacherIds[(string)($c['owner_id']??'')])&&tnm_content_approval_status($c)==='pending')$pendingCourses++;$pendingLessons=0;foreach(json_read('lessons.json') as $l){if(tnm_content_approval_status($l)!=='pending')continue;foreach(lesson_course_ids_safe($l) as $cid){$cc=course_by_id($cid);if($cc&&isset($teacherIds[(string)($cc['owner_id']??'')])){$pendingLessons++;break;}}}$today=date('Y-m-d');$todayLessons=count(array_filter($schedules,fn($x)=>($x['date']??'')===$today));api_ok(['pending_teachers'=>$pendingTeachers,'pending_codes'=>$pendingCodes,'pending_courses'=>$pendingCourses,'pending_lessons'=>$pendingLessons,'pending_content'=>$pendingCourses+$pendingLessons,'today_lessons'=>$todayLessons,'active_codes'=>count(array_filter($codes,fn($x)=>($x['active']??false)))]);}
if($action==='admin_delete_code'){require_role(['admin']);$id=(string)($_POST['id']??'');json_write('codes.json',array_values(array_filter(json_read('codes.json'),fn($x)=>($x['id']??'')!==$id)));api_ok();}
if($action==='admin_stats'){require_role(['admin']);api_ok(['users'=>count(json_read('users.json')),'teachers'=>count(array_filter(json_read('users.json'),fn($u)=>$u['role']==='teacher')),'students'=>count(array_filter(json_read('users.json'),fn($u)=>$u['role']==='student')),'courses'=>count(json_read('courses.json')),'lessons'=>count(json_read('lessons.json'))]);}
if($action==='admin_create_code'){require_role(['admin']);$type=$_POST['type']??'teacher_signup';$role=$type==='student_invite'?'student':($type==='course_access'?'teacher':'teacher');$code=strtoupper(substr(bin2hex(random_bytes(5)),0,5).'-'.substr(bin2hex(random_bytes(5)),0,5));$a=json_read('codes.json');$a[]=['id'=>uid('code_'),'code'=>$code,'type'=>$type,'role'=>$role,'course_id'=>trim($_POST['course_id']??''),'owner_id'=>trim($_POST['owner_id']??''),'created_by'=>current_user()['id'],'created_at'=>date('c'),'active'=>true];json_write('codes.json',$a);api_ok(['code'=>$code]);}
if($action==='admin_save_course'){require_role(['admin']);$id=trim($_POST['id']??'');$a=json_read('courses.json');$old=$id?course_by_id($id):null;$accessType=(string)($_POST['access_type']??($old['access_type']??'private'));if(!in_array($accessType,['private','free','paid'],true))$accessType='private';$price=$accessType==='paid'?max(0,(int)($_POST['price']??($old['price']??0))):0;$commercialStatus=$accessType==='paid'?(string)($_POST['commercial_status']??($old['commercial_status']??'approved')):($accessType==='free'?'free':'private');if(!in_array($commercialStatus,['pending','approved','rejected','free','private'],true))$commercialStatus=$accessType==='paid'?'approved':($accessType==='free'?'free':'private');$course=['id'=>$id?:uid('course_'),'name'=>trim($_POST['name']??''),'instrument'=>trim($_POST['instrument']??'Piano'),'category'=>trim($_POST['category']??'Cơ bản'),'description'=>trim($_POST['description']??''),'owner_id'=>trim($_POST['owner_id']??''),'visibility'=>$_POST['visibility']??'public','access_type'=>$accessType,'price'=>$price,'commercial_status'=>$commercialStatus,'template'=>'piano-4.9.15','approval_status'=>'approved','approved_by'=>current_user()['id'],'approved_at'=>date('c'),'created_at'=>date('c')];if(!$course['name'])api_error('Tên giáo trình không được trống.');$found=false;foreach($a as &$x)if($x['id']===$course['id']){$course['created_at']=$x['created_at']??$course['created_at'];$course['updated_at']=date('c');$x=$course;$found=true;}if(!$found)$a[]=$course;json_write('courses.json',$a);api_ok(['course'=>$course]);}
if($action==='admin_delete_course'){require_role(['admin']);$id=(string)($_POST['id']??'');json_write('courses.json',array_values(array_filter(json_read('courses.json'),fn($x)=>$x['id']!==$id)));json_write('lessons.json',array_values(array_filter(json_read('lessons.json'),fn($x)=>$x['course_id']!==$id)));json_write('enrollments.json',array_values(array_filter(json_read('enrollments.json'),fn($x)=>$x['course_id']!==$id)));api_ok();}

$MODULE_CATALOG=[['key'=>'video','name'=>'Video mẫu','icon'=>'🎬'],['key'=>'lesson','name'=>'Bài học','icon'=>'🎹'],['key'=>'refine','name'=>'Hoàn thiện & Củng cố','icon'=>'🎧'],['key'=>'live','name'=>'Live','icon'=>'📹'],['key'=>'whiteboard','name'=>'Bảng trắng','icon'=>'📝'],['key'=>'rhythm','name'=>'Kỹ năng tiết tấu','icon'=>'🥁'],['key'=>'brass','name'=>'Học Kèn & Hòa tấu','icon'=>'🎺'],['key'=>'drum','name'=>'HỌC TRỐNG - Hocnhac.net','icon'=>'🥁'],['key'=>'band','name'=>'Band Studio · Tổng phổ & Backing track','icon'=>'🎛'],['key'=>'solfege','name'=>'Luyện xướng âm – Người que','icon'=>'🏃'],['key'=>'ear','name'=>'Kỹ năng thẩm âm','icon'=>'👂'],['key'=>'ai','name'=>'Học nhạc cùng trợ lý AI','icon'=>'🤖'],['key'=>'review','name'=>'Nhận xét & Đánh giá','icon'=>'📊']];
function default_modules(){global $MODULE_CATALOG;$a=[];foreach($MODULE_CATALOG as $i=>$m)$a[]=['key'=>$m['key'],'name'=>$m['name'],'icon'=>$m['icon'],'enabled'=>in_array($m['key'],['video','lesson','refine','review'],true),'order'=>$i+1];return $a;}

function tnm_media_kind($ext){$ext=strtolower((string)$ext);if(in_array($ext,['jpg','jpeg','png','webp','gif'],true))return 'image';if(in_array($ext,['mp3','wav','ogg','m4a','aac','flac'],true))return 'audio';if(in_array($ext,['mp4','webm','mov'],true))return 'video';if(in_array($ext,['sf2','sf3'],true))return 'sampler';return 'document';}
function tnm_media_owner_folder($u){
 if(!$u)return 'system/legacy';
 if(($u['role']??'')==='teacher')return 'teachers/'.safe_path_segment($u['access_code']??$u['username']??$u['id'],'teacher');
 if(($u['role']??'')==='admin')return 'admin/admin1';
 return 'users/'.safe_path_segment($u['access_code']??$u['username']??$u['id'],'user');
}
function tnm_media_function_folder($field){return ['xml'=>'score/interactive','sample'=>'audio/vocal-melody','backing'=>'audio/beat','practice'=>'audio/luyen-tap','video'=>'video','sampler'=>'sampler','home'=>'content/trang-chu','article'=>'content/bai-viet'][$field]??safe_path_segment($field,'khac');}
function tnm_media_category_folder($category){$map=['Bài viết'=>'content/bai-viet','Trang chủ'=>'content/trang-chu','Hình ảnh mô tả'=>'content/hinh-anh-mo-ta','Tài liệu đính kèm'=>'documents/tai-lieu-dinh-kem','Bản nhạc tương tác'=>'score/interactive','MusicXML / MIDI / MSCZ'=>'score/interactive','MusicXML / MIDI / MSCZ / SIB'=>'score/interactive','Audio · Vocal / Melody'=>'audio/vocal-melody','Vocal'=>'audio/vocal-melody','Audio · Beat'=>'audio/beat','Nhạc Beat'=>'audio/beat','Audio · Luyện tập thêm'=>'audio/luyen-tap','Video'=>'video','Sampler'=>'sampler','Khác'=>'misc'];return $map[(string)$category]??safe_path_segment($category,'khac');}
function tnm_register_lesson_media($url,$field,$originalName='',$owner=null){
 if(!$url)return;
 $a=json_read('media.json',[]);foreach($a as $x)if(($x['url']??'')===$url)return;
 $name=$originalName!==''?basename($originalName):basename($url);$ext=strtolower(pathinfo($name,PATHINFO_EXTENSION));
 $category=['xml'=>'Bản nhạc tương tác','sample'=>'Audio · Vocal / Melody','backing'=>'Audio · Beat','practice'=>'Audio · Luyện tập thêm','video'=>'Video','sampler'=>'Sampler','home'=>'Trang chủ','article'=>'Bài viết'][$field]??'Bài học';
 $owner=$owner?:current_user();$path=__DIR__.'/../'.$url;$size=is_file($path)?(int)filesize($path):0;
 $source=in_array($field,['home','article'],true)?$field:'lesson';
 $a[]=['id'=>uid('media_'),'name'=>$name,'title'=>pathinfo($name,PATHINFO_FILENAME),'alt'=>'','category'=>$category,'url'=>$url,'folder'=>dirname($url),'ext'=>$ext,'kind'=>tnm_media_kind($ext),'size'=>$size,'owner_id'=>$owner['id']??'','owner_role'=>$owner['role']??'system','owner_name'=>$owner['name']??'Hệ thống','owner_code'=>$owner['access_code']??'','source'=>$source,'created_at'=>date('c')];
 json_write('media.json',$a);
}
function tnm_media_category_from_relative($relative,$ext){
 $p=strtolower(str_replace('\\','/',(string)$relative));$ext=strtolower((string)$ext);
 if(strpos($p,'/score/interactive/')!==false||strpos($p,'/musicxml-midi-mscz/')!==false||in_array($ext,['xml','musicxml','mxl','mid','midi','mscz','sib','enc'],true))return 'Bản nhạc tương tác';
 if(strpos($p,'/audio/vocal-melody/')!==false||strpos($p,'/vocal/')!==false)return 'Audio · Vocal / Melody';
 if(strpos($p,'/audio/beat/')!==false||strpos($p,'/nhac-beat/')!==false)return 'Audio · Beat';
 if(strpos($p,'/audio/luyen-tap/')!==false)return 'Audio · Luyện tập thêm';
 if(strpos($p,'/sampler/')!==false||in_array($ext,['sf2','sf3'],true))return 'Sampler';
 if(strpos($p,'/video/')!==false||in_array($ext,['mp4','webm','mov'],true))return 'Video';
 if(strpos($p,'/trang-chu/')!==false)return 'Trang chủ';
 if(strpos($p,'/bai-viet/')!==false)return 'Bài viết';
 return 'Khác';
}
function tnm_media_library_group($item){
 $ext=strtolower((string)($item['ext']??pathinfo((string)($item['name']??''),PATHINFO_EXTENSION)));$cat=(string)($item['category']??'');$p=(string)($item['url']??'');
 if(in_array($ext,['xml','musicxml','mxl','mid','midi','mscz','sib','enc'],true))return 'Bản nhạc tương tác';
 if(in_array($ext,['sf2','sf3'],true)||stripos($cat,'Sampler')!==false)return 'Sampler';
 if(in_array($ext,['mp4','webm','mov'],true)||$cat==='Video')return 'Video';
 if(in_array($ext,['mp3','wav','ogg','m4a','aac','flac'],true)){
   if(stripos($cat,'Beat')!==false||stripos($p,'/beat/')!==false||stripos($p,'nhac-beat')!==false)return 'Audio · Beat';
   if(stripos($cat,'Vocal')!==false||stripos($cat,'Melody')!==false||stripos($p,'/vocal')!==false)return 'Audio · Vocal / Melody';
   if(stripos($cat,'Luyện tập')!==false||stripos($p,'luyen-tap')!==false)return 'Audio · Luyện tập thêm';
   return 'Audio · Khác';
 }
 return $cat!==''?$cat:'Khác';
}
function tnm_media_enrich_list($rows){foreach($rows as &$x){$x['library_group']=tnm_media_library_group($x);}unset($x);return $rows;}


function tnm_verify_current_password($password){
 $cu=current_user();$full=$cu?user_by_id($cu['id']??''):null;
 if(!$full||empty($full['password'])||!password_verify((string)$password,(string)$full['password']))api_error('Mật khẩu hiện tại không đúng. Không thể xóa file.',403);
 return $full;
}
function tnm_delete_media_file_safe($target){
 $u=(string)($target['url']??'');if(strpos($u,'uploads/')!==0)return;
 $f=__DIR__.'/../'.$u;$rp=realpath(dirname($f));$base=realpath(__DIR__.'/../uploads');
 if($rp&&$base&&strpos($rp,$base)===0&&is_file($f))@unlink($f);
}
function tnm_media_allowed_exts(){return ['jpg','jpeg','png','webp','gif','pdf','doc','docx','xls','xlsx','ppt','pptx','txt','zip','mp3','wav','ogg','m4a','aac','flac','mp4','webm','mov','xml','musicxml','mxl','mid','midi','mscz','sib','enc','sf2','sf3'];}

/* V3-22 · Cây thư mục logic cho Thư viện Media. Chỉ thay đổi cách tổ chức trong thư viện, KHÔNG đổi URL vật lý đang được bài học sử dụng. */
function tnm_media_folders(){ $a=json_read('media_folders.json',[]); return is_array($a)?$a:[]; }
function tnm_media_folder_clean($name){$name=trim((string)$name);$name=preg_replace('/\s+/u',' ',$name);return mb_substr($name,0,100);}
function tnm_media_folder_by_id($id){foreach(tnm_media_folders() as $f)if((string)($f['id']??'')===(string)$id)return $f;return null;}
function tnm_media_folder_descendant($folderId,$possibleParent){$folderId=(string)$folderId;$possibleParent=(string)$possibleParent;if($folderId===''||$possibleParent==='')return false;$folders=tnm_media_folders();$map=[];foreach($folders as $f)$map[(string)($f['id']??'')]=(string)($f['parent_id']??'');$p=$possibleParent;$guard=0;while($p!==''&&isset($map[$p])&&$guard++<100){if($p===$folderId)return true;$p=$map[$p];}return false;}
function tnm_media_folder_sort(&$rows){usort($rows,function($a,$b){$oa=(int)($a['order']??9999);$ob=(int)($b['order']??9999);return $oa===$ob?strnatcasecmp((string)($a['name']??''),(string)($b['name']??'')):($oa<=>$ob);});}
function tnm_media_folder_scoped($ownerId=null){$a=tnm_media_folders();if($ownerId===null)return $a;return array_values(array_filter($a,fn($f)=>(string)($f['owner_id']??'')===(string)$ownerId));}
function tnm_media_item_from_upload($owner,$orig,$url,$size,$category){
 $ext=strtolower(pathinfo($orig,PATHINFO_EXTENSION));$folderId=trim((string)($_POST['library_folder_id']??''));if($folderId!==''&&!tnm_media_folder_by_id($folderId))$folderId='';$item=['id'=>uid('media_'),'name'=>basename($url),'original_name'=>basename($orig),'title'=>trim($_POST['title']??pathinfo($orig,PATHINFO_FILENAME)),'alt'=>trim($_POST['alt']??''),'category'=>$category,'url'=>$url,'folder'=>dirname($url),'library_folder_id'=>$folderId,'ext'=>$ext,'kind'=>tnm_media_kind($ext),'size'=>(int)$size,'owner_id'=>$owner['id']??'','owner_role'=>$owner['role']??'system','owner_name'=>$owner['name']??user_nickname($owner),'owner_code'=>$owner['access_code']??'','source'=>'media','created_at'=>date('c')];$item['library_group']=tnm_media_library_group($item);return $item;
}

function tnm_score_absolute_path($url){
 $url=ltrim((string)$url,'/');if(strpos($url,'uploads/')!==0)return '';
 $abs=realpath(__DIR__.'/../'.dirname($url));$base=realpath(__DIR__.'/../uploads');
 if(!$abs||!$base||strpos($abs,$base)!==0)return '';
 $file=$abs.'/'.basename($url);return is_file($file)?$file:'';
}
function tnm_musescore_bin(){
 $env=trim((string)getenv('TNM_MUSESCORE_BIN'));if($env!==''&&is_executable($env))return $env;
 if(!function_exists('shell_exec'))return '';
 foreach(['musescore4','musescore','mscore','MuseScore4','MuseScore3'] as $cmd){
  $p=trim((string)@shell_exec('command -v '.escapeshellarg($cmd).' 2>/dev/null'));
  if($p!==''&&is_executable($p))return $p;
 }
 return '';
}
function tnm_extract_mxl($url){
 $abs=tnm_score_absolute_path($url);if($abs===''||!class_exists('ZipArchive'))return '';
 $zip=new ZipArchive();if($zip->open($abs)!==true)return '';$root='';
 $container=$zip->getFromName('META-INF/container.xml');
 if($container!==false){
  $sx=@simplexml_load_string($container);if($sx){$nodes=$sx->xpath('//*[local-name()="rootfile"]');if($nodes)$root=(string)$nodes[0]['full-path'];}
 }
 if($root==='')for($i=0;$i<$zip->numFiles;$i++){$n=$zip->getNameIndex($i);if(preg_match('~\.(musicxml|xml)$~i',$n)&&stripos($n,'META-INF/')!==0){$root=$n;break;}}
 $xml=$root!==''?$zip->getFromName($root):false;$zip->close();
 if($xml===false||!preg_match('~<score-(partwise|timewise)\b~i',$xml))return '';
 $out=preg_replace('~\.mxl$~i','-converted.musicxml',$abs);if($out===$abs)$out=$abs.'-converted.musicxml';
 if(file_put_contents($out,$xml)===false)return '';
 $base=realpath(__DIR__.'/../');$real=realpath($out);if(!$base||!$real)return '';
 return ltrim(str_replace('\\','/',substr($real,strlen($base))),'/');
}
function tnm_is_valid_musicxml_url($url){
 $abs=tnm_score_absolute_path($url);if($abs==='')return true;
 $head=@file_get_contents($abs,false,null,0,262144);if($head===false)return false;
 return (bool)preg_match('~<score-(partwise|timewise)\b~i',$head);
}
function tnm_convert_score_to_musicxml($url,$originalName=''){
 $pathPart=parse_url((string)$url,PHP_URL_PATH);if(!$pathPart)$pathPart=(string)$url;
 $ext=strtolower(pathinfo($originalName!==''?$originalName:$pathPart,PATHINFO_EXTENSION));
 if(in_array($ext,['xml','musicxml'],true)){if(!tnm_is_valid_musicxml_url($url))api_error('File đã chọn có đuôi .'.$ext.' nhưng nội dung không phải MusicXML hợp lệ.');return $url;}
 if($ext==='mxl'){$mxl=tnm_extract_mxl($url);if($mxl!=='')return $mxl;}
 if($ext==='enc')api_error('File .ENC được phép lưu và quản lý trong Thư viện Bản nhạc tương tác, nhưng máy chủ chưa thể chuyển trực tiếp định dạng Encore .enc sang MusicXML. Hãy xuất MusicXML/MIDI từ Encore trước khi dùng làm bản nhạc tương tác.');
 if(!in_array($ext,['mxl','mid','midi','mscz','sib'],true))api_error('Định dạng bản nhạc chưa được hỗ trợ: '.$ext);
 $bin=tnm_musescore_bin();
 if($bin==='')api_error('Đã nhận file '.strtoupper($ext).' nhưng máy chủ chưa có MuseScore CLI để tự chuyển sang MusicXML. Hãy cài MuseScore CLI và đặt TNM_MUSESCORE_BIN, hoặc xuất file MusicXML từ MuseScore/Sibelius trước khi tải lên.');
 $in=tnm_score_absolute_path($url);if($in==='')api_error('Định dạng '.strtoupper($ext).' phải là file đã tải lên hệ thống để máy chủ chuyển sang MusicXML; URL nguồn ngoài không thể chuyển trực tiếp.');
 $out=preg_replace('~\.[^.]+$~','-converted.musicxml',$in);
 $cmd=escapeshellarg($bin).' -o '.escapeshellarg($out).' '.escapeshellarg($in).' 2>&1';
 $lines=[];$code=1;if(function_exists('exec'))@exec($cmd,$lines,$code);else api_error('Hosting đang tắt exec nên không thể chạy MuseScore CLI để chuyển file.');
 if($code!==0||!is_file($out)||filesize($out)<64){$extra=$ext==='sib'?' File .sib là định dạng Sibelius; chỉ dùng được khi MuseScore CLI trên máy chủ có khả năng nhập file Sibelius. Nếu không, hãy xuất MusicXML từ Sibelius rồi tải lên.':'';api_error('MuseScore không thể chuyển file '.strtoupper($ext).' sang MusicXML.'.$extra.' '.trim(implode(' ',array_slice($lines,-3))));}
 $xml=@file_get_contents($out);if(!$xml||!preg_match('~<score-(partwise|timewise)\b~i',$xml))api_error('File sau chuyển đổi không phải MusicXML hợp lệ.');
 $base=realpath(__DIR__.'/../');$real=realpath($out);return ltrim(str_replace('\\','/',substr($real,strlen($base))),'/');
}


function tnm_replace_string_recursive($value,$old,$new){
 if(is_array($value)){foreach($value as $k=>$v)$value[$k]=tnm_replace_string_recursive($v,$old,$new);return $value;}
 return is_string($value)?str_replace($old,$new,$value):$value;
}
function tnm_replace_media_url_everywhere($old,$new){
 if($old===''||$old===$new||!is_dir(DATA_DIR))return;
 foreach(glob(DATA_DIR.'/*.json')?:[] as $file){$raw=@file_get_contents($file);$data=json_decode((string)$raw,true);if(!is_array($data))continue;$changed=tnm_replace_string_recursive($data,$old,$new);if($changed!==$data)json_write(basename($file),$changed);}
}
function tnm_prepare_media_score_item($id){
 $a=json_read('media.json',[]);$item=null;foreach($a as $x)if(($x['id']??'')===$id){$item=$x;break;}if(!$item)api_error('Không tìm thấy file trong thư viện.');
 $source=(string)($item['url']??'');$existing=(string)($item['converted_url']??'');
 if($existing!==''&&tnm_is_valid_musicxml_url($existing))return ['url'=>$existing,'source'=>$source,'media'=>$a];
 $name=(string)($item['name']??basename($source));$converted=tnm_convert_score_to_musicxml($source,$name);
 if(!tnm_is_valid_musicxml_url($converted))api_error('File sau xử lý không phải MusicXML hợp lệ.');
 if($converted!==$source)tnm_register_lesson_media($converted,'xml',pathinfo($name,PATHINFO_FILENAME).'.musicxml',current_user());
 $a=json_read('media.json',[]);foreach($a as &$x)if(($x['id']??'')===$id){$x['converted_url']=$converted;$x['score_status']='ready';$x['converted_at']=date('c');break;}unset($x);json_write('media.json',$a);
 return ['url'=>$converted,'source'=>$source,'media'=>$a];
}
function tnm_sync_media_index($force=false){
 $a=json_read('media.json',[]);$state=json_read('media_scan_state.json',[]);$last=(int)($state['last_scan']??0);
 // Upload qua Media luôn được ghi vào media.json; quét vật lý chỉ để bắt file cũ/FTP và được giới hạn để tránh chậm web.
 if(!$force&&$last>0&&(time()-$last)<600)return tnm_media_enrich_list($a);
 $seen=[];foreach($a as $x){$url=(string)($x['url']??'');if($url!=='')$seen[$url]=true;}
 if(!is_dir(UPLOAD_DIR)){json_write('media_scan_state.json',['last_scan'=>time()]);return tnm_media_enrich_list($a);}
 $users=json_read('users.json',[]);$teacherFolders=[];$adminUser=null;
 foreach($users as $u){if(($u['role']??'')==='teacher')$teacherFolders[safe_path_segment($u['access_code']??$u['username']??$u['id'],'teacher')]=$u;else if(($u['role']??'')==='admin'&&$adminUser===null)$adminUser=$u;}
 $root=realpath(UPLOAD_DIR);if(!$root)return tnm_media_enrich_list($a);
 $it=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root,FilesystemIterator::SKIP_DOTS));$changed=false;
 foreach($it as $f){if(!$f->isFile()||str_starts_with($f->getFilename(),'.'))continue;$abs=$f->getPathname();$rel=ltrim(str_replace('\\','/',substr($abs,strlen($root))),'/');if(str_starts_with($rel,'system/')||str_starts_with($rel,'avatars/'))continue;$url='uploads/'.$rel;if(isset($seen[$url]))continue;
   $parts=explode('/',$rel);$ownerId='';$ownerRole='legacy';$ownerName='File cũ / chưa xác định';$ownerCode='';
   if(($parts[0]??'')==='teachers'&&!empty($parts[1])){$key=$parts[1];$tu=$teacherFolders[$key]??null;$ownerId=$tu['id']??'';$ownerRole='teacher';$ownerName=$tu['name']??$key;$ownerCode=$tu['access_code']??$key;}
   else if(($parts[0]??'')==='admin'){$ownerId=$adminUser['id']??'';$ownerRole='admin';$ownerName=$adminUser['name']??'Admin quản trị';$ownerCode='ADMIN';}
   $name=$f->getFilename();$ext=strtolower(pathinfo($name,PATHINFO_EXTENSION));$item=['id'=>uid('media_'),'name'=>$name,'title'=>pathinfo($name,PATHINFO_FILENAME),'alt'=>'','category'=>tnm_media_category_from_relative('/'.$rel,$ext),'url'=>$url,'folder'=>dirname($url),'ext'=>$ext,'kind'=>tnm_media_kind($ext),'size'=>(int)$f->getSize(),'owner_id'=>$ownerId,'owner_role'=>$ownerRole,'owner_name'=>$ownerName,'owner_code'=>$ownerCode,'source'=>'indexed','created_at'=>date('c',$f->getMTime())];$item['library_group']=tnm_media_library_group($item);$a[]=$item;$seen[$url]=true;$changed=true;
 }
 if($changed)json_write('media.json',$a);json_write('media_scan_state.json',['last_scan'=>time(),'file_count'=>count($a)]);return tnm_media_enrich_list($a);
}

function tnm_teacher_module_keys($teacherId=null){
 $all=['video','lesson','note','live','whiteboard','rhythm','brass','drum','solfege','band','ear','ai','review'];
 $u=$teacherId!==null?user_by_id((string)$teacherId):current_user();
 // A per-teacher assignment takes precedence. Legacy users retain global defaults.
 $saved=(($u['role']??'')==='teacher' && is_array($u['teacher_module_permissions']??null))?$u['teacher_module_permissions']:null;
 if($saved===null){$s=json_read('settings.json',[]);$saved=$s['teacher_modules_visible']??null;}
 if(!is_array($saved))return $all;
 $saved=array_values(array_unique(array_map('strval',$saved)));
 return array_values(array_filter($all,fn($k)=>in_array($k,$saved,true)));
}
if($action==='admin_save_lesson'){
 require_role(['admin']);
 $id=trim($_POST['id']??'');
 $primaryId=(string)($_POST['course_id']??'');
 $course=course_by_id($primaryId);if(!$course)api_error('Chưa chọn giáo trình.');
 $courseIds=[$course['id']];
 $extra=$_POST['course_ids']??[];if(!is_array($extra))$extra=[$extra];
 foreach($extra as $cid){$cid=(string)$cid;if($cid!==''&&course_by_id($cid)&&!in_array($cid,$courseIds,true))$courseIds[]=$cid;}
 $old=$id?lesson_by_id($id):null;
 $courseOrders=is_array($old['course_orders']??null)?$old['course_orders']:[];
 foreach(array_keys($courseOrders) as $cid)if(!in_array((string)$cid,$courseIds,true))unset($courseOrders[$cid]);
 $postedOrder=max(1,(int)($_POST['order']??1));
 foreach($courseIds as $cid)if(!isset($courseOrders[$cid]))$courseOrders[$cid]=$postedOrder;
 $courseOrders[$course['id']]=$postedOrder;

 $a=json_read('lessons.json');$level=trim($_POST['level']??'');if($level==='custom')$level=trim($_POST['level_custom']??'');$lessonCode=trim((string)($_POST['lesson_code']??($old['lesson_code']??'')));if($lessonCode==='')$lessonCode='BH-'.strtoupper(substr(bin2hex(random_bytes(6)),0,8));$accessType=(string)($_POST['access_type']??($old['access_type']??'private'));if(!in_array($accessType,['private','free','paid'],true))$accessType='private';$price=$accessType==='paid'?max(0,(int)($_POST['price']??($old['price']??0))):0;$platformFee=max(0,min(100,(float)($_POST['platform_fee_percent']??($old['platform_fee_percent']??20))));$commercialStatus=$accessType==='paid'?(string)($_POST['commercial_status']??($old['commercial_status']??'pending')):($accessType==='free'?'free':'private');if(!in_array($commercialStatus,['pending','approved','rejected','free','private'],true))$commercialStatus='pending';$guestPreview=$accessType==='free'&&isset($_POST['guest_preview'])&&((string)$_POST['guest_preview']==='1');$previewStart=max(1,min(999,(int)($_POST['preview_start_measure']??($old['preview_start_measure']??1))));$legacyPreviewEnd=(int)($old['preview_end_measure']??($old['preview_measures']??8));$previewEnd=max($previewStart,min(999,(int)($_POST['preview_end_measure']??$legacyPreviewEnd)));$previewMeasures=max(1,$previewEnd-$previewStart+1);
 $item=['id'=>$id?:uid('lesson_'),'course_id'=>$course['id'],'course_ids'=>$courseIds,'course_orders'=>$courseOrders,'title'=>trim($_POST['title']??''),'lesson_code'=>$lessonCode,'access_type'=>$accessType,'price'=>$price,'platform_fee_percent'=>$platformFee,'commercial_status'=>$commercialStatus,'guest_preview'=>$guestPreview?1:0,'preview_start_measure'=>$previewStart,'preview_end_measure'=>$previewEnd,'preview_measures'=>$previewMeasures,'level'=>$level,'lesson_no'=>(int)($_POST['lesson_no']??1),'order'=>(int)$courseOrders[$course['id']],'excerpt'=>$_POST['excerpt']??'','content'=>$_POST['content']??'','show_home'=>isset($_POST['show_home'])&&((string)$_POST['show_home']==='1')?1:0,'home_image'=>trim($_POST['home_image']??($old['home_image']??'')),'xml'=>trim($_POST['xml']??''),'xml_source'=>(string)($old['xml_source']??''),'pdf'=>trim($_POST['pdf']??''),'video'=>trim($_POST['video']??''),'sample'=>trim($_POST['sample']??''),'backing'=>trim($_POST['backing']??''),'tempo'=>(int)($_POST['tempo']??60),'tempo_start'=>30,'tempo_max'=>300,'show_measure_numbers'=>isset($_POST['show_measure_numbers'])&&((string)$_POST['show_measure_numbers']==='1')?1:0,'accuracy'=>(int)($_POST['accuracy']??90),'modules'=>json_decode($_POST['modules']??json_encode($old['modules']??[]),true),'template'=>'piano-4.9.15','created_at'=>date('c')];
 $item['auto_piano_enabled']=!empty($_POST['auto_piano_enabled'])?1:0;
 foreach(['style'=>['mixed','ballad','pop','folk','rumba','waltz','slowrock','block'],'level'=>['basic','intermediate','advanced'],'melody'=>['separate','right'],'left'=>['root','octave','arpeggio'],'form'=>['vocal','solo','both']] as $field=>$allowed){$chosen=(string)($_POST['auto_piano_'.$field]??$allowed[0]);$item['auto_piano_'.$field]=in_array($chosen,$allowed,true)?$chosen:$allowed[0];}
 $item['catalog_author']=mb_substr(trim((string)($_POST['catalog_author']??($old['catalog_author']??''))),0,180);$item['catalog_singer']=mb_substr(trim((string)($_POST['catalog_singer']??($old['catalog_singer']??''))),0,180);
 $item['approval_status']='approved';$item['approved_by']=current_user()['id'];$item['approved_at']=date('c');
 if(!$item['title'])api_error('Tên bài học không được trống.');
 $item['modules']=is_array($item['modules'])&&$item['modules']?array_values($item['modules']):default_modules();
 $item=tnm_preserve_lesson_media($item,$old,json_decode($_POST['media_changes']??'null',true));
 if($item['xml']!==''){$xp=parse_url($item['xml'],PHP_URL_PATH);$xe=strtolower(pathinfo($xp?:$item['xml'],PATHINFO_EXTENSION));if(in_array($xe,['mxl','mid','midi','mscz','sib'],true)){$item['xml_source']=$item['xml'];$item['xml']=tnm_convert_score_to_musicxml($item['xml'],basename($xp?:$item['xml']));}else if(in_array($xe,['xml','musicxml'],true)&&!tnm_is_valid_musicxml_url($item['xml']))api_error('File bản nhạc đang chọn không phải MusicXML hợp lệ.');}
 $mediaOwner=current_user();foreach(['xml'=>['xml','mxl','musicxml','mid','midi','mscz','sib'],'sample'=>['mp3','wav','ogg','m4a'],'backing'=>['mp3','wav','ogg','m4a']] as $field=>$exts){
  $orig=(string)($_FILES[$field.'_file']['name']??'');$sub=tnm_media_owner_folder($mediaOwner).'/'.tnm_media_function_folder($field);$up=upload_file($field.'_file',$exts,$sub);
  if($up){
   if($field==='xml'){$item['xml_source']=$up;$converted=tnm_convert_score_to_musicxml($up,$orig);$item[$field]=$converted;tnm_register_lesson_media($up,$field,$orig,$mediaOwner);if($converted!==$up)tnm_register_lesson_media($converted,$field,pathinfo($orig,PATHINFO_FILENAME).'.musicxml',$mediaOwner);}
   else{$item[$field]=$up;tnm_register_lesson_media($up,$field,$orig,$mediaOwner);}
  }
 }
 $homeOrig=(string)($_FILES['home_image_file']['name']??'');$homeUp=upload_file('home_image_file',['jpg','jpeg','png','webp'],tnm_media_owner_folder($mediaOwner).'/'.tnm_media_function_folder('home'));
 if($homeUp){$item['home_image']=$homeUp;tnm_register_lesson_media($homeUp,'home',$homeOrig,$mediaOwner);}
 $found=false;
 foreach($a as &$x)if($x['id']===$item['id']){$item['created_at']=$x['created_at']??$item['created_at'];$item['updated_at']=date('c');$x=$item;$found=true;}
 unset($x);
 if(!$found)$a[]=$item;
 json_write('lessons.json',$a);
 if(array_key_exists('catalog_ids',$_POST)){
  $posted=$_POST['catalog_ids'];if(!is_array($posted))$posted=[];
  $allowed=array_map('strval',array_column(tnm_catalog_nodes(),'id'));
  $picked=array_values(array_unique(array_filter(array_map('strval',$posted),fn($cat)=>in_array($cat,$allowed,true))));
  $links=json_read('catalog_links.json',[]);if(!is_array($links))$links=[];
  $links[(string)$item['id']]=$picked;
  json_write('catalog_links.json',$links);
 }else if(isset($_POST['catalog_ids_present'])){
  $links=json_read('catalog_links.json',[]);if(!is_array($links))$links=[];$links[(string)$item['id']]=[];json_write('catalog_links.json',$links);
 }
 api_ok(['lesson'=>$item]);
}
if($action==='modules_catalog'){require_auth();global $MODULE_CATALOG;api_ok(['modules'=>$MODULE_CATALOG,'defaults'=>default_modules()]);}
if($action==='admin_bulk_course_lessons'){
 require_role(['admin']);
 $mode=(string)($_POST['mode']??'add');if(!in_array($mode,['add','remove'],true))api_error('Thao tác không hợp lệ.');
 $target=(string)($_POST['target_course_id']??'');if(!$target||!course_by_id($target))api_error('Giáo trình đích không tồn tại.');
 $ids=json_decode((string)($_POST['lesson_ids']??'[]'),true);if(!is_array($ids))$ids=[];$ids=array_values(array_unique(array_filter(array_map('strval',$ids))));if(!$ids)api_error('Chưa chọn bài học.');
 $a=json_read('lessons.json');$changed=0;$skipped=0;$next=0;
 foreach($a as $x)if(lesson_in_course_safe($x,$target))$next=max($next,(int)($x['course_orders'][$target]??(((string)($x['course_id']??''))===$target?($x['order']??0):0)));
 foreach($a as &$x){$id=(string)($x['id']??'');if(!in_array($id,$ids,true))continue;$courseIds=lesson_course_ids_safe($x);$orders=is_array($x['course_orders']??null)?$x['course_orders']:[];
  if($mode==='add'){
   if(in_array($target,$courseIds,true))continue;$courseIds[]=$target;$orders[$target]=++$next;$x['course_ids']=array_values(array_unique($courseIds));$x['course_orders']=$orders;$changed++;
  }else{
   if(!in_array($target,$courseIds,true))continue;$other=array_values(array_filter($courseIds,fn($cid)=>(string)$cid!==$target));if(!$other){$skipped++;continue;}$x['course_ids']=$other;unset($orders[$target]);$x['course_orders']=$orders;if((string)($x['course_id']??'')===$target){$x['course_id']=$other[0];$x['order']=(int)($orders[$other[0]]??1);} $changed++;
  }
 }
 unset($x);json_write('lessons.json',$a);api_ok(['changed'=>$changed,'skipped_orphan'=>$skipped,'lessons'=>$a]);
}
if($action==='admin_reorder_lessons'){
 require_role(['admin']);$course=(string)($_POST['course_id']??'');$ids=json_decode($_POST['ids']??'[]',true);
 if(!$course||!is_array($ids))api_error('Dữ liệu sắp xếp không hợp lệ.');
 $a=json_read('lessons.json');$valid=[];
 foreach($a as $x)if(lesson_in_course_safe($x,$course))$valid[]=(string)($x['id']??'');
 $ids=array_values(array_filter(array_map('strval',$ids),fn($id)=>in_array($id,$valid,true)));
 if(count($ids)!==count($valid))api_error('Danh sách bài học chưa đầy đủ, vui lòng tải lại trang.');
 $order=array_flip($ids);
 foreach($a as &$x)if(lesson_in_course_safe($x,$course)&&isset($order[(string)$x['id']])){
  if(!isset($x['course_orders'])||!is_array($x['course_orders']))$x['course_orders']=[];
  $x['course_orders'][$course]=$order[(string)$x['id']]+1;
  if((string)($x['course_id']??'')===$course)$x['order']=$x['course_orders'][$course];
 }
 unset($x);json_write('lessons.json',$a);api_ok(['reordered'=>true]);
}
if($action==='admin_move_lesson'){require_role(['admin']);$id=(string)($_POST['id']??'');$dir=(int)($_POST['dir']??0);if(!in_array($dir,[-1,1],true))api_error('Hướng sắp xếp không hợp lệ.');$a=json_read('lessons.json');$idx=-1;foreach($a as $i=>$x)if(($x['id']??'')===$id){$idx=$i;break;}if($idx<0)api_error('Không tìm thấy bài học.');$course=(string)($a[$idx]['course_id']??'');$ids=[];foreach($a as $i=>$x)if((string)($x['course_id']??'')===$course)$ids[]=$i;usort($ids,function($i,$j)use($a){$oi=(int)($a[$i]['order']??999999);$oj=(int)($a[$j]['order']??999999);if($oi===$oj)return $i<=>$j;return $oi<=>$oj;});foreach($ids as $pos=>$i)$a[$i]['order']=$pos+1;$pos=array_search($idx,$ids,true);$to=$pos+$dir;if($to<0||$to>=count($ids))api_ok(['unchanged'=>true]);$other=$ids[$to];$tmp=$a[$idx]['order'];$a[$idx]['order']=$a[$other]['order'];$a[$other]['order']=$tmp;json_write('lessons.json',$a);api_ok(['moved'=>true]);}
if($action==='admin_delete_lesson'){require_role(['admin']);$id=(string)($_POST['id']??'');json_write('lessons.json',array_values(array_filter(json_read('lessons.json'),fn($x)=>$x['id']!==$id)));api_ok();}
if($action==='admin_save_settings'){require_role(['admin']);$s=json_read('settings.json');$s['site_name']=trim($_POST['site_name']??$s['site_name']??'Học Nhạc');$s['hotline']=trim($_POST['hotline']??'');$s['email']=trim($_POST['email']??'');$s['tagline']=trim($_POST['tagline']??'');$s['logo']=trim($_POST['logo']??($s['logo']??''));$s['logo_custom_active']=($s['logo']!=='')?1:0;$s['logo_v109_active']=1;$s['font']=trim($_POST['font']??($s['font']??'Noto Sans'));if(($_POST['approval_controls_present']??'')==='1'){$s['student_approval_required']=(($_POST['student_approval_required']??'0')==='1')?1:0;$s['teacher_approval_required']=(($_POST['teacher_approval_required']??'0')==='1')?1:0;}if(($_POST['teacher_modules_present']??'')==='1'){$keys=['video','lesson','note','live','whiteboard','rhythm','brass','drum','solfege','band','ear','ai','review'];$visible=[];foreach($keys as $k)if(($_POST['teacher_module_'.$k]??'')==='1')$visible[]=$k;$s['teacher_modules_visible']=$visible;}json_write('settings.json',$s);api_ok(['settings'=>$s]);}
if($action==='admin_avatar_library'){require_role(['admin']);api_ok(['avatars'=>avatar_library()]);}
if($action==='admin_avatar_upload'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$role=(string)($_POST['role']??'student');$gender=(string)($_POST['gender']??'other');if(!in_array($role,['student','teacher','all'],true))$role='student';if(!in_array($gender,['male','female','other','all'],true))$gender='other';
 $url=upload_file('avatar_file',['jpg','jpeg','png','webp'],'system/avatar-library');if($url==='')api_error('Hãy chọn ảnh avatar.');$a=avatar_library();$item=['id'=>uid('ava_'),'name'=>trim($_POST['name']??basename($url)),'url'=>$url,'role'=>$role,'gender'=>$gender,'active'=>true,'is_default'=>($_POST['is_default']??'')==='1','created_at'=>date('c')];if($item['is_default'])foreach($a as &$x)if(($x['role']??'')===$role&&($x['gender']??'')===$gender)$x['is_default']=false;unset($x);$a[]=$item;json_write('avatar_library.json',$a);api_ok(['avatars'=>$a]);
}
if($action==='admin_avatar_set_default'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$a=avatar_library();$target=null;foreach($a as $x)if(($x['id']??'')===$id){$target=$x;break;}if(!$target)api_error('Không tìm thấy avatar.');foreach($a as &$x)$x['is_default']=(($x['id']??'')===$id)||((($x['role']??'')!==($target['role']??''))||(($x['gender']??'')!==($target['gender']??'')))&&!empty($x['is_default']);unset($x);json_write('avatar_library.json',$a);api_ok(['avatars'=>$a]);
}
if($action==='admin_avatar_delete'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$a=avatar_library();$a=array_values(array_filter($a,fn($x)=>($x['id']??'')!==$id));json_write('avatar_library.json',$a);api_ok(['avatars'=>$a]);
}
if($action==='admin_save_otp_settings'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$old=json_read('otp_settings.json',[]);$url=trim((string)($_POST['webhook_url']??''));if($url!==''&&!filter_var($url,FILTER_VALIDATE_URL))api_error('Webhook URL chưa hợp lệ.');$s=['test_mode'=>(($_POST['test_mode']??'0')==='1'),'ttl_minutes'=>max(2,min(15,(int)($_POST['ttl_minutes']??5))),'resend_seconds'=>(int)($old['resend_seconds']??60),'brand'=>trim((string)($_POST['brand']??'HOC NHAC'))?:'HOC NHAC','webhook_url'=>$url,'bearer_token'=>trim((string)($_POST['bearer_token']??''))];json_write('otp_settings.json',$s);api_ok(['saved'=>true,'test_mode'=>$s['test_mode']]);
}
if($action==='admin_users'){require_role(['admin']);$out=[];foreach(json_read('users.json') as $u){unset($u['password']);$out[]=$u;}api_ok(['users'=>$out]);}
if($action==='admin_enroll_student'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$student=null;$needle=trim($_POST['student']??'');foreach(json_read('users.json') as $x)if(($x['role']??'')==='student'&&(($x['id']??'')===$needle||strtolower((string)($x['username']??''))===strtolower($needle)||phone_digits($x['phone']??'')===phone_digits($needle))){$student=$x;break;}if(!$student)api_error('Không tìm thấy học viên.');if(($student['approval_status']??'approved')!=='approved')api_error('Học viên chưa được Admin quản trị duyệt mã cấp quyền.');$course=course_by_id((string)($_POST['course_id']??''));if(!$course)api_error('Không tìm thấy giáo trình.');$teacherId=(string)($_POST['teacher_id']??'');if($teacherId!==''){$teacher=user_by_id($teacherId);if(!$teacher||($teacher['role']??'')!=='teacher'||!teacher_can_assign_course($teacherId,$course['id']))api_error('Giáo viên chưa được cấp giáo trình này.');}else{$owner=user_by_id((string)($course['owner_id']??''));$teacherId=$owner&&($owner['role']??'')==='teacher'?$owner['id']:'';}$en=enrollment_for($student['id'],$course['id']);if($en)api_error('Học viên đã có giáo trình này.');$en=['id'=>uid('enr_'),'user_id'=>$student['id'],'course_id'=>$course['id'],'teacher_id'=>$teacherId,'open_mode'=>'progressive','open_through_order'=>1,'created_by'=>current_user()['id'],'created_at'=>date('c')];save_enrollment($en);api_ok(['enrollment'=>$en]);
}
if($action==='admin_delete_user'){check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');if($id===current_user()['id'])api_error('Không thể xóa chính tài khoản Admin đang đăng nhập.');$admin=user_by_id(current_user()['id']);$target=user_by_id($id);$currentPassword=(string)($_POST['current_password']??'');if(!$admin||$currentPassword===''||empty($admin['password'])||!password_verify($currentPassword,$admin['password']))api_error('Mật khẩu Admin quản trị không đúng. Không thể xóa tài khoản.',403);$targetPhone=phone_digits($target['phone']??'');$targetCode=strtoupper(trim((string)($target['access_code']??'')));json_write('users.json',array_values(array_filter(json_read('users.json'),fn($x)=>$x['id']!==$id)));json_write('teacher_profiles.json',array_values(array_filter(json_read('teacher_profiles.json'),fn($x)=>($x['user_id']??'')!==$id)));json_write('enrollments.json',array_values(array_filter(json_read('enrollments.json'),fn($x)=>($x['user_id']??'')!==$id&&($x['teacher_id']??'')!==$id)));json_write('teacher_requests.json',array_values(array_filter(json_read('teacher_requests.json'),function($x)use($id,$targetPhone,$targetCode){foreach(['user_id','student_id','teacher_id'] as $k)if((string)($x[$k]??'')===$id)return false;if($targetPhone!==''&&phone_digits($x['student_phone']??'')===$targetPhone)return false;if($targetCode!==''&&strtoupper(trim((string)($x['code']??'')))===$targetCode)return false;return true;})));json_write('codes.json',array_values(array_filter(json_read('codes.json'),function($x)use($id,$targetPhone,$targetCode){foreach(['user_id','used_by','owner_id'] as $k)if((string)($x[$k]??'')===$id)return false;if($targetPhone!==''&&phone_digits($x['recipient_phone']??'')===$targetPhone)return false;if($targetCode!==''&&strtoupper(trim((string)($x['code']??'')))===$targetCode)return false;return true;})));tnm_cleanup_orphan_account_records();api_ok();}
if($action==='admin_update_user'){require_role(['admin']);$id=(string)($_POST['id']??'');$u=user_by_id($id);if(!$u)api_error('Không tìm thấy tài khoản.');$name=trim($_POST['name']??user_nickname($u));if($name==='')$name=$u['username']??'Tài khoản';$phone=trim($_POST['phone']??($u['phone']??''));if($phone!==''&&strlen(phone_digits($phone))<6)api_error('Số điện thoại không hợp lệ.');foreach(json_read('users.json') as $x){if(($x['id']??'')===$id)continue;if($phone!==''&&phone_digits($x['phone']??'')===phone_digits($phone))api_error('Số điện thoại này đã có tài khoản khác.');}$u['name']=$name;$u['nickname']=$name;$u['phone']=$phone;$u['role']=$_POST['role']??$u['role'];$u=sync_user_role_code($u);$u['active']=(int)($_POST['active']??1)===1;if(!empty($_POST['password']))$u['password']=password_hash($_POST['password'],PASSWORD_DEFAULT);save_user($u);if(($u['role']??'')==='teacher'){$p=teacher_profile($id)??['user_id'=>$id];$p['display_name']=$name;$p['nickname']=$name;$p['phone']=$phone;if(array_key_exists('profile_url',$_POST)){$profileUrl=trim((string)($_POST['profile_url']??''));if($profileUrl!==''&&preg_match('/^[a-z][a-z0-9+.-]*:/i',$profileUrl)&&!preg_match('/^https?:/i',$profileUrl))api_error('Link hồ sơ chỉ hỗ trợ đường dẫn nội bộ hoặc http/https.');$p['profile_url']=$profileUrl;}save_teacher_profile($p);}api_ok();}
if($action==='teacher_update_account'){
 check_csrf($_POST['csrf']??'');require_role(['teacher']);$session=current_user();$u=user_by_id($session['id']);if(!$u)api_error('Không tìm thấy tài khoản.');
 $nickname=trim($_POST['nickname']??($_POST['name']??''));$username=trim($_POST['username']??'');$phone=trim($_POST['phone']??'');$email=trim($_POST['email']??'');$birthYear=(int)($_POST['birth_year']??user_birth_year($u));$address=trim($_POST['address']??($u['address']??''));$specialties=trim($_POST['specialties']??'');$now=(int)date('Y');if($nickname==='')$nickname=$username;
 if($username==='')api_error('Tên đăng nhập không được để trống.');if(!preg_match('/^[A-Za-z0-9._@-]{3,60}$/',$username))api_error('Tên đăng nhập từ 3–60 ký tự, chỉ dùng chữ, số, dấu chấm, gạch dưới, @ hoặc gạch ngang.');if(strlen(phone_digits($phone))<6)api_error('Số điện thoại không hợp lệ.');if($birthYear<1900||$birthYear>$now||($now-$birthYear)<18)api_error('Năm sinh giáo viên chưa hợp lệ.');
 foreach(json_read('users.json') as $x){if(($x['id']??'')===$u['id'])continue;if(strtolower((string)($x['username']??''))===strtolower($username))api_error('Tên đăng nhập này đã được sử dụng.');if(phone_digits($x['phone']??'')===phone_digits($phone)&&phone_digits($phone)!=='')api_error('Số điện thoại này đã có tài khoản.');}
 if($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL))api_error('Email không đúng định dạng.');
 $newPass=(string)($_POST['new_password']??'');$currentPass=(string)($_POST['current_password']??'');$confirm=(string)($_POST['confirm_password']??'');if($newPass!==''){if(strlen($newPass)<6)api_error('Mật khẩu mới cần ít nhất 6 ký tự.');if($newPass!==$confirm)api_error('Xác nhận mật khẩu mới chưa khớp.');if($currentPass===''||empty($u['password'])||!password_verify($currentPass,$u['password']))api_error('Mật khẩu hiện tại không đúng.');$u['password']=password_hash($newPass,PASSWORD_DEFAULT);}
 $avatar=upload_avatar_file('avatar_file','teacher',$u['id']);if($avatar!=='')$u['avatar']=$avatar;$u['name']=$nickname;$u['nickname']=$nickname;$u['username']=$username;$u['phone']=$phone;$u=sync_user_role_code($u);$u['email']=$email;$u['birth_year']=$birthYear;$u['age']=max(18,$now-$birthYear);$u['address']=$address;$u['updated_at']=date('c');save_user($u);
 $profile=teacher_profile($u['id'])??['user_id'=>$u['id']];$profile['display_name']=$nickname;$profile['nickname']=$nickname;$profile['phone']=$phone;$profile['birth_year']=$birthYear;$profile['age']=$u['age'];$profile['address']=$address;$profile['avatar']=$u['avatar']??($profile['avatar']??'');$profile['specialties']=$specialties;$profile['updated_at']=date('c');save_teacher_profile($profile);
 $_SESSION['hocnhac_user']['username']=$u['username'];$_SESSION['hocnhac_user']['name']=$u['name'];$_SESSION['hocnhac_user']['email']=$u['email'];$safe=$u;unset($safe['password']);api_ok(['user'=>$safe]);
}
if($action==='admin_update_own_account'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$cu=current_user();$u=user_by_id($cu['id']);if(!$u)api_error('Không tìm thấy tài khoản Admin quản trị.');$nickname=trim($_POST['nickname']??($_POST['name']??$u['name']??''));$phone=trim($_POST['phone']??($u['phone']??''));$email=trim($_POST['email']??($u['email']??''));if($nickname==='')$nickname=$u['username']??'Admin quản trị';if($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL))api_error('Email không đúng định dạng.');if($phone!==''&&strlen(phone_digits($phone))<6)api_error('Số điện thoại không hợp lệ.');foreach(json_read('users.json') as $x){if(($x['id']??'')===$u['id'])continue;if($phone!==''&&phone_digits($x['phone']??'')===phone_digits($phone))api_error('Số điện thoại này đã có tài khoản khác.');}$avatar=upload_avatar_file('avatar_file','admin',$u['id']);if($avatar!=='')$u['avatar']=$avatar;$u['name']=$nickname;$u['nickname']=$nickname;$u['phone']=$phone;$u['email']=$email;$newPass=(string)($_POST['new_password']??'');if($newPass!==''){$current=(string)($_POST['current_password']??'');$confirm=(string)($_POST['confirm_password']??'');if(strlen($newPass)<8||$newPass!==$confirm)api_error('Mật khẩu mới phải từ 8 ký tự và phần xác nhận phải trùng khớp.');if(empty($u['password'])||!password_verify($current,$u['password']))api_error('Mật khẩu hiện tại không đúng.');$u['password']=password_hash($newPass,PASSWORD_DEFAULT);}save_user($u);$_SESSION['hocnhac_user']['name']=$u['name'];$_SESSION['hocnhac_user']['email']=$u['email'];$safe=$u;unset($safe['password']);api_ok(['user'=>$safe]);
}
if($action==='teacher_delete_course'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$id=(string)($_POST['id']??'');$course=course_by_id($id);if(!$course||($course['owner_id']??'')!==$u['id'])api_error('Không có quyền xóa giáo trình này.');
 $courses=array_values(array_filter(json_read('courses.json'),fn($x)=>($x['id']??'')!==$id));json_write('courses.json',$courses);
 $lessons=[];foreach(json_read('lessons.json') as $l){$ids=lesson_course_ids_safe($l);if(!in_array($id,$ids,true)){$lessons[]=$l;continue;}$other=array_values(array_filter($ids,fn($cid)=>$cid!==$id));if(!$other)continue;$l['course_ids']=$other;if(($l['course_id']??'')===$id)$l['course_id']=$other[0];if(isset($l['course_orders'])&&is_array($l['course_orders']))unset($l['course_orders'][$id]);$lessons[]=$l;}json_write('lessons.json',$lessons);
 json_write('enrollments.json',array_values(array_filter(json_read('enrollments.json'),fn($x)=>($x['course_id']??'')!==$id)));api_ok();
}
if($action==='teacher_reorder_lessons'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$courseId=(string)($_POST['course_id']??'');$course=course_by_id($courseId);if(!$course||($course['owner_id']??'')!==$u['id'])api_error('Chỉ được sắp xếp bài trong giáo trình của bạn.');$ids=json_decode($_POST['ids']??'[]',true);if(!is_array($ids))api_error('Dữ liệu sắp xếp không hợp lệ.');
 $a=json_read('lessons.json');$valid=[];foreach($a as $x)if(lesson_in_course_safe($x,$courseId))$valid[]=(string)($x['id']??'');$ids=array_values(array_filter(array_map('strval',$ids),fn($id)=>in_array($id,$valid,true)));if(count($ids)!==count($valid))api_error('Danh sách bài học chưa đầy đủ, vui lòng tải lại trang.');$order=array_flip($ids);
 foreach($a as &$x)if(lesson_in_course_safe($x,$courseId)&&isset($order[(string)$x['id']])){if(!isset($x['course_orders'])||!is_array($x['course_orders']))$x['course_orders']=[];$x['course_orders'][$courseId]=$order[(string)$x['id']]+1;if(($x['course_id']??'')===$courseId)$x['order']=$order[(string)$x['id']]+1;}unset($x);json_write('lessons.json',$a);api_ok();
}
if($action==='teacher_save_course'){require_teacher_admin();$u=current_user();$a=json_read('courses.json');$id=trim($_POST['id']??'');$old=$id?course_by_id($id):null;if($id&&(!$old||$old['owner_id']!==$u['id']))api_error('Không có quyền sửa giáo trình này.');$accessType=(string)($_POST['access_type']??($old['access_type']??'private'));if(!in_array($accessType,['private','free','paid'],true))$accessType='private';$price=$accessType==='paid'?max(0,(int)($_POST['price']??($old['price']??0))):0;$commercialStatus=$accessType==='paid'?'pending':($accessType==='free'?'free':'private');if($old&&($old['commercial_status']??'')==='approved'&&$accessType==='paid'&&(int)($old['price']??0)===$price)$commercialStatus='approved';$course=['id'=>$id?:uid('course_'),'name'=>trim($_POST['name']??''),'instrument'=>trim($_POST['instrument']??'Piano'),'category'=>trim($_POST['category']??'Cá nhân'),'description'=>trim($_POST['description']??''),'owner_id'=>$u['id'],'visibility'=>'private','access_type'=>$accessType,'price'=>$price,'commercial_status'=>$commercialStatus,'template'=>'piano-4.9.15','approval_status'=>'pending','approval_requested_at'=>date('c'),'approval_note'=>'','created_at'=>date('c')];if(!$course['name'])api_error('Tên giáo trình không được trống.');if($id){foreach($a as &$x)if($x['id']===$id){$course['created_at']=$x['created_at']??$course['created_at'];$course['updated_at']=date('c');$x=$course;}}else$a[]=$course;json_write('courses.json',$a);api_ok(['course'=>$course,'approval_status'=>'pending']);}
if($action==='teacher_save_lesson'){
 require_teacher_admin();$u=current_user();$primaryId=(string)($_POST['course_id']??'');$course=course_by_id($primaryId);if(!$course||($course['owner_id']??'')!==$u['id'])api_error('Không có quyền với giáo trình này.');
 $id=trim($_POST['id']??'');$old=$id?lesson_by_id($id):null;if($old){$editable=false;foreach(lesson_course_ids_safe($old) as $cid){$oc=course_by_id($cid);if($oc&&($oc['owner_id']??'')===$u['id']){$editable=true;break;}}if(!$editable)api_error('Không có quyền sửa bài học này.');}
 $courseIds=[$course['id']];$extra=$_POST['course_ids']??[];if(!is_array($extra))$extra=[$extra];foreach($extra as $cid){$cid=(string)$cid;$cc=course_by_id($cid);if($cid!==''&&$cc&&($cc['owner_id']??'')===$u['id']&&!in_array($cid,$courseIds,true))$courseIds[]=$cid;}
 // Không cho Admin 2 tự ý gỡ liên kết của bài khỏi giáo trình không thuộc sở hữu của mình.
 if($old)foreach(lesson_course_ids_safe($old) as $cid){$cc=course_by_id($cid);if($cc&&($cc['owner_id']??'')!==$u['id']&&!in_array($cid,$courseIds,true))$courseIds[]=$cid;}
 $courseOrders=is_array($old['course_orders']??null)?$old['course_orders']:[];foreach(array_keys($courseOrders) as $cid)if(!in_array((string)$cid,$courseIds,true))unset($courseOrders[$cid]);$postedOrder=max(1,(int)($_POST['order']??1));foreach($courseIds as $cid)if(!isset($courseOrders[$cid]))$courseOrders[$cid]=$postedOrder;$courseOrders[$course['id']]=$postedOrder;
 $a=json_read('lessons.json');$level=trim($_POST['level']??'');if($level==='custom')$level=trim($_POST['level_custom']??'');$lessonCode=trim((string)($_POST['lesson_code']??($old['lesson_code']??'')));if($lessonCode==='')$lessonCode='BH-'.strtoupper(substr(bin2hex(random_bytes(6)),0,8));$accessType=(string)($_POST['access_type']??($old['access_type']??'private'));if(!in_array($accessType,['private','free','paid'],true))$accessType='private';$price=$accessType==='paid'?max(0,(int)($_POST['price']??($old['price']??0))):0;$platformFee=max(0,min(100,(float)($old['platform_fee_percent']??20)));$commercialStatus=$accessType==='paid'?'pending':($accessType==='free'?'free':'private');if($old&&($old['commercial_status']??'')==='approved'&&$accessType==='paid'&&(int)($old['price']??0)===$price&&(float)($old['platform_fee_percent']??20)===$platformFee)$commercialStatus='approved';$guestPreview=$accessType==='free'&&isset($_POST['guest_preview'])&&((string)$_POST['guest_preview']==='1');$previewStart=max(1,min(999,(int)($_POST['preview_start_measure']??($old['preview_start_measure']??1))));$legacyPreviewEnd=(int)($old['preview_end_measure']??($old['preview_measures']??8));$previewEnd=max($previewStart,min(999,(int)($_POST['preview_end_measure']??$legacyPreviewEnd)));$previewMeasures=max(1,$previewEnd-$previewStart+1);$item=['id'=>$id?:uid('lesson_'),'course_id'=>$course['id'],'course_ids'=>$courseIds,'course_orders'=>$courseOrders,'title'=>trim($_POST['title']??''),'lesson_code'=>$lessonCode,'access_type'=>$accessType,'price'=>$price,'platform_fee_percent'=>$platformFee,'commercial_status'=>$commercialStatus,'guest_preview'=>$guestPreview?1:0,'preview_start_measure'=>$previewStart,'preview_end_measure'=>$previewEnd,'preview_measures'=>$previewMeasures,'level'=>$level,'lesson_no'=>(int)($_POST['lesson_no']??1),'order'=>(int)$courseOrders[$course['id']],'excerpt'=>$_POST['excerpt']??'','content'=>$_POST['content']??'','xml'=>trim($_POST['xml']??''),'xml_source'=>(string)($old['xml_source']??''),'pdf'=>trim($_POST['pdf']??''),'video'=>trim($_POST['video']??''),'sample'=>trim($_POST['sample']??''),'backing'=>trim($_POST['backing']??''),'tempo'=>(int)($_POST['tempo']??60),'tempo_start'=>30,'tempo_max'=>300,'show_measure_numbers'=>isset($_POST['show_measure_numbers'])&&((string)$_POST['show_measure_numbers']==='1')?1:0,'accuracy'=>(int)($_POST['accuracy']??90),'modules'=>json_decode($_POST['modules']??json_encode($old['modules']??[]),true),'template'=>'piano-4.9.15','created_at'=>date('c')];$item['catalog_author']=mb_substr(trim((string)($_POST['catalog_author']??($old['catalog_author']??''))),0,180);$item['catalog_singer']=mb_substr(trim((string)($_POST['catalog_singer']??($old['catalog_singer']??''))),0,180);
 $item['approval_status']='pending';$item['approval_requested_at']=date('c');$item['approval_note']='';if(!$item['title'])api_error('Tên bài học không được trống.');
 $allowedModules=tnm_teacher_module_keys($u['id']);$postedModules=is_array($item['modules'])?$item['modules']:[];$postedModules=array_values(array_filter($postedModules,fn($m)=>is_array($m)&&in_array((string)($m['key']??''),$allowedModules,true)));
 $oldModules=is_array($old['modules']??null)?$old['modules']:[];
 // Giữ nguyên vị trí các module Admin 1 đang ẩn; Admin 2 chỉ thay/reorder trong những vị trí module được phép nhìn thấy.
 if($oldModules){$visibleQueue=$postedModules;$merged=[];foreach($oldModules as $om){$ok=(string)($om['key']??'');if(!in_array($ok,$allowedModules,true)){$merged[]=$om;continue;}if($visibleQueue)$merged[]=array_shift($visibleQueue);}foreach($visibleQueue as $m)$merged[]=$m;$item['modules']=array_values($merged);}else{$item['modules']=$postedModules;}
 foreach($item['modules'] as $mi=>&$mm)if(is_array($mm))$mm['order']=$mi+1;unset($mm);
 // Module bị Admin 1 ẩn khỏi Admin 2: bảo toàn dữ liệu cũ và không nhận thay đổi ngầm từ form/API.
 $hiddenKeys=array_values(array_diff(['video','lesson','note','live','whiteboard','rhythm','brass','drum','solfege','band','ear','ai','review'],$allowedModules));
 if($old){if(in_array('video',$hiddenKeys,true)){$item['pdf']=$old['pdf']??'';$item['video']=$old['video']??'';}if(in_array('lesson',$hiddenKeys,true)){foreach(['xml','sample','backing','tempo','tempo_start','tempo_max','show_measure_numbers','accuracy'] as $k)$item[$k]=$old[$k]??$item[$k];}if(in_array('note',$hiddenKeys,true))$item['content']=$old['content']??'';}
 $item=tnm_preserve_lesson_media($item,$old,json_decode($_POST['media_changes']??'null',true));
 if(!in_array('lesson',$hiddenKeys,true)&&$item['xml']!==''){$xp=parse_url($item['xml'],PHP_URL_PATH);$xe=strtolower(pathinfo($xp?:$item['xml'],PATHINFO_EXTENSION));if(in_array($xe,['mxl','mid','midi','mscz','sib'],true)){$item['xml_source']=$item['xml'];$item['xml']=tnm_convert_score_to_musicxml($item['xml'],basename($xp?:$item['xml']));}else if(in_array($xe,['xml','musicxml'],true)&&!tnm_is_valid_musicxml_url($item['xml']))api_error('File bản nhạc đang chọn không phải MusicXML hợp lệ.');}
 foreach(['xml'=>['xml','mxl','musicxml','mid','midi','mscz','sib'],'sample'=>['mp3','wav','ogg','m4a'],'backing'=>['mp3','wav','ogg','m4a']] as $field=>$exts){if(in_array('lesson',$hiddenKeys,true))continue;$orig=(string)($_FILES[$field.'_file']['name']??'');$sub=tnm_media_owner_folder($u).'/'.tnm_media_function_folder($field);$up=upload_file($field.'_file',$exts,$sub);if($up){if($field==='xml'){$item['xml_source']=$up;$converted=tnm_convert_score_to_musicxml($up,$orig);$item[$field]=$converted;tnm_register_lesson_media($up,$field,$orig,$u);if($converted!==$up)tnm_register_lesson_media($converted,$field,pathinfo($orig,PATHINFO_FILENAME).'.musicxml',$u);}else{$item[$field]=$up;tnm_register_lesson_media($up,$field,$orig,$u);}}}
 if(!$item['modules'])$item['modules']=[];
 $found=false;foreach($a as &$x)if(($x['id']??'')===$item['id']){$item['created_at']=$x['created_at']??date('c');$item['updated_at']=date('c');$x=$item;$found=true;}unset($x);if(!$found)$a[]=$item;json_write('lessons.json',$a);
 if(array_key_exists('catalog_ids',$_POST)){
  $posted=$_POST['catalog_ids'];if(!is_array($posted))$posted=[];
  $allowed=array_map('strval',array_column(tnm_catalog_nodes(),'id'));
  $picked=array_values(array_unique(array_filter(array_map('strval',$posted),fn($cat)=>in_array($cat,$allowed,true))));
  $links=json_read('catalog_links.json',[]);if(!is_array($links))$links=[];
  $links[(string)$item['id']]=$picked;
  json_write('catalog_links.json',$links);
 }else if(isset($_POST['catalog_ids_present'])){
  $links=json_read('catalog_links.json',[]);if(!is_array($links))$links=[];$links[(string)$item['id']]=[];json_write('catalog_links.json',$links);
 }
 api_ok(['lesson'=>$item]);
}
if($action==='teacher_delete_lesson'){require_teacher_admin();$l=lesson_by_id((string)($_POST['id']??''));$c=$l?course_by_id($l['course_id']):null;if(!$l||!$c||$c['owner_id']!==current_user()['id'])api_error('Không có quyền.');json_write('lessons.json',array_values(array_filter(json_read('lessons.json'),fn($x)=>$x['id']!==$l['id'])));api_ok();}
if($action==='teacher_invite'){require_teacher_admin();$u=current_user();$course=course_by_id((string)($_POST['course_id']??''));if(!$course||!teacher_can_assign_course($u['id'],$course['id']))api_error('Không có quyền cấp giáo trình này.');$a=json_read('teacher_requests.json');$a[]=['id'=>uid('treq_'),'type'=>'student_code','teacher_id'=>$u['id'],'course_id'=>$course['id'],'student_name'=>trim($_POST['student_name']??''),'note'=>'Yêu cầu từ nút cấp mã cũ','status'=>'pending','created_at'=>date('c')];json_write('teacher_requests.json',$a);api_ok(['request'=>end($a)]);}
if($action==='teacher_enroll_existing'){
 check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$login=strtolower(trim($_POST['student']??''));$student=null;foreach(json_read('users.json') as $x)if(($x['role']??'')==='student'&&(($x['username']??'')===$login||strtolower((string)($x['email']??''))===$login||phone_digits($x['phone']??'')===phone_digits($login))){$student=$x;break;}if(!$student)api_error('Không tìm thấy học viên.');if(tnm_student_has_other_companion($student['id'],$u['id']))api_error('Học viên đang có Giáo viên đồng hành khác.');$course=course_by_id((string)($_POST['course_id']??''));if(!$course||!teacher_can_assign_course($u['id'],$course['id']))api_error('Không có quyền sử dụng giáo trình này.');if(!tnm_course_is_student_ready($course))api_error('Giáo trình đang chờ Admin quản trị duyệt.',409);$a=json_read('teacher_requests.json');$a[]=['id'=>uid('treq_'),'type'=>'student_code','teacher_id'=>$u['id'],'course_id'=>$course['id'],'student_id'=>$student['id'],'student_name'=>user_nickname($student),'student_phone'=>$student['phone']??'','note'=>'Yêu cầu liên kết học viên đã có tài khoản','status'=>'pending','created_at'=>date('c')];json_write('teacher_requests.json',$a);api_ok(['request'=>end($a)]);
}

/* Drum Studio media library — isolated categories, backed by the existing media index. */
if($action==='drum_media_list'){
 check_csrf($_POST['csrf']??'');$u=current_user();if(!$u||!in_array(($u['role']??''),['admin','teacher'],true))api_error('Không có quyền xem thư viện trống.',403);
 if(($u['role']??'')==='teacher')$u=require_teacher_admin();
 $items=json_read('media.json',[]);$items=array_values(array_filter($items,static function($m)use($u){
  if(!in_array(($m['category']??''),['Drum · MusicXML','Drum · Beat'],true))return false;
  return ($u['role']??'')==='admin'||(string)($m['owner_id']??'')===(string)$u['id'];
 }));api_ok(['media'=>tnm_media_enrich_list($items)]);
}
if($action==='drum_media_rename'){
 check_csrf($_POST['csrf']??'');$u=current_user();if(!$u||!in_array(($u['role']??''),['admin','teacher'],true))api_error('Không có quyền sửa thư viện trống.',403);
 if(($u['role']??'')==='teacher')$u=require_teacher_admin();
 $id=trim((string)($_POST['id']??''));$title=trim((string)($_POST['title']??''));if($title===''||mb_strlen($title)>180)api_error('Tên hiển thị phải từ 1 đến 180 ký tự.');
 $items=json_read('media.json',[]);$found=false;foreach($items as &$m){
  if(($m['id']??'')!==$id)continue;
  if(!in_array(($m['category']??''),['Drum · MusicXML','Drum · Beat'],true))api_error('File không thuộc thư viện Trống.');
  if(($u['role']??'')!=='admin'&&(string)($m['owner_id']??'')!==(string)$u['id'])api_error('Không có quyền sửa file của giáo viên khác.',403);
  $m['title']=$title;$found=true;break;
 }unset($m);if(!$found)api_error('Không tìm thấy file.');json_write('media.json',$items);api_ok(['title'=>$title]);
}
if($action==='drum_media_upload'){
 check_csrf($_POST['csrf']??'');$u=current_user();if(!$u||!in_array(($u['role']??''),['admin','teacher'],true))api_error('Không có quyền tải file trống.',403);
 if(($u['role']??'')==='teacher')$u=require_teacher_admin();
 if(empty($_FILES['media_file'])||($_FILES['media_file']['error']??UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK)api_error('Chưa chọn tệp hoặc quá trình tải lên bị lỗi.');
 $kind=(string)($_POST['drum_kind']??'');if(!in_array($kind,['xml','beat'],true))api_error('Loại file không hợp lệ.');
 $orig=(string)($_FILES['media_file']['name']??'');$ext=strtolower(pathinfo($orig,PATHINFO_EXTENSION));
 $valid=$kind==='xml'?['xml','musicxml']:['mp3','wav','ogg','m4a','aac'];
 if(!in_array($ext,$valid,true))api_error('Loại file không phù hợp với mục đã chọn.');
 $category=$kind==='xml'?'Drum · MusicXML':'Drum · Beat';$owner=user_by_id($u['id'])?:$u;
 $url=upload_file('media_file',$valid,tnm_media_owner_folder($owner).'/drum/'.($kind==='xml'?'scores':'beats'));
 $item=tnm_media_item_from_upload($owner,$orig,$url,(int)($_FILES['media_file']['size']??0),$category);
 if($kind==='xml'&&in_array($ext,['xml','musicxml'],true))$item['score_status']=tnm_is_valid_musicxml_url($url)?'ready':'invalid';
 $items=json_read('media.json',[]);$items[]=$item;json_write('media.json',$items);api_ok(['item'=>$item]);
}
if($action==='admin_media_list'){check_csrf($_POST['csrf']??'');require_role(['admin']);api_ok(['media'=>tnm_sync_media_index(false),'folders'=>tnm_media_folders()]);}
if($action==='admin_media_rescan'){check_csrf($_POST['csrf']??'');require_role(['admin']);api_ok(['media'=>tnm_sync_media_index(true),'folders'=>tnm_media_folders()]);}
if($action==='admin_upload_media'){check_csrf($_POST['csrf']??'');require_role(['admin']);if(empty($_FILES['media_file'])||($_FILES['media_file']['error']??UPLOAD_ERR_NO_FILE)===UPLOAD_ERR_NO_FILE)api_error('Hãy chọn file cần tải lên.');$owner=user_by_id(current_user()['id'])?:current_user();$orig=$_FILES['media_file']['name']??'file';$size=(int)($_FILES['media_file']['size']??0);$category=trim($_POST['category']??'Bài viết');$url=upload_file('media_file',tnm_media_allowed_exts(),tnm_media_owner_folder($owner).'/'.tnm_media_category_folder($category));$a=json_read('media.json',[]);$item=tnm_media_item_from_upload($owner,$orig,$url,$size,$category);$ext=$item['ext'];if(in_array($ext,['xml','musicxml'],true))$item['score_status']=tnm_is_valid_musicxml_url($url)?'ready':'invalid';else if(in_array($ext,['mxl','mid','midi','mscz','sib','enc'],true))$item['score_status']='source';$a[]=$item;json_write('media.json',$a);api_ok(['media'=>tnm_media_enrich_list($a),'item'=>$item]);}
if($action==='admin_prepare_score_media'){check_csrf($_POST['csrf']??'');require_role(['admin']);$r=tnm_prepare_media_score_item((string)($_POST['id']??''));api_ok($r);}
if($action==='admin_update_media'){check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$a=json_read('media.json',[]);$found=false;foreach($a as &$x)if(($x['id']??'')===$id){$x['title']=trim($_POST['title']??($x['title']??''));$x['alt']=trim($_POST['alt']??($x['alt']??''));$x['category']=trim($_POST['category']??($x['category']??''));$found=true;break;}unset($x);if(!$found)api_error('Không tìm thấy file.');json_write('media.json',$a);api_ok(['media'=>tnm_media_enrich_list($a)]);}
if($action==='admin_rename_media'){check_csrf($_POST['csrf']??'');require_role(['admin']);$id=(string)($_POST['id']??'');$new=trim((string)($_POST['name']??''));if($new==='')api_error('Tên file mới không được trống.');$a=json_read('media.json',[]);$target=null;foreach($a as $x)if(($x['id']??'')===$id){$target=$x;break;}if(!$target)api_error('Không tìm thấy file.');$old=(string)($target['url']??'');if(strpos($old,'uploads/')!==0)api_error('Chỉ đổi tên được file đã tải lên hệ thống.');$oldAbs=__DIR__.'/../'.$old;$dir=realpath(dirname($oldAbs));$base=realpath(__DIR__.'/../uploads');if(!$dir||!$base||strpos($dir,$base)!==0||!is_file($oldAbs))api_error('Không tìm thấy file vật lý.');$ext=strtolower(pathinfo($oldAbs,PATHINFO_EXTENSION));$stem=pathinfo(safe_filename($new),PATHINFO_FILENAME);$stem=safe_path_segment($stem,'file');$candidate=$dir.'/'.$stem.($ext!==''?'.'.$ext:'');$i=2;while(is_file($candidate)&&realpath($candidate)!==realpath($oldAbs)){$candidate=$dir.'/'.$stem.'-'.$i.($ext!==''?'.'.$ext:'');$i++;}if(!@rename($oldAbs,$candidate))api_error('Không thể đổi tên file trên máy chủ.');$prefix=realpath(__DIR__.'/../');$real=realpath($candidate);$newUrl=ltrim(str_replace('\\','/',substr($real,strlen($prefix))),'/');tnm_replace_media_url_everywhere($old,$newUrl);$a=json_read('media.json',[]);foreach($a as &$x)if(($x['id']??'')===$id){$x['url']=$newUrl;$x['folder']=dirname($newUrl);$x['name']=basename($newUrl);$x['ext']=$ext;$x['renamed_at']=date('c');break;}unset($x);json_write('media.json',$a);api_ok(['media'=>tnm_media_enrich_list($a),'url'=>$newUrl]);}
if($action==='admin_delete_media'){check_csrf($_POST['csrf']??'');require_role(['admin']);tnm_verify_current_password($_POST['current_password']??'');$id=(string)($_POST['id']??'');$a=json_read('media.json',[]);$target=null;foreach($a as $x)if(($x['id']??'')===$id){$target=$x;break;}if(!$target)api_error('Không tìm thấy file.');$a=array_values(array_filter($a,fn($x)=>($x['id']??'')!==$id));tnm_delete_media_file_safe($target);json_write('media.json',$a);api_ok(['media'=>tnm_media_enrich_list($a)]);}


/* V3-22 · Quản lý cây thư mục Media */
if($action==='admin_media_folder_list'){check_csrf($_POST['csrf']??'');require_role(['admin']);api_ok(['folders'=>tnm_media_folders()]);}
if($action==='admin_create_media_folder'){
 check_csrf($_POST['csrf']??'');$u=require_role(['admin']);$name=tnm_media_folder_clean($_POST['name']??'');$parent=trim((string)($_POST['parent_id']??''));if($name==='')api_error('Tên thư mục không được trống.');if($parent!==''&&!tnm_media_folder_by_id($parent))api_error('Thư mục cha không tồn tại.');$a=tnm_media_folders();$max=0;foreach($a as $f)if((string)($f['parent_id']??'')===$parent)$max=max($max,(int)($f['order']??0));$a[]=['id'=>uid('folder_'),'name'=>$name,'parent_id'=>$parent,'owner_id'=>'','order'=>$max+10,'created_at'=>date('c')];json_write('media_folders.json',$a);api_ok(['folders'=>$a]);
}
if($action==='admin_update_media_folder'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=trim((string)($_POST['id']??''));$a=tnm_media_folders();$found=false;foreach($a as &$f)if((string)($f['id']??'')===$id){if(isset($_POST['name'])){$n=tnm_media_folder_clean($_POST['name']);if($n==='')api_error('Tên thư mục không được trống.');$f['name']=$n;}if(isset($_POST['parent_id'])){$p=trim((string)$_POST['parent_id']);if($p===$id||tnm_media_folder_descendant($id,$p))api_error('Không thể đưa thư mục vào chính nó hoặc thư mục con.');if($p!==''&&!tnm_media_folder_by_id($p))api_error('Thư mục cha không tồn tại.');$f['parent_id']=$p;}if(isset($_POST['order']))$f['order']=(int)$_POST['order'];$f['updated_at']=date('c');$found=true;break;}unset($f);if(!$found)api_error('Không tìm thấy thư mục.');json_write('media_folders.json',$a);api_ok(['folders'=>$a]);
}
if($action==='admin_reorder_media_folder'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=trim((string)($_POST['id']??''));$dir=(int)($_POST['direction']??0);if(!in_array($dir,[-1,1],true))api_error('Thứ tự không hợp lệ.');$a=tnm_media_folders();$idx=-1;$parent='';foreach($a as $i=>$f)if((string)($f['id']??'')===$id){$idx=$i;$parent=(string)($f['parent_id']??'');break;}if($idx<0)api_error('Không tìm thấy thư mục.');$siblings=[];foreach($a as $i=>$f)if((string)($f['parent_id']??'')===$parent)$siblings[]=$i;usort($siblings,fn($i,$j)=>((int)($a[$i]['order']??9999))<=>((int)($a[$j]['order']??9999)));$pos=array_search($idx,$siblings,true);$other=$pos+$dir;if($pos!==false&&isset($siblings[$other])){$j=$siblings[$other];$tmp=$a[$idx]['order']??($pos*10+10);$a[$idx]['order']=$a[$j]['order']??($other*10+10);$a[$j]['order']=$tmp;json_write('media_folders.json',$a);}api_ok(['folders'=>$a]);
}
if($action==='admin_delete_media_folder'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=trim((string)($_POST['id']??''));foreach(tnm_media_folders() as $f)if((string)($f['parent_id']??'')===$id)api_error('Thư mục còn thư mục con. Hãy chuyển hoặc xóa thư mục con trước.');foreach(json_read('media.json',[]) as $m)if((string)($m['library_folder_id']??'')===$id)api_error('Thư mục còn file. Hãy chuyển file ra trước.');$a=array_values(array_filter(tnm_media_folders(),fn($f)=>(string)($f['id']??'')!==$id));json_write('media_folders.json',$a);api_ok(['folders'=>$a]);
}
if($action==='admin_move_media'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$id=trim((string)($_POST['id']??''));$folder=trim((string)($_POST['folder_id']??''));if($folder!==''&&!tnm_media_folder_by_id($folder))api_error('Thư mục đích không tồn tại.');$a=json_read('media.json',[]);$found=false;foreach($a as &$m)if((string)($m['id']??'')===$id){$m['library_folder_id']=$folder;$m['library_moved_at']=date('c');$found=true;break;}unset($m);if(!$found)api_error('Không tìm thấy file.');json_write('media.json',$a);api_ok(['media'=>tnm_media_enrich_list($a),'folders'=>tnm_media_folders()]);
}

/* V2-85 · Media riêng của Admin 2 */
if($action==='teacher_media_list'){check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$all=tnm_media_enrich_list(json_read('media.json',[]));$own=array_values(array_filter($all,fn($m)=>(string)($m['owner_id']??'')===(string)$u['id']));api_ok(['media'=>$own]);}
if($action==='teacher_upload_media'){check_csrf($_POST['csrf']??'');$u=require_teacher_admin();if(empty($_FILES['media_file'])||($_FILES['media_file']['error']??UPLOAD_ERR_NO_FILE)===UPLOAD_ERR_NO_FILE)api_error('Hãy chọn file cần tải lên.');$full=user_by_id($u['id'])?:$u;$orig=$_FILES['media_file']['name']??'file';$size=(int)($_FILES['media_file']['size']??0);$category=trim($_POST['category']??'Khác');$url=upload_file('media_file',tnm_media_allowed_exts(),tnm_media_owner_folder($full).'/'.tnm_media_category_folder($category));$a=json_read('media.json',[]);$item=tnm_media_item_from_upload($full,$orig,$url,$size,$category);$a[]=$item;json_write('media.json',$a);$own=array_values(array_filter($a,fn($m)=>(string)($m['owner_id']??'')===(string)$u['id']));api_ok(['media'=>tnm_media_enrich_list($own),'item'=>$item]);}
if($action==='teacher_update_media'){check_csrf($_POST['csrf']??'');$u=require_teacher_admin();$id=(string)($_POST['id']??'');$a=json_read('media.json',[]);$found=false;foreach($a as &$x)if(($x['id']??'')===$id&&(string)($x['owner_id']??'')===(string)$u['id']){$x['title']=trim($_POST['title']??($x['title']??''));$x['alt']=trim($_POST['alt']??($x['alt']??''));$x['category']=trim($_POST['category']??($x['category']??''));$found=true;break;}unset($x);if(!$found)api_error('File này không thuộc quyền quản lý của bạn.',403);json_write('media.json',$a);$own=array_values(array_filter(tnm_media_enrich_list($a),fn($m)=>(string)($m['owner_id']??'')===(string)$u['id']));api_ok(['media'=>$own]);}
if($action==='teacher_delete_media'){check_csrf($_POST['csrf']??'');$u=require_teacher_admin();tnm_verify_current_password($_POST['current_password']??'');$id=(string)($_POST['id']??'');$a=json_read('media.json',[]);$target=null;foreach($a as $x)if(($x['id']??'')===$id&&(string)($x['owner_id']??'')===(string)$u['id']){$target=$x;break;}if(!$target)api_error('File này không thuộc quyền quản lý của bạn.',403);$a=array_values(array_filter($a,fn($x)=>($x['id']??'')!==$id));tnm_delete_media_file_safe($target);json_write('media.json',$a);$own=array_values(array_filter(tnm_media_enrich_list($a),fn($m)=>(string)($m['owner_id']??'')===(string)$u['id']));api_ok(['media'=>$own]);}



/* V3-41 · Blog CMS 3 tầng: Nhóm nội dung -> Mục con/Blog -> Bài viết */
function tnm_home_menu_index($menus,$menuId='',$label=''){
 foreach($menus as $i=>$m)if($menuId!==''&&(string)($m['id']??'')===(string)$menuId)return $i;
 if($label!=='')foreach($menus as $i=>$m)if(trim((string)($m['label']??''))===trim((string)$label))return $i;
 return -1;
}
function tnm_content_prepare_blogs(&$menu){
 if(!isset($menu['blogs'])||!is_array($menu['blogs']))$menu['blogs']=[];
 if(!$menu['blogs']&&!empty($menu['items'])&&is_array($menu['items'])){
  $menu['blogs'][]=['id'=>'legacy_'.($menu['id']??uid('menu_')),'label'=>trim((string)($menu['label']??'Nội dung')).' chung','description'=>'Nội dung hiện có','order'=>1,'active'=>true,'posts'=>array_values($menu['items'])];
  $menu['items']=[];
 }
 foreach($menu['blogs'] as &$b){if(!isset($b['posts'])||!is_array($b['posts']))$b['posts']=[];}unset($b);
}
if($action==='admin_save_content_category'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);if(!isset($home['menus'])||!is_array($home['menus']))$home['menus']=[];
 $id=trim((string)($_POST['id']??''));$label=trim((string)($_POST['label']??''));if($label==='')api_error('Tên nhóm nội dung không được trống.');if(tnm_lower($label)==='giới thiệu')api_error('Tên “Giới thiệu” đang được dùng cho khu Giới thiệu riêng trên Trang chủ.');
 foreach($home['menus'] as $m)if((string)($m['id']??'')!==$id&&tnm_lower(trim((string)($m['label']??'')))===tnm_lower($label))api_error('Đã có nhóm nội dung cùng tên.');
 $i=tnm_home_menu_index($home['menus'],$id,'');
 if($i>=0){$menu=$home['menus'][$i];$menu['label']=$label;$menu['order']=(int)($_POST['order']??($menu['order']??10));$menu['active']=(($_POST['active']??(($menu['active']??true)?'1':'0'))==='1');$menu['type']=$menu['type']??'blog';$home['menus'][$i]=$menu;$id=(string)($menu['id']??$id);}
 else{$id=uid('menu_');$home['menus'][]=['id'=>$id,'label'=>$label,'type'=>'blog','active'=>(($_POST['active']??'1')==='1'),'order'=>(int)($_POST['order']??(count($home['menus'])+1)),'items'=>[],'blogs'=>[]];}
 json_write('home.json',$home);api_ok(['home'=>$home,'menu_id'=>$id,'label'=>$label]);
}
if($action==='admin_delete_content_category'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[]]);$id=trim((string)($_POST['id']??''));$i=tnm_home_menu_index($home['menus']??[],$id,'');if($i<0)api_error('Không tìm thấy nhóm nội dung.');if(tnm_lower(trim((string)($home['menus'][$i]['label']??'')))==='giới thiệu')api_error('Không thể xóa nhóm Giới thiệu tại đây.');array_splice($home['menus'],$i,1);json_write('home.json',$home);api_ok(['home'=>$home]);
}
if($action==='admin_save_content_blog'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[]]);if(!isset($home['menus'])||!is_array($home['menus']))$home['menus']=[];$menuId=trim((string)($_POST['menu_id']??''));$category=trim((string)($_POST['category_label']??''));$mi=tnm_home_menu_index($home['menus'],$menuId,$category);if($mi<0)api_error('Không tìm thấy Nhóm nội dung. Hãy tạo nhóm trước.');$menu=&$home['menus'][$mi];tnm_content_prepare_blogs($menu);
 $id=trim((string)($_POST['id']??''));$label=trim((string)($_POST['label']??''));if($label==='')api_error('Tên mục con không được trống.');$found=-1;foreach($menu['blogs'] as $i=>$b)if((string)($b['id']??'')===$id){$found=$i;break;}
 $blog=['id'=>$id!==''?$id:uid('blog_'),'label'=>$label,'description'=>trim((string)($_POST['description']??'')),'order'=>(int)($_POST['order']??1),'active'=>(($_POST['active']??'1')==='1'),'posts'=>$found>=0?array_values($menu['blogs'][$found]['posts']??[]):[]];
 if($found>=0)$menu['blogs'][$found]=$blog;else{$menu['blogs'][]=$blog;$found=count($menu['blogs'])-1;}$menu['items']=[];$blogId=$blog['id'];$category=(string)($menu['label']??$category);unset($menu);json_write('home.json',$home);api_ok(['home'=>$home,'menu_id'=>$menuId?:($home['menus'][$mi]['id']??''),'category_label'=>$category,'blog_id'=>$blogId]);
}
if($action==='admin_delete_content_blog'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[]]);$menuId=trim((string)($_POST['menu_id']??''));$category=trim((string)($_POST['category_label']??''));$blogId=trim((string)($_POST['blog_id']??''));$mi=tnm_home_menu_index($home['menus']??[],$menuId,$category);if($mi<0)api_error('Không tìm thấy Nhóm nội dung.');$menu=&$home['menus'][$mi];tnm_content_prepare_blogs($menu);$before=count($menu['blogs']);$menu['blogs']=array_values(array_filter($menu['blogs'],fn($b)=>(string)($b['id']??'')!==$blogId));if(count($menu['blogs'])===$before)api_error('Không tìm thấy mục con.');$menu['items']=[];unset($menu);json_write('home.json',$home);api_ok(['home'=>$home]);
}
if($action==='admin_save_blog_post'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[]]);$menuId=trim((string)($_POST['menu_id']??''));$category=trim((string)($_POST['category_label']??''));$blogId=trim((string)($_POST['blog_id']??''));$mi=tnm_home_menu_index($home['menus']??[],$menuId,$category);if($mi<0)api_error('Không tìm thấy Nhóm nội dung.');$menu=&$home['menus'][$mi];tnm_content_prepare_blogs($menu);$bi=-1;foreach($menu['blogs'] as $i=>$b)if((string)($b['id']??'')===$blogId){$bi=$i;break;}if($bi<0)api_error('Không tìm thấy mục con/Blog.');
 $raw=json_decode((string)($_POST['item']??'{}'),true);if(!is_array($raw))api_error('Dữ liệu bài viết không hợp lệ.');$label=trim((string)($raw['label']??''));if($label==='')api_error('Tiêu đề bài không được trống.');$postId=trim((string)($raw['id']??''));if($postId==='')$postId=uid('post_');$pi=-1;foreach($menu['blogs'][$bi]['posts'] as $i=>$p)if((string)($p['id']??'')===$postId){$pi=$i;break;}$old=$pi>=0?$menu['blogs'][$bi]['posts'][$pi]:[];
 $status=in_array(($raw['status']??'published'),['published','draft'],true)?$raw['status']:'published';$attachments=$raw['attachments']??[];if(!is_array($attachments))$attachments=[];
 $item=['id'=>$postId,'label'=>$label,'description'=>trim((string)($raw['description']??'')),'content'=>(string)($raw['content']??''),'image'=>trim((string)($raw['image']??'')),'image_alt'=>trim((string)($raw['image_alt']??'')),'url'=>trim((string)($raw['url']??'')),'order'=>(int)($raw['order']??1),'featured'=>!empty($raw['featured']),'status'=>$status,'seo_title'=>trim((string)($raw['seo_title']??'')),'seo_description'=>trim((string)($raw['seo_description']??'')),'seo_keywords'=>trim((string)($raw['seo_keywords']??'')),'attachments'=>array_values($attachments),'created_at'=>$old['created_at']??date('c'),'updated_at'=>date('c')];if($status==='published')$item['published_at']=$old['published_at']??date('c');elseif(isset($old['published_at']))$item['published_at']=$old['published_at'];
 if($pi>=0)$menu['blogs'][$bi]['posts'][$pi]=$item;else$menu['blogs'][$bi]['posts'][]=$item;$menu['items']=[];$category=(string)($menu['label']??$category);$menuId=(string)($menu['id']??$menuId);$blogId=(string)($menu['blogs'][$bi]['id']??$blogId);unset($menu);json_write('home.json',$home);api_ok(['home'=>$home,'menu_id'=>$menuId,'category_label'=>$category,'blog_id'=>$blogId,'post_id'=>$postId]);
}
if($action==='admin_delete_blog_post'){
 check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[]]);$menuId=trim((string)($_POST['menu_id']??''));$category=trim((string)($_POST['category_label']??''));$blogId=trim((string)($_POST['blog_id']??''));$postId=trim((string)($_POST['post_id']??''));$mi=tnm_home_menu_index($home['menus']??[],$menuId,$category);if($mi<0)api_error('Không tìm thấy Nhóm nội dung.');$menu=&$home['menus'][$mi];tnm_content_prepare_blogs($menu);$bi=-1;foreach($menu['blogs'] as $i=>$b)if((string)($b['id']??'')===$blogId){$bi=$i;break;}if($bi<0)api_error('Không tìm thấy mục con/Blog.');$before=count($menu['blogs'][$bi]['posts']??[]);$menu['blogs'][$bi]['posts']=array_values(array_filter($menu['blogs'][$bi]['posts']??[],fn($p)=>(string)($p['id']??'')!==$postId));if(count($menu['blogs'][$bi]['posts'])===$before)api_error('Không tìm thấy bài viết.');$menu['items']=[];unset($menu);json_write('home.json',$home);api_ok(['home'=>$home]);
}

if($action==='admin_save_home_intro_video'){check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);$home['intro_video']=['enabled'=>($_POST['enabled']??'1')==='1','title'=>mb_substr(trim((string)($_POST['title']??'')),0,120),'subtitle'=>mb_substr(trim((string)($_POST['subtitle']??'')),0,260)];json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_save_home_footer'){check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);foreach(['footer_support_text'=>'footer_support_links','footer_policy_text'=>'footer_policy_links'] as $field=>$key){if(!isset($_POST[$field]))continue;$links=[];foreach(array_slice(preg_split('/\r?\n/',(string)$_POST[$field]),0,20) as $line){$parts=explode('|',$line,2);$label=trim($parts[0]??'');$url=trim($parts[1]??'#');if($label==='')continue;if(preg_match('/[\x00-\x20]/',$url)||(preg_match('/^([a-z][a-z0-9+.-]*):/i',$url,$scheme)&&!in_array(strtolower($scheme[1]),['http','https','mailto','tel'],true)))api_error('Liên kết chân trang không hợp lệ.');$links[$label]=$url?:'#';}$home[$key]=$links;}foreach(['footer_support_title','footer_policy_title'] as $field)if(isset($_POST[$field]))$home[$field]=trim((string)$_POST[$field]);$home['footer_override_v59']=true;$home['footer_tagline']=trim((string)($_POST['footer_tagline']??'Học nhạc: Dạy & Học cùng phát triển trên một nền tảng tốt'));json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_save_home_discovery'){check_csrf($_POST['csrf']??'');require_role(['admin']);$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);$view=(string)($_POST['view_mode']??'cards');if(!in_array($view,['cards','list','categories','icons'],true))$view='cards';$group=(string)($_POST['group_by']??'instrument');if(!in_array($group,['instrument','course_category','none'],true))$group='instrument';$home['discovery']=['view_mode'=>$view,'show_search'=>(($_POST['show_search']??'1')==='1'),'group_by'=>$group,'title'=>trim((string)($_POST['title']??'Khám phá bài học trước khi bắt đầu'))];json_write('home.json',$home);api_ok(['home'=>$home]);}
// V3-57: separate icon articles/categories. All writes require admin + CSRF.
if(in_array($action,['admin_icon_data','admin_icon_save','admin_icon_delete'],true)){
 require_role(['admin']);require_once __DIR__.'/../icon_posts.php';
 $data=tnm_icon_posts_read();
 if($action==='admin_icon_data')api_ok($data);
 check_csrf($_POST['csrf']??'');
 $lock=fopen(DATA_DIR.'/.icon-posts-edit.lock','c');if(!$lock)api_error('Không thể khóa dữ liệu icon.',500);flock($lock,LOCK_EX);
 unset($GLOBALS['TNM_JSON_CACHE']['icon_posts.json']);$data=tnm_icon_posts_read();
 $id=trim((string)($_POST['id']??''));$parent=trim((string)($_POST['parent_id']??''));$entries=&$data['entries'];
 if($parent!==''){
  $found=false;foreach($data['entries'] as &$entry)if(($entry['id']??'')===$parent&&($entry['type']??'')==='category'){$entry['posts']=$entry['posts']??[];$entries=&$entry['posts'];$found=true;break;}unset($entry);
  if(!$found){flock($lock,LOCK_UN);fclose($lock);api_error('Không tìm thấy phân loại icon.');}
 }
 $index=-1;foreach($entries as $i=>$entry)if(($entry['id']??'')===$id){$index=$i;break;}
 if($action==='admin_icon_delete'){
  if($index<0){flock($lock,LOCK_UN);fclose($lock);api_error('Không tìm thấy bài viết icon.');}
  array_splice($entries,$index,1);
 }else{
  $label=trim((string)($_POST['label']??''));if($label===''){flock($lock,LOCK_UN);fclose($lock);api_error('Tên không được trống.');}
  if($id!==''&&$index<0){flock($lock,LOCK_UN);fclose($lock);api_error('Nội dung đã bị xóa. Hãy tải lại danh sách.');}
  $old=$index>=0?$entries[$index]:[];$image=trim((string)($_POST['image']??''));
  if($image!==''&&!preg_match('~^(?:https?://|/?(?:assets|uploads|content)/)~i',$image)){flock($lock,LOCK_UN);fclose($lock);api_error('Ảnh phải là URL http/https hoặc đường dẫn ảnh trong hệ thống.');}
  $owner=current_user();$orig=(string)($_FILES['image_file']['name']??'');
  $up=upload_file('image_file',['jpg','jpeg','png','webp'],tnm_media_owner_folder($owner).'/'.tnm_media_function_folder('home'));
  if($up){$image=$up;tnm_register_lesson_media($up,'home',$orig,$owner);}
  $active=($_POST['active']??'1')==='1';
  $item=array_merge($old,['id'=>$id?:uid('icon_'),'label'=>$label,'type'=>$parent!==''?'article':(($_POST['type']??'article')==='category'?'category':'article'),'description'=>trim((string)($_POST['description']??'')),'content'=>(string)($_POST['content']??''),'image'=>$image,'emoji'=>trim((string)($_POST['emoji']??'')),'order'=>(int)($_POST['order']??10),'active'=>$active,'status'=>$active?'published':'draft','url'=>'','published_at'=>$old['published_at']??date('c'),'updated_at'=>date('c')]);
  if($item['type']==='category')$item['posts']=$old['posts']??[];
  if($index>=0)$entries[$index]=$item;else $entries[]=$item;
 }
 unset($entries);json_write('icon_posts.json',$data);flock($lock,LOCK_UN);fclose($lock);api_ok($data);
}

if($action==='admin_save_home_branding'){
 require_role(['admin']);check_csrf($_POST['csrf']??'');$s=json_read('settings.json',[]);foreach(['site_name','tagline','logo','hotline','email'] as $key)if(isset($_POST[$key]))$s[$key]=trim((string)$_POST[$key]);$s['logo_custom_active']=!empty($s['logo'])?1:0;json_write('settings.json',$s);api_ok(['settings'=>$s]);
}
if($action==='admin_save_home_composer'){
 require_role(['admin']);check_csrf($_POST['csrf']??'');$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);require_once __DIR__.'/../home_layout.php';
 $raw=json_decode((string)($_POST['layout']??'[]'),true);if(!is_array($raw)||count($raw)>100)api_error('Bố cục không hợp lệ.');
 $allowed=tnm_home_base_order();foreach(($home['sections']??[]) as $section)$allowed[]='custom:'.$section['id'];$clean=[];$seen=[];
 foreach($raw as $row){$id=(string)($row['id']??'');if(!in_array($id,$allowed,true)||isset($seen[$id]))continue;$seen[$id]=true;$style=$row['style']??[];$safe=[];
 if(in_array($style['align']??'', ['left','center','right'],true))$safe['align']=$style['align'];foreach(['background','color'] as $k)if(preg_match('/^#[0-9a-f]{6}$/i',(string)($style[$k]??'')))$safe[$k]=$style[$k];if(isset($style['padding']))$safe['padding']=max(0,min(120,(int)$style['padding']));
 $clean[]=['id'=>$id,'active'=>in_array($id,['header','footer'],true)?true:(bool)($row['active']??true),'style'=>$safe];
 }$home['layout_v59']=$clean;json_write('home.json',$home);api_ok(['home'=>$home]);
}
if($action==='admin_home_data'){require_role(['admin']);api_ok(json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]));}
if($action==='admin_save_home_menu'){require_role(['admin']);$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);$id=trim($_POST['id']??'');$items=json_decode($_POST['items']??'[]',true);if(!is_array($items))$items=[];$menu=['id'=>$id?:uid('menu_'),'label'=>trim($_POST['label']??''),'type'=>trim($_POST['type']??'blog'),'active'=>($_POST['active']??'1')==='1','order'=>(int)($_POST['order']??10),'items'=>$items];if(!$menu['label'])api_error('Tên menu không được trống.');$found=false;foreach($home['menus'] as &$m)if(($m['id']??'')===$menu['id']){if(isset($m['blogs'])&&!isset($menu['blogs']))$menu['blogs']=$m['blogs'];$m=$menu;$found=true;break;}unset($m);if(!$found)$home['menus'][]=$menu;json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_delete_home_menu'){require_role(['admin']);$home=json_read('home.json');$id=(string)($_POST['id']??'');$home['menus']=array_values(array_filter($home['menus']??[],fn($m)=>($m['id']??'')!==$id));json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_save_home_slide'){require_role(['admin']);$home=json_read('home.json');$id=trim($_POST['id']??'');$slide=['id'=>$id?:uid('slide_'),'title'=>trim($_POST['title']??''),'text'=>trim($_POST['text']??''),'eyebrow'=>trim($_POST['eyebrow']??''),'button'=>trim($_POST['button']??'Khám phá'),'url'=>trim($_POST['url']??'#'),'image'=>trim($_POST['image']??''),'active'=>($_POST['active']??'1')==='1','order'=>(int)($_POST['order']??10)];if(!$slide['title'])api_error('Tiêu đề slide không được trống.');$owner=current_user();$orig=(string)($_FILES['image_file']['name']??'');$up=upload_file('image_file',['jpg','jpeg','png','webp'],tnm_media_owner_folder($owner).'/'.tnm_media_function_folder('home'));if($up){$slide['image']=$up;tnm_register_lesson_media($up,'home',$orig,$owner);}$found=false;foreach($home['slides'] as &$x)if(($x['id']??'')===$slide['id']){$slide['image']=$slide['image']!==''?$slide['image']:($x['image']??'');$x=$slide;$found=true;break;}if(!$found)$home['slides'][]=$slide;json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_delete_home_slide'){require_role(['admin']);$home=json_read('home.json');$id=(string)($_POST['id']??'');$home['slides']=array_values(array_filter($home['slides']??[],fn($x)=>($x['id']??'')!==$id));json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_save_home_layout'){require_role(['admin']);$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);$sections=json_decode($_POST['sections']??'[]',true);if(!is_array($sections))api_error('Dữ liệu bố cục không hợp lệ.');$clean=[];foreach($sections as $i=>$x){if(!is_array($x))continue;$type=in_array(($x['type']??'cards'),['cards','split','teacher','news','cta'],true)?$x['type']:'cards';$z=['id'=>trim((string)($x['id']??uid('section_'))),'type'=>$type,'eyebrow'=>trim((string)($x['eyebrow']??'')),'title'=>trim((string)($x['title']??'')),'text'=>trim((string)($x['text']??'')),'active'=>(bool)($x['active']??true),'order'=>(int)($x['order']??(($i+1)*10))];if(isset($x['cards'])&&is_array($x['cards']))$z['cards']=array_values($x['cards']);if(in_array($x['layout_kind']??'',['hero','icons','feature','cards'],true))$z['layout_kind']=$x['layout_kind'];if(isset($x['image']))$z['image']=trim((string)$x['image']);if(isset($x['button']))$z['button']=trim((string)$x['button']);if(isset($x['url']))$z['url']=trim((string)$x['url']);$clean[]=$z;}$home['sections']=$clean;
 $layouts=json_decode($_POST['layout_by_device']??'[]',true);if(is_array($layouts)){$safe=[];$knownIds=array_map(fn($x)=>(string)($x['id']??''),$clean);foreach(['desktop','tablet','mobile'] as $dev){$safe[$dev]=[];foreach(($layouts[$dev]??[]) as $row){if(!is_array($row))continue;$id=trim((string)($row['id']??''));if($id===''||!in_array($id,$knownIds,true))continue;$safe[$dev][]=['id'=>$id,'active'=>!isset($row['active'])?true:(bool)$row['active']];}}$home['section_layouts_v1']=$safe;}
 json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_save_home_section'){require_role(['admin']);$home=json_read('home.json');$id=trim($_POST['id']??'');$type=trim($_POST['type']??'cards');$section=['id'=>$id?:uid('section_'),'type'=>$type,'eyebrow'=>trim($_POST['eyebrow']??''),'title'=>trim($_POST['title']??''),'text'=>trim($_POST['text']??''),'active'=>($_POST['active']??'1')==='1','order'=>(int)($_POST['order']??10)];$cards=json_decode($_POST['cards']??'[]',true);if(is_array($cards)&&$cards)$section['cards']=$cards;if($type==='cta'){ $section['button']=trim($_POST['button']??'Bắt đầu');$section['url']=trim($_POST['url']??'register.php'); }if(isset($_POST['image']))$section['image']=trim((string)$_POST['image']);if(!$section['title'])api_error('Tiêu đề mục không được trống.');$found=false;foreach($home['sections'] as &$x)if(($x['id']??'')===$section['id']){$section['created_at']=$x['created_at']??date('c');foreach(['layout_kind','image'] as $key)if(isset($x[$key])&&!array_key_exists($key,$section))$section[$key]=$x[$key];$x=$section;$found=true;break;}unset($x);if(!$found){$section['created_at']=date('c');$home['sections'][]=$section;}if(isset($home['layout_v59'])){$matched=false;foreach($home['layout_v59'] as &$row)if(($row['id']??'')==='custom:'.$section['id']){$row['active']=$section['active'];$matched=true;}unset($row);if(!$matched)$home['layout_v59'][]=['id'=>'custom:'.$section['id'],'active'=>$section['active']];}
 if(!isset($home['section_layouts_v1'])||!is_array($home['section_layouts_v1']))$home['section_layouts_v1']=['desktop'=>[],'tablet'=>[],'mobile'=>[]];
 foreach(['desktop','tablet','mobile'] as $dev){
  if(!isset($home['section_layouts_v1'][$dev])||!is_array($home['section_layouts_v1'][$dev]))$home['section_layouts_v1'][$dev]=[];
  $seen=false;
  foreach($home['section_layouts_v1'][$dev] as &$row2)if(($row2['id']??'')===$section['id']){$row2['active']=$section['active'];$seen=true;break;}
  unset($row2);
  if(!$seen)$home['section_layouts_v1'][$dev][]=['id'=>$section['id'],'active'=>$section['active']];
 }
 json_write('home.json',$home);api_ok(['home'=>$home]);}
if($action==='admin_delete_home_section'){require_role(['admin']);$home=json_read('home.json');$id=(string)($_POST['id']??'');$home['sections']=array_values(array_filter($home['sections']??[],fn($x)=>($x['id']??'')!==$id));if(isset($home['layout_v59'])&&is_array($home['layout_v59']))$home['layout_v59']=array_values(array_filter($home['layout_v59'],fn($row)=>($row['id']??'')!=='custom:'.$id));if(isset($home['section_layouts_v1'])&&is_array($home['section_layouts_v1']))foreach(['desktop','tablet','mobile'] as $dev)if(isset($home['section_layouts_v1'][$dev])&&is_array($home['section_layouts_v1'][$dev]))$home['section_layouts_v1'][$dev]=array_values(array_filter($home['section_layouts_v1'][$dev],fn($row)=>($row['id']??'')!==$id));json_write('home.json',$home);api_ok(['home'=>$home]);}
api_error('API action không tồn tại.',404);
