extends "res://shared/link.gd"

const Directory = preload("city_directory.gd")

var platform = preload("platform.gd").new()
var foundry = preload("foundry.gd").new()
var scene = preload("world_view.gd").new()
var guide = Label.new()
var return_button = Button.new()
var exit_cell = Vector2i.ZERO
var market_button=Button.new()
var routes = MenuButton.new()
var hud = Label.new()
var form = VBoxContainer.new()
var pilot = LineEdit.new()
var slot = OptionButton.new()
var host = LineEdit.new()
var port_field = LineEdit.new()
var enter = Button.new()
var roster = Label.new()
var profile = Label.new()
var vitals = Label.new()
var chat = Label.new()
var skillbar = HBoxContainer.new()
var utilitybar = HBoxContainer.new()
var action_back = Panel.new()
var hp_orb = preload("orb.gd").new()
var mp_orb = preload("orb.gd").new()
var character_card = PanelContainer.new()
var character_name = Label.new()
var character_stats = Label.new()
var equipment = Label.new()
var touch_mode = OS.has_feature("mobile") or "--touch" in OS.get_cmdline_user_args()
var controls = HBoxContainer.new()
var strike: Button
var show_names = false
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
	layer.add_child(vitals)
	vitals.position=Vector2(14,58)
	vitals.custom_minimum_size=Vector2(300,54)
	layer.add_child(chat)
	chat.position=Vector2(14,395)
	chat.custom_minimum_size=Vector2(360,74)
	action_back.position=Vector2(8,522)
	action_back.size=Vector2(944,70)
	var action_style=StyleBoxFlat.new()
	action_style.bg_color=Color("#102f43e8")
	action_style.border_color=Color("#d1a052")
	action_style.set_border_width_all(3)
	action_style.set_corner_radius_all(10)
	action_style.shadow_color=Color("#050b12cc")
	action_style.shadow_size=10
	action_back.add_theme_stylebox_override("panel",action_style)
	layer.add_child(action_back)
	layer.add_child(skillbar)
	utilitybar.position=Vector2(692,535)
	utilitybar.custom_minimum_size=Vector2(244,44)
	layer.add_child(utilitybar)
	hp_orb.position=Vector2(8,515)
	mp_orb.position=Vector2(64,515)
	hp_orb.scale=Vector2(0.78,0.78)
	mp_orb.scale=Vector2(0.78,0.78)
	hp_orb.title="HP"; hp_orb.tint=Color("#d84b55")
	mp_orb.title="MP"; mp_orb.tint=Color("#4a90e2")
	layer.add_child(hp_orb); layer.add_child(mp_orb)
	skillbar.position=Vector2(178,535)
	skillbar.custom_minimum_size=Vector2(500,44)
	for title in ["1","2","3","4","5","6","7","8","9","0"]:
		var skill=Button.new()
		skill.text=title
		skill.custom_minimum_size=Vector2(36,44)
		var slot_style=StyleBoxFlat.new()
		slot_style.bg_color=Color("#17374a")
		slot_style.border_color=Color("#d9a957")
		slot_style.set_border_width_all(2)
		slot_style.set_corner_radius_all(5)
		slot_style.shadow_color=Color("#050b12aa")
		slot_style.shadow_size=3
		skill.add_theme_stylebox_override("normal",slot_style)
		var slot_hover=slot_style.duplicate()
		slot_hover.bg_color=Color("#28576b")
		slot_hover.border_color=Color("#ffe19a")
		skill.add_theme_stylebox_override("hover",slot_hover)
		skill.add_theme_color_override("font_color",Color("#fff1c6"))
		skill.add_theme_color_override("font_hover_color",Color.WHITE)
		skill.add_theme_font_size_override("font_size",17)
		skillbar.add_child(skill)
		if title=="1":
			skill.pressed.connect(func(): send("attack"); scene.trigger_attack())
		elif title=="2":
			skill.pressed.connect(func(): send("take"))
		elif title=="3":
			skill.pressed.connect(func(): send("travel"))
	for title in ["BAG","SKILL","SOCIAL","SYSTEM"]:
		var menu=Button.new()
		menu.text=title
		menu.custom_minimum_size=Vector2(54,44)
		menu.add_theme_font_size_override("font_size",10)
		var menu_style=StyleBoxFlat.new()
		menu_style.bg_color=Color("#17374a")
		menu_style.border_color=Color("#d9a957")
		menu_style.set_border_width_all(2)
		menu_style.set_corner_radius_all(5)
		menu_style.shadow_color=Color("#050b12aa")
		menu_style.shadow_size=3
		menu.add_theme_stylebox_override("normal",menu_style)
		var menu_hover=menu_style.duplicate()
		menu_hover.bg_color=Color("#28576b")
		menu_hover.border_color=Color("#ffe19a")
		menu.add_theme_stylebox_override("hover",menu_hover)
		utilitybar.add_child(menu)
	layer.add_child(guide)
	guide.position=Vector2(14,470)
	layer.add_child(return_button)
	return_button.position=Vector2(14,68)
	return_button.custom_minimum_size=Vector2(184,48)
	return_button.hide()
	return_button.pressed.connect(func():
		if state and state.zone!=0:
			send("move","%d,%d"%[exit_cell.x,exit_cell.y]))
	layer.add_child(market_button)
	market_button.position=Vector2(14,120)
	market_button.custom_minimum_size=Vector2(164,48)
	market_button.hide()
	market_button.pressed.connect(use_market)
	layer.add_child(routes)
	routes.position=Vector2(14,68)
	routes.text="City routes  ▾"
	routes.add_theme_color_override("font_color",Color("#fff1c6"))
	routes.add_theme_font_size_override("font_size",16)
	routes.custom_minimum_size=Vector2(164,48)
	routes.hide()
	var destinations=[World.HOME,World.GATE,World.far_end(World.BRIDGES[0]),World.far_end(World.BRIDGES[1])]
	for title in ["Central plaza","Wastelands gate","Blossom Gardens","Lantern Wharf"]:
		routes.get_popup().add_item(title)
	routes.get_popup().add_theme_constant_override("v_separation",20)
	routes.get_popup().index_pressed.connect(func(i):
		if state and state.zone==0:
			var cell=destinations[i]
			send("move","%d,%d"%[cell.x,cell.y]))
	for label in [hud,guide]:
		var panel=StyleBoxFlat.new()
		panel.bg_color=Color("#102f43ed")
		panel.border_color=Color("#d1a052")
		panel.set_border_width_all(2)
		panel.set_corner_radius_all(6)
		panel.shadow_color=Color("#050b12bb")
		panel.shadow_size=5
		panel.set_content_margin_all(9)
		label.add_theme_stylebox_override("normal",panel)
		label.add_theme_font_size_override("font_size",14)
		label.hide()
	for panel in [vitals,chat]:
		panel.add_theme_stylebox_override("normal",hud.get_theme_stylebox("normal"))
		panel.add_theme_font_size_override("font_size",14)
		panel.hide()
	hp_orb.hide(); mp_orb.hide()
	skillbar.hide()
	utilitybar.hide()
	var card_style=StyleBoxFlat.new()
	card_style.bg_color=Color("#102f43f2")
	card_style.border_color=Color("#d9a957")
	card_style.set_border_width_all(3)
	card_style.set_corner_radius_all(7)
	card_style.shadow_color=Color("#050b12cc")
	card_style.shadow_size=8
	card_style.set_content_margin_all(10)
	character_card.add_theme_stylebox_override("panel",card_style)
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
	profile.position=Vector2(700,14)
	profile.custom_minimum_size=Vector2(240,70)
	profile.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	profile.add_theme_stylebox_override("normal",hud.get_theme_stylebox("normal"))
	profile.add_theme_font_size_override("font_size",15)
	layer.add_child(profile)
	character_card.position=Vector2(680,88)
	character_card.size=Vector2(260,154)
	character_card.custom_minimum_size=Vector2(260,154)
	character_card.z_index=10
	var card_box=VBoxContainer.new()
	card_box.add_theme_constant_override("separation",3)
	character_card.add_child(card_box)
	character_name.add_theme_font_size_override("font_size",18)
	character_stats.add_theme_font_size_override("font_size",14)
	equipment.add_theme_font_size_override("font_size",13)
	card_box.add_child(character_name)
	card_box.add_child(character_stats)
	card_box.add_child(equipment)
	layer.add_child(character_card)
	character_card.hide()
	roster.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	roster.grow_horizontal=Control.GROW_DIRECTION_BEGIN
	roster.position=Vector2(945,14)
	roster.add_theme_stylebox_override("normal",hud.get_theme_stylebox("normal"))
	roster.add_theme_font_size_override("font_size",14)
	roster.hide()
	layer.add_child(controls)
	controls.hide()
	if touch_mode:
		action_back.position=Vector2(300,450)
		action_back.size=Vector2(650,64)
		skillbar.position=Vector2(360,458)
		hint.text="Join a trusted server on your Wi-Fi network.\nUse the server computer’s LAN address."
		host.clear()
		port_field.virtual_keyboard_type=LineEdit.KEYBOARD_TYPE_NUMBER
		for item in [host,port_field,pilot,slot,enter]:
			item.custom_minimum_size.y=48
		form.position.y=78
		guide.position.y=472
		controls.position=Vector2(15,520)
		controls.add_theme_constant_override("separation",8)
		touch_button("−",func(): scene.zoom(1))
		touch_button("+",func(): scene.zoom(-1))
		touch_button("Pilots",toggle_roster)
		touch_button("Leave",leave)
		var spacer=Control.new()
		spacer.custom_minimum_size.x=144
		controls.add_child(spacer)
		touch_button("Travel",func(): send("travel"))
		touch_button("Collect",func(): send("take"))
		strike=touch_button("Strike",func(): send("attack"))
	multiplayer.connected_to_server.connect(authenticate)
	multiplayer.connection_failed.connect(status.bind("Connection failed"))
	multiplayer.server_disconnected.connect(func():
		if not form.visible:
			status("Disconnected"))
	RenderingServer.set_default_clear_color(Color("#111b29"))

