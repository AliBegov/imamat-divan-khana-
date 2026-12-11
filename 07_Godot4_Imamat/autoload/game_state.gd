extends Node

## Global campaign, geography, strategy loop, and seasonal state for Imamat — Divan-Khana (Godot 4).

signal season_changed(season_phase: String, season_mix: float)
signal entity_selected(entity_id: String, entity_data: Dictionary)
signal state_changed()
signal turn_resolved(turn_num: int, summary: Dictionary)
signal climax_triggered(climax: Dictionary)
signal chronicle_updated(entries: Array)

const SEASON_MIX_MAP: Dictionary = {
	"spring": -1.0,
	"summer": 0.0,
	"autumn": 1.0,
	"winter": 2.0,
}

const PORTRAIT_BY_NAIBATE_ID: Dictionary = {
	"khunzakh": "Portrait_Hadji_Murat_Khunzakh_1851.jpg",
	"benoy": "Portrait_Baysungur_Benoy_1845.jpg",
	"shali": "Portrait_Talkhig_Shali_1845.jpg",
	"karata": "Portrait_Ghazi_Muhammad_Karata_1845.jpg",
	"gergebil": "Portrait_Hadji_Yusuf_Safarov_1845.jpg",
	"teletl": "Portrait_Kibit_Magoma_Teletl_1845.jpg",
	"irib": "Portrait_Daniyal_Bek_Irib_1845.jpg",
	"vedeno": "Portrait_Imam_Shamil_Vedeno_1845.jpg",
	"gunib": "Portrait_Imam_Shamil_Vedeno_1845.jpg",
	"chokh": "Portrait_Muhammad_Hajji_Sogratl_1877.jpg",
}

const PORTRAIT_BY_GENERAL_ID: Dictionary = {
	"vorontsov": "Portrait_Vorontsov_1845.jpg",
	"argutinsky": "Portrait_General_Argutinsky_1847.jpg",
	"baryatinsky": "Portrait_Prince_Baryatinsky_1859.jpg",
	"evdokimov": "Portrait_General_Freytag_1845.jpg",
}

const DIFFICULTY_WEIGHT_MAP: Dictionary = {
	"easy": 0.88,
	"normal": 1.0,
	"hard": 1.22,
}

var campaign_data: Dictionary = {}
var theater_entities: Dictionary = {}
var terrain_meta: Dictionary = {}

var language: String = "ru"
var season_phase: String = "summer"
var selected_entity_id: String = ""
var active_tactical_arena_id: String = "akhulgo"

# Strategic campaign state
var active_scenario_id: String = "camp_1845"
var difficulty: String = "normal"
var sim_difficulty_weight: float = 1.0
var campaign_seed: int = 18450706
var turn: int = 1
var month_idx: int = 0
var month_label: String = "Июнь 1845 г. (Джумада ас-сани 1261 г. х.)"
var selected_naibate_id: String = "khunzakh"

var resources: Dictionary = {
	"gunpowder": 195,
	"provisions": 1420,
	"silver": 680,
	"authority": 86,
	"ottomanSupport": 48,
}
var action_quota: Dictionary = TurnEngine.create_fresh_turn_action_quota()
var naibates: Array = []
var nizams: Array = []
var active_envoys: Array = []
var imperial_columns: Array = []
var imperial_ai: Dictionary = {
	"generalIdx": 0,
	"targetNaibateId": "benoy",
	"turnsUntilStrike": 1,
	"columnStrength": 4200,
	"scouted": true,
	"aiDoctrineLocked": false,
}
var chronicle: Array = []
var zulmat_cleared_count: int = 0
var climax_dismissed: bool = false
var climax_result: Variant = null

var last_stress: Dictionary = {}
var last_audit: Dictionary = {}
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _portrait_cache: Dictionary = {}

const SETTINGS_PATH: String = "user://settings.json"
var settings: Dictionary = {
	"graphics_quality": "high",
	"master_volume_pct": 85,
	"music_enabled": true,
	"fullscreen": false,
}


func _ready() -> void:
	_rng.seed = campaign_seed
	load_all_data()
	load_settings()
	apply_settings()
	start_new_campaign("camp_1845", "normal")


func load_all_data() -> void:
	campaign_data = _read_json_dict("res://data/campaign_data.json")
	theater_entities = _read_json_dict("res://data/theater_entities.json")
	terrain_meta = _read_json_dict("res://data/caucasus_terrain_meta.json")


func _read_json_dict(res_path: String) -> Dictionary:
	if not FileAccess.file_exists(res_path):
		push_warning("GameState: missing JSON file %s" % res_path)
		return {}
	var txt: String = FileAccess.get_file_as_string(res_path)
	var parsed: Variant = JSON.parse_string(txt)
	if parsed is Dictionary:
		return parsed
	return {}


