<?php
require __DIR__."/web.php";
if(!web_user()&&($_GET['direct']??'')==='1'&&!empty($_GET['lesson'])){$_SESSION['tnm_lesson_after_login']=['time'=>time(),'url'=>'learn.php?'.http_build_query(['direct'=>1,'lesson'=>(string)$_GET['lesson'],'course'=>(string)($_GET['course']??''),'return'=>tnm_lesson_return_url($_GET['return']??'index.php')])];}
$u=web_require();
if(($u['role']??'')==='student'&&student_terms_required()&&!agreement_signed($u['id'],'student_terms')){header('Location: /student_terms.php');exit;}
$is_preview=in_array($u['role'],['admin','teacher'],true) && ((($_GET['preview']??'')==='1')||(($_GET['direct']??'')==='1'));
$display_courses=$is_preview ? ($u['role']==='admin' ? json_read('courses.json') : courses_for_user($u)) : (($u['role']??'')==='student' ? classroom_courses_for_user($u) : courses_for_user($u));
 $teacher_embed=($u['role']??'')==='teacher' && ($_GET['teacher_embed']??'')==='1';
$is_student=($u['role']??'')==='student';
$direct_lesson= ($_GET['direct']??'')==='1' && !empty($_GET['lesson']);
$student_status=strtolower(trim((string)($u['approval_status']??'')));
$student_approved=in_array($student_status,['approved','active','đang học','dang hoc'],true) || user_onboarded($u) || trim((string)($u['access_code']??''))!=='';
// Enrollment/giáo trình đã được cấp là bằng chứng quyền học hợp lệ. Điều này cũng tương thích dữ liệu HV cũ.
$learner_ready=!$is_student || $student_approved || count($display_courses)>0;
$birth_year=(int)($u['birth_year']??0); if(!$birth_year && !empty($u['age'])) $birth_year=max(1900,(int)date('Y')-(int)$u['age']);
?>
<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#111827">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="mobile-web-app-capable" content="yes">
<meta name="description" content="Thành Nam Music – Piano Online độc lập">
<link rel="stylesheet" href="assets/front.css?v=<?= substr(hash_file('sha256', __DIR__ . '/assets/front.css'), 0, 16) ?>">
<title>Học Nhạc · Phòng học Piano</title>
<?php if($direct_lesson): ?><style>
/* Direct entry from homepage: retain course API logic but do not show student dashboard. */
body.tnm-direct-lesson .tnm-app>.tnm-sidebar,body.tnm-direct-lesson .tnm-app>.tnm-main{visibility:hidden!important;pointer-events:none!important;}
body.tnm-direct-lesson #tnm-modal.show{visibility:visible!important;pointer-events:auto!important;}
</style><?php endif; ?>
<style>
html,body{margin:0;min-height:100%;background:#f5f7fa}body{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.tnm-app{min-height:100vh}
.learner-sidebar{background:linear-gradient(180deg,#ffffff 0%,#f6f9ff 100%)}.learner-nav{display:grid;gap:9px;margin:18px 0}.learner-nav-btn{border:0;border-radius:14px;padding:13px 14px;text-align:left;font-weight:800;cursor:pointer;display:flex;gap:10px;align-items:center;transition:.18s;color:#243247}.learner-nav-btn:hover{transform:translateX(2px)}.learner-nav-btn[data-student-nav="overview"]{background:#e9f3ff}.learner-nav-btn[data-student-nav="teacher"]{background:#fff3e8}.learner-nav-btn[data-student-nav="lessons"]{background:#f0ebff}.learner-nav-btn[data-student-nav="profile"]{background:#eaf8ef}.learner-nav-btn.active{box-shadow:inset 0 0 0 2px #1f2937,0 5px 18px rgba(31,41,55,.08)}.learner-course-wrap{margin-top:14px;padding-top:14px;border-top:1px solid #dfe6ef}.learner-course-wrap[hidden]{display:none}.learner-sidebar .tnm-course{margin:7px 0;border-color:#e1e7ef;background:#fff}.learner-sidebar .tnm-course:hover{background:#f5f0ff}.student-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:20px 0}.student-card{background:#fff;border:1px solid #e2e8f0;border-radius:17px;padding:18px;box-shadow:0 8px 22px rgba(15,23,42,.04)}.student-card small{display:block;color:#728096;font-weight:800;letter-spacing:.08em;font-size:10px;margin-bottom:8px}.student-card strong{font-size:19px;word-break:break-word}.student-card.teacher{border-top:4px solid #3b82f6}.student-card.course{border-top:4px solid #8b5cf6}.student-card.code{border-top:4px solid #22c55e}.student-welcome{background:linear-gradient(135deg,#fff 0%,#f3f7ff 100%);border:1px solid #dbe5f3;border-radius:22px;padding:26px;max-width:860px}.student-welcome h2{margin:7px 0 10px}.student-welcome p{color:#5f6c7a;line-height:1.65}.student-form{display:grid;gap:13px;margin-top:20px}.student-form label{display:grid;gap:7px;font-weight:700}.student-form input,.student-form select,.student-form textarea{width:100%;box-sizing:border-box;padding:12px 13px;border:1px solid #ccd7e5;border-radius:12px;background:#fff;font:inherit}.student-form textarea{min-height:100px;resize:vertical}.student-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.student-primary{border:0;border-radius:12px;padding:13px 16px;background:#243b80;color:#fff;font-weight:800;cursor:pointer}.student-primary:disabled{opacity:.55;cursor:not-allowed}.student-status{padding:13px 15px;border-radius:13px;background:#fff8df;border:1px solid #f3dda1;color:#725b18;line-height:1.5}.student-status.ok{background:#eaf8ef;border-color:#b9e3c5;color:#216c3a}.student-status.bad{background:#fff0ef;border-color:#efc0bc;color:#923a32}.student-profile{max-width:850px;background:#fff;border:1px solid #e0e7ef;border-radius:20px;padding:22px}.student-profile h2{margin-top:0}.student-readonly{background:#f4f6f8!important;color:#687486}.student-menu-note{color:#6b7788;font-size:12px;line-height:1.5;margin-top:8px}.onboarding-side-note{padding:14px;border-radius:14px;background:#edf4ff;color:#375078;line-height:1.5;font-size:13px;margin-top:18px}
@media(max-width:900px){.learner-sidebar{padding-bottom:14px}.learner-nav{grid-template-columns:repeat(4,minmax(0,1fr));margin:12px 0}.learner-nav-btn{justify-content:center;text-align:center}.learner-course-wrap{margin-top:10px}.student-grid{grid-template-columns:1fr 1fr}}
@media(max-width:620px){.learner-nav{grid-template-columns:1fr}.student-grid,.student-form-grid{grid-template-columns:1fr}.student-welcome,.student-profile{padding:18px}.tnm-top{display:block}.tnm-user-nav{margin-top:10px;display:flex;flex-wrap:wrap;gap:6px}}

/* V2-53 learner layout — compact score/fullscreen display with unified icon bars */
.learner-brand-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.learner-brand-mark{display:block}.learner-logout{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;color:#fff;background:#17202a;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:800;white-space:nowrap}.learner-logout:hover{background:#26313b}
@media(max-width:700px){
  body{background:#f6f7fb}.tnm-app{border-radius:0!important;box-shadow:none!important;min-height:100dvh!important}.tnm-sidebar.learner-sidebar{padding:12px 12px 10px!important}.tnm-brand{margin-bottom:8px!important}.learner-brand-mark{font-size:14px!important}.learner-brand-mark small{font-size:8px!important;letter-spacing:1.7px!important;margin-top:1px!important}.learner-logout{padding:7px 10px;font-size:11px;border-radius:9px}
  .learner-nav{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px!important;margin:8px 0!important}.learner-nav-btn{justify-content:center!important;text-align:center!important;gap:4px!important;padding:9px 5px!important;border-radius:11px!important;font-size:11px!important;line-height:1.15!important;min-height:42px!important}.learner-nav-btn span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.learner-nav-btn.active{box-shadow:inset 0 0 0 1.5px #1f2937,0 3px 10px rgba(31,41,55,.06)!important}
  .learner-course-wrap{margin-top:8px!important;padding-top:9px!important}.learner-course-wrap .tnm-label{font-size:9px!important;letter-spacing:1.6px!important;margin-bottom:5px!important}.learner-sidebar .tnm-course{padding:9px 11px!important;border-radius:10px!important;font-size:13px!important;font-weight:800!important;background:#f2edff!important;border:1px solid #ddd4ff!important;color:#26313b!important;margin:5px 0!important}.learner-sidebar .tnm-course span{font-size:18px;color:#7257d8}
  .tnm-main{padding:12px!important}.tnm-top{padding-bottom:10px!important;margin-bottom:0!important}.tnm-top small{font-size:8px!important;letter-spacing:1.4px!important}.tnm-top h1{font-size:22px!important;line-height:1.12!important;margin:4px 0 2px!important;letter-spacing:-.4px!important}.tnm-top p{font-size:12px!important;line-height:1.35!important;max-width:38rem}.preview-banner{font-size:11px!important;padding:8px 10px!important;margin:8px 0!important}
  .student-grid{grid-template-columns:minmax(0,2fr) minmax(82px,1fr)!important;gap:7px!important;margin:11px 0!important}.student-card{padding:10px 11px!important;border-radius:12px!important;box-shadow:0 4px 12px rgba(15,23,42,.035)!important;min-width:0}.student-card small{font-size:8px!important;letter-spacing:.065em!important;margin-bottom:4px!important}.student-card strong{font-size:13px!important;line-height:1.22!important;word-break:break-word!important}.student-card.teacher{grid-column:1/2}.student-card.course{grid-column:2/3;text-align:center}.student-card.code{grid-column:1/-1}.student-welcome{padding:13px 14px!important;border-radius:14px!important}.student-welcome h2{font-size:16px!important;line-height:1.25!important;margin:2px 0 5px!important}.student-welcome p{font-size:11px!important;line-height:1.45!important;margin:0!important}.student-profile{padding:14px!important;border-radius:14px!important}
  .student-form{gap:9px!important;margin-top:12px!important}.student-form label{gap:5px!important;font-size:12px!important}.student-form input,.student-form select,.student-form textarea{padding:10px 11px!important;border-radius:10px!important;font-size:13px!important}.student-form textarea{min-height:76px!important}.student-primary{padding:11px 14px!important;border-radius:10px!important}.student-status{padding:10px 11px!important;font-size:11px!important;border-radius:10px!important}
}
.teacher-search-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:9px;margin-top:8px}.teacher-search-card{border:1px solid #dbe3ec;background:#fff;border-radius:13px;padding:10px;display:flex;gap:10px;align-items:center;text-align:left;cursor:pointer;color:#27364a}.teacher-search-card:hover{border-color:#8aa5c4;background:#f7fbff}.teacher-search-avatar,.student-profile-avatar{width:44px;height:44px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#edf1f5;font-size:22px;flex:0 0 auto}.teacher-search-avatar img,.student-profile-avatar img{width:100%;height:100%;object-fit:cover}.teacher-search-card b{display:block;font-size:13px}.teacher-search-card small{display:block;color:#718096;font-size:10px;margin-top:2px}.student-avatar-edit{display:flex;align-items:center;gap:12px;padding:10px;border:1px dashed #d7e0e9;border-radius:13px;background:#fafcff}
/* V2-94 · Phòng học gọn, ưu tiên giáo trình → bài học */
.tnm-top{position:relative!important;display:flex!important;align-items:center!important;justify-content:center!important;min-height:48px!important;padding:4px 0 12px!important}.tnm-top>div:first-child{text-align:center!important}.tnm-top h1{margin:0!important;font-size:24px!important}.tnm-top>div:first-child>small,.tnm-top p{display:none!important}.tnm-user-nav{position:absolute!important;right:0!important;top:50%!important;transform:translateY(-50%)!important;display:flex!important;gap:7px!important;align-items:center!important}.tnm-user-mini{white-space:nowrap!important}.learner-brand-mark small{display:none!important}.learner-home-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1px solid #dbe4ee;border-radius:14px;background:#fff;margin:10px 0}.learner-home-summary span{font-size:12px;color:#6b7788;font-weight:800}.learner-home-summary strong{font-size:23px}.learner-home-courses{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:9px;margin-top:10px}.learner-home-course{border:1px solid #dfe5ed;border-radius:13px;background:#fff;padding:12px 13px;display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;cursor:pointer;color:#243247}.learner-home-course:hover{border-color:#9fb2ca;background:#f8fbff}.learner-home-course b{font-size:14px}.learner-home-course small{display:block;color:#788596;margin-top:3px;font-size:10px}.learner-home-course .arrow{font-size:20px;color:#7759c8}.learner-home-empty{padding:16px;border:1px dashed #ccd7e4;border-radius:13px;color:#718096;background:#fafcff}.learner-sidebar .tnm-brand{margin-bottom:10px!important}.learner-nav{margin-top:10px!important}
@media(max-width:700px){.tnm-top{min-height:42px!important;padding:0 0 9px!important}.tnm-top h1{font-size:16px!important;max-width:48vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tnm-user-nav{gap:4px!important}.tnm-user-mini{font-size:10px!important;padding:6px 7px!important}.learner-home-courses{grid-template-columns:1fr!important}.learner-home-course{padding:10px 11px!important}.learner-home-summary{padding:9px 11px!important;margin:7px 0!important}.learner-home-summary strong{font-size:19px!important}}

/* V2-95 · Phòng học dùng Tổng quan làm màn hình chính, bỏ tab Tổng quan/Nội dung bài học */
.learner-nav-secondary:empty{display:none!important}
@media(min-width:701px) and (max-width:1100px){
  .tnm-course-summary{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:7px!important;margin:12px 0!important}
  .tnm-course-summary>div{min-width:0!important;padding:9px 7px!important;border-radius:10px!important;text-align:center!important}
  .tnm-course-summary b{font-size:17px!important;line-height:1.05!important}
  .tnm-course-summary small{font-size:9px!important;line-height:1.15!important;margin-top:3px!important;white-space:nowrap!important}
}

/* V2-96 · Phòng học: hành động luôn ở góc phải + điều hướng giáo trình rõ ràng */
.tnm-user-nav{position:fixed!important;right:max(12px,env(safe-area-inset-right))!important;top:max(9px,env(safe-area-inset-top))!important;transform:none!important;z-index:1200!important;display:flex!important;gap:7px!important;align-items:center!important}
.tnm-course-browsebar{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:0 0 12px;padding:9px 10px;border:1px solid #dfe6ef;border-radius:12px;background:#f8fbff}
.tnm-course-back{border:0;border-radius:9px;padding:8px 10px;background:#263b78;color:#fff;font-weight:800;cursor:pointer;white-space:nowrap}
.tnm-course-switch{display:flex;gap:6px;flex:1;overflow-x:auto;scrollbar-width:thin;padding-bottom:1px}
.tnm-course-switch button{border:1px solid #d7dfeb;background:#fff;border-radius:9px;padding:7px 9px;font-weight:750;color:#334155;white-space:nowrap;cursor:pointer}
.tnm-course-switch button.active{background:#ede9fe;border-color:#b8a8f4;color:#5b3db4}
@media(max-width:700px){.tnm-user-nav{right:max(7px,env(safe-area-inset-right))!important;top:max(6px,env(safe-area-inset-top))!important;gap:4px!important}.tnm-course-browsebar{padding:7px;margin-bottom:9px}.tnm-course-back{padding:7px 8px;font-size:11px}.tnm-course-switch button{padding:6px 8px;font-size:11px}}

/* V2-97 · Phòng học 2 cột: luôn thấy giáo trình và bài học */
.tnm-classroom-split{display:grid;grid-template-columns:minmax(190px,28%) minmax(0,72%);gap:14px;align-items:start;margin-top:10px}.tnm-course-rail{border:1px solid #dde5ef;border-radius:14px;background:#fff;overflow:hidden;position:sticky;top:10px}.tnm-course-rail-title{padding:10px 12px;font-size:11px;font-weight:900;letter-spacing:.08em;color:#607089;background:#f6f8fb;border-bottom:1px solid #e6ebf1;text-transform:uppercase}.tnm-course-rail-list{display:grid;gap:6px;padding:8px}.tnm-course-rail-list button{width:100%;border:1px solid #e1e7ef;border-radius:10px;background:#fff;padding:10px 11px;text-align:left;display:flex;justify-content:space-between;align-items:center;gap:8px;color:#27364a;font-weight:800;cursor:pointer}.tnm-course-rail-list button:hover{background:#f6f3ff;border-color:#cfc3f5}.tnm-course-rail-list button.active{background:#eee9ff;border-color:#b9a9ef;color:#5b3db4}.tnm-course-rail-list button b{font-size:18px;line-height:1}.tnm-course-detail{min-width:0}.tnm-course-detail-head h2{margin:0 0 9px;font-size:20px;line-height:1.25}.tnm-course-summary{margin-top:0!important}.tnm-course-detail .tnm-lessons{margin-top:10px}
@media(max-width:760px){.tnm-classroom-split{grid-template-columns:minmax(125px,36%) minmax(0,64%);gap:8px}.tnm-course-rail{position:static}.tnm-course-rail-title{padding:8px;font-size:9px}.tnm-course-rail-list{padding:6px;gap:5px}.tnm-course-rail-list button{padding:8px 7px;font-size:11px;border-radius:8px}.tnm-course-detail-head h2{font-size:15px;margin-bottom:7px}.tnm-course-summary{gap:5px!important}.tnm-course-summary>div{padding:7px 4px!important}.tnm-course-summary b{font-size:15px!important}.tnm-course-summary small{font-size:8px!important}}
@media(max-width:480px){.tnm-classroom-split{grid-template-columns:minmax(105px,34%) minmax(0,66%);gap:6px}.tnm-course-rail-list button{font-size:10px;padding:7px 6px}.tnm-course-detail-head h2{font-size:14px}.tnm-lesson-card{padding-left:8px!important;padding-right:8px!important}}

/* V2-98 · Phòng học liền mạch + bài học yêu thích */
.tnm-open-course-bar{margin-bottom:0!important;border-radius:14px 14px 0 0!important;padding:13px 15px!important}
.tnm-open-course-bar span{font-size:14px!important;letter-spacing:.035em!important;color:#44546a!important}
.tnm-classroom-split{margin-top:0!important}
.tnm-course-rail{border-top:0!important;border-radius:0 0 14px 14px!important}
.tnm-course-rail-title{display:none!important}
.tnm-course-rail-list{padding-top:9px!important}
.tnm-course-detail{padding-top:11px!important}
.tnm-course-detail-head h2{text-align:center!important;font-size:18px!important;margin:0 0 9px!important}
.tnm-lesson-row{display:grid;grid-template-columns:minmax(0,1fr) 36px;gap:6px;align-items:stretch}
.tnm-lesson-row .tnm-lesson-card{width:100%;min-width:0}
.tnm-lesson-card strong{font-size:13px!important;line-height:1.25!important}
.tnm-fav-btn{border:1px solid #ead7df;background:#fff;border-radius:10px;color:#b9a2aa;font-size:20px;cursor:pointer;display:grid;place-items:center;min-height:42px;transition:.15s}
.tnm-fav-btn:hover{background:#fff5f8;border-color:#e5b6c7}.tnm-fav-btn.active{color:#e11d48;background:#fff1f5;border-color:#f4afc2}
.tnm-favorites-section{margin-top:13px}.tnm-favorites-bar{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1px solid #e5ddec;border-radius:14px;background:#fbf8ff;color:#46385c;cursor:pointer;text-align:left}
.tnm-favorites-bar span{font-size:13px;font-weight:900;letter-spacing:.035em}.tnm-favorites-bar strong{font-size:20px}
.tnm-favorites-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:7px;padding:8px 2px 0}.tnm-favorites-section.collapsed .tnm-favorites-list{display:none}
.tnm-favorite-item{display:grid;grid-template-columns:minmax(0,1fr) 34px;gap:5px}.tnm-favorite-open{border:1px solid #e1e6ed;background:#fff;border-radius:10px;padding:9px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;cursor:pointer;color:#27364a}.tnm-favorite-open strong{display:block;font-size:12px}.tnm-favorite-open small{display:block;font-size:9px;color:#7a8795;margin-top:2px}.tnm-favorite-open em{font-style:normal;font-size:18px;color:#8065c6}.tnm-favorite-remove{border:1px solid #f0c6d2;background:#fff4f7;color:#e11d48;border-radius:10px;font-size:16px;cursor:pointer}.tnm-favorites-empty{grid-column:1/-1;padding:9px 11px;color:#7b8794;font-size:11px}
@media(max-width:760px){.tnm-open-course-bar{padding:10px 11px!important}.tnm-open-course-bar span{font-size:12px!important}.tnm-course-detail-head h2{font-size:14px!important}.tnm-lesson-card strong{font-size:11px!important}.tnm-lesson-row{grid-template-columns:minmax(0,1fr) 30px;gap:4px}.tnm-fav-btn{font-size:17px;border-radius:8px}.tnm-favorites-bar{padding:9px 10px}.tnm-favorites-bar span{font-size:11px}.tnm-favorites-bar strong{font-size:17px}.tnm-favorites-list{grid-template-columns:1fr}}
@media(max-width:480px){.tnm-course-rail-list button{font-size:10px!important}.tnm-lesson-card strong{font-size:10px!important}}

/* V3-37 · HV: thêm Trang chủ sau Thông tin cá nhân */
.learner-nav-student-top{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:4px 0 14px!important;max-width:900px}
.learner-nav-student-top .learner-nav-btn{justify-content:center;text-align:center;min-height:44px;padding:10px 12px;border-radius:12px}
.learner-nav-student-top .learner-nav-btn[data-student-nav="overview"]{background:#e9f3ff}
.learner-nav-student-top .learner-nav-btn[data-student-nav="teacher"]{background:#fff3e8}
.learner-nav-student-top .learner-nav-btn[data-student-nav="profile"]{background:#eaf8ef}
@media(max-width:700px){.learner-nav-student-top{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px!important;margin:3px 0 10px!important;max-width:none}.learner-nav-student-top .learner-nav-btn{min-height:40px!important;padding:8px 5px!important;font-size:10.5px!important;line-height:1.15!important}.learner-nav-student-top .learner-nav-btn span{white-space:normal!important;overflow:visible!important;text-overflow:clip!important}}

</style>
<?php if($teacher_embed): ?>
<style>
/* Teacher classroom: keep only the course rail and lesson column. */
html,body{margin:0!important;padding:0!important;background:#f8fafc!important}
.tnm-app{display:block!important;grid-template-columns:minmax(0,1fr)!important;min-height:100vh!important}
.tnm-app>.tnm-sidebar,.tnm-user-nav{display:none!important}
.tnm-app>.tnm-main{margin:0!important;padding:14px!important;width:100%!important;min-width:0!important;max-width:none!important}
.tnm-classroom-split{display:grid!important;grid-template-columns:minmax(150px,28%) minmax(0,1fr)!important;gap:16px!important}
.tnm-course-rail,.tnm-course-detail,.tnm-lessons,.tnm-lesson-row{min-width:0!important}
.tnm-lesson-card{width:100%!important;min-width:0!important}
.tnm-lesson-card>span{display:block!important;min-width:0!important;overflow:hidden!important;flex:1!important}
.tnm-lesson-card>span>small{display:block!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;max-width:100%!important;line-height:1.5!important;max-height:1.5em!important}
@media(max-width:600px){.tnm-classroom-split{grid-template-columns:minmax(100px,32%) minmax(0,1fr)!important;gap:8px!important}.tnm-app>.tnm-main{padding:8px!important}.tnm-course-rail-list button{padding:9px 7px!important;font-size:11px!important}.tnm-lesson-card{padding:10px 8px!important}.tnm-lesson-card>em{font-size:10px!important}.tnm-course-summary{gap:4px!important}.tnm-course-summary>div{padding:8px!important}}
</style>
<?php endif; ?>
<?php if(is_file(__DIR__.'/app-head.php'))include __DIR__.'/app-head.php'; ?></head>
<body<?= $direct_lesson ? ' class="tnm-direct-lesson"' : '' ?>>
<div class="tnm-app">
  <aside class="tnm-sidebar learner-sidebar">
    <div class="tnm-brand learner-brand-row"><span class="learner-brand-mark">🎵 <strong>HỌC NHẠC</strong></span></div>
    <?php if($learner_ready): ?>
      <div class="learner-course-wrap" id="learnerCourseWrap" hidden>
        <div class="tnm-label">GIÁO TRÌNH ĐƯỢC MỞ</div>
        <div id="tnm-course-list"><?php foreach($display_courses as $c): ?><button class="tnm-course" data-id="<?=h($c['id'])?>"><?=h($c['name'])?><span>›</span></button><?php endforeach; ?><?php if(!$display_courses): ?><div class="tnm-empty">Bạn chưa được cấp giáo trình.</div><?php endif; ?></div>
      </div>
    <?php else: ?>
      <div class="onboarding-side-note"><b>Bước đầu tiên</b><br>Chọn mã giáo viên phù hợp và gửi mục tiêu học. GV sẽ chọn giáo trình sau khi xem yêu cầu của bạn.</div>
      <div id="tnm-course-list" style="display:none"></div>
    <?php endif; ?>
  </aside>
  <main class="tnm-main">
    <header class="tnm-top"><div><h1 id="tnm-title"><?= $learner_ready ? 'Xin chào '.h(user_nickname($u)) : 'Chào mừng bạn 🎹' ?></h1><p id="tnm-sub"></p></div><div class="tnm-user-nav"><?php if(!$is_student): ?><a class="tnm-user-mini" href="<?=h($u['role']==='teacher'?'teacher.php':'admin/')?>">Quản lý</a><?php endif; ?><a class="tnm-user-mini" href="login.php?logout=1">Thoát</a></div></header>
    <?php if($learner_ready && $is_student): ?>
      <nav class="learner-nav learner-nav-student-top" aria-label="Điều hướng phòng học">
        <button class="learner-nav-btn" type="button" data-student-nav="overview">🎹 <span>Phòng học</span></button>
        <button class="learner-nav-btn" type="button" data-student-nav="teacher">👨‍🏫 <span>Giáo viên đồng hành</span></button>
        <button class="learner-nav-btn" type="button" data-student-nav="profile">👤 <span>Thông tin cá nhân</span></button>
        <a class="learner-nav-btn" href="index.php">🏠 <span>Trang chủ</span></a>
      </nav>
    <?php endif; ?>
    <div class="preview-banner" style="<?= $is_preview ? "display:block" : "display:none" ?>">👁 <b>Chế độ xem trước</b> · Đây là giao diện thực tế học viên nhìn thấy. Không thay đổi dữ liệu học viên.</div>
    <div id="tnm-view">
    <?php if(!$learner_ready && $is_student): ?>
      <div class="student-welcome" style="margin-top:22px">
        <div class="tnm-welcome-icon">🎹</div><h2>Chào mừng bạn đến với Học Nhạc</h2>
        <p>Chọn giáo viên bằng <b>Mã GV, số điện thoại hoặc Biệt danh</b>. Danh sách gợi ý chỉ hiển thị Biệt danh + Mã GV để giữ riêng tư số điện thoại. Chưa cần chọn giáo trình; GV sẽ chọn sau khi xem mục tiêu của bạn.</p>
        <form class="student-form" id="studentJoinForm">
          <label>Chọn giáo viên để học thử<input id="trialTeacherQuery" name="teacher_query" required placeholder="Nhập Mã GV / SĐT / Biệt danh"></label><div id="trialTeacherSuggestions" class="teacher-search-list"></div>
          <label>Bạn muốn yêu cầu gì / mục tiêu của bạn?<textarea id="trialNote" name="note" placeholder="Ví dụ: học piano từ đầu, đọc nốt, đệm hát, luyện kỹ thuật..."><?=h($u['personal_request']??'')?></textarea></label>
          <button class="student-primary" id="studentJoinSubmit" type="submit">Gửi yêu cầu để GV duyệt</button>
          <div id="trialMsg"></div>
        </form>
      </div>
    <?php else: ?>
      <div id="studentHomeSeed"></div>
    <?php endif; ?>
    </div>
  </main>
  <div id="tnm-modal" class="tnm-modal"><div class="tnm-modal-box"><button id="tnm-close" aria-label="Đóng">×</button><div id="tnm-lesson"></div></div></div>
</div>
<script>window.TNM_TEACHER_EMBED=<?= $teacher_embed ? 'true':'false' ?>;window.TNM_DIRECT_LESSON=<?= $direct_lesson ? 'true':'false' ?>;window.TNM_LESSON_RETURN=<?=json_encode(tnm_lesson_return_url($_GET['return']??'index.php'),JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)?>;window.TNM400={ajax:'api/index.php',nonce:'<?=h(csrf())?>',preview:<?= $is_preview ? 'true':'false' ?>,role:'<?=h($u['role']??'')?>',osmd:'assets/osmd/'};window.TNMStudentUser=<?=json_encode(['name'=>$u['name']??user_nickname($u),'nickname'=>user_nickname($u),'username'=>$u['username']??'','phone'=>$u['phone']??'','birth_year'=>$birth_year,'gender'=>$u['gender']??'other','address'=>$u['address']??'','avatar'=>user_avatar($u),'access_code'=>$u['access_code']??''],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)?>;</script>
<?php require __DIR__ . '/lesson-modules/loader.php'; ?>
<script src="assets/auto-piano-accompaniment.js?v=<?= substr(hash_file('sha256', __DIR__ . '/assets/auto-piano-accompaniment.js'), 0, 16) ?>"></script>
<script src="assets/lesson-media-policy.js?v=924"></script>
<script src="assets/front.js?v=<?= substr(hash_file('sha256', __DIR__ . '/assets/front.js'), 0, 16) ?>"></script>
<script src="assets/piano-hands.js?v=<?= substr(hash_file('sha256', __DIR__ . '/assets/piano-hands.js'), 0, 16) ?>"></script>
<script>
document.addEventListener('DOMContentLoaded',()=>{
  const ready=<?= $learner_ready ? 'true':'false' ?>,isStudent=<?= $is_student ? 'true':'false' ?>,csrf='<?=h(csrf())?>';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  let studentCourses=[],studentTeacherState={teachers:[],companions:[],request:null,leave_request:null};
  function setStudentNav(page){document.querySelectorAll('[data-student-nav]').forEach(b=>b.classList.toggle('active',b.dataset.studentNav===page));const wrap=document.getElementById('learnerCourseWrap');if(wrap)wrap.hidden=true;}
  function teacherCodes(){let a=(studentTeacherState.companions||[]).map(x=>x.code).filter(Boolean);if(!a.length)a=studentCourses.map(c=>c.teacher_code).filter(Boolean);return [...new Set(a)];}
  function teacherCode(){const a=teacherCodes();return a.length?a.join(' · '):'Chưa có GV đồng hành';}
  function requestLabel(r){if(!r)return '';const labels={pending_teacher:'Đã gửi yêu cầu, đang chờ GV duyệt.',forwarded:'Yêu cầu đang chờ GV hoàn tất.',approved:'GV đã duyệt và đã mở lớp học.',teacher_rejected:'GV đã từ chối yêu cầu. Bạn có thể chọn GV khác.',admin_rejected:'Yêu cầu cũ chưa được duyệt. Bạn có thể chọn GV khác.'};const ok=r.status==='approved',bad=['teacher_rejected','admin_rejected'].includes(r.status);return '<div class="student-status '+(ok?'ok':bad?'bad':'')+'"><b>'+esc(r.teacher_code||'GV')+'</b><br>'+esc(labels[r.status]||r.status||'')+'</div>'; }
  function loadTeacherState(){if(!isStudent)return Promise.resolve(studentTeacherState);return fetch('api/index.php?action=student_onboarding_data',{credentials:'same-origin',cache:'no-store'}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data?.message||'Không tải được danh sách GV.');studentTeacherState=j.data||studentTeacherState;return studentTeacherState;});}
  function teacherChoiceCard(x){
    const nick=x.nickname||x.code||'Giáo viên',av=x.avatar?'<img src="'+esc(x.avatar)+'" alt="">':'👨‍🏫';
    return '<button type="button" class="teacher-search-card" data-teacher-choice="'+esc(x.code||nick)+'" data-search="'+esc((nick+' '+(x.code||'')).toLowerCase())+'"><span class="teacher-search-avatar">'+av+'</span><span><b>'+esc(nick)+'</b><small>'+esc(x.code||'Mã GV đang cập nhật')+'</small></span></button>';
  }
  function bindTeacherChoices(inputId,listId,excludeIds=[]){
    const input=document.getElementById(inputId),list=document.getElementById(listId);if(!input||!list)return;
    const initialHtml=list.innerHTML,excluded=new Set((excludeIds||[]).map(String));let searchTimer=0,searchSeq=0;
    list.addEventListener('click',e=>{const btn=e.target.closest?.('[data-teacher-choice]');if(!btn||!list.contains(btn))return;input.value=btn.dataset.teacherChoice||'';input.focus();list.querySelectorAll('.teacher-search-card').forEach(x=>x.classList.toggle('selected',x===btn));});
    input.addEventListener('input',()=>{
      const raw=(input.value||'').trim(),q=raw.toLowerCase();clearTimeout(searchTimer);
      if(!q){list.innerHTML=initialHtml;return;}
      let visible=0;list.querySelectorAll('.teacher-search-card').forEach(btn=>{const show=(btn.dataset.search||'').includes(q);btn.hidden=!show;if(show)visible++;});
      if(q.length<3||visible>0)return;
      const seq=++searchSeq;searchTimer=setTimeout(()=>fetch('api/index.php?action=student_search_teachers&q='+encodeURIComponent(raw),{credentials:'same-origin',cache:'no-store'}).then(r=>r.json()).then(j=>{
        if(seq!==searchSeq||!j.success)return;const rows=(j.data?.teachers||[]).filter(x=>!excluded.has(String(x.id)));
        list.innerHTML=rows.length?rows.map(teacherChoiceCard).join(''):'<div class="student-status">Không tìm thấy GV phù hợp. Kiểm tra lại Mã GV, SĐT hoặc Biệt danh.</div>';
      }).catch(()=>{}),220);
    });
  }
  function renderOverview(){
    setStudentNav('overview');
    const title=document.getElementById('tnm-title');if(title)title.textContent='Xin chào '+(window.TNMStudentUser.nickname||window.TNMStudentUser.name||(isStudent?'Học viên':'Giáo viên'));
    const sub=document.getElementById('tnm-sub');if(sub)sub.textContent='';
    const courseCards=studentCourses.length?studentCourses.map(c=>'<button class="learner-home-course" type="button" data-home-course="'+esc(c.id)+'"><span><b>'+esc(c.name||'Giáo trình')+'</b><small>'+esc(c.teacher_code||c.level||'Chọn để xem bài học được mở')+'</small></span><span class="arrow">›</span></button>').join(''):'<div class="learner-home-empty">Chưa có giáo trình được mở.</div>';
    let extra='';
    if(isStudent){const noTeacher=teacherCodes().length===0;extra='<div class="student-grid"><div class="student-card teacher"><small>GIÁO VIÊN ĐỒNG HÀNH</small><strong>'+esc(teacherCode())+'</strong></div><div class="student-card code"><small>MÃ HỌC VIÊN</small><strong>'+esc(window.TNMStudentUser.access_code||'Chưa cấp')+'</strong></div></div>'+(noTeacher?'<div class="student-welcome"><h2>Chọn giáo viên đồng hành</h2><p>Bạn chưa có giáo viên đồng hành.</p><button class="student-primary" type="button" id="goTeacherCompanion">Chọn GV đồng hành</button></div>':'');}
    document.getElementById('tnm-view').innerHTML='<div class="learner-home-summary"><span>GIÁO TRÌNH ĐƯỢC MỞ</span><strong>'+studentCourses.length+'</strong></div><div class="learner-home-courses">'+courseCards+'</div>'+extra;
    document.querySelectorAll('[data-home-course]').forEach(btn=>btn.addEventListener('click',()=>{const source=document.querySelector('.tnm-course[data-id="'+CSS.escape(btn.dataset.homeCourse)+'"]');if(source)source.click();}));
    document.getElementById('goTeacherCompanion')?.addEventListener('click',renderTeacherCompanion);
  }
  function renderTeacherCompanion(){
    if(!isStudent)return;
    setStudentNav('teacher');
    const sub=document.getElementById('tnm-sub');if(sub)sub.textContent='';
    loadTeacherState().then(d=>{
      const current=(d.companions||[]),hasCurrent=current.length>0,leave=d.leave_request||null;
      const leavePending=leave&&leave.status==='pending_teacher';
      const currentHtml=hasCurrent
        ? '<div class="teacher-current-list">'+current.map(x=>'<div class="student-status ok teacher-current-card"><span class="teacher-search-avatar">'+(x.avatar?'<img src="'+esc(x.avatar)+'" alt="">':'👨‍🏫')+'</span><span><b>'+esc(x.nickname||x.code||'Giáo viên')+'</b><br><small>'+esc(x.code||'')+'</small></span></div>').join('')+'</div>'
        : '<div class="student-status">Bạn chưa có GV đồng hành.</div>';
      let leaveHtml='';
      if(hasCurrent){
        const leaveLabel=leavePending?'Yêu cầu xin nghỉ đã gửi, đang chờ Giáo viên đồng hành xác nhận.':(leave&&leave.status==='teacher_rejected'?'Giáo viên chưa đồng ý yêu cầu xin nghỉ. Bạn vẫn đang học với giáo viên hiện tại.':'');
        leaveHtml=(leaveLabel?'<div class="student-status '+(leave&&leave.status==='teacher_rejected'?'bad':'')+'" style="margin-top:10px">'+esc(leaveLabel)+'</div>':'')+
          '<div class="student-welcome" style="margin-top:12px"><b>Mỗi học viên chỉ có 1 Giáo viên đồng hành</b><p>Trong thời gian học, bạn không thể chọn thêm giáo viên khác. Nếu muốn đổi giáo viên, hãy gửi yêu cầu xin nghỉ; sau khi giáo viên hiện tại duyệt, hệ thống mới mở lại chức năng tìm giáo viên.</p>'+
          (leavePending?'':'<form id="studentLeaveTeacherForm" class="student-form"><label>Lý do xin nghỉ / đổi giáo viên<textarea name="note" placeholder="Bạn có thể ghi ngắn gọn lý do..."></textarea></label><button class="student-primary" type="submit">Gửi yêu cầu xin nghỉ</button><div id="studentLeaveMsg"></div></form>')+'</div>';
      }
      if(hasCurrent){
        document.getElementById('tnm-view').innerHTML='<div class="student-profile"><h2>👨‍🏫 Giáo viên đồng hành</h2>'+currentHtml+leaveHtml+'</div>';
        document.getElementById('studentLeaveTeacherForm')?.addEventListener('submit',e=>{
          e.preventDefault();const f=new FormData(e.target);f.append('action','student_request_teacher_leave');f.append('csrf',csrf);
          fetch('api/index.php',{method:'POST',body:f}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data?.message||'Không gửi được yêu cầu.');return loadTeacherState();}).then(()=>renderTeacherCompanion()).catch(err=>{const box=document.getElementById('studentLeaveMsg');if(box)box.innerHTML='<div class="student-status bad">'+esc(err.message)+'</div>';});
        });
        return;
      }
      const available=d.teachers||[],cards=available.length?available.map(teacherChoiceCard).join(''):'<div class="student-status">Hiện chưa có giáo viên được duyệt.</div>';
      const locked=d.request&&['pending_teacher','forwarded'].includes(d.request.status),pendingValue=d.request?.teacher_code||'';
      document.getElementById('tnm-view').innerHTML=
        '<div class="student-profile"><h2>👨‍🏫 Giáo viên đồng hành</h2>'+currentHtml+
        (d.request?'<div style="margin-top:10px">'+requestLabel(d.request)+'</div>':'')+
        '<div class="student-welcome" style="margin-top:12px"><b>Kết nối 2 chiều</b><p><b>Học viên:</b> chỉ chọn 1 Giáo viên đồng hành tại một thời điểm.<br><b>Giáo viên:</b> có thể chủ động nhận nhiều học viên.</p></div>'+
        '<form class="student-form" id="studentTeacherForm"><label>Tìm giáo viên<input id="teacherQuery" name="teacher_query" value="'+esc(pendingValue)+'" '+(locked?'disabled':'')+' required placeholder="Mã GV / SĐT / Biệt danh"></label>'+
        '<div id="teacherSuggestions" class="teacher-search-list">'+cards+'</div>'+
        '<label>Bạn muốn yêu cầu gì / mục tiêu của bạn?<textarea name="note" placeholder="Ví dụ: học piano từ đầu, đọc nốt, đệm hát, luyện kỹ thuật...">'+esc(window.TNMStudentUser.personal_request||'')+'</textarea></label>'+
        '<button class="student-primary" type="submit" '+(locked?'disabled':'')+'>'+(locked?'Đang chờ GV duyệt':'Gửi yêu cầu đến GV')+'</button><div id="studentTeacherMsg"></div></form></div>';
      bindTeacherChoices('teacherQuery','teacherSuggestions',[]);
      document.getElementById('studentTeacherForm')?.addEventListener('submit',e=>{
        e.preventDefault();const f=new FormData(e.target);f.append('action','student_request_teacher');f.append('csrf',csrf);
        fetch('api/index.php',{method:'POST',body:f}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data?.message||'Không gửi được yêu cầu.');return loadTeacherState();}).then(()=>renderTeacherCompanion()).catch(err=>{const box=document.getElementById('studentTeacherMsg');if(box)box.innerHTML='<div class="student-status bad">'+esc(err.message)+'</div>';});
      });
    }).catch(err=>document.getElementById('tnm-view').innerHTML='<div class="student-status bad">'+esc(err.message)+'</div>');
  }
  window.TNMRenderLearnerOverview=renderOverview;
  function renderLessonsHome(){setStudentNav('lessons');const sub=document.getElementById('tnm-sub');if(sub)sub.textContent='';document.getElementById('tnm-view').innerHTML='<div class="learner-home-summary"><span>GIÁO TRÌNH ĐƯỢC MỞ</span><strong>'+studentCourses.length+'</strong></div><div class="learner-home-empty">Chọn một giáo trình ở danh sách để xem các bài học được mở.</div>'}
  function renderProfile(){
    if(!isStudent)return;
    setStudentNav('profile');const u=window.TNMStudentUser;

    document.getElementById('tnm-sub').textContent='Cập nhật ảnh đại diện, biệt danh, thông tin và mật khẩu đăng nhập.';
    const avatar=u.avatar?'<img id="studentAvatarPreview" src="'+esc(u.avatar)+'" alt="">':'<span id="studentAvatarFallback">👤</span><img id="studentAvatarPreview" src="" alt="" style="display:none">';
    document.getElementById('tnm-view').innerHTML=
      '<div class="student-profile"><h2>👤 Thông tin cá nhân</h2><form id="studentProfileForm" class="student-form" enctype="multipart/form-data">'+
      '<label>Ảnh đại diện<div class="student-avatar-edit"><span class="student-profile-avatar">'+avatar+'</span><span><input id="studentAvatarInput" type="file" name="avatar_file" accept="image/jpeg,image/png,image/webp"><small class="student-menu-note">Để trống sẽ giữ ảnh hiện tại; nếu chưa có ảnh sẽ dùng icon mặc định.</small></span></div></label>'+ 
      '<div class="student-form-grid"><label>Tên Biệt danh<input name="nickname" value="'+esc(u.nickname||u.name||'')+'" placeholder="Để trống sẽ ẩn SĐT khi hiển thị"></label><label>Năm Sinh<input name="birth_year" type="number" min="1900" max="<?=date('Y')?>" value="'+esc(u.birth_year)+'" required></label><label>Giới tính<select name="gender"><option value="male" '+(u.gender==='male'?'selected':'')+'>Nam</option><option value="female" '+(u.gender==='female'?'selected':'')+'>Nữ</option><option value="other" '+(!u.gender||u.gender==='other'?'selected':'')+'>Khác / không nêu</option></select></label><label>Số điện thoại đã xác minh<input class="student-readonly" value="'+esc(u.phone)+'" readonly><span class="student-menu-note">SĐT là định danh đăng nhập; muốn đổi SĐT cần xác minh lại qua quản trị.</span></label></div>'+ 
      '<label>Địa chỉ<input name="address" value="'+esc(u.address)+'" required></label>'+ 
      '<label>Mã học viên<input class="student-readonly" value="'+esc(u.access_code||'Chưa cấp')+'" readonly><span class="student-menu-note">Mã HV do hệ thống quản lý; giáo viên quản lý học viên chủ yếu bằng SĐT, còn Biệt danh dùng để hiển thị riêng tư.</span></label>'+ 
      '<hr style="border:0;border-top:1px solid #e6ebf1;width:100%"><div class="student-form-grid"><label>Mật khẩu hiện tại<input type="password" name="current_password" autocomplete="current-password" placeholder="Chỉ nhập khi đổi mật khẩu"></label><label>Mật khẩu mới<input type="password" name="new_password" minlength="8" autocomplete="new-password"></label></div><label>Xác nhận mật khẩu mới<input type="password" name="confirm_password" minlength="8" autocomplete="new-password"></label>'+ 
      '<button class="student-primary">Lưu thay đổi</button><div id="profileMsg"></div></form></div>';
    const ai=document.getElementById('studentAvatarInput'),ap=document.getElementById('studentAvatarPreview'),af=document.getElementById('studentAvatarFallback');
    ai?.addEventListener('change',()=>{const file=ai.files?.[0];if(!file)return;const url=URL.createObjectURL(file);if(ap){ap.src=url;ap.style.display='block'}if(af)af.style.display='none';});
    document.getElementById('studentProfileForm').addEventListener('submit',e=>{
      e.preventDefault();const f=new FormData(e.target);f.append('action','student_account_update');f.append('csrf',csrf);
      fetch('api/index.php',{method:'POST',body:f}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data.message);window.TNMStudentUser={...window.TNMStudentUser,...j.data.user,name:j.data.user.nickname||j.data.user.name||j.data.user.username};document.getElementById('profileMsg').innerHTML='<div class="student-status ok">Đã cập nhật thông tin cá nhân.</div>';}).catch(err=>document.getElementById('profileMsg').innerHTML='<div class="student-status bad">'+esc(err.message)+'</div>');
    });
  }
  if(window.TNM_DIRECT_LESSON){const qs=new URLSearchParams(location.search);window.TNMOpenDirectLesson(qs.get('lesson'),qs.get('course')||'');return;}
  if(ready){const coursePromise=fetch('api/index.php?action=me_courses',{credentials:'same-origin',cache:'no-store'}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data?.message||'Không tải được giáo trình.');studentCourses=j.data?.courses||[];if(isStudent&&j.data?.user?.access_code)window.TNMStudentUser.access_code=j.data.user.access_code;return j;});const teacherPromise=isStudent?loadTeacherState():Promise.resolve(null);Promise.allSettled([coursePromise,teacherPromise]).then(()=>{renderOverview();const qs=new URLSearchParams(location.search),course=qs.get('course'),lesson=qs.get('lesson'),targetCourse=course||(studentCourses[0]?.id||'');if(targetCourse){setTimeout(()=>{if(typeof window.TNMOpenCourse==='function')window.TNMOpenCourse(targetCourse);else{const cb=document.querySelector('.tnm-course[data-id="'+CSS.escape(targetCourse)+'"]');if(cb)cb.click();}if(lesson){const obs=new MutationObserver(()=>{const lb=document.querySelector('.tnm-lesson-card[data-id="'+CSS.escape(lesson)+'"]');if(lb){obs.disconnect();setTimeout(()=>lb.click(),100);}});obs.observe(document.getElementById('tnm-view'),{childList:true,subtree:true});setTimeout(()=>obs.disconnect(),10000);}},80)}});document.querySelectorAll('[data-student-nav]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.studentNav==='overview'){setStudentNav('overview');const first=studentCourses[0]?.id||'';if(first&&typeof window.TNMOpenCourse==='function')window.TNMOpenCourse(first);else renderOverview();}else if(b.dataset.studentNav==='teacher')renderTeacherCompanion();else if(b.dataset.studentNav==='profile')renderProfile()}));document.querySelectorAll('.tnm-course').forEach(b=>b.addEventListener('click',()=>{}))}
  else if(isStudent){
    const statusBox=document.getElementById('trialMsg'),teacherInput=document.getElementById('trialTeacherQuery'),suggestions=document.getElementById('trialTeacherSuggestions'),submit=document.getElementById('studentJoinSubmit');
    function showReq(r){
      if(!r)return;
      const labels={pending_teacher:'Đã gửi yêu cầu đến GV, đang chờ giáo viên duyệt.',forwarded:'Yêu cầu cũ đang chờ giáo viên hoàn tất duyệt vào lớp.',approved:'Giáo viên đã duyệt. Hệ thống đang mở lớp học cho bạn.',teacher_rejected:'Giáo viên đã từ chối yêu cầu. Bạn có thể chọn GV khác và gửi lại.',admin_rejected:'Yêu cầu cũ chưa được duyệt. Bạn có thể chọn GV khác và gửi lại.'};
      const ok=r.status==='approved',bad=['teacher_rejected','admin_rejected'].includes(r.status);
      statusBox.innerHTML='<div class="student-status '+(ok?'ok':bad?'bad':'')+'"><b>'+esc(r.teacher_nickname||r.teacher_code||'GV')+'</b><br>'+esc(labels[r.status]||r.status)+'</div>';
      const locked=['pending_teacher','forwarded','approved'].includes(r.status);
      teacherInput.disabled=locked;submit.disabled=locked;if(r.teacher_code)teacherInput.value=r.teacher_code;if(ok)setTimeout(()=>location.reload(),650);
    }
    fetch('api/index.php?action=student_onboarding_data',{credentials:'same-origin',cache:'no-store'}).then(r=>r.json()).then(j=>{
      const d=j.data||{},ts=d.teachers||[];
      suggestions.innerHTML=ts.length?ts.map(teacherChoiceCard).join(''):'<div class="student-status">Hiện chưa có GV được duyệt.</div>';
      bindTeacherChoices('trialTeacherQuery','trialTeacherSuggestions');
      showReq(d.request);
    }).catch(err=>statusBox.innerHTML='<div class="student-status bad">'+esc(err.message)+'</div>');
    document.getElementById('studentJoinForm')?.addEventListener('submit',e=>{
      e.preventDefault();const f=new FormData(e.target);f.append('action','student_request_teacher');f.append('csrf',csrf);
      fetch('api/index.php',{method:'POST',body:f}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data.message);return fetch('api/index.php?action=student_onboarding_data',{credentials:'same-origin',cache:'no-store'})}).then(r=>r.json()).then(j=>showReq(j.data?.request)).catch(err=>statusBox.innerHTML='<div class="student-status bad">'+esc(err.message)+'</div>');
    });
  }
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('service-worker.js').catch(()=>{});
</script>
</body>
</html>
