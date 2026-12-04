<?php
// Independent icon CMS; migration copies legacy content once, never changes menus.
function tnm_icon_posts_read(){
 if(is_file(DATA_DIR.'/icon_posts.json'))return json_read('icon_posts.json',['entries'=>[]]);
 if(!is_dir(DATA_DIR))@mkdir(DATA_DIR,0755,true);
 $lock=@fopen(DATA_DIR.'/.icon-posts-migration.lock','c');if(!$lock)return ['entries'=>[]];
 flock($lock,LOCK_EX);
 if(is_file(DATA_DIR.'/icon_posts.json')){$data=json_read('icon_posts.json',['entries'=>[]]);}
 else{
  $data=['version'=>1,'entries'=>[]];$home=json_read('home.json',['menus'=>[]]);
  foreach($home['menus']??[] as $menu){
   if(tnm_lower(trim((string)($menu['label']??'')))!=='bộ môn')continue;
   $categories=!empty($menu['blogs']);
   foreach(($categories?$menu['blogs']:($menu['items']??[])) as $i=>$item){
    $item['id']='icon_'.substr(hash('sha256',(string)($menu['id']??'').':'.(string)($item['id']??$i)),0,16);
    $item['type']=$categories?'category':'article';$item['active']=($item['active']??true)&&(($item['status']??'published')!=='draft');
    $item['order']=$item['order']??(($i+1)*10);unset($item['url']);
    $data['entries'][]=$item;
   }break;
  }
  if(!$data['entries'])foreach(['Piano','Guitar','Thanh nhạc','Violin','Trống','Nhạc lý'] as $i=>$label)$data['entries'][]=['id'=>'icon_default_'.$i,'type'=>'category','label'=>$label,'emoji'=>'','image'=>'','active'=>true,'order'=>($i+1)*10,'posts'=>[]];
  json_write('icon_posts.json',$data);
 }
 flock($lock,LOCK_UN);fclose($lock);return $data;
}
function tnm_icon_posts_public(){
 $entries=array_values(array_filter(tnm_icon_posts_read()['entries']??[],fn($x)=>($x['active']??true)&&($x['status']??'published')!=='draft'));
 usort($entries,fn($a,$b)=>(int)($a['order']??0)<=>(int)($b['order']??0));return $entries;
}
function tnm_icon_posts_url($entry){$id=urlencode((string)($entry['id']??''));return 'blog.php?menu=icons-v57&blog='.$id.(($entry['type']??'article')==='article'?'&post='.$id:'');}
function tnm_icon_posts_menu(){
 $blogs=[];foreach(tnm_icon_posts_public() as $entry){$b=$entry;$b['active']=true;
  $b['posts']=($entry['type']??'article')==='category'?($entry['posts']??[]):[array_merge($entry,['status'=>'published','url'=>''])];
  $blogs[]=$b;
 }return ['id'=>'icons-v57','label'=>'Bài viết icon','blogs'=>$blogs,'items'=>[]];
}
