extends SceneTree

## Headless verification gate for Stage 2 of Imamat — Divan-Khana (Godot 4.8).
## Verifies TurnEngine, AiGenerals, SaveSystem v1/v2, GameState 6-turn simulation, and DivanKhanaHud.

var _ticks: int = 0
var _table: Node = null
var _checks: int = 0
var _errors: Array[String] = []


func _assert_true(cond: bool, msg: String) -> void:
	_checks += 1
	if not cond:
		_errors.append(msg)


func _initialize() -> void:
	_run_pure_strategy_tests()
	var table_packed: PackedScene = load("res://scenes/map/CaucasusTable3D.tscn") as PackedScene
	_assert_true(table_packed != null, "Failed to load CaucasusTable3D.tscn")
	if table_packed != null:
		_table = table_packed.instantiate()
		root.add_child(_table)


func _run_pure_strategy_tests() -> void:
	# 1. Nizam modifiers accumulation & cap
	var fake_nizams: Array = [
		{"id": "n1", "enacted": true, "modifiers": {"stressReduction": 8, "globalImanBonus": 6, "greedPenaltyReduction": 40}},
		{"id": "n2", "enacted": true, "modifiers": {"stressReduction": 20, "globalImanBonus": 4, "greedPenaltyReduction": 40}},
		{"id": "n3", "enacted": false, "modifiers": {"stressReduction": 10, "globalImanBonus": 99}},
	]
	var nmods: Dictionary = TurnEngine.compute_nizam_modifiers(fake_nizams)
	_assert_true(int(nmods.get("stressReduction", 0)) == 24, "Expected stressReduction capped at 24")
	_assert_true(int(nmods.get("globalImanBonus", 0)) == 10, "Expected globalImanBonus 10")
	_assert_true(int(nmods.get("greedPenaltyReduction", 0)) == 70, "Expected greedPenaltyReduction capped at 70")

	# 2. Order execution breakdown & route risk
	var sample_naib: Dictionary = {
		"id": "khunzakh",
		"imperialPressure": 60,
		"travelTurns": 2,
		"traits": {"iman": 74, "courage": 99, "greed": 46, "pride": 94},
	}
	var bd_low: Dictionary = TurnEngine.compute_order_execution_breakdown(sample_naib, nmods, 0, 0, "raid", "mountain_trail", 30)
	var bd_high: Dictionary = TurnEngine.compute_order_execution_breakdown(sample_naib, nmods, 80, 35, "raid", "fast_road", 30)
	_assert_true(int(bd_high["chance"]) > int(bd_low["chance"]), "Higher supplies must raise P(exec)")
	_assert_true(int(bd_high["interceptRisk"]) > int(bd_low["interceptRisk"]), "Fast road + big powder convoy must raise intercept risk")
	_assert_true(int(bd_high["estimatedTravelTurns"]) == 1, "Fast road should shorten travel to 1 turn")

	# 3. Leader stress & Zulmat trigger
	var stressed_naibates: Array = [
		{"id": "a", "imperialPressure": 92, "gunpowder": 12, "estranged": true, "traits": {"pride": 90, "iman": 60}},
		{"id": "b", "imperialPressure": 90, "gunpowder": 10, "estranged": true, "traits": {"pride": 88, "iman": 55}},
	]
	var stress_hi: Dictionary = TurnEngine.compute_leader_stress(stressed_naibates, 20.0, 0, 0, 200.0)
	_assert_true(bool(stress_hi["isZulmat"]), "High siege/famine stress must trigger Zulmat (>= 80)")
	var stress_cl: Dictionary = TurnEngine.compute_leader_stress(stressed_naibates, 20.0, 12, 3, 1200.0)
	_assert_true(int(stress_cl["totalStress"]) < int(stress_hi["totalStress"]), "Khalwat + Nizam must reduce stress")

	# 4. AI Generals epoch switch, saturation penalty & Hard flanking probe
	_assert_true(AiGenerals.select_epoch_general_idx("camp_1845", 2) == 0, "Turn 2 1845 -> Vorontsov (0)")
	_assert_true(AiGenerals.select_epoch_general_idx("camp_1845", 6) == 2, "Turn 6 -> Baryatinsky (2)")
	_assert_true(AiGenerals.select_epoch_general_idx("camp_1845", 10) == 3, "Turn 10 -> Evdokimov (3)")

	var ai_test_naibates: Array = [
		{"id": "sat", "name": "Saturated", "imperialPressure": 92, "underSiege": true, "siegeTurns": 3, "gunpowder": 40, "garrison": 1200},
		{"id": "fresh", "name": "Fresh", "imperialPressure": 85, "underSiege": false, "siegeTurns": 0, "gunpowder": 12, "garrison": 900},
	]
	var ranked: Array = AiGenerals.rank_vulnerable_naibates(ai_test_naibates, {})
	_assert_true(String((ranked[0] as Dictionary)["id"]) == "fresh", "Anti-saturation & low-powder bonus should prioritize fresh vulnerable target over prolonged siege")

	var fake_gens: Array = [
		{"name": "Gen", "doctrineName": "Doc", "preferredTargets": ["fresh"], "doctrineModifiers": {"strikePressureBonus": 18, "strikePowderDrain": -10}},
	]
	var hard_ai: Dictionary = AiGenerals.resolve_imperial_ai_directive(
		{"generalIdx": 0, "targetNaibateId": "sat", "turnsUntilStrike": 1, "columnStrength": 4200},
		ai_test_naibates,
		fake_gens,
		"camp_1845",
		5,
		false,
		1.22
	)
	_assert_true(String(hard_ai.get("secondaryProbeTargetId", "")) == "fresh", "Hard difficulty must emit secondary flanking probe")
	_assert_true(int(hard_ai.get("secondaryProbePressure", 0)) >= 4, "Secondary probe pressure must be >= 4")

	# 5. Climax evaluation boundaries
	var climax_early: Variant = TurnEngine.evaluate_campaign_climax(3, 8, 10.0, 10)
	_assert_true(climax_early == null, "Climax must not fire before turn 5")
	var climax_win: Variant = TurnEngine.evaluate_campaign_climax(6, 1, 90.0, 86)
	_assert_true(climax_win is Dictionary and String((climax_win as Dictionary)["outcome"]) == "triumph", "Triumph conditions must return outcome='triumph'")
	var climax_loss: Variant = TurnEngine.evaluate_campaign_climax(7, 8, 45.0, 40)
	_assert_true(climax_loss is Dictionary and String((climax_loss as Dictionary)["outcome"]) == "last_stand", "Last stand conditions must return outcome='last_stand'")

	# 6. SaveSystem v1 -> v2 migration & validation
	var v1_payload: Dictionary = {
		"schemaVersion": "UImamatSaveGame_UE5_5_v1",
		"currentTurn": 4,
		"centralGunpowderPoods": 144,
		"savedNaibates": [{"id": "khunzakh", "name": "Khunzakh"}],
	}
	var mig_res: Dictionary = SaveSystem.validate_and_migrate_save_payload(v1_payload)
	_assert_true(bool(mig_res.get("ok", false)), "v1 save payload should migrate to v2 cleanly")
	_assert_true(int((mig_res.get("data", {}) as Dictionary).get("turn", 0)) == 4, "Migrated v1 turn should equal 4")
	_assert_true(String(mig_res.get("migratedFrom", "")) == "UImamatSaveGame_UE5_5_v1", "migratedFrom should record v1")

	var bad_res: Dictionary = SaveSystem.validate_and_migrate_save_payload("{broken_json")
	_assert_true(not bool(bad_res.get("ok", true)) and String(bad_res.get("errorCode", "")) == "INVALID_JSON", "Corrupt JSON must fail cleanly")


