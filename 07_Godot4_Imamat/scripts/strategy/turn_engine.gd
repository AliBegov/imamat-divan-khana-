class_name TurnEngine
extends RefCounted

## Deterministic strategic turn mathematics for Imamat — Divan-Khana.
## 1-to-1 GDScript port of src/game/turnEngine.js.

const SEASON_CYCLE_ORDER: Array[String] = ["spring", "summer", "autumn", "winter"]


static func resolve_season_phase_for_turn(month_idx: int = 0) -> String:
	var m: int = ((month_idx % 12) + 12) % 12
	if m == 0 or m == 1 or m == 8 or m == 9:
		return "summer"
	if m == 2 or m == 3 or m == 10:
		return "autumn"
	if m == 4 or m == 5 or m == 11:
		return "winter"
	return "spring"


static func get_season_mix_value(season_phase: String = "summer") -> float:
	match season_phase:
		"spring":
			return -1.0
		"autumn":
			return 1.0
		"winter":
			return 2.0
		_:
			return 0.0


static func get_season_label_ru(season_phase: String) -> String:
	match season_phase:
		"spring":
			return "Весна"
		"autumn":
			return "Осень"
		"winter":
			return "Зима"
		_:
			return "Лето"


static func create_fresh_turn_action_quota() -> Dictionary:
	return {
		"sealsRemaining": 3,
		"maxSeals": 3,
		"envoysSent": 0,
		"maxEnvoysPerTurn": 2,
		"nizamsEnacted": 0,
		"maxNizamsPerTurn": 1,
		"khalwatUsed": 0,
		"maxKhalwatPerTurn": 1,
	}


static func compute_nizam_modifiers(nizams: Array) -> Dictionary:
	var stress_red: int = 0
	var iman_bonus: int = 0
	var greed_red: int = 0
	var pride_red: int = 0
	var powder_bonus: int = 0
	var prov_bonus: int = 0
	var silver_bonus: int = 0

	for item in nizams:
		if not (item is Dictionary):
			continue
		var n: Dictionary = item
		if not bool(n.get("enacted", false)):
			continue
		var mods_var: Variant = n.get("modifiers", {})
		if not (mods_var is Dictionary):
			continue
		var m: Dictionary = mods_var
		stress_red = mini(24, stress_red + int(m.get("stressReduction", 0)))
		iman_bonus += int(m.get("globalImanBonus", 0))
		greed_red = mini(70, greed_red + int(m.get("greedPenaltyReduction", 0)))
		pride_red = mini(70, pride_red + int(m.get("pridePenaltyReduction", 0)))
		powder_bonus += int(m.get("powderPerTurnBonus", 0))
		prov_bonus += int(m.get("provisionsPerTurnBonus", 0))
		silver_bonus += int(m.get("silverPerTurnBonus", 0))

	return {
		"stressReduction": stress_red,
		"globalImanBonus": iman_bonus,
		"greedPenaltyReduction": greed_red,
		"pridePenaltyReduction": pride_red,
		"powderPerTurnBonus": powder_bonus,
		"provisionsPerTurnBonus": prov_bonus,
		"silverPerTurnBonus": silver_bonus,
	}


