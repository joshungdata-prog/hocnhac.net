<?php
require __DIR__.'/web.php';
require __DIR__.'/catalog-lib.php';
$catalogNodes=tnm_catalog_nodes();
$catalogLinks=json_read('catalog_links.json',[]);
$catalogPrefs=json_read('catalog_config.json',[]);$showUncategorized=($catalogPrefs['show_uncategorized']??true)!==false;$catalogOrder=json_read('catalog_order.json',[]);if(!is_array($catalogOrder))$catalogOrder=[];
$settings=json_read('settings.json',[]);
$home=json_read('home.json',['menus'=>[],'slides'=>[]]);
$siteName=trim((string)($settings['site_name']??'Học Nhạc'));
$tagline=trim((string)($settings['tagline']??'Nền tảng học âm nhạc hiện đại · Thành Nam Music'));
$logo=!empty($settings['logo_custom_active'])?trim((string)($settings['logo']??'')):'assets/logo-hocnhac-icon-v110.png';
if($logo==='')$logo='assets/logo-hocnhac-icon-v110.png';
$footerTagline=trim((string)($home['footer_tagline']??'Học nhạc: Dạy & Học cùng phát triển trên một nền tảng tốt'));
$menus=array_values(array_filter($home['menus']??[],fn($m)=>($m['active']??true)));
usort($menus,fn($a,$b)=>(int)($a['order']??0)<=>(int)($b['order']??0));
$footerSupport=['Hướng dẫn học'=>'index.php#bai-hoc','Đăng ký học thử'=>'register.php','Đăng nhập'=>'login.php','Liên hệ hỗ trợ'=>($settings['email']??'')?('mailto:'.$settings['email']):'index.php'];
$footerPolicy=['Điều khoản sử dụng'=>'index.php','Chính sách bảo mật'=>'index.php','Chính sách học phí'=>'blog.php','Quyền riêng tư'=>'index.php'];
if(isset($home['footer_support_links'])&&is_array($home['footer_support_links']))$footerSupport=$home['footer_support_links'];
if(isset($home['footer_policy_links'])&&is_array($home['footer_policy_links']))$footerPolicy=$home['footer_policy_links'];
function href0($url){return trim((string)$url)!==''?$url:'#';}
function home_menu_items($m){if(!empty($m['blogs'])&&is_array($m['blogs']))return array_values(array_filter($m['blogs'],fn($b)=>($b['active']??true)));return array_values(array_filter($m['items']??[],fn($it)=>($it['status']??'published')!=='draft'));}
function home_post_url($m,$it){if(!empty($m['blogs'])&&is_array($m['blogs']))return 'blog.php?menu='.urlencode($m['id']??'').'&blog='.urlencode($it['id']??'');$custom=trim((string)($it['url']??''));return ($custom!==''&&substr($custom,0,1)!=='#')?$custom:('blog.php?menu='.urlencode($m['id']??'').'&post='.urlencode($it['id']??''));}
function home_plain($text,$limit=82){$s=trim(preg_replace('/\s+/u',' ',strip_tags((string)$text)));return function_exists('mb_substr')?mb_substr($s,0,$limit,'UTF-8'):substr($s,0,$limit);}
$u=current_user();

