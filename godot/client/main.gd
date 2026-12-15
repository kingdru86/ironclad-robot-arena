extends "res://shared/link.gd"

const WORKSHOP_TEXT = {
	"Smelter":"The furnaces melt salvaged scrap into ingots.",
	"Forge":"Smiths shape hot ingots into chassis plates.",
	"Assembly":"Mechanics fit plates and joints to robot frames."
}

var platform = preload("platform.gd").new()
var foundry = preload("foundry.gd").new()
var scene = preload("world_view.gd").new()
var guide = Label.new()
var hud = Label.new()
var form = VBoxContainer.new()
var pilot = LineEdit.new()
var slot = OptionButton.new()
var host = LineEdit.new()
var port_field = LineEdit.new()
var enter = Button.new()
var roster = Label.new()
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
	form.position=Vector2(280,116)
	form.custom_minimum_size.x=400
	form.add_theme_constant_override("separation",12)
	var title=Label.new()
	title.text="IRONCLAD   /   JOIN WORLD"
	title.add_theme_font_size_override("font_size",23)
	title.modulate=Color("#70ead6")
	form.add_child(title)
	var hint=Label.new()
	hint.text="Use the host’s LAN address on a trusted network.
127.0.0.1 connects to this computer."
	form.add_child(hint)
	var address=HBoxContainer.new()
	form.add_child(address)
	host.text="127.0.0.1"
	host.placeholder_text="Server IP or hostname"
	host.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	address.add_child(host)
	port_field.text=str(port)
	port_field.placeholder_text="UDP port"
	port_field.custom_minimum_size.x=96
	port_field.max_length=5
	address.add_child(port_field)
	pilot.placeholder_text="Unique pilot ID  •  letters, digits, underscore"
	pilot.max_length=14
	form.add_child(pilot)
	slot.add_item("Robot 01")
	slot.add_item("Robot 02")
	form.add_child(slot)
	enter.text="Enter world"
	form.add_child(enter)
	enter.pressed.connect(join)
	pilot.text_submitted.connect(func(_id): join())
	layer.add_child(roster)
	roster.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	roster.grow_horizontal=Control.GROW_DIRECTION_BEGIN
	roster.position=Vector2(945,14)
	roster.add_theme_stylebox_override("normal",hud.get_theme_stylebox("normal"))
	roster.add_theme_font_size_override("font_size",14)
	roster.hide()
	multiplayer.connected_to_server.connect(authenticate)
	multiplayer.connection_failed.connect(status.bind("Connection failed"))
	multiplayer.server_disconnected.connect(func():
		if not form.visible:
			status("Disconnected"))
	RenderingServer.set_default_clear_color(Color("#111b29"))

func join():
	if not form.visible:
		return
	host.text=host.text.strip_edges()
	if host.text.is_empty() or not port_field.text.is_valid_int() or int(port_field.text)<1 or int(port_field.text)>65535:
		hud.show()
		hud.text="Enter a server address and UDP port from 1 to 65535."
		return
	port=int(port_field.text)
	if not pilot.text.is_valid_ascii_identifier():
		hud.show()
		hud.text="Start with a letter or underscore"
		return
	platform.game_selected.emit("ironclad",host.text,port)
	peer=ENetMultiplayerPeer.new()
	if peer.create_client(host.text,port)!=OK:
		status("Check server address")
		return
	multiplayer.multiplayer_peer=peer
	form.hide()
	hud.show()
	hud.text="Connecting…"

func authenticate():
	var token=platform.identity()
	if token.length()!=64:
		status("Cannot read or save the local pilot key")
		return
	send("login",token+"|"+pilot.text+"|"+str(slot.selected+1))

func status(message):
	hud.text=message
	if not message.begins_with("Welcome "):
		peer.close.call_deferred()
		roster.hide()
		state={}
		scene.hide()
		guide.hide()
		form.show()

func send(command,data=""):
	request.rpc_id(1,VERSION,command,data)

func display(frame):
	if form.visible:
		return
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
	roster.show()
	update_roster()
	guide.text="Click or WASD   Move      E   Travel      Green cross   Auto-repair" if state.zone==0 else "Click or WASD   Move      Space   Strike      F   Collect      E   Travel"
	if state.zone==0:
		for title in World.WORKSHOPS:
			if me[0]==World.WORKSHOPS[title].entrance:
				guide.text=title.to_upper()+"    /    "+WORKSHOP_TEXT[title]
	if me[1]==0:
		hud.text+="\nRebooting in Foundry City…"

func update_roster():
	var names=state.pilots.keys()
	names.sort()
	roster.text="%d here   •   Tab  Pilots   •   Esc  Leave" % names.size()
	if Input.is_key_pressed(KEY_TAB):
		for i in names.size():
			roster.text+=("\n" if i%2==0 else "     ")+names[i]+(" (you)" if names[i]==state.me else "")

func _input(event):
	if event is InputEventKey and not event.echo:
		if event.keycode==KEY_ESCAPE and event.pressed and not form.visible:
			if peer.get_connection_status()==MultiplayerPeer.CONNECTION_CONNECTED:
				send("leave")
				peer.host.flush()
			status("Left world")
		elif event.keycode==KEY_TAB and state:
			update_roster()

func _unhandled_input(event):
	if not state:
		return
	if event is InputEventMouseButton and event.pressed:
		match event.button_index:
			MOUSE_BUTTON_LEFT:
				var cell = scene.destination(event.position)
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