func set_rng_seed(seed_val: int) -> void:
	campaign_seed = seed_val
	_rng.seed = seed_val


func get_season_mix() -> float:
	return float(SEASON_MIX_MAP.get(season_phase, 0.0))


func set_season_phase(next_phase: String) -> void:
	if not SEASON_MIX_MAP.has(next_phase):
		return
	season_phase = next_phase
	season_changed.emit(season_phase, get_season_mix())
	state_changed.emit()


func select_entity(entity_id: String, data: Dictionary = {}) -> void:
	selected_entity_id = entity_id
	if not get_naibate_by_id(entity_id).is_empty():
		selected_naibate_id = entity_id
	entity_selected.emit(entity_id, data)
	state_changed.emit()


func select_naibate(naibate_id: String) -> void:
	var found: Dictionary = get_naibate_by_id(naibate_id)
	if found.is_empty():
		return
	selected_naibate_id = naibate_id
	selected_entity_id = naibate_id
	entity_selected.emit(naibate_id, found)
	state_changed.emit()


func get_naibate_by_id(naibate_id: String) -> Dictionary:
	for item in naibates:
		if item is Dictionary:
			var d: Dictionary = item
			if String(d.get("id", "")) == naibate_id:
				return d
	return {}


func get_selected_naibate() -> Dictionary:
	var n: Dictionary = get_naibate_by_id(selected_naibate_id)
	if not n.is_empty():
		return n
	if not naibates.is_empty() and naibates[0] is Dictionary:
		return naibates[0]
	return {}


func get_portrait_texture(naibate_id: String) -> Texture2D:
	var fname: String = String(PORTRAIT_BY_NAIBATE_ID.get(naibate_id, "Portrait_Imam_Shamil_Vedeno_1845.jpg"))
	return _load_art_texture(fname)


func get_general_portrait_texture(general_id: String) -> Texture2D:
	var fname: String = String(PORTRAIT_BY_GENERAL_ID.get(general_id, "Portrait_Vorontsov_1845.jpg"))
	return _load_art_texture(fname)


func _load_art_texture(filename: String) -> Texture2D:
	if _portrait_cache.has(filename):
		return _portrait_cache[filename]
	var path: String = "res://assets/art/%s" % filename
	if not ResourceLoader.exists(path):
		return null
	var res: Resource = load(path)
	if res is Texture2D:
		_portrait_cache[filename] = res
		return res
	return null


func start_new_campaign(p_scenario_id: String = "camp_1845", p_difficulty: String = "normal") -> void:
	active_scenario_id = p_scenario_id
	difficulty = p_difficulty if DIFFICULTY_WEIGHT_MAP.has(p_difficulty) else "normal"
	sim_difficulty_weight = float(DIFFICULTY_WEIGHT_MAP.get(difficulty, 1.0))
	turn = 1
	month_idx = 0
	zulmat_cleared_count = 0
	climax_dismissed = false
	climax_result = null
	active_envoys = []

	var scenarios_arr: Array = campaign_data.get("scenarios", [])
	var scen: Dictionary = {}
	for s_item in scenarios_arr:
		if s_item is Dictionary and String(s_item.get("id", "")) == active_scenario_id:
			scen = s_item
			break
	if scen.is_empty() and not scenarios_arr.is_empty():
		scen = scenarios_arr[0]

	var init_res_var: Variant = scen.get("initialResources", {})
	if init_res_var is Dictionary and not (init_res_var as Dictionary).is_empty():
		resources = (init_res_var as Dictionary).duplicate(true)
	else:
		resources = {
			"gunpowder": 195,
			"provisions": 1420,
			"silver": 680,
			"authority": 86,
			"ottomanSupport": 48,
		}

	var src_naibates: Array = campaign_data.get("naibates", [])
	naibates = []
	var press_mod: int = int(scen.get("pressureModifier", 0))
	for item in src_naibates:
		if item is Dictionary:
			var n: Dictionary = (item as Dictionary).duplicate(true)
			var next_p: int = clampi(int(n.get("imperialPressure", 50)) + press_mod, 15, 95)
			n["imperialPressure"] = next_p
			n["underSiege"] = next_p >= 80
			n["siegeTurns"] = 1 if bool(n["underSiege"]) else 0
			n["estranged"] = false
			n["snowbound"] = false
			naibates.append(n)

	var src_nizams: Array = campaign_data.get("nizams", [])
	nizams = src_nizams.duplicate(true)

	var src_cols: Array = theater_entities.get("imperial_columns", [])
	imperial_columns = src_cols.duplicate(true)

	var start_gen_idx: int = int(scen.get("generalIdx", 0))
	var gens: Array = campaign_data.get("imperial_generals", [])
	var start_gen: Dictionary = gens[clampi(start_gen_idx, 0, maxi(0, gens.size() - 1))] if not gens.is_empty() else {}
	var ranked: Array = AiGenerals.rank_vulnerable_naibates(naibates, start_gen)
	var first_target: String = String((ranked[0] as Dictionary).get("id", "benoy")) if not ranked.is_empty() else "benoy"

	imperial_ai = {
		"generalIdx": start_gen_idx,
		"targetNaibateId": first_target,
		"turnsUntilStrike": 1,
		"columnStrength": 4200,
		"scouted": true,
		"aiDoctrineLocked": false,
	}

	action_quota = TurnEngine.create_fresh_turn_action_quota()
	if not naibates.is_empty() and naibates[0] is Dictionary:
		selected_naibate_id = String((naibates[0] as Dictionary).get("id", "khunzakh"))

	_sync_month_and_season()
	chronicle = [{
		"id": "log-init-1",
		"turn": 1,
		"category": "turn",
		"sender": "Канцелярия Диван-ханы",
		"senderEn": "Divan-Khana Chancellery",
		"title": "%s — Диван-хана созвана" % String(scen.get("yearLabel", "1845 г. — Даргинский поход")),
		"titleEn": "Divan-Khana Convened",
		"text": String(scen.get("goalDesc", "Удерживайте нагорные твердыни и координируйте наибов.")),
		"textEn": String(scen.get("goalDescEn", "Hold mountain strongholds and coordinate the naibs.")),
	}]
	_recompute_metrics()
	state_changed.emit()
	chronicle_updated.emit(chronicle)


