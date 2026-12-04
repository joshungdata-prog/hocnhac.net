<?php
require __DIR__.'/api/config.php';

require_once __DIR__.'/media-stream.php';

$u=current_user();if(!$u||!user_is_active($u))tnm_media_deny('Bạn cần đăng nhập để mở học liệu.',401);
$lessonId=(string)($_GET['lesson']??'');$courseId=(string)($_GET['course']??'');$field=(string)($_GET['field']??'');
$slot=(string)($_GET['slot']??'');$asset=$slot!==''?($_SESSION['tnm_playback_assets'][$slot]??null):null;
$allowedFields=['xml','sample','backing','pdf','video'];if($slot===''&&!in_array($field,$allowedFields,true))tnm_media_deny('Loại học liệu không hợp lệ.',400);
$lesson=lesson_by_id($lessonId);if(!$lesson)tnm_media_deny('Bài học không tồn tại.',404);$ids=lesson_course_ids_safe($lesson);
if($courseId===''||!in_array($courseId,$ids,true))$courseId=(string)($lesson['course_id']??($ids[0]??''));$course=course_by_id($courseId);if(!$course||!in_array($courseId,$ids,true))tnm_media_deny('Giáo trình không hợp lệ.',404);
$active=tnm_lesson_access_course($u,$lesson,$courseId);if(!$active)tnm_media_deny();
if($slot!==''&&(!$asset||($asset['lesson']??'')!==$lessonId||!tnm_lesson_contains_media($lesson,$asset['source']??'')))tnm_media_deny();
$source=trim((string)($slot!==''?$asset['source']:($lesson[$field]??'')));if($source==='')tnm_media_deny('Học liệu chưa được gắn vào bài học.',404);
if(session_status()===PHP_SESSION_ACTIVE)session_write_close();
$driveId=tnm_drive_id_from_url($source);if($driveId!=='')tnm_stream_drive_inline($driveId);
if(preg_match('~^https?://~i',$source)&&!tnm_local_media_file($source))tnm_media_deny('Nguồn học liệu ngoài không hỗ trợ truyền bảo vệ.',403);
$file=tnm_local_media_file($source);if(!$file)tnm_media_deny('Không tìm thấy học liệu.',404);
tnm_stream_local_inline($file);
