class_name MainMenuScreen
extends Control

## Cinematic Title & Campaign Selection Screen for Imamat — Divan-Khana (Godot 4.8).
## Offers 5 historical campaigns (1839-1859), difficulty modes, Continue Autosave,
## 4 Direct 3D Tactical Arena Battles, and persisted Audio/Graphics/Display Settings.

const COL_BG: Color = Color(0.06, 0.048, 0.038, 0.90)
const COL_CARD: Color = Color(0.11, 0.088, 0.068, 0.93)
const COL_BORDER_GOLD: Color = Color(0.78, 0.58, 0.25, 0.85)
const COL_BORDER_EMERALD: Color = Color(0.24, 0.76, 0.44, 0.88)
const COL_GOLD: Color = Color(0.98, 0.82, 0.45)
const COL_TEXT: Color = Color(0.94, 0.91, 0.85)
const COL_MUTED: Color = Color(0.72, 0.68, 0.60)
const COL_EMERALD: Color = Color(0.45, 0.92, 0.64)

var _selected_scenario_id: String = "camp_1845"
var _selected_difficulty: String = "normal"

var _scenario_btns: Dictionary = {}
var _diff_btns: Dictionary = {}
var _continue_btn: Button
var _brief_title_lbl: Label
var _brief_sub_lbl: Label
var _brief_goal_lbl: Label
var _brief_res_lbl: Label
var _brief_art_rect: TextureRect

var _settings_overlay: ColorRect
var _qual_btns: Dictionary = {}
var _vol_slider: HSlider
var _vol_lbl: Label
var _music_check: CheckButton
var _fs_check: CheckButton
var _draft_quality: String = "high"


func _gs() -> Node:
	if get_tree() == null or get_tree().root == null:
		return null
	return get_tree().root.get_node_or_null("GameState")


func _audio() -> Node:
	if get_tree() == null or get_tree().root == null:
		return null
	return get_tree().root.get_node_or_null("AudioDirector")


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_build_ui()
	_refresh_selection()
	_refresh_continue_button()
	_sync_settings_controls()

	var gs: Node = _gs()
	var aud: Node = _audio()
	if aud != null and gs != null:
		var st: Dictionary = gs.get("settings")
		if bool(st.get("music_enabled", true)):
			aud.call("play_music", "score_council", -18.0)

	var user_args: PackedStringArray = OS.get_cmdline_user_args()
	for arg in user_args:
		if arg == "--capture-qa-stage4":
			call_deferred("_run_qa_stage4_sequence")
			break


func _make_box(bg: Color, border: Color, radius: int = 8, margin: int = 10, border_w: int = 1) -> StyleBoxFlat:
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w)
	sb.set_corner_radius_all(radius)
	sb.set_content_margin_all(margin)
	return sb


func _style_btn(btn: Button, active: bool = false, accent: Color = COL_BORDER_GOLD) -> void:
	var bg: Color = Color(0.26, 0.18, 0.08, 0.96) if active else Color(0.12, 0.095, 0.075, 0.92)
	var brd: Color = COL_GOLD if active else accent
	btn.add_theme_stylebox_override("normal", _make_box(bg, brd, 6, 7, 2 if active else 1))
	btn.add_theme_stylebox_override("hover", _make_box(bg.lightened(0.12), COL_GOLD, 6, 7, 2 if active else 1))
	btn.add_theme_stylebox_override("pressed", _make_box(bg.darkened(0.12), COL_GOLD, 6, 7, 2))
	btn.add_theme_color_override("font_color", COL_GOLD if active else COL_TEXT)