static func compute_leader_stress(
	naibates: Array,
	ottoman_support: float = 0.0,
	stress_reduction: int = 0,
	zulmat_cleared_count: int = 0,
	provisions: float = 1000.0
) -> Dictionary:
	var count: int = maxi(1, naibates.size())
	var sum_pressure: float = 0.0
	var low_powder_count: int = 0
	var high_pride_count: int = 0
	var estranged_count: int = 0

	for item in naibates:
		if not (item is Dictionary):
			continue
		var n: Dictionary = item
		sum_pressure += float(n.get("imperialPressure", 0.0))
		if float(n.get("gunpowder", 0.0)) < 35.0:
			low_powder_count += 1
		var traits_var: Variant = n.get("traits", {})
		var traits: Dictionary = traits_var if traits_var is Dictionary else {}
		if int(traits.get("pride", 0)) > 80 and int(traits.get("iman", 100)) < 75:
			high_pride_count += 1
		if bool(n.get("estranged", false)):
			estranged_count += 1

	var avg_pressure: float = sum_pressure / float(count)
	var is_famine: bool = provisions < 250.0
	var famine_penalty: float = 12.0 if is_famine else 0.0
	var ottoman_friction: float = 4.0 if ottoman_support >= 85.0 else (2.0 if ottoman_support >= 68.0 else 0.0)

	var raw_stress: float = (
		avg_pressure * 0.55
		+ float(low_powder_count) * 7.5
		+ float(high_pride_count) * 8.0
		+ float(estranged_count) * 5.0
		+ famine_penalty
		+ ottoman_friction
		- ottoman_support * 0.22
		- float(stress_reduction)
		- float(zulmat_cleared_count) * 9.0
	)
	var total_stress: int = clampi(int(round(raw_stress)), 12, 98)

	return {
		"totalStress": total_stress,
		"isZulmat": total_stress >= 80,
		"avgPressure": int(round(avg_pressure)),
		"lowPowderCount": low_powder_count,
		"highPrideCount": high_pride_count,
		"estrangedCount": estranged_count,
		"isFamine": is_famine,
	}


static func compute_campaign_audit(
	naibates: Array,
	nizams: Array,
	global_iman_bonus: int = 0,
	total_stress: int = 30
) -> Dictionary:
	var count: int = maxi(1, naibates.size())
	var total_garrison: int = 0
	var total_murtazeks: int = 0
	var besieged_count: int = 0
	var iman_sum: int = 0

	for item in naibates:
		if not (item is Dictionary):
			continue
		var n: Dictionary = item
		total_garrison += int(n.get("garrison", 0))
		total_murtazeks += int(n.get("murtazeks", 0))
		if bool(n.get("underSiege", false)):
			besieged_count += 1
		var traits_var: Variant = n.get("traits", {})
		var traits: Dictionary = traits_var if traits_var is Dictionary else {}
		iman_sum += mini(100, int(traits.get("iman", 0)) + global_iman_bonus)

	var enacted_count: int = 0
	for niz_item in nizams:
		if niz_item is Dictionary and bool(niz_item.get("enacted", false)):
			enacted_count += 1

	var avg_iman: int = int(round(float(iman_sum) / float(count)))
	var victory_score: int = clampi(
		int(round(
			float(avg_iman) * 0.35
			+ float(100 - total_stress) * 0.25
			+ float(enacted_count) * 2.5
			+ float(7 - besieged_count) * 4.0
		)),
		10,
		100
	)

	return {
		"totalGarrison": total_garrison + total_murtazeks,
		"totalMurtazeks": total_murtazeks,
		"besiegedCount": besieged_count,
		"enactedNizamsCount": enacted_count,
		"avgIman": avg_iman,
		"victoryScore": victory_score,
	}


