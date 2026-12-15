extends SceneTree

class Plugin:
	var id
	var requires
	func _init(key, deps):
		id=key
		requires=deps
	func start(_bus): pass
	func stop(_bus): pass

func _initialize():
	var world = preload("res://shared/world.gd")
	assert(world.city_minute(1439.9)==1439 and world.city_minute(1440)==0)
	assert(is_equal_approx(world.daylight(720),1.0))
	assert(is_equal_approx(world.daylight(0),-1.0))
	assert(is_zero_approx(world.daylight(360)) and is_zero_approx(world.daylight(1080)))
	var bus=load("res://modules.gd").new()
	assert(bus.register(Plugin.new("a",["b"])))
	assert(not bus.register(Plugin.new("a",[])))
	assert(not bus.start())
	assert(bus.register(Plugin.new("b",[])))
	assert(bus.start() and bus.active==["b","a"])
	bus.stop()
	assert(bus.active.is_empty())
	bus.registry.b.requires=["a"]
	assert(not bus.start())
	var arena=load("res://main.gd").new()
	var p={pos=Vector2i(3,8),zone=1,hp=2,target=Vector2i(3,8),action="",key="unit",scrap=2}
	arena.db.directory="user://unit"
	assert(arena.db.open())
	arena.players[2]=p
	for span in world.BRIDGES:
		var end=world.far_end(span)
		assert(not world.blocked(span.to,span.landing))
		assert(world.blocked(span.zone,end+span.dir))
		assert(world.blocked(span.zone,end+Vector2i(span.dir.y,span.dir.x)))
		assert(arena.grids[span.zone].get_id_path(span.start,end).size()==world.SPAN)
		assert(not arena.grids[span.zone].get_id_path(world.HOME,end).is_empty())
	arena.tick=5
	arena.hunt({pos=Vector2i(4,8),hp=1})
	assert(p.hp==0)
	arena.tick=20
	arena.act(p)
	assert(p.hp==10 and p.zone==0 and p.scrap==2)
	p.hp=3
	p.pos=world.REPAIR+Vector2i.UP
	p.target=arena.World.REPAIR
	arena.act(p)
	assert(p.pos==arena.World.REPAIR and p.hp==10)
	for tile in [arena.World.GATE,arena.World.REPAIR]:
		assert(not arena.grids[0].get_id_path(arena.World.HOME,tile).is_empty())
	var arrivals=[]
	arena.bus.event.connect(func(topic,data):
		if topic=="building_arrival":
			arrivals.append(data))
	for key in arena.World.BUILDINGS:
		var shop=arena.World.BUILDINGS[key]
		assert(arena.World.entrance_at(shop.entrance)==key)
		assert(shop.entrance!=arena.World.GATE)
		var path=arena.grids[0].get_id_path(arena.World.HOME,shop.entrance)
		assert(path.size()>1)
		p.pos=path[-2]
		p.target=shop.entrance
		arena.act(p)
		arena.act(p)
		assert(arrivals.size()==1 and arrivals[0].plot==key and arrivals[0].pilot==p.key)
		arrivals.clear()
		for offset in [Vector2i.ZERO,Vector2i.RIGHT,Vector2i.DOWN,Vector2i.ONE]:
			assert(arena.World.blocked(0,shop.origin+offset))
			assert(arena.World.approach(shop.origin+offset)==shop.entrance)
		assert(not arena.World.blocked(0,shop.entrance))
		assert(not arena.grids[0].get_id_path(arena.World.HOME,shop.entrance).is_empty())
	arena.players.clear()
	for id in 32:
		var tile=arena.arrival()
		assert(not arena.World.blocked(0,tile) and tile!=arena.World.GATE)
		assert(not arena.players.values().any(func(other): return other.pos==tile))
		arena.players[id]={pos=tile,zone=0}
	arena.free()
	print("Module and respawn checks OK")
	quit()
