class_name TacticalBattleEngine
extends RefCounted

## Deterministic tactical combat math for the 4 native Godot 4 3D battle arenas:
## Akhulgo (1839), Salty (1847), Ichkeria Forest Ambush (1845), and Upper Gunib (1859).

const STANCES: Array = [
	{
		"id": "high_ridge",
		"ru": "Господствующая высота",
		"shortRu": "Высота (+25% залп)",
		"elevationBonus": 0.25,
		"stealthBase": 45,
		"casualtyMult": 0.85,
		"spoilsMult": 1.0,
		"moraleShockBonus": 4,
	},
	{
		"id": "canopy_stealth",
		"ru": "Скрытая засада в чаще",
		"shortRu": "Засада (+45% шок)",
		"elevationBonus": 0.10,
		"stealthBase": 100,
		"casualtyMult": 0.72,
		"spoilsMult": 1.1,
		"moraleShockBonus": 8,
	},
	{
		"id": "flank_baggage",
		"ru": "Удар по обозу",
		"shortRu": "Обоз (+55% трофеи)",
		"elevationBonus": 0.05,
		"stealthBase": 65,
		"casualtyMult": 1.05,
		"spoilsMult": 1.55,
		"moraleShockBonus": 6,
	},
	{
		"id": "blindage_bastion",
		"ru": "Глубокие блиндажи",
		"shortRu": "Блиндажи (-35% потерь)",
		"elevationBonus": 0.15,
		"stealthBase": 55,
		"casualtyMult": 0.65,
		"spoilsMult": 0.9,
		"moraleShockBonus": 3,
	},
]


static func get_stances() -> Array:
	return STANCES


static func get_stance_by_id(stance_id: String) -> Dictionary:
	for s_var in STANCES:
		if s_var is Dictionary and String((s_var as Dictionary)["id"]) == stance_id:
			return s_var
	return STANCES[0]