func _sync_month_and_season() -> void:
	var climates: Array = campaign_data.get("season_climate_modifiers", [])
	if not climates.is_empty():
		var c_idx: int = month_idx % climates.size()
		var c_dict: Dictionary = climates[c_idx]
		month_label = String(c_dict.get("title", "Ход %d" % turn))
	else:
		month_label = "Ход %d" % turn
	var next_phase: String = TurnEngine.resolve_season_phase_for_turn(month_idx)
	if next_phase != season_phase:
		season_phase = next_phase
		season_changed.emit(season_phase, get_season_mix())


func get_current_climate() -> Dictionary:
	var climates: Array = campaign_data.get("season_climate_modifiers", [])
	if climates.is_empty():
		return {"powderMod": 0, "provisionsMod": 0, "imperialPressureMod": 0, "seasonType": "Летняя кампания"}
	return climates[month_idx % climates.size()]


func get_active_general() -> Dictionary:
	var gens: Array = campaign_data.get("imperial_generals", [])
	if gens.is_empty():
		return {}
	var idx: int = clampi(int(imperial_ai.get("generalIdx", 0)), 0, gens.size() - 1)
	return gens[idx]


func get_order_preview(
	naibate_id: String,
	order_type: String = "raid",
	powder_sent: int = 10,
	silver_sent: int = 30,
	route_mode: String = "mountain_trail"
) -> Dictionary:
	var target_naib: Dictionary = get_naibate_by_id(naibate_id)
	if target_naib.is_empty():
		return {"chance": 50, "interceptRisk": 15, "estimatedTravelTurns": 1}
	var nizam_mods: Dictionary = TurnEngine.compute_nizam_modifiers(nizams)
	var gen: Dictionary = get_active_general()
	var doc_var: Variant = gen.get("doctrineModifiers", {})
	var doc: Dictionary = doc_var if doc_var is Dictionary else {}
	var cur_stress: int = int(last_stress.get("totalStress", 30))
	var is_famine: bool = bool(last_stress.get("isFamine", false))
	return TurnEngine.compute_order_execution_breakdown(
		target_naib,
		nizam_mods,
		silver_sent,
		powder_sent,
		order_type,
		route_mode,
		cur_stress,
		doc,
		is_famine
	)


func _get_order_title(order_type: String) -> String:
	var orders: Array = campaign_data.get("naib_order_types", [])
	for o_item in orders:
		if o_item is Dictionary and String(o_item.get("id", "")) == order_type:
			return String(o_item.get("title", order_type))
	return order_type