func _build_ui() -> void:
	# Background Art + Vignette
	var bg_tex: TextureRect = TextureRect.new()
	bg_tex.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg_tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg_tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	var art_path: String = "res://assets/art/KeyArt_DivanKhana_Council_Vedeno_1845.jpg"
	if ResourceLoader.exists(art_path):
		var res: Resource = load(art_path)
		if res is Texture2D:
			bg_tex.texture = res as Texture2D
	add_child(bg_tex)

	var vignette: ColorRect = ColorRect.new()
	vignette.set_anchors_preset(Control.PRESET_FULL_RECT)
	vignette.color = Color(0.03, 0.025, 0.02, 0.56)
	add_child(vignette)

	# Left Campaign Column
	var left_panel: PanelContainer = PanelContainer.new()
	left_panel.name = "LeftCampaignPanel"
	left_panel.set_anchors_preset(Control.PRESET_LEFT_WIDE)
	left_panel.offset_left = 28.0
	left_panel.offset_top = 26.0
	left_panel.offset_right = 520.0
	left_panel.offset_bottom = -26.0
	left_panel.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 12, 16, 2))
	add_child(left_panel)

	var lv: VBoxContainer = VBoxContainer.new()
	lv.add_theme_constant_override("separation", 10)
	left_panel.add_child(lv)

	var title_lbl: Label = Label.new()
	title_lbl.text = "⚔ ИМАМАТ — ДИВАН-ХАНА"
	title_lbl.add_theme_font_size_override("font_size", 24)
	title_lbl.add_theme_color_override("font_color", COL_GOLD)
	lv.add_child(title_lbl)

	var sub_lbl: Label = Label.new()
	sub_lbl.text = "1839–1859 • Военно-историческая 3D-стратегия и тактика Кавказской войны"
	sub_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub_lbl.add_theme_font_size_override("font_size", 12)
	sub_lbl.add_theme_color_override("font_color", COL_MUTED)
	lv.add_child(sub_lbl)

	var sec_hdr: Label = Label.new()
	sec_hdr.text = "ВЫБЕРИТЕ ИСТОРИЧЕСКУЮ КАМПАНИЮ"
	sec_hdr.add_theme_font_size_override("font_size", 11)
	sec_hdr.add_theme_color_override("font_color", COL_GOLD)
	lv.add_child(sec_hdr)

	var scen_scroll: ScrollContainer = ScrollContainer.new()
	scen_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scen_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	lv.add_child(scen_scroll)

	var scen_vbox: VBoxContainer = VBoxContainer.new()
	scen_vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scen_vbox.add_theme_constant_override("separation", 7)
	scen_scroll.add_child(scen_vbox)

	var gs: Node = _gs()
	var scenarios: Array = []
	if gs != null:
		var cd: Dictionary = gs.get("campaign_data")
		var s_var: Variant = cd.get("scenarios", [])
		if s_var is Array:
			scenarios = s_var

	for sc_var in scenarios:
		if not (sc_var is Dictionary):
			continue
		var sc: Dictionary = sc_var
		var sid: String = String(sc.get("id", ""))
		var sbtn: Button = Button.new()
		sbtn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		sbtn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		sbtn.custom_minimum_size = Vector2(0, 52)
		sbtn.text = "%s\n%s" % [String(sc.get("yearLabel", sid)), String(sc.get("subtitle", ""))]
		sbtn.add_theme_font_size_override("font_size", 12)
		sbtn.pressed.connect(func() -> void:
			_selected_scenario_id = sid
			_refresh_selection()
		)
		_scenario_btns[sid] = sbtn
		scen_vbox.add_child(sbtn)

	# Difficulty Row
	var diff_row: HBoxContainer = HBoxContainer.new()
	diff_row.add_theme_constant_override("separation", 6)
	lv.add_child(diff_row)

	for dp in [["easy", "История"], ["normal", "Обычная"], ["hard", "Хардкор"]]:
		var did: String = String(dp[0])
		var dbtn: Button = Button.new()
		dbtn.text = String(dp[1])
		dbtn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		dbtn.add_theme_font_size_override("font_size", 12)
		dbtn.pressed.connect(func() -> void:
			_selected_difficulty = did
			_refresh_selection()
		)
		_diff_btns[did] = dbtn
		diff_row.add_child(dbtn)

	# Action Buttons
	var start_btn: Button = Button.new()
	start_btn.text = "▶ НАЧАТЬ КАМПАНИЮ"
	start_btn.custom_minimum_size = Vector2(0, 44)
	start_btn.add_theme_font_size_override("font_size", 14)
	start_btn.add_theme_stylebox_override("normal", _make_box(Color(0.14, 0.36, 0.20, 0.96), COL_BORDER_EMERALD, 8, 8, 2))
	start_btn.add_theme_stylebox_override("hover", _make_box(Color(0.18, 0.46, 0.26, 0.98), COL_EMERALD, 8, 8, 2))
	start_btn.add_theme_color_override("font_color", Color(0.95, 1.0, 0.95))
	start_btn.pressed.connect(_on_start_campaign_pressed)
	lv.add_child(start_btn)

	_continue_btn = Button.new()
	_continue_btn.text = "↻ ПРОДОЛЖИТЬ (АВТОСЕЙВ)"
	_continue_btn.custom_minimum_size = Vector2(0, 38)
	_continue_btn.add_theme_font_size_override("font_size", 12)
	_style_btn(_continue_btn, false)
	_continue_btn.pressed.connect(_on_continue_autosave_pressed)
	lv.add_child(_continue_btn)

	var util_row: HBoxContainer = HBoxContainer.new()
	util_row.add_theme_constant_override("separation", 8)
	lv.add_child(util_row)

	var set_btn: Button = Button.new()
	set_btn.text = "⚙ Настройки"
	set_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	set_btn.add_theme_font_size_override("font_size", 12)
	_style_btn(set_btn, false)
	set_btn.pressed.connect(func() -> void: open_settings(true))
	util_row.add_child(set_btn)

	var quit_btn: Button = Button.new()
	quit_btn.text = "✕ Выход"
	quit_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	quit_btn.add_theme_font_size_override("font_size", 12)
	_style_btn(quit_btn, false)
	quit_btn.pressed.connect(func() -> void: get_tree().quit(0))
	util_row.add_child(quit_btn)

	# Right Brief + Quick Battles Column
	var right_panel: PanelContainer = PanelContainer.new()
	right_panel.name = "RightBriefPanel"
	right_panel.set_anchors_preset(Control.PRESET_RIGHT_WIDE)
	right_panel.offset_left = -450.0
	right_panel.offset_top = 26.0
	right_panel.offset_right = -28.0
	right_panel.offset_bottom = -26.0
	right_panel.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 12, 16, 1))
	add_child(right_panel)

	var rv: VBoxContainer = VBoxContainer.new()
	rv.add_theme_constant_override("separation", 10)
	right_panel.add_child(rv)

	var art_frame: PanelContainer = PanelContainer.new()
	art_frame.custom_minimum_size = Vector2(0, 178)
	art_frame.add_theme_stylebox_override("panel", _make_box(Color(0.04, 0.03, 0.02, 1.0), COL_BORDER_GOLD, 8, 2, 1))
	rv.add_child(art_frame)

	_brief_art_rect = TextureRect.new()
	_brief_art_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_brief_art_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_brief_art_rect.custom_minimum_size = Vector2(0, 174)
	art_frame.add_child(_brief_art_rect)

	_brief_title_lbl = Label.new()
	_brief_title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_brief_title_lbl.add_theme_font_size_override("font_size", 16)
	_brief_title_lbl.add_theme_color_override("font_color", COL_GOLD)
	rv.add_child(_brief_title_lbl)

	_brief_sub_lbl = Label.new()
	_brief_sub_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_brief_sub_lbl.add_theme_font_size_override("font_size", 12)
	_brief_sub_lbl.add_theme_color_override("font_color", COL_MUTED)
	rv.add_child(_brief_sub_lbl)

	_brief_goal_lbl = Label.new()
	_brief_goal_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_brief_goal_lbl.add_theme_font_size_override("font_size", 12)
	_brief_goal_lbl.add_theme_color_override("font_color", COL_TEXT)
	rv.add_child(_brief_goal_lbl)

	_brief_res_lbl = Label.new()
	_brief_res_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_brief_res_lbl.add_theme_font_size_override("font_size", 11)
	_brief_res_lbl.add_theme_color_override("font_color", COL_EMERALD)
	rv.add_child(_brief_res_lbl)

	var hsep: HSeparator = HSeparator.new()
	rv.add_child(hsep)

	var qb_hdr: Label = Label.new()
	qb_hdr.text = "БЫСТРЫЙ ТАКТИЧЕСКИЙ 3D-БОЙ (1:1 DEM)"
	qb_hdr.add_theme_font_size_override("font_size", 11)
	qb_hdr.add_theme_color_override("font_color", COL_GOLD)
	rv.add_child(qb_hdr)

	var qb_grid: GridContainer = GridContainer.new()
	qb_grid.columns = 2
	qb_grid.add_theme_constant_override("h_separation", 8)
	qb_grid.add_theme_constant_override("v_separation", 8)
	rv.add_child(qb_grid)

	for qp in [
		["akhulgo", "⚔ Ахульго (1839)"],
		["salty", "💣 Салты (1847)"],
		["ichkeria", "🌲 Ичкерия (1845)"],
		["gunib", "🏔 Гуниб (1859)"],
	]:
		var aid: String = String(qp[0])
		var qbtn: Button = Button.new()
		qbtn.text = String(qp[1])
		qbtn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		qbtn.custom_minimum_size = Vector2(0, 38)
		qbtn.add_theme_font_size_override("font_size", 12)
		_style_btn(qbtn, false, COL_BORDER_GOLD)
		qbtn.pressed.connect(func() -> void: _launch_quick_battle(aid))
		qb_grid.add_child(qbtn)

	var sp_r: Control = Control.new()
	sp_r.size_flags_vertical = Control.SIZE_EXPAND_FILL
	rv.add_child(sp_r)

	var ver_lbl: Label = Label.new()
	ver_lbl.text = "Godot 4.8 Forward+ Metal • Apple Silicon Native Build Ready"
	ver_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	ver_lbl.add_theme_font_size_override("font_size", 10)
	ver_lbl.add_theme_color_override("font_color", COL_MUTED)
	rv.add_child(ver_lbl)

	_build_settings_modal()