static func get_arena_orders(arena_id: String) -> Array:
	match arena_id:
		"salty":
			return [
				{"id": "blindage_volley", "hotkey": 1, "titleRu": "Штуцерный огонь из блиндажей", "shortRu": "[1] Штуцеры", "vfxType": "rifle_volley", "sfxKey": "rifle_murid_1", "gazyrCost": 2, "powderCost": 2, "baseEnemyLoss": 180, "baseMoraleShock": 8, "selfLoss": 22},
				{"id": "counter_camouflet", "hotkey": 2, "titleRu": "Подрыв минного камуфлета", "shortRu": "[2] Камуфлет", "vfxType": "camouflet_blast", "sfxKey": "camouflet_1", "gazyrCost": 0, "powderCost": 5, "baseEnemyLoss": 340, "baseMoraleShock": 16, "selfLoss": 18},
				{"id": "mountain_battery", "hotkey": 3, "titleRu": "Контрбатарейный единорог", "shortRu": "[3] Единорог", "vfxType": "cannon_arc", "sfxKey": "cannon_1", "gazyrCost": 0, "powderCost": 4, "baseEnemyLoss": 260, "baseMoraleShock": 11, "selfLoss": 26},
				{"id": "trench_sortie", "hotkey": 4, "titleRu": "Кинжальная вылазка в траншеи", "shortRu": "[4] Вылазка", "vfxType": "shashka_charge", "sfxKey": "blade_1", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 290, "baseMoraleShock": 14, "selfLoss": 44},
				{"id": "copper_cauldron", "hotkey": 5, "titleRu": "Камнепад и брёвна на сапу", "shortRu": "[5] Завал", "vfxType": "boulder_slide", "sfxKey": "explosion_1", "gazyrCost": 0, "powderCost": 1, "baseEnemyLoss": 220, "baseMoraleShock": 10, "selfLoss": 14},
			]
		"ichkeria":
			return [
				{"id": "forest_volley", "hotkey": 1, "titleRu": "Перекрёстный залп с буковых гребней", "shortRu": "[1] Залп с гребней", "vfxType": "rifle_volley", "sfxKey": "rifle_murid_2", "gazyrCost": 2, "powderCost": 2, "baseEnemyLoss": 210, "baseMoraleShock": 10, "selfLoss": 18},
				{"id": "fell_beeches", "hotkey": 2, "titleRu": "Подруб вековых буков на тракт", "shortRu": "[2] Засека", "vfxType": "boulder_slide", "sfxKey": "axes_1", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 190, "baseMoraleShock": 12, "selfLoss": 12},
				{"id": "convoy_slash", "hotkey": 3, "titleRu": "Удар шашками по сухарному обозу", "shortRu": "[3] Удар по обозу", "vfxType": "shashka_charge", "sfxKey": "blade_2", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 320, "baseMoraleShock": 15, "selfLoss": 36, "spoilsBonus": 35},
				{"id": "hidden_unicorn", "hotkey": 4, "titleRu": "Картечь засадного орудия", "shortRu": "[4] Картечь", "vfxType": "cannon_arc", "sfxKey": "cannon_2", "gazyrCost": 0, "powderCost": 4, "baseEnemyLoss": 280, "baseMoraleShock": 13, "selfLoss": 20},
				{"id": "bayonet_ambush", "hotkey": 5, "titleRu": "В шашки! Окружение арьергарда", "shortRu": "[5] В шашки!", "vfxType": "shashka_charge", "sfxKey": "horn_1", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 350, "baseMoraleShock": 17, "selfLoss": 46},
			]
		"gunib":
			return [
				{"id": "gates_canister", "hotkey": 1, "titleRu": "Картечный залп с Гунибских ворот", "shortRu": "[1] Картечь ворот", "vfxType": "cannon_arc", "sfxKey": "cannon_1", "gazyrCost": 0, "powderCost": 4, "baseEnemyLoss": 310, "baseMoraleShock": 13, "selfLoss": 20},
				{"id": "keger_boulders", "hotkey": 2, "titleRu": "Камнепад на Кегерский обрыв", "shortRu": "[2] Камнепад", "vfxType": "boulder_slide", "sfxKey": "thunder_1", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 270, "baseMoraleShock": 14, "selfLoss": 10},
				{"id": "ridge_sharpshooters", "hotkey": 3, "titleRu": "Залп мюридов с каменных террас", "shortRu": "[3] Залп террас", "vfxType": "rifle_volley", "sfxKey": "rifle_murid_1", "gazyrCost": 2, "powderCost": 2, "baseEnemyLoss": 195, "baseMoraleShock": 9, "selfLoss": 18},
				{"id": "birch_counter", "hotkey": 4, "titleRu": "Контрудар от Берёзовой рощи", "shortRu": "[4] Контрудар", "vfxType": "shashka_charge", "sfxKey": "blade_1", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 300, "baseMoraleShock": 15, "selfLoss": 38},
				{"id": "last_powder_mine", "hotkey": 5, "titleRu": "Подрыв подкопа у серпантина", "shortRu": "[5] Подрыв тропы", "vfxType": "camouflet_blast", "sfxKey": "explosion_2", "gazyrCost": 0, "powderCost": 5, "baseEnemyLoss": 360, "baseMoraleShock": 18, "selfLoss": 22},
			]
		_:
			# Akhulgo 1839 default
			return [
				{"id": "cliff_volley", "hotkey": 1, "titleRu": "Меткий огонь со скалы Старое Ахульго", "shortRu": "[1] Огонь со скалы", "vfxType": "rifle_volley", "sfxKey": "rifle_murid_1", "gazyrCost": 2, "powderCost": 2, "baseEnemyLoss": 190, "baseMoraleShock": 8, "selfLoss": 20},
				{"id": "surkhaev_mortar", "hotkey": 2, "titleRu": "Орудийный удар от Сурхаевой башни", "shortRu": "[2] Сурхаева башня", "vfxType": "cannon_arc", "sfxKey": "mortar_1", "gazyrCost": 0, "powderCost": 4, "baseEnemyLoss": 265, "baseMoraleShock": 12, "selfLoss": 24},
				{"id": "chasm_bridge_blast", "hotkey": 3, "titleRu": "Подрыв фашин и штурмовых лестниц", "shortRu": "[3] Взрыв у рва", "vfxType": "camouflet_blast", "sfxKey": "explosion_1", "gazyrCost": 0, "powderCost": 4, "baseEnemyLoss": 310, "baseMoraleShock": 15, "selfLoss": 18},
				{"id": "boulder_barrage", "hotkey": 4, "titleRu": "Сброс камней в расщелину Ашильты", "shortRu": "[4] Камнепад", "vfxType": "boulder_slide", "sfxKey": "thunder_1", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 230, "baseMoraleShock": 11, "selfLoss": 12},
				{"id": "shamil_sally", "hotkey": 5, "titleRu": "Отчаянная контратака шашками!", "shortRu": "[5] Контратака!", "vfxType": "shashka_charge", "sfxKey": "blade_1", "gazyrCost": 0, "powderCost": 0, "baseEnemyLoss": 330, "baseMoraleShock": 16, "selfLoss": 42},
			]


