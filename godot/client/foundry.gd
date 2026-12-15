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
		rect(-1200,-210+i*4,2400,5,top.lerp(horizon,i/89.0))
	# Keep sky randomness independent of the seeded city layout.
	var stars = RandomNumberGenerator.new()
	stars.seed = 12
	for i in 175:
		rect(stars.randi_range(-480,480), stars.randi_range(-160,128), 2,2,Color(0.8,0.9,1,night*stars.randf()))
	for body in [1,-1]:
		var height = sun * body
		var pos = Vector2(245 - body*84*sin(TAU*minute/1440.0),45-height*68)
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
		var rock = palette(Color("#995e64"),Color("#628d8d"),Color("#263658")).darkened(layer*0.22)
		for x in range(-840,880,16):
			var y = 28+layer*36+sin(x*0.024+layer)*26+rng.randf_range(-12,10)
			poly([Vector2(x-68,170),Vector2(x-20,y+24),Vector2(x,y),Vector2(x+25,y+16),Vector2(x+58,170)],rock)
	rect(-840,130,1680,600,Color("#428989")*ambient)
	for i in 950:
		rect(rng.randi_range(-800,800),rng.randi_range(132,660),rng.randi_range(4,44),1,Color("#91dbce")*ambient)
	for side in [-1,1]:
		for i in 13:
			slab(Vector2(side*(i*52+24),i*21+24),76,10,Color("#538454"))
		for i in 13:
			tree(Vector2(side*(i*52+24),i*21+15),i%4==1,0.9)

const WOOD = Color("#802d21")
const TRIM = Color("#efbd63")
const JADE = Color("#326667")

func tree(at,blossom,scale_factor):
	draw_set_transform(at,0,Vector2.ONE*scale_factor)
	var bark = Color("#48302d")*ambient
	line(Vector2.ZERO,Vector2(-5,-40),bark,9)
	for j in [-1,1]:
		line(Vector2(-3,-21),Vector2(j*23,-45),bark,5)
		line(Vector2(-2,-7),Vector2(j*12,0),bark,3)
	var foliage = Color("#e7859a") if blossom else Color("#47804e")
	for center in [Vector2(-25,-42),Vector2(22,-48),Vector2(0,-63),Vector2(1,-44)]:
		for i in 40:
			var offset=Vector2(rng.randf_range(-19,19),rng.randf_range(-12,12))
			var shade = foliage.darkened(0.34) if i<18 else foliage.lightened(rng.randf_range(0,0.38))
			draw_circle(center+offset+Vector2(0,7 if i<18 else -3),rng.randf_range(3,10),shade*ambient)
		for i in 18:
			rect(center.x+rng.randf_range(-22,22),center.y+rng.randf_range(-17,3),3,2,foliage.lightened(0.6)*ambient)
	draw_set_transform(Vector2.ZERO)

func lantern(p):
	line(p+Vector2.UP*13,p+Vector2.DOWN*15,TRIM,1)
	draw_circle(p,7,Color("#9e2720"))
	draw_circle(p,5,Color("#ff5c32"))
	rect(p.x-2,p.y-5,3,10,Color("#ffca69"))
	for y in [-8,6]:
		rect(p.x-4,p.y+y,8,2,TRIM)
	glow(p,30+night*16,RED)

func courtyard():
	slab(Vector2(0,270),510,30,Color("#676359"))
	for y in range(1,15):
		for x in range(1,15):
			var at=Vector2((x-y)*32,(x+y)*16)
			var road=x in [6,7,8] or y in [7,8,9]
			var base=Color("#baa987") if road else Color("#85917a")
			for d in [Vector2(-16,0),Vector2(0,-8),Vector2(16,0),Vector2(0,8)]:
				var c=base.lightened(rng.randf_range(0,0.19))*ambient
				var a=at+d
				var l=a-Vector2(16,0)
				var r=a+Vector2(16,0)
				var f=a+Vector2(0,8)
				poly([l,a-Vector2(0,8),r,f],c)
				draw_polyline(PackedVector2Array([l,f,r]),c.darkened(0.24),1)
				for n in 3:
					rect(a.x+rng.randf_range(-7,7),a.y+rng.randf_range(-4,4),2,1,c.darkened(0.12))
			if not road and (x+y)%3==0:
				for i in 18:
					var t=Vector2(rng.randf_range(-19,19),rng.randf_range(-6,6))
					line(at+t,at+t+Vector2(t.x*0.15,-rng.randf_range(2,7)),Color("#627c46")*ambient,2)
	# Inlaid compass at the crossing.
	draw_set_transform(Vector2(0,240),0,Vector2(1,0.5))
	for r in [55,51,34,30]:
		draw_arc(Vector2.ZERO,r,0,TAU,48,Color("#735331")*ambient,2)
	for i in 16:
		var v=Vector2.RIGHT.rotated(TAU*i/16)
		var edge=v.orthogonal()*5
		poly([edge,v*(48 if i%2==0 else 28),-edge],Color("#a46e35")*ambient)
	draw_circle(Vector2.ZERO,10,TRIM*ambient)
	draw_set_transform(Vector2.ZERO)

func wall(front):
	for i in (range(15,-1,-1) if front else range(16)):
		for side in [-1,1]:
			var at=Vector2(side*i*32,480-i*16 if front else i*16)
			var h=12 if front else 28
			slab(at,32,h,Color("#8d8674"))
			slab(at-Vector2(0,h),33,4,JADE)
			if i%3==0:
				slab(at-Vector2(0,h+4),12,10,Color("#c2b49a"))
				lantern(at-Vector2(0,h+23))