func _process(_delta: float) -> bool:
	_ticks += 1
	if _ticks < 2:
		return false

	_run_live_gamestate_and_hud_tests()

	if _table != null:
		_table.queue_free()
		_table = null

	if _errors.is_empty():
		print("STAGE2_STRATEGY_PASS checks=%d errors=0" % _checks)
		quit(0)
	else:
		for e in _errors:
			printerr("STAGE2_FAIL: ", e)
		quit(1)
	return true


func _run_live_gamestate_and_hud_tests() -> void:
	var gs: Node = root.get_node_or_null("GameState")
	_assert_true(gs != null, "GameState autoload must exist")
	if gs == null:
		return

	gs.call("set_rng_seed", 18450706)
	gs.call("start_new_campaign", "camp_1845", "normal")
	_assert_true(int(gs.get("turn")) == 1, "Initial turn must be 1")
	var naib_arr: Array = gs.get("naibates")
	_assert_true(naib_arr.size() == 10, "Expected 10 naibates loaded in campaign")

	# Verify all 10 naibate portraits load as real Texture2D resources
	for nb in naib_arr:
		var nid: String = String((nb as Dictionary).get("id", ""))
		var tex: Variant = gs.call("get_portrait_texture", nid)
		_assert_true(tex is Texture2D, "Portrait texture missing for naibate %s" % nid)

	# Dispatch an envoy + enact a Nizam
	var env_res: Dictionary = gs.call("dispatch_envoy", "khunzakh", "raid", 15, 30, "fast_road")
	_assert_true(bool(env_res.get("ok", false)), "First envoy dispatch should succeed: %s" % str(env_res))
	var envoys_q: Array = gs.get("active_envoys")
	_assert_true(envoys_q.size() == 1, "1 envoy should be queued")

	var niz_list: Array = gs.get("nizams")
	var enacted_ok: bool = false
	for niz in niz_list:
		var nd: Dictionary = niz
		if not bool(nd.get("enacted", false)) and int(nd.get("unlockTurn", 1)) <= 1:
			var n_res: Dictionary = gs.call("enact_nizam", String(nd.get("id", "")))
			_assert_true(bool(n_res.get("ok", false)), "Enacting Turn-1 Nizam failed: %s" % str(n_res))
			enacted_ok = true
			break
	_assert_true(enacted_ok, "At least 1 unlockTurn=1 Nizam should exist to enact")

	# Record starting imperial column position
	var cols_t1: Array = gs.get("imperial_columns")
	var first_col_wx_t1: float = float((cols_t1[0] as Dictionary).get("wx", 0.0)) if not cols_t1.is_empty() else 0.0

	# Simulate 6 full turns -> Turn 7
	var seasons_seen: Array[String] = [String(gs.get("season_phase"))]
	for _t in range(6):
		gs.call("dispatch_envoy", "benoy", "fortify", 10, 20, "mountain_trail")
		gs.call("end_turn")
		var sp: String = String(gs.get("season_phase"))
		if not seasons_seen.has(sp):
			seasons_seen.append(sp)

	_assert_true(int(gs.get("turn")) == 7, "After 6 end_turn calls, turn must be 7")
	_assert_true(seasons_seen.size() >= 3, "Seasonal cycle should advance across 6 turns, saw: %s" % str(seasons_seen))
	var chron: Array = gs.get("chronicle")
	_assert_true(chron.size() >= 10, "Chronicle must record battle & envoy reports across turns")

	var cols_t7: Array = gs.get("imperial_columns")
	var first_col_wx_t7: float = float((cols_t7[0] as Dictionary).get("wx", 0.0)) if not cols_t7.is_empty() else 0.0
	_assert_true(not is_equal_approx(first_col_wx_t1, first_col_wx_t7), "Imperial column 3D coordinate must advance over turns")

	# Save to Slot 1, mutate turn by starting new campaign, then reload Slot 1
	var saved_powder: int = int((gs.get("resources") as Dictionary).get("gunpowder", 0))
	var save_out: Dictionary = gs.call("save_game", "1")
	_assert_true(bool(save_out.get("ok", false)), "Saving to slot 1 failed: %s" % str(save_out))

	gs.call("start_new_campaign", "camp_1845", "normal")
	_assert_true(int(gs.get("turn")) == 1, "Resetting campaign should return to turn 1")

	var load_out: Dictionary = gs.call("load_game", "1")
	_assert_true(bool(load_out.get("ok", false)), "Loading slot 1 failed: %s" % str(load_out))
	_assert_true(int(gs.get("turn")) == 7, "Loaded slot 1 must restore turn 7")
	_assert_true(int((gs.get("resources") as Dictionary).get("gunpowder", -1)) == saved_powder, "Loaded slot 1 must restore exact powder count")

	# Verify HUD exists inside CaucasusTable3D
	if _table != null:
		var hud: Node = _table.get_node_or_null("HudLayer")
		_assert_true(hud != null and hud is DivanKhanaHud, "HudLayer must be a DivanKhanaHud instance")
		if hud != null:
			hud.call("open_drawer", "nizams")
			hud.call("open_drawer", "chronicle")
			hud.call("open_drawer", "save")
			hud.call("open_drawer", "none")
