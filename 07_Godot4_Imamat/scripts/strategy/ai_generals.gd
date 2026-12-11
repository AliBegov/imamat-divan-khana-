class_name AiGenerals
extends RefCounted

## Operational AI of the Russian Imperial Caucasus Corps Generals (Vorontsov, Argutinsky, Baryatinsky, Evdokimov).
## Direct GDScript port of src/game/aiGenerals.js.


static func select_epoch_general_idx(
	active_scenario_id: String = "camp_1845",
	next_turn_num: int = 2,
	current_general_idx: int = 0,
	ai_doctrine_locked: bool = false,
	generals_count: int = 4
) -> int:
	if ai_doctrine_locked:
		return clampi(current_general_idx, 0, maxi(0, generals_count - 1))
	var idx: int = 3
	if active_scenario_id == "camp_1839" or active_scenario_id == "camp_1847":
		idx = 1
	elif next_turn_num <= 4:
		idx = 0
	elif next_turn_num <= 8:
		idx = 2
	return clampi(idx, 0, maxi(0, generals_count - 1))


static func _score_naibate_vulnerability(n: Dictionary, preferred: Array) -> float:
	var pressure: float = float(n.get("imperialPressure", 0.0))
	var under_siege: bool = bool(n.get("underSiege", false))
	var siege_turns: int = int(n.get("siegeTurns", 0))
	var powder: float = float(n.get("gunpowder", 50.0))
	var garrison: float = float(n.get("garrison", 0.0))
	var n_id: String = String(n.get("id", ""))

	var sat_penalty: float = -18.0 if pressure >= 88.0 else 0.0
	var prolonged_siege_penalty: float = -10.0 if (under_siege and siege_turns >= 2) else 0.0
	var low_powder_bonus: float = 9.0 if powder <= 16.0 else 0.0
	var preferred_bonus: float = 18.0 if preferred.has(n_id) else 0.0

	return (
		pressure * 0.65
		- garrison * 0.014
		- powder * 0.16
		+ preferred_bonus
		+ sat_penalty
		+ prolonged_siege_penalty
		+ low_powder_bonus
	)


static func rank_vulnerable_naibates(
	naibates: Array,
	general: Dictionary = {},
	exclude_naibate_id: String = ""
) -> Array:
	var preferred_var: Variant = general.get("preferredTargets", [])
	var preferred: Array = preferred_var if preferred_var is Array else []
	var scored: Array = []
	for item in naibates:
		if not (item is Dictionary):
			continue
		var n: Dictionary = item
		var nid: String = String(n.get("id", ""))
		if nid.is_empty() or nid == exclude_naibate_id:
			continue
		scored.append({
			"naibate": n,
			"score": _score_naibate_vulnerability(n, preferred),
		})
	scored.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		var sa: float = float(a["score"])
		var sb: float = float(b["score"])
		if is_equal_approx(sa, sb):
			var na: Dictionary = a["naibate"]
			var nb: Dictionary = b["naibate"]
			return String(na.get("id", "")) < String(nb.get("id", ""))
		return sa > sb
	)
	var out: Array = []
	for entry in scored:
		out.append(entry["naibate"])
	return out


static func select_turn_hotspot_focus(
	naibates: Array,
	live_imperial_columns: Array = [],
	next_turn_num: int = 2
) -> Dictionary:
	for item in naibates:
		if not (item is Dictionary):
			continue
		var n: Dictionary = item
		if bool(n.get("underSiege", false)) and n.has("coords"):
			var coords: Dictionary = n["coords"]
			return {
				"wx": float(n.get("wx", 0.0)),
				"wz": float(n.get("wz", 0.0)),
				"mx": float(coords.get("x", 0.0)),
				"my": float(coords.get("y", 0.0)),
				"labelRu": "Осада: %s" % String(n.get("name", "")),
				"labelEn": "Siege: %s" % String(n.get("nameEn", n.get("name", ""))),
				"seq": next_turn_num,
			}
	for col_item in live_imperial_columns:
		if not (col_item is Dictionary):
			continue
		var c: Dictionary = col_item
		var status_str: String = String(c.get("status", ""))
		if not bool(c.get("fogHidden", false)) and status_str != "routed" and status_str != "destroyed":
			return {
				"wx": float(c.get("wx", 0.0)),
				"wz": float(c.get("wz", 0.0)),
				"mx": float(c.get("x", 0.0)),
				"my": float(c.get("y", 0.0)),
				"labelRu": String(c.get("nameRu", "Колонна РИ")),
				"labelEn": String(c.get("nameEn", "Imperial Column")),
				"seq": next_turn_num,
			}
	return {}


