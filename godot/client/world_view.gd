extends Node3D

const World = preload("res://shared/world.gd")
const SCALE = 45.254834 # projected tile half-width = 32 at 45 degrees
const CENTER = Vector3(31.5,0,31.5)
var camera := Camera3D.new()
var light := DirectionalLight3D.new()
var stream := preload("terrain_stream.gd").new()
var terrain := Node3D.new()
var backdrop := SubViewport.new()
var foundry
var booths={}
var actors := {}
var attack_request := false
var zone := -1
var distance := 12.0
var art = preload("architecture.gd").new()
var focus := CENTER
var effects := preload("foundry_fx.gd").new()
var third_person := false

static func point(tile):
	return Vector3(tile.x,0,tile.y)

func setup(city):
	foundry = city
	third_person = "--third-person" in OS.get_cmdline_user_args()
	add_child(stream)
	add_child(terrain)
	add_child(camera)
	camera.projection = Camera3D.PROJECTION_PERSPECTIVE if third_person else Camera3D.PROJECTION_ORTHOGONAL
	# A slightly higher orthographic angle exposes more ground depth while
	# keeping the character anchored naturally against the architecture.
	camera.rotation_degrees = Vector3(-33,45,0)
	if third_person:
		camera.fov=55.0
	camera.current = true
	camera.environment = Environment.new()
	camera.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	camera.environment.ambient_light_color = Color.WHITE
	camera.environment.ambient_light_energy = 0.49
	add_child(light)
	light.shadow_enabled = true
	light.directional_shadow_max_distance = 60
	backdrop.size = Vector2i(1680,960)
	backdrop.disable_3d = true
	backdrop.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(backdrop)
	backdrop.add_child(foundry)
	foundry.position = Vector2(840,240)
	add_child(effects)

func trigger_attack():
	attack_request=true

func zoom(amount):
	if third_person:
		camera.fov=clampf(camera.fov+amount*3.0,42.0,68.0)
	else:
		distance = clampf(distance+amount,8.5,14.5)
		camera.size = distance

func pick(screen):
	# Off-screen tiles can project behind the orthographic near plane.
	var origin=camera.project_ray_origin(screen)
	var direction=camera.project_ray_normal(screen)
	var hit=origin-direction*(origin.y/direction.y)
	return Vector2i(roundi(hit.x),roundi(hit.z))

func destination(screen):
	var tile = pick(screen)
	for span in World.BRIDGES:
		if span.zone!=zone:
			continue
		var end=World.far_end(span)
		var label=camera.unproject_position(point(end)+Vector3.UP*1.02)
		if World.bridge_at(zone,tile)==span or Rect2(label-Vector2(70,14),Vector2(140,28)).has_point(screen):
			return end
	if zone!=0:
		return tile
	if tile in World.STALLS or tile==World.GATE or not World.entrance_at(tile).is_empty():
		var marker=camera.unproject_position(point(tile))
		if marker.distance_to(screen)<0.22*get_viewport().get_visible_rect().size.y/camera.size:
			return tile
	for title in World.BUILDINGS:
		var shop=World.BUILDINGS[title]
		var center=point(shop.origin)+Vector3(0.5,0,0.5)
		var height=World.BUILDINGS[title].height
		# Project the building volume so clicks high on a roof reach the
		# entrance instead of the street behind the roof.
		var outline=PackedVector2Array()
		for x in [-1,1]:
			for z in [-1,1]:
				for h in [0,height*0.65]:
					outline.append(camera.unproject_position(center+Vector3(x,h,z)))
		outline.append(camera.unproject_position(center+Vector3.UP*height))
		if Geometry2D.is_point_in_polygon(screen,Geometry2D.convex_hull(outline)):
			return shop.entrance
	return World.approach(tile)

func build_map():
	for child in terrain.get_children():
		terrain.remove_child(child)
		child.queue_free()
	booths.clear()
	art.root = terrain
	if zone==0:
		# Map the painted diamond to the XZ plane, undoing the camera's foreshortening.
		var floor_mesh=SurfaceTool.new()
		floor_mesh.begin(Mesh.PRIMITIVE_TRIANGLES)
		for v in [Vector2(-8,-8),Vector2(8,-8),Vector2(8,8),Vector2(-8,-8),Vector2(8,8),Vector2(-8,8)]:
			var pixel=Vector2(840+(v.x-v.y)*32,480+(v.x+v.y)*16)
			floor_mesh.set_uv(pixel/Vector2(backdrop.size))
			floor_mesh.set_normal(Vector3.UP)
			floor_mesh.add_vertex(Vector3(v.x,0,v.y))
		var material = StandardMaterial3D.new()
		material.metallic_specular = 0.0
		material.albedo_texture = backdrop.get_texture()
		material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR
		var ground = MeshInstance3D.new()
		ground.mesh = floor_mesh.commit()
		ground.material_override = material
		ground.position = CENTER
		terrain.add_child(ground)
		art.city()
		for i in World.STALLS.size():
			art.market_rug(point(World.STALLS[i]),i)
		art.box(CENTER-Vector3.UP*0.75,Vector3(130,0.4,130),Color("#347d85"))
	elif zone==1:
		art.gate(World.ENTRY,"FOUNDRY CITY")
	else:
		art.district(zone)
		art.district_details(zone)
	for span in World.BRIDGES:
		if span.zone==zone:
			art.bridge(span)
	effects.visible = zone==0

