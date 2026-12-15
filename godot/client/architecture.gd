extends RefCounted

const World = preload("res://shared/world.gd")
const WOOD = Color("#8e3724")
const BRASS = Color("#e7ad53")
const TEAL = Color("#285e60")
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
		mat.metallic_specular=0.12
		mat.vertex_color_use_as_albedo=true
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED
		if lit:
			mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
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

func hall(center,title,tiers,color,accent):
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
	sign_at(center+Vector3(0.88,0.49,0.88),title,accent)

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

func city():
	hall(Vector3(4.5,0,4.5),"FOUNDRY",3,TEAL,BRASS)
	hall(Vector3(9.5,0,4.5),"RELAY",2,Color("#3d5482"),Color.SKY_BLUE)
	hall(Vector3(4.5,0,11.5),"REPAIR",1,TEAL,Color.AQUAMARINE)
	hall(Vector3(9.5,0,11.5),"DEPOT",1,Color("#b64421"),BRASS)
	gate(World.GATE,"WASTELANDS")

func desert():
	for x in World.SIZE:
		for z in World.SIZE:
			var cell=Vector2i(x,z)
			var height=0.25
			var color=Color("#b46b48").lightened(0.035*((x+z)%2))
			if World.blocked(1,cell):
				height+=0.53+0.07*((x*3+z)%4)
				color=Color("#804331")
			if cell==World.ENTRY:
				color=Color.DEEP_SKY_BLUE
			box(Vector3(x,height/2-0.25,z),Vector3(0.99,height,0.99),color)
	gate(World.ENTRY,"FOUNDRY CITY")
