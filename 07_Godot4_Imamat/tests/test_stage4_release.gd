extends SceneTree

## Headless verification gate for Stage 4 of Imamat — Divan-Khana (Godot 4.8).
## Verifies AppIcon_Imamat.png, MainMenuScreen scene/cards/settings modal,
## GameState settings persistence (user://settings.json), and release export_presets.cfg.

var _ticks: int = 0
var _menu: Control = null
var _checks: int = 0
var _errors: Array[String] = []


func _assert_true(cond: bool, msg: String) -> void:
	_checks += 1
	if not cond:
		_errors.append(msg)


func _initialize() -> void:
	# 1. Verify AppIcon_Imamat.png + export_presets.cfg + build_macos.sh
	_assert_true(ResourceLoader.exists("res://assets/art/AppIcon_Imamat.png"), "Missing AppIcon_Imamat.png")
	var icon_tex: Resource = load("res://assets/art/AppIcon_Imamat.png")
	_assert_true(icon_tex is Texture2D, "AppIcon_Imamat.png must load as Texture2D")

	_assert_true(FileAccess.file_exists("res://export_presets.cfg"), "Missing export_presets.cfg")
	var ep_txt: String = FileAccess.get_file_as_string("res://export_presets.cfg")
	_assert_true(ep_txt.contains("name=\"macOS\""), "export_presets.cfg missing macOS preset")
	_assert_true(ep_txt.contains("name=\"Windows Desktop\""), "export_presets.cfg missing Windows preset")
	_assert_true(ep_txt.contains("name=\"Linux\""), "export_presets.cfg missing Linux preset")
	_assert_true(FileAccess.file_exists("res://tools/build_macos.sh"), "Missing tools/build_macos.sh")

	var packed: PackedScene = load("res://scenes/ui/MainMenu.tscn") as PackedScene
	_assert_true(packed != null, "Failed to load MainMenu.tscn")
	if packed != null:
		_menu = packed.instantiate() as Control
		root.add_child(_menu)


func _process(_delta: float) -> bool:
	_ticks += 1
	if _ticks < 2:
		return false

	var gs: Node = root.get_node_or_null("GameState")
	_assert_true(gs != null, "GameState autoload must exist")
	if gs != null:
		# Save/load settings round-trip
		var upd: Dictionary = gs.call("update_settings", {
			"graphics_quality": "medium",
			"master_volume_pct": 65,
			"music_enabled": false,
			"fullscreen": false,
		})
		_assert_true(bool(upd.get("ok", false)), "Saving user://settings.json should succeed")
		gs.call("load_settings")
		var loaded_st: Dictionary = gs.get("settings")
		_assert_true(String(loaded_st.get("graphics_quality", "")) == "medium", "Loaded graphics_quality must be 'medium'")
		_assert_true(int(loaded_st.get("master_volume_pct", 0)) == 65, "Loaded master_volume_pct must be 65")
		_assert_true(not bool(loaded_st.get("music_enabled", true)), "Loaded music_enabled must be false")
		# Restore high quality defaults cleanly
		gs.call("update_settings", {
			"graphics_quality": "high",
			"master_volume_pct": 85,
			"music_enabled": true,
			"fullscreen": false,
		})

	if _menu != null:
		var left_p: Node = _menu.get_node_or_null("LeftCampaignPanel")
		var right_p: Node = _menu.get_node_or_null("RightBriefPanel")
		var settings_ov: Control = _menu.get_node_or_null("SettingsModalOverlay") as Control
		_assert_true(left_p != null and right_p != null, "MainMenu panels must exist")
		_assert_true(settings_ov != null and not settings_ov.visible, "Settings modal should start hidden")
		_menu.call("open_settings", true)
		_assert_true(settings_ov != null and settings_ov.visible, "open_settings(true) must show settings modal")
		_menu.call("open_settings", false)
		_menu.queue_free()
		_menu = null

	if _errors.is_empty():
		print("STAGE4_RELEASE_PASS checks=%d errors=0" % _checks)
		quit(0)
	else:
		for e in _errors:
			printerr("STAGE4_FAIL: ", e)
		quit(1)
	return true
