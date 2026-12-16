class_name ModuleManager
extends RefCounted

const EventBusType=preload("res://scripts/event_bus.gd")

const CORE_API_VERSION := 1
signal module_changed(id:String, state:String)

var modules:Dictionary = {}
var event_bus

func _init(bus = null):
	event_bus = bus if bus != null else EventBusType.new()

func register_manifest(manifest:Dictionary, provider:Object = null) -> bool:
	var id=str(manifest.get("id","")).strip_edges()
	var version=str(manifest.get("version","")).strip_edges()
	if id.is_empty() or version.is_empty() or modules.has(id):
		return false
	var min_api=int(manifest.get("core_api_min",1))
	var max_api=int(manifest.get("core_api_max",CORE_API_VERSION))
	if CORE_API_VERSION < min_api or CORE_API_VERSION > max_api:
		return false
	modules[id]={"manifest":manifest.duplicate(true),"provider":provider,"state":"registered"}
	return true

func discover_manifest(path:String, provider:Object = null) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var file=FileAccess.open(path,FileAccess.READ)
	var manifest=JSON.parse_string(file.get_as_text())
	return manifest is Dictionary and register_manifest(manifest,provider)

func enable(id:String) -> bool:
	if not modules.has(id):
		return false
	var entry=modules[id]
	if entry.state=="enabled":
		return true
	for dependency in entry.manifest.get("dependencies",[]):
		if not enable(str(dependency)):
			entry.state="blocked"
			module_changed.emit(id,entry.state)
			return false
	var provider:Variant=entry.provider
	if provider != null and provider.has_method("module_enable") and not provider.module_enable(self):
		entry.state="failed"
		module_changed.emit(id,entry.state)
		return false
	entry.state="enabled"
	module_changed.emit(id,entry.state)
	event_bus.publish("module.enabled",{"id":id,"version":entry.manifest.version})
	return true

func disable(id:String) -> bool:
	if not modules.has(id):
		return false
	for other_id in modules:
		var other=modules[other_id]
		if other.state=="enabled" and id in other.manifest.get("dependencies",[]):
			return false
	var entry=modules[id]
	if entry.state!="enabled":
		entry.state="disabled"
		return true
	var provider:Variant=entry.provider
	if provider != null and provider.has_method("module_disable"):
		provider.module_disable(self)
	entry.state="disabled"
	module_changed.emit(id,entry.state)
	event_bus.publish("module.disabled",{"id":id})
	return true

func enable_all() -> bool:
	for id in modules:
		if not enable(id):
			return false
	return true

func get_state(id:String) -> String:
	return str(modules.get(id,{}).get("state","missing"))

func list_modules() -> Array:
	var result:Array=[]
	for id in modules:
		var entry=modules[id]
		result.append({"id":id,"version":entry.manifest.version,"state":entry.state,"dependencies":entry.manifest.get("dependencies",[])})
	return result

