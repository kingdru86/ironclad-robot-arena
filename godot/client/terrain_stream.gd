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
	for x in range(center.x-RADIUS,center.x+RADIUS+1):
		for y in range(center.y-RADIUS,center.y+RADIUS+1):
			var key=Vector2i(x,y)
			if key in chunks or min(x,y)<0 or max(x,y)*WIDTH>=World.extent(zone):
				continue
			chunks[key]=make_chunk(key*WIDTH)
			add_child(chunks[key])

# Outer wards share the same collision features as the server. Each chunk
# batches all masonry and roofs into one draw, and foliage into another.
func city_tile(p, variation, transforms, colors, crowns, petals):
	var at=Vector3(p.x,0,p.y)
	var local=p%8
	var road=local.x in [7,0] or local.y in [7,0]
	var stone=Color("#c1aa89") if road else Color("#85957a")
	var feature=World.city_feature(p)
	var on_wall=p.x in [0,63] or p.y in [0,63]
	if on_wall:
		if not World.bridge_at(0,p).is_empty():
			return
		feature="wall"
	var top=-0.14 if feature=="pool" else 0.0
	if feature=="pool":
		stone=Color("#4faeb8")
	block(transforms,colors,at+Vector3(0,top-0.2,0),Vector3(0.998,0.4,0.998),stone.darkened(0.018*(variation%5)))
	match feature:
		"wall":
			block(transforms,colors,at+Vector3.UP*0.34,Vector3(1,0.68,1),Color("#867568"))
			block(transforms,colors,at+Vector3.UP*0.72,Vector3(1,0.09,1),Color("#375e5b"))
			if (p.x+p.y)%4==0:
				block(transforms,colors,at+Vector3.UP*0.92,Vector3.ONE*0.32,Color("#ffae53"))
		"tree":
			block(transforms,colors,at+Vector3.UP*0.52,Vector3(0.14,1.04,0.14),Color("#64362a"))
			var leaf=Color("#df8a99") if p.x<32 else Color("#438467")
			for i in 4:
				var offset=Vector3(0.3*cos(i*2.4),1.08+i*0.16,0.3*sin(i*2.4))
				crowns.append(Transform3D(Basis.from_scale(Vector3(1.06,0.93,1.06)),at+offset))
				petals.append(leaf.lightened(0.08*i))
		"pool":
			crowns.append(Transform3D(Basis.from_scale(Vector3(0.64,0.1,0.64)),at-Vector3.UP*0.09))
			petals.append(Color("#618c4a"))
		"house":
			if local!=Vector2i(2,2):
				return
			var center=at+Vector3(0.5,0,0.5)
			var roof=[Color("#306064"),Color("#924330"),Color("#394a6b"),Color("#714061")][(1 if p.x>=32 else 0)+(2 if p.y>=32 else 0)]
			block(transforms,colors,center+Vector3.UP*0.6,Vector3(1.74,1.2,1.74),Color("#893c29"))
			for side in [Vector3.RIGHT,Vector3.BACK]:
				for i in range(-2,3):
					var window=center+side*0.875+side.cross(Vector3.UP)*i*0.3
					var width=side.cross(Vector3.UP).abs()*0.17
					block(transforms,colors,window+Vector3.UP*0.66,width+Vector3(0.04,0.47,0.04),Color("#ffca76"))
			for level in 5:
				var w=2.1-level*0.37
				block(transforms,colors,center+Vector3.UP*(1.2+level*0.145),Vector3(w,0.15,w),roof.lightened(level*0.04))

func block(transforms,colors,pos,size,color):
	transforms.append(Transform3D(Basis.from_scale(size),pos))
	colors.append(color)

func make_chunk(origin):
	var transforms=[]
	var colors=[]
	var crowns=[]
	var petals=[]
	for x in range(origin.x,min(origin.x+WIDTH,World.extent(zone))):
		for z in range(origin.y,min(origin.y+WIDTH,World.extent(zone))):
			var p=Vector2i(x,z)
			if zone==0:
				if not World.CORE.has_point(p):
					city_tile(p,hash(p),transforms,colors,crowns,petals)
				continue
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
	if transforms.is_empty():
		return Node3D.new()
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
