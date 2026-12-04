<?php
function tnm_catalog_defaults(){return [
['id'=>'cat_0','parent'=>'','name'=>'Học Piano','hidden'=>false],
['id'=>'cat_0_0','parent'=>'cat_0','name'=>'Piano cơ bản','hidden'=>false],
['id'=>'cat_0_1','parent'=>'cat_0','name'=>'Piano tác phẩm','hidden'=>false],
['id'=>'cat_0_2','parent'=>'cat_0','name'=>'Piano tuyển chọn','hidden'=>false],
['id'=>'cat_0_3','parent'=>'cat_0','name'=>'Piano Hot','hidden'=>false],
['id'=>'cat_1','parent'=>'','name'=>'Nhạc Thánh ca','hidden'=>false],
['id'=>'cat_1_0','parent'=>'cat_1','name'=>'Piano Thánh ca','hidden'=>false],
['id'=>'cat_1_1','parent'=>'cat_1','name'=>'Đệm hát Thánh ca','hidden'=>false],
['id'=>'cat_2','parent'=>'','name'=>'Nhạc trẻ','hidden'=>false],
['id'=>'cat_2_0','parent'=>'cat_2','name'=>'Piano nhạc trẻ','hidden'=>false],
['id'=>'cat_2_1','parent'=>'cat_2','name'=>'Đệm hát nhạc trẻ','hidden'=>false],
['id'=>'cat_3','parent'=>'','name'=>'Thể loại khác','hidden'=>false],
['id'=>'cat_3_0','parent'=>'cat_3','name'=>'Nhạc thiếu nhi','hidden'=>false],
['id'=>'cat_3_1','parent'=>'cat_3','name'=>'Nhạc dân ca','hidden'=>false],
['id'=>'cat_3_2','parent'=>'cat_3','name'=>'Nhạc cổ điển','hidden'=>false],
['id'=>'cat_3_3','parent'=>'cat_3','name'=>'Luyện xướng âm','hidden'=>false],
];}
function tnm_catalog_nodes(){ $a=json_read('catalog_nodes.json',null);return is_array($a)?$a:tnm_catalog_defaults(); }
function tnm_catalog_e($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
