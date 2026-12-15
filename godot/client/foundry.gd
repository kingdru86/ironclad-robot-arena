extends Node2D

const World = preload("res://shared/world.gd")
const INK = Color("#10172a")
const STEEL = Color("#42546b")
const GOLD = Color("#ffad51")
const ICE = Color("#5beaff")
const MINT = Color("#68ffbe")
const RED = Color("#ff6546")
var rng = RandomNumberGenerator.new()

var minute := -1
var sun := 0.0
var day := 0.0
var night := 0.0
var ambient := Color.WHITE

func set_time(value: int):
	if minute == value:
		return
	minute = value
	sun = World.daylight(minute)
	day = smoothstep(0.0, 0.52, sun)
	night = smoothstep(0.0, 0.4, -sun)
	ambient = palette(Color("#ffc595"), Color.WHITE, Color("#515f91"))
	queue_redraw()

func palette(dusk: Color, noon: Color, midnight: Color) -> Color:
	return dusk.lerp(noon, day).lerp(midnight, night)

var halo := GradientTexture2D.new()

func _ready():
	halo.width = 128
	halo.height = 128
	halo.fill = GradientTexture2D.FILL_RADIAL
	halo.fill_from = Vector2(0.5,0.5)
	halo.fill_to = Vector2(1,0.5)
	halo.gradient = Gradient.new()
	halo.gradient.offsets = PackedFloat32Array([0,0.3,0.65,1])
	halo.gradient.colors = PackedColorArray([Color.WHITE,Color(1,1,1,0.62),Color(1,1,1,0.18),Color(1,1,1,0)])
	add_child(preload("foundry_fx.gd").new())

func rect(x,y,w,h,c):
	draw_rect(Rect2(x,y,w,h),c)

func line(a,b,c,w=2):
	draw_line(a,b,c,w)

func poly(points,c):
	draw_colored_polygon(PackedVector2Array(points),c)

func glow(p,r,c):
	var tint = Color(c,c.a*(0.32+night*0.23))
	draw_texture_rect(halo,Rect2(p-Vector2.ONE*r,Vector2.ONE*r*2),false,tint)

func slab(p,w,h,c):
	if c not in [ICE,MINT,GOLD,RED]:
		c *= ambient
	var l=p+Vector2(-w,0)
	var r=p+Vector2(w,0)
	var f=p+Vector2(0,w/2.0)
	var b=p-Vector2(0,w/2.0)
	var up=Vector2.UP*h
	poly([l,f,f+up,l+up],c.darkened(0.27))
	poly([f,r,r+up,f+up],c.darkened(0.55))
	poly([l+up,b+up,r+up,f+up],c)
	line(l+up,f+up,c.lightened(0.16*(1.0-night*0.75)),1)
	line(f+up,r+up,c.darkened(0.16),1)

func skyline():
	var top = palette(Color("#713754"),Color("#338bd0"),Color("#060e27"))
	var horizon = palette(Color("#ffa060"),Color("#d9f6ff"),Color("#293970"))
	for i in 90:
		rect(-1200,-72+i*3,2400,3,top.lerp(horizon,i/89.0))
	# Keep sky randomness independent of the seeded city layout.
	var stars = RandomNumberGenerator.new()
	stars.seed = 12
	for i in 175:
		rect(stars.randi_range(-480,480), stars.randi_range(-64,128), 2,2,Color(0.8,0.9,1,night*stars.randf()))
	for body in [1,-1]:
		var height = sun * body
		var pos = Vector2(315 - body*115*sin(TAU*minute/1440.0),112-height*126)
		var light = Color("#ffefae") if body==1 else Color("#c8eaff")
		light.a = smoothstep(-0.28,0.05,height)
		glow(pos,100,light)
		draw_circle(pos,33 if body==1 else 24,light)
		if body==-1:
			for spot in [Vector2(-10,-6),Vector2(7,11),Vector2(12,-5)]:
				draw_circle(pos+spot,4,Color(0.48,0.67,0.89,0.34*light.a))
	for i in 70:
		rect(rng.randi_range(-900,900),rng.randi_range(-90,110),rng.randi_range(18,190),3,Color(1,0.94,0.86,0.16-0.14*night))
	for layer in 3:
		var shade=[Color("#634261"),Color("#382e4b"),Color("#191e35")][layer]
		shade = palette(shade,Color("#7faaca").darkened(layer*0.24),Color("#172449").darkened(layer*0.26))
		for x in range(-1100,1100,42):
			var y=rng.randi_range(28,180)+layer*85
			var w=rng.randi_range(40,84)
			rect(x,y,w,900,shade)
			rect(x+6,y-12,w-18,14,shade)
			if rng.randf()<0.55:
				rect(x+14,y-52,5,44,shade)
				rect(x+14,y-54,5,3,RED)
				line(Vector2(x+16,y-38),Vector2(x+38,y),shade)
			for row in range(y+6,y+350,10):
				for column in range(x+5,x+w-4,10):
					if rng.randf()<0.29:
						rect(column,row,5,3,shade.lerp(GOLD,rng.randf_range(0.1,0.85)*(1.0-day*0.8)))
	for side in [-1,1]:
		for i in 4:
			var x=side*(325+i*89)
			var y=496-i*22
			draw_set_transform(Vector2(x,y))
			stack(0,0,78+i*8,17)
			slab(Vector2(0,100),60,100,STEEL.darkened(0.45))
			for k in 6:
				rect(-18,k*8+12,36,3,GOLD if k%3==0 else STEEL)
	draw_set_transform(Vector2.ZERO)

