extends SceneTree

var client

func _initialize():
	call_deferred("run")

func capture(label):
	if not OS.has_environment("BRIDGE_SHOTS"):
		return
	await create_timer(0.65).timeout
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(OS.get_environment("BRIDGE_SHOTS").path_join(label+".png"))

func run():
	client=load("res://main.tscn").instantiate()
	root.add_child(client)
	client.pilot.text="Courier"
	client.host.text="127.0.0.1"
	client.join()
	while not client.state:
		await process_frame
	await capture("Bridges")
	for i in [0,2,1,3]:
		var span=client.World.BRIDGES[i]
		assert(client.state.zone==span.zone)
		if span.zone!=0:
			assert(client.return_button.visible and client.exit_cell==client.World.far_end(span))
		var click=InputEventMouseButton.new()
		click.button_index=MOUSE_BUTTON_LEFT
		click.pressed=true
		click.position=client.scene.camera.unproject_position(client.scene.point(span.start+span.dir))
		if span.zone==0:
			client.routes.get_popup().index_pressed.emit(i+2)
		elif span.zone==client.World.WHARF:
			client.return_button.pressed.emit()
		else:
			client._unhandled_input(click)
		while client.state.zone==span.zone:
			await process_frame
		var s=client.state
		assert(s.zone==span.to and s.pilots[s.me][0]==span.landing)
		assert(s.bots.is_empty() and s.loot.is_empty())
		print("Crossed to ",client.World.MAPS[s.zone])
		if s.zone!=0:
			await capture(client.World.MAPS[s.zone].replace(" ",""))
	quit()
