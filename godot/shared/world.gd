extends RefCounted

const SIZE = 16
const HOME = Vector2i(6, 8)
const REPAIR = Vector2i(6, 11)
const GATE = Vector2i(12, 8)
const ENTRY = Vector2i(2, 8)
const MAPS = ["Foundry City", "Wastelands"]

# Each workshop occupies a 2x2 plot. Rendering, navigation and save migration
# share these coordinates so a moved building cannot strand a returning pilot.
const WORKSHOPS = {
	"Smelter": {origin=Vector2i(1,6), height=2.28, entrance=Vector2i(3,7)},
	"Forge": {origin=Vector2i(4,4), height=2.55, entrance=Vector2i(5,6)},
	"Assembly": {origin=Vector2i(5,1), height=2.02, entrance=Vector2i(6,3)}
}

static func workshop_at(tile: Vector2i) -> String:
	for title in WORKSHOPS:
		if Rect2i(WORKSHOPS[title].origin,Vector2i(2,2)).has_point(tile):
			return title
	return ""

static func approach(tile: Vector2i) -> Vector2i:
	var title = workshop_at(tile)
	return tile if title.is_empty() else WORKSHOPS[title].entrance

static func blocked(zone, p):
	if p.x <= 0 or p.y <= 0 or p.x >= SIZE-1 or p.y >= SIZE-1:
		return true
	if zone == 0:
		return not workshop_at(p).is_empty() or (p.x in [9,10] and p.y in [4,5]) \
			or (p.x in [4,5,9,10] and p.y in [11,12])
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