func stack(x,y,h,w):
	rect(x-w,y-h,2*w,h,INK)
	rect(x-w+3,y-h,w,h,STEEL)
	rect(x-w+4,y-h,3,h,Color("#89949b"))
	for dy in [0,10,h-12]:
		rect(x-w-2,y-h+dy,w*2+4,6,INK)
		rect(x-w,y-h+dy,w*2,3,RED if dy==0 else STEEL)
	glow(Vector2(x,y-h),w*2,GOLD)
	if w<17:
		return
	for i in 10:
		draw_circle(Vector2(x+i*3,y-h-9-i*6),5+i,Color("#97819a35"))

func deck():
	var lamps = []
	slab(Vector2(0,300),512,60,INK)
	for i in 16:
		for side in [-1,1]:
			var at=Vector2(side*(i*32+16),488-i*16)
			slab(at,16,14,STEEL)
			line(at+Vector2(0,14),at+Vector2(0,45),STEEL,6)
			line(at+Vector2(0,22),at+Vector2(side*24,10),GOLD,3)
	for y in World.SIZE:
		for x in World.SIZE:
			var p=Vector2i(x,y)
			var at=Vector2((x-y)*32,(x+y)*16)
			var road=y in [7,8] or x in [6,7]
			var c=Color("#405066") if road else Color("#6a7987")
			c=c.lightened(rng.randf_range(0,0.07))
			slab(at,31,0,c)
			if x in [0,15] or y in [0,15]:
				slab(at,32,12,STEEL)
				slab(at+Vector2.UP*12,25,2,INK)
				if (x+y)%3==0:
					slab(at+Vector2.UP*14,10,14,STEEL)
					slab(at+Vector2.UP*28,9,5,GOLD)
					lamps.append(at)
			elif not road:
				for j in [-1,1]:
					rect(at.x+j*21,at.y,2,2,INK)
				if (x+3*y)%7==0:
					for j in range(-2,3):
						line(at+Vector2(j*4-6,j*2+3),at+Vector2(j*4+6,j*2-3),INK)
	for side in [-1,1]:
		for i in range(-6,7):
			var center=Vector2(i*32,240+i*16)
			var a=center+Vector2(side*30,-side*15)
			line(a-Vector2(13,6.5),a+Vector2(13,6.5),GOLD,3)
			var b=Vector2(-i*32-32,224+i*16)+Vector2(side*30,side*15)
			line(b-Vector2(-13,6.5),b+Vector2(-13,6.5),GOLD,3)
	for i in range(8,12):
		var at=Vector2((i-8)*32,i*16+128)
		line(at+Vector2(-8,0),at+Vector2(6,3),ICE,3)
		line(at+Vector2(6,3),at+Vector2(0,-5),ICE,3)

	for at in lamps:
		glow(at+Vector2.UP*32,25+night*18,GOLD)
		glow(at.lerp(Vector2(0,240),0.1),51,Color(GOLD,night*0.58))

func signboard(p,title,c):
	var w=title.length()*8+18
	draw_rect(Rect2(p-Vector2(w/2,10),Vector2(w,20)),INK)
	draw_line(p+Vector2(-w/2,10),p+Vector2(w/2,10),c,2)
	draw_string(ThemeDB.fallback_font,p+Vector2(-w/2,5),title,HORIZONTAL_ALIGNMENT_CENTER,w,12,c)

