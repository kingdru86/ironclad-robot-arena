extends "res://shared/link.gd"

var platform = preload("platform.gd").new()
var foundry = preload("foundry.gd").new()
var camera = Camera2D.new()
var guide = Label.new()
var hud = Label.new()
var form = VBoxContainer.new()
var pilot = LineEdit.new()
var slot = OptionButton.new()
var host = LineEdit.new()
var state = {}
var cooldown = 0.0

func _ready():
	add_child(camera)
	foundry.visible=false
	add_child(foundry)
	foundry.show_behind_parent=true
	var layer = CanvasLayer.new()
	add_child(layer)
	layer.add_child(hud)
	hud.position=Vector2(14,14)
	layer.add_child(guide)
	guide.position=Vector2(14,550)
	for label in [hud,guide]:
		var panel=StyleBoxFlat.new()
		panel.bg_color=Color("#0c1426ed")
		panel.border_color=Color("#70ead6")
		panel.border_width_left=3
		panel.set_content_margin_all(9)
		label.add_theme_stylebox_override("normal",panel)
		label.add_theme_font_size_override("font_size",14)
		label.hide()
	layer.add_child(form)
	form.position=Vector2(320,180)
	form.custom_minimum_size.x=320
	form.add_theme_constant_override("separation",12)
	var title=Label.new()
	title.text="IRONCLAD   /   PILOT TERMINAL"
	form.add_child(title)
	host.text="127.0.0.1"
	form.add_child(host)
	pilot.placeholder_text="Pilot ID  •  letters, digits, underscore"
	pilot.max_length=14
	form.add_child(pilot)
	slot.add_item("Robot 01")
	slot.add_item("Robot 02")
	form.add_child(slot)
	var enter=Button.new()
	enter.text="Enter world"
	form.add_child(enter)
	enter.pressed.connect(join)
	multiplayer.connected_to_server.connect(authenticate)
	multiplayer.connection_failed.connect(status.bind("Connection failed"))
	multiplayer.server_disconnected.connect(func():
		if not form.visible:
			status("Disconnected"))
	RenderingServer.set_default_clear_color(Color("#111b29"))

func join():
	if not pilot.text.is_valid_ascii_identifier():
		hud.show()
		hud.text="Start with a letter or underscore"
		return
	platform.game_selected.emit("ironclad",host.text,port)
	if peer.create_client(host.text,port)!=OK:
		status("Check server address")
		return
	multiplayer.multiplayer_peer=peer
	form.hide()
	hud.show()
	hud.text="Connecting…"

func authenticate():
	send("login",platform.identity()+"|"+pilot.text+"|"+str(slot.selected+1))

func status(message):
	hud.text=message
	if not message.begins_with("Welcome "):
		peer.close.call_deferred()
		state={}
		foundry.hide()
		guide.hide()
		form.show()
		queue_redraw()

func send(command,data=""):
	request.rpc_id(1,VERSION,command,data)

func project(p):
	return Vector2((p.x-p.y)*32,(p.x+p.y)*16)

func display(frame):
	state=frame
	var me=state.pilots[state.me]
	foundry.visible=state.zone==0
	camera.zoom=Vector2.ONE*1.15 if foundry.visible else Vector2.ONE
	camera.position=project(me[0])
	if foundry.visible:
		camera.position=(camera.position-Vector2(0,35)).clamp(Vector2(-290,125),Vector2(290,330))
		camera.position.x=sign(camera.position.x)*max(abs(camera.position.x)-65,0)
	hud.text="%s    /    %s     •     HP %d/10     •     Scrap %d" % [
		World.MAPS[state.zone].to_upper(),state.me,me[1],state.scrap]
	if foundry.visible:
		var minute: int = state.get("minute", 720)
		foundry.set_time(minute)
		hud.text += "     •     %02d:%02d" % [minute / 60, minute % 60]
	guide.show()
	guide.text="Click or WASD   Move      E   Travel      Green cross   Auto-repair" if foundry.visible else "Click or WASD   Move      Space   Strike      F   Collect      E   Travel"
	if me[1]==0:
		hud.text+="\nRebooting in Foundry City…"
	queue_redraw()