// Library reads the same authoritative files as Admin. Normalize old keyed/wrapped JSON too.
function tnm_library_records($name,$keys){
 $records=json_read($name,[]);
 if(!is_array($records))return [];
 foreach($keys as $key){if(isset($records[$key])&&is_array($records[$key])){$records=$records[$key];break;}}
 $out=[];
 foreach($records as $key=>$record){
  if(!is_array($record))continue;
  if(!isset($record['id'])&&is_string($key)&&$key!=='')$record['id']=$key;
  $out[]=$record;
 }
 return $out;
}
$lessons=tnm_library_records('lessons.json',['lessons','items','data','records']);
$courses=tnm_library_records('courses.json',['courses','items','data','records']);
$user=current_user();
function cat_e($s){return htmlspecialchars((string)$s,ENT_QUOTES,'UTF-8');}
function cat_list($v){if(is_array($v))return array_values(array_filter(array_map('strval',$v)));return preg_split('/\s*[,;|]\s*/u',trim((string)$v),-1,PREG_SPLIT_NO_EMPTY)?:[];}
$catalogById=[];
foreach($catalogNodes as $node)if(isset($node['id']))$catalogById[(string)$node['id']]=$node;
// Preserve every hierarchy level, including children added by admins.
$tree=[];
$visibleIds=[];
foreach($catalogNodes as $node){
 $id=(string)($node['id']??'');if($id===''||!empty($node['hidden']))continue;
 $path=[];$seen=[];$cur=$node;
 while($cur){$cid=(string)($cur['id']??'');if(isset($seen[$cid])||!empty($cur['hidden'])){$path=[];break;}
  $seen[$cid]=true;array_unshift($path,$cid);$parent=(string)($cur['parent']??'');
  if($parent!==''&&!isset($catalogById[$parent])){$path=[];break;}
  $cur=$parent===''?null:$catalogById[$parent];
 }
 if(!$path)continue;
 $visibleIds[$id]=$path;
 $tree[]=['id'=>$id,'parent'=>(string)($node['parent']??''),'name'=>(string)($node['name']??''),'depth'=>count($path)-1,'root'=>$path[0]];
}
$catalogNodeRank=[];foreach($catalogNodes as $i=>$node)$catalogNodeRank[(string)($node['id']??'')]=sprintf('%06d',$i);
$courseMap=[];foreach($courses as $course)if(isset($course['id']))$courseMap[(string)$course['id']]=$course;
$monDefs=['ken'=>['Kèn đồng','Brass · Hòa tấu','Luyện kèn, đọc nhạc và hòa tấu cùng nhau.','#c78500','#f7d44c'],
 'trong'=>['Trống','Drum · Beat & sheet','Học trống qua beat, sheet drum và nhịp mẫu.','#d62839','#ff7b7b'],
 'piano'=>['Piano','Từ cơ bản đến nâng cao','Luyện piano cùng beat đồng hành và bản nhạc tương tác.','#0b57d0','#00a2ff'],
 'keyboard'=>['Keyboard','Đệm hát · Thánh ca','Học đệm hát với beat và giọng hát mẫu.','#6a1bd1','#c471ed'],
 'band'=>['Band Studio','Tổng phổ · Backing track','Tổng phổ cho ban nhạc, tự tạo trống, bass và backing track.','#e8541f','#ffb347'],
 'xuongam'=>['Xướng âm','Solfège · Tai nghe','Rèn tai nghe, đọc cao độ và tiết tấu từng bước.','#0a8f84','#43e0c2']];
