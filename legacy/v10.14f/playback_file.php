<?php
require __DIR__.'/api/config.php';require_once __DIR__.'/media-stream.php';
$u=current_user();if(!$u||!user_is_active($u))tnm_media_deny('Bạn cần đăng nhập để mở học liệu.',401);
$source=isset($_GET['file'])?'uploads/'.ltrim((string)$_GET['file'],'/'):(string)(parse_url($_SERVER['REQUEST_URI']??'',PHP_URL_PATH)??'');
$file=tnm_local_media_file($source);if(!$file)tnm_media_deny('Không tìm thấy học liệu.',404);
$matches=function($value)use(&$matches,$file){if(is_array($value)){foreach($value as $v)if($matches($v))return true;return false;}if(!is_string($value))return false;$json=json_decode($value,true);if(is_array($json)&&$matches($json))return true;return tnm_local_media_file($value)===$file;};
$ok=($u['role']??'')==='admin';
if(!$ok&&($u['role']??'')==='teacher')foreach(json_read('media.json',[]) as $asset)if(($asset['owner_id']??'')===$u['id']&&$matches($asset['url']??'')){$ok=true;break;}
if(!$ok)foreach(json_read('lessons.json') as $lesson)if($matches($lesson)&&tnm_lesson_access_course($u,$lesson)){$ok=true;break;}
if(!$ok)tnm_media_deny();if(session_status()===PHP_SESSION_ACTIVE)session_write_close();tnm_stream_local_inline($file);