# Sweep up the outer corners and let the ridge bow between tile ribs.
func eave(p,w,roof_color):
	var peak=p+Vector2(0,-w*0.67)
	for side in [-1,1]:
		var last=p+Vector2(0,w*0.23)
		for i in range(1,21):
			var t=i/20.0
			var edge=p+Vector2(side*w*t,w*(0.23-0.26*t-0.18*pow(t,6)))
			var shade=roof_color.darkened(0.26 if side==1 else 0.0)*ambient
			poly([peak,last,edge],shade)
			line(peak,edge,shade.lightened(0.13),1)
			line(last,edge,INK,5)
			line(last-Vector2(0,2),edge-Vector2(0,2),TRIM*ambient,1.6)
			last=edge
		line(last,last+Vector2(side*4,-6),TRIM*ambient,3)
		draw_circle(last+Vector2(side*4,-6),2,TRIM)
	line(peak,p+Vector2(0,w*0.22),roof_color.lightened(0.3)*ambient,3)
	draw_circle(peak,3,TRIM)

func hall(at,title,c,tiers,roof_color):
	var shift=Vector2(-0.72+0.32*sin(TAU*minute/1440.0),0.55)*(26+tiers*13)*(1.5-sun)
	var corners=PackedVector2Array()
	for corner in [Vector2(-62,0),Vector2(62,0),Vector2(0,-31),Vector2(0,31)]:
		corners.append(at+corner)
		corners.append(at+corner+shift)
	poly(Geometry2D.convex_hull(corners),Color(0.04,0.06,0.16,0.32*smoothstep(0,0.23,sun)))
	glow(at,95,Color(c,night*0.6))
	slab(at,64,7,Color("#978c7b"))
	slab(at-Vector2(0,7),59,4,Color("#dac6a6"))
	for tier in tiers:
		var w=52-tier*12
		var p=at-Vector2(0,11+tier*34)
		slab(p,w,39,WOOD)
		for side in [-1,1]:
			for i in range(3,w-3,4):
				var foot=p+Vector2(side*i,(w-i)*0.5)
				var timber=i%16==3
				line(foot-Vector2(0,6),foot-Vector2(0,32),WOOD*ambient if timber else palette(Color("#ffc578"),Color("#d99c5f"),Color("#ffcb75")),3)
				if timber:
					line(foot,foot-Vector2(0,36),TRIM*ambient,1)
				for y in [8,18,27]:
					var rail=foot-Vector2(0,y)
					line(rail,rail+Vector2(side*4,-2),WOOD*ambient,2)
			lantern(p+Vector2(side*(w+3),-16))
		eave(p-Vector2(0,30),w+17,roof_color)
	if title=="FOUNDRY":
		for side in [-1,1]:
			var pole=at+Vector2(side*59,10)
			line(pole,pole+Vector2.UP*52,TRIM*ambient,2)
			var a=pole+Vector2.UP*48
			var b=a+Vector2(side*15,0)
			poly([a,b,b+Vector2(0,32),a+Vector2(side*7,26),a+Vector2(0,32)],Color("#bc3426")*ambient)
			draw_arc(a+Vector2(side*7.5,13),5,0,TAU,4,TRIM,2)
	if title=="DEPOT":
		for side in [-1,1]:
			var box=at+Vector2(side*41,12)
			slab(box,13,10,Color("#a35b2c"))
			slab(box+Vector2.UP*10,12,2,TRIM)
			slab(box+Vector2.UP*12,9,1,WOOD)
	signboard(at-Vector2(0,8),title,c)

func signboard(p,title,c):
	var w=title.length()*8+18
	draw_rect(Rect2(p-Vector2(w/2,10),Vector2(w,20)),INK)
	draw_line(p+Vector2(-w/2,10),p+Vector2(w/2,10),c,2)
	draw_string(ThemeDB.fallback_font,p+Vector2(-w/2,5),title,HORIZONTAL_ALIGNMENT_CENTER,w,12,c)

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
		line(at+Vector2(-46,-49),at+Vector2(46,-49),WOOD,7)
		line(at+Vector2(-48,-53),at+Vector2(48,-53),TRIM,2)
		for side in [-1,1]:
			lantern(at+Vector2(side*43,-36))
		signboard(at+Vector2.UP*64,"WASTELANDS",c)

func _draw():
	rng.seed=79
	skyline()
	courtyard()
	wall(false)
	for side in [-1,1]:
		for i in [3,8,12]:
			tree(Vector2(side*i*32,i*16),i!=3,0.87)
	for i in range(1,4):
		var a=Vector2(i*32,240+i*16)
		draw_polyline(PackedVector2Array([a+Vector2(-6,1),a+Vector2(6,3),a+Vector2(1,-5)]),Color("#277e82") if day>0.5 else ICE,2)
	hall(Vector2(0,144),"FOUNDRY",GOLD,3,JADE)
	hall(Vector2(160,224),"RELAY",ICE,2,Color("#425781"))
	hall(Vector2(-224,256),"REPAIR",MINT,1,JADE)
	hall(Vector2(-64,336),"DEPOT",GOLD,1,Color("#a3462e"))
	pad(World.REPAIR,MINT)
	pad(World.GATE,ICE)
	wall(true)
	for side in [-1,1]:
		for i in [3,7,11,14]:
			var base=Vector2(side*i*32,540-i*16)
			slab(base+Vector2.DOWN*9,44,9,Color("#554f49"))
			slab(base,39,2,Color("#7a9654"))
			tree(Vector2(side*i*32,540-i*16),i%3!=2,0.88)