static func compute_order_execution_breakdown(
	naibate: Dictionary,
	nizam_modifiers: Dictionary,
	attached_silver: int = 0,
	attached_powder: int = 0,
	order_type: String = "raid",
	route_mode: String = "mountain_trail",
	total_stress: int = 30,
	general_mod: Dictionary = {},
	is_famine: bool = false
) -> Dictionary:
	var traits_var: Variant = naibate.get("traits", {})
	var traits: Dictionary = traits_var if (traits_var is Dictionary and not traits_var.is_empty()) else {
		"iman": 60,
		"courage": 60,
		"greed": 30,
		"pride": 40,
	}

	var effective_iman: int = mini(100, int(traits.get("iman", 60)) + int(nizam_modifiers.get("globalImanBonus", 0)))
	var base_iman_contrib: float = snappedf(float(effective_iman) * 0.52, 0.1)
	var base_courage_contrib: float = snappedf(float(traits.get("courage", 60)) * 0.34, 0.1)
	var base_positive: float = base_iman_contrib + base_courage_contrib

	var greed_mult: float = 1.25 if attached_silver < 30 else 0.45
	var greed_red: float = 1.0 - float(nizam_modifiers.get("greedPenaltyReduction", 0)) / 100.0
	var greed_factor: float = float(traits.get("greed", 30)) * 0.28 * greed_red * greed_mult

	var pride_mult: float = 1.2 if order_type == "zakat" else 0.75
	var pride_red: float = 1.0 - float(nizam_modifiers.get("pridePenaltyReduction", 0)) / 100.0
	var pride_factor: float = float(traits.get("pride", 40)) * 0.22 * pride_red * pride_mult

	var supply_bonus: float = minf(22.0, float(attached_powder) * 0.42 + float(attached_silver) * 0.12)
	var stress_penalty: float = 8.0 if total_stress > 75 else 0.0
	var famine_penalty: float = 10.0 if is_famine else 0.0

	var chance: int = clampi(
		int(round(base_positive + supply_bonus - greed_factor - pride_factor - stress_penalty - famine_penalty)),
		25,
		98
	)

	var convoy_intercept_penalty: int = 16 if attached_powder >= 45 else (8 if attached_powder >= 30 else 0)
	var imperial_pressure: float = float(naibate.get("imperialPressure", 0.0))
	var base_intercept: int = 0
	if route_mode == "fast_road":
		base_intercept = mini(45, int(round(imperial_pressure * 0.38)))
	else:
		base_intercept = maxi(4, int(round(imperial_pressure * 0.12)))

	var max_risk: int = 68 if route_mode == "fast_road" else 48
	var gen_risk_bonus: int = int(general_mod.get("interceptRiskBonus", 0))
	var intercept_risk: int = clampi(base_intercept + convoy_intercept_penalty + gen_risk_bonus, 2, max_risk)

	var travel_turns: int = int(naibate.get("travelTurns", 2))
	var estimated_travel_turns: int = maxi(1, travel_turns - 1) if route_mode == "fast_road" else maxi(1, travel_turns)

	return {
		"chance": chance,
		"interceptRisk": intercept_risk,
		"convoyInterceptPenalty": convoy_intercept_penalty,
		"effectiveIman": effective_iman,
		"baseImanContribution": base_iman_contrib,
		"baseCourageContribution": base_courage_contrib,
		"greedPenalty": snappedf(greed_factor, 0.1),
		"pridePenalty": snappedf(pride_factor, 0.1),
		"supplyBonus": snappedf(supply_bonus, 0.1),
		"stressPenalty": int(stress_penalty),
		"faminePenalty": int(famine_penalty),
		"estimatedTravelTurns": estimated_travel_turns,
	}


static func compute_base_turn_economy(
	next_turn_num: int,
	nizam_modifiers: Dictionary,
	season_climate: Dictionary,
	doctrine_modifiers: Dictionary,
	naibates: Array,
	ottoman_support: float = 0.0
) -> Dictionary:
	var prov_mod: int = int(season_climate.get("provisionsMod", 0))
	var pow_mod: int = int(season_climate.get("powderMod", 0))
	var press_mod: int = int(season_climate.get("imperialPressureMod", 0))
	var is_winter_climate: bool = press_mod < 0 or prov_mod < -25

	var shali_held: bool = true
	var total_murtazeks: int = 0
	var total_army_pool: int = 0
	for item in naibates:
		if not (item is Dictionary):
			continue
		var n: Dictionary = item
		if String(n.get("id", "")) == "shali" and bool(n.get("underSiege", false)):
			shali_held = false
		total_murtazeks += int(n.get("murtazeks", 0))
		total_army_pool += int(n.get("garrison", 0)) + int(n.get("murtazeks", 0))

	var support_tier: float = clampf((ottoman_support - 25.0) / 75.0, 0.0, 1.0) if ottoman_support >= 25.0 else 0.0
	var winter_mult: float = 0.65 if is_winter_climate else 1.0
	var delivered_silver: int = int(round(support_tier * 175.0 * 0.65 * winter_mult))
	var delivered_powder: int = int(round(support_tier * 44.0 * 0.34 * winter_mult))
	var delivered_grain: int = int(round(support_tier * 28.0 * 0.34 * winter_mult)) if ottoman_support >= 55.0 else 0

	var army_consumption: int = int(round(float(total_army_pool) * 0.0078))
	var powder_delta: int = 8 + int(nizam_modifiers.get("powderPerTurnBonus", 0)) + pow_mod + delivered_powder
	var provisions_delta: int = 110 + int(nizam_modifiers.get("provisionsPerTurnBonus", 0)) + prov_mod + int(doctrine_modifiers.get("provisionsModPerTurn", 0)) + delivered_grain - army_consumption
	var silver_delta: int = 52 + int(nizam_modifiers.get("silverPerTurnBonus", 0)) + delivered_silver

	var late_offset: int = maxi(0, next_turn_num - 6)
	if late_offset > 0:
		var silver_upkeep: int = mini(88, int(round(float(total_murtazeks) * 0.011 + float(late_offset) * 4.5)))
		var powder_upkeep: int = mini(12, 2 + int(floor(float(late_offset) * 1.1)))
		var raw_clearing: int = mini(95, 28 + (next_turn_num - 7) * 7) if next_turn_num >= 8 else 0
		var clearing_penalty: int = int(round(float(raw_clearing) * 0.55)) if shali_held else raw_clearing
		powder_delta -= powder_upkeep
		provisions_delta -= clearing_penalty
		silver_delta -= silver_upkeep

	return {
		"powderDelta": powder_delta,
		"provisionsDelta": provisions_delta,
		"silverDelta": silver_delta,
		"isWinterClimate": is_winter_climate,
		"armyProvisionsConsumption": army_consumption,
		"shaliBreadbasketHeld": shali_held,
	}


