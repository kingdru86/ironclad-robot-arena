extends Control

var value:=1.0
var tint:=Color.WHITE
var title:="HP"

func set_value(next: float, label: String):
	value=clampf(next,0.0,1.0)
	title=label
	queue_redraw()

func _draw():
	var center=Vector2(42,42)
	draw_circle(center,40,Color("#09101c"))
	draw_circle(center,35,Color("#1b293d"))
	draw_arc(center,31,-PI/2,-PI/2+TAU*value,48,tint,10.0,true)
	draw_circle(center,22,tint.darkened(0.55))
	draw_string(ThemeDB.fallback_font,Vector2(26,45),title,HORIZONTAL_ALIGNMENT_LEFT,30,15,Color.WHITE)