func _unhandled_input(event):
	if not state:
		return
	if event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT:
		var m=get_global_mouse_position()
		send("move","%d,%d"%[round(m.y/32+m.x/64),round(m.y/32-m.x/64)])
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode==KEY_E:
			send("travel")
		if event.keycode==KEY_F:
			send("take")

func _process(delta):
	cooldown-=delta
	if not state or cooldown>0:
		return
	cooldown=0.16
	var keys={KEY_W:Vector2i.LEFT,KEY_D:Vector2i.UP,KEY_S:Vector2i.RIGHT,KEY_A:Vector2i.DOWN}
	for key in keys:
		if Input.is_key_pressed(key):
			var p=state.pilots[state.me][0]+keys[key]
			send("move","%d,%d"%[p.x,p.y])
			break
	if Input.is_key_pressed(KEY_SPACE):
		send("attack")

func caption(at,word):
	draw_rect(Rect2(at+Vector2(-word.length()*4-5,-53),Vector2(word.length()*8+10,17)),Color("#101526bc"))
	draw_string(ThemeDB.fallback_font,at+Vector2(-80,-39),word,HORIZONTAL_ALIGNMENT_CENTER,160,13)

func robot(at,tint,hp,tag):
	draw_rect(Rect2(at+Vector2(-13,-4),Vector2(26,8)),Color("#101726"))
	if hp<=0:
		return
	for x in [-9,3]:
		draw_rect(Rect2(at+Vector2(x,-12),Vector2(6,12)),tint.darkened(0.3))
	draw_rect(Rect2(at+Vector2(-14,-21),Vector2(28,12)),tint.darkened(0.2))
	draw_rect(Rect2(at+Vector2(-9,-30),Vector2(18,18)),tint)
	draw_rect(Rect2(at+Vector2(-6,-26),Vector2(12,5)),Color("#142136"))
	draw_rect(Rect2(at+Vector2(-4,-25),Vector2(8,2)),Color.WHITE)
	draw_rect(Rect2(at+Vector2(-12,-35),Vector2(hp*24,3)),tint)
	caption(at,tag)

func _draw():
	if not state:
		return
	if state.zone==1:
		draw_wastelands()
	draw_actors()

func draw_wastelands():
	var zone=1
	var diamond=PackedVector2Array([Vector2(0,-15),Vector2(31,0),Vector2(0,15),Vector2(-31,0)])
	for y in World.SIZE:
		for x in World.SIZE:
			var p=Vector2i(x,y)
			var at=project(p)
			var color=Color("#88523e") if zone else Color("#36546a")
			draw_set_transform(at)
			draw_colored_polygon(diamond,color.lightened(0.04*((x+y)%2)))
			if World.blocked(zone,p):
				draw_rect(Rect2(-22,-23,44,23),color.darkened(0.5))
				draw_set_transform(at-Vector2(0,23))
				draw_colored_polygon(diamond,color.lightened(0.22))
			elif p==[World.GATE,World.ENTRY][zone]:
				draw_colored_polygon(diamond,Color.DEEP_SKY_BLUE)
				caption(Vector2.ZERO,"E • "+World.MAPS[1-zone])
	draw_set_transform(Vector2.ZERO)

func draw_actors():
	for d in state.loot:
		draw_rect(Rect2(project(d.pos)-Vector2(6,6),Vector2(12,12)),Color.GOLD)
	for e in state.bots:
		if e.hp:
			robot(project(e.pos),Color.TOMATO,e.hp/3.0,"Raider")
	var occupied={}
	for p in state.pilots.values():
		occupied[p[0]]=occupied.get(p[0],0)+1
	var drawn={}
	for tag in state.pilots:
		var p=state.pilots[tag]
		var index=drawn.get(p[0],0)
		drawn[p[0]]=index+1
		var offset=Vector2((index-(occupied[p[0]]-1)*0.5)*36,0)
		robot(project(p[0])+offset,Color.AQUAMARINE if tag==state.me else Color.ORANGE,p[1]/10.0,tag)
