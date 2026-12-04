<?php
// Machine pairing endpoint: no session authority; every write requires signed JSON.
require __DIR__.'/web.php';
header('Content-Type: application/json; charset=utf-8');
function connect_fail($code,$message){http_response_code($code);echo json_encode(['success'=>false,'message'=>$message]);exit;}
if($_SERVER['REQUEST_METHOD']!=='POST')connect_fail(405,'POST required');
if((int)($_SERVER['CONTENT_LENGTH']??0)>4096)connect_fail(413,'Payload too large');
$raw=file_get_contents('php://input',false,null,0,4097);
if(strlen($raw)>4096)connect_fail(413,'Payload too large');
$settings=json_read('omr_engine_settings.json',[]);
$key=(string)($settings['pairing_key']??'');
$sig=(string)($_SERVER['HTTP_X_OMR_SIGNATURE']??'');
if(strlen($key)<48 || !hash_equals(hash_hmac('sha256',$raw,$key),$sig))connect_fail(403,'Invalid pairing');
$data=json_decode($raw,true);
$stamp=(int)($data['timestamp']??0);
if(abs(time()-$stamp)>300 || $stamp<=(int)($settings['last_pairing_timestamp']??0))connect_fail(409,'Expired or replayed request');
$url=(string)($data['api_url']??'');
$parts=parse_url($url);
$host=strtolower($parts['host']??'');
// Auto-registration deliberately accepts only Quick Tunnel hostnames.
// Fixed hostnames are set by the admin's authenticated form.
if(!filter_var($url,FILTER_VALIDATE_URL) || ($parts['scheme']??'')!=='https'
 || !preg_match('/^[a-z0-9-]+\.trycloudflare\.com$/D',$host)
 || isset($parts['user']) || isset($parts['pass']) || isset($parts['port'])
 || isset($parts['fragment']) || ($parts['path']??'')!=='/omr')connect_fail(400,'Only Quick Tunnel OMR URLs may auto-register');
parse_str($parts['query']??'',$query);
if(!preg_match('/^[a-f0-9]{32,128}$/D',(string)($query['token']??'')))connect_fail(400,'Invalid token');
$settings['api_url']=$url;
$settings['last_pairing_timestamp']=$stamp;
$settings['updated_at']=date('c');
json_write('omr_engine_settings.json',$settings);
echo json_encode(['success'=>true]);