func touch_button(title, callback):
	var button=Button.new()
	button.text=title
	button.custom_minimum_size=Vector2(102,62)
	button.add_theme_font_size_override("font_size",20)
	button.action_mode=BaseButton.ACTION_MODE_BUTTON_PRESS
	button.pressed.connect(callback)
	controls.add_child(button)
	return button

func layout_mobile():
	if not touch_mode:
		return
	var view=get_viewport().get_visible_rect().size
	var width=maxf(view.x,320.0)
	var height=maxf(view.y,480.0)
	action_back.position=Vector2(8,height-84)
	action_back.size=Vector2(width-16,76)
	skillbar.scale=Vector2(0.58,0.58)
	skillbar.position=Vector2(112,height-70)
	utilitybar.scale=Vector2(0.72,0.72)
	utilitybar.position=Vector2(8,height-150)
	hp_orb.position=Vector2(14,height-80)
	mp_orb.position=Vector2(82,height-80)
	chat.position=Vector2(8,height-180)
	guide.position=Vector2(8,height-30)
	character_card.position=Vector2(maxf(8.0,width-268.0),88)

func toggle_roster():
	show_names=not show_names
	update_roster()

func leave():
	if peer.get_connection_status()==MultiplayerPeer.CONNECTION_CONNECTED:
		send("leave")
		peer.host.flush()
	status("Left world")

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
	if touch_mode:
		if DisplayServer.has_feature(DisplayServer.FEATURE_VIRTUAL_KEYBOARD):
			DisplayServer.virtual_keyboard_hide()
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
		profile.hide()
		character_card.hide()
		vitals.hide()
		chat.hide()
		skillbar.hide()
		utilitybar.hide()
		hp_orb.hide(); mp_orb.hide()
		controls.hide()
		return_button.hide()
		routes.hide()
		market_button.hide()
		show_names=false
		state={}
		scene.hide()
		guide.hide()
		form.show()

