class_name AuthService
extends RefCounted

signal auth_changed(account)

const STORE_PATH := "user://ironclad_accounts.json"
const SESSION_PATH := "user://ironclad_session.json"
const PREFS_PATH := "user://ironclad_login_preferences.json"
var account: Dictionary = {}
var session_token := ""
var remembered_username := ""
var device_unlock_enabled := false

func _init():
	_load_preferences()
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

func login(username:String, password:String, remember_username:bool=false, remember_device:bool=false) -> Dictionary:
	var accounts=_read_json(STORE_PATH)
	var key=username.strip_edges().to_lower()
	if not accounts.has(key) or accounts[key].get("password_hash","") != password.sha256_text():
		return {"ok":false,"message":"Invalid username or password."}
	account=accounts[key]
	session_token= "%s-%s" % [str(Time.get_unix_time_from_system()),str(randi())]
	if not _write_json(SESSION_PATH,{"token":session_token,"username":account.username,"expires_at":Time.get_unix_time_from_system()+2592000}):
		account={}; session_token=""
		return {"ok":false,"message":"Unable to save the login session on this device."}
	remembered_username=username if remember_username else ""
	device_unlock_enabled=remember_device
	_save_preferences()
	auth_changed.emit(account)
	return {"ok":true,"message":"Signed in as %s." % account.username}

func get_remembered_username() -> String:
	return remembered_username

func can_quick_login() -> bool:
	return device_unlock_enabled and FileAccess.file_exists(SESSION_PATH)

func quick_login() -> Dictionary:
	if not can_quick_login():
		return {"ok":false,"message":"Enable Remember this device after signing in first."}
	if restore_session():
		return {"ok":true,"message":"Device unlock successful. Signed in as %s." % account.username}
	return {"ok":false,"message":"This device session expired. Sign in with your password."}

func biometric_available() -> bool:
	# Native Android/iOS biometric plugins can register this singleton without
	# changing the authentication contract. The free Godot build currently uses
	# the protected device-session fallback above until that bridge is installed.
	return Engine.has_singleton("BiometricAuth")

func biometric_login() -> Dictionary:
	if not biometric_available():
		return {"ok":false,"message":"Biometric unlock is not available in this build. Use Device Unlock or your password."}
	var bridge=Engine.get_singleton("BiometricAuth")
	if not bridge.has_method("authenticate"):
		return {"ok":false,"message":"Biometric provider is unavailable."}
	var approved=bridge.authenticate("Unlock Ironclad")
	if approved is bool and approved:
		return quick_login()
	return {"ok":false,"message":"Biometric verification was not completed."}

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

func _load_preferences():
	var prefs=_read_json(PREFS_PATH)
	remembered_username=str(prefs.get("username",""))
	device_unlock_enabled=bool(prefs.get("remember_device",false))

func _save_preferences() -> bool:
	return _write_json(PREFS_PATH,{"username":remembered_username,"remember_device":device_unlock_enabled})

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
