<?php
declare(strict_types=1);
header('Content-Type: application/json'); header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *'); header('Access-Control-Allow-Headers: Content-Type, Authorization'); header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD']==='OPTIONS') { http_response_code(204); exit; }
$pdo=new PDO('mysql:host='.getenv('MYSQL_HOST').';port='.getenv('MYSQL_PORT').';dbname='.getenv('MYSQL_DATABASE').';charset=utf8mb4',getenv('MYSQL_USER'),getenv('MYSQL_PASSWORD'),[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH); $body=json_decode(file_get_contents('php://input'),true)?:[];
function out(array $v,int $s=200):never{http_response_code($s);echo json_encode($v);exit;}
if ($_SERVER['REQUEST_METHOD']==='GET'&&$path==='/health')out(['ok'=>true]);
if ($_SERVER['REQUEST_METHOD']!=='POST')out(['error'=>'method_not_allowed'],405);
if($path==='/v1/auth/register'){$u=trim((string)($body['username']??''));$p=(string)($body['password']??'');if(strlen($u)<3||strlen($p)<6)out(['error'=>'invalid_credentials'],400);$q=$pdo->prepare('SELECT id FROM accounts WHERE username=?');$q->execute([$u]);if($q->fetch())out(['error'=>'username_taken'],409);do{$id=sprintf('%03d-%04d',random_int(101,999),random_int(0,9999));$q=$pdo->prepare('SELECT id FROM accounts WHERE user_id=?');$q->execute([$id]);}while($q->fetch());$pdo->prepare('INSERT INTO accounts(username,user_id,password_hash)VALUES(?,?,?)')->execute([$u,$id,password_hash($p,PASSWORD_DEFAULT)]);out(['ok'=>true]);}
if($path==='/v1/auth/login'){$q=$pdo->prepare('SELECT id,username,user_id,password_hash FROM accounts WHERE username=?');$q->execute([trim((string)($body['username']??''))]);$a=$q->fetch();if(!$a||!password_verify((string)($body['password']??''),$a['password_hash']))out(['error'=>'invalid_credentials'],401);$token=bin2hex(random_bytes(32));$exp=(new DateTimeImmutable('+30 days'))->format('Y-m-d H:i:s');$pdo->prepare('INSERT INTO sessions(id,account_id,expires_at)VALUES(?,?,?)')->execute([$token,$a['id'],$exp]);out(['ok'=>true,'token'=>$token,'account'=>['username'=>$a['username'],'user_id'=>$a['user_id']],'expires_at'=>$exp]);}
if($path==='/v1/auth/session'){$token=str_replace('Bearer ','',$_SERVER['HTTP_AUTHORIZATION']??'');$q=$pdo->prepare('SELECT a.username,a.user_id,s.expires_at FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.id=? AND s.expires_at>NOW()');$q->execute([$token]);$a=$q->fetch();if(!$a)out(['error'=>'unauthorized'],401);out(['ok'=>true,'account'=>['username'=>$a['username'],'user_id'=>$a['user_id']],'expires_at'=>$a['expires_at']]);}
if($path==='/v1/auth/logout'){$token=str_replace('Bearer ','',$_SERVER['HTTP_AUTHORIZATION']??'');$pdo->prepare('DELETE FROM sessions WHERE id=?')->execute([$token]);out(['ok'=>true]);}
out(['error'=>'not_found'],404);
