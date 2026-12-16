extends RefCounted

const World = preload("res://shared/world.gd")
const WOOD = Color("#8e3724")
const BRASS = Color("#e7ad53")
const TEAL = Color("#285e60")
const BUILDING_SCALE=1.0
var root: Node3D
var materials = {}

func mesh(shape,pos,color,lit=false):
	var part=MeshInstance3D.new()
	part.mesh=shape
	part.position=pos
	var key=[color,lit]
	if not materials.has(key):
		var mat=StandardMaterial3D.new()
		mat.albedo_color=color
		# Keep the stylized palette, but let light describe the planes and edges.
		# This gives roofs, stone, water and metal a more dimensional response
		# without introducing external texture assets.
		mat.roughness=0.72 if not lit else 0.42
		mat.metallic=0.16 if color.r+color.g+color.b>1.35 else 0.04
		mat.metallic_specular=0.28
		mat.vertex_color_use_as_albedo=true
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED
		if lit:
			mat.emission_enabled=true
			mat.emission=color
			mat.emission_energy_multiplier=0.22
		materials[key]=mat
	part.material_override=materials[key]
	root.add_child(part)
	return part

func box(pos,size,color,lit=false):
	var block=BoxMesh.new()
	block.size=size
	return mesh(block,pos,color,lit)

func sign_at(pos,text,color):
	var label=Label3D.new()
	label.text=text
	label.font_size=44
	label.outline_size=14
	label.pixel_size=0.0055
	label.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	label.modulate=color
	label.position=pos
	root.add_child(label)

func lantern(pos):
	var shade=SphereMesh.new()
	shade.radius=0.12
	shade.height=0.34
	shade.radial_segments=8
	shade.rings=4
	mesh(shade,pos,Color("#ff5931"),true)
	box(pos+Vector3.DOWN*0.18,Vector3(0.12,0.05,0.12),BRASS)
	box(pos+Vector3.UP*0.18,Vector3(0.13,0.08,0.13),BRASS)
	var lamp=OmniLight3D.new()
	lamp.position=pos
	lamp.light_color=Color("#ff7229")
	lamp.light_energy=0.48
	lamp.omni_range=1.35
	root.add_child(lamp)

# Square hip roof with a bowed profile and raised corners.
func roof_vertex(side,t,radius):
	var y=0.66*pow(1-radius,2)+0.15*pow(abs(t),4)*radius
	return Vector3(t*radius,y,radius).rotated(Vector3.UP,side*PI/2)

func roof(pos,width,color):
	var surface=SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for side in 4:
		for i in range(-10,10):
			for ring in range(1,6):
				var r=ring/5.0
				var a=roof_vertex(side,i/10.0,r)
				var b=roof_vertex(side,(i+1)/10.0,r)
				var c=roof_vertex(side,(i+1)/10.0,r-0.2)
				var d=roof_vertex(side,i/10.0,r-0.2)
				surface.set_color(color if i%2==0 else color.darkened(0.16))
				for v in [a,b,c,a,c,d]:
					surface.add_vertex(v*width)
				if i==-10:
					var strip=Vector3(0.025,0.015,0).rotated(Vector3.UP,side*PI/2)
					surface.set_color(BRASS)
					for v in [a,d,d+strip,a,d+strip,a+strip]:
						surface.add_vertex((v+Vector3.UP*0.01)*width)
				if ring==5:
					surface.set_color(BRASS)
					for v in [a,a-Vector3.UP*0.06,b,b,a-Vector3.UP*0.06,b-Vector3.UP*0.06]:
						surface.add_vertex(v*width)
	surface.generate_normals()
	mesh(surface.commit(),pos,Color.WHITE)
	box(pos+Vector3.UP*width*0.68,Vector3.ONE*0.11,BRASS)

