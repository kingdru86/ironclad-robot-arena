extends SceneTree

const EventBusType=preload("res://scripts/event_bus.gd")
const ModuleManagerType=preload("res://scripts/module_manager.gd")

func _initialize():
	var manager=ModuleManagerType.new(EventBusType.new())
	assert(manager.register_manifest({"id":"base","version":"1.0.0","core_api_min":1,"core_api_max":1,"dependencies":[]}))
	assert(manager.register_manifest({"id":"feature","version":"1.0.0","core_api_min":1,"core_api_max":1,"dependencies":["base"]}))
	assert(manager.enable("feature"))
	assert(manager.get_state("base")=="enabled")
	assert(not manager.disable("base"))
	assert(manager.disable("feature"))
	assert(manager.disable("base"))
	assert(not manager.register_manifest({"id":"unsupported","version":"1.0.0","core_api_min":2,"core_api_max":2,"dependencies":[]}))
	print("Module manager contract OK")
	quit()