func _build_settings_modal() -> void:
	_settings_overlay = ColorRect.new()
	_settings_overlay.name = "SettingsModalOverlay"
	_settings_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_settings_overlay.color = Color(0.02, 0.015, 0.01, 0.72)
	_settings_overlay.visible = false
	add_child(_settings_overlay)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_settings_overlay.add_child(center)

	var modal: PanelContainer = PanelContainer.new()
	modal.custom_minimum_size = Vector2(490, 340)
	modal.add_theme_stylebox_override("panel", _make_box(COL_CARD, COL_GOLD, 12, 18, 2))
	center.add_child(modal)

	var mv: VBoxContainer = VBoxContainer.new()
	mv.add_theme_constant_override("separation", 12)
	modal.add_child(mv)

	var hdr: Label = Label.new()
	hdr.text = "⚙ НАСТРОЙКИ ГРАФИКИ И ЗВУКА"
	hdr.add_theme_font_size_override("font_size", 16)
	hdr.add_theme_color_override("font_color", COL_GOLD)
	mv.add_child(hdr)

	var q_lbl: Label = Label.new()
	q_lbl.text = "Сглаживание и качество рендера (Metal Forward+):"
	q_lbl.add_theme_font_size_override("font_size", 12)
	q_lbl.add_theme_color_override("font_color", COL_TEXT)
	mv.add_child(q_lbl)

	var q_row: HBoxContainer = HBoxContainer.new()
	q_row.add_theme_constant_override("separation", 8)
	mv.add_child(q_row)

	for qp in [["high", "Высокая (4x MSAA)"], ["medium", "Средняя (2x MSAA)"], ["low", "Низкая"]]:
		var qid: String = String(qp[0])
		var qbtn: Button = Button.new()
		qbtn.text = String(qp[1])
		qbtn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		qbtn.add_theme_font_size_override("font_size", 11)
		qbtn.pressed.connect(func() -> void:
			_draft_quality = qid
			_update_quality_buttons()
		)
		_qual_btns[qid] = qbtn
		q_row.add_child(qbtn)

	_vol_lbl = Label.new()
	_vol_lbl.text = "Общая громкость: 85%"
	_vol_lbl.add_theme_font_size_override("font_size", 12)
	_vol_lbl.add_theme_color_override("font_color", COL_TEXT)
	mv.add_child(_vol_lbl)

	_vol_slider = HSlider.new()
	_vol_slider.min_value = 0.0
	_vol_slider.max_value = 100.0
	_vol_slider.step = 5.0
	_vol_slider.value = 85.0
	_vol_slider.value_changed.connect(func(v: float) -> void:
		_vol_lbl.text = "Общая громкость: %d%%" % int(v)
	)
	mv.add_child(_vol_slider)

	_music_check = CheckButton.new()
	_music_check.text = "Музыкальное сопровождение (темы Диван-ханы и боя)"
	_music_check.button_pressed = true
	_music_check.add_theme_font_size_override("font_size", 12)
	mv.add_child(_music_check)

	_fs_check = CheckButton.new()
	_fs_check.text = "Полноэкранный режим"
	_fs_check.button_pressed = false
	_fs_check.add_theme_font_size_override("font_size", 12)
	mv.add_child(_fs_check)

	var sp_m: Control = Control.new()
	sp_m.size_flags_vertical = Control.SIZE_EXPAND_FILL
	mv.add_child(sp_m)

	var btn_row: HBoxContainer = HBoxContainer.new()
	btn_row.add_theme_constant_override("separation", 10)
	mv.add_child(btn_row)

	var save_btn: Button = Button.new()
	save_btn.text = "✓ Сохранить и применить"
	save_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_style_btn(save_btn, true, COL_BORDER_EMERALD)
	save_btn.pressed.connect(_on_save_settings_pressed)
	btn_row.add_child(save_btn)

	var cancel_btn: Button = Button.new()
	cancel_btn.text = "Закрыть"
	_style_btn(cancel_btn, false)
	cancel_btn.pressed.connect(func() -> void: open_settings(false))
	btn_row.add_child(cancel_btn)


