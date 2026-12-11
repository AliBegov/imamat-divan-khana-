extends Node

## Global campaign, geography, and seasonal state for Imamat — Divan-Khana (Godot 4).

signal season_changed(season_phase: String, season_mix: float)
signal entity_selected(entity_id: String, entity_data: Dictionary)

var campaign_data: Dictionary = {}
var theater_entities: Dictionary = {}
var terrain_meta: Dictionary = {}

var language: String = "ru"
var season_phase: String = "summer"
var selected_entity_id: String = ""

const SEASON_MIX_MAP := {
	"spring": -1.0,
	"summer": 0.0,
	"autumn": 1.0,
	"winter": 2.0,
}

func _ready() -> void:
	load_all_data()

func load_all_data() -> void:
	campaign_data = _read_json_dict("res://data/campaign_data.json")
	theater_entities = _read_json_dict("res://data/theater_entities.json")
	terrain_meta = _read_json_dict("res://data/caucasus_terrain_meta.json")

func _read_json_dict(res_path: String) -> Dictionary:
	if not FileAccess.file_exists(res_path):
		push_warning("GameState: missing JSON file %s" % res_path)
		return {}
	var txt := FileAccess.get_file_as_string(res_path)
	var parsed: Variant = JSON.parse_string(txt)
	if typeof(parsed) == TYPE_DICTIONARY:
		return parsed
	return {}

func get_season_mix() -> float:
	return float(SEASON_MIX_MAP.get(season_phase, 0.0))

func set_season_phase(next_phase: String) -> void:
	if not SEASON_MIX_MAP.has(next_phase):
		return
	season_phase = next_phase
	season_changed.emit(season_phase, get_season_mix())

func select_entity(entity_id: String, data: Dictionary = {}) -> void:
	selected_entity_id = entity_id
	entity_selected.emit(entity_id, data)
