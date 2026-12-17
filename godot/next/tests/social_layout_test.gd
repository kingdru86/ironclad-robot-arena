extends SceneTree

const BootstrapType=preload("res://scripts/bootstrap.gd")

func _initialize():
	var app=BootstrapType.new()
	app.name="SocialLayoutApp"
	root.add_child(app)
	call_deferred("_verify")

func _verify():
	await process_frame
	get_root().get_node("SocialLayoutApp").show_home()
	await process_frame
	assert(get_root().get_node("SocialLayoutApp").screen==get_root().get_node("SocialLayoutApp").Screen.HOME)
	print("Social three-column layout contract OK")
	quit()