static func resolve_envoys_for_turn(
	active_envoys: Array,
	next_turn_num: int,
	rng: RandomNumberGenerator
) -> Dictionary:
	var remaining_envoys: Array = []
	var updated_naibates_map: Dictionary = {}
	var resolved_region_ids: Array[String] = []
	var logs: Array = []

	var intercepted_count: int = 0
	var obeyed_count: int = 0
	var refused_count: int = 0
	var powder_bonus: int = 0
	var provisions_bonus: int = 0
	var silver_bonus: int = 0
	var authority_delta: int = 0

	for env_item in active_envoys:
		if not (env_item is Dictionary):
			continue
		var env: Dictionary = env_item
		var turns_left: int = int(env.get("turnsLeft", 1))
		if turns_left > 1:
			var next_env: Dictionary = env.duplicate(true)
			next_env["turnsLeft"] = turns_left - 1
			remaining_envoys.append(next_env)
			continue

		var intercept_risk: float = float(env.get("interceptRisk", 10.0))
		var target_id: String = String(env.get("targetId", ""))
		var target_name: String = String(env.get("targetName", ""))
		var naib_name: String = String(env.get("naibName", ""))
		var order_title: String = String(env.get("orderTitle", ""))
		var order_type: String = String(env.get("orderType", "raid"))
		var sent_powder: int = int(env.get("powder", 0))

		if rng.randf() * 100.0 < intercept_risk:
			intercepted_count += 1
			logs.append({
				"id": "log-int-%s" % String(env.get("id", "env")),
				"turn": next_turn_num,
				"category": "envoy",
				"sender": "Разведка кордонной линии",
				"senderEn": "Cordon Line Reconnaissance",
				"title": "Гонец в округ «%s» перехвачен казачьим разъездом!" % target_name,
				"titleEn": "Envoy to %s intercepted!" % target_name,
				"text": "Мюрид, везший приказ «%s» и %d пуд. пороха наибу %s, попал в засаду на переправе." % [
					order_title, sent_powder, naib_name
				],
				"textEn": "Mounted envoy carrying %d poods powder to %s was ambushed." % [sent_powder, naib_name],
			})
			continue

		var exec_chance: float = float(env.get("execChance", 80.0))
		var mod: Dictionary = updated_naibates_map.get(target_id, {
			"powderDelta": 0,
			"imperialPressureDelta": 0,
			"garrisonDelta": 0,
			"murtazeksDelta": 0,
			"imanDelta": 0,
			"prideDelta": 0,
			"clearSiege": false,
		})
		mod["powderDelta"] = int(mod.get("powderDelta", 0)) + sent_powder

		if rng.randf() * 100.0 < exec_chance:
			obeyed_count += 1
			if not resolved_region_ids.has(target_id):
				resolved_region_ids.append(target_id)
			match order_type:
				"raid":
					mod["imperialPressureDelta"] = int(mod.get("imperialPressureDelta", 0)) - 18
					mod["imanDelta"] = int(mod.get("imanDelta", 0)) + 4
					powder_bonus += 12
					silver_bonus += 65
				"fortify":
					mod["imperialPressureDelta"] = int(mod.get("imperialPressureDelta", 0)) - 24
					mod["clearSiege"] = true
					mod["imanDelta"] = int(mod.get("imanDelta", 0)) + 5
				"zakat":
					silver_bonus += 135
					provisions_bonus += 160
					powder_bonus += 10
				"mobilize":
					mod["garrisonDelta"] = int(mod.get("garrisonDelta", 0)) + 220
					mod["murtazeksDelta"] = int(mod.get("murtazeksDelta", 0)) + 90
					mod["imperialPressureDelta"] = int(mod.get("imperialPressureDelta", 0)) - 12
			updated_naibates_map[target_id] = mod
			logs.append({
				"id": "log-ok-%s" % String(env.get("id", "env")),
				"turn": next_turn_num,
				"category": "envoy",
				"sender": "Ответное письмо наиба: %s (%s)" % [naib_name, target_name],
				"senderEn": "Naib Reply: %s" % naib_name,
				"title": "Приказ Имама «%s» исполнен в точности!" % order_title,
				"titleEn": "Order %s executed!" % order_title,
				"text": "Гонец доставил печать и %d пуд. пороха в округ «%s». Сотни муртазеков исполнили повеление Диван-ханы!" % [
					sent_powder, target_name
				],
				"textEn": "Envoy delivered seal and %d poods powder to %s." % [sent_powder, target_name],
			})
		else:
			refused_count += 1
			updated_naibates_map[target_id] = mod
			authority_delta -= 3
			logs.append({
				"id": "log-fail-%s" % String(env.get("id", "env")),
				"turn": next_turn_num,
				"category": "envoy",
				"sender": "Уклончивое донесение: %s (%s)" % [naib_name, target_name],
				"senderEn": "Evasive Report: %s" % naib_name,
				"title": "Наиб %s уклонился от приказа «%s»" % [naib_name, order_title],
				"titleEn": "Naib %s evaded order" % naib_name,
				"text": "Из-за гордыни или нехватки жалования наиб оставил присланные %d пуд. пороха в своём ауле." % sent_powder,
				"textEn": "Naib kept the %d poods of powder in his own aul." % sent_powder,
			})

	return {
		"remainingEnvoys": remaining_envoys,
		"updatedNaibatesMap": updated_naibates_map,
		"resolvedRegionIds": resolved_region_ids,
		"logs": logs,
		"turnInterceptedCount": intercepted_count,
		"turnObeyedCount": obeyed_count,
		"turnRefusedCount": refused_count,
		"powderBonus": powder_bonus,
		"provisionsBonus": provisions_bonus,
		"silverBonus": silver_bonus,
		"authorityDelta": authority_delta,
	}