static func step_imperial_columns_for_turn(
	columns: Array,
	naibates: Array,
	ai_target_id: String = "",
	next_turn_num: int = 2,
	is_winter_climate: bool = false,
	difficulty_weight: float = 1.0,
	general: Dictionary = {}
) -> Dictionary:
	var clamped_diff: float = clampf(difficulty_weight, 0.8, 1.3)
	var base_march_budget: int = int(round((38.0 if is_winter_climate else 54.0) * clamped_diff))
	var step_fraction: float = 0.09 if is_winter_climate else 0.16
	var logs: Array = []
	var next_columns: Array = []

	var naib_by_id: Dictionary = {}
	for n_item in naibates:
		if n_item is Dictionary:
			var nd: Dictionary = n_item
			naib_by_id[String(nd.get("id", ""))] = nd

	var ranked_fallback: Array = rank_vulnerable_naibates(naibates, general)
	var fallback_naib: Dictionary = ranked_fallback[0] if not ranked_fallback.is_empty() else (naibates[0] if not naibates.is_empty() else {})

	for col_item in columns:
		if not (col_item is Dictionary):
			continue
		var col: Dictionary = col_item.duplicate(true)
		var col_status: String = String(col.get("status", "advancing"))
		var cur_x: float = float(col.get("x", 120.0))
		var cur_y: float = float(col.get("y", 70.0))
		var orig_x: float = float(col.get("originX", cur_x))
		var orig_y: float = float(col.get("originY", cur_y))
		var dist_to_origin: float = sqrt(pow(cur_x - orig_x, 2.0) + pow(cur_y - orig_y, 2.0))

		if col_status == "retreating" and dist_to_origin <= 30.0:
			var max_bay: int = int(col.get("maxBayonets", 4200))
			var cur_bay: int = int(col.get("bayonets", 2000))
			col["bayonets"] = mini(max_bay, cur_bay + int(round(320.0 * difficulty_weight)))
			col["supplyCut"] = false
			col["status"] = "advancing"
			col["targetNaibateId"] = String(fallback_naib.get("id", col.get("targetNaibateId", "")))
			col["targetLabelRu"] = String(fallback_naib.get("name", col.get("targetLabelRu", "")))
			col["turnMarchBudget"] = base_march_budget
			next_columns.append(col)
			continue

		var target_id: String = String(col.get("targetNaibateId", ""))
		if not ai_target_id.is_empty() and target_id.is_empty():
			target_id = ai_target_id
		elif not ai_target_id.is_empty() and String(col.get("id", "")).contains("vorontsov"):
			target_id = ai_target_id

		var target_naib: Dictionary = naib_by_id.get(target_id, fallback_naib)
		if not target_naib.is_empty():
			var t_wx: float = float(target_naib.get("wx", col.get("wx", 0.0)))
			var t_wz: float = float(target_naib.get("wz", col.get("wz", 0.0)))
			var cur_wx: float = float(col.get("wx", 0.0))
			var cur_wz: float = float(col.get("wz", 0.0))
			var dx_w: float = t_wx - cur_wx
			var dz_w: float = t_wz - cur_wz
			var dist_w: float = sqrt(dx_w * dx_w + dz_w * dz_w)

			if col_status == "advancing":
				if dist_w > 2.4:
					col["wx"] = clampf(cur_wx + dx_w * step_fraction, -28.0, 28.0)
					col["wz"] = clampf(cur_wz + dz_w * step_fraction, -17.0, 17.0)
					var t_coords_var: Variant = target_naib.get("coords", {})
					if t_coords_var is Dictionary:
						var tc: Dictionary = t_coords_var
						col["x"] = lerpf(cur_x, float(tc.get("x", cur_x)), step_fraction)
						col["y"] = lerpf(cur_y, float(tc.get("y", cur_y)), step_fraction)
					col["statusRu"] = "Выдвижение к «%s»" % String(target_naib.get("name", ""))
				else:
					col["statusRu"] = "Блокада «%s»" % String(target_naib.get("name", ""))

		if col_status == "advancing":
			var next_convoy: float = snappedf(float(col.get("convoyProgress", 0.42)) + 0.32, 0.01)
			if next_convoy >= 1.0:
				var max_b: int = int(col.get("maxBayonets", 4400))
				col["bayonets"] = mini(max_b, int(col.get("bayonets", 2200)) + 220)
				col["convoyProgress"] = 0.24
				var origin_ru: String = String(col.get("originNameRu", "Крепость"))
				var name_ru: String = String(col.get("nameRu", "Колонна РИ"))
				logs.append({
					"id": "log-convoy-arrived-%s-%d" % [String(col.get("id", "col")), next_turn_num],
					"turn": next_turn_num,
					"category": "battle",
					"sender": "Лазутчики на коммуникациях РИ",
					"senderEn": "Supply Road Scouts",
					"title": "Обоз из крепости «%s» усилил колонну (+220 штыков)" % origin_ru,
					"titleEn": "Convoy reinforced column (+220 bayonets)",
					"text": "Сухарный и зарядный транспорт дошёл до лагеря «%s», пополнив строй на +220 штыков." % name_ru,
					"textEn": "A biscuit and caisson convoy reached camp, replenishing +220 bayonets.",
				})
			else:
				col["convoyProgress"] = next_convoy

		col["supplyCut"] = false
		col["turnMarchBudget"] = base_march_budget
		next_columns.append(col)

	return {
		"nextColumns": next_columns,
		"logs": logs,
		"baseImperialMarchBudget": base_march_budget,
	}


