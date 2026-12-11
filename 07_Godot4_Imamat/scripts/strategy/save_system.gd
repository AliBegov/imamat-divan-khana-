class_name SaveSystem
extends RefCounted

## Versioned JSON v2 save/load manager (.imamat-save) compatible with the web prototype schema.

const SAVE_FILE_FORMAT: String = "imamat-save"
const SAVE_SCHEMA_VERSION: String = "UImamatSaveGame_UE5_5_v2"
const SAVE_DIR: String = "user://saves"
const SLOT_IDS: Array[String] = ["autosave", "1", "2", "3"]


static func get_slot_path(slot_id: String = "autosave") -> String:
	var clean_id: String = slot_id if SLOT_IDS.has(slot_id) else "1"
	return "%s/slot_%s.imamat-save" % [SAVE_DIR, clean_id]


static func build_save_payload(snapshot: Dictionary) -> Dictionary:
	var turn_num: int = maxi(1, int(snapshot.get("turn", 1)))
	var now_str: String = Time.get_datetime_string_from_system(false, true)
	var time_only: String = Time.get_time_string_from_system()
	var chron: Array = snapshot.get("chronicle", [])
	var trimmed_chron: Array = chron.slice(0, mini(50, chron.size()))

	return {
		"format": SAVE_FILE_FORMAT,
		"schemaVersion": SAVE_SCHEMA_VERSION,
		"campaignSeed": int(snapshot.get("campaignSeed", 18450706)),
		"turn": turn_num,
		"monthIdx": int(snapshot.get("monthIdx", 0)),
		"monthLabel": String(snapshot.get("monthLabel", "Июнь 1845 г.")),
		"seasonPhase": String(snapshot.get("seasonPhase", "summer")),
		"activeScenarioId": String(snapshot.get("activeScenarioId", "camp_1845")),
		"difficulty": String(snapshot.get("difficulty", "normal")),
		"simDifficultyWeight": float(snapshot.get("simDifficultyWeight", 1.0)),
		"resources": snapshot.get("resources", {}).duplicate(true),
		"actionQuota": snapshot.get("actionQuota", TurnEngine.create_fresh_turn_action_quota()).duplicate(true),
		"naibates": snapshot.get("naibates", []).duplicate(true),
		"nizams": snapshot.get("nizams", []).duplicate(true),
		"activeEnvoys": snapshot.get("activeEnvoys", []).duplicate(true),
		"imperialAi": snapshot.get("imperialAi", {}).duplicate(true),
		"liveImperialColumns": snapshot.get("liveImperialColumns", []).duplicate(true),
		"chronicle": trimmed_chron.duplicate(true),
		"zulmatClearedCount": int(snapshot.get("zulmatClearedCount", 0)),
		"selectedNaibateId": String(snapshot.get("selectedNaibateId", "khunzakh")),
		"climaxDismissed": bool(snapshot.get("climaxDismissed", false)),
		"savedAt": time_only,
		"savedIso": now_str,
	}


