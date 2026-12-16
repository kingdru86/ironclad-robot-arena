extends SceneTree

var client
var mode = OS.get_environment("MODE")
var phase = 0
var spawn
var last_frame = {}

func _initialize():
	client=load("res://main.tscn").instantiate()
	root.add_child(client)
	call_deferred("begin")

func begin():
	client.pilot.text="Scout" if mode=="observer" else "Miner"
	client.enter.pressed.emit()

func _process(_delta):
	if Time.get_ticks_msec()>20000:
		print(mode," timeout ",phase," ",client.hud.text)
		quit(1)
		return false
	var s=client.state
	if mode=="denied" and client.hud.text=="Pilot unavailable":
		print("Ownership check OK")
		quit()
		return false
	if not s or is_same(last_frame,s):
		return false
	last_frame=s
	assert(s.minute>=0 and s.minute<1440)
	assert(s.zone!=0 or client.foundry.minute==s.minute)
	var pos=s.pilots[s.me][0]
	for amount in [-10,10,-3]:
		client.scene.zoom(amount)
		if s.zone==0:
			for shop in client.World.BUILDINGS.values():
				var marker=client.scene.camera.unproject_position(client.scene.point(shop.entrance))
				assert(client.scene.destination(marker)==shop.entrance)
				var roof=client.scene.point(shop.origin)+Vector3(0.5,shop.height*0.85,0.5)
				assert(client.scene.destination(client.scene.camera.unproject_position(roof))==shop.entrance)
		for cell in [pos,client.World.GATE,client.World.REPAIR,Vector2i(1,1)]:
			var screen=client.scene.camera.unproject_position(client.scene.point(cell))
			assert(client.scene.pick(screen)==cell)
	if mode=="reload":
		if s.scrap==1 and s.zone==1 and pos==Vector2i(2,8):
			print("Persistence OK")
			quit()
	elif mode=="observer":
		if s.pilots.has("Miner-1") and spawn==null:
			spawn=s.pilots["Miner-1"][0]
		if spawn!=null and s.pilots.has("Miner-1") and s.pilots["Miner-1"][0]!=spawn and s.scrap==0:
			print("Observed movement OK")
			quit()
	elif phase==0 and s.pilots.size()==2:
		spawn=pos
		client.send("move","28,28")
		client.send("travel")
		phase=1
		create_timer(0.6).timeout.connect(func(): phase=2)
	elif phase==2:
		if pos!=spawn or s.zone!=0:
			quit(1)
		var click=InputEventMouseButton.new()
		click.button_index=MOUSE_BUTTON_LEFT
		click.pressed=true
		click.position=client.scene.camera.unproject_position(client.scene.point(client.World.GATE))
		client._unhandled_input(click)
		phase=3
	elif phase==3 and pos==client.World.GATE:
		client.send("travel")
		phase=4
	elif phase==4 and s.zone==1:
		client.send("attack")
		if s.loot:
			client.send("take")
		if s.scrap==1:
			print("Combat and salvage OK")
			quit()
	return false
