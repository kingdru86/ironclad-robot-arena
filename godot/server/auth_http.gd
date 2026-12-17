extends Node

## Small HTTP/JSON authentication service hosted by the Godot dedicated server.
## This is intentionally part of the server application; there is no PHP runtime.

var listener := TCPServer.new()
var clients:Array[Dictionary] = []
var accounts:Dictionary = {}
var path := ""
var port := 8080

func start() -> bool:
	path = OS.get_environment("DATA_DIR") if OS.has_environment("DATA_DIR") else "user://"
	DirAccess.make_dir_recursive_absolute(path)
	_load()
	port = int(OS.get_environment("HTTP_PORT")) if OS.has_environment("HTTP_PORT") else 8080
	return listener.listen(port) == OK

func _process(_delta):
	while listener.is_connection_available():
		clients.append({"socket":listener.take_connection(), "buffer":PackedByteArray(), "started":Time.get_ticks_msec()})
	for client in clients.duplicate():
		var socket:StreamPeerTCP = client.socket
		if socket.get_status() == StreamPeerTCP.STATUS_NONE:
			clients.erase(client); continue
		if socket.get_available_bytes() > 0:
			client.buffer.append_array(socket.get_data(socket.get_available_bytes())[1])
		if _handle(client): clients.erase(client)
		elif Time.get_ticks_msec() - int(client.started) > 10000:
			clients.erase(client); socket.disconnect_from_host()

func _handle(client:Dictionary) -> bool:
	var raw:String = client.buffer.get_string_from_utf8()
	var split := raw.find("\r\n\r\n")
	if split < 0: return false
	var header := raw.substr(0, split)
	var lines := header.split("\r\n")
	var request := lines[0].split(" ")
	if request.size() < 2: return _reply(client.socket, 400, {"ok":false,"error":"bad request"})
	var length := 0
	for line in lines:
		if line.to_lower().begins_with("content-length:"): length = int(line.substr(line.find(":") + 1).strip_edges())
	var body := raw.substr(split + 4)
	if body.to_utf8_buffer().size() < length: return false
	var json:Dictionary = {}
	if not body.is_empty():
		var parsed = JSON.parse_string(body)
		if parsed is Dictionary: json = parsed
	var result := _route(request[0], request[1], lines, json)
	return _reply(client.socket, int(result.code), result.body)

func _route(method:String, endpoint:String, headers:PackedStringArray, body:Dictionary) -> Dictionary:
	var token := _header(headers, "authorization").replace("Bearer ", "").strip_edges()
	var username := _user_for_token(token)
	if method == "OPTIONS": return {"code":204,"body":{}}
	if endpoint == "/v1/auth/register" and method == "POST":
		var name := str(body.get("username", "")).strip_edges().to_lower()
		var password := str(body.get("password", ""))
		if not name.is_valid_ascii_identifier() or name.length() < 3 or name.length() > 24 or password.length() < 8: return {"code":400,"body":{"ok":false,"error":"Use a valid username and an 8+ character password."}}
		if accounts.has(name): return {"code":409,"body":{"ok":false,"error":"Username is already registered."}}
		accounts[name] = {"username":name,"password":password.sha256_text(),"status":"","bio":"","friends":[],"requests":[],"characters":[]}
		_save(); return _login(name)
	if endpoint == "/v1/auth/login" and method == "POST":
		var name := str(body.get("username", "")).strip_edges().to_lower()
		if not accounts.has(name) or accounts[name].password != str(body.get("password", "")).sha256_text(): return {"code":401,"body":{"ok":false,"error":"Invalid username or password."}}
		return _login(name)
	if endpoint == "/v1/auth/session" and username != "": return {"code":200,"body":{"ok":true,"account":{"username":username}}}
	if username == "": return {"code":401,"body":{"ok":false,"error":"Session required."}}
	var account:Dictionary = accounts[username]
	if endpoint == "/v1/auth/logout": return {"code":200,"body":{"ok":true}}
	if endpoint == "/v1/profile":
		if method == "POST": account.status=str(body.get("status",account.status)); account.bio=str(body.get("bio",account.bio)); _save()
		return {"code":200,"body":{"ok":true,"profile":{"username":username,"status":account.status,"bio":account.bio}}}
	if endpoint == "/v1/friends": return {"code":200,"body":{"ok":true,"friends":account.friends,"requests":account.requests}}
	if endpoint == "/v1/friends/request" and method == "POST":
		var target := str(body.get("user_id","")).to_lower()
		if not accounts.has(target) or target == username: return {"code":404,"body":{"ok":false,"error":"Player not found."}}
		if username not in accounts[target].requests: accounts[target].requests.append(username); _save()
		return {"code":200,"body":{"ok":true}}
	if endpoint == "/v1/characters":
		if method == "POST": account.characters.append({"name":str(body.get("name","")),"class":str(body.get("class","Warrior")),"payload":body.get("payload",{})}); _save()
		return {"code":200,"body":{"ok":true,"characters":account.characters}}
	return {"code":404,"body":{"ok":false,"error":"Not found."}}

func _login(name:String) -> Dictionary:
	var token := (name + str(Time.get_ticks_usec()) + str(randi())).sha256_text()
	accounts[name].token = token; _save()
	return {"code":200,"body":{"ok":true,"token":token,"account":{"username":name}}}

func _user_for_token(token:String) -> String:
	for name in accounts:
		if str(accounts[name].get("token", "")) == token: return name
	return ""

func _header(headers:PackedStringArray, name:String) -> String:
	for line in headers:
		if line.to_lower().begins_with(name + ":"): return line.substr(line.find(":") + 1).strip_edges()
	return ""

func _reply(socket:StreamPeerTCP, code:int, body:Dictionary) -> bool:
	var text := JSON.stringify(body)
	var response := "HTTP/1.1 %d OK\r\nContent-Type: application/json\r\nContent-Length: %d\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: Content-Type, Authorization\r\nConnection: close\r\n\r\n%s" % [code, text.to_utf8_buffer().size(), text]
	socket.put_data(response.to_utf8_buffer()); socket.disconnect_from_host(); return true

func _load():
	var file := FileAccess.open(path.path_join("accounts.json"), FileAccess.READ)
	if file: var parsed=JSON.parse_string(file.get_as_text()); if parsed is Dictionary: accounts=parsed

func _save():
	var file:=FileAccess.open(path.path_join("accounts.json.tmp"),FileAccess.WRITE)
	if file: file.store_string(JSON.stringify(accounts)); file.close(); DirAccess.rename_absolute(path.path_join("accounts.json.tmp"),path.path_join("accounts.json"))
