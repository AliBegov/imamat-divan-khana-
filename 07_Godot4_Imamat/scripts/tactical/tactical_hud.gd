class_name TacticalHud
extends CanvasLayer

## Tactical 3D Arena HUD for Akhulgo (1839), Salty (1847), Ichkeria Forest (1845), and Upper Gunib (1859).
## Includes arena switcher, wave/force telemetry, 4 deployment stances, 5 hotkeyed battle orders [1-5],
## battle log, and seamless return to CaucasusTable3D.

signal arena_switch_requested(arena_id: String)
signal stance_selected(stance_id: String)
signal order_triggered(order_id: String)
signal camera_preset_requested(preset_id: String)
signal return_to_table_requested(apply_result: bool)
signal restart_battle_requested()

const COL_BG: Color = Color(0.065, 0.052, 0.042, 0.90)
const COL_BG_CARD: Color = Color(0.11, 0.088, 0.068, 0.94)
const COL_BORDER_GOLD: Color = Color(0.76, 0.56, 0.24, 0.78)
const COL_BORDER_CRIMSON: Color = Color(0.86, 0.24, 0.22, 0.90)
const COL_BORDER_EMERALD: Color = Color(0.24, 0.76, 0.44, 0.85)
const COL_GOLD: Color = Color(0.97, 0.81, 0.44)
const COL_TEXT: Color = Color(0.93, 0.90, 0.84)
const COL_MUTED: Color = Color(0.70, 0.66, 0.58)
const COL_CRIMSON: Color = Color(0.96, 0.44, 0.40)
const COL_EMERALD: Color = Color(0.45, 0.92, 0.64)

var fps_label: Label
var _wave_lbl: Label
var _forces_lbl: Label
var _gazyr_lbl: Label
var _stealth_lbl: Label
var _powder_lbl: Label
var _arena_btns: Dictionary = {}

var _arena_title_lbl: Label
var _arena_sub_lbl: Label
var _murid_morale_lbl: Label
var _murid_morale_bar: ProgressBar
var _enemy_resolve_lbl: Label
var _enemy_resolve_bar: ProgressBar
var _spoils_lbl: Label
var _log_vbox: VBoxContainer
var _outcome_box: PanelContainer
var _outcome_lbl: Label

var _stance_btns: Dictionary = {}
var _order_btns: Array[Button] = []
var _current_orders: Array = []


func _ready() -> void:
	layer = 2
	_build_ui()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey:
		var k: InputEventKey = event
		if k.pressed and not k.echo:
			var idx: int = -1
			match k.keycode:
				KEY_1:
					idx = 0
				KEY_2:
					idx = 1
				KEY_3:
					idx = 2
				KEY_4:
					idx = 3
				KEY_5:
					idx = 4
			if idx >= 0 and idx < _current_orders.size():
				var ord_dict: Dictionary = _current_orders[idx]
				order_triggered.emit(String(ord_dict.get("id", "")))
				get_viewport().set_input_as_handled()


func _make_box(bg: Color, border: Color, radius: int = 8, margin: int = 7, border_w: int = 1) -> StyleBoxFlat:
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w)
	sb.set_corner_radius_all(radius)
	sb.set_content_margin_all(margin)
	return sb


func _style_btn(btn: Button, active: bool = false, accent: Color = COL_BORDER_GOLD) -> void:
	var bg: Color = Color(0.24, 0.17, 0.08, 0.96) if active else Color(0.13, 0.10, 0.08, 0.92)
	var border: Color = COL_GOLD if active else accent
	btn.add_theme_stylebox_override("normal", _make_box(bg, border, 6, 5, 1))
	btn.add_theme_stylebox_override("hover", _make_box(bg.lightened(0.12), COL_GOLD, 6, 5, 1))
	btn.add_theme_stylebox_override("pressed", _make_box(bg.darkened(0.12), COL_GOLD, 6, 5, 1))
	btn.add_theme_color_override("font_color", COL_GOLD if active else COL_TEXT)


func _build_ui() -> void:
	_build_top_bar()
	_build_right_panel()
	_build_bottom_dock()


