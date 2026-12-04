<?php if(is_file(__DIR__.'/hn-perf.php')){require_once __DIR__.'/hn-perf.php';hn_perf_start();}
require __DIR__.'/web.php';
require_once __DIR__.'/home_layout.php';
$tnmLayoutCatalog=!empty($_GET['admin_layout_catalog']);if($tnmLayoutCatalog){web_require(['admin']);$tnmRotationBefore=$_SESSION['home_feature_rotation']??null;ob_start();}
require_once __DIR__.'/icon_posts.php';
$u=current_user();
$settings=json_read('settings.json',[]);
$home=json_read('home.json',['menus'=>[],'slides'=>[],'sections'=>[]]);
$discovery=$home['discovery']??['view_mode'=>'cards','show_search'=>true,'group_by'=>'instrument','title'=>'Khám phá bài học trước khi bắt đầu'];
$menus=array_values(array_filter($home['menus']??[],fn($m)=>($m['active']??true)));
usort($menus,fn($a,$b)=>(int)($a['order']??0)<=>(int)($b['order']??0));
$slides=array_values(array_filter($home['slides']??[],fn($x)=>($x['active']??true)));
usort($slides,fn($a,$b)=>(int)($a['order']??0)<=>(int)($b['order']??0));
$sections=array_values(array_filter($home['sections']??[],fn($x)=>($x['active']??true)));
usort($sections,fn($a,$b)=>(int)($a['order']??0)<=>(int)($b['order']??0));
$courses=json_read('courses.json',[]);$lessons=json_read('lessons.json',[]);$users=json_read('users.json',[]);$profiles=json_read('teacher_profiles.json',[]);
function href0($u){return trim((string)$u)!==''?$u:'#';}
function home_menu_items($m){
  if(!empty($m['blogs'])&&is_array($m['blogs']))return array_values(array_filter($m['blogs'],fn($b)=>($b['active']??true)));
  return array_values(array_filter($m['items']??[],fn($it)=>($it['status']??'published')!=='draft'&&!home_post_hidden($it)));
}
function home_post_url($m,$it){
  if(!empty($m['blogs'])&&is_array($m['blogs']))return 'blog.php?menu='.urlencode($m['id']??'').'&blog='.urlencode($it['id']??'');
  $custom=trim((string)($it['url']??''));
  return ($custom!==''&&substr($custom,0,1)!=='#')?$custom:('blog.php?menu='.urlencode($m['id']??'').'&post='.urlencode($it['id']??''));
}
// V10.12: a post can be hidden from the homepage in admin ("Ẩn khỏi trang chủ").
// The old BETA notice (mi_xtya2jn) is hidden by default until admin shows it again.
function home_post_hidden($p){
  if(array_key_exists('home_hidden',$p))return !empty($p['home_hidden']);
  return ($p['id']??'')==='mi_xtya2jn';
}
function home_collect_posts($menus,$label){
  $out=[];foreach($menus as $m){if(tnm_lower(trim((string)($m['label']??'')))!==tnm_lower($label))continue;
    if(!empty($m['blogs'])&&is_array($m['blogs'])){foreach($m['blogs'] as $b){if(($b['active']??true)===false)continue;foreach(($b['posts']??[]) as $p)if(($p['status']??'published')!=='draft'&&!home_post_hidden($p)){$p['_menu']=$m;$p['_blog']=$b;$out[]=$p;}}}
    else foreach(($m['items']??[]) as $p)if(($p['status']??'published')!=='draft'&&!home_post_hidden($p)){$p['_menu']=$m;$out[]=$p;}
  }return $out;
}
function home_collect_featured_posts($menus,$label=null){
  $out=[];foreach($menus as $m){
    if($label!==null&&tnm_lower(trim((string)($m['label']??'')))!==tnm_lower($label))continue;
    if(!empty($m['blogs'])&&is_array($m['blogs'])){foreach($m['blogs'] as $b){if(($b['active']??true)===false)continue;foreach(($b['posts']??[]) as $p)if(($p['status']??'published')!=='draft'&&!empty($p['featured'])&&!home_post_hidden($p)){$p['_menu']=$m;$p['_blog']=$b;$out[]=$p;}}}
    foreach(($m['items']??[]) as $p)if(($p['status']??'published')!=='draft'&&!empty($p['featured'])&&!home_post_hidden($p)){$p['_menu']=$m;$out[]=$p;}
  }
  usort($out,fn($a,$b)=>(int)($a['order']??9999)<=>(int)($b['order']??9999));
  return $out;
}
function home_rotate_posts($posts,$limit=1,$key='default'){
  $posts=array_values($posts);$n=count($posts);if(!$n||$limit<1)return [];
  if($n<=$limit)return $posts;
  if(!isset($_SESSION['home_feature_rotation'])||!is_array($_SESSION['home_feature_rotation']))$_SESSION['home_feature_rotation']=[];
  $offset=(int)($_SESSION['home_feature_rotation'][$key]??0)%$n;$_SESSION['home_feature_rotation'][$key]=($offset+$limit)%$n;
  $out=[];for($i=0;$i<$limit;$i++)$out[]=$posts[($offset+$i)%$n];return $out;
}
function home_post_link($p){$m=$p['_menu']??[];$custom=trim((string)($p['url']??''));if($custom!==''&&substr($custom,0,1)!=='#')return $custom;if(!empty($p['_blog']))return 'blog.php?menu='.urlencode($m['id']??'').'&blog='.urlencode($p['_blog']['id']??'').'&post='.urlencode($p['id']??'');return 'blog.php?menu='.urlencode($m['id']??'').'&post='.urlencode($p['id']??'');}
function home_subject_icon($text){$t=tnm_lower((string)$text);if(str_contains($t,'piano'))return '🎹';if(str_contains($t,'organ')||str_contains($t,'electone'))return '🎼';if(str_contains($t,'guitar')||str_contains($t,'gita'))return '🎸';if(str_contains($t,'bass'))return '🎸';if(str_contains($t,'thanh nhạc')||str_contains($t,'vocal'))return '🎤';if(str_contains($t,'violin'))return '🎻';if(str_contains($t,'trống')||str_contains($t,'drum'))return '🥁';if(str_contains($t,'sáo')||str_contains($t,'flute'))return '🪈';if(str_contains($t,'nhạc lý'))return '♫';return '♪';}
function home_plain($html,$limit=150){$s=trim(preg_replace('/\s+/u',' ',strip_tags((string)$html)));if(function_exists('mb_strlen')&&mb_strlen($s,'UTF-8')>$limit)$s=mb_substr($s,0,$limit,'UTF-8').'…';elseif(strlen($s)>$limit)$s=substr($s,0,$limit).'…';return $s;}
function home_teacher_public_code($u){$d=preg_replace('/\D+/','',(string)($u['phone']??''));if(strlen($d)>=6)return 'GV-'.substr($d,0,2).'xxxx'.substr($d,-4);$c=trim((string)($u['access_code']??''));return $c!==''?$c:'GV';}
function lesson_course_ids_home($l){$ids=[];if(isset($l['course_ids'])&&is_array($l['course_ids']))foreach($l['course_ids'] as $id)if($id!==''&&!in_array($id,$ids,true))$ids[]=$id;$p=(string)($l['course_id']??'');if($p!==''&&!in_array($p,$ids,true))array_unshift($ids,$p);return $ids;}
$siteName=trim((string)($settings['site_name']??'Học Nhạc'));$tagline=trim((string)($settings['tagline']??'Nền tảng học âm nhạc hiện đại · Thành Nam Music'));$logo=!empty($settings['logo_custom_active'])?trim((string)($settings['logo']??'')):'assets/logo-hocnhac-icon-v110.png';if($logo==='')$logo='assets/logo-hocnhac-icon-v110.png';$footerTagline=trim((string)($home['footer_tagline']??'Học nhạc: Dạy & Học cùng phát triển trên một nền tảng tốt'));
if(!$slides)$slides=[['title'=>'Học nhạc dễ hiểu, sinh động và có lộ trình','text'=>'Học cùng giáo viên, giáo trình và bản nhạc tương tác trên một nền tảng thống nhất.','eyebrow'=>'THÀNH NAM MUSIC','button'=>'Khám phá bài học','url'=>'#bai-hoc','image'=>'']];
$subjectItems=tnm_icon_posts_public();
$introPosts=home_collect_posts($menus,'Giới thiệu');$news=home_collect_posts($menus,'Tin tức');
$introFeaturedAll=home_collect_featured_posts($menus,'Giới thiệu');
$introFeatured=home_rotate_posts($introFeaturedAll,1,'intro');
$featuredAll=array_values(array_filter(home_collect_featured_posts($menus),fn($p)=>tnm_lower(trim((string)(($p['_menu']['label']??''))))!=='giới thiệu'));
$featuredPosts=home_rotate_posts($featuredAll,2,'content');
$courseMap=[];foreach($courses as $c)$courseMap[$c['id']??'']=$c;
$visibleLessons=[];foreach($lessons as $l){if(empty($l['show_home']))continue;$cids=lesson_course_ids_home($l);$cid=$cids[0]??'';$c=$courseMap[$cid]??null;if(!$c)continue;$visibleLessons[]=['lesson'=>$l,'course'=>$c,'course_id'=>$cid];}
usort($visibleLessons,fn($a,$b)=>(int)($a['lesson']['order']??9999)<=>(int)($b['lesson']['order']??9999));$visibleLessons=array_slice($visibleLessons,0,10);
$userCourseIds=[];if($u){foreach(courses_for_user($u) as $c)$userCourseIds[]=$c['id']??'';}
$profileMap=[];foreach($profiles as $p)$profileMap[$p['user_id']??'']=$p;
// Public directory eligibility is independent of the current contract signature.
// Teaching/login authorization remains in api/config.php, unchanged.
function home_teacher_visible($teacher){
  return ($teacher['role']??'')==='teacher'
    && strtolower(trim((string)($teacher['approval_status']??'pending')))==='approved'
    && user_is_active($teacher)
    && !in_array(strtolower(trim((string)($teacher['teaching_status']??'active'))),['paused','rejected'],true);
}
function home_teacher_text($values,$fallback=''){
  foreach($values as $value){$value=trim((string)$value);if($value!=='')return $value;}return $fallback;
}
$teachers=[];
foreach($users as $t){
  if(!home_teacher_visible($t))continue;
  $profile=$profileMap[$t['id']??'']??[];
  $teachers[]=['user'=>$t,'profile'=>$profile];
}
$introVideo=array_merge(['enabled'=>true,'title'=>'Chào mừng đến với Học Nhạc','subtitle'=>'Vững nền tảng – Thỏa đam mê! Nền tảng học âm nhạc trực tuyến dành cho người học và giáo viên.'],is_array($home['intro_video']??null)?$home['intro_video']:[]);
$introVideoOn=!empty($introVideo['enabled']);
$introVideoFile=__DIR__.'/assets/intro/hocnhac-intro.mp4';$introVideoVer=is_file($introVideoFile)?filemtime($introVideoFile):1;
$featureA=$featuredPosts[0]??null;
$featureB=$featuredPosts[1]??null;
$footerSupport=['Hướng dẫn học'=>'#bai-hoc','Đăng ký học thử'=>'register.php','Đăng nhập'=>'login.php','Liên hệ hỗ trợ'=>($settings['email']??'')?('mailto:'.$settings['email']):'#'];
$footerPolicy=['Điều khoản sử dụng'=>'#','Chính sách bảo mật'=>'#','Chính sách học phí'=>'blog.php','Quyền riêng tư'=>'#'];
if(isset($home['footer_support_links'])&&is_array($home['footer_support_links']))$footerSupport=$home['footer_support_links'];if(isset($home['footer_policy_links'])&&is_array($home['footer_policy_links']))$footerPolicy=$home['footer_policy_links'];
?><!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#ffffff"><title><?=h($siteName)?> · Thành Nam Music</title><meta name="description" content="<?=h($tagline)?>"><?php if(!empty($slides[0]['image'])):?><link rel="preload" as="image" href="<?=h($slides[0]['image'])?>" fetchpriority="high"><?php endif;?><style>
:root{--ink:#20252b;--text:#4c5560;--muted:#77808a;--line:#e7ebee;--soft:#f7f9fa;--blue:#235a7d;--blue2:#eff7fb;--gold:#d89d45;--green:#306b5d;--white:#fff;--shadow:0 16px 45px rgba(35,50,65,.10)}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#fff;color:var(--ink);font-family:"Segoe UI",Arial,sans-serif}a{text-decoration:none;color:inherit}.wrap{width:min(1240px,calc(100% - 40px));margin:auto}.topbar{height:108px;display:grid;grid-template-columns:320px minmax(0,1fr) 250px;align-items:center;gap:18px;border-bottom:1px solid #eef1f3;background:#fff;position:relative;z-index:100}.brand{display:flex;align-items:center;gap:11px;min-width:0}.brand-logo{width:75px;height:56px;border-radius:0;object-fit:contain;background:transparent;border:0}header .brand-logo{width:125px;height:93px}.footer .brand-logo{width:150px;height:112px}.brand-mark{width:48px;height:48px;border-radius:13px;display:grid;place-items:center;background:var(--blue2);font-size:25px;color:var(--blue)}.brand-copy b{display:block;font-size:15px;letter-spacing:.06em;color:#0d6fd8}.brand-copy small{display:block;color:var(--muted);font-size:10px;line-height:1.35;margin-top:3px;white-space:normal;overflow:visible;max-width:230px}.nav{display:flex;justify-content:center;align-items:center;gap:2px;min-width:0}.nav-item{position:relative}.nav-link{display:block;padding:12px 9px;font-size:13px;font-weight:700;color:#49545d;white-space:nowrap}.nav-link:hover{color:var(--blue)}.dropdown{position:absolute;top:42px;left:50%;transform:translate(-50%,8px);width:290px;padding:8px;background:#fff;border:1px solid var(--line);border-radius:13px;box-shadow:var(--shadow);opacity:0;visibility:hidden;transition:.18s}.nav-item:hover .dropdown{opacity:1;visibility:visible;transform:translate(-50%,0)}.drop-link{display:block;padding:10px;border-radius:9px}.drop-link:hover{background:var(--soft)}.drop-link b{display:block;font-size:12px}.drop-link small{display:block;margin-top:3px;color:var(--muted);font-size:10px;line-height:1.35}.auth{display:flex;justify-content:flex-end;gap:8px}.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:39px;padding:9px 15px;border-radius:9px;border:1px solid var(--line);background:#fff;font-size:12px;font-weight:800;cursor:pointer}.btn.primary{background:var(--blue);color:#fff;border-color:var(--blue)}.btn.soft{background:var(--blue2);border-color:#d9eaf4;color:var(--blue)}.hero{position:relative;height:520px;overflow:hidden;background:#eaf1f5}.hero-slide{position:absolute;inset:0;opacity:0;transition:opacity .6s;background-position:center;background-size:cover}.hero-slide.active{opacity:1}.hero-slide:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,35,48,.82) 0%,rgba(14,35,48,.60) 42%,rgba(14,35,48,.16) 76%,rgba(14,35,48,.06) 100%)}.hero-slide.no-image{background:linear-gradient(120deg,#153f58,#4284a6)}.hero-content{position:relative;z-index:2;height:100%;display:flex;align-items:center}.hero-copy{max-width:620px;color:#fff}.eyebrow{font-size:11px;font-weight:900;letter-spacing:.15em;text-transform:uppercase;color:#ffd492}.hero h1{font-size:clamp(37px,5vw,64px);line-height:1.06;margin:14px 0 16px;letter-spacing:-.035em}.hero p{font-size:16px;line-height:1.7;color:#ecf2f5;max-width:570px}.hero-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:25px}.hero .btn{border-color:#ffffff66}.hero .btn:not(.primary){color:#fff;background:#ffffff12}.hero-dots{position:absolute;z-index:4;left:50%;bottom:20px;transform:translateX(-50%);display:flex;gap:7px}.hero-dot{width:8px;height:8px;border-radius:99px;border:0;background:#ffffff8f;cursor:pointer}.hero-dot.active{width:26px;background:#fff}.section{padding:40px 0}.section.soft{background:var(--soft)}.heading{text-align:center;max-width:760px;margin:0 auto 32px}.heading.left{text-align:left;margin-left:0}.heading h2{font-size:32px;margin:7px 0 10px;letter-spacing:-.02em}.heading p{margin:0;color:var(--text);line-height:1.65;font-size:14px}.subjects{display:grid;grid-template-columns:repeat(8,1fr);gap:16px;align-items:start}.subject{position:relative;text-align:center}.subject-main{display:flex;min-height:92px;flex-direction:column;align-items:center;justify-content:center;gap:0;background:#fff;border:1px solid var(--line);border-radius:18px;padding:12px;transition:.2s}.subject:hover .subject-main{transform:translateY(-3px);box-shadow:var(--shadow);border-color:#cbdfe9}.subject-icon{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:var(--blue2);font-size:27px;overflow:hidden}.subject-icon img{width:100%;height:100%;object-fit:cover}.subject-main b{display:none}.subject-menu{position:absolute;z-index:20;left:50%;top:115px;width:230px;transform:translate(-50%,8px);background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow);padding:7px;opacity:0;visibility:hidden;transition:.18s;text-align:left}.subject:hover .subject-menu{opacity:1;visibility:visible;transform:translate(-50%,0)}.subject-menu a{display:block;padding:9px;border-radius:8px;font-size:11px}.subject-menu a:hover{background:var(--soft)}.about{display:grid;grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);gap:28px;align-items:center;max-width:900px;margin:auto}.about-media{width:clamp(250px,32vw,390px);aspect-ratio:1/1;height:auto;max-width:100%;min-height:0;border-radius:50%;background:transparent;display:grid;place-items:center;overflow:hidden;justify-self:center}.about-media img{width:100%;height:100%;object-fit:cover;border-radius:50%;clip-path:circle(50% at 50% 50%);animation:tnmIntroDisc 36s linear infinite;transform-origin:50% 50%;will-change:transform;backface-visibility:hidden}@keyframes tnmIntroDisc{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}.about-media .placeholder{font-size:84px}.about-copy h2{font-size:31px;margin:8px 0 14px}.about-copy p{color:var(--text);font-size:14px;line-height:1.65}.lessons{display:grid;grid-template-columns:repeat(4,1fr);gap:15px}.lesson-card{position:relative;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;min-height:220px;transition:.2s}.lesson-card:hover{transform:translateY(-3px);box-shadow:var(--shadow)}.lesson-thumb{height:145px;background:linear-gradient(145deg,#e6f0f5,#c6dce6);display:grid;place-items:center;overflow:hidden}.lesson-thumb img{width:100%;height:100%;object-fit:cover}.lesson-thumb span{font-size:46px}.lesson-body{padding:13px 14px}.lesson-card h3{font-size:15px;line-height:1.35;margin:0 0 8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.lesson-foot{display:flex;align-items:center;justify-content:space-between;gap:10px}.lesson-subject{color:var(--muted);font-size:10px;font-weight:750}.lesson-go{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#eef5f8;color:var(--blue);font-weight:900}.lesson-go.locked{background:#f3f4f5;color:#818b92}.teachers-wrap{position:relative;overflow:hidden;touch-action:pan-y}.teachers-track{display:flex;gap:15px;width:max-content;padding:4px 2px 14px;will-change:transform;cursor:grab;user-select:none;-webkit-user-select:none;transform:translate3d(0,0,0)}.teachers-track.is-dragging{cursor:grabbing}.teachers-track img{-webkit-user-drag:none;user-drag:none}.teacher-card{flex:0 0 350px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px}.teacher-card-inner{display:grid;grid-template-columns:92px 1fr;gap:12px;align-items:start}.teacher-id{text-align:center}.teacher-id .code{font-size:9px;color:var(--muted);font-weight:850;margin-top:5px;letter-spacing:.01em}.teacher-profile{font-size:10px;line-height:1.35;color:var(--text);padding:0;min-width:0;font-family:inherit}.teacher-profile-title{display:block;font-size:13px;font-weight:900;margin:-1px 0 5px;color:#263b49;line-height:1.15}.teacher-profile-meta{display:grid;gap:2px}.teacher-profile-meta div{font-size:10px;color:var(--text);overflow-wrap:anywhere;line-height:1.3;font-family:inherit}.teacher-profile-meta b{display:inline;font-weight:850;color:#33434d;margin:0}.teacher-address-row{padding-bottom:3px;border-bottom:1px solid var(--line)}.teacher-profile-bio{margin-top:4px!important;padding-top:2px;border-top:0;color:var(--text)!important;font-size:10px!important;line-height:1.35!important;font-family:inherit;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.teacher-avatar-link{display:block}.teacher-avatar-link:focus-visible{outline:2px solid var(--blue);outline-offset:2px;border-radius:13px}.teacher-avatar{height:96px;border-radius:10px;background:linear-gradient(145deg,#e9eff2,#c5d6de);display:grid;place-items:center;overflow:hidden}.teacher-avatar img{width:100%;height:100%;object-fit:cover}.teacher-avatar span{font-size:38px}.teacher-card p{margin:0;color:var(--muted);font-size:10px;line-height:1.5}.teacher-nav{position:absolute;right:0;top:-56px;display:flex;gap:7px}.round{width:36px;height:36px;border-radius:50%;border:1px solid var(--line);background:#fff;font-size:17px;cursor:pointer}.feature-row{display:grid;grid-template-columns:1fr 1fr;min-height:330px;background:#fff;border:1px solid var(--line);border-radius:22px;overflow:hidden}.feature-row.reverse .feature-image{order:-1}.feature-copy{padding:45px;display:flex;flex-direction:column;justify-content:center}.feature-copy h2{font-size:31px;margin:7px 0 12px}.feature-copy p{color:var(--text);line-height:1.75;font-size:14px}.feature-image{background:linear-gradient(145deg,#d7e6ed,#9cc0d0);min-height:330px}.feature-image img{width:100%;height:100%;object-fit:cover}.mid-slider{height:330px;border-radius:22px;overflow:hidden;position:relative;background:#173d54}.mid-slide{position:absolute;inset:0;opacity:0;transition:.5s;background-position:center;background-size:cover}.mid-slide.active{opacity:1}.mid-slide:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#173244cc,#17324435)}.mid-copy{position:relative;z-index:2;color:#fff;max-width:590px;padding:65px 55px}.mid-copy h2{font-size:36px;margin:8px 0 12px}.mid-copy p{line-height:1.7;color:#e9f0f3}.footer{background:#17232a;color:#eaf0f2;padding:34px 0 16px}.footer-grid{display:grid;grid-template-columns:1.5fr .7fr .7fr;gap:45px}.footer .brand-copy small,.footer p,.footer a{color:#9fb0b9}.footer h4{margin:2px 0 14px;font-size:13px}.footer-list{display:grid;gap:9px;font-size:11px}.footer-bottom{border-top:1px solid #ffffff18;margin-top:22px;padding-top:12px;color:#82949e;font-size:10px}.mobile-menu{display:none}.section-spaced{margin-top:12px}.lesson-search{max-width:520px;margin:0 0 20px}.lesson-search input{width:100%;padding:12px 14px;border:1px solid var(--line);border-radius:12px;font:inherit}.lessons.mode-list{display:block}.lessons.mode-list .lesson-card{display:grid;grid-template-columns:110px 1fr;min-height:100px;margin-bottom:9px}.lessons.mode-list .lesson-thumb{height:100%}.lessons.mode-icons .lesson-card{min-height:130px;text-align:center}.lessons.mode-icons .lesson-thumb{height:78px}.lesson-group{margin:24px 0}.lesson-group-title{font-size:17px;margin:0 0 10px}.lesson-group .lessons{margin-bottom:18px}.lesson-hidden{display:none!important}@media(max-width:1080px){.topbar{grid-template-columns:285px 1fr 210px}.nav-link{padding-left:6px;padding-right:6px;font-size:12px}.subjects{grid-template-columns:repeat(3,1fr)}.lessons{grid-template-columns:repeat(2,1fr)}.teachers-track{grid-auto-columns:calc((100% - 30px)/3)}}@media(max-width:780px){.wrap{width:min(100% - 26px,1240px)}.topbar{height:auto;min-height:96px;grid-template-columns:1fr auto;padding:8px 0}header .brand-logo{width:105px;height:78px}.footer .brand-logo{width:150px;height:112px}.nav{grid-column:1/-1;order:3;justify-content:flex-start;overflow:auto;border-top:1px solid #f0f2f4;padding-top:7px}.nav-item{flex:0 0 auto}.dropdown,.subject-menu{display:none}.auth .btn:not(.primary){display:none}.hero{height:465px}.subjects{grid-template-columns:repeat(2,1fr)}.about,.feature-row{grid-template-columns:1fr}.feature-row.reverse .feature-image{order:0}.feature-copy{padding:28px}.lessons{grid-template-columns:1fr 1fr}.teachers-track{grid-auto-columns:75%}.footer-grid{grid-template-columns:1fr 1fr}.footer-grid>div:first-child{grid-column:1/-1}}@media(max-width:520px){header .brand-logo{width:100px;height:75px}.footer .brand-logo{width:140px;height:105px}.brand-copy small{max-width:150px;white-space:normal}.auth .btn.primary{padding:9px 12px}.hero{height:450px}.hero h1{font-size:36px}.hero p{font-size:14px}.section{padding:34px 0}.heading h2,.about-copy h2{font-size:28px}.subjects,.lessons{grid-template-columns:1fr 1fr}.lesson-card{padding:13px;min-height:180px}.teacher-nav{display:none}.teachers-track{grid-auto-columns:84%}.feature-copy{padding:24px}.feature-copy h2{font-size:26px}.mid-copy{padding:44px 25px}.mid-copy h2{font-size:29px}.footer-grid{grid-template-columns:1fr}.footer-grid>div:first-child{grid-column:auto}}
/* V3-37 · Khám phá bài học: trái 6 avatar, phải = 2/3 cột trái */
#bai-hoc .lesson-discovery-layout{display:grid;grid-template-columns:minmax(0,3fr) minmax(300px,2fr);gap:22px;align-items:start}
#bai-hoc .lesson-discovery-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
#bai-hoc .home-discovery-card{min-width:0}
#bai-hoc .lesson-discovery-side{border:1px solid var(--line);border-radius:16px;background:#fff;padding:13px;min-width:0}
#bai-hoc .lesson-discovery-side .lesson-search{max-width:none;margin:0 0 10px}
#bai-hoc .lesson-name-list{display:grid;gap:7px;max-height:515px;overflow:auto;padding-right:2px}
#bai-hoc .lesson-name-row{display:grid;grid-template-columns:25px minmax(0,1fr) 28px;gap:8px;align-items:center;padding:8px 9px;border:1px solid var(--line);border-radius:10px;background:#fff}
#bai-hoc .lesson-name-row.lesson-hidden{display:none!important}
#bai-hoc .lesson-name-dot{width:25px;height:25px;border-radius:50%;display:grid;place-items:center;background:var(--blue2);color:var(--blue);font-weight:900}
#bai-hoc .lesson-name-copy{min-width:0}.lesson-name-copy b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lesson-name-copy small{display:block;color:var(--muted);font-size:9.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bai-hoc .lesson-name-row>a,#bai-hoc .lesson-list-lock{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:#eef5f8;color:var(--blue);font-size:18px;font-weight:900}
#bai-hoc .lesson-list-lock{background:#f3f4f5;color:#818b92;font-size:12px}
/* V3-38 · 3 trạng thái bài học Trang chủ: Xem thử / Khóa / Vào học */
#bai-hoc .home-state-icon{font-size:13px!important;line-height:1;display:grid;place-items:center}
#bai-hoc .home-state-icon.preview,#bai-hoc .home-list-state.preview{background:#eef6fb;color:#235a7d}
#bai-hoc .home-state-icon.learn,#bai-hoc .home-list-state.learn{background:#edf8f2;color:#237052}
#bai-hoc .home-list-state{font-size:12px!important;line-height:1}
@media(max-width:980px){#bai-hoc .lesson-discovery-layout{grid-template-columns:minmax(0,3fr) minmax(270px,2fr)}#bai-hoc .lesson-discovery-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:780px){#bai-hoc .lesson-discovery-layout{grid-template-columns:1fr}#bai-hoc .lesson-discovery-cards{grid-template-columns:repeat(2,minmax(0,1fr))}#bai-hoc .lesson-discovery-side{order:2}#bai-hoc .lesson-name-list{max-height:330px}}
@media(max-width:520px){#bai-hoc .lesson-discovery-cards{gap:9px}#bai-hoc .home-discovery-card{min-height:175px;padding:0}#bai-hoc .home-discovery-card .lesson-thumb{height:108px}#bai-hoc .home-discovery-card .lesson-body{padding:10px}#bai-hoc .home-discovery-card h3{font-size:12px}}

 .home-custom-hero{min-height:350px;background-color:#173d36;background-size:cover}.home-custom-hero .hero-content{min-height:350px}.home-custom-hero .hero-copy{display:block}.home-custom-hero h1,.home-custom-hero p{color:white} .home-custom-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:20px}.home-custom-cards>a{padding:20px;border:1px solid #e3e8ec;border-radius:14px}.home-custom-cards img{max-width:100%;height:160px;object-fit:cover}</style>
<style id="v2109-home-spacing">
.section{padding:22px 0}
#bo-mon.section{padding-top:14px;padding-bottom:14px}
#gioi-thieu.section{padding-top:16px;padding-bottom:18px}
#bai-hoc.section{padding-top:12px;padding-bottom:20px}
#bai-hoc .heading{margin-bottom:10px}
#bai-hoc .heading h2{font-size:26px;line-height:1.18;margin:0;font-weight:800}
#bai-hoc .lesson-search{margin-top:0;margin-bottom:20px}
#bai-hoc + .section.soft{padding-top:12px;padding-bottom:20px}
#bai-hoc + .section.soft .heading{margin-bottom:11px}
#bai-hoc + .section.soft .heading h2{font-size:26px;line-height:1.18;margin:0 0 5px;font-weight:800;letter-spacing:-.02em}
#bai-hoc + .section.soft .heading p{font-size:13px;line-height:1.5;margin:0}
#bai-hoc + .section.soft + .section{padding-top:20px;padding-bottom:22px}
.section-spaced{margin-top:12px}
#bai-hoc + .section.soft + .section + .section.soft{padding-top:18px;padding-bottom:22px}
@media(max-width:780px){
  .section{padding:19px 0}
  #bo-mon.section{padding-top:11px;padding-bottom:11px}
  #gioi-thieu.section{padding-top:13px;padding-bottom:15px}
  #bai-hoc.section,#bai-hoc + .section.soft{padding-top:10px;padding-bottom:17px}
  #bai-hoc .heading h2,#bai-hoc + .section.soft .heading h2{font-size:24px}
}
@media(max-width:520px){
  .section{padding:17px 0}
  #bo-mon.section{padding-top:9px;padding-bottom:9px}
  #gioi-thieu.section{padding-top:11px;padding-bottom:13px}
  #bai-hoc.section,#bai-hoc + .section.soft{padding-top:8px;padding-bottom:15px}
  #bai-hoc .heading h2,#bai-hoc + .section.soft .heading h2{font-size:22px}
}
</style>
<style id="v2113-home-responsive">
/* V2-113: slogan tự xuống dòng và ảnh Giới thiệu luôn nằm trong khung, không chồng chữ */
.brand-copy{min-width:0}
.brand-copy small{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;max-width:220px!important;line-height:1.25}
#gioi-thieu .about-media{width:clamp(250px,32vw,390px)!important;max-width:100%!important;height:auto!important;aspect-ratio:1/1}
@media(max-width:1080px){
  .brand-copy small{max-width:175px!important}
  #gioi-thieu .about{grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);gap:22px}
  #gioi-thieu .about-media{width:clamp(220px,29vw,320px)!important}
}
@media(max-width:780px){
  .brand-copy small{max-width:165px!important}
  #gioi-thieu .about{grid-template-columns:1fr;gap:14px;text-align:center}
  #gioi-thieu .about-media{width:min(260px,70vw)!important}
  #gioi-thieu .about-copy{max-width:620px;margin:auto}
}
@media(max-width:520px){
  .brand-copy small{max-width:135px!important;font-size:9px}
  #gioi-thieu .about-media{width:min(210px,68vw)!important}
}
</style>
<style id="home-teachers-layout-fix">
/* Keep V3-48 teacher cards and scrolling; isolate the full-width viewport. */
#homeTeachers{display:block;clear:both;width:100%;min-width:0;max-width:100%;grid-column:1/-1;column-count:1}
#homeTeachers>.wrap{display:block;min-width:0;grid-template-columns:none;column-count:1}
#homeTeachers>.wrap>.heading{display:block;width:100%;max-width:760px}
#homeTeachers .teachers-wrap{display:block;position:relative;width:100%;max-width:100%;min-width:0;overflow:hidden;grid-column:1/-1;column-count:1;touch-action:pan-y}
#homeTeachers #teacherTrack{display:flex;flex-direction:row;flex-wrap:nowrap;gap:15px;width:max-content;max-width:none;min-width:100%;grid-template-columns:none;column-count:1}
#homeTeachers #teacherTrack>.teacher-card{flex:0 0 350px;width:350px;min-width:0;max-width:none}
#homeTeachers #teacherTrack.is-static{width:100%;transform:none!important;cursor:default}
#homeTeachers #teacherTrack.is-static>.teacher-card{flex:1 1 0;width:auto}
#homeTeachers .teacher-empty{margin:0;padding:20px;background:#fff;border:1px solid var(--line);border-radius:14px;color:var(--muted)}
#homeTeachers #teacherTrack:empty{display:none}
/* V10.12 intro video */
.hn-introvideo{padding-top:18px;padding-bottom:26px}
.hn-iv-head{text-align:center;margin:0 auto 16px}
.hn-iv-eyebrow{display:inline-flex;align-items:center;gap:7px;padding:5px 13px;border-radius:999px;background:var(--blue2);color:var(--blue);font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.hn-iv-head h2{margin:0 0 6px;font-size:clamp(22px,3.4vw,34px);line-height:1.2;color:var(--ink)}
.hn-iv-head p{margin:0;color:var(--text);font-size:clamp(14px,1.7vw,16.5px);line-height:1.6;text-wrap:wrap}
@media(min-width:1100px){.hn-iv-head p{white-space:nowrap}}
.hn-iv-frame{position:relative;width:100%;margin:0 auto;border-radius:28px;overflow:hidden;background:linear-gradient(180deg,#fff,#f1f6fb);border:1px solid #dbe7f0;box-shadow:0 18px 44px rgba(31,87,138,.12),0 3px 10px rgba(31,87,138,.06);aspect-ratio:5/2}
@media(max-width:900px){.hn-iv-frame{aspect-ratio:9/4}}
.hn-iv-frame video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;background:#fff}
.hn-iv-ui{position:absolute;right:14px;bottom:14px;display:flex;gap:8px;z-index:2}
.hn-iv-btn{width:40px;height:40px;border-radius:50%;border:1px solid rgba(35,90,125,.18);background:rgba(255,255,255,.92);color:var(--blue);display:grid;place-items:center;cursor:pointer;box-shadow:0 6px 16px rgba(31,87,138,.16);backdrop-filter:blur(6px);padding:0;transition:transform .15s ease,background .15s ease}
.hn-iv-btn:hover{transform:translateY(-1px);background:#fff}
.hn-iv-btn svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.hn-iv-play{position:absolute;inset:0;margin:auto;width:76px;height:76px;border-radius:50%;border:0;background:rgba(35,90,125,.92);color:#fff;display:none;place-items:center;cursor:pointer;box-shadow:0 14px 34px rgba(31,87,138,.35);z-index:2}
.hn-iv-play svg{width:30px;height:30px;fill:#fff;margin-left:4px}
.hn-iv-frame.is-idle .hn-iv-play{display:grid}
@media(max-width:640px){.hn-introvideo{padding-top:8px;padding-bottom:14px}.hn-iv-frame{border-radius:18px;aspect-ratio:2/1}.hn-iv-btn{width:36px;height:36px}.hn-iv-ui{right:10px;bottom:10px}.hn-iv-play{width:62px;height:62px}}
@media(prefers-reduced-motion:reduce){.hn-iv-btn{transition:none}}
.home-library-banner{padding-top:10px;padding-bottom:10px}
.home-library-banner-link{display:block;border-radius:24px;overflow:hidden;border:1px solid #d7e5ee;box-shadow:0 18px 38px rgba(35,50,65,.08);background:#fff;transition:transform .18s ease, box-shadow .18s ease}
.home-library-banner-link:hover{transform:translateY(-2px);box-shadow:0 22px 46px rgba(35,50,65,.12)}
.home-library-banner-link:focus-visible{outline:3px solid rgba(35,90,125,.28);outline-offset:3px}
.home-library-banner-link img{display:block;width:100%;height:auto;aspect-ratio:2172/483;object-fit:cover}
@media(max-width:520px){.home-library-banner-link{border-radius:18px}}
</style>
<?php if(is_file(__DIR__.'/app-head.php'))include __DIR__.'/app-head.php'; ?></head><body>
<?php $tnmHomeBlocks=[];ob_start();?><header><div class="wrap topbar"><a class="brand" href="index.php"><?php if($logo):?><img class="brand-logo" src="<?=h($logo)?>" alt="<?=h($siteName)?>" decoding="async"><?php else:?><span class="brand-mark">♫</span><?php endif;?><span class="brand-copy"><b><?=h($siteName)?></b><small><?=h($tagline)?></small></span></a><nav class="nav"><?php foreach($menus as $m):$items=home_menu_items($m);?><div class="nav-item"><a class="nav-link" href="<?=h(($m['type']??'blog')==='link'?href0($m['url']??'#'):'blog.php?menu='.urlencode($m['id']??''))?>"><?=h($m['label']??'')?></a><?php if($items):?><div class="dropdown"><?php foreach(array_slice($items,0,9) as $it):?><a class="drop-link" href="<?=h(home_post_url($m,$it))?>"><b><?=h($it['label']??'')?></b><?php if(!empty($it['description'])):?><small><?=h(home_plain($it['description'],82))?></small><?php endif;?></a><?php endforeach;?></div><?php endif;?></div><?php endforeach;?></nav><div class="auth"><?php if($u):?><a class="btn primary" href="<?=h(($u['role']??'')==='admin'?'admin/':(($u['role']??'')==='teacher'?'teacher.php':'learn.php'))?>">Vào tài khoản</a><?php else:?><a class="btn" href="login.php">Đăng nhập</a><a class="btn primary" href="register.php">Đăng ký</a><?php endif;?></div></div></header>
<?php tnm_home_capture($tnmHomeBlocks,'header');?><section class="hero" id="trang-chu"><?php foreach($slides as $i=>$s):?><article class="hero-slide <?=$i===0?'active':''?> <?=empty($s['image'])?'no-image':''?>" data-hero-slide <?=!empty($s['image'])?'data-bg="'.h($s['image']).'"':''?> style="<?=($i===0&&!empty($s['image']))?'background-image:url(\''.h($s['image']).'\')':''?>"><div class="wrap hero-content"><div class="hero-copy"><h1><?=h($s['title']??'')?></h1><p><?=h($s['text']??'')?></p><div class="hero-actions"><a class="btn primary" href="<?=h(href0($s['url']??'#'))?>"><?=h($s['button']??'Khám phá')?></a><a class="btn" href="#bai-hoc">Xem bài học</a></div></div></div></article><?php endforeach;?><div class="hero-dots"><?php foreach($slides as $i=>$s):?><button class="hero-dot <?=$i===0?'active':''?>" data-hero-dot="<?=$i?>" aria-label="Slide <?=$i+1?>"></button><?php endforeach;?></div></section>
<?php tnm_home_capture($tnmHomeBlocks,'hero');?><section class="section" id="bo-mon"><div class="wrap"><div class="subjects"><?php foreach($subjectItems as $it):$label=(string)($it['label']??'Bài viết');?><div class="subject"><a class="subject-main" href="<?=h(tnm_icon_posts_url($it))?>" title="<?=h($label)?>" aria-label="<?=h($label)?>"><span class="subject-icon"><?php if(!empty($it['image'])):?><img src="<?=h($it['image'])?>" alt="<?=h($label)?>" loading="lazy" decoding="async"><?php else:?><?=h(trim((string)($it['emoji']??''))?:home_subject_icon($label.' '.($it['description']??'')))?><?php endif;?></span><b><?=h($label)?></b></a></div><?php endforeach;?></div></div></section>
<?php tnm_home_capture($tnmHomeBlocks,'icons');?><?php if($introVideoOn&&is_file($introVideoFile)):?><section class="section hn-introvideo" id="gioi-thieu-video"><div class="wrap"><div class="hn-iv-head"><h2><?=h($introVideo['title'])?></h2><?php if(trim((string)$introVideo['subtitle'])!==''):?><p><?=h($introVideo['subtitle'])?></p><?php endif;?></div><div class="hn-iv-frame" id="hnIntroVideo"><video muted playsinline webkit-playsinline preload="metadata" poster="assets/intro/hocnhac-intro-poster.jpg?v=<?=$introVideoVer?>" aria-label="Video giới thiệu Học Nhạc"><source src="assets/intro/hocnhac-intro.mp4?v=<?=$introVideoVer?>" type="video/mp4"></video><button type="button" class="hn-iv-play" aria-label="Phát video giới thiệu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg></button><div class="hn-iv-ui"><button type="button" class="hn-iv-btn" data-act="sound" aria-label="Bật tiếng" title="Bật/tắt tiếng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h4l5 4v-13l-5 4z"/><path class="on" d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" style="display:none"/><path class="off" d="M16.5 9.5l5 5m0-5l-5 5"/></svg></button><button type="button" class="hn-iv-btn" data-act="replay" aria-label="Xem lại" title="Xem lại"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5v4.6h4.6"/></svg></button></div></div></div></section><script>(()=>{const box=document.getElementById('hnIntroVideo');if(!box)return;const v=box.querySelector('video'),play=box.querySelector('.hn-iv-play'),snd=box.querySelector('[data-act=sound]'),rep=box.querySelector('[data-act=replay]');let started=false,userPaused=false;const syncSound=()=>{box.querySelector('.on').style.display=v.muted?'none':'';box.querySelector('.off').style.display=v.muted?'':'none';snd.setAttribute('aria-label',v.muted?'Bật tiếng':'Tắt tiếng')};const go=()=>{const r=v.play();if(r&&r.then)r.then(()=>box.classList.remove('is-idle')).catch(()=>box.classList.add('is-idle'))};play.onclick=()=>{userPaused=false;if(v.ended)v.currentTime=0;go()};snd.onclick=()=>{v.muted=!v.muted;syncSound();if(!v.muted&&v.paused)go()};rep.onclick=()=>{v.currentTime=0;userPaused=false;go()};v.addEventListener('ended',()=>{box.classList.remove('is-idle')});box.addEventListener('click',e=>{if(e.target.closest('.hn-iv-ui,.hn-iv-play'))return;if(v.ended){v.currentTime=0;go()}else if(v.paused){go()}else{v.pause()}});v.addEventListener('playing',()=>box.classList.remove('is-idle'));syncSound();if('IntersectionObserver'in window){new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&e.intersectionRatio>=.45){if(!started){started=true;go()}}else if(!v.paused){v.pause();userPaused=true}}),{threshold:[0,.45,.8]}).observe(box)}else{go()}document.addEventListener('visibilitychange',()=>{if(document.hidden&&!v.paused)v.pause()})})();</script><?php endif;?><?php tnm_home_capture($tnmHomeBlocks,'intro_video');?><?php $intro=$introFeatured[0]??null;if($intro):$aboutImg=$intro['image']??'';?><section class="section soft" id="gioi-thieu"><div class="wrap about"><div class="about-media"><?php if($aboutImg):?><img src="<?=h($aboutImg)?>" alt="<?=h($intro['label']??$siteName)?>" loading="lazy" decoding="async"><?php else:?><span class="placeholder">🎼</span><?php endif;?></div><div class="about-copy"><h2><?=h($intro['label']??$siteName)?></h2><p><?=h($intro['description']??$tagline)?></p><a class="btn soft" href="<?=h(home_post_link($intro))?>">Tìm hiểu thêm</a></div></div></section><?php endif;?>
<?php tnm_home_capture($tnmHomeBlocks,'intro');?><section class="section" id="bai-hoc"><div class="wrap">
  <div class="heading left"><h2><?=h((trim((string)($discovery['title']??''))===''||trim((string)($discovery['title']??''))==='Khám phá bài học trước khi bắt đầu')?'Khám phá bài học':$discovery['title'])?></h2></div>
  <?php
  $homeLessonItems=[];
  foreach($visibleLessons as $x){
    $l=$x['lesson'];$c=$x['course'];$cid=$x['course_id'];
    $isFree=(($l['access_type']??'')==='free');
    $guestPreview=!$u&&$isFree&&!empty($l['guest_preview']);
    $learnCourseId=$cid;
    /* V3-40: bài FREE từ Trang chủ phải mở theo đúng ngữ cảnh Phòng học của HV.
       Không truyền giáo trình gốc/private nếu giáo trình đó chỉ dùng để phân loại trong Admin. */
    if($u&&($u['role']??'')==='student'&&$isFree){
      $visibleClassroomIds=[];
      foreach(classroom_courses_for_user($u) as $cc){$ccid=(string)($cc['id']??'');if($ccid!=='')$visibleClassroomIds[$ccid]=true;}
      $matchedVisible='';
      foreach(lesson_course_ids_safe($l) as $lcid){if(isset($visibleClassroomIds[(string)$lcid])){$matchedVisible=(string)$lcid;break;}}
      $learnCourseId=$matchedVisible!==''?$matchedVisible:TNM_FREE_LESSONS_COURSE_ID;
    }
    $learnLink='learn.php?course='.urlencode($learnCourseId).'&lesson='.urlencode($l['id']??'');
    $learnLink.='&direct=1&return='.urlencode($_SERVER['REQUEST_URI']??'index.php');
    $previewLink='preview_lesson.php?lesson='.urlencode($l['id']??'');
    if($u&&($accessibleCourse=tnm_lesson_access_course($u,$l,$learnCourseId))){$homeState='learn';$link='learn.php?course='.urlencode($accessibleCourse['id']).'&lesson='.urlencode($l['id']??'').'&direct=1&return='.urlencode($_SERVER['REQUEST_URI']??'index.php');}
    elseif($guestPreview){$homeState='preview';$link=$previewLink;}
    elseif($isFree){$homeState='learn';$link=$learnLink;}
    else{$homeState='locked';$link='#';}
    $homeLessonItems[]=['lesson'=>$l,'course'=>$c,'course_id'=>$cid,'state'=>$homeState,'link'=>$link,'search'=>tnm_lower(($l['title']??'').' '.($c['instrument']??'').' '.($c['name']??'').' '.($c['category']??''))];
  }
  ?>
  <div class="lesson-discovery-layout">
    <div class="lesson-discovery-cards" id="homeLessonCards">
      <?php foreach(array_slice($homeLessonItems,0,6) as $x):$l=$x['lesson'];$c=$x['course'];$img=trim((string)($l['home_image']??''));?>
      <article class="lesson-card home-discovery-card">
        <div class="lesson-thumb"><?php if($img):?><img src="<?=h($img)?>" alt="<?=h($l['title']??'Bài học')?>" loading="lazy" decoding="async"><?php else:?><span><?=home_subject_icon($c['instrument']??'Âm nhạc')?></span><?php endif;?></div>
        <div class="lesson-body"><h3><?=h($l['title']??$l['name']??'Bài học')?></h3><div class="lesson-foot"><span class="lesson-subject"><?=h($c['instrument']??'Âm nhạc')?></span><?php if(($x['state']??'')==='preview'):?><a class="lesson-go home-state-icon preview" href="<?=h($x['link'])?>" title="Xem thử" aria-label="Xem thử">👁</a><?php elseif(($x['state']??'')==='learn'):?><a class="lesson-go home-state-icon learn" href="<?=h($x['link'])?>" title="<?= $u?'Vào học':'Đăng nhập để vào học' ?>" aria-label="<?= $u?'Vào học':'Đăng nhập để vào học' ?>">▶</a><?php else:?><span class="lesson-go locked home-state-icon" title="Bài học theo quyền / thương mại" aria-label="Bài học đang khóa">🔒</span><?php endif;?></div></div>
      </article>
      <?php endforeach;?>
      <?php if(!$homeLessonItems):?><p class="muted">Admin chưa chọn bài học nào để hiển thị trên Trang chủ.</p><?php endif;?>
    </div>
    <aside class="lesson-discovery-side">
      <?php if(($discovery['show_search']??true)):?><div class="lesson-search"><input id="homeLessonSearch" type="search" placeholder="Tìm bài học, bộ môn, giáo trình..."></div><?php endif;?>
      <div class="lesson-name-list" id="homeLessonNameList">
        <?php foreach($homeLessonItems as $x):$l=$x['lesson'];$c=$x['course'];?>
        <div class="lesson-name-row" data-home-lesson-row data-lesson-search="<?=h($x['search'])?>">
          <span class="lesson-name-dot">♪</span><div class="lesson-name-copy"><b><?=h($l['title']??$l['name']??'Bài học')?></b><small><?=h(($c['instrument']??'Âm nhạc').' · '.($c['name']??''))?></small></div>
          <?php if(($x['state']??'')==='preview'):?><a class="home-list-state preview" href="<?=h($x['link'])?>" title="Xem thử" aria-label="Xem thử">👁</a><?php elseif(($x['state']??'')==='learn'):?><a class="home-list-state learn" href="<?=h($x['link'])?>" title="<?= $u?'Vào học':'Đăng nhập để vào học' ?>" aria-label="<?= $u?'Vào học':'Đăng nhập để vào học' ?>">▶</a><?php else:?><span class="lesson-list-lock home-list-state" title="Bài học theo quyền / thương mại" aria-label="Bài học đang khóa">🔒</span><?php endif;?>
        </div>
        <?php endforeach;?>
      </div>
    </aside>
  </div>
</div></section>
<?php tnm_home_capture($tnmHomeBlocks,'discovery');?><section class="section home-library-banner" id="homeLibraryBanner"><div class="wrap"><a class="home-library-banner-link" href="https://hocnhac.net/thu-vien.php" aria-label="THƯ VIỆN BÀI HỌC"><img src="assets/home-banner-thu-vien-bai-hoc.png" alt="THƯ VIỆN BÀI HỌC" loading="lazy" decoding="async"></a></div></section><?php tnm_home_capture($tnmHomeBlocks,'library_banner');?><section class="section soft" id="homeTeachers"><div class="wrap"><div class="heading left"><h2>Học cùng đội ngũ giáo viên</h2><p>Mỗi học viên có thể lựa chọn giáo viên đồng hành phù hợp với mục tiêu và giáo trình của mình.</p></div><div class="teachers-wrap"><div class="teachers-track" id="teacherTrack"><?php foreach($teachers as $t):$tu=$t['user'];$tp=$t['profile'];$teacherName=home_teacher_text([$tp['display_name']??'',function_exists('user_nickname')?user_nickname($tu):'', $tp['nickname']??'', $tu['name']??''],'Giáo viên');$avatar=trim((string)($tu['avatar']??''));if($avatar==='')$avatar=trim((string)($tp['avatar']??''));if($avatar===''&&function_exists('user_avatar'))$avatar=user_avatar($tu);$profileUrl=trim((string)($tp['profile_url']??''));$email=home_teacher_text([$tu['email']??'', $tp['email']??'']);$specialties=home_teacher_text([$tp['specialties']??'', $tu['specialties']??'']);$address=home_teacher_text([$tu['address']??'', $tp['address']??'']);?><article class="teacher-card"><div class="teacher-card-inner"><div class="teacher-id"><?php if($profileUrl!==''):?><a class="teacher-avatar-link" href="<?=h($profileUrl)?>" title="Xem hồ sơ <?=h($teacherName)?>"><?php endif;?><div class="teacher-avatar"><?php if($avatar):?><img src="<?=h($avatar)?>" alt="<?=h($teacherName)?>" loading="lazy" decoding="async"><?php else:?><span>👨‍🏫</span><?php endif;?></div><?php if($profileUrl!==''):?></a><?php endif;?><div class="code"><?=h(home_teacher_public_code($tu))?></div></div><div class="teacher-profile"><span class="teacher-profile-title"><?=h($teacherName)?></span><div class="teacher-profile-meta"><div><b>Chuyên ngành:</b> <?=h($specialties!==''?$specialties:'—')?></div><div><b>Email:</b> <?=h($email!==''?$email:'—')?></div><div class="teacher-address-row"><b>Địa chỉ:</b> <?=h($address!==''?$address:'—')?></div></div><p class="teacher-profile-bio"><?=h(home_plain(home_teacher_text([$tp['bio']??'', $tp['contract_note']??'']),220))?></p></div></div></article><?php endforeach;?></div><?php if(!$teachers):?><p class="teacher-empty" role="status">Thông tin đội ngũ giáo viên đang được cập nhật.</p><?php endif;?></div></div></section>
<?php tnm_home_capture($tnmHomeBlocks,'teachers');?><?php if($featureA||$featureB):?><section class="section"><div class="wrap"><?php if($featureA):?><article class="feature-row"><div class="feature-copy"><h2><?=h($featureA['label']??'')?></h2><p><?=h(home_plain($featureA['description']??'',220))?></p><div><a class="btn primary" href="<?=h(home_post_link($featureA))?>">Xem thêm</a></div></div><div class="feature-image"><?php if(!empty($featureA['image'])):?><img src="<?=h($featureA['image'])?>" alt="<?=h($featureA['label']??'')?>" loading="lazy" decoding="async"><?php endif;?></div></article><?php endif;?><?php if($featureB):?><article class="feature-row reverse <?=$featureA?'section-spaced':''?>"><div class="feature-copy"><h2><?=h($featureB['label']??'')?></h2><p><?=h(home_plain($featureB['description']??'',220))?></p><div><a class="btn soft" href="<?=h(home_post_link($featureB))?>">Xem thêm</a></div></div><div class="feature-image"><?php if(!empty($featureB['image'])):?><img src="<?=h($featureB['image'])?>" alt="<?=h($featureB['label']??'')?>" loading="lazy" decoding="async"><?php endif;?></div></article><?php endif;?></div></section><?php endif;?>
<?php tnm_home_capture($tnmHomeBlocks,'featured');?><?php if(count($slides)>1):?><section class="section soft"><div class="wrap"><div class="mid-slider" id="midSlider"><?php foreach(array_slice($slides,1,3) as $i=>$s):?><article class="mid-slide <?=$i===0?'active':''?>" data-mid-slide <?=!empty($s['image'])?'data-bg="'.h($s['image']).'"':''?>><div class="mid-copy"><h2><?=h($s['title']??'')?></h2><p><?=h($s['text']??'')?></p><a class="btn primary" href="<?=h(href0($s['url']??'#'))?>"><?=h($s['button']??'Xem thêm')?></a></div></article><?php endforeach;?></div></div></section><?php endif;?>
<?php tnm_home_capture($tnmHomeBlocks,'slides');?><footer class="footer"><div class="wrap"><div class="footer-grid"><div><a class="brand" href="index.php"><?php if($logo):?><img class="brand-logo" src="<?=h($logo)?>" alt="<?=h($siteName)?>" decoding="async"><?php else:?><span class="brand-mark">♫</span><?php endif;?><span class="brand-copy"><b><?=h($siteName)?></b><small><?=h(!empty($home['footer_override_v59'])?$footerTagline:$tagline)?></small></span></a><p><?php if(!empty($settings['hotline'])):?>Hotline: <?=h($settings['hotline'])?><br><?php endif;?><?php if(!empty($settings['email'])):?>Email: <?=h($settings['email'])?><?php endif;?></p></div><div><h4><?=h($home['footer_support_title']??'Hỗ trợ')?></h4><div class="footer-list"><?php foreach($footerSupport as $label=>$url):?><a href="<?=h($url)?>"><?=h($label)?></a><?php endforeach;?></div></div><div><h4><?=h($home['footer_policy_title']??'Chính sách')?></h4><div class="footer-list"><?php foreach($footerPolicy as $label=>$url):?><a href="<?=h($url)?>"><?=h($label)?></a><?php endforeach;?></div></div></div><div class="footer-bottom">© <?=date('Y')?> <?=h($siteName)?></div></div></footer><?php $tnmHomeBlocks['footer']=ob_get_clean();
foreach(($home['sections']??[]) as $custom){$tnmHomeBlocks['custom:'.$custom['id']]=tnm_home_custom_html($custom);}
$tnmRows=tnm_home_layout_rows($home,$tnmHomeBlocks);
// The library image is an independent homepage section, always following discovery.
// Older saved layout_v59 configurations do not include this new section.
$tnmBannerPresent=false;
foreach($tnmRows as $tnmRow){if(($tnmRow['id']??'')==='library_banner'){$tnmBannerPresent=true;break;}}
if(!$tnmBannerPresent){
  foreach($tnmRows as $tnmIndex=>$tnmRow){
    if(($tnmRow['id']??'')==='discovery'){
      array_splice($tnmRows,$tnmIndex+1,0,[['id'=>'library_banner','active'=>true]]);
      break;
    }
  }
}
$tnmVideoPresent=false;
foreach($tnmRows as $tnmRow){if(($tnmRow['id']??'')==='intro_video'){$tnmVideoPresent=true;break;}}
if(!$tnmVideoPresent){
  foreach($tnmRows as $tnmIndex=>$tnmRow){
    if(($tnmRow['id']??'')==='icons'){
      array_splice($tnmRows,$tnmIndex+1,0,[['id'=>'intro_video','active'=>true]]);
      break;
    }
  }
}
if($tnmLayoutCatalog){$tnmBufferedPage=ob_get_contents();preg_match('/<head>(.*?)<\/head>/s',$tnmBufferedPage,$tnmHeadMatch);if($tnmRotationBefore===null)unset($_SESSION['home_feature_rotation']);else $_SESSION['home_feature_rotation']=$tnmRotationBefore;ob_end_clean();header('Content-Type: application/json; charset=utf-8');echo json_encode(['head'=>$tnmHeadMatch[1]??'','blocks'=>$tnmHomeBlocks,'layout'=>$tnmRows,'configured'=>isset($home['layout_v59'])],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);exit;}
foreach($tnmRows as $row){if(($row['active']??true)||in_array($row['id'],['header','footer'],true))echo tnm_home_layout_html($tnmHomeBlocks[$row['id']]??'',$row);}
?>
<script>
(()=>{const hydrateBg=()=>document.querySelectorAll('[data-bg]').forEach(el=>{if(el.dataset.bg&&!el.style.backgroundImage)el.style.backgroundImage='url(\"'+el.dataset.bg.replace(/\"/g,'')+'\")'});const scheduleBg=()=>('requestIdleCallback'in window?requestIdleCallback(hydrateBg,{timeout:1800}):setTimeout(hydrateBg,700));if(document.readyState==='complete')scheduleBg();else window.addEventListener('load',scheduleBg,{once:true});const slides=[...document.querySelectorAll('[data-hero-slide]')],dots=[...document.querySelectorAll('[data-hero-dot]')];let i=0,t=null;const show=n=>{if(!slides.length)return;i=(n+slides.length)%slides.length;slides.forEach((s,k)=>s.classList.toggle('active',k===i));dots.forEach((d,k)=>d.classList.toggle('active',k===i))};const run=()=>{clearInterval(t);if(slides.length>1)t=setInterval(()=>show(i+1),6000)};dots.forEach((d,k)=>d.addEventListener('click',()=>{show(k);run()}));run();const mids=[...document.querySelectorAll('[data-mid-slide]')];if(mids.length>1){let m=0;setInterval(()=>{m=(m+1)%mids.length;mids.forEach((x,k)=>x.classList.toggle('active',k===m))},6500)}})();
</script><script>document.getElementById('homeLessonSearch')?.addEventListener('input',e=>{const q=e.target.value.trim().toLocaleLowerCase('vi');document.querySelectorAll('[data-home-lesson-row]').forEach(row=>row.classList.toggle('lesson-hidden',q&&!row.dataset.lessonSearch.includes(q)));});</script>
<script>
(()=>{
  const track=document.getElementById('teacherTrack');
  if(!track)return;
  const viewport=track.parentElement;
  const originals=Array.from(track.children);
  if(!originals.length)return;
  originals.forEach(card=>card.querySelectorAll('img').forEach(img=>img.draggable=false));
  let x=0,last=performance.now(),hover=false,drag=false,startX=0,startTrackX=0,moved=false,loopWidth=0;
  const speed=16;
  const normalize=()=>{if(loopWidth>0)x=-(((-x%loopWidth)+loopWidth)%loopWidth)};
  const paint=()=>{track.style.transform='translate3d('+x+'px,0,0)'};
  const measure=()=>{
    track.querySelectorAll('[data-teacher-clone]').forEach(card=>card.remove());
    track.classList.remove('is-static');
    const gap=parseFloat(getComputedStyle(track).gap)||15;
    const width=originals.reduce((sum,card)=>sum+card.getBoundingClientRect().width,0)+gap*(originals.length-1);
    x=0;drag=false;track.classList.remove('is-dragging');
    if(width<=viewport.clientWidth){
      loopWidth=0;track.classList.add('is-static');paint();return;
    }
    // Duplicate only an overflowing real row; never show empty fake teachers.
    originals.forEach(card=>{
      const clone=card.cloneNode(true);
      clone.dataset.teacherClone='1';clone.setAttribute('aria-hidden','true');
      clone.querySelectorAll('a,button,input,select,textarea,[tabindex]').forEach(el=>el.tabIndex=-1);
      track.appendChild(clone);
    });
    const firstClone=track.querySelector('[data-teacher-clone]');
    loopWidth=firstClone.offsetLeft-originals[0].offsetLeft;
    paint();
  };
  const tick=now=>{
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(loopWidth>0&&!hover&&!drag){x-=speed*dt;normalize();paint()}
    requestAnimationFrame(tick);
  };
  track.addEventListener('mouseenter',()=>{hover=true});
  track.addEventListener('mouseleave',()=>{hover=false});
  track.addEventListener('pointerdown',e=>{
    if(loopWidth<=0||(e.pointerType==='mouse'&&e.button!==0))return;
    drag=true;moved=false;startX=e.clientX;startTrackX=x;track.classList.add('is-dragging');
    try{track.setPointerCapture(e.pointerId)}catch(_){}
  });
  track.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-startX;if(Math.abs(dx)>4)moved=true;
    x=startTrackX+dx;normalize();paint();if(moved)e.preventDefault();
  });
  const end=e=>{drag=false;track.classList.remove('is-dragging');try{track.releasePointerCapture(e.pointerId)}catch(_){}};
  track.addEventListener('pointerup',end);track.addEventListener('pointercancel',end);
  track.addEventListener('click',e=>{if(moved){e.preventDefault();e.stopPropagation();moved=false}},true);
  if(window.ResizeObserver)new ResizeObserver(measure).observe(viewport);
  else window.addEventListener('resize',measure,{passive:true});
  measure();
  requestAnimationFrame(now=>{last=now;requestAnimationFrame(tick)});
})();
</script></body></html>