func building(at,title,c,h):
	# The sun crosses the southern sky, casting longer shadows at low angles.
	var length = h*(1.5-sun)
	var shift = Vector2(-0.72 + 0.32*sin(TAU*minute/1440.0),0.55)*length
	var corners = PackedVector2Array()
	for corner in [Vector2(-62,0),Vector2(62,0),Vector2(0,-31),Vector2(0,31)]:
		corners.append(at+corner)
		corners.append(at+corner+shift)
	poly(Geometry2D.convex_hull(corners), Color(0.04,0.06,0.16,0.32*smoothstep(0,0.23,sun)))
	glow(at,100,Color(c,0.75*night))
	draw_set_transform(at)
	slab(Vector2.ZERO,64,8,INK)
	slab(Vector2(0,-8),59,h,STEEL)
	for side in [-1,1]:
		for i in range(5,56,10):
			var base=Vector2(i*side,18-i*0.5)
			line(base,base+Vector2.UP*(h-4),INK,5)
			for j in range(10,h-4,12):
				var a=base+Vector2.UP*j
				line(a,a+Vector2(6*side,-3),c if rng.randf()>0.27 else STEEL,4)
		for i in [1,55]:
			var a=Vector2(i*side,22-i*0.5)
			line(a,a+Vector2.UP*h,Color("#728799"),4)
	var roof=Vector2(0,-h-8)
	slab(roof,63,5,INK)
	slab(roof+Vector2.UP*5,61,3,c)
	slab(roof+Vector2.UP*8,62,5,STEEL)
	slab(roof+Vector2.UP*13,51,1,INK)
	draw_set_transform(at+roof+Vector2.UP*15)
	match title:
		"FOUNDRY":
			stack(-25,0,58,10)
			stack(0,-8,78,11)
			stack(25,0,46,9)
			slab(Vector2(0,14),23,17,STEEL)
			for i in 4:
				rect(-12,3+i*3,24,2,GOLD)
			glow(Vector2(0,7),38,RED)
		"REPAIR":
			slab(Vector2.ZERO,34,18,STEEL)
			rect(-18,-41,36,36,INK)
			rect(-13,-28,26,9,c)
			rect(-4,-37,9,27,c)
			glow(Vector2(0,-24),33,c)
		"RELAY":
			slab(Vector2.ZERO,24,16,STEEL)
			for j in [-1,1]:
				line(Vector2(j*15,0),Vector2(0,-77),STEEL,5)
			for j in range(3):
				slab(Vector2(0,-16-j*16),16-j*3,5,c)
			rect(-2,-82,4,12,c)
			glow(Vector2(0,-79),25,c)
		"DEPOT":
			for j in [-1,1]:
				slab(Vector2(j*21,0),20,16,GOLD)
				slab(Vector2(j*21,-16),16,2,STEEL)
			slab(Vector2(0,-14),18,17,Color("#b35638"))
	draw_set_transform(at)
	signboard(Vector2(0,-h+7),title,c)
	draw_set_transform(Vector2.ZERO)

func pad(tile,c):
	var at=Vector2((tile.x-tile.y)*32,(tile.x+tile.y)*16)
	slab(at,32,2,INK)
	slab(at-Vector2(0,2),28,2,c)
	slab(at-Vector2(0,4),22,1,INK)
	glow(at,40+night*31,c)
	if tile==World.REPAIR:
		draw_rect(Rect2(at-Vector2(10,7),Vector2(20,4)),c)
		draw_rect(Rect2(at-Vector2(3,11),Vector2(6,12)),c)
	else:
		for side in [-1,1]:
			var p=at+Vector2(side*29,0)
			slab(p,9,42,STEEL)
			slab(p+Vector2.UP*42,8,7,c)
			line(p,p+Vector2.UP*36,c,3)
			glow(p+Vector2.UP*44,22,c)
		signboard(at+Vector2.UP*64,"WASTELANDS",c)

func _draw():
	rng.seed=79
	skyline()
	deck()
	building(Vector2(0,144),"FOUNDRY",GOLD,52)
	building(Vector2(-224,256),"REPAIR",MINT,36)
	building(Vector2(160,224),"RELAY",ICE,40)
	building(Vector2(-64,336),"DEPOT",GOLD,21)
	pad(World.REPAIR,MINT)
	pad(World.GATE,ICE)
