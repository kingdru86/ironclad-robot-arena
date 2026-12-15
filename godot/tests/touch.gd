extends SceneTree

var client

func _initialize():
	call_deferred("play")

func tap(pos,hold=0.08):
	for pressed in [true,false]:
		var event=InputEventMouseButton.new()
		event.position=pos
		event.button_index=MOUSE_BUTTON_LEFT
		event.pressed=pressed
		root.push_input(event,true)
		await create_timer(hold if pressed else 0.1).timeout

func button(title,hold=0.08):
	for control in client.controls.get_children():
		if control is Button and control.text==title:
			await tap(control.get_global_rect().get_center(),hold)
			return
	assert(false,"Missing touch button")

func play():
	client=load("res://main.tscn").instantiate()
	root.add_child(client)
	assert(client.touch_mode and client.host.text.is_empty())
	client.host.text="127.0.0.1"
	client.pilot.text="TouchTest"
	await process_frame
	await tap(client.enter.get_global_rect().get_center())
	while not client.state:
		await process_frame
	await create_timer(0.3).timeout
	assert(client.controls.get_global_rect().end.x<=960)
	await tap(client.market_button.get_global_rect().get_center())
	while client.state.pilots[client.state.me][0]!=client.World.STALLS[0]:
		await process_frame
	await tap(client.market_button.get_global_rect().get_center())
	while not client.state.stalls.has(0):
		await process_frame
	assert(client.state.stalls[0]==client.state.me and client.scene.booths.has(0))
	await tap(client.market_button.get_global_rect().get_center())
	while client.state.stalls.has(0):
		await process_frame
	await button("Pilots")
	assert(client.show_names)
	var size=client.scene.camera.size
	await button("+")
	assert(client.scene.camera.size<size)
	await button("−")
	await tap(client.scene.camera.unproject_position(client.scene.point(client.World.GATE)))
	while client.state.pilots[client.state.me][0]!=client.World.GATE:
		await process_frame
	await button("Travel")
	while client.state.zone==0:
		await process_frame
	await button("Strike",2.1)
	await button("Collect")
	await create_timer(0.5).timeout
	assert(client.state.scrap==1)
	await button("Leave")
	assert(client.form.visible and client.state.is_empty())
	print("Touch layout and actions OK")
	quit()