static func create_battle_state(arena_id: String = "akhulgo", difficulty: String = "normal") -> Dictionary:
	var init_def: int = 400 if arena_id == "gunib" else (780 if arena_id == "ichkeria" else 620)
	var init_enemy: int = 3400 if arena_id == "gunib" else (2400 if arena_id == "ichkeria" else 2800)
	var init_stealth: int = 92 if arena_id == "ichkeria" else 52
	var def_stance: String = "canopy_stealth" if arena_id == "ichkeria" else ("blindage_bastion" if arena_id == "salty" else "high_ridge")

	return {
		"arenaId": arena_id,
		"difficulty": difficulty,
		"wave": 1,
		"maxWaves": 4,
		"ordersInWave": 0,
		"stanceId": def_stance,
		"gazyrCharges": 18,
		"maxGazyrCharges": 18,
		"stealthPct": init_stealth,
		"defenders": init_def,
		"initialDefenders": init_def,
		"enemyBayonets": init_enemy,
		"initialEnemyBayonets": init_enemy,
		"muridMorale": 88,
		"enemyResolve": 84,
		"powderReserve": 28,
		"spoilsPowder": 0,
		"spoilsSilver": 0,
		"outcome": "ongoing",
		"battleLog": [{
			"title": "Позиции заняты: волна 1 из 4",
			"detail": "Выберите стойку и отдайте приказ [1–5] для отражения приступа.",
			"isGood": true,
		}],
	}


static func compute_tactical_modifiers(state: Dictionary) -> Dictionary:
	var stance: Dictionary = get_stance_by_id(String(state.get("stanceId", "high_ridge")))
	var stealth_pct: int = clampi(int(state.get("stealthPct", 55)), 0, 100)
	var gazyrs: int = clampi(int(state.get("gazyrCharges", 18)), 0, 18)
	var forced_melee: bool = (gazyrs == 0)
	var is_ambush: bool = (stealth_pct >= 60)

	var murid_morale: int = int(state.get("muridMorale", 80))
	var enemy_resolve: int = int(state.get("enemyResolve", 80))
	var morale_bonus: float = clampf(float(murid_morale - enemy_resolve) * 0.0045, -0.15, 0.22)

	var elev_bonus: float = float(stance.get("elevationBonus", 0.15)) + 0.14
	var fire_eff: float = 1.0 + elev_bonus + morale_bonus + (0.22 if is_ambush else 0.0)
	var melee_eff: float = 1.0 + (0.25 if forced_melee else 0.0) + (0.30 if is_ambush else 0.0) + morale_bonus
	var cas_mult: float = float(stance.get("casualtyMult", 0.85)) * (0.65 if is_ambush else 1.0)

	return {
		"stance": stance,
		"isAmbushHidden": is_ambush,
		"forcedMelee": forced_melee,
		"fireEffectiveness": snappedf(fire_eff, 0.01),
		"meleeShockEffectiveness": snappedf(melee_eff, 0.01),
		"casualtyMultiplier": snappedf(cas_mult, 0.01),
		"spoilsMultiplier": float(stance.get("spoilsMult", 1.0)),
	}


