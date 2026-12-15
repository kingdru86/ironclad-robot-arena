extends RefCounted

const SIZE = 16
const HOME = Vector2i(6, 8)
const REPAIR = Vector2i(6, 11)
const GATE = Vector2i(12, 8)
const ENTRY = Vector2i(2, 8)
const MAPS = ["Foundry City", "Wastelands"]

# Stable plot IDs are independent of display names and future services.
# All plots occupy 2x2 cells starting at origin.
const BUILDINGS = {
	"Smelter": {origin=Vector2i(1,6), height=2.28, entrance=Vector2i(3,7)},
	"Forge": {origin=Vector2i(4,4), height=2.55, entrance=Vector2i(5,6)},
	"Assembly": {origin=Vector2i(5,1), height=2.02, entrance=Vector2i(6,3)},
	"relay": {origin=Vector2i(9,4), height=2.55, entrance=Vector2i(9,6)},
	"repair": {origin=Vector2i(4,11), height=1.8, entrance=REPAIR},
	"depot": {origin=Vector2i(9,11), height=1.8, entrance=Vector2i(10,10)},
	"west_01": {origin=Vector2i(1,11), height=2.5, entrance=Vector2i(3,11)},
	"east_01": {origin=Vector2i(11,1), height=2.1, entrance=Vector2i(11,3)},
	"south_01": {origin=Vector2i(7,13), height=1.5, entrance=Vector2i(7,12)},
	"east_02": {origin=Vector2i(13,6), height=1.8, entrance=Vector2i(12,6)}
}

static func building_at(tile: Vector2i) -> String:
	for id in BUILDINGS:
		if Rect2i(BUILDINGS[id].origin,Vector2i(2,2)).has_point(tile):
			return id
	return ""

static func entrance_at(tile: Vector2i) -> String:
	for id in BUILDINGS:
		if BUILDINGS[id].entrance==tile:
			return id
	return ""

static func approach(tile: Vector2i) -> Vector2i:
	var id = building_at(tile)
	return tile if id.is_empty() else BUILDINGS[id].entrance

static func blocked(zone, p):
	if p.x <= 0 or p.y <= 0 or p.x >= SIZE-1 or p.y >= SIZE-1:
		return true
	if zone == 0:
		return not building_at(p).is_empty()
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
