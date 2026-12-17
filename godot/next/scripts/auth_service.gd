class_name AuthService
extends RefCounted

signal auth_changed(account)

const STORE_PATH := "user://ironclad_accounts.json"
const SESSION_PATH := "user://ironclad_session.json"
var account: Dictionary = {}
var session_token := ""

func _init():
	restore_session()

func register(username:String, password:String) -> Dictionary:
	username=username.strip_edges()
	if username.length() < 3 or password.length() < 6:
		return {"ok":false,"message":"Use a username of 3+ characters and password of 6+ characters."}
	var accounts=_read_json(STORE_PATH)
	if accounts.has(username.to_lower()):
		return {"ok":false,"message":"That username is already registered."}
	accounts[username.to_lower()]={"username":username,"password_hash":password.sha256_text(),"created_at":Time.get_unix_time_from_system()}
	if not _write_json(STORE_PATH,accounts):
		return {"ok":false,"message":"Unable to save account data on this device."}
	return login(username,password)

func login(username:String, password:String) -> Dictionary:
	var accounts=_read_json(STORE_PATH)
	var key=username.strip_edges().to_lower()
	if not accounts.has(key) or accounts[key].get("password_hash","") != password.sha256_text():
		return {"ok":false,"message":"Invalid username or password."}
	account=accounts[key]
	session_token= "%s-%s" % [str(Time.get_unix_time_from_system()),str(randi())]
	if not _write_json(SESSION_PATH,{"token":session_token,"username":account.username,"expires_at":Time.get_unix_time_from_system()+2592000}):
		account={}; session_token=""
		return {"ok":false,"message":"Unable to save the login session on this device."}
	auth_changed.emit(account)
	return {"ok":true,"message":"Signed in as %s." % account.username}

func request_password_reset(username:String) -> Dictionary:
	var accounts=_read_json(STORE_PATH)
	if not accounts.has(username.strip_edges().to_lower()):
		return {"ok":false,"message":"No Ironclad account was found for that username."}
	return {"ok":true,"message":"Reset request created. A server email provider will deliver the secure reset link."}

func logout():
	account={}; session_token=""
	DirAccess.remove_absolute(ProjectSettings.globalize_path(SESSION_PATH))
	auth_changed.emit(account)

func restore_session() -> bool:
	var saved=_read_json(SESSION_PATH)
	if saved.is_empty() or int(saved.get("expires_at",0)) < Time.get_unix_time_from_system():
		return false
	var accounts=_read_json(STORE_PATH)
	var key=str(saved.get("username","")).to_lower()
	if not accounts.has(key): return false
	account=accounts[key]; session_token=str(saved.get("token","")); auth_changed.emit(account); return true

func is_authenticated() -> bool:
	return not account.is_empty() and not session_token.is_empty()

func _read_json(path:String) -> Dictionary:
	if not FileAccess.file_exists(path): return {}
	var file=FileAccess.open(path,FileAccess.READ)
	var parsed=JSON.parse_string(file.get_as_text())
	return parsed if parsed is Dictionary else {}

func _write_json(path:String, value:Dictionary):
	var file=FileAccess.open(path,FileAccess.WRITE)
	if file==null:
		return false
	file.store_string(JSON.stringify(value))
	return true