func hall(center,tiers,color):
	box(center+Vector3.UP*0.09,Vector3(2,0.18,2),Color("#847560"))
	box(center+Vector3.UP*0.21,Vector3(1.9,0.08,1.9),Color("#d4bd92"))
	for tier in tiers:
		var w=0.78-0.16*tier
		var p=center+Vector3.UP*(0.61+tier*0.84)
		box(p,Vector3(w*2,0.78,w*2),WOOD)
		for side in [Vector3.RIGHT,Vector3.BACK]:
			var across=Vector3.UP.cross(side)
			var face=p+side*(w+0.01)
			for i in range(-3,4):
				box(face+across*(i*w/4),Vector3.ONE*0.035+Vector3.UP*0.47+across.abs()*w*0.12,Color("#ffc669"),true)
			for y in [-0.24,0.0,0.24]:
				box(face+Vector3.UP*y+side*0.02,Vector3.ONE*0.04+across.abs()*w*2,WOOD)
			lantern(p+side*(w+0.15)+across*(w-0.04))
		box(p+Vector3.UP*0.36,Vector3(w*2+0.28,0.09,w*2+0.28),BRASS)
		roof(p+Vector3.UP*0.46,w+0.28,color)

func gate(tile,title):
	var center=Vector3(tile.x,0,tile.y)
	for side in [-1,1]:
		var base=center+Vector3(0.44,0,-0.44)*side
		box(base+Vector3.UP*0.63,Vector3(0.14,1.26,0.14),WOOD)
		box(base+Vector3.UP*0.57,Vector3(0.15,0.84,0.15),Color("#50ddea"),true)
		lantern(base+Vector3(0.18*side,0.97,-0.18*side))
	for y in [1.24,1.41]:
		box(center+Vector3.UP*y,Vector3(2.1,0.1,0.17),TEAL if y>1.3 else BRASS).rotation.y=PI/4
	sign_at(center+Vector3.UP*1.7,title,Color("#7dfaff"))

func smelter(center):
	var stone=Color("#544244")
	box(center+Vector3.UP*0.1,Vector3(2,0.2,2),Color("#9c775c"))
	box(center+Vector3.UP*0.59,Vector3(1.65,0.86,1.65),stone)
	for h in [0.26,0.89,1.04]:
		box(center+Vector3.UP*h,Vector3(1.78,0.07,1.78),BRASS)
	for side in [Vector3.RIGHT,Vector3.BACK]:
		var face=center+side*0.84+Vector3.UP*0.56
		var across=side.cross(Vector3.UP)
		box(face,Vector3(0.04,0.45,0.04)+across.abs()*0.82,Color("#ff5925"),true)
		for i in range(-2,3):
			box(face+side*0.04+across*i*0.16,Vector3(0.05,0.5,0.05),stone)
		lantern(face+side*0.16-across.abs()*0.68)
	for i in [-1,0,1]:
		var offset=center+Vector3(i*0.44,1.06,-i*0.44)
		var height=1.22 if i==0 else 0.77
		var shaft=CylinderMesh.new()
		shaft.height=height
		shaft.bottom_radius=0.27
		shaft.top_radius=0.19
		shaft.radial_segments=10
		mesh(shaft,offset+Vector3.UP*height/2,stone)
		for h in [0.12,height-0.1,height]:
			var rim=CylinderMesh.new()
			rim.height=0.06
			rim.top_radius=0.28
			rim.bottom_radius=0.28
			mesh(rim,offset+Vector3.UP*h,BRASS if h!=height else Color("#ff7331"),true)

func assembly(center):
	var frame=Color("#24635e")
	box(center+Vector3.UP*0.1,Vector3(2,0.2,2),Color("#72737a"))
	for x in [-0.77,0.77]:
		for z in [-0.77,0.77]:
			var post=center+Vector3(x,0.74,z)
			box(post,Vector3(0.15,1.08,0.15),WOOD)
			box(post+Vector3.UP*0.39,Vector3(0.23,0.12,0.23),BRASS)
	box(center+Vector3.UP*1.24,Vector3(1.95,0.12,1.95),frame)
	roof(center+Vector3.UP*1.33,1.04,frame)
	for side in [-1,1]:
		box(center+Vector3(side*0.26,0.41,0),Vector3(0.26,0.42,0.32),TEAL)
		box(center+Vector3(side*0.48,0.71,0),Vector3(0.23,0.38,0.38),BRASS)
	box(center+Vector3.UP*0.74,Vector3(0.69,0.4,0.49),TEAL)
	box(center+Vector3.UP*1.02,Vector3(0.42,0.25,0.38),BRASS)
	box(center+Vector3(0,1.04,0.2),Vector3(0.34,0.08,0.04),Color.CYAN,true)
	lantern(center+Vector3(-0.68,0.98,0.95))
	lantern(center+Vector3(0.95,0.98,-0.68))

