extends SceneTree

const AuthServiceType=preload("res://scripts/auth_service.gd")

func _initialize():
	var auth=AuthServiceType.new()
	var username="test_%s" % str(Time.get_unix_time_from_system())
	var created=auth.register(username,"correct-horse")
	assert(created.ok)
	assert(auth.is_authenticated())
	auth.logout()
	assert(not auth.is_authenticated())
	assert(auth.login(username,"correct-horse",true,true).ok)
	assert(auth.get_remembered_username()==username)
	assert(auth.can_quick_login())
	auth.logout()
	assert(not auth.can_quick_login())
	assert(auth.login(username,"correct-horse").ok)
	assert(not auth.login(username,"wrong-password").ok)
	assert(not auth.biometric_available() or auth.biometric_login().ok)
	assert(not auth.register("ab","short").ok)
	print("Auth registration and session contract OK")
	quit()