func update_frame(s):
	set_meta("active_pilot",s.me)
	var changed = zone!=s.zone
	if changed:
		camera.environment.ambient_light_color=Color.WHITE
		zone = s.zone
		build_map()
		zoom(0)
	if zone!=1:
		var minute = s.get("minute",720)
		if changed or foundry.minute!=minute:
			foundry.set_time(minute)
			if zone==0:
				backdrop.render_target_update_mode = SubViewport.UPDATE_ONCE
			else:
				camera.environment.ambient_light_color=foundry.palette(Color("#ffd2b4"),Color.WHITE,Color("#6576b5"))
			light.rotation_degrees = Vector3(-32-30*maxf(foundry.sun,0),145+55*sin(TAU*minute/1440.0),0)
			light.light_color = foundry.palette(Color("#ffd8ad"),Color.WHITE,Color("#a4bcff"))
			light.light_energy = 0.20+0.018*foundry.day
	else:
		light.rotation_degrees = Vector3(-48,-34,0)
		light.light_color = Color("#ffdbb4")
		light.light_energy = 0.32
	if zone==0:
		for i in booths.keys():
			if not s.stalls.has(i):
				booths[i].queue_free()
				booths.erase(i)
		for i in s.stalls:
			if not booths.has(i):
				booths[i]=art.stall(point(World.STALLS[i]),i)
	stream.update(zone,s.pilots[s.me][0])
	var me = point(s.pilots[s.me][0])
	focus = me
	if zone==0:
		var local = camera.basis.inverse()*(me-CENTER)
		var x = move_toward(local.x,0.0,1.5)
		var y = local.y+0.8
		focus = CENTER + camera.basis.x*x + camera.basis.y*y

	if changed:
		camera.position = focus + camera.basis.z*32
	var used = {}
	var counts = {}
	for p in s.pilots.values():
		counts[p[0]]=counts.get(p[0],0)+1
	var seen = {}
	for tag in s.pilots:
		var p = s.pilots[tag]
		var index = seen.get(p[0],0)
		seen[p[0]]=index+1
		var offset = camera.basis.x*(index-(counts[p[0]]-1)*0.5)*0.63
		var archetype=p[2] if p.size()>2 else "Warrior"
		var rank=int(p[3]) if p.size()>3 else 1
		var tier=p[4] if p.size()>4 else "starter"
		actor(used,tag,point(p[0])+offset,p[1],Color.AQUAMARINE if tag==s.me else Color.ORANGE,tag,archetype,rank,tier)
	for i in s.bots.size():
		var bot = s.bots[i]
		if bot.hp:
			actor(used,"#"+str(i),point(bot.pos),bot.hp*10.0/3,Color.TOMATO,"Raider","Raider",1,"starter")
	for i in s.loot.size():
		actor(used,"$"+str(i),point(s.loot[i].pos),10,Color.GOLD,"")
	attack_request=false
	for key in actors.keys():
		if not used.has(key):
			actors[key].queue_free()
			actors.erase(key)

func actor(used,key,pos,hp,tint,tag,archetype="Warrior",rank=1,tier="starter"):
	used[key]=true
	if not actors.has(key):
		var unit = preload("unit.gd").new()
		add_child(unit)
		unit.setup(tint,tag,archetype,rank,tier)
		unit.position=pos
		actors[key]=unit
	var unit = actors[key]
	unit.refresh_profile(tint,tag,archetype,rank,tier)
	unit.target=pos
	if tag==get_meta("active_pilot","") and attack_request:
		unit.attack()
	if tag=="#0" and hp<30:
		unit.attack()
	if unit.position.distance_to(pos)>1.6:
		unit.position=pos
	unit.health(hp)

func _process(delta):
	if not visible or zone<0:
		return
	camera.position = camera.position.lerp(focus+camera.basis.z*32,1-exp(-12*delta))
	if effects.visible:
		effects.position = camera.unproject_position(point(World.CORE.position))
		effects.scale = Vector2.ONE*get_viewport().get_visible_rect().size.y/(camera.size*SCALE)