func guild(center):
	hall(center,2,Color("#71364f"))
	for side in [Vector3.RIGHT,Vector3.BACK]:
		var across=side.cross(Vector3.UP).abs()
		var p=center+side*0.93+across*0.26+Vector3.UP*0.64
		box(p,Vector3(0.035,0.74,0.035)+across*0.3,Color("#931633"))
		box(p+side*0.03,Vector3.ONE*0.16,BRASS).rotation.y=PI/4
		box(p-Vector3.UP*0.34,Vector3(0.05,0.055,0.05)+across*0.32,BRASS)

func archive(center):
	var blue=Color("#364a71")
	for level in 3:
		var ring=CylinderMesh.new()
		ring.radial_segments=8
		ring.top_radius=0.97-0.07*level
		ring.bottom_radius=ring.top_radius
		ring.height=0.36
		mesh(ring,center+Vector3.UP*(0.18+level*0.36),blue if level!=1 else BRASS)
	var dome=SphereMesh.new()
	dome.radius=0.86
	dome.height=1.48
	dome.radial_segments=16
	dome.rings=8
	mesh(dome,center+Vector3.UP,Color("#218997"))
	for i in 12:
		var radial=Vector3.BACK.rotated(Vector3.UP,i*TAU/12)
		box(center+radial*0.86+Vector3.UP*0.56,Vector3(0.11,0.93,0.11),blue)
	box(center+Vector3.UP*1.85,Vector3(0.08,0.52,0.08),BRASS)
	lantern(center+Vector3.UP*1.95)

func market(center):
	box(center+Vector3.UP*0.1,Vector3(1.96,0.2,1.96),WOOD)
	for x in [-0.78,0.78]:
		for z in [-0.77,0.77]:
			box(center+Vector3(x,0.7,z),Vector3(0.09,1.16,0.09),WOOD)
	for i in range(-4,5):
		var cloth=Color("#fff0c7") if i%2==0 else Color("#cc4830")
		for side in [-1,1]:
			box(center+Vector3(i*0.22,1.28,side*0.46),Vector3(0.22,0.06,1.02),cloth).rotation.x=side*0.38
		box(center+Vector3(i*0.22,1.01,0.92),Vector3(0.22,0.19,0.06),cloth)
	for side in [Vector3.RIGHT,Vector3.BACK]:
		var across=side.cross(Vector3.UP).abs()
		box(center+side*0.64+Vector3.UP*0.35,Vector3(0.4,0.32,0.4)+across*1.2,BRASS)
		for i in 5:
			box(center+side*0.64+across*(i-2)*0.29+Vector3.UP*0.6,Vector3.ONE*0.21,[TEAL,BRASS,WOOD][i%3])

func cargo(pos):
	box(pos+Vector3.UP*0.2,Vector3(0.45,0.4,0.45),Color("#8c5029"))
	for h in [0.06,0.36]:
		box(pos+Vector3.UP*h,Vector3(0.48,0.05,0.48),BRASS)
	box(pos+Vector3.UP*0.21,Vector3(0.075,0.42,0.47),TEAL)

func barrel(pos, tint=Color("#a96432")):
	var drum=CylinderMesh.new()
	drum.top_radius=0.2
	drum.bottom_radius=0.23
	drum.height=0.42
	drum.radial_segments=10
	mesh(drum,pos+Vector3.UP*0.21,tint)
	for y in [0.08,0.34]:
		var hoop=CylinderMesh.new()
		hoop.top_radius=0.235
		hoop.bottom_radius=0.235
		hoop.height=0.035
		hoop.radial_segments=10
		mesh(hoop,pos+Vector3.UP*y,BRASS)

func signpost(pos, text, tint=Color("#ffe6a4")):
	box(pos+Vector3.UP*0.58,Vector3(0.1,1.16,0.1),WOOD)
	box(pos+Vector3.UP*0.92,Vector3(0.78,0.16,0.08),BRASS)
	sign_at(pos+Vector3(0,1.05,0),text,tint)