func dispatch_envoy(
	naibate_id: String,
	order_type: String,
	powder_sent: int = 10,
	silver_sent: int = 30,
	route_mode: String = "mountain_trail"
) -> Dictionary:
	if int(action_quota.get("sealsRemaining", 0)) <= 0:
		return {"ok": false, "errorRu": "Все печати Имама на этот ход истрачены."}
	if int(action_quota.get("envoysSent", 0)) >= int(action_quota.get("maxEnvoysPerTurn", 2)):
		return {"ok": false, "errorRu": "Лимит гонцов на этот ход исчерпан (макс. 2)."}

	var target: Dictionary = get_naibate_by_id(naibate_id)
	if target.is_empty():
		return {"ok": false, "errorRu": "Наибство не найдено."}

	var clean_powder: int = maxi(0, powder_sent)
	var clean_silver: int = maxi(0, silver_sent)
	if int(resources.get("gunpowder", 0)) < clean_powder:
		return {"ok": false, "errorRu": "Недостаточно пороха в центральном арсенале."}
	if int(resources.get("silver", 0)) < clean_silver:
		return {"ok": false, "errorRu": "Недостаточно серебра в Байт аль-Мал."}

	var preview: Dictionary = get_order_preview(naibate_id, order_type, clean_powder, clean_silver, route_mode)
	var order_title: String = _get_order_title(order_type)
	var envoy: Dictionary = {
		"id": "env-t%d-%d" % [turn, active_envoys.size() + 1],
		"targetId": naibate_id,
		"targetName": String(target.get("name", naibate_id)),
		"naibName": String(target.get("naibName", "Наиб")),
		"orderType": order_type,
		"orderTitle": order_title,
		"powder": clean_powder,
		"silver": clean_silver,
		"routeMode": route_mode,
		"execChance": int(preview.get("chance", 75)),
		"interceptRisk": int(preview.get("interceptRisk", 10)),
		"turnsLeft": int(preview.get("estimatedTravelTurns", 1)),
	}

	resources["gunpowder"] = int(resources.get("gunpowder", 0)) - clean_powder
	resources["silver"] = int(resources.get("silver", 0)) - clean_silver
	action_quota["sealsRemaining"] = int(action_quota.get("sealsRemaining", 0)) - 1
	action_quota["envoysSent"] = int(action_quota.get("envoysSent", 0)) + 1
	active_envoys.append(envoy)

	var route_label: String = "Быстрый тракт" if route_mode == "fast_road" else "Горная тропа"
	chronicle.push_front({
		"id": "log-send-%s" % String(envoy["id"]),
		"turn": turn,
		"category": "envoy",
		"sender": "Диван-хана → %s" % String(envoy["targetName"]),
		"senderEn": "Divan-Khana Envoy",
		"title": "Выслан гонец: «%s» (%s)" % [order_title, route_label],
		"titleEn": "Envoy dispatched",
		"text": "К наибу %s направлены печать, %d пуд. пороха и %d р. серебра. P(exec) ≈ %d%%, риск перехвата %d%%, срок %d ход." % [
			String(envoy["naibName"]),
			clean_powder,
			clean_silver,
			int(envoy["execChance"]),
			int(envoy["interceptRisk"]),
			int(envoy["turnsLeft"]),
		],
		"textEn": "Envoy dispatched.",
	})

	_recompute_metrics()
	if AudioDirector != null:
		AudioDirector.play_sfx("seal_1", -5.0)
	state_changed.emit()
	chronicle_updated.emit(chronicle)
	return {"ok": true, "envoy": envoy}


func enact_nizam(nizam_id: String) -> Dictionary:
	if int(action_quota.get("sealsRemaining", 0)) <= 0:
		return {"ok": false, "errorRu": "Не осталось печатей на этот ход."}
	if int(action_quota.get("nizamsEnacted", 0)) >= int(action_quota.get("maxNizamsPerTurn", 1)):
		return {"ok": false, "errorRu": "В этом ходу уже принят один Низам."}

	for i in range(nizams.size()):
		var n_var: Variant = nizams[i]
		if not (n_var is Dictionary):
			continue
		var niz: Dictionary = n_var
		if String(niz.get("id", "")) != nizam_id:
			continue
		if bool(niz.get("enacted", false)):
			return {"ok": false, "errorRu": "Этот Низам уже действует."}
		if turn < int(niz.get("unlockTurn", 1)):
			return {"ok": false, "errorRu": "Откроется на %d-м ходу кампании." % int(niz.get("unlockTurn", 1))}

		var cost_auth: int = int(niz.get("costAuthority", 10))
		var cost_silver: int = int(niz.get("costSilver", 50))
		if int(resources.get("authority", 0)) < cost_auth:
			return {"ok": false, "errorRu": "Недостаточно авторитета Имама (%d)." % cost_auth}
		if int(resources.get("silver", 0)) < cost_silver:
			return {"ok": false, "errorRu": "Недостаточно серебра в казне (%d₽)." % cost_silver}

		resources["authority"] = maxi(10, int(resources.get("authority", 0)) - int(round(float(cost_auth) * 0.4)))
		resources["silver"] = int(resources.get("silver", 0)) - cost_silver
		niz["enacted"] = true
		nizams[i] = niz

		action_quota["sealsRemaining"] = int(action_quota.get("sealsRemaining", 0)) - 1
		action_quota["nizamsEnacted"] = int(action_quota.get("nizamsEnacted", 0)) + 1

		var mods_var: Variant = niz.get("modifiers", {})
		var mods: Dictionary = mods_var if mods_var is Dictionary else {}
		var iman_gain: int = int(mods.get("globalImanBonus", 0))
		if iman_gain > 0:
			for ni in range(naibates.size()):
				var nd: Dictionary = naibates[ni]
				var tr: Dictionary = nd.get("traits", {})
				tr["iman"] = mini(100, int(tr.get("iman", 60)) + iman_gain)
				nd["traits"] = tr
				naibates[ni] = nd

		chronicle.push_front({
			"id": "log-nizam-%s-%d" % [nizam_id, turn],
			"turn": turn,
			"category": "nizam",
			"sender": "Кодекс Низамов Шамиля",
			"senderEn": "Shamil Nizam Code",
			"title": "Провозглашён закон: «%s»" % String(niz.get("title", "Низам")),
			"titleEn": "Nizam Enacted",
			"text": String(niz.get("effectsSummary", "Укрепление порядка и дисциплины в Имамате.")),
			"textEn": String(niz.get("effectsSummaryEn", "")),
		})

		_recompute_metrics()
		if AudioDirector != null:
			AudioDirector.play_sfx("paper_1", -4.0)
		state_changed.emit()
		chronicle_updated.emit(chronicle)
		return {"ok": true, "nizam": niz}

	return {"ok": false, "errorRu": "Низам не найден."}