func open_settings(show_modal: bool) -> void:
	if show_modal:
		_sync_settings_controls()
	_settings_overlay.visible = show_modal


func _sync_settings_controls() -> void:
	var gs: Node = _gs()
	if gs == null:
		return
	var st: Dictionary = gs.get("settings")
	_draft_quality = String(st.get("graphics_quality", "high"))
	_vol_slider.value = float(st.get("master_volume_pct", 85))
	_vol_lbl.text = "Общая громкость: %d%%" % int(_vol_slider.value)
	_music_check.button_pressed = bool(st.get("music_enabled", true))
	_fs_check.button_pressed = bool(st.get("fullscreen", false))
	_update_quality_buttons()


func _update_quality_buttons() -> void:
	for qid in _qual_btns.keys():
		var btn: Button = _qual_btns[qid]
		_style_btn(btn, String(qid) == _draft_quality)


func _on_save_settings_pressed() -> void:
	var gs: Node = _gs()
	if gs != null:
		gs.call("update_settings", {
			"graphics_quality": _draft_quality,
			"master_volume_pct": int(_vol_slider.value),
			"music_enabled": _music_check.button_pressed,
			"fullscreen": _fs_check.button_pressed,
		})
		var aud: Node = _audio()
		if aud != null and _music_check.button_pressed:
			aud.call("play_music", "score_council", -18.0)
	open_settings(false)


