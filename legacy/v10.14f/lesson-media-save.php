<?php
function tnm_media_edit_source($value,$old,$changed,$lessonId){
 if(!$changed)return $old;$value=trim((string)$value);if($value==='')return '';
 $p=parse_url($value);$base=basename((string)($p['path']??''));
 if($base==='lesson_media.php'){
  parse_str((string)($p['query']??''),$q);$slot=(string)($q['slot']??'');$asset=$_SESSION['tnm_playback_assets'][$slot]??null;
  if($asset&&($asset['lesson']??'')===$lessonId)$value=(string)$asset['source'];
  elseif($old!==''&&basename((string)parse_url($old,PHP_URL_PATH))!=='lesson_media.php')return $old;
  else api_error('Liên kết phát tạm không thể lưu làm file gốc. Hãy chọn lại file từ Thư viện Media.',422);
 }
 if(preg_match('~^(?:\.\./)+uploads/~',$value))$value=preg_replace('~^(?:\.\./)+~','',$value);
 $file=tnm_local_media_file($value);
 // Keep URL escaping (for example %23 or %20), rather than serializing a decoded disk path.
 if($file){$path=ltrim((string)parse_url($value,PHP_URL_PATH),'/');return strpos($path,'./')===0?substr($path,2):$path;}
 $path=ltrim((string)(parse_url($value,PHP_URL_PATH)??''),'/');if(strpos($path,'uploads/')===0)api_error('Không tìm thấy file media vừa chọn. File cũ chưa bị thay đổi.',422);
 return $value;
}
function tnm_preserve_lesson_media($item,$old,$changes=null){
 if(!$old)$old=[];$id=(string)($item['id']??'');
 $changed=function($path,$value,$prior)use($changes){return is_array($changes)?in_array($path,$changes,true):($value!==null&&trim((string)$value)!==''&&(string)$value!==(string)$prior);};
 foreach(['xml','sample','backing','pdf','video'] as $k){$prior=(string)($old[$k]??'');$value=$item[$k]??null;$item[$k]=tnm_media_edit_source($value,$prior,$changed($k,$value,$prior),$id);}
 $oldMap=[];foreach($old['modules']??[] as $m)$oldMap[$m['key']??'']=$m;
 foreach($item['modules']??[] as $i=>$m){$key=(string)($m['key']??'');$raw=$m['content']??'';$cfg=is_array($raw)?$raw:json_decode((string)$raw,true);$before=$oldMap[$key]['content']??'';$prior=is_array($before)?$before:json_decode((string)$before,true);if(!is_array($cfg)){if(($raw===''||$raw===null)&&is_array($prior))$cfg=$prior;else continue;}if(!is_array($prior))$prior=[];
  foreach(['xml','beat','sample','backing','pdf','video','audio','vocal','melody'] as $field){if(!array_key_exists($field,$cfg)&&!array_key_exists($field,$prior))continue;$was=(string)($prior[$field]??'');$value=$cfg[$field]??null;$cfg[$field]=tnm_media_edit_source($value,$was,$changed('module:'.$key.':'.$field,$value,$was),$id);}
  $item['modules'][$i]['content']=is_array($raw)?$cfg:json_encode($cfg,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
 }return $item;
}
