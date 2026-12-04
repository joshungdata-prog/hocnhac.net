<?php
function tnm_home_base_order(){return ['header','hero','icons','intro_video','intro','discovery','library_banner','teachers','featured','slides','footer'];}
function tnm_home_capture(&$blocks,$id){$blocks[$id]=ob_get_clean();ob_start();}
function tnm_home_layout_detect_device(){
 $ua=strtolower((string)($_SERVER['HTTP_USER_AGENT']??''));
 if(isset($_GET['home_device'])){ $d=strtolower(trim((string)$_GET['home_device'])); if(in_array($d,['desktop','tablet','mobile'],true)) return $d; }
 if(str_contains($ua,'ipad')||str_contains($ua,'tablet')) return 'tablet';
 if(str_contains($ua,'mobile')||str_contains($ua,'iphone')||str_contains($ua,'android')) return 'mobile';
 return 'desktop';
}
function tnm_home_layout_rows($home,$blocks){
 $configured=$home['layout_v59']??null;
 $deviceLayouts=$home['layout_v60_devices']??null;
 if(is_array($deviceLayouts)){
  $device=tnm_home_layout_detect_device();
  $candidate=$deviceLayouts[$device]??($device==='mobile'?($deviceLayouts['tablet']??null):null)??($deviceLayouts['desktop']??null);
  if(is_array($candidate)&&$candidate)$configured=$candidate;
 }
 $rows=[];$seen=[];
 foreach(is_array($configured)?$configured:array_map(fn($id)=>['id'=>$id,'active'=>true],tnm_home_base_order()) as $row){
  $id=(string)($row['id']??'');if(isset($seen[$id])||!isset($blocks[$id]))continue;$seen[$id]=true;$rows[]=$row;
 }
 foreach(['header','library_banner','footer'] as $id)if(isset($blocks[$id])&&!isset($seen[$id]))$rows[]=['id'=>$id,'active'=>true];
 $header=array_values(array_filter($rows,fn($x)=>$x['id']==='header'));$footer=array_values(array_filter($rows,fn($x)=>$x['id']==='footer'));$middle=array_values(array_filter($rows,fn($x)=>!in_array($x['id'],['header','footer'],true)));
 return array_merge($header,$middle,$footer);
}
function tnm_home_layout_html($html,$row){
 if(!$html)return ''; $style=$row['style']??[];$css='';
 if(in_array($style['align']??'', ['left','center','right'],true))$css.='text-align:'.$style['align'].';';
 foreach(['background'=>'background-color','color'=>'color'] as $key=>$property)if(preg_match('/^#[0-9a-f]{6}$/i',(string)($style[$key]??'')))$css.=$property.':'.$style[$key].';';
 if(isset($style['padding']))$css.='padding-top:'.max(0,min(120,(int)$style['padding'])).'px;padding-bottom:'.max(0,min(120,(int)$style['padding'])).'px;';
 return preg_replace_callback('/<(header|section|footer)\b/',fn($m)=>$m[0].' data-home-block="'.htmlspecialchars($row['id'],ENT_QUOTES,'UTF-8').'"'.($css?' style="'.$css.'"':''),$html,1);
}
function tnm_home_custom_html($section){
 $kind=$section['layout_kind']??'cards';$cards=$section['cards']??[];ob_start();
 if($kind==='hero'):?><section class="hero home-custom-hero" style="background-image:url('<?=h($section['image']??'')?>')"><div class="wrap hero-content"><div class="hero-copy"><h1><?=h($section['title']??'')?></h1><p><?=h($section['text']??'')?></p><?php if(!empty($section['button'])):?><a class="btn primary" href="<?=h($section['url']??'#')?>"><?=h($section['button'])?></a><?php endif;?></div></div></section>
 <?php elseif($kind==='icons'):?><section class="section"><div class="wrap"><div class="subjects"><?php foreach($cards as $card):?><div class="subject"><a class="subject-main" href="<?=h($card['url']??'#')?>" title="<?=h($card['title']??'')?>"><span class="subject-icon"><?php if(!empty($card['image'])):?><img src="<?=h($card['image'])?>" alt="<?=h($card['title']??'')?>"><?php else:?><?=h($card['icon']??'♫')?><?php endif;?></span><b><?=h($card['title']??'')?></b></a></div><?php endforeach;?></div></div></section>
 <?php elseif($kind==='feature'):?><section class="section"><div class="wrap"><?php foreach($cards as $i=>$card):?><article class="feature-row <?=$i%2?'reverse':''?>"><div class="feature-copy"><h2><?=h($card['title']??$section['title']??'')?></h2><p><?=h($card['text']??'')?></p><a class="btn primary" href="<?=h($card['url']??'#')?>">Xem thêm</a></div><div class="feature-image"><?php if(!empty($card['image'])):?><img src="<?=h($card['image'])?>" alt=""><?php endif;?></div></article><?php endforeach;?></div></section>
 <?php else:?><section class="section"><div class="wrap"><div class="heading"><small><?=h($section['eyebrow']??'')?></small><h2><?=h($section['title']??'')?></h2><p><?=h($section['text']??'')?></p></div><?php if($cards):?><div class="home-custom-cards"><?php foreach($cards as $card):?><a href="<?=h($card['url']??'#')?>"><?php if(!empty($card['image'])):?><img src="<?=h($card['image'])?>" alt="" loading="lazy"><?php endif;?><h3><?=h($card['title']??'')?></h3><p><?=h($card['text']??'')?></p></a><?php endforeach;?></div><?php endif;?><?php if(!empty($section['button'])):?><a class="btn primary" href="<?=h($section['url']??'#')?>"><?=h($section['button'])?></a><?php endif;?></div></section><?php endif;return ob_get_clean();
}
