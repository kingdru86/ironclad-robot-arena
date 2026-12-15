extends Node3D

const World = preload("res://shared/world.gd")
const WIDTH = 12
const RADIUS = 2
var zone := -1
var center := Vector2i(-100,-100)
var chunks := {}
var cube := BoxMesh.new()
var foliage := SphereMesh.new()

func _init():
	var material=StandardMaterial3D.new()
	material.vertex_color_use_as_albedo=true
	material.metallic_specular=0.12
	cube.material=material
	foliage.material=material
	foliage.radial_segments=8
	foliage.rings=4

func update(zone_id, tile):
	var next=tile/WIDTH
	if zone_id==zone and center==next:
		return
	for key in chunks.keys():
		var delta=(next-key).abs()
		if zone_id!=zone or max(delta.x,delta.y)>RADIUS:
			chunks[key].queue_free()
			chunks.erase(key)
	zone=zone_id
	center=next
	if zone==0:
		return
	for x in range(center.x-RADIUS,center.x+RADIUS+1):
		for y in range(center.y-RADIUS,center.y+RADIUS+1):
			var key=Vector2i(x,y)
			if key in chunks or min(x,y)<0 or max(x,y)*WIDTH>=World.OUTSIDE_SIZE:
				continue
			chunks[key]=make_chunk(key*WIDTH)
			add_child(chunks[key])

func make_chunk(origin):
	var transforms=[]
	var colors=[]
	var crowns=[]
	var petals=[]
	for x in range(origin.x,min(origin.x+WIDTH,World.OUTSIDE_SIZE)):
		for z in range(origin.y,min(origin.y+WIDTH,World.OUTSIDE_SIZE)):
			var p=Vector2i(x,z)
			if World.channel(zone,p):
				continue
			var solid=World.blocked(zone,p)
			var variation=hash(Vector3i(x,zone,z))
			var road=x%32 in [7,8] or z%32 in [7,8]
			var feature=solid and (x>=24 or z>=24) and World.patch(zone,p/8*8).position==p
			var color=Color("#b46b48")
			var top=0.0
			if zone==1:
				if solid:
					top=0.46+0.11*(variation%5)
					color=Color("#804331")
				elif p==World.ENTRY:
					color=Color.DEEP_SKY_BLUE
				elif road:
					color=Color("#ca8956")
			elif zone==World.GARDENS:
				color=Color("#dfc396") if road else Color("#7caa64")
				if solid and (x>=24 or z>=24):
					color=Color("#347459")
					top=0.32+0.05*(variation%5)
					if feature and variation%3==0:
						transforms.append(Transform3D(Basis.from_scale(Vector3(0.18,0.95,0.18)),Vector3(x+0.75,0.77,z+0.75)))
						colors.append(Color("#6d4132"))
						for i in 6:
							var offset=Vector3(0.35*cos(i*2.4),i*0.085,0.35*sin(i*2.4))
							crowns.append(Transform3D(Basis.from_scale(Vector3(1.12,0.96,1.12)),Vector3(x+0.75,1.17,z+0.75)+offset))
							petals.append(Color("#d66b91").lightened(0.09*i))
					elif variation%3==0:
						crowns.append(Transform3D(Basis.from_scale(Vector3(0.7,0.45,0.7)),Vector3(x,top,z)))
						petals.append(Color("#ffb4c3"))
			else:
				color=Color("#e6ad75") if road else Color("#b98054")
				if solid and (x>=24 or z>=24):
					color=Color("#318b96")
					top=-0.25
					if feature and variation%3==0:
						for h in [0.22,0.75,1.04]:
							var size=Vector3(0.15,1.3,0.15) if h==0.22 else Vector3(0.38,0.26,0.38)
							transforms.append(Transform3D(Basis.from_scale(size),Vector3(x,h,z)))
							colors.append(Color("#ffbd56") if h==0.75 else Color("#713d24"))
					else:
						transforms.append(Transform3D(Basis.from_scale(Vector3(0.62,0.02,0.045)),Vector3(x,top+0.01,z)))
						colors.append(Color("#84d7cb"))
			var dimensions=Vector3(0.996,top+0.4,0.996)
			transforms.append(Transform3D(Basis.from_scale(dimensions),Vector3(x,(top-0.4)/2,z)))
			colors.append(color.darkened(0.018*(variation%6)))
	var node=instances(cube,transforms,colors)
	if not crowns.is_empty():
		node.add_child(instances(foliage,crowns,petals))
	return node

func instances(shape,transforms,colors):
	var batch=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_colors=true
	batch.mesh=shape
	batch.instance_count=transforms.size()
	for i in transforms.size():
		batch.set_instance_transform(i,transforms[i])
		batch.set_instance_color(i,colors[i])
	var node=MultiMeshInstance3D.new()
	node.multimesh=batch
	return node
