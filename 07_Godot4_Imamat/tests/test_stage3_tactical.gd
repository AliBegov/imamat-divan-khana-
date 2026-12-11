extends SceneTree

## Headless verification gate for Stage 3 of Imamat — Divan-Khana (Godot 4.8).
## Tests tactical DEMs, TacticalBattleEngine, CombatVfx3D, AudioDirector 3D/echo, TacticalArena3D switching,
## and strategic reward propagation back to GameState.

var _ticks: int = 0
var _arena: Node = null
var _checks: int = 0
var _errors: Array[String] = []


func _assert_true(cond: bool, msg: String) -> void:
	_checks += 1
	if not cond:
		_errors.append(msg)


func _initialize() -> void:
	_run_pure_tactical_tests()
	var packed: PackedScene = load("res://scenes/tactical/TacticalArena3D.tscn") as PackedScene
	_assert_true(packed != null, "Failed to load TacticalArena3D.tscn")
	if packed != null:
		_arena = packed.instantiate()
		root.add_child(_arena)


func _run_pure_tactical_tests() -> void:
	# 1. Verify all 4 binary DEM heightfields + masks + meta JSON exist
	_assert_true(FileAccess.file_exists("res://data/tactical/tactical_arenas_meta.json"), "Missing tactical_arenas_meta.json")
	for aid in ["akhulgo", "salty", "ichkeria", "gunib"]:
		var hp: String = "res://data/tactical/%s_height.bin" % aid
		var mp: String = "res://data/tactical/%s_mask.bin" % aid
		_assert_true(FileAccess.file_exists(hp), "Missing height bin for %s" % aid)
		_assert_true(FileAccess.file_exists(mp), "Missing mask bin for %s" % aid)
		var hf: FileAccess = FileAccess.open(hp, FileAccess.READ)
		_assert_true(hf != null and hf.get_length() == 129 * 129 * 4, "Invalid height byte length for %s" % aid)

	# 2. TacticalBattleEngine math: stances, ambush shock, 18-gazyr forced melee, wave & victory
	var st: Dictionary = TacticalBattleEngine.create_battle_state("ichkeria", "normal")
	_assert_true(int(st["gazyrCharges"]) == 18, "Initial gazyr charges must be 18")
	var mods_hidden: Dictionary = TacticalBattleEngine.compute_tactical_modifiers(st)
	_assert_true(bool(mods_hidden["isAmbushHidden"]), "Ichkeria 92% stealth must trigger ambush hidden state")
	_assert_true(float(mods_hidden["casualtyMultiplier"]) < 0.85, "Ambush stealth must lower casualties")

	var st_empty: Dictionary = st.duplicate(true)
	st_empty["gazyrCharges"] = 0
	var mods_melee: Dictionary = TacticalBattleEngine.compute_tactical_modifiers(st_empty)
	_assert_true(bool(mods_melee["forcedMelee"]), "0 gazyr charges must trigger forced shashka melee mode")
	_assert_true(float(mods_melee["meleeShockEffectiveness"]) > 1.2, "Forced melee must boost shashka shock effectiveness")

	# Execute orders and advance battle
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 42
	for _i in range(4):
		var orders: Array = TacticalBattleEngine.get_arena_orders("ichkeria")
		var oid: String = String((orders[2] as Dictionary)["id"])
		var r: Dictionary = TacticalBattleEngine.execute_order(st, oid, rng)
		_assert_true(bool(r.get("ok", false)), "Order execution should succeed: %s" % str(r))
		st = r["state"]
	_assert_true(int(st["wave"]) >= 2, "After 4 orders, battle wave must advance >= 2")
	_assert_true(int(st["enemyBayonets"]) < int(st["initialEnemyBayonets"]), "Enemy bayonets must decrease")
	_assert_true(int(st["spoilsSilver"]) > 0, "Spoils silver must accrue on ambush attacks")


func _process(_delta: float) -> bool:
	_ticks += 1
	if _ticks < 2:
		return false

	_run_live_3d_tactical_tests()

	if _arena != null:
		_arena.queue_free()
		_arena = null

	if _errors.is_empty():
		print("STAGE3_TACTICAL_PASS checks=%d errors=0" % _checks)
		quit(0)
	else:
		for e in _errors:
			printerr("STAGE3_FAIL: ", e)
		quit(1)
	return true


func _run_live_3d_tactical_tests() -> void:
	_assert_true(_arena != null, "TacticalArena3D root must exist")
	if _arena == null:
		return

	for aid in ["akhulgo", "salty", "ichkeria", "gunib"]:
		_arena.call("load_arena", aid)
		var m: Dictionary = _arena.call("get_scene_metrics")
		_assert_true(String(m.get("arena_id", "")) == aid, "Expected loaded arena %s" % aid)
		_assert_true(int(m.get("terrain_vertices", 0)) == 129 * 129, "Expected 16641 DEM vertices in %s" % aid)
		_assert_true(int(m.get("units_count", 0)) >= 8, "Expected >= 8 placed hero/unit/fort nodes in %s" % aid)
		_assert_true(int(m.get("trees_total", 0)) >= 100, "Expected MultiMesh vegetation in %s" % aid)
		var y_center: float = float(_arena.call("sample_terrain_y", 0.0, 0.0))
		_assert_true(is_finite(y_center), "Sampled center terrain height must be finite in %s" % aid)

	# Trigger all 5 VFX types via arena orders & CombatVfx3D
	_arena.call("load_arena", "salty")
	var ord_res: Dictionary = _arena.call("trigger_tactical_order", "counter_camouflet")
	_assert_true(bool(ord_res.get("ok", false)), "Triggering live camouflet order failed")
	var vfx_node: Node = _arena.get_node_or_null("CombatVfx3D")
	_assert_true(vfx_node != null, "CombatVfx3D node must exist")
	if vfx_node != null:
		vfx_node.call("spawn_cannon_arc", Vector3(0, 4, 0), Vector3(6, 2, 0), true)
		vfx_node.call("spawn_rifle_volley", Vector3(0, 4, 0), Vector3(6, 2, 0), 8, true)
		vfx_node.call("spawn_shashka_charge", Vector3(0, 3, 0), Vector3(4, 2, 0))
		vfx_node.call("spawn_boulder_slide", Vector3(0, 5, 0), Vector3(5, 1, 0), 5)
		_assert_true(int(vfx_node.call("get_active_effect_count")) >= 10, "CombatVfx3D must have active effects spawned")
		vfx_node.call("clear_all")

	# Test AudioDirector 3D spatial cue + canyon echo
	var aud: Node = root.get_node_or_null("AudioDirector")
	_assert_true(aud != null, "AudioDirector autoload must exist")
	if aud != null:
		aud.call("play_sfx_3d", "cannon_1", Vector3(2.0, 3.0, -1.0), -6.0, true)
		aud.call("stop_ambience")

	# Test GameState reward propagation from tactical battle back to strategic campaign
	var gs: Node = root.get_node_or_null("GameState")
	_assert_true(gs != null, "GameState autoload must exist")
	if gs != null:
		var prev_powder: int = int((gs.get("resources") as Dictionary).get("gunpowder", 0))
		gs.call("apply_tactical_battle_result", "salty", true, 25, 90, 20)
		var next_powder: int = int((gs.get("resources") as Dictionary).get("gunpowder", 0))
		_assert_true(next_powder == prev_powder + 25, "Tactical spoils must increase central powder")
