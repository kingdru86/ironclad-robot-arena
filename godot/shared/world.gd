extends RefCounted

const SIZE = 16
const OUTSIDE_SIZE = 512
const HOME = Vector2i(6, 8)
const REPAIR = Vector2i(6, 11)
const GATE = Vector2i(12, 8)
const ENTRY = Vector2i(2, 8)
const GARDENS = 2
const WHARF = 3
const MAPS = ["Foundry City", "Wastelands", "Blossom Gardens", "Lantern Wharf"]
# Each span starts on the map boundary and runs four cells out over water.
const BRIDGES = [
	{zone=0, start=Vector2i(0,8), dir=Vector2i.LEFT, to=GARDENS, landing=Vector2i(12,8)},
	{zone=0, start=Vector2i(8,0), dir=Vector2i.UP, to=WHARF, landing=Vector2i(8,12)},
	{zone=GARDENS, start=Vector2i(15,8), dir=Vector2i.RIGHT, to=0, landing=Vector2i(1,8)},
	{zone=WHARF, start=Vector2i(8,15), dir=Vector2i.DOWN, to=0, landing=Vector2i(8,1)}
]
const SPAN = 4
const GROVES = [Vector2i(3,3),Vector2i(3,11),Vector2i(10,3),Vector2i(12,12)]
const TERRACES = [Vector2i(4,4),Vector2i(4,10),Vector2i(10,4),Vector2i(10,10)]

static func bridge_at(zone, tile):
	for span in BRIDGES:
		if span.zone==zone:
			for i in SPAN:
				if span.start+span.dir*i==tile:
					return span
	return {}

static func far_end(span):
	return span.start+span.dir*(SPAN-1)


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

static func extent(zone):
	return SIZE if zone==0 else OUTSIDE_SIZE

static func channel(zone, p):
	if zone==GARDENS:
		return Rect2i(15,4,7,9).has_point(p)
	if zone==WHARF:
		return Rect2i(4,15,9,7).has_point(p)
	return false

# One deterministic feature per 8x8 block. The margins form continuous lanes
# between outcrops, garden beds and canals, independent of chunk loading order.
static func patch(zone, origin):
	var seed_value=hash(Vector3i(origin.x,zone,origin.y))
	var size=Vector2i(2+seed_value%3,2+(seed_value>>4)%3)
	return Rect2i(origin+Vector2i(1+(seed_value>>8)%3,1+(seed_value>>12)%3),size)

static func blocked(zone, p):
	var size=extent(zone)
	if zone==0:
		if p.x<=0 or p.y<=0 or p.x>=size-1 or p.y>=size-1:
			return bridge_at(zone,p).is_empty()
		return not building_at(p).is_empty()
	if p.x<0 or p.y<0 or p.x>=size or p.y>=size:
		return true
	if channel(zone,p):
		return bridge_at(zone,p).is_empty()
	if p.x>=24 or p.y>=24:
		return patch(zone,p/8*8).has_point(p)
	if zone==1:
		return p.x in [5,10] and p.y in [3,4,5,9,10,11]
	if p in GROVES:
		return true
	for origin in TERRACES:
		if Rect2i(origin,Vector2i(2,2)).has_point(p):
			return true
	return false

static func grid(zone):
	var nav := AStarGrid2D.new()
	var size=extent(zone)
	nav.region = Rect2i(0,0,size,size)
	if zone==0:
		nav.region=nav.region.grow(SPAN-1)
	nav.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_NEVER
	nav.default_estimate_heuristic = AStarGrid2D.HEURISTIC_MANHATTAN
	nav.update()
	var start=nav.region.position.x
	var end=nav.region.end.x if zone==0 else 24
	for x in range(start,end):
		for y in range(start,end):
			var p = Vector2i(x,y)
			nav.set_point_solid(p, blocked(zone,p))
	if zone!=0:
		for x in range(0,size,8):
			for y in range(0,size,8):
				if x>=24 or y>=24:
					nav.fill_solid_region(patch(zone,Vector2i(x,y)),true)
	return nav

# One real second per game minute. Wall time keeps the cycle across restarts.
static func city_minute(unix_seconds: float) -> int:
	return int(unix_seconds) % 1440

static func daylight(minute: int) -> float:
	return -cos(TAU * minute / 1440.0)
