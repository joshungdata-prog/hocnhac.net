<?php require_once __DIR__.'/api/config.php';
if(!headers_sent()){header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');header('Pragma: no-cache');header('Expires: 0');}
function h($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function web_user(){return current_user();}
function web_require($roles=[]){$u=current_user();if(!$u){header('Location: /login.php');exit;}$role=(string)($u['role']??'');$approval=strtolower(trim((string)($u['approval_status']??'')));if(in_array($role,['student','teacher'],true)&&$approval!=='approved'){unset($_SESSION['hocnhac_user']);header('Location: /login.php?pending=1');exit;}if(!user_is_active($u)){unset($_SESSION['hocnhac_user']);header('Location: /login.php?inactive=1');exit;}if($roles&&!in_array($u['role'],$roles,true)){http_response_code(403);exit('Không có quyền truy cập.');}return $u;}
function api_post($action,$data=[]){$data['action']=$action;$data['csrf']=csrf();$ch=curl_init('http://127.0.0.1');}