static func validate_and_migrate_save_payload(raw_or_dict: Variant) -> Dictionary:
	var parsed: Variant = null
	if raw_or_dict is String:
		var json_text: String = String(raw_or_dict)
		var jp: JSON = JSON.new()
		if jp.parse(json_text) != OK:
			return {
				"ok": false,
				"errorCode": "INVALID_JSON",
				"errorRu": "Файл сохранения повреждён (неверный формат JSON).",
			}
		parsed = jp.data
	elif raw_or_dict is Dictionary:
		parsed = raw_or_dict
	else:
		return {
			"ok": false,
			"errorCode": "INVALID_STRUCTURE",
			"errorRu": "Некорректная структура файла сохранения.",
		}

	if not (parsed is Dictionary):
		return {
			"ok": false,
			"errorCode": "INVALID_STRUCTURE",
			"errorRu": "Некорректная структура файла сохранения.",
		}

	var data: Dictionary = (parsed as Dictionary).duplicate(true)
	var fmt: String = String(data.get("format", ""))
	if not fmt.is_empty() and fmt != SAVE_FILE_FORMAT:
		return {
			"ok": false,
			"errorCode": "WRONG_FORMAT",
			"errorRu": "Неподдерживаемый формат сохранения: %s." % fmt,
		}

	var migrated_from: String = ""
	var schema_ver: String = String(data.get("schemaVersion", ""))
	if schema_ver == "UImamatSaveGame_UE5_5_v1" or (data.has("currentTurn") and not data.has("turn")):
		migrated_from = schema_ver if not schema_ver.is_empty() else "v1"
		data["turn"] = int(data.get("currentTurn", 1))
		if not data.has("resources"):
			data["resources"] = {
				"gunpowder": int(data.get("centralGunpowderPoods", 195)),
				"provisions": int(data.get("centralProvisionsMeasures", 1420)),
				"silver": int(data.get("baitAlMalSilverRubles", 680)),
				"authority": int(data.get("shamilAuthorityPercent", 86)),
				"ottomanSupport": int(data.get("ottomanSupportPercent", 28)),
			}
		if not data.has("naibates") and data.has("savedNaibates"):
			data["naibates"] = data["savedNaibates"]
		if not data.has("nizams") and data.has("savedNizams"):
			data["nizams"] = data["savedNizams"]
		if not data.has("activeEnvoys"):
			data["activeEnvoys"] = data.get("savedActiveEnvoys", [])
		if not data.has("imperialAi") and data.has("imperialAI"):
			data["imperialAi"] = data["imperialAI"]
		if not data.has("actionQuota"):
			data["actionQuota"] = TurnEngine.create_fresh_turn_action_quota()
		if not data.has("seasonPhase"):
			data["seasonPhase"] = TurnEngine.resolve_season_phase_for_turn(maxi(0, int(data["turn"]) - 1))

	var turn_val: int = int(data.get("turn", 0))
	if turn_val < 1:
		return {
			"ok": false,
			"errorCode": "MISSING_TURN",
			"errorRu": "В сохранении отсутствует корректный номер хода.",
		}
	if not (data.get("resources") is Dictionary):
		return {
			"ok": false,
			"errorCode": "MISSING_RESOURCES",
			"errorRu": "В сохранении отсутствуют данные казны и арсеналов.",
		}
	var naibates_var: Variant = data.get("naibates")
	if not (naibates_var is Array) or (naibates_var as Array).is_empty():
		return {
			"ok": false,
			"errorCode": "MISSING_NAIBATES",
			"errorRu": "В сохранении отсутствует список наибств Имамата.",
		}

	if not (data.get("actionQuota") is Dictionary):
		data["actionQuota"] = TurnEngine.create_fresh_turn_action_quota()
	if not data.has("seasonPhase"):
		data["seasonPhase"] = TurnEngine.resolve_season_phase_for_turn(maxi(0, turn_val - 1))

	data["turn"] = turn_val
	data["format"] = SAVE_FILE_FORMAT
	data["schemaVersion"] = SAVE_SCHEMA_VERSION

	return {
		"ok": true,
		"data": data,
		"migratedFrom": migrated_from,
	}


static func save_slot(slot_id: String, snapshot: Dictionary) -> Dictionary:
	var abs_dir: String = ProjectSettings.globalize_path(SAVE_DIR)
	var mk_err: int = DirAccess.make_dir_recursive_absolute(abs_dir)
	if mk_err != OK and mk_err != ERR_ALREADY_EXISTS:
		return {"ok": false, "errorRu": "Не удалось создать папку сохранений."}

	var payload: Dictionary = build_save_payload(snapshot)
	var path: String = get_slot_path(slot_id)
	var f: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return {"ok": false, "errorRu": "Не удалось открыть файл сохранения для записи."}
	var txt: String = JSON.stringify(payload, "  ")
	f.store_string(txt)
	f.close()
	return {
		"ok": true,
		"path": path,
		"bytes": txt.length(),
		"turn": int(payload["turn"]),
		"savedAt": String(payload["savedAt"]),
	}


static func load_slot(slot_id: String) -> Dictionary:
	var path: String = get_slot_path(slot_id)
	if not FileAccess.file_exists(path):
		return {"ok": false, "errorCode": "NOT_FOUND", "errorRu": "Сохранение в этом слоте не найдено."}
	var txt: String = FileAccess.get_file_as_string(path)
	return validate_and_migrate_save_payload(txt)


static func list_slots() -> Array:
	var out: Array = []
	for sid in SLOT_IDS:
		var path: String = get_slot_path(sid)
		if not FileAccess.file_exists(path):
			out.append({"slotId": sid, "exists": false})
			continue
		var txt: String = FileAccess.get_file_as_string(path)
		var parsed: Variant = JSON.parse_string(txt)
		if parsed is Dictionary:
			var d: Dictionary = parsed
			out.append({
				"slotId": sid,
				"exists": true,
				"turn": int(d.get("turn", 1)),
				"monthLabel": String(d.get("monthLabel", "")),
				"seasonPhase": String(d.get("seasonPhase", "summer")),
				"savedAt": String(d.get("savedAt", "")),
				"scenarioId": String(d.get("activeScenarioId", "camp_1845")),
			})
		else:
			out.append({"slotId": sid, "exists": false})
	return out
