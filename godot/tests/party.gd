extends SceneTree

const GOALS={"Atlas-1":Vector2i(30,32),"Jade-1":Vector2i(32,30),"Nova-1":Vector2i(33,32)}
var client
var stage=0

func _initialize():
	client=load("res://main.tscn").instantiate()
	root.add_child(client)
	call_deferred("begin")

func begin():
	client.pilot.text=OS.get_environment("PILOT")
	client.host.text=OS.get_environment("TEST_HOST")
	client.port_field.text="0"
	client.enter.pressed.emit()
	assert(client.form.visible)
	client.port_field.text=OS.get_environment("PORT")
	client.enter.pressed.emit()

func _process(_delta):
	if Time.get_ticks_msec()>24000:
		print(client.pilot.text," timed out at ",stage," ",client.hud.text)
		quit(1)
		return false
	var s=client.state
	if not s:
		return false
	if stage==0 and s.pilots.size()==3:
		assert(s.zone==0 and client.roster.text.begins_with("3 here"))
		var goal=GOALS[s.me]
		client.send("move","%d,%d"%[goal.x,goal.y])
		stage=1
	elif stage==1 and GOALS.keys().all(func(tag): return s.pilots.has(tag) and s.pilots[tag][0]==GOALS[tag]):
		print(s.me," sees all three pilots at their destinations")
		stage=2
		if s.me=="Nova-1":
			rejoin()
	elif stage==2 and s.me!="Nova-1" and s.pilots.size()==2:
		stage=3
	elif stage==3 and s.pilots.size()==3 and s.pilots["Nova-1"][0]==GOALS["Nova-1"]:
		print(s.me," verified return")
		stage=4
		finish()
	return false

func rejoin():
	await create_timer(1.5).timeout
	var key=InputEventKey.new()
	key.keycode=KEY_ESCAPE
	key.pressed=true
	client._input(key)
	assert(client.form.visible)
	await create_timer(1.0).timeout
	stage=3
	client.enter.pressed.emit()

func finish():
	await create_timer(0.8).timeout
	client.send("leave")
	await create_timer(0.3).timeout
	quit()
