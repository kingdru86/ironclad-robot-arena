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
	for i in 3:
		var height = fmod(time*18+i*13,39)
		var p = Vector2(128,315-height)
		draw_line(p+Vector2.LEFT*22,p+Vector2.RIGHT*22,Color(0.3,0.9,1,0.38*(1-height/39)),2)