static func compute_next_naibates_state(params: Dictionary, rng: RandomNumberGenerator) -> Dictionary:
	var naibates: Array = params.get("naibates", [])
	var updated_map: Dictionary = params.get("updatedNaibatesMap", {})
	var resolved_ids: Array = params.get("resolvedRegionIds", [])
	var ai_target_id: String = String(params.get("aiStrikeTargetId", ""))
	var scaled_strike_pressure: int = int(params.get("scaledStrikePressure", 18))
	var sec_target_id: String = String(params.get("secondaryProbeTargetId", ""))
	var sec_pressure: int = int(params.get("secondaryProbePressure", 0))
	var ai_powder_drain: int = int(params.get("aiPowderDrain", -10))
	var season_climate: Dictionary = params.get("seasonClimate", {})
	var is_winter_climate: bool = bool(params.get("isWinterClimate", false))
	var available_central_powder: int = int(params.get("availableCentralPowder", 200))
	var next_turn_num: int = int(params.get("nextTurnNum", 2))
	var is_famine: bool = bool(params.get("isFamine", false))
	var difficulty_weight: float = clampf(float(params.get("difficultyWeight", 1.0)), 0.8, 1.3)

	var emergency_powder_support: int = 0
	var authority_delta: int = 0
	var logs: Array = []
	var next_naibates: Array = []

	var late_escalation_drift: float = (
		minf(2.6, float(next_turn_num - 8) * 0.24 * difficulty_weight)
		if next_turn_num >= 9
		else 0.0
	)
	var highland_passes: Array[String] = ["khunzakh", "karata", "gunib", "gidatl"]

	for item in naibates:
		if not (item is Dictionary):
			continue
		var n: Dictionary = item.duplicate(true)
		var nid: String = String(n.get("id", ""))
		var mod: Dictionary = updated_map.get(nid, {})

		var ai_strike_bonus: int = 0
		if nid == ai_target_id:
			ai_strike_bonus = scaled_strike_pressure
		elif nid == sec_target_id and sec_pressure > 0:
			ai_strike_bonus = sec_pressure

		var regional_powder_drain: int = ai_powder_drain if nid == ai_target_id else 0
		var is_resolved: bool = resolved_ids.has(nid)

		var traits_var: Variant = n.get("traits", {})
		var traits: Dictionary = traits_var.duplicate(true) if traits_var is Dictionary else {"iman": 70, "courage": 70, "greed": 30, "pride": 50}

		var screen_bonus: float = 0.0
		if not bool(n.get("underSiege", false)) and int(traits.get("iman", 0)) >= 78 and int(n.get("gunpowder", 0)) >= 28 and int(n.get("murtazeks", 0)) >= 450 and not is_famine:
			screen_bonus = -1.3

		var passive_drift: float = 0.0
		if not is_resolved and nid != ai_target_id:
			var s_press: float = float(season_climate.get("imperialPressureMod", 0.0)) * 0.45
			passive_drift = ((rng.randf() * 3.7 - 0.5 + s_press) * difficulty_weight + late_escalation_drift) + (2.2 if is_famine else 0.0) + screen_bonus

		var next_pressure: int = clampi(
			int(round(float(n.get("imperialPressure", 50.0)) + passive_drift + float(mod.get("imperialPressureDelta", 0)) + float(ai_strike_bonus))),
			15,
			96
		)
		var next_under_siege: bool = false if bool(mod.get("clearSiege", false)) else (next_pressure >= 80)

		var powder_burn: int = 6 if next_under_siege else 3
		var next_powder: int = maxi(4, int(n.get("gunpowder", 30)) - powder_burn + int(mod.get("powderDelta", 0)) + regional_powder_drain)
		if next_powder < 24 and available_central_powder - emergency_powder_support >= 12:
			next_powder += 2
			emergency_powder_support += 2

		var is_snowbound: bool = is_winter_climate and highland_passes.has(nid)
		var snow_drain: int = -25 if is_snowbound else 0
		var pasture_bonus: int = 25 if bool(n.get("pastureAccess", false)) else -15
		var next_provisions: int = maxi(
			80,
			int(n.get("provisions", 300)) + int(round(float(n.get("terraceYield", 50)) * 0.4)) + pasture_bonus + snow_drain - 20
		)

		var next_siege_turns: int = (int(n.get("siegeTurns", 0)) + 1) if next_under_siege else 0
		var next_iman: int = clampi(int(traits.get("iman", 70)) + int(mod.get("imanDelta", 0)), 20, 100)
		var siege_pride_gain: int = 3 if (next_under_siege and not is_resolved) else 0
		var next_pride: int = clampi(int(traits.get("pride", 40)) + int(mod.get("prideDelta", 0)) + siege_pride_gain, 10, 100)

		var is_estranged: bool = (not is_resolved) and (
			(next_under_siege and next_siege_turns >= 2 and next_powder <= 14)
			or (next_pride >= 84 and next_iman <= 48)
		)

		var schism_penalty: int = 0
		if is_estranged and next_turn_num >= 4:
			schism_penalty = -80
			authority_delta -= 3
			logs.append({
				"id": "log-schism-%s-%d" % [nid, next_turn_num],
				"turn": next_turn_num,
				"category": "envoy",
				"sender": "Тревожная весть мухтасиба (%s)" % String(n.get("name", "")),
				"senderEn": "Urgent Muhtasib Warning",
				"title": "Раскол и брожение в наибстве «%s» (%s)!" % [String(n.get("name", "")), String(n.get("naibName", ""))],
				"titleEn": "Schism & Unrest in %s!" % String(n.get("nameEn", nid)),
				"text": "Оставшись без пороха в блокаде или при уязвлённой гордости (%d), часть сотен разошлась по аулам (-80 муртазеков)." % next_pride,
				"textEn": "Squadrons dispersed (-80 murtazeks) due to blockade shortages or wounded pride.",
			})

		traits["iman"] = next_iman
		traits["pride"] = next_pride
		n["imperialPressure"] = next_pressure
		n["underSiege"] = next_under_siege
		n["siegeTurns"] = next_siege_turns
		n["estranged"] = is_estranged
		n["snowbound"] = is_snowbound
		n["gunpowder"] = next_powder
		n["provisions"] = next_provisions
		n["garrison"] = maxi(400, int(n.get("garrison", 900)) + int(mod.get("garrisonDelta", 0)))
		n["murtazeks"] = maxi(100, int(n.get("murtazeks", 300)) + int(mod.get("murtazeksDelta", 0)) + schism_penalty)
		n["traits"] = traits
		next_naibates.append(n)

	return {
		"nextNaibates": next_naibates,
		"emergencyPowderSupport": emergency_powder_support,
		"authorityDelta": authority_delta,
		"logs": logs,
	}


