<?php
require __DIR__.'/api/config.php';

function preview_deny($msg='Không thể mở bản xem thử.',$code=403){http_response_code($code);header('Content-Type: text/plain; charset=utf-8');exit($msg);} 
function preview_fetch_source($src){
  $src=trim((string)$src); if($src==='') return '';
  if(preg_match('~^https?://~i',$src)){
    if(!function_exists('curl_init')) return '';
    $ch=curl_init($src); curl_setopt_array($ch,[CURLOPT_FOLLOWLOCATION=>true,CURLOPT_MAXREDIRS=>5,CURLOPT_CONNECTTIMEOUT=>6,CURLOPT_TIMEOUT=>12,CURLOPT_RETURNTRANSFER=>true,CURLOPT_USERAGENT=>'HocNhac Preview']);
    $body=curl_exec($ch); $code=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE); curl_close($ch); return ($code>=200&&$code<300&&is_string($body))?$body:'';
  }
  $rel=ltrim(str_replace('\\','/',$src),'/'); if(strpos($rel,'uploads/')!==0) return '';
  $root=realpath(UPLOAD_DIR); $file=realpath(__DIR__.'/'.$rel); if(!$root||!$file||!is_file($file)||strpos($file,$root.DIRECTORY_SEPARATOR)!==0) return '';
  return (string)file_get_contents($file);
}
$lessonId=(string)($_GET['lesson']??''); $lesson=lesson_by_id($lessonId); if(!$lesson) preview_deny('Bài học không tồn tại.',404);
if(($lesson['access_type']??'')!=='free'||empty($lesson['guest_preview'])||!tnm_lesson_is_student_ready($lesson)) preview_deny('Bài học này không mở xem thử.',403);
$previewStart=max(1,min(999,(int)($lesson['preview_start_measure']??1))); $previewEnd=max($previewStart,min(999,(int)($lesson['preview_end_measure']??($lesson['preview_measures']??8)))); $xml=preview_fetch_source($lesson['xml']??''); if($xml==='') preview_deny('Bài học chưa có MusicXML xem thử.',404);
libxml_use_internal_errors(true); $dom=new DOMDocument(); if(!$dom->loadXML($xml,LIBXML_NONET|LIBXML_NOBLANKS)) preview_deny('MusicXML không hợp lệ.',422);
$root=$dom->documentElement; if(!$root) preview_deny('MusicXML không hợp lệ.',422);
function preview_slice_measures(DOMDocument $dom, DOMElement $parent, int $start, int $end){
  $measures=[]; foreach(iterator_to_array($parent->childNodes) as $ch) if($ch instanceof DOMElement&&$ch->localName==='measure') $measures[]=$ch;
  if(!$measures) return;
  $startIndex=max(0,$start-1); $endIndex=min(count($measures)-1,$end-1);
  if($startIndex>$endIndex||$startIndex>=count($measures)){ while($parent->firstChild)$parent->removeChild($parent->firstChild); return; }
  $firstKept=$measures[$startIndex];
  if($startIndex>0){
    // MusicXML attributes (divisions/key/time/staves/clef...) persist across measures.
    // Because earlier measures are removed, prepend the latest previous attributes;
    // any attributes already present in the first kept measure remain after it and override correctly.
    $lastAttributes=null;
    for($i=$startIndex-1;$i>=0&&!$lastAttributes;$i--) foreach(iterator_to_array($measures[$i]->childNodes) as $ch) if($ch instanceof DOMElement&&$ch->localName==='attributes'){ $lastAttributes=$ch; break; }
    if($lastAttributes){ $clone=$dom->importNode($lastAttributes,true); $firstKept->insertBefore($clone,$firstKept->firstChild); }
  }
  for($i=count($measures)-1;$i>=0;$i--) if($i<$startIndex||$i>$endIndex) $parent->removeChild($measures[$i]);
}
if($root->localName==='score-partwise'){
  foreach(iterator_to_array($dom->getElementsByTagName('part')) as $part) if($part instanceof DOMElement) preview_slice_measures($dom,$part,$previewStart,$previewEnd);
}elseif($root->localName==='score-timewise'){
  preview_slice_measures($dom,$root,$previewStart,$previewEnd);
}else preview_deny('Định dạng MusicXML chưa hỗ trợ.',422);
header('Content-Type: application/vnd.recordare.musicxml+xml; charset=utf-8'); header('Cache-Control: public, max-age=300'); header('X-Robots-Tag: noindex, nofollow, noarchive'); echo $dom->saveXML();