func _build_top_bar() -> void:
	var bar: PanelContainer = PanelContainer.new()
	bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	bar.offset_left = 10.0
	bar.offset_top = 8.0
	bar.offset_right = -10.0
	bar.offset_bottom = 56.0
	bar.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 8, 7, 1))
	add_child(bar)

	var hbox: HBoxContainer = HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 6)
	bar.add_child(hbox)

	var ret_btn: Button = Button.new()
	ret_btn.text = "← 3D-СТОЛ КАВКАЗА"
	ret_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(ret_btn, true)
	ret_btn.pressed.connect(func() -> void: return_to_table_requested.emit(true))
	hbox.add_child(ret_btn)

	for ap in [
		["akhulgo", "Ахульго 1839"],
		["salty", "Салты 1847"],
		["ichkeria", "Ичкерия 1845"],
		["gunib", "Гуниб 1859"],
	]:
		var aid: String = String(ap[0])
		var abtn: Button = Button.new()
		abtn.text = String(ap[1])
		abtn.add_theme_font_size_override("font_size", 11)
		_style_btn(abtn, false)
		abtn.pressed.connect(func() -> void: arena_switch_requested.emit(aid))
		_arena_btns[aid] = abtn
		hbox.add_child(abtn)

	var sep: VSeparator = VSeparator.new()
	hbox.add_child(sep)

	_wave_lbl = _make_top_lbl(hbox, "ВОЛНА 1/4", COL_GOLD)
	_forces_lbl = _make_top_lbl(hbox, "Мюриды: 620 | РИ: 2800", COL_TEXT)
	_gazyr_lbl = _make_top_lbl(hbox, "Газыри: 18/18", COL_EMERALD)
	_stealth_lbl = _make_top_lbl(hbox, "Скрытность: 55%", COL_TEXT)
	_powder_lbl = _make_top_lbl(hbox, "Порох: 28 пуд.", COL_TEXT)

	var spacer: Control = Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hbox.add_child(spacer)

	fps_label = _make_top_lbl(hbox, "60 FPS", COL_EMERALD)


func _make_top_lbl(parent: HBoxContainer, txt: String, col: Color) -> Label:
	var lbl: Label = Label.new()
	lbl.text = txt
	lbl.add_theme_font_size_override("font_size", 11)
	lbl.add_theme_color_override("font_color", col)
	parent.add_child(lbl)
	return lbl


func _build_right_panel() -> void:
	var panel: PanelContainer = PanelContainer.new()
	panel.set_anchors_preset(Control.PRESET_RIGHT_WIDE)
	panel.offset_left = -316.0
	panel.offset_top = 64.0
	panel.offset_right = -10.0
	panel.offset_bottom = -114.0
	panel.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 10, 9, 1))
	add_child(panel)

	var vbox: VBoxContainer = VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 6)
	panel.add_child(vbox)

	_arena_title_lbl = Label.new()
	_arena_title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_arena_title_lbl.add_theme_font_size_override("font_size", 13)
	_arena_title_lbl.add_theme_color_override("font_color", COL_GOLD)
	vbox.add_child(_arena_title_lbl)

	_arena_sub_lbl = Label.new()
	_arena_sub_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_arena_sub_lbl.add_theme_font_size_override("font_size", 10)
	_arena_sub_lbl.add_theme_color_override("font_color", COL_MUTED)
	vbox.add_child(_arena_sub_lbl)

	var bars_card: PanelContainer = PanelContainer.new()
	bars_card.add_theme_stylebox_override("panel", _make_box(COL_BG_CARD, Color(0.4, 0.3, 0.2, 0.7), 6, 6, 1))
	vbox.add_child(bars_card)

	var bv: VBoxContainer = VBoxContainer.new()
	bv.add_theme_constant_override("separation", 3)
	bars_card.add_child(bv)

	_murid_morale_lbl = Label.new()
	_murid_morale_lbl.add_theme_font_size_override("font_size", 11)
	_murid_morale_lbl.add_theme_color_override("font_color", COL_EMERALD)
	bv.add_child(_murid_morale_lbl)

	_murid_morale_bar = ProgressBar.new()
	_murid_morale_bar.max_value = 100.0
	_murid_morale_bar.custom_minimum_size = Vector2(0, 12)
	_murid_morale_bar.show_percentage = false
	bv.add_child(_murid_morale_bar)

	_enemy_resolve_lbl = Label.new()
	_enemy_resolve_lbl.add_theme_font_size_override("font_size", 11)
	_enemy_resolve_lbl.add_theme_color_override("font_color", COL_CRIMSON)
	bv.add_child(_enemy_resolve_lbl)

	_enemy_resolve_bar = ProgressBar.new()
	_enemy_resolve_bar.max_value = 100.0
	_enemy_resolve_bar.custom_minimum_size = Vector2(0, 12)
	_enemy_resolve_bar.show_percentage = false
	bv.add_child(_enemy_resolve_bar)

	_spoils_lbl = Label.new()
	_spoils_lbl.add_theme_font_size_override("font_size", 11)
	_spoils_lbl.add_theme_color_override("font_color", COL_GOLD)
	bv.add_child(_spoils_lbl)

	# Outcome box (hidden while battle ongoing)
	_outcome_box = PanelContainer.new()
	_outcome_box.visible = false
	_outcome_box.add_theme_stylebox_override("panel", _make_box(Color(0.10, 0.22, 0.12, 0.95), COL_BORDER_EMERALD, 6, 7, 2))
	vbox.add_child(_outcome_box)

	var ov: VBoxContainer = VBoxContainer.new()
	ov.add_theme_constant_override("separation", 5)
	_outcome_box.add_child(ov)

	_outcome_lbl = Label.new()
	_outcome_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_outcome_lbl.add_theme_font_size_override("font_size", 12)
	_outcome_lbl.add_theme_color_override("font_color", COL_GOLD)
	ov.add_child(_outcome_lbl)

	var ob_row: HBoxContainer = HBoxContainer.new()
	ob_row.add_theme_constant_override("separation", 6)
	ov.add_child(ob_row)

	var apply_btn: Button = Button.new()
	apply_btn.text = "На 3D-стол"
	apply_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	apply_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(apply_btn, true, COL_BORDER_EMERALD)
	apply_btn.pressed.connect(func() -> void: return_to_table_requested.emit(true))
	ob_row.add_child(apply_btn)

	var retry_btn: Button = Button.new()
	retry_btn.text = "Повторить"
	retry_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	retry_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(retry_btn, false)
	retry_btn.pressed.connect(func() -> void: restart_battle_requested.emit())
	ob_row.add_child(retry_btn)

	var log_hdr: Label = Label.new()
	log_hdr.text = "ХОД СРАЖЕНИЯ"
	log_hdr.add_theme_font_size_override("font_size", 10)
	log_hdr.add_theme_color_override("font_color", COL_MUTED)
	vbox.add_child(log_hdr)

	var scroll: ScrollContainer = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	vbox.add_child(scroll)

	_log_vbox = VBoxContainer.new()
	_log_vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_log_vbox.add_theme_constant_override("separation", 5)
	scroll.add_child(_log_vbox)


