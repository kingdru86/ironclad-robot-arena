class_name WorldConfig
extends RefCounted

# Authoritative world scale for the 3D rebuild. All generators and placement
# tools should consume these values instead of inventing local measurements.
const WORLD_SIZE_M := Vector2(3500.0,3500.0)
const PLAYER_HEIGHT_M := 1.8
const PLAYER_CAPSULE_RADIUS_M := 0.38
const INTERIOR_CEILING_MIN_M := 3.5
const INTERIOR_CEILING_MAX_M := 4.0
const STANDARD_DOOR := Vector2(1.6,2.5)
const STANDARD_HALLWAY_M := 2.8
const SAFE_CITY_FOOTPRINT_M := Vector2(400.0,400.0)
const SETTLEMENT_MIN_SPACING_M := 350.0
const SETTLEMENT_MAX_SPACING_M := 500.0
const STARTER_BUFFER_MIN_M := 800.0
const STARTER_BUFFER_MAX_M := 1000.0

const SETTLEMENTS := {
	"safe_city": {"count":1,"footprint":Vector2(400,400),"buildings":Vector2i(45,55),"claimable":false},
	"frontier_city": {"count":2,"footprint":Vector2(250,250),"buildings":Vector2i(20,25),"claimable":true},
	"zombie_town": {"count":2,"footprint":Vector2(250,250),"buildings":Vector2i(20,25),"claimable":true},
	"raider_stronghold": {"count":2,"footprint":Vector2(150,150),"buildings":Vector2i(8,12),"claimable":true},
	"abandoned_village": {"count":4,"footprint":Vector2(140,140),"buildings":Vector2i(6,10),"claimable":true},
	"abandoned_farm": {"count":5,"footprint":Vector2(100,100),"buildings":Vector2i(3,4),"claimable":true},
	"mine_quarry": {"count":3,"footprint":Vector2(80,80),"buildings":Vector2i(3,4),"claimable":true},
	"wilderness_outpost": {"count":10,"footprint":Vector2(20,20),"buildings":Vector2i(1,2),"claimable":true}
}

const BUILDING_DIMENSIONS := {
	"cabin": Vector3(6,4,8),
	"farmhouse": Vector3(12,7.5,15),
	"apartment": Vector3(16,11,22),
	"manor": Vector3(20,9,26),
	"blacksmith": Vector3(14,6,18),
	"lumber_mill": Vector3(16,6.5,24),
	"tannery": Vector3(12,4.5,14),
	"clinic": Vector3(10,4.5,12),
	"barn_silo": Vector3(18,9,28),
	"smokehouse": Vector3(12,5,16),
	"watchtower": Vector3(5,10,5),
	"armory": Vector3(18,8,24),
	"hospital_lab": Vector3(24,11,32),
	"church_hall": Vector3(20,14,32),
	"gatehouse": Vector3(12,9,10)
}