func rooftop(center,style):
	match style:
		"relay":
			var spire=center+Vector3.UP*2.34
			box(spire+Vector3.UP*0.24,Vector3(0.065,0.58,0.065),BRASS)
			for i in 3:
				var w=0.43-i*0.095
				box(spire+Vector3.UP*(0.13+0.12*i),Vector3(w,0.055,w),Color("#6fddff"),true)
			box(spire+Vector3.UP*0.51,Vector3.ONE*0.12,Color.WHITE,true)
		"repair":
			var badge=center+Vector3.UP*1.99
			for size in [Vector3(0.51,0.14,0.09),Vector3(0.14,0.51,0.09)]:
				box(badge,size,Color("#5dffbf"),true).rotation.y=PI/4
		"depot":
			for side in [Vector3.RIGHT,Vector3.BACK]:
				cargo(center+side*0.99+side.cross(Vector3.UP).abs()*0.38)
		"forge","banners":
			for side in [Vector3.RIGHT,Vector3.BACK]:
				var post=center+side*0.96-side.cross(Vector3.UP).abs()*0.95
				box(post+Vector3.UP*0.91,Vector3(0.055,1.82,0.055),BRASS)
				var flag=post+Vector3.UP*1.6+side*0.19
				box(flag,side*0.36+Vector3(0.03,0.38,0.03),Color("#ac2d28"))
				box(flag+Vector3.UP*0.1,side*0.38+Vector3(0.035,0.05,0.035),BRASS)
				box(post+Vector3.UP*1.85,Vector3.ONE*0.1,BRASS)

func industrial_module(center, label, accent=Color("#4d8f99")):
	box(center+Vector3.UP*0.1,Vector3(1.7,0.2,1.7),Color("#4a555b"))
	box(center+Vector3.UP*0.48,Vector3(1.42,0.58,1.42),Color("#68777a"))
	box(center+Vector3.UP*0.8,Vector3(1.5,0.08,1.5),accent)
	for side in [Vector3.RIGHT,Vector3.BACK]:
		box(center+side*0.74+Vector3.UP*0.47,Vector3(0.08,0.58,0.08),BRASS)
		box(center+side*0.74+Vector3.UP*0.2,Vector3(0.2,0.07,0.2),BRASS)
	var tank=CylinderMesh.new()
	tank.height=0.92
	tank.top_radius=0.25
	tank.bottom_radius=0.3
	tank.radial_segments=10
	mesh(tank,center+Vector3(0.32,1.24,0.15),Color("#7a8888"))
	box(center+Vector3(0.32,1.72,0.15),Vector3(0.38,0.08,0.38),BRASS)
	lantern(center+Vector3(-0.56,1.04,0.56))
	sign_at(center+Vector3(0.8,0.9,0.8),label,Color("#8beaf0"))

func industrial_trim(center, style):
	var pipe=CylinderMesh.new()
	pipe.height=1.4
	pipe.top_radius=0.06
	pipe.bottom_radius=0.06
	pipe.radial_segments=8
	mesh(pipe,center+Vector3(-0.82,1.02,0.7),BRASS)
	box(center+Vector3(-0.82,1.7,0.7),Vector3(0.22,0.08,0.22),Color("#ff7141"),true)
	if style in ["smelter","forge","depot"]:
		for i in 3:
			box(center+Vector3(-0.58+i*0.28,0.18,-0.92),Vector3(0.18,0.26,0.08),Color("#59676a"))

func buildings():
	var directory=preload("city_directory.gd").LISTINGS
	for id in World.BUILDINGS:
		var plot=World.BUILDINGS[id]
		var entry=directory[id]
		var center=Vector3(plot.origin.x+0.5,0,plot.origin.y+0.5)
		var accent=BRASS
		match entry.style:
			"smelter": smelter(center)
			"forge": hall(center,2,TEAL)
			"assembly": assembly(center)
			"relay":
				hall(center,2,Color("#3d5482"))
				accent=Color.SKY_BLUE
			"repair":
				hall(center,1,TEAL)
				accent=Color.AQUAMARINE
			"depot": hall(center,1,Color("#b64421"))
			"banners": guild(center)
			"dome": archive(center)
			"stalls": market(center)
			"inn":
				hall(center,1,Color("#684179"))
				for i in range(-1,2):
					lantern(center+Vector3(0.93,0.76,i*0.36))
		rooftop(center,entry.style)
		industrial_trim(center,entry.style)
		sign_at(center+Vector3(0.99,0.77,0.99),entry.title.to_upper(),accent)
		if plot.entrance!=World.REPAIR:
			var step=Vector3(plot.entrance.x,0.015,plot.entrance.y)
			for width in [0.56,0.36]:
				box(step,Vector3(width,0.015,width),BRASS if width>0.5 else WOOD).rotation.y=PI/4
				step.y+=0.012

