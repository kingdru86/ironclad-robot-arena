extends RefCounted

const SIZE = 16
const HOME = Vector2i(6, 8)
const REPAIR = Vector2i(6, 11)
const GATE = Vector2i(12, 8)
const ENTRY = Vector2i(2, 8)
const MAPS = ["Foundry City", "Wastelands"]

static func blocked(zone, p):
	if p.x <= 0 or p.y <= 0 or p.x >= SIZE-1 or p.y >= SIZE-1:
		return true
	if zone == 0:
		return p.x in [4,5,9,10] and p.y in [4,5,11,12]
	return p.x in [5,10] and p.y in [3,4,5,9,10,11]

static func grid(zone):
	var nav := AStarGrid2D.new()
	nav.region = Rect2i(0,0,SIZE,SIZE)
	nav.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_NEVER
	nav.update()
	for x in SIZE:
		for y in SIZE:
			var p = Vector2i(x,y)
			nav.set_point_solid(p, blocked(zone,p))
	return nav

# One real second per game minute. Wall time keeps the cycle across restarts.
static func city_minute(unix_seconds: float) -> int:
	return int(unix_seconds) % 1440

static func daylight(minute: int) -> float:
	return -cos(TAU * minute / 1440.0)
