<?php
/** Safe discovery for standalone lesson plugin folders; no executable PHP from plugins. */
function tnm_plugin_registry(string $root): array {
    $items = []; $folders = @scandir($root);
    if (!is_array($folders)) return [];
    foreach ($folders as $folder) {
        if ($folder === '.' || $folder === '..' || !preg_match('/^[A-Za-z0-9_-]{1,80}$/D', $folder)) continue;
        $base=$root.DIRECTORY_SEPARATOR.$folder;
        if (!is_dir($base) || is_link($base)) continue;
        $manifest=$base.'/module.json';
        if (!is_file($manifest) || is_link($manifest) || filesize($manifest)>32768) continue;
        $m=json_decode((string)file_get_contents($manifest),true);
        if (!is_array($m) || ($m['enabled']??true)===false) continue;
        $id=$m['id']??null; $entry=$m['entry']??'index.js';
        if (!is_string($id) || !preg_match('/^[a-z][a-z0-9_-]{0,63}$/D',$id)) continue;
        if (!is_string($entry) || !preg_match('/^[a-zA-Z0-9_-]+\.js$/D',$entry)) continue;
        if (!is_file($base.'/'.$entry) || is_link($base.'/'.$entry)) continue;
        if (isset($items[$id])) { error_log('Duplicate TNM plugin ID: '.$id); continue; }
        $items[$id]=['id'=>$id,'folder'=>$folder,'entry'=>$entry,'name'=>is_string($m['name']??null)?substr($m['name'],0,100):$id,'version'=>is_string($m['version']??null)?$m['version']:'0','mtime'=>filemtime($base.'/'.$entry)];
    }
    $order=['video'=>0,'note'=>1,'lesson'=>2,'refine'=>3,'live'=>4,'whiteboard'=>5,'rhythm'=>6,'ear'=>7,'ai'=>8,'review'=>9];
    uksort($items,static function($a,$b) use($order){return ($order[$a]??100)<=>($order[$b]??100) ?: strcmp($a,$b);});
    return $items;
}