func bush(center, color=Color("#3f8b59")):
	var leaf=SphereMesh.new()
	leaf.radius=0.28
	leaf.height=0.5
	leaf.radial_segments=8
	leaf.rings=4
	for offset in [Vector3(-0.22,0.22,0),Vector3(0.2,0.24,0.06),Vector3(0,0.35,-0.18)]:
		mesh(leaf,center+offset,color)
	box(center+Vector3.DOWN*0.02,Vector3(0.46,0.08,0.46),Color("#6c482f"))

func grass(center, color=Color("#6ea85a")):
	# Three low-poly blades create a readable tuft without a texture atlas.
	for i in 3:
		var blade=BoxMesh.new()
		blade.size=Vector3(0.035,0.22+0.04*i,0.06)
		var part=mesh(blade,center+Vector3((i-1)*0.07,0.11,0),color)
		part.rotation_degrees.y=-18+18*i
		part.rotation_degrees.z=-10+10*i

func flower(center, petal=Color("#e58a9b")):
	box(center+Vector3.UP*0.08,Vector3(0.035,0.16,0.035),Color("#4b8d4d"))
	var bloom=SphereMesh.new()
	bloom.radius=0.09
	bloom.height=0.16
	bloom.radial_segments=6
	bloom.rings=3
	for offset in [Vector3(-0.07,0.17,0),Vector3(0.07,0.17,0),Vector3(0,0.17,0.07)]:
		mesh(bloom,center+offset,petal)
	mesh(bloom,center+Vector3(0,0.19,0),Color("#ffd15c"),true)

func ground_patch(center, tint=Color("#789f59")):
	for i in 3:
		var blade=BoxMesh.new()
		blade.size=Vector3(0.26,0.018,0.06)
		var part=mesh(blade,center+Vector3((i-1)*0.16,0.012,0),tint)
		part.rotation_degrees.y=18*i-18

func farm_plot(center):
	box(center+Vector3.DOWN*0.01,Vector3(1.8,0.06,1.18),Color("#775b3c"))
	for row in [-0.36,0,0.36]:
		box(center+Vector3(0,0.05,row),Vector3(1.55,0.05,0.12),Color("#4d8c4d"))
		for x in [-0.58,-0.2,0.2,0.58]:
			flower(center+Vector3(x,0.08,row),Color("#e7b455"))
	box(center+Vector3(0,0.09,0.68),Vector3(1.95,0.08,0.08),WOOD)

func barricade(center, width=1.7):
	for x in [-width*0.5,width*0.5]:
		box(center+Vector3(x,0.42,0),Vector3(0.12,0.84,0.12),WOOD)
	for y in [0.22,0.5,0.78]:
		box(center+Vector3(0,y,0),Vector3(width,0.1,0.12),WOOD)
	box(center+Vector3(0,0.66,0.08),Vector3(width*0.72,0.07,0.08),BRASS)

func watchtower(center):
	for offset in [Vector3(-0.45,0,-0.45),Vector3(0.45,0,-0.45),Vector3(-0.45,0,0.45),Vector3(0.45,0,0.45)]:
		box(center+offset+Vector3.UP*0.72,Vector3(0.12,1.44,0.12),WOOD)
	box(center+Vector3.UP*1.42,Vector3(1.2,0.12,1.2),BRASS)
	box(center+Vector3.UP*1.56,Vector3(1.08,0.1,1.08),WOOD)
	lantern(center+Vector3.UP*1.78)

func generator(center):
	box(center+Vector3.UP*0.3,Vector3(0.7,0.6,0.7),Color("#4e5963"))
	box(center+Vector3.UP*0.68,Vector3(0.48,0.12,0.48),BRASS)
	for side in [Vector3.RIGHT,Vector3.BACK]:
		box(center+side*0.36+Vector3.UP*0.4,Vector3(0.05,0.28,0.32),Color("#50ddea"),true)
	lantern(center+Vector3.UP*0.86)

func tree(center, foliage=Color("#4f9a62")):
	box(center+Vector3.UP*0.55,Vector3(0.16,1.1,0.16),Color("#70452c"))
	var crown=SphereMesh.new()
	crown.radius=0.48
	crown.height=0.9
	crown.radial_segments=8
	crown.rings=5
	mesh(crown,center+Vector3.UP*1.17,foliage)
	mesh(crown,center+Vector3(-0.28,1.05,0.06),foliage.lightened(0.2))
	lantern(center+Vector3(0.28,1.04,0.25))

