extends Node3D

# Reusable paper-doll actor. New classes, gear tiers and cosmetics can add a
# palette or a layer without changing world_view.gd or the network protocol.
var target := Vector3.ZERO
var tag_text := ""
var class_id := "Warrior"
var level := 1
var gear := "starter"
var sprite := Sprite3D.new()
var shadow := Sprite3D.new()
var label := Label3D.new()
var model_root := Node3D.new()
var use_model := false
var phase := 0.0
var attack_flash := 0.0

const CLASS_COLORS={"Warrior":Color("#d45b4d"),"Trojan":Color("#d79a38"),"Archer":Color("#46a77b"),"Mage":Color("#8064d9"),"Raider":Color("#c74655")}

func setup(tint, tag, archetype="Warrior", rank=1, tier="starter"):
	for child in get_children():
		remove_child(child)
		child.free()
	sprite=Sprite3D.new()
	shadow=Sprite3D.new()
	label=Label3D.new()
	tag_text=tag; class_id=archetype if not archetype.is_empty() else "Warrior"; level=rank; gear=tier
	var accent=CLASS_COLORS.get(class_id,tint)
	var atlas=Image.create(22*4,26,false,Image.FORMAT_RGBA8)
	for frame in 4: paint_frame(atlas,frame,accent)
	sprite.texture=ImageTexture.create_from_image(atlas)
	sprite.hframes=4; sprite.frame=0; sprite.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
	var shadow_image=Image.create(18,6,false,Image.FORMAT_RGBA8)
	for y in 6:
		for x in 18:
			var edge=abs(x-8.5)/8.5
			shadow_image.set_pixel(x,y,Color(0.01,0.03,0.07,0.38 if edge<0.85 else 0.16))
	shadow.texture=ImageTexture.create_from_image(shadow_image)
	shadow.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
	shadow.billboard=BaseMaterial3D.BILLBOARD_FIXED_Y; shadow.pixel_size=0.05; shadow.position=Vector3(0,0.02,0.02)
	shadow.alpha_cut=SpriteBase3D.ALPHA_CUT_DISCARD
	add_child(shadow)
	# Keep the avatar closer to human scale against the larger town structures.
	sprite.billboard=BaseMaterial3D.BILLBOARD_FIXED_Y; sprite.pixel_size=0.045; sprite.position.y=0.5
	sprite.alpha_cut=SpriteBase3D.ALPHA_CUT_DISCARD; sprite.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(sprite)
	label.billboard=BaseMaterial3D.BILLBOARD_ENABLED; label.no_depth_test=true; label.pixel_size=0.006
	label.font_size=32; label.position.y=1.12; label.outline_size=10; add_child(label)
	if use_model:
		build_model(tint)

func set_presentation(third_person: bool, tint=Color.WHITE):
	use_model=third_person
	if not is_inside_tree() or sprite.texture==null:
		return
	if use_model:
		sprite.hide()
		shadow.hide()
		build_model(tint)
	else:
		model_root.hide()
		sprite.show()
		shadow.show()

func model_material(color: Color, metallic:=0.0, emission:=false):
	var mat=StandardMaterial3D.new()
	mat.albedo_color=color
	mat.metallic=metallic
	mat.roughness=0.7
	if emission:
		mat.emission_enabled=true
		mat.emission=color
		mat.emission_energy_multiplier=0.25
	return mat

func model_part(mesh: Mesh, pos: Vector3, color: Color, metallic:=0.0):
	var part=MeshInstance3D.new()
	part.mesh=mesh
	part.position=pos
	part.material_override=model_material(color,metallic)
	model_root.add_child(part)
	return part

func build_model(tint):
	if model_root.is_inside_tree():
		model_root.queue_free()
	model_root=Node3D.new()
	add_child(model_root)
	var accent=CLASS_COLORS.get(class_id,tint)
	var gear_color=Color("#f6c95b") if gear=="endgame" else (Color("#7bc9c4") if gear=="reinforced" else Color("#b8c6c9"))
	var body=CapsuleMesh.new(); body.radius=0.24; body.height=0.7; body.radial_segments=8; body.rings=3
	model_part(body,Vector3(0,0.62,0),accent)
	var head=SphereMesh.new(); head.radius=0.2; head.height=0.38; head.radial_segments=8; head.rings=4
	model_part(head,Vector3(0,1.15,0),Color("#e2a17e"))
	var chest=BoxMesh.new(); chest.size=Vector3(0.48,0.34,0.3)
	model_part(chest,Vector3(0,0.72,0),gear_color,0.18)
	for side in [-1,1]:
		var leg=BoxMesh.new(); leg.size=Vector3(0.13,0.42,0.15)
		model_part(leg,Vector3(0.13*side,0.23,0),Color("#29333f"))
	var helm=BoxMesh.new(); helm.size=Vector3(0.43,0.1,0.38)
	model_part(helm,Vector3(0,1.32,0),gear_color,0.25)
	if class_id in ["Warrior","Trojan"]:
		var blade=BoxMesh.new(); blade.size=Vector3(0.07,0.85,0.12)
		var weapon=model_part(blade,Vector3(0.4,0.67,0.02),Color("#dbe8ec"),0.5)
		weapon.rotation.z=-0.28
	elif class_id=="Archer":
		var bow=BoxMesh.new(); bow.size=Vector3(0.06,0.78,0.06)
		var bow_part=model_part(bow,Vector3(0.38,0.7,0.04),Color("#d9a55c"))
		bow_part.rotation.z=-0.45
	else:
		var staff=BoxMesh.new(); staff.size=Vector3(0.06,0.9,0.06)
		model_part(staff,Vector3(0.38,0.65,0.04),Color("#8f6ad4"))
	model_root.show()