func _build_bottom_dock() -> void:
	var dock: PanelContainer = PanelContainer.new()
	dock.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	dock.offset_left = 10.0
	dock.offset_top = -106.0
	dock.offset_right = -10.0
	dock.offset_bottom = -8.0
	dock.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 8, 7, 1))
	add_child(dock)

	var dv: VBoxContainer = VBoxContainer.new()
	dv.add_theme_constant_override("separation", 6)
	dock.add_child(dv)

	# Row 1: Stances + Camera presets
	var row1: HBoxContainer = HBoxContainer.new()
	row1.add_theme_constant_override("separation", 6)
	dv.add_child(row1)

	var st_lbl: Label = Label.new()
	st_lbl.text = "Стойка:"
	st_lbl.add_theme_font_size_override("font_size", 11)
	st_lbl.add_theme_color_override("font_color", COL_MUTED)
	row1.add_child(st_lbl)

	for s_var in TacticalBattleEngine.get_stances():
		if s_var is Dictionary:
			var s: Dictionary = s_var
			var sid: String = String(s["id"])
			var sbtn: Button = Button.new()
			sbtn.text = String(s["shortRu"])
			sbtn.add_theme_font_size_override("font_size", 11)
			_style_btn(sbtn, false)
			sbtn.pressed.connect(func() -> void: stance_selected.emit(sid))
			_stance_btns[sid] = sbtn
			row1.add_child(sbtn)

	var sp: Control = Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row1.add_child(sp)

	for cp in [["overview", "Обзор арены"], ["defenders", "Позиции мюридов"], ["attackers", "Колонны РИ"]]:
		var cid: String = String(cp[0])
		var cbtn: Button = Button.new()
		cbtn.text = String(cp[1])
		cbtn.add_theme_font_size_override("font_size", 10)
		_style_btn(cbtn, false)
		cbtn.pressed.connect(func() -> void: camera_preset_requested.emit(cid))
		row1.add_child(cbtn)

	# Row 2: 5 Arena Orders [1..5]
	var row2: HBoxContainer = HBoxContainer.new()
	row2.add_theme_constant_override("separation", 6)
	dv.add_child(row2)

	for i in range(5):
		var obtn: Button = Button.new()
		obtn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		obtn.add_theme_font_size_override("font_size", 12)
		obtn.text = "[%d] Приказ" % (i + 1)
		_style_btn(obtn, false, COL_BORDER_EMERALD)
		var slot_idx: int = i
		obtn.pressed.connect(func() -> void:
			if slot_idx < _current_orders.size():
				var od: Dictionary = _current_orders[slot_idx]
				order_triggered.emit(String(od.get("id", "")))
		)
		_order_btns.append(obtn)
		row2.add_child(obtn)