func perform_khalwat() -> Dictionary:
	if int(action_quota.get("sealsRemaining", 0)) <= 0:
		return {"ok": false, "errorRu": "Не осталось печатей на этот ход."}
	if int(action_quota.get("khalwatUsed", 0)) >= int(action_quota.get("maxKhalwatPerTurn", 1)):
		return {"ok": false, "errorRu": "Хальват уже совершён в этом ходу."}

	zulmat_cleared_count += 1
	action_quota["sealsRemaining"] = int(action_quota.get("sealsRemaining", 0)) - 1
	action_quota["khalwatUsed"] = 1
	resources["authority"] = mini(100, int(resources.get("authority", 80)) + 2)

	chronicle.push_front({
		"id": "log-khalwat-%d" % turn,
		"turn": turn,
		"category": "turn",
		"sender": "Келья уединения (Хальват)",
		"senderEn": "Khalwat Retreat",
		"title": "Имам совершил ночное уединение — туман «Зульмат» рассеян",
		"titleEn": "Imam performed Khalwat — strain eased",
		"text": "Стресс управления снижен (−9% к нагрузке), Авторитет +2.",
		"textEn": "Leadership strain reduced by 9%.",
	})

	_recompute_metrics()
	if AudioDirector != null:
		AudioDirector.play_sfx("prayer_chime", -6.0)
	state_changed.emit()
	chronicle_updated.emit(chronicle)
	return {"ok": true, "stress": int(last_stress.get("totalStress", 30))}


