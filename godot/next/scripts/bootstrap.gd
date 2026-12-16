extends Node3D

const PluginRegistryType = preload("res://scripts/plugin_registry.gd")
const ServerSessionType = preload("res://scripts/server_session.gd")
const SocialServiceType = preload("res://scripts/social_service.gd")
const CharacterServiceType = preload("res://scripts/character_service.gd")

enum Screen { TITLE, LOGIN, CHARACTER, GAME }

var screen := Screen.TITLE
var ui := CanvasLayer.new()
var content := VBoxContainer.new()
var player := CharacterBody3D.new()
var camera := Camera3D.new()
var world_root := Node3D.new()
var status := Label.new()
var selected_class := "Warrior"
var registry := PluginRegistryType.new()
var server_session := ServerSessionType.new()
var social := SocialServiceType.new()
var characters := CharacterServiceType.new()

func _ready():
	register_core_modules()
	add_child(world_root)
	build_world()
	add_child(camera)
	camera.current = true
	camera.fov = 55.0
	add_child(ui)
	show_title()

func register_core_modules():
	registry.register_plugin("core-ui", "0.1.0", ["ui_theme", "screen_flow"], self)
	registry.register_plugin("core-world", "0.1.0", ["world_generator", "navigation"], self)
	registry.register_plugin("core-social", "0.1.0", ["social_provider"], self)
	registry.register_plugin("core-server", "0.1.0", ["server_session"], self)
	registry.register_plugin("core-characters", "0.1.0", ["character_service"], characters)

func panel_style(color: Color, border: Color) -> StyleBoxFlat:
	var style=StyleBoxFlat.new()
	style.bg_color=color
	style.border_color=border
	style.set_border_width_all(2)
	style.set_corner_radius_all(10)
	style.shadow_color=Color(0,0,0,0.55)
	style.shadow_size=10
	style.set_content_margin_all(22)
	return style

func clear_ui():
	for child in ui.get_children():
		child.queue_free()

func show_title():
	screen=Screen.TITLE
	clear_ui()
	var root=CenterContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.add_child(root)
	var panel=PanelContainer.new()
	panel.custom_minimum_size=Vector2(520,320)
	panel.add_theme_stylebox_override("panel",panel_style(Color("#0d2437ee"),Color("#d9a957")))
	root.add_child(panel)
	content=VBoxContainer.new(); content.alignment=BoxContainer.ALIGNMENT_CENTER; content.add_theme_constant_override("separation",14); panel.add_child(content)
	add_title("IRONCLAD",36,Color("#ffe2a0"))
	add_title("NEW WORLD",20,Color("#75e5d5"))
	add_title("The last city. The wilderness is waiting.",15,Color("#c6d5dc"))
	add_spacer(12)
	add_button("LOGIN",show_login)
	add_button("QUIT",func(): get_tree().quit())

func show_login():
	screen=Screen.LOGIN
	clear_ui()
	var root=CenterContainer.new(); root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); ui.add_child(root)
	var panel=PanelContainer.new(); panel.custom_minimum_size=Vector2(460,300); panel.add_theme_stylebox_override("panel",panel_style(Color("#0d2437ee"),Color("#d9a957"))); root.add_child(panel)
	content=VBoxContainer.new(); content.add_theme_constant_override("separation",12); panel.add_child(content)
	add_title("CONNECT TO WORLD",25,Color("#ffe2a0"))
	var user=LineEdit.new(); user.placeholder_text="Username"; user.custom_minimum_size.y=42; content.add_child(user)
	var passcode=LineEdit.new(); passcode.placeholder_text="Password"; passcode.secret=true; passcode.custom_minimum_size.y=42; content.add_child(passcode)
	add_button("CONTINUE",show_character)
	add_button("BACK",show_title)

func show_character():
	screen=Screen.CHARACTER
	clear_ui()
	var root=CenterContainer.new(); root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); ui.add_child(root)
	var panel=PanelContainer.new(); panel.custom_minimum_size=Vector2(520,380); panel.add_theme_stylebox_override("panel",panel_style(Color("#0d2437ee"),Color("#d9a957"))); root.add_child(panel)
	content=VBoxContainer.new(); content.add_theme_constant_override("separation",12); panel.add_child(content)
	add_title("CHOOSE YOUR SURVIVOR",25,Color("#ffe2a0"))
	add_title("Class identity and equipment will be visible in-world.",14,Color("#c6d5dc"))
	for class_id in ["Warrior","Archer","Mage"]:
		var button=Button.new(); button.text=class_id; button.custom_minimum_size.y=44; button.pressed.connect(func(): selected_class=class_id; show_game()); content.add_child(button)
	add_button("BACK",show_login)

