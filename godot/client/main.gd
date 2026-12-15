extends "res://shared/link.gd"

var platform = preload("platform.gd").new()
var foundry = preload("foundry.gd").new()
var scene = preload("world_view.gd").new()
var guide = Label.new()
var hud = Label.new()
var form = VBoxContainer.new()
var pilot = LineEdit.new()
var slot = OptionButton.new()
var host = LineEdit.new()
var state = {}
var cooldown = 0.0

func _ready():
	add_child(scene)
	scene.setup(foundry)
	scene.hide()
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
		scene.hide()
		guide.hide()
		form.show()

func send(command,data=""):
	request.rpc_id(1,VERSION,command,data)

func display(frame):
	state=frame
	var me=state.pilots[state.me]
	scene.show()
	scene.update_frame(frame)
	hud.text="%s    /    %s     •     HP %d/10     •     Scrap %d" % [
		World.MAPS[state.zone].to_upper(),state.me,me[1],state.scrap]
	if state.zone==0:
		var minute: int = state.get("minute", 720)
		hud.text += "     •     %02d:%02d" % [minute / 60, minute % 60]
	guide.show()
	guide.text="Click or WASD   Move      E   Travel      Green cross   Auto-repair" if state.zone==0 else "Click or WASD   Move      Space   Strike      F   Collect      E   Travel"
	if me[1]==0:
		hud.text+="\nRebooting in Foundry City…"

func _unhandled_input(event):
	if not state:
		return
	if event is InputEventMouseButton and event.pressed:
		match event.button_index:
			MOUSE_BUTTON_LEFT:
				var cell = scene.pick(event.position)
				send("move","%d,%d" % [cell.x,cell.y])
			MOUSE_BUTTON_WHEEL_UP:
				scene.zoom(-1)
			MOUSE_BUTTON_WHEEL_DOWN:
				scene.zoom(1)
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