func end_turn() -> Dictionary:
	var next_turn_num: int = turn + 1
	var next_month_idx: int = month_idx + 1
	var climates: Array = campaign_data.get("season_climate_modifiers", [])
	var next_climate: Dictionary = climates[next_month_idx % climates.size()] if not climates.is_empty() else get_current_climate()
	var nizam_mods: Dictionary = TurnEngine.compute_nizam_modifiers(nizams)

	var envoy_res: Dictionary = TurnEngine.resolve_envoys_for_turn(active_envoys, next_turn_num, _rng)
	active_envoys = envoy_res.get("remainingEnvoys", [])

	var press_mod: int = int(next_climate.get("imperialPressureMod", 0))
	var prov_mod: int = int(next_climate.get("provisionsMod", 0))
	var next_is_winter: bool = press_mod < 0 or prov_mod < -25

	var generals: Array = campaign_data.get("imperial_generals", [])
	var ai_res: Dictionary = AiGenerals.resolve_imperial_ai_directive(
		imperial_ai,
		naibates,
		generals,
		active_scenario_id,
		next_turn_num,
		next_is_winter,
		sim_difficulty_weight
	)
	imperial_ai = ai_res.get("nextImperialAi", imperial_ai)
	var active_gen: Dictionary = ai_res.get("activeGen", get_active_general())
	var doc_var: Variant = active_gen.get("doctrineModifiers", {})
	var doc_mods: Dictionary = doc_var if doc_var is Dictionary else {"provisionsModPerTurn": 0}

	var eco: Dictionary = TurnEngine.compute_base_turn_economy(
		next_turn_num,
		nizam_mods,
		next_climate,
		doc_mods,
		naibates,
		float(resources.get("ottomanSupport", 0))
	)

	var is_famine: bool = float(resources.get("provisions", 1000)) < 250.0
	var state_res: Dictionary = TurnEngine.compute_next_naibates_state({
		"naibates": naibates,
		"updatedNaibatesMap": envoy_res.get("updatedNaibatesMap", {}),
		"resolvedRegionIds": envoy_res.get("resolvedRegionIds", []),
		"aiStrikeTargetId": ai_res.get("aiStrikeTargetId", ""),
		"scaledStrikePressure": int(ai_res.get("scaledStrikePressure", 18)),
		"secondaryProbeTargetId": ai_res.get("secondaryProbeTargetId", ""),
		"secondaryProbePressure": int(ai_res.get("secondaryProbePressure", 0)),
		"aiPowderDrain": int(ai_res.get("aiPowderDrain", -10)),
		"seasonClimate": next_climate,
		"isWinterClimate": next_is_winter,
		"availableCentralPowder": int(resources.get("gunpowder", 0)),
		"nextTurnNum": next_turn_num,
		"isFamine": is_famine,
		"difficultyWeight": sim_difficulty_weight,
	}, _rng)
	naibates = state_res.get("nextNaibates", naibates)

	var col_res: Dictionary = AiGenerals.step_imperial_columns_for_turn(
		imperial_columns,
		naibates,
		String(imperial_ai.get("targetNaibateId", "")),
		next_turn_num,
		next_is_winter,
		sim_difficulty_weight,
		active_gen
	)
	imperial_columns = col_res.get("nextColumns", imperial_columns)

	var emerg_powder: int = int(state_res.get("emergencyPowderSupport", 0))
	resources["gunpowder"] = clampi(
		int(resources.get("gunpowder", 0)) + int(eco.get("powderDelta", 0)) + int(envoy_res.get("powderBonus", 0)) - emerg_powder,
		0,
		1500
	)
	resources["provisions"] = clampi(
		int(resources.get("provisions", 0)) + int(eco.get("provisionsDelta", 0)) + int(envoy_res.get("provisionsBonus", 0)),
		0,
		9000
	)
	resources["silver"] = clampi(
		int(resources.get("silver", 0)) + int(eco.get("silverDelta", 0)) + int(envoy_res.get("silverBonus", 0)),
		0,
		9000
	)
	var auth_delta: int = int(envoy_res.get("authorityDelta", 0)) + int(state_res.get("authorityDelta", 0))
	if int(envoy_res.get("turnObeyedCount", 0)) > 0:
		auth_delta += 1
	resources["authority"] = clampi(int(resources.get("authority", 80)) + auth_delta, 5, 100)

	turn = next_turn_num
	month_idx = next_month_idx
	action_quota = TurnEngine.create_fresh_turn_action_quota()
	_sync_month_and_season()
	_recompute_metrics()

	var new_logs: Array = []
	new_logs.append_array(ai_res.get("logs", []))
	new_logs.append_array(envoy_res.get("logs", []))
	new_logs.append_array(state_res.get("logs", []))
	new_logs.append_array(col_res.get("logs", []))
	new_logs.append({
		"id": "log-turn-eco-%d" % turn,
		"turn": turn,
		"category": "turn",
		"sender": "Сводка Байт аль-Мал",
		"senderEn": "Bayt al-Mal Summary",
		"title": "Наступил %d-й ход: %s" % [turn, month_label],
		"titleEn": "Turn %d Begins" % turn,
		"text": "Итог хода: Порох %+d пуд., Провиант %+d мер, Серебро %+d₽. Осад: %d, Индекс кампании: %d/100." % [
			int(eco.get("powderDelta", 0)) + int(envoy_res.get("powderBonus", 0)) - emerg_powder,
			int(eco.get("provisionsDelta", 0)) + int(envoy_res.get("provisionsBonus", 0)),
			int(eco.get("silverDelta", 0)) + int(envoy_res.get("silverBonus", 0)),
			int(last_audit.get("besiegedCount", 0)),
			int(last_audit.get("victoryScore", 50)),
		],
		"textEn": "Turn economy summary.",
	})

	for i in range(new_logs.size() - 1, -1, -1):
		chronicle.push_front(new_logs[i])
	if chronicle.size() > 60:
		chronicle = chronicle.slice(0, 60)

	var sieges_count: int = int(last_audit.get("besiegedCount", 0))
	var v_score: int = int(last_audit.get("victoryScore", 50))
	var climax_eval: Variant = TurnEngine.evaluate_campaign_climax(
		turn,
		sieges_count,
		float(resources.get("authority", 80)),
		v_score,
		climax_dismissed
	)
	climax_result = climax_eval

	SaveSystem.save_slot("autosave", export_snapshot())

	if AudioDirector != null:
		if not String(ai_res.get("aiStrikeTargetId", "")).is_empty():
			AudioDirector.play_sfx("cannon_1", -5.0)
		else:
			AudioDirector.play_sfx("gallop_1", -6.0)

	var summary: Dictionary = {
		"turn": turn,
		"monthLabel": month_label,
		"seasonPhase": season_phase,
		"economy": eco,
		"aiStrikeTargetId": ai_res.get("aiStrikeTargetId", ""),
		"obeyed": int(envoy_res.get("turnObeyedCount", 0)),
		"intercepted": int(envoy_res.get("turnInterceptedCount", 0)),
		"besiegedCount": sieges_count,
		"victoryScore": v_score,
	}
	turn_resolved.emit(turn, summary)
	chronicle_updated.emit(chronicle)
	state_changed.emit()
	if climax_result is Dictionary:
		climax_triggered.emit(climax_result as Dictionary)
	return summary