func update_state(state: Dictionary, meta: Dictionary) -> void:
	var arena_id: String = String(state.get("arenaId", "akhulgo"))
	for aid in _arena_btns.keys():
		var abtn: Button = _arena_btns[aid]
		_style_btn(abtn, String(aid) == arena_id)

	_arena_title_lbl.text = String(meta.get("titleRu", arena_id))
	_arena_sub_lbl.text = String(meta.get("subtitleRu", ""))

	_wave_lbl.text = "ВОЛНА %d/%d" % [int(state.get("wave", 1)), int(state.get("maxWaves", 4))]
	_forces_lbl.text = "Мюриды: %d | Корпус РИ: %d" % [int(state.get("defenders", 600)), int(state.get("enemyBayonets", 2600))]
	var gazyrs: int = int(state.get("gazyrCharges", 18))
	_gazyr_lbl.text = "Газыри: %d/18%s" % [gazyrs, " (ШАШКИ!)" if gazyrs == 0 else ""]
	_gazyr_lbl.add_theme_color_override("font_color", COL_CRIMSON if gazyrs == 0 else COL_EMERALD)
	_stealth_lbl.text = "Скрытность: %d%%" % int(state.get("stealthPct", 55))
	_powder_lbl.text = "Порох: %d пуд." % int(state.get("powderReserve", 25))

	var m_morale: int = int(state.get("muridMorale", 85))
	var e_res: int = int(state.get("enemyResolve", 80))
	_murid_morale_lbl.text = "Стойкость мюридов: %d%%" % m_morale
	_murid_morale_bar.value = float(m_morale)
	_enemy_resolve_lbl.text = "Боевой дух колонн РИ: %d%%" % e_res
	_enemy_resolve_bar.value = float(e_res)
	_spoils_lbl.text = "Трофеи: +%d пуд. пороха • +%d₽ серебра" % [
		int(state.get("spoilsPowder", 0)),
		int(state.get("spoilsSilver", 0)),
	]

	var cur_stance: String = String(state.get("stanceId", "high_ridge"))
	for sid in _stance_btns.keys():
		var sbtn: Button = _stance_btns[sid]
		_style_btn(sbtn, String(sid) == cur_stance)

	var outcome: String = String(state.get("outcome", "ongoing"))
	if outcome == "victory":
		_outcome_box.visible = true
		_outcome_lbl.text = "ПОБЕДА! Штурмовые колонны отброшены. Трофеи готовы к зачислению на 3D-стол."
	elif outcome == "defeat":
		_outcome_box.visible = true
		_outcome_lbl.text = "ПРОРЫВ ОБОРОНЫ! Мюриды отходят к горным перевалам."
	else:
		_outcome_box.visible = false

	_current_orders = TacticalBattleEngine.get_arena_orders(arena_id)
	var cur_powder: int = int(state.get("powderReserve", 20))
	for i in range(mini(5, _order_btns.size())):
		var obtn: Button = _order_btns[i]
		if i < _current_orders.size():
			var od: Dictionary = _current_orders[i]
			var p_cost: int = int(od.get("powderCost", 0))
			obtn.text = String(od.get("shortRu", ""))
			obtn.tooltip_text = "%s (Порох: %d пуд.)" % [String(od.get("titleRu", "")), p_cost]
			obtn.disabled = (outcome != "ongoing") or (cur_powder < p_cost)
			_style_btn(obtn, false, COL_BORDER_EMERALD)

	# Refresh battle log
	for ch in _log_vbox.get_children():
		ch.queue_free()
	var log_arr: Array = state.get("battleLog", [])
	for entry_var in log_arr:
		if not (entry_var is Dictionary):
			continue
		var entry: Dictionary = entry_var
		var card: PanelContainer = PanelContainer.new()
		card.add_theme_stylebox_override("panel", _make_box(COL_BG_CARD, COL_BORDER_GOLD, 5, 5, 1))
		_log_vbox.add_child(card)
		var cv: VBoxContainer = VBoxContainer.new()
		cv.add_theme_constant_override("separation", 2)
		card.add_child(cv)
		var tl: Label = Label.new()
		tl.text = String(entry.get("title", ""))
		tl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		tl.add_theme_font_size_override("font_size", 11)
		tl.add_theme_color_override("font_color", COL_GOLD)
		cv.add_child(tl)
		var dt: Label = Label.new()
		dt.text = String(entry.get("detail", ""))
		dt.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		dt.add_theme_font_size_override("font_size", 10)
		dt.add_theme_color_override("font_color", COL_TEXT)
		cv.add_child(dt)