func fountain(center):
	var basin=CylinderMesh.new()
	basin.top_radius=1.05; basin.bottom_radius=1.12; basin.height=0.16; basin.radial_segments=16
	mesh(basin,center+Vector3.UP*0.08,Color("#a88d68"))
	var water=CylinderMesh.new()
	water.top_radius=0.88; water.bottom_radius=0.88; water.height=0.035; water.radial_segments=16
	mesh(water,center+Vector3.UP*0.18,Color("#4dbbc1"),true)
	box(center+Vector3.UP*0.46,Vector3(0.28,0.56,0.28),Color("#c5aa78"))
	var bowl=CylinderMesh.new()
	bowl.top_radius=0.58; bowl.bottom_radius=0.42; bowl.height=0.12; bowl.radial_segments=12
	mesh(bowl,center+Vector3.UP*0.75,Color("#b99b6d"))
	var jet=CylinderMesh.new()
	jet.top_radius=0.045; jet.bottom_radius=0.06; jet.height=0.5; jet.radial_segments=8
	mesh(jet,center+Vector3.UP*1.02,Color("#8ce8eb"),true)
	for angle in [0.0,TAU/3.0,TAU*2.0/3.0]:
		bush(center+Vector3(cos(angle)*1.35,0,sin(angle)*1.35),Color("#4c9460"))

func plaza_details():
	fountain(Vector3(31.5,0,31.5))
	for center in [Vector3(26.2,0,26.2),Vector3(37.2,0,26.2),Vector3(26.2,0,37.2),Vector3(37.2,0,37.2)]:
		tree(center)
	for center in [Vector3(29.5,0,27.2),Vector3(34.2,0,27.2),Vector3(27.2,0,34.2),Vector3(35.0,0,34.2)]:
		bush(center)
	for center in [Vector3(25.6,0,30.0),Vector3(38.1,0,30.0),Vector3(25.6,0,33.0),Vector3(38.1,0,33.0),Vector3(30.2,0,25.4),Vector3(33.0,0,38.0)]:
		grass(center)
	for center in [Vector3(27.2,0,29.0),Vector3(35.5,0,29.0),Vector3(27.0,0,36.0),Vector3(35.6,0,36.0),Vector3(30.8,0,26.2),Vector3(32.2,0,37.2)]:
		ground_patch(center)
	for center in [Vector3(26.8,0,28.4),Vector3(36.0,0,28.4),Vector3(26.8,0,35.6),Vector3(36.0,0,35.6),Vector3(31.0,0,25.8),Vector3(32.0,0,37.4)]:
		flower(center)
	# Survivor infrastructure keeps the center readable as the last safe city.
	farm_plot(Vector3(25.5,0,37.8))
	farm_plot(Vector3(37.6,0,25.7))
	watchtower(Vector3(24.3,0,31.5))
	watchtower(Vector3(38.7,0,31.5))
	barricade(Vector3(31.5,0,24.0),2.4)
	barricade(Vector3(31.5,0,39.0),2.4)
	generator(Vector3(38.0,0,36.8))

func district_details(zone):
	if zone==World.GARDENS:
		# Give the outdoor destination its own landmark and layered planting.
		fountain(Vector3(7.5,0,7.5))
		for center in [Vector3(2.2,0,6.2),Vector3(12.7,0,6.2),Vector3(2.2,0,9.8),Vector3(12.7,0,9.8)]:
			tree(center,Color("#5cae68"))
		for center in [Vector3(5.7,0,2.7),Vector3(9.3,0,2.7),Vector3(2.4,0,7.8),Vector3(12.5,0,7.8),Vector3(5.7,0,12.3),Vector3(9.3,0,12.3)]:
			bush(center,Color("#4f9b63"))
		for center in [Vector3(3.2,0,4.2),Vector3(11.8,0,4.2),Vector3(3.2,0,10.8),Vector3(11.8,0,10.8),Vector3(7.5,0,2.0),Vector3(7.5,0,13.0)]:
			grass(center,Color("#73b35c"))
		for center in [Vector3(4.0,0,3.0),Vector3(11.0,0,3.0),Vector3(4.0,0,12.0),Vector3(11.0,0,12.0),Vector3(7.5,0,4.0),Vector3(7.5,0,11.0)]:
			flower(center,Color("#f0a4b5"))
	else:
		# Weathered beacon shrubs break up the wharf's open dock edge.
		for center in [Vector3(2.0,0,2.0),Vector3(13.0,0,2.0),Vector3(2.0,0,13.0),Vector3(13.0,0,13.0)]:
			bush(center,Color("#39765a"))
		for center in [Vector3(5.3,0,3.0),Vector3(9.7,0,3.0),Vector3(5.3,0,12.0),Vector3(9.7,0,12.0)]:
			barrel(center)
		for center in [Vector3(1.3,0,7.5),Vector3(13.7,0,7.5)]:
			signpost(center,"DOCKS")
		for center in [Vector3(4.0,0,5.0),Vector3(11.0,0,5.0),Vector3(4.0,0,10.0),Vector3(11.0,0,10.0)]:
			grass(center,Color("#5e9560"))