$monKey=(string)($_GET['mon']??'');if(!isset($monDefs[$monKey]))$monKey='';
$monDef=$monKey!==''?$monDefs[$monKey]:null;
function tnm_mon_art($k){foreach(['webp','jpg','png','svg'] as $e){if(is_file(__DIR__.'/assets/mon/'.$k.'.'.$e))return 'assets/mon/'.$k.'.'.$e.'?v='.substr(md5_file(__DIR__.'/assets/mon/'.$k.'.'.$e),0,8);}return '';}
function tnm_mon_tags($lesson,$courseIds,$courseMap){
 $t=[];$mods=is_array($lesson['modules']??null)?$lesson['modules']:[];
 foreach($mods as $k=>$m){if(!is_array($m)||empty($m['enabled']))continue;$key=(string)($m['key']??$k);
  if($key==='brass')$t['ken']=1;elseif($key==='drum')$t['trong']=1;elseif($key==='solfege')$t['xuongam']=1;elseif($key==='band')$t['band']=1;}
 foreach($courseIds as $cid){$c=$courseMap[$cid]??null;if(!$c)continue;$s=function_exists('mb_strtolower')?mb_strtolower((string)($c['instrument']??'').' '.(string)($c['name']??''),'UTF-8'):strtolower((string)($c['instrument']??'').' '.(string)($c['name']??''));
  if(preg_match('/brass|kèn|trumpet|sax|clarinet|trombone/u',$s))$t['ken']=1;
  if(preg_match('/drum|trống/u',$s))$t['trong']=1;
  if(preg_match('/piano/u',$s))$t['piano']=1;
  if(preg_match('/keyboard|đệm hát|organ/u',$s))$t['keyboard']=1;
  if(preg_match('/xướng|solfe|(^|\s)xa(\s|$)/u',$s))$t['xuongam']=1;
  if(preg_match('/band/u',$s))$t['band']=1;}
 return array_keys($t);
}
$items=[];
foreach($lessons as $lesson){
 if(!is_array($lesson))continue;
 $id=(string)($lesson['id']??'');$title=trim((string)($lesson['title']??''));if($title==='')$title=trim((string)($lesson['name']??$lesson['lesson_name']??$lesson['label']??''));
 if($id===''||$title==='')continue;
 $courseIds=lesson_course_ids_safe($lesson);
 $courseNames=[];foreach($courseIds as $cid)if(isset($courseMap[$cid]))$courseNames[]=(string)($courseMap[$cid]['name']??$courseMap[$cid]['title']??'');
 $free=($lesson['access_type']??'')==='free';
 $url='login.php';$locked=false;
 if($user){
  $role=(string)($user['role']??'');
  $courseId=(string)($courseIds[0]??'');
  if($role==='student'){
   $accessible=[];foreach(classroom_courses_for_user($user) as $course){$cid=(string)($course['id']??'');if($cid!=='')$accessible[$cid]=true;}
   $matched='';foreach($courseIds as $cid)if(isset($accessible[$cid])){$matched=$cid;break;}
   if($free){$courseId=$matched!==''?$matched:TNM_FREE_LESSONS_COURSE_ID;}
   elseif($matched!==''){$courseId=$matched;}
   else{$locked=true;$url='learn.php';}
  }
  if(!$locked){$actual=tnm_lesson_access_course($user,$lesson,$courseId);if(!$actual)$locked=true;else $courseId=(string)$actual['id'];$url='learn.php?course='.rawurlencode($courseId).'&lesson='.rawurlencode($id);
   $url.='&direct=1&return='.rawurlencode($_SERVER['REQUEST_URI']??'thu-vien.php');if($role!=='student')$url.='&preview=1';}
 }elseif($free&&!empty($lesson['guest_preview'])&&tnm_lesson_is_student_ready($lesson)){
  $url='preview_lesson.php?lesson='.rawurlencode($id);
 }elseif($free){$url='learn.php?lesson='.rawurlencode($id).'&direct=1&return='.rawurlencode($_SERVER['REQUEST_URI']??'thu-vien.php');
 }
 $base=['id'=>$id,'title'=>$title,'author'=>(string)($lesson['catalog_author']??$lesson['composer']??$lesson['author']??''),
  'singer'=>(string)($lesson['catalog_singer']??$lesson['singer']??''),'purpose'=>(string)($lesson['catalog_purpose']??$lesson['liturgical_use']??''),
  'free'=>$free,'mon'=>tnm_mon_tags($lesson,$courseIds,$courseMap),'course'=>implode(', ',$courseNames),'url'=>$url,'locked'=>$locked,
  'created_at'=>(string)($lesson['created_at']??$lesson['createdAt']??$lesson['created']??$lesson['date_created']??$lesson['published_at']??$lesson['date']??''),
  'updated_at'=>(string)($lesson['updated_at']??$lesson['updatedAt']??$lesson['modified_at']??'')];
 $assigned=$catalogLinks[$id]??[];if(!is_array($assigned))$assigned=[];
 $valid=[];
 foreach($assigned as $nodeId){$nodeId=(string)$nodeId;if(!isset($visibleIds[$nodeId]))continue;$valid[$nodeId]=true;}
 if(!$valid){if(!$showUncategorized)continue;$items[]=array_merge($base,['cat'=>'Chưa phân loại','sub'=>'','node'=>'uncategorized','ancestors'=>['uncategorized']]);continue;}
 foreach(array_keys($valid) as $nodeId){$path=$visibleIds[$nodeId];$names=array_map(fn($nid)=>(string)$catalogById[$nid]['name'],$path);
  $rank=array_search($id,(array)($catalogOrder[$nodeId]??[]),true);$pathRank=implode('.',array_map(fn($nid)=>$catalogNodeRank[$nid]??'999999',$path));
  $items[]=array_merge($base,['cat'=>$names[0],'sub'=>end($names),'node'=>$nodeId,'ancestors'=>$path,'admin_sort'=>$pathRank.'-'.sprintf('%08d',$rank===false?900000:($rank+1))]);}
}
$uniqueIds=[];foreach($items as $it)$uniqueIds[$it['id']]=true;
?><!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title><?=$monDef?cat_e($monDef[0]).' · Thư viện':'Thư viện bài học'?> | <?=cat_e($siteName)?></title><link rel="stylesheet" href="assets/catalog-home-shell.css?v=2"><style>
/* Dedicated catalog view: parent folders use a subtle shared palette. */
body{background:#f4f7fa;color:#25394a}
.catalog-page{width:min(1240px,calc(100% - 40px));margin:24px auto 42px}
.catalog-search{width:100%;background:#fff;border:1px solid #dce5ee;padding:13px 16px;border-radius:10px;font:inherit;margin-bottom:15px}
.catalog-layout{display:grid;grid-template-columns:minmax(245px,295px) minmax(0,1fr);gap:18px;align-items:start}
.catalog-panel{border:1px solid #e1e8f0;border-radius:12px;background:#fff;padding:17px;min-width:0}
.catalog-panel-title{font-size:14px;font-weight:800;margin:0 0 12px}
.catalog-tree{overflow:visible;padding-right:3px}
.catalog-node{width:100%;text-align:left;border:0;background:transparent;border-radius:8px;padding:8px 9px 8px calc(8px + min(var(--depth),6)*13px);font:inherit;font-size:var(--font-size,14px);font-weight:var(--font-weight,500);line-height:1.4;color:var(--node-color,#335069);cursor:pointer;display:block;transition:background-color .15s}
.catalog-node:hover{background:var(--node-hover,#eef3f8)}
.catalog-node.active{background:var(--node-active,#e6eff7);color:var(--node-active-text,#1b517a);box-shadow:inset 3px 0 0 var(--node-accent,#4877a3)}
.catalog-node[data-depth="0"]{--font-size:14px;--font-weight:750;margin-top:9px;margin-bottom:3px}
.catalog-node[data-depth="1"]{--font-size:13px;--font-weight:650}
.catalog-node[data-depth="2"]{--font-size:12.5px;--font-weight:600}
.catalog-node[data-depth="3"]{--font-size:12px;--font-weight:550}
.catalog-node[data-depth="4"],.catalog-node[data-depth="5"]{--font-size:11.5px;--font-weight:500}
.catalog-node[data-depth="0"]:first-child{margin-top:0}
.catalog-node .branch{display:inline-block;min-width:15px;opacity:.65;font-size:11px}
.catalog-node.uncategorized{border-top:1px solid #e4eaf0;margin-top:12px;border-radius:0;font-weight:700}
.catalog-mainhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.catalog-mainhead strong{font-size:17px}.catalog-muted{font-size:13px;color:#78899b}
.catalog-filters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px;align-items:center}
.catalog-filters select{border:1px solid #dce5ec;border-radius:8px;padding:9px;font:inherit;background:white;min-width:0;max-width:100%;font-size:12px}
.catalog-list{border-top:1px solid #e6edf3}
.catalog-lesson{display:block;color:#2d4861;text-decoration:none;padding:11px 10px;border-bottom:1px solid #eaf0f4;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.catalog-lesson:nth-child(even){background:#fafcfe}
.catalog-lesson:hover{background:#edf5fc;color:#1468a6}
.catalog-warning{font-size:13px;line-height:1.5;color:#855b16;background:#fff8e9;border:1px solid #f3dfb6;padding:12px;border-radius:8px;margin:12px 0}.catalog-empty{display:none;text-align:center;color:#748699;padding:35px 10px}
.catalog-more{display:block;margin:18px auto 0;padding:10px 22px;background:white;color:#235a7d;border:1px solid #dce5ed;border-radius:9px;cursor:pointer;font-weight:700}
.catalog-sort-label{font-size:12px;color:#687e90;font-weight:650}.catalog-node-count{font-size:11px;font-weight:500;opacity:.8}.catalog-page-nav{display:flex;align-items:center;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap}.catalog-page-nav button{background:#fff;border:1px solid #dce5ed;border-radius:7px;padding:7px 13px;cursor:pointer;color:#265f89}.catalog-page-nav button:disabled{opacity:.35;cursor:default}.catalog-page-nav span{font-size:13px;color:#647b90}.catalog-page-nav[hidden]{display:none!important}.catalog-filters .catalog-sort{margin-left:auto}
@media(max-width:980px){header .topbar{height:auto;grid-template-columns:1fr;gap:5px;padding:12px 0}header .nav{flex-wrap:wrap;justify-content:flex-start}header .auth{justify-content:flex-start}.catalog-layout{grid-template-columns:minmax(210px,265px) minmax(0,1fr)}}
@media(max-width:720px){.catalog-page{width:calc(100% - 24px);margin:15px auto 28px}.catalog-layout{grid-template-columns:1fr}.catalog-tree{overflow:visible}.catalog-panel{padding:13px}}

/* Chế độ bộ môn (thu-vien.php?mon=...) */
.mon-hero{position:relative;color:#fff;background:linear-gradient(135deg,var(--mc),var(--mc2));overflow:hidden}
.mon-hero::before{content:"";position:absolute;inset:0;background:var(--art,none) right center/auto 100% no-repeat;opacity:.95}
.mon-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.34),rgba(0,0,0,0) 62%)}
.mon-hero-in{position:relative;z-index:1;width:min(1240px,calc(100% - 40px));margin:auto;padding:38px 0 46px;min-height:230px;display:flex;align-items:center}
.mon-hero-copy{max-width:560px}
.mon-hero small{display:block;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.9;font-size:12px}
.mon-hero h1{margin:6px 0 8px;font-size:clamp(34px,6vw,58px);line-height:1.05;text-shadow:0 4px 22px rgba(0,0,0,.28)}
.mon-hero p{margin:0 0 18px;font-size:16px;line-height:1.55;opacity:.96;max-width:480px}
.mon-back{display:inline-block;margin-bottom:12px;padding:5px 12px;border-radius:99px;background:rgba(255,255,255,.2);color:#fff;font-size:13px;font-weight:600}
.mon-chips{display:flex;gap:8px;flex-wrap:wrap}
.mon-chips a{padding:7px 14px;border-radius:99px;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);color:#fff;font-size:13px;font-weight:600;transition:background .2s}
.mon-chips a:hover{background:rgba(255,255,255,.32)}.mon-chips a.on{background:#fff;color:var(--mc)}
.mon{background:linear-gradient(180deg,color-mix(in srgb,var(--mc) 7%,#fff),#f6f8fb 360px)}
.mon .catalog-page{margin-top:-26px;position:relative;z-index:2}
.mon .catalog-search{border-radius:16px;border-color:transparent;box-shadow:0 12px 34px rgba(11,40,100,.14);padding:15px 20px}
.mon .catalog-layout{grid-template-columns:1fr}
.mon .catalog-layout>aside.catalog-panel{display:none}
.mon .catalog-panel{border:0;background:transparent;padding:0}
.mon .catalog-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;border:0;counter-reset:ml}
.mon .catalog-lesson{counter-increment:ml;position:relative;background:#fff;border:1px solid #e6ebf2;border-radius:18px;padding:16px 16px 16px 66px;box-shadow:0 6px 18px rgba(11,40,100,.06);transition:transform .2s,box-shadow .2s,border-color .2s;min-height:78px;display:flex;flex-direction:column;justify-content:center;color:#1d2b3a;font-weight:600}
.mon .catalog-lesson:nth-child(even){background:#fff}
.mon .catalog-lesson::before{content:counter(ml);position:absolute;left:14px;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:14px;background:linear-gradient(135deg,var(--mc),var(--mc2))}
.mon .catalog-lesson:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(11,40,100,.14);border-color:var(--mc);color:#1d2b3a;background:#fff}
.mon .catalog-lesson small{display:block;margin-top:3px;font-weight:500;font-size:12px;color:#6b7b8c}
.mon .catalog-mainhead strong{font-size:20px;color:var(--mc)}
.mon .catalog-page-nav button{border-color:var(--mc);color:var(--mc)}
@media(max-width:720px){.mon-hero-in{padding:26px 0 40px;min-height:200px}.mon-hero::after{background:linear-gradient(0deg,rgba(0,0,0,.4),rgba(0,0,0,.05))}.mon .catalog-list{grid-template-columns:1fr}}
</style><?php if(is_file(__DIR__.'/app-head.php'))include __DIR__.'/app-head.php'; ?></head><body<?php if($monDef):?> class="mon mon-<?=cat_e($monKey)?>" style="--mc:<?=cat_e($monDef[3])?>;--mc2:<?=cat_e($monDef[4])?>"<?php endif;?>>
<header><div class="wrap topbar"><a class="brand" href="index.php"><?php if($logo):?><img class="brand-logo" src="<?=h($logo)?>" alt="<?=h($siteName)?>" decoding="async"><?php else:?><span class="brand-mark">♫</span><?php endif;?><span class="brand-copy"><b><?=h($siteName)?></b><small><?=h($tagline)?></small></span></a><nav class="nav"><?php foreach($menus as $m):$menuItems=home_menu_items($m);?><div class="nav-item"><a class="nav-link" href="<?=h(($m['type']??'blog')==='link'?href0($m['url']??'#'):'blog.php?menu='.urlencode($m['id']??''))?>"><?=h($m['label']??'')?></a><?php if($menuItems):?><div class="dropdown"><?php foreach(array_slice($menuItems,0,9) as $it):?><a class="drop-link" href="<?=h(home_post_url($m,$it))?>"><b><?=h($it['label']??'')?></b><?php if(!empty($it['description'])):?><small><?=h(home_plain($it['description'],82))?></small><?php endif;?></a><?php endforeach;?></div><?php endif;?></div><?php endforeach;?></nav><div class="auth"><?php if($u):?><a class="btn primary" href="<?=h(($u['role']??'')==='admin'?'admin/':(($u['role']??'')==='teacher'?'teacher.php':'learn.php'))?>">Vào tài khoản</a><?php else:?><a class="btn" href="login.php">Đăng nhập</a><a class="btn primary" href="register.php">Đăng ký</a><?php endif;?></div></div></header><?php if($monDef):$monArt=tnm_mon_art($monKey);?><section class="mon-hero"<?php if($monArt):?> style="--art:url('<?=cat_e($monArt)?>')"<?php endif;?>><div class="mon-hero-in"><div class="mon-hero-copy"><a class="mon-back" href="index.php">← Trang chủ</a><small><?=cat_e($monDef[1])?></small><h1><?=cat_e($monDef[0])?></h1><p><?=cat_e($monDef[2])?></p><div class="mon-chips"><?php foreach($monDefs as $mk=>$md):?><a class="<?=$mk===$monKey?'on':''?>" href="thu-vien.php?mon=<?=cat_e($mk)?>"><?=cat_e($md[0])?></a><?php endforeach;?></div></div></div></section><?php endif;?>
<main class="catalog-page"><input class="catalog-search" id="search" type="search" placeholder="Tìm tên bài, tác giả, ca sĩ, giáo trình..."><div class="catalog-layout"><aside class="catalog-panel"><h2 class="catalog-panel-title">DANH MỤC</h2><div class="catalog-tree">
<?php $rootColors=[['#315e86','#edf5fb','#dbeafa'],['#785e83','#f6f0f8','#eae0f0'],['#326f68','#eff8f4','#dceee8'],['#976b40','#faf5ed','#f1e7d7'],['#62699b','#f1f2fb','#e2e5f5'],['#86765f','#f7f6f2','#ebe8df']];$rootIndex=[];$rootCounter=0;foreach($tree as $node){if(!isset($rootIndex[$node['root']]))$rootIndex[$node['root']]=$rootCounter++;}?>
<?php foreach($tree as $node):$palette=$rootColors[$rootIndex[$node['root']]%count($rootColors)];$depth=(int)$node['depth'];?>
<button type="button" class="catalog-node" data-node="<?=cat_e($node['id'])?>" data-depth="<?=min(5,$depth)?>" style="--depth:<?=min(6,$depth)?>;--node-color:<?=cat_e($palette[0])?>;--node-accent:<?=cat_e($palette[0])?>;--node-hover:<?=cat_e($palette[1])?>;--node-active:<?=cat_e($palette[2])?>;--node-active-text:<?=cat_e($palette[0])?>"><span class="branch"><?=$depth===0?'▸':'›'?></span><?=cat_e($node['name'])?> <span class="catalog-node-count" data-count-for="<?=cat_e($node['id'])?>">(0)</span></button>
<?php endforeach;?>
<?php if($showUncategorized): ?><button type="button" class="catalog-node uncategorized" data-node="uncategorized">Chưa phân loại <span class="catalog-node-count" data-count-for="uncategorized">(0)</span></button><?php endif; ?></div></aside>
<section class="catalog-panel"><div class="catalog-mainhead"><strong id="heading">Tất cả bài học</strong><span class="catalog-muted" id="count"></span></div><div class="catalog-filters"><select id="category"><option value="">Danh mục: Tất cả</option></select><select id="author"><option value="">Mọi tác giả</option></select><select id="singer"><option value="">Mọi ca sĩ</option></select><label class="catalog-sort-label" for="sort">Sắp xếp:</label><select id="sort" class="catalog-sort"><option value="admin">Theo Admin</option><option value="az">Tên bài A–Z</option><option value="newest">Bài mới nhất</option></select></div><?php if(count($uniqueIds)===0):?><p class="catalog-warning">Không có bài học hợp lệ để hiển thị. Hãy kiểm tra dữ liệu lessons.json và quyền truy cập của website; không ghi đè thư mục data/.</p><?php endif;?><div id="list" class="catalog-list"></div><div id="empty" class="catalog-empty">Chưa có bài học phù hợp. Hãy thử thay đổi bộ lọc.</div><div class="catalog-page-nav" id="pagination" hidden><button type="button" id="prev">Trang trước</button><span id="page-info"></span><button type="button" id="next">Trang sau</button></div></section></div></main>
<footer class="footer"><div class="wrap"><div class="footer-grid"><div><a class="brand" href="index.php"><?php if($logo):?><img class="brand-logo" src="<?=h($logo)?>" alt="<?=h($siteName)?>" decoding="async"><?php else:?><span class="brand-mark">♫</span><?php endif;?><span class="brand-copy"><b><?=h($siteName)?></b><small><?=h(!empty($home['footer_override_v59'])?$footerTagline:$tagline)?></small></span></a><p><?php if(!empty($settings['hotline'])):?>Hotline: <?=h($settings['hotline'])?><br><?php endif;?><?php if(!empty($settings['email'])):?>Email: <?=h($settings['email'])?><?php endif;?></p></div><div><h4><?=h($home['footer_support_title']??'Hỗ trợ')?></h4><div class="footer-list"><?php foreach($footerSupport as $label=>$url):?><a href="<?=h($url)?>"><?=h($label)?></a><?php endforeach;?></div></div><div><h4><?=h($home['footer_policy_title']??'Chính sách')?></h4><div class="footer-list"><?php foreach($footerPolicy as $label=>$url):?><a href="<?=h($url)?>"><?=h($label)?></a><?php endforeach;?></div></div></div><div class="footer-bottom">© <?=date('Y')?> <?=h($siteName)?></div></div></footer>
<script type="application/json" id="data"><?=json_encode($items,JSON_UNESCAPED_UNICODE|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_INVALID_UTF8_SUBSTITUTE)?></script>
<script>
(()=>{'use strict';
const data=JSON.parse(document.querySelector('#data').textContent),$=s=>document.querySelector(s);
const restored=new URLSearchParams(location.search);const monKey=restored.get('mon')||'';const MON={ken:'Kèn đồng',trong:'Trống',piano:'Piano',keyboard:'Keyboard',band:'Band Studio',xuongam:'Xướng âm'};
let node=restored.get('folder')||'',page=Math.max(1,Number.parseInt(restored.get('page')||'1',10)||1);const pageSize=50;

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
const sorter=new Intl.Collator('vi',{sensitivity:'base',numeric:true,ignorePunctuation:true});
const unique=rows=>{const used=new Set();return rows.filter(x=>x.id&&!used.has(x.id)&&used.add(x.id));};
const titles=new Map();
document.querySelectorAll('.catalog-node[data-node]').forEach(button=>{
 const name=Array.from(button.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(' ').trim();
 titles.set(button.dataset.node,name);
});
// Counts include all descendant folders, with distinct lesson IDs per folder.
document.querySelectorAll('[data-count-for]').forEach(span=>{
 const id=span.dataset.countFor;
 span.textContent='('+unique(data.filter(x=>Array.isArray(x.ancestors)&&x.ancestors.includes(id))).length+')';
});
// Category filter mirrors the visible catalog hierarchy, independently of the folder selection.
const category=$('#category');
document.querySelectorAll('.catalog-node[data-node]').forEach(button=>{
 const opt=document.createElement('option');opt.value=button.dataset.node;
 const depth=Math.max(0,Number(button.dataset.depth)||0);
 opt.textContent='　'.repeat(depth)+titles.get(button.dataset.node);category.appendChild(opt);
});
for(const [target,key] of [['#author','author'],['#singer','singer']]){
 [...new Set(data.map(x=>x[key]).filter(Boolean))].sort(sorter.compare).forEach(value=>{
 const opt=document.createElement('option');opt.value=value;opt.textContent=value;$(target).appendChild(opt);
 });
}
$('#sort').value='admin';
// Restore the precise library view after closing a direct lesson.
for(const [selector,key] of [['#search','search'],['#category','category'],['#author','author'],['#singer','singer'],['#sort','sort']]){
 const el=$(selector),v=restored.get(key);if(el&&v!==null)el.value=v;
}
if(node&&!titles.has(node))node='';
for(const button of document.querySelectorAll('.catalog-node[data-node]'))button.classList.toggle('active',button.dataset.node===node);
function libraryStateUrl(){
 const url=new URL(location.href);const set=(key,val)=>{if(val)url.searchParams.set(key,String(val));else url.searchParams.delete(key)};
 set('folder',node);set('mon',monKey);set('page',page>1?page:'');set('search',$('#search').value);
 set('category',category.value);set('author',$('#author').value);set('singer',$('#singer').value);set('sort',$('#sort').value==='admin'?'':$('#sort').value);
 return url;
}
function saveLibraryState(){history.replaceState(history.state,'',libraryStateUrl());}
function parsedDate(x){
 const v=x.created_at||x.updated_at||'';
 if(!v)return 0;
 if(/^\d{10,13}$/.test(String(v))){const n=Number(v);return String(v).length===10?n*1000:n;}
 const t=Date.parse(v);return Number.isFinite(t)?t:0;
}
function render(){
 const q=norm($('#search').value),categoryValue=category.value,author=$('#author').value,singer=$('#singer').value;
 let arr=unique(data.filter(x=>(!monKey||(Array.isArray(x.mon)&&x.mon.includes(monKey)))&&(!node||(Array.isArray(x.ancestors)&&x.ancestors.includes(node)))
  &&(!categoryValue||(Array.isArray(x.ancestors)&&x.ancestors.includes(categoryValue)))
  &&(!author||x.author===author)&&(!singer||x.singer===singer)
  &&(!q||norm([x.title,x.author,x.singer,x.course,x.cat,x.sub,x.purpose].join(' ')).includes(q))));
 if($('#sort').value==='newest')arr.sort((a,b)=>parsedDate(b)-parsedDate(a)||sorter.compare(a.title,b.title));
 else if($('#sort').value==='admin')arr.sort((a,b)=>String(a.admin_sort||'999999').localeCompare(String(b.admin_sort||'999999'))||sorter.compare(a.title,b.title));
 else arr.sort((a,b)=>sorter.compare(a.title,b.title));
 const totalPages=Math.max(1,Math.ceil(arr.length/pageSize));page=Math.min(page,totalPages);
 $('#heading').textContent=(monKey&&MON[monKey]?'Bộ môn '+MON[monKey]+(node?' · '+(titles.get(node)||''):''):(titles.get(node)||'Tất cả bài học'));
 $('#count').textContent=arr.length+' bài';$('#empty').style.display=arr.length?'none':'block';
 $('#list').innerHTML=arr.slice((page-1)*pageSize,page*pageSize).map(x=>{
 let href=x.url;
 try{const target=new URL(href,location.href);if(target.pathname.endsWith('/learn.php')&&target.searchParams.get('direct')==='1'){
   target.searchParams.set('return',libraryStateUrl().pathname.split('/').pop()+libraryStateUrl().search);
   href=target.pathname.split('/').pop()+target.search;
 }}catch(_e){}
 return `<a class="catalog-lesson" href="${esc(href)}" title="${esc(x.title)}">${esc(x.title)}${monKey&&(x.course||x.author)?'<small>'+esc(x.course||x.author)+'</small>':''}</a>`;
}).join('');
 const pagination=$('#pagination');pagination.hidden=totalPages<=1;
 $('#prev').disabled=page===1;$('#next').disabled=page===totalPages;
 $('#page-info').textContent=`Trang ${page} / ${totalPages} · ${arr.length} bài`;
 saveLibraryState();
}
document.querySelectorAll('.catalog-node[data-node]').forEach(button=>button.addEventListener('click',()=>{
 node=button.dataset.node;page=1;
 document.querySelectorAll('.catalog-node[data-node]').forEach(b=>b.classList.toggle('active',b===button));render();
}));
for(const id of ['#search','#category','#author','#singer','#sort'])$(id).addEventListener('input',()=>{page=1;render()});
$('#prev').addEventListener('click',()=>{if(page>1){page--;render();}});
$('#next').addEventListener('click',()=>{page++;render();});
render();
// Scroll is not stored on the server, and is scoped to this exact catalog URL.
const restoreY=Math.max(0,Number(restored.get('y')||0));
if(restoreY>0)requestAnimationFrame(()=>window.scrollTo(0,restoreY));
$('#list').addEventListener('click',event=>{
 const link=event.target.closest('a.catalog-lesson');if(!link)return;
 const state=libraryStateUrl();state.searchParams.set('y',Math.round(window.scrollY));
 history.replaceState(history.state,'',state);
 try{const target=new URL(link.href);if(target.pathname.endsWith('/learn.php')&&target.searchParams.has('return')){
  target.searchParams.set('return',state.pathname.split('/').pop()+state.search);
  link.href=target.href;
 }}catch(_e){}
});
})();
</script></body></html>