func _refresh_selection() -> void:
	for sid in _scenario_btns.keys():
		var btn: Button = _scenario_btns[sid]
		_style_btn(btn, String(sid) == _selected_scenario_id)

	for did in _diff_btns.keys():
		var dbtn: Button = _diff_btns[did]
		_style_btn(dbtn, String(did) == _selected_difficulty)

	var gs: Node = _gs()
	if gs == null:
		return
	var cd: Dictionary = gs.get("campaign_data")
	var sc_arr: Array = cd.get("scenarios", [])
	for s_var in sc_arr:
		if s_var is Dictionary and String((s_var as Dictionary).get("id", "")) == _selected_scenario_id:
			var sc: Dictionary = s_var
			_brief_title_lbl.text = String(sc.get("yearLabel", ""))
			_brief_sub_lbl.text = String(sc.get("subtitle", ""))
			_brief_goal_lbl.text = "Цель: %s" % String(sc.get("goalDesc", ""))
			var r_var: Variant = sc.get("initialResources", {})
			var r: Dictionary = r_var if r_var is Dictionary else {}
			_brief_res_lbl.text = "Стартовая казна: Порох %d • Провиант %d • Серебро %d₽ • Авт %d%%" % [
				int(r.get("gunpowder", 0)),
				int(r.get("provisions", 0)),
				int(r.get("silver", 0)),
				int(r.get("authority", 0)),
			]
			var art_file: String = String(sc.get("sceneArt", ""))
			var full_art: String = "res://assets/art/%s" % art_file
			if not art_file.is_empty() and ResourceLoader.exists(full_art):
				var res: Resource = load(full_art)
				if res is Texture2D:
					_brief_art_rect.texture = res as Texture2D
			break