func industrial_annexes():
	# Compact workshops fill unused perimeter plots and roughly double the
	# visible building count while leaving the central avenues open.
	var modules=[
		[Vector3(25.5,0,27.0),"PUMP"],[Vector3(27.0,0,25.5),"RADIO"],
		[Vector3(35.0,0,27.0),"FILTER"],[Vector3(37.0,0,27.0),"FUEL"],
		[Vector3(25.5,0,33.0),"STORE"],[Vector3(27.0,0,37.0),"MILL"],
		[Vector3(35.0,0,37.0),"DEPOT"],[Vector3(37.0,0,33.0),"WATER"],
		[Vector3(31.5,0,25.5),"CONTROL"],[Vector3(31.5,0,37.5),"GARAGE"]]
	for data in modules:
		industrial_module(data[0],data[1])

func city():
	# Enlarge architecture around the city center so characters read at a
	# believable town scale without inflating the player sprite.
	var old_root=root
	var building_group=Node3D.new()
	root.add_child(building_group)
	building_group.position=Vector3(31.5,0,31.5)*(1.0-BUILDING_SCALE)
	building_group.scale=Vector3.ONE*BUILDING_SCALE
	root=building_group
	buildings()
	root=old_root
	industrial_annexes()
	gate(World.GATE,"WASTELANDS")
	plaza_details()

func bridge(span):
	var along=Vector3(span.dir.x,0,span.dir.y)
	var across=Vector3(-along.z,0,along.x)
	var start=Vector3(span.start.x,0,span.start.y)
	var middle=start+along*1.5
	var red=Color("#b53720")
	box(middle,along.abs()*4+across.abs()*1.24+Vector3.UP*0.08,WOOD)
	for i in 20:
		var p=start+along*(i*0.2-0.4)
		box(p+Vector3.UP*0.055,along.abs()*0.18+across.abs()*1.18+Vector3.UP*0.04,Color("#d69c60") if i%2 else Color("#b37947"))
	for side in [-1,1]:
		var edge=middle+across*0.59*side
		for h in [0.17,0.36]:
			box(edge+Vector3.UP*h,along.abs()*4+across.abs()*0.07+Vector3.UP*0.065,red)
		for i in range(-2,3):
			var p=edge+along*i*0.96
			box(p+Vector3.UP*0.24,Vector3(0.11,0.56,0.11),red)
			box(p+Vector3.UP*0.54,Vector3(0.14,0.08,0.14),BRASS)
			if abs(i)==2:
				lantern(p+Vector3.UP*0.76)
	# A stone threshold marks the automatic transition at the far bank.
	var bank=start+along*3.92
	box(bank-Vector3.UP*0.27,along.abs()*1.12+across.abs()*2.45+Vector3.UP*0.52,Color("#66594d"))
	box(bank,along.abs()*1.12+across.abs()*2.5+Vector3.UP*0.08,Color("#b9aa83"))
	for side in [-1,1]:
		var post=bank+across*1.04*side
		box(post+Vector3.UP*0.38,Vector3(0.23,0.76,0.23),TEAL)
		box(post+Vector3.UP*0.82,Vector3(0.32,0.12,0.32),BRASS)
		box(post+Vector3.UP*0.98,Vector3(0.21,0.21,0.21),Color("#ffdf89"),true)
	var end=World.far_end(span)
	sign_at(Vector3(end.x,1.02,end.y),World.MAPS[span.to].to_upper(),Color("#fff0ae"))