static func execute_order(state: Dictionary, order_id: String, rng: RandomNumberGenerator) -> Dictionary:
	var s: Dictionary = state.duplicate(true)
	if String(s.get("outcome", "ongoing")) != "ongoing":
		return {"ok": false, "errorRu": "Бой уже завершён."}

	var arena_id: String = String(s.get("arenaId", "akhulgo"))
	var orders: Array = get_arena_orders(arena_id)
	var order: Dictionary = {}
	for o_var in orders:
		if o_var is Dictionary and String((o_var as Dictionary)["id"]) == order_id:
			order = o_var
			break
	if order.is_empty():
		return {"ok": false, "errorRu": "Неизвестный тактический приказ."}

	var pow_cost: int = int(order.get("powderCost", 0))
	if int(s.get("powderReserve", 0)) < pow_cost:
		return {"ok": false, "errorRu": "Недостаточно пороха (%d пуд.) — переходите в шашки или камнепад!" % pow_cost}

	var gazyr_cost: int = int(order.get("gazyrCost", 0))
	var mods: Dictionary = compute_tactical_modifiers(s)
	var vfx_type: String = String(order.get("vfxType", "rifle_volley"))

	s["powderReserve"] = maxi(0, int(s["powderReserve"]) - pow_cost)
	s["gazyrCharges"] = maxi(0, int(s["gazyrCharges"]) - gazyr_cost)

	var eff: float = float(mods["meleeShockEffectiveness"]) if vfx_type == "shashka_charge" else float(mods["fireEffectiveness"])
	if gazyr_cost > 0 and int(s["gazyrCharges"]) == 0:
		eff *= 0.65

	var roll: float = rng.randf_range(0.88, 1.15)
	var enemy_loss: int = maxi(40, int(round(float(order.get("baseEnemyLoss", 200)) * eff * roll)))
	var morale_shock: int = maxi(3, int(round(float(order.get("baseMoraleShock", 10)) * (1.25 if bool(mods["isAmbushHidden"]) else 1.0))))

	var self_loss: int = maxi(5, int(round(float(order.get("selfLoss", 20)) * float(mods["casualtyMultiplier"]) * rng.randf_range(0.85, 1.15))))
	var spoils_mult: float = float(mods.get("spoilsMultiplier", 1.0))
	var extra_pow: int = int(round((float(order.get("spoilsBonus", 10)) * 0.22) * spoils_mult))
	var extra_silv: int = int(round(float(order.get("spoilsBonus", 25)) * spoils_mult))

	s["enemyBayonets"] = maxi(0, int(s["enemyBayonets"]) - enemy_loss)
	s["defenders"] = maxi(0, int(s["defenders"]) - self_loss)
	s["enemyResolve"] = clampi(int(s["enemyResolve"]) - morale_shock, 0, 100)
	s["muridMorale"] = clampi(int(s["muridMorale"]) + (2 if enemy_loss >= 240 else -1), 0, 100)
	s["spoilsPowder"] = int(s["spoilsPowder"]) + extra_pow
	s["spoilsSilver"] = int(s["spoilsSilver"]) + extra_silv

	if vfx_type == "rifle_volley" or vfx_type == "cannon_arc":
		s["stealthPct"] = maxi(15, int(s["stealthPct"]) - 18)
	elif vfx_type == "boulder_slide":
		s["stealthPct"] = mini(100, int(s["stealthPct"]) + 10)

	# Wave progression
	var ord_in_wave: int = int(s.get("ordersInWave", 0)) + 1
	var wave: int = int(s.get("wave", 1))
	var max_waves: int = int(s.get("maxWaves", 4))
	var enemy_counter_fired: bool = true
	if ord_in_wave >= 2:
		ord_in_wave = 0
		if wave < max_waves:
			wave += 1
		else:
			# Survived all 4 waves -> victory if resolve weakened
			if int(s["enemyResolve"]) <= 45 or int(s["enemyBayonets"]) <= int(float(s["initialEnemyBayonets"]) * 0.65):
				s["outcome"] = "victory"
	s["ordersInWave"] = ord_in_wave
	s["wave"] = wave

	if int(s["enemyBayonets"]) <= int(float(s["initialEnemyBayonets"]) * 0.36) or int(s["enemyResolve"]) <= 12:
		s["outcome"] = "victory"
		enemy_counter_fired = false
	elif int(s["defenders"]) <= 50 or int(s["muridMorale"]) <= 10:
		s["outcome"] = "defeat"

	var entry: Dictionary = {
		"title": "%s" % String(order.get("titleRu", "")),
		"detail": "Урон РИ: −%d штыков (−%d мораль) • Ваши потери: −%d • Трофеи: +%d пор., +%d₽" % [
			enemy_loss, morale_shock, self_loss, extra_pow, extra_silv
		],
		"isGood": true,
	}
	var log_arr: Array = s.get("battleLog", [])
	log_arr.push_front(entry)
	if log_arr.size() > 16:
		log_arr = log_arr.slice(0, 16)
	s["battleLog"] = log_arr

	return {
		"ok": true,
		"state": s,
		"vfxType": vfx_type,
		"sfxKey": String(order.get("sfxKey", "rifle_murid_1")),
		"enemySfxKey": "cannon_2" if wave >= 2 else "rifle_imp_1",
		"enemyCounterFired": enemy_counter_fired,
		"logEntry": entry,
	}