static func evaluate_campaign_climax(
	next_turn_num: int,
	next_sieges_count: int,
	next_auth_total: float,
	victory_score: int,
	climax_dismissed: bool = false
) -> Variant:
	if next_turn_num < 5 or climax_dismissed:
		return null

	var make_last_stand: Callable = func() -> Dictionary:
		return {
			"outcome": "last_stand",
			"turn": next_turn_num,
			"victoryScore": victory_score,
			"titleRu": "Последний рубеж на скале Верхний Гуниб",
			"titleEn": "The Final Stand on Upper Gunib Plateau",
			"summaryRu": "Кольцо двухсоттысячной Кавказской армии сомкнулось вокруг горных аулов. Перед Имамом встаёт выбор между безнадёжным боем последних сотен и почётным миром ради спасения семей горцев.",
			"summaryEn": "The ring of the 200,000-strong Caucasus Army has closed around the highland auls.",
		}

	if next_sieges_count >= 8 or next_auth_total <= 20.0 or (next_turn_num >= 14 and (next_sieges_count >= 5 or victory_score < 62)):
		return make_last_stand.call()

	if (next_sieges_count <= 1 and next_auth_total >= 85.0 and victory_score >= 82) or (next_turn_num >= 14 and next_sieges_count <= 2 and next_auth_total >= 80.0 and victory_score >= 64):
		return {
			"outcome": "triumph",
			"turn": next_turn_num,
			"victoryScore": victory_score,
			"titleRu": "Исторический Триумф Северо-Кавказского Имамата!",
			"titleEn": "Historical Triumph of the Caucasian Imamate!",
			"summaryRu": "Экспедиционные колонны отброшены за Терек и Сулак с перерезанными обозами, арсеналы Ведено и Гуниба полны пороха, а единство наибов по Кодексу Низамов вынудило Петербург признать неприступность горной державы.",
			"summaryEn": "Expeditionary columns have been driven back across the Terek and Sulak, and the unity of the Naibs secured the highland state.",
		}

	if next_turn_num >= 16:
		return make_last_stand.call()

	return null