func district(zone):
	var garden=zone==World.GARDENS
	var middle=Vector3(7.5,0,7.5)
	box(middle-Vector3.UP*0.48,Vector3(70,0.2,70),Color("#297982"))
	for tile in World.GROVES:
		var pos=Vector3(tile.x,0,tile.y)
		if garden:
			box(pos+Vector3.UP*0.65,Vector3(0.18,1.3,0.18),WOOD)
			for i in 6:
				var crown=SphereMesh.new()
				crown.radius=0.66
				crown.height=0.98
				crown.radial_segments=8
				crown.rings=5
				mesh(crown,pos+Vector3(cos(i*1.2)*0.45,1.38+i*0.12,sin(i*1.2)*0.45),Color("#ed82a5").lightened(i*0.075))
		else:
			box(pos+Vector3.UP*0.6,Vector3(0.25,1.2,0.25),TEAL)
			lantern(pos+Vector3.UP*1.35)
	for i in World.TERRACES.size():
		var t=World.TERRACES[i]
		var center=Vector3(t.x+0.5,0,t.y+0.5)
		if garden:
			if i==0:
				hall(center,2,TEAL)
			else:
				box(center+Vector3.UP*0.09,Vector3(2,0.18,2),Color("#728181"))
				box(center+Vector3.UP*0.18,Vector3(1.8,0.03,1.8),Color("#48afbd"))
				for j in 7:
					var p=center+Vector3(cos(j*2.4)*0.63,0.21,sin(j*2.4)*0.63)
					box(p,Vector3(0.33,0.04,0.32),Color("#40865d")).rotation.y=j
					if j%2==0:
						box(p+Vector3.UP*0.08,Vector3(0.14,0.14,0.14),Color("#ffacbd"))
		elif i%2==0:
			market(center)
		else:
			for side in [-1,1]:
				for row in [-1,1]:
					var p=center+Vector3(side*0.45,0.36,row*0.45)
					box(p,Vector3(0.84,0.72,0.84),WOOD)
					box(p+Vector3.UP*0.36,Vector3(0.88,0.08,0.88),BRASS)
					box(p,Vector3(0.12,0.84,0.9),TEAL)
	if not garden:
		for x in [2,7,12]:
			for plank in 6:
				box(Vector3(x,-0.05,0.36-plank*0.22),Vector3(1.3,0.13,0.21),BRASS)
			var boat=Vector3(x,0,-0.9)
			box(boat,Vector3(3.6,0.55,1.3),WOOD)
			box(boat+Vector3.UP*0.3,Vector3(3.2,0.15,1.14),BRASS)
			box(boat+Vector3.UP*1.45,Vector3(0.09,2.9,0.09),WOOD)
			box(boat+Vector3.UP*1.78,Vector3(2.2,1.6,0.06),Color("#ffdb95"))
			box(boat+Vector3.UP*2.88,Vector3(0.88,0.32,0.07),Color("#c2432d"))

func cloth(i):
	return [Color("#963b32"),Color("#15605e")][(i/3)%2]

func market_rug(at,i):
	box(at+Vector3.UP*0.012,Vector3(0.88,0.02,0.88),BRASS)
	box(at+Vector3.UP*0.026,Vector3(0.79,0.012,0.79),cloth(i))
	sign_at(at+Vector3.UP*0.06,"%02d"%(i+1),Color("#ffe6aa"))

func stall(at,i):
	var parent=root
	root=Node3D.new()
	parent.add_child(root)
	root.position=at
	for side in [-1,1]:
		box(Vector3(side*0.4,0.61,-side*0.4),Vector3(0.05,1.22,0.05),WOOD)
	for stripe in range(-2,3):
		box(Vector3(stripe*0.19,1.23,0),Vector3(0.19,0.09,0.95),cloth(i) if stripe%2==0 else Color("#fff0bf"))
	var counter=box(Vector3(0.29,0.24,0.29),Vector3(0.83,0.34,0.22),WOOD)
	counter.rotation.y=PI/4
	box(counter.position+Vector3.UP*0.19,Vector3(0.88,0.05,0.25),BRASS).rotation.y=PI/4
	sign_at(Vector3.UP*1.48,"OPEN",Color("#88ffcd"))
	var booth=root
	root=parent
	return booth
