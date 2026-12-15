extends SceneTree

func _initialize():
	var world=load("res://shared/world.gd")
	var arena=load("res://main.gd").new()
	assert(world.extent(0)==16)
	arena.db.directory="user://extent"
	assert(arena.db.open())
	for zone in [1,2,3]:
		var grid=arena.grids[zone]
		assert(grid.region==Rect2i(0,0,512,512))
		for edge in [Vector2i(-1,0),Vector2i(512,511),Vector2i(0,512),Vector2i(1,-1)]:
			assert(world.blocked(zone,edge))
		var open=0
		for x in 512:
			for y in 512:
				var tile=Vector2i(x,y)
				assert(grid.is_point_solid(tile)==world.blocked(zone,tile))
				if not grid.is_point_solid(tile):
					open+=1
		var start=[world.ENTRY,Vector2i(12,8),Vector2i(8,12)][zone-1]
		var p={pos=start,target=start,zone=zone,hp=10,key="Walker",scrap=2,action=""}
		arena.players[2]=p
		arena.receive(2,arena.VERSION,"move","512,511")
		assert(p.target==start)
		arena.receive(2,arena.VERSION,"move","511,511")
		assert(p.target==Vector2i(511,511))
		for goal in [p.target,Vector2i(0,511),Vector2i(511,0),Vector2i.ZERO]:
			var route=grid.get_id_path(start,goal)
			assert(route.size()>1 and route[-1]==goal)
			for tile in route:
				assert(not world.blocked(zone,tile))
		p.pos=Vector2i(508,511)
		for x in range(509,512):
			arena.act(p)
			assert(p.pos==Vector2i(x,511))
		assert(arena.db.records.Walker==[zone,511,511,10,2])
		print(world.MAPS[zone]," 512x512 verified, ",open," open tiles")
	arena.free()
	quit()
