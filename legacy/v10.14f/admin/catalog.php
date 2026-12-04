<?php
require __DIR__.'/../web.php';
web_require(['admin']);
require __DIR__.'/../catalog-lib.php';
$nodes=tnm_catalog_nodes();$lessons=json_read('lessons.json',[]);$links=json_read('catalog_links.json',[]);$catalogPrefs=json_read('catalog_config.json',[]);$catalogOrder=json_read('catalog_order.json',[]);if(!is_array($catalogOrder))$catalogOrder=[];
if($_SERVER['REQUEST_METHOD']==='POST'){
 header('Content-Type: application/json; charset=utf-8');
 try{
  check_csrf($_POST['csrf']??'');$act=(string)($_POST['action']??'');$id=(string)($_POST['id']??'');
  if($act==='save'){
   $name=trim((string)($_POST['name']??''));if($name===''||mb_strlen($name)>110)throw new Exception('Tên danh mục phải từ 1 đến 110 ký tự.');
   $parent=(string)($_POST['parent']??'');$exists=false;foreach($nodes as $n){if($n['id']===$id)$exists=true;}
   if(!$exists)$id='cat_'.bin2hex(random_bytes(6));
   $ids=array_column($nodes,'id');if($parent!==''&&!in_array($parent,$ids,true))throw new Exception('Danh mục cha không tồn tại.');
   if($parent===$id)throw new Exception('Không thể chọn chính mình làm danh mục cha.');
   $check=$parent;$visited=[];while($check!=='') {if($check===$id||isset($visited[$check]))throw new Exception('Không thể tạo vòng lặp danh mục.');$visited[$check]=true;$next='';foreach($nodes as $n)if($n['id']===$check){$next=$n['parent'];break;}$check=$next;}
   $item=['id'=>$id,'parent'=>$parent,'name'=>$name,'hidden'=>($_POST['hidden']??'')==='1'];$updated=false;
   foreach($nodes as &$n)if($n['id']===$id){$n=$item;$updated=true;break;}unset($n);
   if(!$updated)$nodes[]=$item;json_write('catalog_nodes.json',$nodes);
  }elseif($act==='delete'){
   foreach($nodes as $n)if($n['parent']===$id)throw new Exception('Hãy chuyển hoặc xóa danh mục con trước.');
   foreach($links as $ids)if(in_array($id,(array)$ids,true))throw new Exception('Danh mục còn bài học. Hãy gỡ bài trước khi xóa.');
   $nodes=array_values(array_filter($nodes,fn($n)=>$n['id']!==$id));json_write('catalog_nodes.json',$nodes);
  }elseif($act==='move'){
   $index=null;foreach($nodes as $k=>$n)if($n['id']===$id)$index=$k;
   if($index===null)throw new Exception('Không tìm thấy danh mục.');$dir=($_POST['direction']??'')==='up'?-1:1;
   $sibling=[];foreach($nodes as $k=>$n)if($n['parent']===$nodes[$index]['parent'])$sibling[]=$k;
   $at=array_search($index,$sibling,true);$target=$sibling[$at+$dir]??null;
   if($target!==null){$temp=$nodes[$index];$nodes[$index]=$nodes[$target];$nodes[$target]=$temp;json_write('catalog_nodes.json',$nodes);}
  }elseif($act==='assign'){
   $lesson=(string)($_POST['lesson']??'');$known=false;foreach($lessons as $l)if((string)($l['id']??'')===$lesson)$known=true;
   if(!$known)throw new Exception('Bài học không tồn tại.');$selected=json_decode((string)($_POST['selected']??'[]'),true);
   if(!is_array($selected))throw new Exception('Danh sách không hợp lệ.');$allowed=array_column($nodes,'id');
   $links[$lesson]=array_values(array_unique(array_filter($selected,fn($x)=>is_string($x)&&in_array($x,$allowed,true))));json_write('catalog_links.json',$links);
  }elseif($act==='move_catalog_lesson'){
   $folder=(string)($_POST['folder']??'');$lesson=(string)($_POST['lesson']??'');
   if(!in_array($folder,array_column($nodes,'id'),true))throw new Exception('Danh mục không tồn tại.');
   $inFolder=[];foreach($lessons as $l){$lid=(string)($l['id']??'');if($lid!==''&&in_array($folder,(array)($links[$lid]??[]),true))$inFolder[]=$lid;}
   if(!in_array($lesson,$inFolder,true))throw new Exception('Bài không thuộc danh mục này.');
   $saved=array_values(array_filter((array)($catalogOrder[$folder]??[]),fn($v)=>in_array($v,$inFolder,true)));
   $ordered=array_values(array_unique(array_merge($saved,$inFolder)));
   $at=array_search($lesson,$ordered,true);$target=$at+(($_POST['direction']??'up')==='up'?-1:1);
   if($target>=0&&$target<count($ordered)){$tmp=$ordered[$at];$ordered[$at]=$ordered[$target];$ordered[$target]=$tmp;}
   $catalogOrder[$folder]=$ordered;json_write('catalog_order.json',$catalogOrder);
  }elseif($act==='catalog_preferences'){
   $catalogPrefs['show_uncategorized']=($_POST['show_uncategorized']??'')==='1';json_write('catalog_config.json',$catalogPrefs);
  }else throw new Exception('Thao tác không hợp lệ.');
  echo json_encode(['success'=>true],JSON_UNESCAPED_UNICODE);
 }catch(Throwable $e){http_response_code(400);echo json_encode(['success'=>false,'message'=>$e->getMessage()],JSON_UNESCAPED_UNICODE);}exit;
}
$lessons=array_values(array_filter($lessons,fn($l)=>is_array($l)&&isset($l['id'])));
?><!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Danh mục & Phân loại — Học Nhạc</title><style>
*{box-sizing:border-box}body{font-family:system-ui,Arial;margin:0;background:#f3f7fb;color:#263c50}header{background:#fff;padding:18px max(20px,calc((100vw - 1250px)/2));border-bottom:1px solid #dae6ee;display:flex;justify-content:space-between;gap:15px}a{color:#1969a0;text-decoration:none}main{max-width:1250px;margin:25px auto;padding:0 16px}h1{margin:0 0 6px}h2{margin:0 0 12px;font-size:19px}p{color:#718296;margin:6px 0 18px}.grid{display:grid;grid-template-columns:1.2fr 1fr;gap:16px}.panel{padding:20px;border:1px solid #dce7ee;border-radius:14px;background:white;margin-bottom:16px}.node{display:flex;align-items:center;gap:8px;padding:9px;border-bottom:1px solid #edf1f5}.node strong{flex:1;cursor:pointer}.node button{padding:6px 9px}.child{padding-left:29px}.hidden{opacity:.45}.row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.input,select{border:1px solid #cfdce7;border-radius:9px;padding:10px;width:100%;font:inherit}.field{margin:10px 0}.field label{font-weight:650;display:block;margin-bottom:5px}button{background:#166bad;border:0;border-radius:8px;color:#fff;cursor:pointer;padding:10px 13px;font-weight:650}button.secondary{background:#edf4fa;color:#28526e}button.danger{background:#b84e48}button.small{font-size:12px;padding:6px 8px}.outline{border:1px solid #e0e6ef;border-radius:10px;padding:9px;max-height:340px;overflow:auto}.assignment{max-height:340px;overflow:auto}.assignment label{display:block;padding:7px;border-bottom:1px solid #edf1f5}.hint{font-size:13px;color:#647c8b}#toast{min-height:24px;font-weight:650;color:#126d54}.search{margin-bottom:10px}@media(max-width:800px){.grid{grid-template-columns:1fr}.node{flex-wrap:wrap}}

/* Giao diện chọn danh mục theo cây, một mục trên mỗi dòng */
#checks.assignment-tree{max-height:480px;overflow-y:auto;padding:10px;background:#fcfdff;border:1px solid #d8e5ef;border-radius:12px}
.assign-group{margin:4px 0 8px;border-radius:10px;overflow:hidden;border:1px solid #e4ebf2;background:#fff}
.assign-row{display:flex!important;align-items:center;gap:11px;padding:11px 12px!important;min-height:43px;border-bottom:1px solid #edf1f5!important;cursor:pointer;line-height:1.4;font-size:14px;transition:background .1s}
.assign-row:last-child{border-bottom:0!important}
.assign-row:hover{background:#f0f7fe}
.assign-row:has(input:checked){background:#e9f5ff;color:#125b94;font-weight:650}
.assign-row input{flex:0 0 auto;width:17px;height:17px;margin:0;accent-color:#1675bc;cursor:pointer}
.assign-row .assign-name{min-width:0;overflow-wrap:anywhere;flex:1}
.assign-row .assign-count{color:#637d91;font-size:12px;font-weight:500}
.assign-row.level-0{background:#f3f7fb;font-weight:750;color:#284760;border-bottom:1px solid #dde8f0!important}
.assign-row.level-0:has(input:checked){background:#dfeefa}
.assign-row.level-1{font-weight:600}
.assign-row.level-2,.assign-row.level-3{font-weight:450}
.assign-tree-guide{font-size:12px;color:#718296;padding:5px 4px 9px}
.assign-selected-status{padding:8px 10px;background:#f3f8fc;border:1px solid #e1edf5;border-radius:8px;font-size:13px;color:#3a617a;margin-top:8px}
@media(max-width:650px){#checks.assignment-tree{max-height:440px}.assign-row{padding:10px 8px!important;font-size:13px}}
</style></head><body><header><b>HỌC NHẠC · QUẢN TRỊ DANH MỤC</b><div><a href="index.php#courses">← Quản trị</a>　 <a href="../thu-vien.php" target="_blank">Xem thư viện ↗</a></div></header><main><section class="panel"><h2>Thứ tự bài học trong từng danh mục</h2>
<p class="hint">Chọn danh mục và bấm ↑ / ↓ để sắp xếp bài học. Thư viện sẽ hiển thị đúng thứ tự này khi chọn “Theo Admin”. Không thay đổi giáo trình hoặc dữ liệu bài học.</p>
<select class="input" id="orderFolder" onchange="renderCatalogOrder()"></select><div id="catalogOrderList" style="margin-top:9px"></div>
</section><section class="panel"><h2>Hiển thị danh mục đặc biệt</h2>
<label style="display:flex;align-items:center;gap:10px;cursor:pointer"><input type="checkbox" id="showUncategorized" style="width:18px;height:18px" <?=($catalogPrefs['show_uncategorized']??true)!==false?'checked':''?>> Hiển thị “Chưa phân loại” ngoài Thư viện</label>
<p class="hint">Tắt chỉ ẩn mục này khỏi thư viện công khai; không xóa bài học hoặc phân loại trong Admin.</p>
<button type="button" onclick="send('catalog_preferences',{show_uncategorized:document.getElementById('showUncategorized').checked?'1':'0'}).catch(showError)">Lưu hiển thị</button>
</section><h1>Danh mục & Phân loại</h1><p>Tổ chức cây danh mục giống bộ giáo trình. Tạo danh mục con, đổi vị trí, ẩn/hiện, gán một bài vào nhiều danh mục mà không nhân đôi nội dung.</p><div class="grid"><section class="panel"><h2>🗂 Cây danh mục</h2><div class="row"><button onclick="fresh()">＋ Danh mục mới</button><span class="hint">↑ ↓ thay đổi thứ tự cùng cấp</span></div><div id="tree" style="margin-top:13px"></div></section><div><section class="panel"><h2>Thông tin danh mục</h2><form id="editor"><input type="hidden" name="id" id="nodeId"><div class="field"><label>Tên danh mục</label><input class="input" name="name" id="nodeName" required maxlength="110" placeholder="VD: Nhập lễ"></div><div class="field"><label>Danh mục cha</label><select name="parent" id="parent"></select></div><div class="field"><label><input type="checkbox" id="hidden" style="width:auto"> Ẩn khỏi thư viện công khai</label></div><div class="row"><button>Lưu danh mục</button><button type="button" class="secondary" onclick="fresh()">Tạo mới</button><button type="button" class="danger" id="remove" onclick="erase()">Xóa</button></div></form><p class="hint">Không thể xóa danh mục đang có bài học hoặc danh mục con. Đổi tên không làm mất liên kết bài học.</p></section><section class="panel"><h2>📖 Gán bài học vào danh mục</h2><input class="input search" type="search" id="search" placeholder="Tìm bài học..."><select id="lesson" class="input"></select><p class="hint">Chọn một bài, đánh dấu các danh mục tương ứng và lưu. Có thể chọn nhiều mục.</p><div class="assignment-tree" id="checks" aria-label="Cây danh mục phân loại"></div><div class="assign-selected-status" id="selectionStatus">Chưa chọn danh mục nào.</div><div class="row" style="margin-top:12px"><button onclick="saveLinks()">Lưu phân loại bài học</button><span id="linkcount" class="hint"></span></div></section></div></div><div id="toast"></div></main><script>
const nodes=<?=json_encode($nodes,JSON_UNESCAPED_UNICODE|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)?>;
const lessons=<?=json_encode(array_map(fn($l)=>['id'=>(string)$l['id'],'name'=>(string)($l['name']??$l['title']??'')],$lessons),JSON_UNESCAPED_UNICODE|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)?>;
const savedCatalogOrder=<?=json_encode($catalogOrder,JSON_UNESCAPED_UNICODE|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)?>;
const links=<?=json_encode($links,JSON_UNESCAPED_UNICODE|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT)?>;const csrf=<?=json_encode(csrf())?>;
const $=id=>document.getElementById(id);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function send(action,fields){const body=new FormData();body.set('csrf',csrf);body.set('action',action);Object.entries(fields).forEach(([k,v])=>body.set(k,v));const r=await fetch('catalog.php',{method:'POST',body});const j=await r.json();if(!j.success)throw Error(j.message);location.reload()}
function showError(e){$('toast').textContent=e.message;alert(e.message)}
function descendants(id){let ids=new Set([id]),changed=true;while(changed){changed=false;nodes.forEach(n=>{if(ids.has(n.parent)&&!ids.has(n.id)){ids.add(n.id);changed=true}})}return ids}
function render(){const tree=$('tree');tree.innerHTML='';const walk=(parent,depth)=>{nodes.filter(n=>n.parent===parent).forEach(n=>{const div=document.createElement('div');div.className='node '+(depth?'child ':'')+(n.hidden?'hidden':'');div.style.paddingLeft=(depth*22+8)+'px';div.innerHTML='<strong>📁 '+esc(n.name)+'</strong>'+(n.hidden?'<small>Ẩn</small>':'')+' <button class="secondary small" title="Lên">↑</button><button class="secondary small" title="Xuống">↓</button><button class="secondary small" title="Sửa">Sửa</button>';div.querySelector('strong').onclick=()=>edit(n.id);const b=div.querySelectorAll('button');b[0].onclick=()=>send('move',{id:n.id,direction:'up'}).catch(showError);b[1].onclick=()=>send('move',{id:n.id,direction:'down'}).catch(showError);b[2].onclick=()=>edit(n.id);tree.append(div);walk(n.id,depth+1)})};walk('',0);$('parent').innerHTML='<option value="">— Danh mục gốc —</option>'+nodes.map(n=>'<option value="'+esc(n.id)+'">'+esc((nodes.find(p=>p.id===n.parent)?.name||'')+(n.parent?' / ':'')+n.name)+'</option>').join('');renderAssignmentTree();};
function renderAssignmentTree(){
 const container=$('checks');container.innerHTML='';
 const validIds=new Set(nodes.map(n=>n.id));
 const byParent=new Map();nodes.forEach(n=>{const p=validIds.has(n.parent)?n.parent:'';if(!byParent.has(p))byParent.set(p,[]);byParent.get(p).push(n)});
 const visited=new Set();
 function addNode(n,depth,group){
  if(visited.has(n.id))return;visited.add(n.id);
  const row=document.createElement('label');row.className='assign-row level-'+Math.min(depth,4);
  row.style.paddingLeft=(12+Math.min(depth,8)*21)+'px';
  const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.value=n.id;
  checkbox.addEventListener('change',updateSelectionCount);
  const label=document.createElement('span');label.className='assign-name';label.textContent=n.name;
  row.append(checkbox,label);if(n.hidden){const status=document.createElement('span');status.className='assign-count';status.textContent='(Đang ẩn)';row.append(status)}
  group.append(row);
  (byParent.get(n.id)||[]).forEach(child=>addNode(child,depth+1,group));
 }
 (byParent.get('')||[]).forEach(root=>{const group=document.createElement('div');group.className='assign-group';addNode(root,0,group);container.append(group)});
 // Tương thích danh mục cũ có quan hệ cha không hợp lệ, không bỏ sót mục.
 nodes.filter(n=>!visited.has(n.id)).forEach(n=>{const group=document.createElement('div');group.className='assign-group';addNode(n,0,group);container.append(group)});
}
function updateSelectionCount(){
 const selected=[...$('checks').querySelectorAll('input:checked')];
 $('linkcount').textContent=selected.length+' danh mục';
 $('selectionStatus').textContent=selected.length?('Đang chọn '+selected.length+' danh mục: '+selected.slice(0,3).map(c=>nodes.find(n=>n.id===c.value)?.name||'').join(', ')+(selected.length>3?'…':'')):'Chưa chọn danh mục nào.';
}
function fresh(){$('editor').reset();$('nodeId').value='';$('remove').hidden=true;$('parent').querySelectorAll('option').forEach(o=>o.disabled=false)}
function edit(id){const n=nodes.find(n=>n.id===id);if(!n)return;$('nodeId').value=n.id;$('nodeName').value=n.name;$('parent').value=n.parent;$('hidden').checked=n.hidden;$('remove').hidden=false;const blocked=descendants(id);$('parent').querySelectorAll('option').forEach(o=>o.disabled=blocked.has(o.value));$('editor').scrollIntoView({behavior:'smooth',block:'nearest'})}
$('editor').onsubmit=e=>{e.preventDefault();send('save',{id:$('nodeId').value,name:$('nodeName').value,parent:$('parent').value,hidden:$('hidden').checked?'1':'0'}).catch(showError)};
function erase(){const id=$('nodeId').value;if(!id)return;if(confirm('Xóa danh mục đã chọn?'))send('delete',{id}).catch(showError)}
function selectLesson(){const id=$('lesson').value;const arr=links[id]||[];$('checks').querySelectorAll('input').forEach(c=>c.checked=arr.includes(c.value));updateSelectionCount()}
function lessonOptions(){const q=$('search').value.toLocaleLowerCase('vi');const before=$('lesson').value;const filtered=lessons.filter(x=>x.name.toLocaleLowerCase('vi').includes(q));$('lesson').innerHTML=filtered.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');if(filtered.some(x=>x.id===before))$('lesson').value=before;selectLesson()}
function saveLinks(){if(!$('lesson').value)return alert('Vui lòng chọn bài học.');const selected=[...$('checks').querySelectorAll('input:checked')].map(x=>x.value);send('assign',{lesson:$('lesson').value,selected:JSON.stringify(selected)}).catch(showError)}
function renderCatalogOrder(){
 const select=$('orderFolder'),folder=select.value;const group=lessons.filter(l=>(links[l.id]||[]).includes(folder));
 const rank=new Map((savedCatalogOrder[folder]||[]).map((id,i)=>[id,i]));
 group.sort((a,b)=>(rank.get(a.id)??999999)-(rank.get(b.id)??999999)||lessons.indexOf(a)-lessons.indexOf(b));
 $('catalogOrderList').innerHTML=group.length?group.map((l,i)=>'<div class="node"><strong>'+esc(l.name)+'</strong><button type="button" data-move-lesson="'+esc(l.id)+'" data-direction="up" class="secondary small" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-move-lesson="'+esc(l.id)+'" data-direction="down" class="secondary small" '+(i===group.length-1?'disabled':'')+'>↓</button></div>').join(''):'<p class="hint">Không có bài trong danh mục này.</p>';
}
function moveCatalogLesson(id,direction){send('move_catalog_lesson',{folder:$('orderFolder').value,lesson:id,direction}).catch(showError)}
$('orderFolder').innerHTML=nodes.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.name)+'</option>').join('');renderCatalogOrder();
$('catalogOrderList').addEventListener('click',e=>{const btn=e.target.closest('[data-move-lesson]');if(btn)moveCatalogLesson(btn.dataset.moveLesson,btn.dataset.direction);});
$('lesson').onchange=selectLesson;$('search').oninput=lessonOptions;render();fresh();lessonOptions();
</script></body></html>