extends Node3D

var target := Vector3.ZERO
var tag_text := ""
var sprite := Sprite3D.new()
var label := Label3D.new()

func setup(tint,tag):
	var pixels = [
		"....wwww....",
		"..wttttttw..",
		"w.tttttttt.w",
		"t.dddddddd.t",
		"t.dwwwwwwd.t",
		"..stttttts..",
		".wwssssssww.",
		"tttttwwttttt",
		"ssdtwwwwtdss",
		"ttdttwwttdtt",
		"ss.sssss..ss",
		"..ttt..ttt..",
		".ssss..ssss."
	]
	if tag.is_empty():
		pixels=["..tt..",".twwt.","twwttt","ttttss",".tsss.","..ss.."]
	var image=Image.create(pixels[0].length(),pixels.size(),false,Image.FORMAT_RGBA8)
	var colors={"w":Color.WHITE,"t":tint,"d":Color("#101627"),"s":tint.darkened(0.5),".":Color.TRANSPARENT}
	for y in pixels.size():
		for x in pixels[y].length():
			image.set_pixel(x,y,colors[pixels[y][x]])
	sprite.texture=ImageTexture.create_from_image(image)
	sprite.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
	sprite.billboard=BaseMaterial3D.BILLBOARD_FIXED_Y
	sprite.pixel_size=0.06
	sprite.position.y=image.get_height()*0.03
	sprite.alpha_cut=SpriteBase3D.ALPHA_CUT_DISCARD
	sprite.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(sprite)
	label.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test=true
	label.pixel_size=0.006
	label.font_size=42
	label.position.y=1.12
	tag_text=tag
	label.outline_size=11
	add_child(label)

func health(hp):
	sprite.visible=hp>0
	if not tag_text.is_empty():
		label.text=tag_text+"\n"+"━".repeat(clampi(ceili(hp/2.0),0,5))
		label.modulate=Color.WHITE if hp>3 else Color.SALMON

func _process(delta):
	position=position.move_toward(target,delta*5.5)
