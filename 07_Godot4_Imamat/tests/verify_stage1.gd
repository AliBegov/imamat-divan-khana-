extends SceneTree

## Headless verification gate for Stage 0 + Stage 1 of Imamat — Divan-Khana (Godot 4).

var _ticks: int = 0
var _table: Node = null
var _errors: Array[String] = []
var _glbs: Array[String] = [
	"Hero_Shamil_Studio_v2.glb",
	"Hero_Hadji_Murat_Studio_v2.glb",
	"Hero_Baysungur_Studio_v2.glb",
	"Hero_Murtazek_Studio_v2.glb",
	"Infantry_Murids_Studio_v1.glb",
	"Infantry_Imperial_Jaegers_Studio_v1.glb",
	"Artillery_Unicorn_Imamat_Studio_v1.glb",
	"Artillery_Unicorn_Imperial_Studio_v1.glb",
	"Convoy_Wagon_Imamat_Studio_v1.glb",
	"Convoy_Wagon_Imperial_Studio_v1.glb",
	"Fortress_Imamat_Capital_Studio_v1.glb",
	"Fortress_Imperial_Bastion_Studio_v1.glb",
	"Fortress_Salty_Mosque_Studio_v1.glb",
	"Fortress_Vainakh_Tower_Studio_v1.glb",
	"Caucasus_Sculpted_Fortresses_Pack.glb",
]
var _audio_total: int = 0

func _initialize() -> void:
	# 1. Verify all 15 Blender GLB assets load & instantiate cleanly
	for g in _glbs:
		var path := "res://assets/models/%s" % g
		if not ResourceLoader.exists(path):
			_errors.append("Missing GLB resource: %s" % path)
			continue
		var res: Resource = load(path)
		if res == null or not (res is PackedScene):
			_errors.append("Failed loading PackedScene: %s" % path)
			continue
		var inst: Node = (res as PackedScene).instantiate()
		if inst == null:
			_errors.append("Failed instantiating GLB: %s" % path)
		else:
			inst.free()

	# 2. Verify all 33 audio files are present on disk
	for sub in ["sfx", "ambience", "music"]:
		var d := DirAccess.open("res://assets/audio/%s" % sub)
		if d == null:
			_errors.append("Missing audio folder: %s" % sub)
			continue
		d.list_dir_begin()
		var f := d.get_next()
		while f != "":
			if not d.current_is_dir() and f.ends_with(".mp3"):
				_audio_total += 1
			f = d.get_next()
		d.list_dir_end()
	if _audio_total != 33:
		_errors.append("Expected 33 audio files, found %d" % _audio_total)

	# 3. Load main 3D Caucasus Table scene
	var table_packed := load("res://scenes/map/CaucasusTable3D.tscn") as PackedScene
	if table_packed == null:
		_errors.append("Failed to load res://scenes/map/CaucasusTable3D.tscn")
		_finish()
		return
	_table = table_packed.instantiate()
	root.add_child(_table)

func _process(_delta: float) -> bool:
	_ticks += 1
	if _ticks < 2:
		return false

	if _table != null:
		var m: Dictionary = _table.call("get_scene_metrics")
		print("SCENE_METRICS=", JSON.stringify(m))
		if int(m.get("terrain_vertices", 0)) != 361 * 241:
			_errors.append("Unexpected terrain vertex count: %s" % str(m.get("terrain_vertices", 0)))
		if int(m.get("rivers_count", 0)) != 7:
			_errors.append("Expected 7 rivers, got %s" % str(m.get("rivers_count", 0)))
		if int(m.get("bridges_count", 0)) != 4:
			_errors.append("Expected 4 bridges, got %s" % str(m.get("bridges_count", 0)))
		if int(m.get("fortresses_count", 0)) < 13:
			_errors.append("Expected >= 13 fortresses, got %s" % str(m.get("fortresses_count", 0)))
		if int(m.get("units_count", 0)) < 8:
			_errors.append("Expected >= 8 hero/unit squads, got %s" % str(m.get("units_count", 0)))
		if int(m.get("trees_total", 0)) < 1000:
			_errors.append("Expected >= 1000 MultiMesh trees, got %s" % str(m.get("trees_total", 0)))

		var center_y: float = float(_table.call("sample_terrain_y", 0.0, 0.0))
		if not is_finite(center_y) or center_y <= 0.1:
			_errors.append("Invalid sampled terrain height at map center: %s" % str(center_y))
		_table.queue_free()
		_table = null

	_finish()
	return true

func _finish() -> void:
	if _errors.is_empty():
		print("STAGE1_VERIFY_PASS glbs=%d audio=%d" % [_glbs.size(), _audio_total])
		quit(0)
	else:
		for e in _errors:
			printerr("VERIFY_FAIL: ", e)
		quit(1)