func dismiss_climax() -> void:
	climax_dismissed = true
	climax_result = null
	state_changed.emit()


func resolve_arena_for_naibate(naibate_id: String) -> String:
	match naibate_id:
		"benoy", "shali", "vedeno":
			return "ichkeria"
		"gergebil", "teletl", "chokh":
			return "salty"
		"gunib":
			return "gunib"
		_:
			return "akhulgo"


func apply_tactical_battle_result(
	arena_id: String,
	victory: bool,
	spoils_powder: int,
	spoils_silver: int,
	pressure_drop: int
) -> void:
	if spoils_powder > 0:
		resources["gunpowder"] = clampi(int(resources.get("gunpowder", 0)) + spoils_powder, 0, 1500)
	if spoils_silver > 0:
		resources["silver"] = clampi(int(resources.get("silver", 0)) + spoils_silver, 0, 9000)

	var target_nid: String = "khunzakh"
	match arena_id:
		"salty":
			target_nid = "gergebil"
		"ichkeria":
			target_nid = "benoy"
		"gunib":
			target_nid = "gunib"

	for i in range(naibates.size()):
		if naibates[i] is Dictionary:
			var nd: Dictionary = naibates[i]
			if String(nd.get("id", "")) == target_nid:
				nd["imperialPressure"] = clampi(int(nd.get("imperialPressure", 50)) - pressure_drop, 15, 96)
				if victory and int(nd["imperialPressure"]) < 80:
					nd["underSiege"] = false
				naibates[i] = nd
				break

	if victory:
		resources["authority"] = clampi(int(resources.get("authority", 80)) + 2, 5, 100)

	chronicle.push_front({
		"id": "log-tac-%s-%d" % [arena_id, turn],
		"turn": turn,
		"category": "battle",
		"sender": "Полевое донесение с 3D-позиций",
		"senderEn": "3D Field Report",
		"title": "%s — итоги 3D-сражения" % ("Победа мюридов" if victory else "Бой у рубежей (%s)" % arena_id),
		"titleEn": "Tactical 3D battle outcome",
		"text": "В казну и арсенал зачислено +%d пуд. пороха и +%d₽ серебра; натиск корпуса РИ в секторе снижен на −%d%%." % [
			spoils_powder, spoils_silver, pressure_drop
		],
		"textEn": "Added %d powder and %d silver; pressure reduced by %d%%." % [spoils_powder, spoils_silver, pressure_drop],
	})
	_recompute_metrics()
	state_changed.emit()
	chronicle_updated.emit(chronicle)


func _recompute_metrics() -> void:
	var nizam_mods: Dictionary = TurnEngine.compute_nizam_modifiers(nizams)
	last_stress = TurnEngine.compute_leader_stress(
		naibates,
		float(resources.get("ottomanSupport", 0)),
		int(nizam_mods.get("stressReduction", 0)),
		zulmat_cleared_count,
		float(resources.get("provisions", 1000))
	)
	last_audit = TurnEngine.compute_campaign_audit(
		naibates,
		nizams,
		int(nizam_mods.get("globalImanBonus", 0)),
		int(last_stress.get("totalStress", 30))
	)


func export_snapshot() -> Dictionary:
	return {
		"campaignSeed": campaign_seed,
		"turn": turn,
		"monthIdx": month_idx,
		"monthLabel": month_label,
		"seasonPhase": season_phase,
		"activeScenarioId": active_scenario_id,
		"difficulty": difficulty,
		"simDifficultyWeight": sim_difficulty_weight,
		"resources": resources.duplicate(true),
		"actionQuota": action_quota.duplicate(true),
		"naibates": naibates.duplicate(true),
		"nizams": nizams.duplicate(true),
		"activeEnvoys": active_envoys.duplicate(true),
		"imperialAi": imperial_ai.duplicate(true),
		"liveImperialColumns": imperial_columns.duplicate(true),
		"chronicle": chronicle.duplicate(true),
		"zulmatClearedCount": zulmat_cleared_count,
		"selectedNaibateId": selected_naibate_id,
		"climaxDismissed": climax_dismissed,
	}


