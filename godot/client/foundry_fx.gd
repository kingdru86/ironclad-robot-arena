extends Node2D

var time := 0.0

func _process(delta):
	if is_visible_in_tree():
		time += delta
		queue_redraw()

func _draw():
	for i in 48:
		var age = fmod(time*0.08+i*0.37,1.0)
		var x = (i*173)%960-480+age*95+sin(age*13+i)*13
		var y = (i*79)%350-105+age*215
		draw_rect(Rect2(x,y,3,2),Color(1,0.74,0.8,sin(age*PI)))
	# This layer follows the same orthographic projection as the painted tiles.
	const World=preload("res://shared/world.gd")
	var origin=World.BUILDINGS.Smelter.origin-World.CORE.position
	var base=Vector2((origin.x-origin.y)*32,(origin.x+origin.y+1)*16)
	for stack in [-1,0,1]:
		var top=base+Vector2(stack*28,-89 if stack==0 else -72)
		for i in 10:
			var age=fmod(time*0.34+i*0.1+stack*0.23+1,1.0)
			var drift=Vector2(age*26+sin(age*9+stack)*2,-age*60)
			draw_circle(top+drift,3+age*10,Color(0.8,0.76,0.72,0.32*(1-age)))
