<?php
require __DIR__.'/web.php';
$u=web_require(['teacher']);
$full=user_by_id($u['id'])??$u;
$approved=teacher_approved($full);
$alreadySigned=agreement_signed($u['id'],'teacher_contract');
$viewSigned=$alreadySigned&&(($_GET['view']??'')==='1');
if($approved&&$alreadySigned&&!$viewSigned){header('Location: /teacher.php');exit;}
$contract=agreement_content('teacher_contract');if($contract==='')$contract='Không tìm thấy nội dung hợp đồng.';
$legal=trim((string)($full['legal_name']??''));
$phone=phone_digits($full['phone']??'');
$status=(string)($full['approval_status']??'pending');
$profile=teacher_profile($u['id'])??[];
$specialties=trim((string)($profile['specialties']??''));
$contractMode=trim((string)($profile['contract_mode']??($full['contract_mode']??'')));
$center=trim((string)($profile['center']??($full['center']??'')));
$contractNote=trim((string)($profile['contract_note']??($full['contract_note']??($full['personal_request']??''))));
$experienceYears=(int)($profile['experience_years']??($full['experience_years']??0));
$needsUpdate=agreement_needs_reaccept($u['id'],'teacher_contract');
?>
<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Đăng ký hợp đồng giảng dạy · Học Nhạc</title><style>
*{box-sizing:border-box}body{margin:0;background:#f4f6f8;color:#17212b;font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif}.wrap{max-width:1000px;margin:28px auto;padding:0 16px}.brand{font-weight:900;letter-spacing:.12em;margin-bottom:12px}.card{background:#fff;border:1px solid #e1e7eb;border-radius:20px;padding:22px;box-shadow:0 10px 34px #0000000d}.head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}.head h1{margin:0 0 8px;font:500 32px Georgia,serif}.muted{color:#687581;line-height:1.55}.contract{margin:18px 0;padding:18px;border:1px solid #dfe5e9;border-radius:14px;background:#fbfcfd;max-height:50vh;overflow:auto;white-space:pre-wrap;line-height:1.58;font-size:14px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.field{display:grid;gap:6px;margin:12px 0}.field input,.field select,.field textarea{padding:12px;border:1px solid #ccd6dd;border-radius:10px;font:inherit;background:#fff}.field textarea{min-height:105px;resize:vertical}.field input[readonly]{background:#f4f6f8;color:#58636d}.check{display:flex;gap:10px;align-items:flex-start;padding:13px;border:1px solid #eadfbf;border-radius:12px;background:#fffaf0;line-height:1.5}.check input{margin-top:4px}.btn{width:100%;margin-top:14px;padding:13px;border:0;border-radius:11px;background:#17212b;color:#fff;font-weight:800;cursor:pointer}.btn.light{background:#eef2f4;color:#26323a}.meta{font-size:12px;color:#687581;margin-top:12px}.msg{margin:12px 0;padding:13px;border-radius:10px;line-height:1.5}.msg.err{background:#fff0ed;color:#9b3b2d}.msg.ok{background:#eaf6ed;color:#315d3d}.msg.wait{background:#fff8e6;color:#7b5b13;border:1px solid #f1dfaa}@media(max-width:700px){.wrap{margin:0;padding:0}.card{border-radius:0;min-height:100vh}.grid{grid-template-columns:1fr}.head{display:block}.contract{max-height:46vh}}
</style></head><body><div class="wrap"><div class="brand">HỌC NHẠC · QUYỀN GIÁO VIÊN</div><div class="card"><div class="head"><div><h1>Đăng ký hợp đồng giảng dạy</h1><div class="muted">Đọc nội dung cam kết bên dưới, xác nhận thông tin tài khoản và gửi cho Admin quản trị duyệt. Sau khi được duyệt, lần đăng nhập tiếp theo anh/chị sẽ vào trực tiếp khu vực Giáo viên.</div></div><div class="meta">Mã GV: <b><?=h($u['access_code']??'')?></b></div></div><div class="contract"><?=h($contract)?></div>
<?php if($needsUpdate): ?><div class="msg wait"><b>Điều khoản dành cho Giáo viên đã được Admin quản trị cập nhật.</b><br>Vui lòng đọc lại nội dung mới và xác nhận lại để tiếp tục sử dụng hệ thống.</div><?php endif; ?>
<?php if($alreadySigned && !$approved): $signed=agreement_latest($u['id'],'teacher_contract'); ?>
<div class="msg wait"><b>Đã gửi hợp đồng và đang chờ Admin quản trị duyệt.</b><br>Thời gian gửi: <?=h($signed['accepted_at']??'')?>. Khi được duyệt, hãy đăng nhập lại để vào khu vực Giáo viên.</div>
<a class="btn light" style="display:block;text-align:center;text-decoration:none" href="login.php?logout=1">Đăng xuất</a>
<?php elseif($alreadySigned && $viewSigned): $signed=agreement_latest($u['id'],'teacher_contract'); ?>
<div class="msg ok">Đã ký điện tử lúc <?=h($signed['accepted_at']??'')?>.</div><button class="btn" type="button" onclick="window.print()">In / Lưu PDF bản xác nhận</button><div class="meta"><a href="teacher.php">← Quay lại Quyền giáo viên</a></div>
<?php else: ?>
<div id="msg"></div><form id="signForm">
<div class="grid"><div class="field"><label>Họ và tên *</label><input name="legal_name" value="<?=h($legal)?>" required autocomplete="name" placeholder="Nhập đầy đủ họ và tên"></div><div class="field"><label>Số điện thoại *</label><input name="phone" value="<?=h($phone)?>" required inputmode="tel" readonly></div></div>
<div class="field"><label>Chuyên môn Giáo viên *</label><input name="specialties" value="<?=h($specialties)?>" required placeholder="Ví dụ: Piano, Organ, Thanh nhạc, Guitar..."></div>
<div class="field"><label>Số năm kinh nghiệm dạy học *</label><input name="experience_years" type="number" min="0" max="60" step="1" value="<?=h($experienceYears)?>" required placeholder="Ví dụ: 5"><div class="muted" style="font-size:12px">Tính theo thời gian đã có hợp đồng giảng dạy tại đơn vị trước đây, số năm sau khi tốt nghiệp đúng chuyên ngành, hoặc thời gian đã trực tiếp dạy học viên offline. Khi cần, Admin quản trị có thể liên hệ xác minh hồ sơ.</div></div>
<div class="grid"><div class="field"><label>Chọn hình thức giảng dạy *</label><select name="contract_mode" id="contractMode" required><option value="">Chọn hình thức</option><option value="online" <?=$contractMode==='online'?'selected':''?>>Giảng dạy Online</option><option value="center" <?=$contractMode==='center'?'selected':''?>>Giảng dạy tại Trung tâm / Cơ sở gần nhất</option><option value="both" <?=$contractMode==='both'?'selected':''?>>Cả Online và Trung tâm</option></select></div><div class="field"><label>Trung tâm / cơ sở gần nhất nếu có</label><input name="center" value="<?=h($center)?>" placeholder="Tên cơ sở / khu vực gần nhất"></div></div>
<div class="field"><label>Thông tin hợp đồng, thời gian có thể dạy và ghi chú *</label><textarea name="contract_note" required placeholder="Ví dụ: các khung giờ có thể dạy, hình thức hợp tác, nhu cầu/ghi chú thêm..."><?=h($contractNote)?></textarea></div>
<div class="field"><label>Mật khẩu tài khoản *</label><input name="current_password" type="password" required autocomplete="current-password"></div>
<label class="check"><input type="checkbox" name="agree" value="1" required><span>Tôi xác nhận đã đọc toàn bộ Bản Cam kết & Quy tắc hoạt động dành cho Giáo viên và đã điền đúng, đầy đủ, trung thực các thông tin trong hồ sơ giảng dạy. Tôi đồng ý ký điện tử và gửi hồ sơ để Admin quản trị phê duyệt.</span></label><button class="btn">Ký & Gửi hồ sơ</button></form>
<?php endif; ?>
<div class="meta">SĐT tài khoản: <?=h(mask_phone($phone))?> · Mã văn bản: <?=h(substr(agreement_hash('teacher_contract'),0,16))?>…</div></div></div>
<?php if(!$alreadySigned): ?><script>
let csrf='';fetch('api/index.php?action=session').then(r=>r.json()).then(j=>csrf=j.data.csrf);document.getElementById('signForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);f.append('action','sign_teacher_contract');f.append('csrf',csrf);fetch('api/index.php',{method:'POST',body:f}).then(r=>r.json()).then(j=>{if(!j.success)throw Error(j.data?.message||'Không thể gửi hợp đồng');document.getElementById('msg').innerHTML='<div class="msg ok">Đã gửi hợp đồng. Hồ sơ đang chờ Admin quản trị duyệt…</div>';setTimeout(()=>location.href=j.data.next||'teacher_contract.php?pending=1',600)}).catch(err=>document.getElementById('msg').innerHTML='<div class="msg err">'+String(err.message).replace(/[<>]/g,'')+'</div>')});
</script><?php endif; ?></body></html>