func send(command,data=""):
	request.rpc_id(1,VERSION,command,data)

func use_market():
	if not state or state.zone!=0:
		return
	var slot=World.STALLS.find(state.pilots[state.me][0])
	if slot>=0 and not state.stalls.has(slot):
		send("stall","open")
	elif state.stalls.get(slot)==state.me:
		send("stall","close")
	else:
		for i in World.STALLS.size():
			if not state.stalls.has(i):
				var cell=World.STALLS[i]
				send("move","%d,%d"%[cell.x,cell.y])
				return

func update_market(tile):
	market_button.visible=state.zone==0
	if state.zone!=0:
		return
	var slot=World.STALLS.find(tile)
	var owner=state.stalls.get(slot,"")
	var free=World.STALLS.size()-state.stalls.size()
	market_button.disabled=free==0 and owner!=state.me
	market_button.text="Find stall · %d free"%free
	if slot<0:
		return
	if owner==state.me:
		market_button.text="Close stall %02d"%(slot+1)
		guide.text="Stall %02d open    •    Walking away closes your stall."%(slot+1)
	elif owner.is_empty():
		market_button.text="Open stall %02d"%(slot+1)
		guide.text="Market stall %02d    •    Available"%(slot+1)
	else:
		guide.text="Market stall %02d    •    Open by %s"%[slot+1,owner]