func apply_snapshot(raw_data: Dictionary) -> Dictionary:
	var res: Dictionary = SaveSystem.validate_and_migrate_save_payload(raw_data)
	if not bool(res.get("ok", false)):
		return res
	var d: Dictionary = res["data"]
	campaign_seed = int(d.get("campaignSeed", 18450706))
	turn = int(d.get("turn", 1))
	month_idx = int(d.get("monthIdx", maxi(0, turn - 1)))
	active_scenario_id = String(d.get("activeScenarioId", "camp_1845"))
	difficulty = String(d.get("difficulty", "normal"))
	sim_difficulty_weight = float(d.get("simDifficultyWeight", 1.0))
	resources = (d.get("resources", {}) as Dictionary).duplicate(true)
	action_quota = (d.get("actionQuota", TurnEngine.create_fresh_turn_action_quota()) as Dictionary).duplicate(true)
	naibates = (d.get("naibates", []) as Array).duplicate(true)
	if d.has("nizams") and d["nizams"] is Array:
		nizams = (d["nizams"] as Array).duplicate(true)
	active_envoys = (d.get("activeEnvoys", []) as Array).duplicate(true)
	if d.has("imperialAi") and d["imperialAi"] is Dictionary:
		imperial_ai = (d["imperialAi"] as Dictionary).duplicate(true)
	if d.has("liveImperialColumns") and d["liveImperialColumns"] is Array:
		imperial_columns = (d["liveImperialColumns"] as Array).duplicate(true)
	chronicle = (d.get("chronicle", []) as Array).duplicate(true)
	zulmat_cleared_count = int(d.get("zulmatClearedCount", 0))
	selected_naibate_id = String(d.get("selectedNaibateId", "khunzakh"))
	climax_dismissed = bool(d.get("climaxDismissed", false))
	climax_result = null

	_sync_month_and_season()
	_recompute_metrics()
	state_changed.emit()
	chronicle_updated.emit(chronicle)
	return {"ok": true, "turn": turn, "migratedFrom": res.get("migratedFrom", "")}


func save_game(slot_id: String = "1") -> Dictionary:
	var out: Dictionary = SaveSystem.save_slot(slot_id, export_snapshot())
	if bool(out.get("ok", false)) and AudioDirector != null:
		AudioDirector.play_sfx("seal_1", -8.0)
	return out


func load_game(slot_id: String = "1") -> Dictionary:
	var loaded: Dictionary = SaveSystem.load_slot(slot_id)
	if not bool(loaded.get("ok", false)):
		return loaded
	var applied: Dictionary = apply_snapshot(loaded["data"])
	if bool(applied.get("ok", false)) and AudioDirector != null:
		AudioDirector.play_sfx("paper_1", -6.0)
	return applied


func load_settings() -> void:
	if not FileAccess.file_exists(SETTINGS_PATH):
		return
	var txt: String = FileAccess.get_file_as_string(SETTINGS_PATH)
	var jp: JSON = JSON.new()
	if jp.parse(txt) != OK or not (jp.data is Dictionary):
		return
	var d: Dictionary = jp.data
	for k in ["graphics_quality", "master_volume_pct", "music_enabled", "fullscreen"]:
		if d.has(k):
			settings[k] = d[k]


func save_settings() -> bool:
	var f: FileAccess = FileAccess.open(SETTINGS_PATH, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(settings, "  "))
	f.close()
	return true


func update_settings(patch: Dictionary) -> Dictionary:
	for k in patch.keys():
		settings[k] = patch[k]
	apply_settings()
	var saved: bool = save_settings()
	state_changed.emit()
	return {"ok": saved, "settings": settings.duplicate(true)}


func apply_settings() -> void:
	var vol_pct: float = clampf(float(settings.get("master_volume_pct", 85)), 0.0, 100.0)
	var bus_idx: int = AudioServer.get_bus_index("Master")
	if bus_idx >= 0:
		AudioServer.set_bus_mute(bus_idx, vol_pct <= 0.5)
		AudioServer.set_bus_volume_db(bus_idx, linear_to_db(maxf(0.001, vol_pct / 100.0)))

	if AudioDirector != null and not bool(settings.get("music_enabled", true)):
		AudioDirector.stop_music()

	var is_headless: bool = DisplayServer.get_name() == "headless"
	var vp: Viewport = get_viewport()
	if vp != null and not is_headless:
		var qual: String = String(settings.get("graphics_quality", "high"))
		match qual:
			"low":
				vp.msaa_3d = Viewport.MSAA_DISABLED
			"medium":
				vp.msaa_3d = Viewport.MSAA_2X
			_:
				vp.msaa_3d = Viewport.MSAA_4X

	if not is_headless and get_tree() != null:
		var want_fs: bool = bool(settings.get("fullscreen", false))
		var cur_mode: int = DisplayServer.window_get_mode()
		var target_mode: int = DisplayServer.WINDOW_MODE_FULLSCREEN if want_fs else DisplayServer.WINDOW_MODE_WINDOWED
		if cur_mode != target_mode:
			DisplayServer.window_set_mode(target_mode)