func show_game():
	screen=Screen.GAME
	clear_ui()
	player.position=Vector3(0,0.9,4)
	camera.position=player.position+Vector3(0,4.0,8.0)
	camera.look_at(player.position+Vector3.UP*0.95)
	var hud=Control.new(); hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); ui.add_child(hud)
	var plate=PanelContainer.new(); plate.position=Vector2(20,20); plate.custom_minimum_size=Vector2(250,86); plate.add_theme_stylebox_override("panel",panel_style(Color("#0d2437e8"),Color("#d9a957"))); hud.add_child(plate)
	var label=Label.new(); label.text="Survivor-01\nLEVEL 1  "+selected_class+"\nHP 100 / 100"; label.add_theme_font_size_override("font_size",17); plate.add_child(label)
	var help=Label.new(); help.text="WASD Move   •   Mouse Look   •   E Interact"; help.position=Vector2(20,660); help.add_theme_color_override("font_color",Color("#ffe2a0")); hud.add_child(help)
	status.text="Foundry City  •  Safe settlement  •  World: Eternal"; status.position=Vector2(20,115); status.add_theme_color_override("font_color",Color("#c6d5dc")); hud.add_child(status)

func add_title(text:String, size:int, color:Color):
	var label=Label.new(); label.text=text; label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER; label.add_theme_font_size_override("font_size",size); label.add_theme_color_override("font_color",color); content.add_child(label)

func add_button(text:String, callback:Callable):
	var button=Button.new(); button.text=text; button.custom_minimum_size.y=46; button.pressed.connect(callback); content.add_child(button)

func add_spacer(amount:int):
	var spacer=Control.new(); spacer.custom_minimum_size.y=amount; content.add_child(spacer)

func mat(color:Color, emission:=false):
	var material=StandardMaterial3D.new(); material.albedo_color=color; material.roughness=0.8
	if emission: material.emission_enabled=true; material.emission=color; material.emission_energy_multiplier=0.4
	return material

func cube(pos:Vector3, size:Vector3, color:Color):
	var mesh=BoxMesh.new(); mesh.size=size
	var instance=MeshInstance3D.new(); instance.mesh=mesh; instance.position=pos; instance.material_override=mat(color); world_root.add_child(instance)

func build_world():
	cube(Vector3(0,-0.2,0),Vector3(34,0.4,34),Color("#59745d"))
	for x in range(-14,15,4):
		cube(Vector3(x,0.015,0),Vector3(0.1,0.03,32),Color("#c9b483"))
	for z in range(-14,15,4):
		cube(Vector3(0,0.02,z),Vector3(32,0.03,0.1),Color("#c9b483"))
	for data in [[Vector3(-7,1,-5),Vector3(5,2,5),Color("#4c6670")],[Vector3(7,1,0),Vector3(5,2,5),Color("#6c5648")],[Vector3(-4,1,8),Vector3(5,2,5),Color("#556b54")],[Vector3(7,0.8,8),Vector3(4,1.6,4),Color("#6d6f72")]]:
		cube(data[0],data[1],data[2])
	# Greenhouse and farm plots are part of the first playable town slice.
	cube(Vector3(-8,0.06,8),Vector3(6,0.1,5),Color("#6e513a"))
	for x in [-10,-8,-6]: cube(Vector3(x,0.14,8),Vector3(0.12,0.12,4.5),Color("#66a45c"))
	for x in [-10,-8,-6]: cube(Vector3(x,0.18,8),Vector3(0.3,0.08,0.3),Color("#e2a85f"))
	for z in [-1.5,1.5]: cube(Vector3(10,1.4,z),Vector3(5,2.8,0.1),Color("#77b8bd"))
	var sun=DirectionalLight3D.new(); sun.rotation_degrees=Vector3(-50,-30,0); sun.light_energy=1.1; sun.shadow_enabled=true; add_child(sun)
	var environment=WorldEnvironment.new(); environment.environment=Environment.new(); environment.environment.background_mode=Environment.BG_COLOR; environment.environment.background_color=Color("#8db7c7"); environment.environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR; environment.environment.ambient_light_color=Color.WHITE; environment.environment.ambient_light_energy=0.7; add_child(environment)
	build_player()

func build_player():
	var body=MeshInstance3D.new(); var capsule=CapsuleMesh.new(); capsule.radius=0.32; capsule.height=1.2; capsule.radial_segments=10; body.mesh=capsule; body.position=Vector3(0,0.9,4); body.material_override=mat(Color("#4e79a1")); player.add_child(body)
	var head=MeshInstance3D.new(); var sphere=SphereMesh.new(); sphere.radius=0.27; sphere.height=0.54; sphere.radial_segments=10; head.mesh=sphere; head.position=Vector3(0,1.72,4); head.material_override=mat(Color("#d59a73")); player.add_child(head)
	add_child(player)

func _physics_process(delta):
	if screen!=Screen.GAME: return
	var input=Input.get_vector("move_left","move_right","move_forward","move_back")
	var direction=Vector3(input.x,0,input.y)
	player.velocity=direction*4.0
	player.move_and_slide()
	camera.position=camera.position.lerp(player.position+Vector3(0,4.0,8.0),1.0-exp(-8.0*delta))
	camera.look_at(player.position+Vector3.UP*0.95)