func display(frame):
	if form.visible:
		return
	state=frame
	var me=state.pilots[state.me]
	var archetype=me[2] if me.size()>2 else "Warrior"
	var rank=me[3] if me.size()>3 else 1
	var tier=me[4] if me.size()>4 else "starter"
	scene.show()
	scene.update_frame(frame)
	# Keep identity as a compact two-line player plate in the top-left.
	hud.text="%s\nLEVEL %d   %s" % [state.me,rank,archetype]
	routes.visible=state.zone==0
	var location="%s  ·  %d,%d" % [World.MAPS[state.zone].to_upper(),me[0].x,me[0].y]
	if state.zone!=1:
		var minute: int = state.get("minute", 720)
		location += "  ·  %02d:%02d" % [minute / 60, minute % 60]
	guide.show()
	roster.show()
	profile.show()
	character_card.show()
	vitals.show()
	chat.show()
	skillbar.show()
	utilitybar.show()
	hp_orb.show(); mp_orb.show()
	profile.text="PAPER DOLL  ·  "+archetype+"\n"+state.me+"  Lv"+str(rank)+"  "+tier.to_upper()+"\n◆ Helm   ◆ Armor   ◆ Weapon"
	character_name.text="%s  ·  LEVEL %d" % [state.me,rank]
	character_stats.text="%s\nHP %d/10   Scrap %d" % [archetype,me[1],state.scrap]
	equipment.text="HELM  ◆   ARMOR  ◆\nWEAPON ◆   COSMETIC  —"
	vitals.text="%s\nHP  %s  %d / 10   ·   Scrap %d" % [location,"▰".repeat(clampi(me[1],0,10)),me[1],state.scrap]
	hp_orb.set_value(me[1]/10.0,"HP")
	mp_orb.set_value(1.0,"MP")
	chat.text="WORLD CHAT\n%s entered %s" % [state.me,World.MAPS[state.zone]]
	update_roster()
	guide.text="Click or WASD   Move      E   Travel      Green cross   Auto-repair" if state.zone==0 else "Click or WASD   Move      Space   Strike      F   Collect      E   Travel"
	if touch_mode:
		controls.show()
		guide.text="Tap to move    •    Travel on a gate    •    Green cross repairs" if state.zone==0 else "Tap to move    •    Hold Strike near a Raider    •    Collect nearby scrap"
	if state.zone>=World.GARDENS:
		guide.text="Follow the bridge back to Foundry City."
	elif state.zone==0:
		guide.text="City routes   •   Tap a bridge to cross    •    Travel on the blue gate" if touch_mode else "City routes   •   Click a bridge to cross    •    WASD   Move      E   Gate"
		var id=World.entrance_at(me[0])
		if not id.is_empty():
			var entry=Directory.LISTINGS[id]
			guide.text=entry.title.to_upper()+"    /    "+entry.description
	update_market(me[0])
	return_button.visible=state.zone!=0 and me[1]>0
	if return_button.visible:
		exit_cell=World.ENTRY
		for span in World.BRIDGES:
			if span.zone==state.zone:
				exit_cell=World.far_end(span)
		return_button.text="Walk to %s  •  %d, %d" % ["gate" if state.zone==1 else "bridge",exit_cell.x,exit_cell.y]
	if me[1]==0:
		hud.text+="\nRebooting in Foundry City…"

func update_roster():
	var names=state.pilots.keys()
	names.sort()
	roster.text="%d here   •   Tab  Pilots   •   Esc  Leave" % names.size()
	if touch_mode:
		roster.text="%d here" % names.size()
	if show_names or Input.is_key_pressed(KEY_TAB):
		for i in names.size():
			var pilot=state.pilots[names[i]]
			var archetype=pilot[2] if pilot.size()>2 else "Warrior"
			var rank=pilot[3] if pilot.size()>3 else 1
			roster.text+=("\n" if i%2==0 else "     ")+names[i]+"  Lv"+str(rank)+"  "+archetype+(" (you)" if names[i]==state.me else "")

func _input(event):
	if event is InputEventKey and not event.echo:
		if event.keycode==KEY_ESCAPE and event.pressed and not form.visible:
			leave()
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
	layout_mobile()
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
	if Input.is_key_pressed(KEY_SPACE) or (touch_mode and strike.button_pressed):
		send("attack")
		scene.trigger_attack()
