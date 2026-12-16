extends RefCounted

# Adapter boundary for future launcher and social UI.
signal messenger_requested(pilot)
signal game_selected(game, host, port)

func identity():
	var path = "user://device.key"
	if FileAccess.file_exists(path):
		return FileAccess.get_file_as_string(path)
	var token = Crypto.new().generate_random_bytes(32).hex_encode()
	var file = FileAccess.open(path,FileAccess.WRITE)
	if not file:
		return ""
	file.store_string(token)
	return token
