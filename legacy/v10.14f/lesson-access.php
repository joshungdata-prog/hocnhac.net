<?php
// Shared permission check for lesson entry, API and media. No access is inferred from a URL.
function tnm_lesson_access_course($u,$lesson,$requested=''){
 if(!$u||!user_is_active($u)||!is_array($lesson))return null;
 $ids=lesson_course_ids_safe($lesson);$order=array_values(array_unique(array_merge(in_array($requested,$ids,true)?[$requested]:[],$ids)));
 $role=(string)($u['role']??'');$granted=array_column(courses_for_user($u),'id');
 foreach($order as $id){$course=course_by_id($id);if(!$course)continue;
  $ok=$role==='admin'||can_edit_course($u,$course)||in_array($id,$granted,true);
  if($role==='teacher'){$en=enrollment_for($u['id'],$id);$legacyFull=$en&&($en['share_scope']??'all')==='all'&&in_array($id,$granted,true);$ok=can_edit_course($u,$course)||tnm_teacher_lesson_granted($u['id'],$lesson)||$legacyFull;}
  if($role==='student'){$ok=$ok||tnm_lesson_is_free_ready($lesson);if($ok&&!student_lesson_allowed($u['id'],$id,$lesson))$ok=false;}
  if($ok)return $course;
 }return null;
}
function tnm_lesson_return_url($value){
 $value=(string)$value;if(preg_match('/[\\\\\r\n]/',$value))return 'index.php';$p=parse_url($value);
 if($p===false||isset($p['scheme'])||isset($p['host']))return 'index.php';
 $path=ltrim((string)($p['path']??''),'/');if(!in_array($path,['index.php','thu-vien.php','blog.php'],true))return 'index.php';
 return $path.(isset($p['query'])?'?'.$p['query']:'').(isset($p['fragment'])?'#'.$p['fragment']:'');
}
function tnm_playback_media_url($source,$lesson,$courseId){
 $source=trim((string)$source);if($source==='')return '';
 $local=tnm_local_media_file($source)!==null;
 $drive=(bool)preg_match('~^https?://(?:drive\.google\.com|drive\.usercontent\.google\.com)/~i',$source);
 if(!$local&&!$drive)return $source;
 // API read actions may release their session lock. Reopen before creating a playback asset.
 if(session_status()!==PHP_SESSION_ACTIVE&&!session_start())throw new RuntimeException('Không lưu được phiên học liệu. Vui lòng đăng nhập lại.');
 $token=hash_hmac('sha256',(string)$lesson['id']."\n".$source,session_id());
 $_SESSION['tnm_playback_assets'][$token]=['lesson'=>(string)$lesson['id'],'source'=>$source];
 return '/lesson_media.php?lesson='.rawurlencode($lesson['id']).'&course='.rawurlencode($courseId).'&slot='.$token.'&v=926';
}
function tnm_protect_playback_lesson($lesson,$courseId){
 $original=$lesson;foreach(['xml','sample','backing','pdf','video'] as $field)$lesson[$field]=tnm_playback_media_url($lesson[$field]??'',$original,$courseId);$lesson['xml_source']='';
 $walk=function($value)use(&$walk,$original,$courseId){if(!is_array($value))return $value;foreach($value as $key=>$item){if(is_array($item))$value[$key]=$walk($item);elseif(is_string($item)&&in_array((string)$key,['xml','beat','backing','sample','audio','video','pdf','vocal','melody'],true))$value[$key]=tnm_playback_media_url($item,$original,$courseId);}return $value;};
 foreach($lesson['modules']??[] as $i=>$module){if(is_string($module['content']??null)){$content=json_decode($module['content'],true);if(is_array($content))$lesson['modules'][$i]['content']=json_encode($walk($content),JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);}elseif(is_array($module['content']??null))$lesson['modules'][$i]['content']=$walk($module['content']);}
 return $lesson;
}
function tnm_lesson_contains_media($value,$source){
 if(is_array($value)){foreach($value as $item)if(tnm_lesson_contains_media($item,$source))return true;return false;}
 if(!is_string($value))return false;if($value===$source)return true;
 $parsed=json_decode($value,true);return is_array($parsed)&&tnm_lesson_contains_media($parsed,$source);
}
// Canonical local asset resolver: supports saved same-site URLs and encoded Vietnamese filenames.
function tnm_local_media_file($source){
 $source=trim((string)$source);$url=parse_url($source);if($url===false)return null;
 if(isset($url['host'])){$hosts=[strtolower(preg_replace('/:\d+$/','',$_SERVER['HTTP_HOST']??''))];if(defined('TNM_PRIMARY_HOST'))$hosts[]=strtolower(TNM_PRIMARY_HOST);if(defined('TNM_LEGACY_HOST'))$hosts[]=strtolower(TNM_LEGACY_HOST);if(!in_array(preg_replace('/^www\./','',strtolower($url['host'])),array_map(function($h){return preg_replace('/^www\./','',$h);},$hosts),true))return null;}
 $path=ltrim(rawurldecode(str_replace('\\','/',(string)($url['path']??''))),'/');if(strpos($path,'./')===0)$path=substr($path,2);if(strpos($path,'uploads/')!==0||strpos($path,"\0")!==false)return null;
 $root=realpath(UPLOAD_DIR);$file=realpath(__DIR__.'/'.$path);return $root&&$file&&is_file($file)&&strpos($file,$root.DIRECTORY_SEPARATOR)===0?$file:null;
}