func _refresh_continue_button() -> void:
	var slots: Array = SaveSystem.list_slots()
	var auto_turn: int = 0
	var has_auto: bool = false
	for sl_var in slots:
		if sl_var is Dictionary and String((sl_var as Dictionary).get("slotId", "")) == "autosave" and bool((sl_var as Dictionary).get("exists", false)):
			has_auto = true
			auto_turn = int((sl_var as Dictionary).get("turn", 1))
			break
	_continue_btn.disabled = not has_auto
	if has_auto:
		_continue_btn.text = "↻ ПРОДОЛЖИТЬ АВТОСЕЙВ (ХОД %d)" % auto_turn
	else:
		_continue_btn.text = "↻ ПРОДОЛЖИТЬ (нет автосейва)"


func _on_start_campaign_pressed() -> void:
	var gs: Node = _gs()
	if gs != null:
		gs.call("start_new_campaign", _selected_scenario_id, _selected_difficulty)
	var aud: Node = _audio()
	if aud != null:
		aud.call("play_sfx", "seal_1", -5.0)
	get_tree().change_scene_to_file("res://scenes/map/CaucasusTable3D.tscn")


func _on_continue_autosave_pressed() -> void:
	var gs: Node = _gs()
	if gs != null:
		var res: Dictionary = gs.call("load_game", "autosave")
		if bool(res.get("ok", false)):
			get_tree().change_scene_to_file("res://scenes/map/CaucasusTable3D.tscn")


func _launch_quick_battle(arena_id: String) -> void:
	var gs: Node = _gs()
	if gs != null:
		gs.set("active_tactical_arena_id", arena_id)
		gs.set("difficulty", _selected_difficulty)
	var aud: Node = _audio()
	if aud != null:
		aud.call("play_sfx", "blade_1", -5.0)
	get_tree().change_scene_to_file("res://scenes/tactical/TacticalArena3D.tscn")


func _run_qa_stage4_sequence() -> void:
	var out_dir: String = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f"
	for _f in range(10):
		await get_tree().process_frame
	var img1: Image = get_viewport().get_texture().get_image()
	if img1 != null:
		var err1: int = img1.save_png(out_dir.path_join("godot4_stage4_main_menu.png"))
		print("QA_STAGE4_SHOT godot4_stage4_main_menu.png err=", err1)

	open_settings(true)
	for _f2 in range(10):
		await get_tree().process_frame
	var img2: Image = get_viewport().get_texture().get_image()
	if img2 != null:
		var err2: int = img2.save_png(out_dir.path_join("godot4_stage4_settings_modal.png"))
		print("QA_STAGE4_SHOT godot4_stage4_settings_modal.png err=", err2)

	print("QA_STAGE4_DONE")
	get_tree().quit(0)
