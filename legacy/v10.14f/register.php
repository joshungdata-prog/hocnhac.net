<?php require __DIR__.'/web.php'; if(current_user()){header('Location: '.post_auth_redirect_for(current_user()));exit;}
$cur=(int)date('Y');
?><!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0b57d0"><title>Đăng ký · Học Nhạc</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:linear-gradient(160deg,#eaf2ff,#f7f5f0 60%);font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1d2b3a;display:grid;place-items:center;padding:20px}
.card{width:min(460px,100%);background:#fff;border:1px solid #e3e9f2;border-radius:24px;padding:28px 24px;box-shadow:0 18px 50px rgba(11,40,100,.12)}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.12em;color:#0b57d0}.brand img{width:40px;height:40px;border-radius:10px}
h1{margin:14px 0 4px;font-size:28px}p.sub{margin:0 0 18px;color:#5b6b82;font-size:14px}
.f{margin-bottom:13px}label{display:block;font-size:13px;font-weight:700;margin-bottom:5px}label i{font-style:normal;font-weight:500;color:#7a8aa0}
input,select{width:100%;padding:13px 14px;border:1px solid #d5deea;border-radius:12px;font:inherit;font-size:16px;background:#fff}
input:focus,select:focus{outline:2px solid #0b57d033;border-color:#0b57d0}
.pw{position:relative}.pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:none;font-size:18px;padding:8px;cursor:pointer}
.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.btn{width:100%;margin-top:6px;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#0b57d0,#00a2ff);color:#fff;font:700 16px system-ui,sans-serif;cursor:pointer}
.btn:disabled{opacity:.6}.links{margin-top:14px;display:grid;gap:8px;text-align:center;font-size:14px}.links a{color:#0b57d0;text-decoration:none}
#msg .error{background:#fdecea;color:#b3261e;padding:10px 12px;border-radius:10px;margin-bottom:10px;font-size:14px}#msg .success{background:#e6f6ec;color:#12683a;padding:10px 12px;border-radius:10px;margin-bottom:10px}
</style><?php if(is_file(__DIR__.'/app-head.php'))include __DIR__.'/app-head.php'; ?></head><body>
<form class="card" id="regForm" autocomplete="on"><div class="brand"><img src="assets/icons/icon-192.png" alt="">HỌC NHẠC</div><h1>Đăng ký</h1><p class="sub">Chỉ mất 20 giây. Đăng ký xong là vào học ngay.</p><div id="msg"></div>
<div class="f"><label for="phone">Số điện thoại *</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="0988xxxxxx"></div>
<div class="f"><label for="pw">Mật khẩu * <i>(từ 6 ký tự)</i></label><div class="pw"><input id="pw" name="password" type="password" minlength="6" required autocomplete="new-password"><button type="button" id="eye" aria-label="Hiện mật khẩu">👁</button></div></div>
<div class="f"><label for="nick">Tên gọi (biệt danh) *</label><input id="nick" name="nickname" maxlength="60" required placeholder="Tên hiển thị của bạn"></div>
<div class="f"><label for="addr">Địa chỉ *</label><input id="addr" name="address" required placeholder="Tỉnh/Thành phố, khu vực" autocomplete="address-level1"></div>
<div class="row"><div class="f"><label for="by">Năm sinh <i>(tùy chọn)</i></label><input id="by" name="birth_year" type="number" inputmode="numeric" min="1900" max="<?=$cur?>" placeholder="VD: 2012"></div>
<div class="f"><label for="interest">Môn học <i>(tùy chọn)</i></label><select id="interest" name="interest"><option value="">Chưa chọn</option><option>Piano</option><option>Keyboard / Đệm hát</option><option>Kèn đồng</option><option>Trống</option><option>Band / Tổng phổ</option><option>Xướng âm</option></select></div></div>
<input type="hidden" name="role" value="student"><button class="btn" id="go">Tạo tài khoản</button>
<div class="links"><a href="login.php">Đã có tài khoản? Đăng nhập</a><a href="forgot.php">Quên mật khẩu?</a><a href="register-teacher.php">Bạn là giáo viên? Đăng ký giáo viên</a><a href="index.php">← Về trang chủ</a></div></form>
<script>
const $=s=>document.querySelector(s);let csrf='';
fetch('api/index.php?action=session',{credentials:'same-origin'}).then(r=>r.json()).then(s=>{csrf=s.data.csrf});
$('#eye').onclick=()=>{const i=$('#pw');const show=i.type==='password';i.type=show?'text':'password';$('#eye').textContent=show?'🙈':'👁'};
$('#regForm').addEventListener('submit',e=>{e.preventDefault();const b=$('#go');b.disabled=true;$('#msg').innerHTML='';
 const f=new FormData(e.target);f.append('action','register');f.append('csrf',csrf);
 fetch('api/index.php',{method:'POST',body:f,credentials:'same-origin'}).then(r=>r.json()).then(j=>{if(!j.success)throw Error((j.data&&j.data.message)||'Không đăng ký được');
  $('#msg').innerHTML='<div class="success">'+(j.data.message||'Thành công')+'</div>';location.href=(j.data.logged_in?(j.data.next||'learn.php'):'login.php?registered=1');})
 .catch(err=>{$('#msg').innerHTML='<div class="error">'+String(err.message).replace(/</g,'&lt;')+'</div>';b.disabled=false;});});
</script></body></html>
