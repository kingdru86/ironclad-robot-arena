extends Node2D

var time := 0.0

func _process(delta):
	if is_visible_in_tree():
		time += delta
		queue_redraw()

func _draw():
	for chimney in [Vector2(-25,11),Vector2(0,-17),Vector2(25,23)]:
		for i in 9:
			var age = fmod(time*0.36 + i/9.0 + chimney.x*0.01 + 1,1.0)
			var drift = Vector2(age*38 + sin(age*9+time)*3,-age*68)
			draw_circle(chimney+drift,4+age*12,Color(0.8,0.73,0.8,0.19*(1-age)))
	for i in 16:
		var phase = fmod(time*0.5+i*0.37,1.0)
		var spark = Vector2(sin(i*63.1+phase)*16,78-phase*45)
		draw_rect(Rect2(spark,Vector2(2,2)),Color(1,0.7,0.28,1-phase))
	for i in 3:
		var height = fmod(time*18+i*13,39)
		var p = Vector2(128,315-height)
		draw_line(p+Vector2.LEFT*22,p+Vector2.RIGHT*22,Color(0.3,0.9,1,0.38*(1-height/39)),2)
