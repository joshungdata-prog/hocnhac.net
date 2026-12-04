<?php
/** V3-69: stable ASCII module paths. Module scripts are loaded before assets/front.js. */
$tnmRoot = __DIR__;
$tnmPriority = ['video','note','lesson','refine','live','whiteboard','rhythm','ear','ai','review'];
$tnmFound = [];
foreach (new DirectoryIterator($tnmRoot) as $tnmDir) {
    if (!$tnmDir->isDir() || $tnmDir->isDot() || $tnmDir->isLink()) continue;
    $tnmFolder = $tnmDir->getFilename();
    if (!preg_match('/^[a-z][a-z0-9_-]{0,63}$/', $tnmFolder)) continue;
    $manifestFile = $tnmDir->getPathname() . '/module.json';
    if (!is_file($manifestFile)) continue;
    $manifest = json_decode((string)file_get_contents($manifestFile), true);
    if (!is_array($manifest) || ($manifest['enabled'] ?? true) === false) continue;
    $id = $manifest['id'] ?? '';
    $entry = $manifest['entry'] ?? 'index.js';
    if ($id !== $tnmFolder || !is_string($entry) || !preg_match('/^[a-zA-Z0-9_-]+\.js$/', $entry)) continue;
    $jsFile = $tnmDir->getPathname() . '/' . $entry;
    if (!is_file($jsFile)) continue;
    $tnmFound[$id] = ['entry'=>$entry,'hash'=>substr(hash_file('sha256',$jsFile),0,16)];
}
foreach ($tnmPriority as $id) {
    if (!isset($tnmFound[$id])) continue;
    $item = $tnmFound[$id];
    $src = 'lesson-modules/' . $id . '/' . $item['entry'] . '?v=' . $item['hash'];
    echo '<script src="' . htmlspecialchars($src, ENT_QUOTES, 'UTF-8') . '"></script>' . "\n";
    unset($tnmFound[$id]);
}
foreach ($tnmFound as $id=>$item) {
    $src = 'lesson-modules/' . $id . '/' . $item['entry'] . '?v=' . $item['hash'];
    echo '<script src="' . htmlspecialchars($src, ENT_QUOTES, 'UTF-8') . '"></script>' . "\n";
}
?>