func refresh_profile(tint, tag, archetype, rank, tier):
	if class_id!=archetype or level!=rank or gear!=tier:
		setup(tint,tag,archetype,rank,tier)

func paint_frame(image: Image, frame: int, accent: Color):
	var ox=frame*22; var ink=Color("#111827"); var skin=Color("#f1b18b")
	var metal=Color("#d7e4eb") if gear=="starter" else (Color("#8bd6d1") if gear=="reinforced" else Color("#f6c95b"))
	var dark=accent.darkened(0.42); var cloth=accent.lightened(0.16)
	var px=func(x,y,c): image.set_pixel(ox+x,y,c)
	for x in range(5,17): px.call(x,3,ink)
	for x in range(7,15): px.call(x,4,ink); px.call(x,5,skin); px.call(x,6,skin)
	for x in range(6,16): px.call(x,7,skin); px.call(x,8,ink if x in [6,15] else dark)
	px.call(9,6,ink); px.call(12,6,ink)
	if class_id in ["Warrior","Trojan"]:
		for x in range(5,17): px.call(x,3,metal)
		px.call(4,4,metal); px.call(17,4,metal)
	if class_id=="Mage":
		for x in range(4,18): px.call(x,3,Color("#44327c"))
		for x in range(6,16): px.call(x,2,Color("#704ed0"))
		px.call(11,0,Color("#ffd35b")); px.call(11,1,Color("#ffd35b"))
	if class_id=="Archer":
		for x in range(5,17): px.call(x,3,Color("#3a6e53"))
		px.call(4,4,Color("#3a6e53")); px.call(17,4,Color("#3a6e53"))
	var left=4 if class_id=="Trojan" else (6 if class_id=="Warrior" else 7)
	var right=18 if class_id=="Trojan" else (16 if class_id=="Warrior" else 15)
	for y in range(9,17):
		var inset=0 if y<11 else (1 if y<14 else 2)
		for x in range(left+inset,right-inset+1):
			px.call(x,y,ink if x in [left+inset,right-inset] else (metal if y<13 else cloth))
	# Belt, chest plate and class crest break up the silhouette into readable gear layers.
	for x in range(left+2,right-1): px.call(x,13,Color("#3a2631")); px.call(x,14,metal)
	px.call(11,11,Color("#ffe18a")); px.call(11,12,Color("#ffe18a"))
	if class_id=="Mage":
		for y in range(12,19):
			for x in range(4,18):
				if abs(x-11)<=y-11: px.call(x,y,cloth if x%2 else dark)
	if class_id=="Archer":
		for y in range(11,19): px.call(7,y,ink); px.call(15,y,ink)
		for x in range(8,15): px.call(x,10,Color("#a6e3b1"))
	if class_id in ["Warrior","Trojan"]:
		for y in range(9,18): px.call(3,y,metal if gear!="starter" else ink)
		px.call(2,8,metal); px.call(2,18,metal)
		if class_id=="Warrior":
			for y in range(9,18): px.call(18,y,cloth)
			px.call(17,8,cloth); px.call(19,8,cloth)
		else:
			px.call(2,7,metal); px.call(19,7,metal)
			px.call(2,18,metal); px.call(19,18,metal)
	elif class_id=="Archer":
		for y in range(8,20): px.call(18,y,Color("#8a542e"))
		px.call(17,8,Color("#e8c56e")); px.call(19,8,Color("#e8c56e"))
	else:
		px.call(18,10,Color("#ffdb62")); px.call(18,11,Color("#ffdb62"))
		px.call(18,12,Color("#a87cff"))
	var stride=1 if frame%2==1 else 0
	for y in range(18,24):
		px.call(8-stride,y,metal if gear=="endgame" else ink); px.call(13+stride,y,metal if gear=="endgame" else ink)
	px.call(4,12,ink); px.call(17,12,ink)

func health(hp):
	sprite.visible=hp>0
	if not tag_text.is_empty():
		label.text=tag_text+"  Lv"+str(level)+"  "+class_id+"\n"+"━".repeat(clampi(ceili(hp/2.0),0,5))
		label.modulate=Color.WHITE if hp>3 else Color.SALMON

func attack(): attack_flash=0.28

func _process(delta):
	var moving=position.distance_to(target)>0.03
	position=position.move_toward(target,delta*5.5); phase+=delta*(8.0 if moving else 2.0)
	if attack_flash>0: attack_flash-=delta; sprite.modulate=Color("#fff1bd")
	else: sprite.modulate=Color.WHITE
	sprite.frame=2 if attack_flash>0 else (int(phase)%4 if moving else int(phase*0.5)%2)