static func resolve_imperial_ai_directive(
	imperial_ai: Dictionary,
	naibates: Array,
	imperial_generals: Array,
	active_scenario_id: String = "camp_1845",
	next_turn_num: int = 2,
	is_winter_climate: bool = false,
	difficulty_weight: float = 1.0
) -> Dictionary:
	var gen_count: int = maxi(1, imperial_generals.size())
	var cur_gen_idx: int = clampi(int(imperial_ai.get("generalIdx", 0)), 0, gen_count - 1)
	var active_gen: Dictionary = imperial_generals[cur_gen_idx] if not imperial_generals.is_empty() else {}

	var doc_var: Variant = active_gen.get("doctrineModifiers", {})
	var active_doc_mod: Dictionary = doc_var if (doc_var is Dictionary and not doc_var.is_empty()) else {
		"strikePressureBonus": 18,
		"strikePowderDrain": -10,
		"interceptRiskBonus": 0,
		"provisionsModPerTurn": 0,
	}

	var current_target_id: String = String(imperial_ai.get("targetNaibateId", ""))
	var target_naib_obj: Dictionary = {}
	for n_item in naibates:
		if n_item is Dictionary:
			var nd: Dictionary = n_item
			if String(nd.get("id", "")) == current_target_id:
				target_naib_obj = nd
				break
	if target_naib_obj.is_empty() and not naibates.is_empty():
		target_naib_obj = naibates[0]
		current_target_id = String(target_naib_obj.get("id", ""))

	var clamped_diff: float = clampf(difficulty_weight, 0.85, 1.25)
	var scaled_strike_pressure: int = int(round(float(active_doc_mod.get("strikePressureBonus", 18)) * clamped_diff))
	var ai_powder_drain: int = int(active_doc_mod.get("strikePowderDrain", -10))
	var logs: Array = []
	var turns_until: int = int(imperial_ai.get("turnsUntilStrike", 1))

	if turns_until <= 1:
		var ai_strike_target_id: String = current_target_id
		if not target_naib_obj.is_empty() and not active_gen.is_empty():
			var gen_name: String = String(active_gen.get("name", "Штаб корпуса"))
			var doc_name: String = String(active_gen.get("doctrineName", "Ударная доктрина"))
			var target_name: String = String(target_naib_obj.get("name", ""))
			var col_strength: int = int(imperial_ai.get("columnStrength", 4200))
			logs.append({
				"id": "log-ai-strike-%d" % next_turn_num,
				"turn": next_turn_num,
				"category": "battle",
				"sender": "Штаб Отдельного Кавказского корпуса (%s)" % gen_name,
				"senderEn": "Separate Caucasian Corps HQ",
				"title": "УДАР ИМПЕРСКОЙ КОЛОННЫ по округу «%s»!" % target_name,
				"titleEn": "IMPERIAL COLUMN STRIKE on %s!" % String(target_naib_obj.get("nameEn", target_name)),
				"text": "Экспедиционный отряд (%d штыков при горных орудиях) провёл операцию по доктрине %s. Нажим на округ «%s» вырос на +%d%%, гарнизон израсходовал %d пуд. пороха на оборону завалов!" % [
					col_strength,
					doc_name,
					target_name,
					scaled_strike_pressure,
					absi(ai_powder_drain),
				],
				"textEn": "An expeditionary column struck %s (+%d%% pressure, -%d poods powder)." % [
					String(target_naib_obj.get("nameEn", target_name)),
					scaled_strike_pressure,
					absi(ai_powder_drain),
				],
			})

		var secondary_probe_target_id: String = ""
		var secondary_probe_pressure: int = 0
		if clamped_diff >= 1.18 and not is_winter_climate:
			var ranked_probe: Array = rank_vulnerable_naibates(naibates, active_gen, ai_strike_target_id)
			if not ranked_probe.is_empty():
				var p_naib: Dictionary = ranked_probe[0]
				secondary_probe_target_id = String(p_naib.get("id", ""))
				if not secondary_probe_target_id.is_empty():
					secondary_probe_pressure = maxi(4, int(round(float(scaled_strike_pressure) * 0.35)))

		var next_gen_idx: int = select_epoch_general_idx(
			active_scenario_id,
			next_turn_num,
			cur_gen_idx,
			bool(imperial_ai.get("aiDoctrineLocked", false)),
			imperial_generals.size()
		)
		var next_gen: Dictionary = imperial_generals[next_gen_idx] if not imperial_generals.is_empty() else {}
		var ranked_targets: Array = rank_vulnerable_naibates(naibates, next_gen, ai_strike_target_id)
		var next_target_id: String = ""
		if not ranked_targets.is_empty():
			var top_target: Dictionary = ranked_targets[0]
			next_target_id = String(top_target.get("id", ""))
		elif not naibates.is_empty():
			var first_n: Dictionary = naibates[0]
			next_target_id = String(first_n.get("id", ""))

		var story_calm_factor: float = 0.92 if clamped_diff <= 0.88 else 1.0
		var next_ai: Dictionary = imperial_ai.duplicate(true)
		next_ai["generalIdx"] = next_gen_idx
		next_ai["targetNaibateId"] = next_target_id
		next_ai["turnsUntilStrike"] = 3 if is_winter_climate else 2
		next_ai["columnStrength"] = int(round((3600.0 + float(next_turn_num % 4) * 650.0) * clamped_diff * story_calm_factor))
		next_ai["scouted"] = true

		return {
			"aiStrikeTargetId": ai_strike_target_id,
			"secondaryProbeTargetId": secondary_probe_target_id,
			"secondaryProbePressure": secondary_probe_pressure,
			"scaledStrikePressure": scaled_strike_pressure,
			"aiPowderDrain": ai_powder_drain,
			"activeGen": active_gen,
			"nextImperialAi": next_ai,
			"logs": logs,
		}

	var waiting_ai: Dictionary = imperial_ai.duplicate(true)
	waiting_ai["turnsUntilStrike"] = maxi(1, turns_until - 1)
	return {
		"aiStrikeTargetId": "",
		"secondaryProbeTargetId": "",
		"secondaryProbePressure": 0,
		"scaledStrikePressure": scaled_strike_pressure,
		"aiPowderDrain": ai_powder_drain,
		"activeGen": active_gen,
		"nextImperialAi": waiting_ai,
		"logs": logs,
	}
