<?php
// Standalone read-only troubleshooting. Does not bootstrap the app or write user data.
$expectedToken = '12962fcf96db75b265e07b6ca5cb7873';
$givenToken = isset($_GET['k']) ? (string)$_GET['k'] : '';
$valid = function_exists('hash_equals') ? hash_equals($expectedToken, $givenToken) : $expectedToken === $givenToken;
if (!$valid) { http_response_code(404); exit; }
header('Content-Type: text/plain; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
echo "KIEM TRA HOCNHAC V9-18 - CHI DOC\n";
echo "PHP: ".PHP_VERSION."\n";
echo "Yeu cau PHP 8 tro len: ".(version_compare(PHP_VERSION,'8.0','>=')?'OK':'CAN KIEM TRA PHIEN BAN PHP')."\n";
echo "Memory limit: ".ini_get('memory_limit')."\n";
foreach (array('json_decode','session_start','random_bytes','str_contains','hash_file') as $fn) echo "Ham ".$fn.': '.(function_exists($fn)?'OK':'THIEU')."\n";
$root = __DIR__;
$expectedFiles = array(
  'index.php' => '52a2466c4fd64cf411850712c9a2ff87625f2f518bee6c8e8abc50bbf85351ee',
  'web.php' => '713336dbebc3b552f3ee6d2bd277b754356e7c7d9348eae3ccf5a5a68f8067ee',
  'api/config.php' => '7a7bcd6c468932507cae2bf697344085d8f3a299a016bb569abe689657289f67',
  'home_layout.php' => '09bc45490c45f51e35f6294932a52b809cc1104de2bbcbad4a9a7e9eab1ac0c4',
  'icon_posts.php' => 'd06c6f4016bc9c09c2611f7064b48ecb814ce8aeb04e2e1844b16ec2c1bf14b5',
  '.htaccess' => '03128541cc9dc8a329bc4ef83bc2321f99292c533aadb69cd109afb2a06b9f6c',
  'lesson-modules/loader.php' => '008d8ff71239eb79be1190bc68d12d7e5818efd531695c41699dd270619c9c69'
);
echo "\nTEP CHAY TRANG CHU\n";
foreach ($expectedFiles as $relative=>$expectedHash) {
 $path=$root.'/'.$relative;
 if(!is_file($path)) { echo $relative.": THIEU TEP\n"; continue; }
 if(!is_readable($path)) { echo $relative.": KHONG DOC DUOC\n"; continue; }
 $match=function_exists('hash_file') ? hash_file('sha256',$path)===$expectedHash : false;
 echo $relative.': '.($match?'KHOP BO MA NGUON':'KHAC BO MA NGUON (co the do tuy chinh hoac upload)')."\n";
}
echo "\nTHU MUC DU LIEU\n";
foreach(array('data','uploads') as $dir) echo $dir.': '.(!is_dir($root.'/'.$dir)?'THIEU':(!is_readable($root.'/'.$dir)?'KHONG DOC DUOC':(is_writable($root.'/'.$dir)?'DOC/GHI DUOC':'CHI DOC, KHONG GHI DUOC')))."\n";
echo "\nKIEM TRA CAU TRUC JSON (KHONG IN NOI DUNG)\n";
foreach(array('users.json','settings.json','home.json','courses.json','lessons.json','teacher_profiles.json') as $name) {
 $file=$root.'/data/'.$name;
 if(!is_file($file)){echo $name.": KHONG CO\n";continue;}
 if(!is_readable($file)){echo $name.": KHONG DOC DUOC\n";continue;}
 if(!function_exists('json_decode')){echo $name.": THIEU JSON EXTENSION\n";continue;}if(filesize($file)>2097152){echo $name.": TEP LON HON 2MB, KHONG DOC NOI DUNG TRONG CONG CU NAY\n";continue;}$value=json_decode(file_get_contents($file),true);
 if(json_last_error()!==JSON_ERROR_NONE){echo $name.": JSON KHONG HOP LE\n";continue;}
 if(!is_array($value)){echo $name.": GOC DU LIEU KHONG PHAI MANG\n";continue;}
 echo $name.": JSON MANG HOP LE\n";
 if($name==='home.json') foreach(array('menus','slides','sections') as $key) if(isset($value[$key])&&!is_array($value[$key])) echo "  ".$key.": SAI KIEU, CAN MANG\n";
}
echo "\nDONG LOI PHP NGHIEM TRONG GAN NHAT (neu log nam trong thu muc website)\n";
$paths=array($root.'/error_log',$root.'/api/error_log',$root.'/admin/error_log');
$configured=(string)ini_get('error_log');$resolved=$configured!==''?realpath($configured):false;$realRoot=realpath($root);
if($resolved&&$realRoot&&strpos($resolved,$realRoot.DIRECTORY_SEPARATOR)===0)$paths[]=$resolved;
$found=false;
foreach(array_unique($paths) as $path){
 if(!is_file($path)||!is_readable($path))continue;
 $handle=@fopen($path,'rb');if(!$handle)continue;
 $size=@filesize($path);if($size>131072)fseek($handle,-131072,SEEK_END);
 $tail=stream_get_contents($handle);fclose($handle);$matches=array();
 foreach(preg_split('/\r?\n/',$tail) as $line)if(preg_match('/(?:Fatal error|Parse error|Uncaught|Allowed memory size|Maximum execution time)/i',$line))$matches[]=$line;
 foreach(array_slice($matches,-12) as $line){$found=true;echo str_replace(array($root,$realRoot),array('[WEBROOT]','[WEBROOT]'),$line)."\n";}
}
if(!$found)echo "KHONG DOC DUOC DONG FATAL/PARSE TU LOG CUC BO. Lay log PHP/Error Log trong bang hosting dung thoi diem gap loi.\n";
echo "\nCong cu nay khong sua data, uploads, tai khoan hay cau hinh. Xoa tep kiem tra nay sau khi xu ly xong.\n";
