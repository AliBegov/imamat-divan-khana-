class_name DivanKhanaHud
extends CanvasLayer

## Full strategic HUD for Imamat — Divan-Khana (Godot 4.8).
## Top bar, Right Naibate Command Panel with historical portrait & P(exec) preview,
## Bottom-left theater/camera/season bar, and left drawers (Nizams, Chronicle, Saves).

signal camera_preset_requested(preset_key: String)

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
var _turn_label: Label
var _season_pill: Label
var _res_powder_lbl: Label
var _res_prov_lbl: Label
var _res_silver_lbl: Label
var _res_auth_lbl: Label
var _res_stress_lbl: Label
var _res_seals_lbl: Label
var _khalwat_btn: Button
var _end_turn_btn: Button
var _nizams_toggle_btn: Button
var _chronicle_toggle_btn: Button
var _saves_toggle_btn: Button

# Right Naibate Panel
var _portrait_rect: TextureRect
var _naibate_name_lbl: Label
var _naib_name_lbl: Label
var _status_badge_panel: PanelContainer
var _status_badge_lbl: Label
var _stat_garrison_lbl: Label
var _stat_murtazek_lbl: Label
var _stat_powder_lbl: Label
var _stat_traits_lbl: Label
var _pressure_lbl: Label
var _pressure_bar: ProgressBar

var _order_buttons: Dictionary = {}
var _route_mountain_btn: Button
var _route_fast_btn: Button
var _powder_slider: HSlider
var _powder_val_lbl: Label
var _silver_slider: HSlider
var _silver_val_lbl: Label
var _forecast_lbl: Label
var _dispatch_btn: Button
var _feedback_lbl: Label
var _envoys_vbox: VBoxContainer

# Bottom-left bar
var _ai_target_lbl: Label
var _season_buttons: Dictionary = {}

# Left Drawer
var _drawer_panel: PanelContainer
var _drawer_title_lbl: Label
var _drawer_vbox: VBoxContainer
var _active_drawer: String = "none"

# Climax Modal
var _climax_overlay: ColorRect
var _climax_title_lbl: Label
var _climax_body_lbl: Label

var _selected_order_type: String = "raid"
var _selected_route_mode: String = "mountain_trail"
var _camera_presets: Array = []


func _init(p_presets: Array = []) -> void:
	_camera_presets = p_presets


func _gs() -> Node:
	var tree: SceneTree = get_tree()
	if tree == null or tree.root == null:
		return null
	return tree.root.get_node_or_null("GameState")


func _ready() -> void:
	layer = 2
	_build_ui()
	var gs: Node = _gs()
	if gs != null:
		if not gs.state_changed.is_connected(refresh_all):
			gs.state_changed.connect(refresh_all)
		if not gs.climax_triggered.is_connected(_on_climax_triggered):
			gs.climax_triggered.connect(_on_climax_triggered)
	refresh_all()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey:
		var k: InputEventKey = event
		if k.pressed and not k.echo and (k.keycode == KEY_ENTER or k.keycode == KEY_KP_ENTER):
			if _climax_overlay != null and not _climax_overlay.visible:
				_on_end_turn_pressed()
				get_viewport().set_input_as_handled()


func _make_box(bg: Color, border: Color, radius: int = 8, margin: int = 8, border_w: int = 1) -> StyleBoxFlat:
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
	btn.add_theme_stylebox_override("normal", _make_box(bg, border, 6, 6, 1))
	btn.add_theme_stylebox_override("hover", _make_box(bg.lightened(0.12), COL_GOLD, 6, 6, 1))
	btn.add_theme_stylebox_override("pressed", _make_box(bg.darkened(0.12), COL_GOLD, 6, 6, 1))
	btn.add_theme_color_override("font_color", COL_GOLD if active else COL_TEXT)


func _build_ui() -> void:
	_build_top_bar()
	_build_right_panel()
	_build_bottom_bar()
	_build_left_drawer()
	_build_climax_modal()


func _build_top_bar() -> void:
	var bar: PanelContainer = PanelContainer.new()
	bar.name = "TopStrategicBar"
	bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	bar.offset_left = 10.0
	bar.offset_top = 8.0
	bar.offset_right = -10.0
	bar.offset_bottom = 60.0
	bar.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 8, 8, 1))
	add_child(bar)

	var hbox: HBoxContainer = HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 8)
	bar.add_child(hbox)

	var brand: Label = Label.new()
	brand.text = "⚔ ДИВАН-ХАНА"
	brand.add_theme_font_size_override("font_size", 13)
	brand.add_theme_color_override("font_color", COL_GOLD)
	hbox.add_child(brand)

	_turn_label = Label.new()
	_turn_label.text = "ХОД 1 • ИЮНЬ 1845"
	_turn_label.add_theme_font_size_override("font_size", 12)
	_turn_label.add_theme_color_override("font_color", COL_TEXT)
	hbox.add_child(_turn_label)

	_season_pill = Label.new()
	_season_pill.text = "[Лето]"
	_season_pill.add_theme_font_size_override("font_size", 11)
	_season_pill.add_theme_color_override("font_color", Color(0.64, 0.90, 0.66))
	hbox.add_child(_season_pill)

	var sep1: VSeparator = VSeparator.new()
	hbox.add_child(sep1)

	_res_powder_lbl = _make_metric_lbl(hbox, "Порох: 195")
	_res_prov_lbl = _make_metric_lbl(hbox, "Пров: 1420")
	_res_silver_lbl = _make_metric_lbl(hbox, "Сереб: 680₽")
	_res_auth_lbl = _make_metric_lbl(hbox, "Авт: 86%")
	_res_stress_lbl = _make_metric_lbl(hbox, "Стресс: 42%")
	_res_seals_lbl = _make_metric_lbl(hbox, "Печати: 3/3")

	_khalwat_btn = Button.new()
	_khalwat_btn.text = "Хальват"
	_khalwat_btn.tooltip_text = "Ночное уединение Имама: снижает стресс (Зульмат) за 1 печать"
	_khalwat_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(_khalwat_btn, false)
	_khalwat_btn.pressed.connect(_on_khalwat_pressed)
	hbox.add_child(_khalwat_btn)

	var spacer: Control = Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hbox.add_child(spacer)

	var battle3d_btn: Button = Button.new()
	battle3d_btn.text = "⚔ Бой 3D"
	battle3d_btn.tooltip_text = "Перейти на тактическую 3D-арену выбранного сектора"
	battle3d_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(battle3d_btn, true, COL_BORDER_CRIMSON)
	battle3d_btn.pressed.connect(func() -> void:
		var gs: Node = _gs()
		if gs != null:
			var aid: String = String(gs.call("resolve_arena_for_naibate", String(gs.get("selected_naibate_id"))))
			gs.set("active_tactical_arena_id", aid)
		if get_tree() != null:
			get_tree().change_scene_to_file("res://scenes/tactical/TacticalArena3D.tscn")
	)
	hbox.add_child(battle3d_btn)

	_nizams_toggle_btn = Button.new()
	_nizams_toggle_btn.text = "Низамы"
	_nizams_toggle_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(_nizams_toggle_btn, false)
	_nizams_toggle_btn.pressed.connect(func() -> void: toggle_drawer("nizams"))
	hbox.add_child(_nizams_toggle_btn)

	_chronicle_toggle_btn = Button.new()
	_chronicle_toggle_btn.text = "Хроника"
	_chronicle_toggle_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(_chronicle_toggle_btn, false)
	_chronicle_toggle_btn.pressed.connect(func() -> void: toggle_drawer("chronicle"))
	hbox.add_child(_chronicle_toggle_btn)

	_saves_toggle_btn = Button.new()
	_saves_toggle_btn.text = "Сейв"
	_saves_toggle_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(_saves_toggle_btn, false)
	_saves_toggle_btn.pressed.connect(func() -> void: toggle_drawer("save"))
	hbox.add_child(_saves_toggle_btn)

	var menu_btn: Button = Button.new()
	menu_btn.text = "☰ Меню"
	menu_btn.tooltip_text = "Сохранить автосейв и выйти в главное меню"
	menu_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(menu_btn, false)
	menu_btn.pressed.connect(func() -> void:
		var gs: Node = _gs()
		if gs != null:
			gs.call("save_game", "autosave")
		if get_tree() != null:
			get_tree().change_scene_to_file("res://scenes/ui/MainMenu.tscn")
	)
	hbox.add_child(menu_btn)

	_end_turn_btn = Button.new()
	_end_turn_btn.text = "ЗАВЕРШИТЬ ХОД ▸"
	_end_turn_btn.add_theme_font_size_override("font_size", 12)
	_end_turn_btn.add_theme_stylebox_override("normal", _make_box(Color(0.55, 0.36, 0.11, 0.96), COL_GOLD, 6, 7, 2))
	_end_turn_btn.add_theme_stylebox_override("hover", _make_box(Color(0.68, 0.46, 0.14, 0.98), COL_GOLD, 6, 7, 2))
	_end_turn_btn.add_theme_color_override("font_color", Color(1.0, 0.95, 0.80))
	_end_turn_btn.pressed.connect(_on_end_turn_pressed)
	hbox.add_child(_end_turn_btn)


func _make_metric_lbl(parent: HBoxContainer, initial: String) -> Label:
	var lbl: Label = Label.new()
	lbl.text = initial
	lbl.add_theme_font_size_override("font_size", 11)
	lbl.add_theme_color_override("font_color", COL_TEXT)
	parent.add_child(lbl)
	return lbl


func _build_right_panel() -> void:
	var panel: PanelContainer = PanelContainer.new()
	panel.name = "CommandRightPanel"
	panel.set_anchors_preset(Control.PRESET_RIGHT_WIDE)
	panel.offset_left = -346.0
	panel.offset_top = 68.0
	panel.offset_right = -10.0
	panel.offset_bottom = -10.0
	panel.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 10, 10, 1))
	add_child(panel)

	var scroll: ScrollContainer = ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	panel.add_child(scroll)

	var vbox: VBoxContainer = VBoxContainer.new()
	vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vbox.add_theme_constant_override("separation", 8)
	scroll.add_child(vbox)

	# Portrait + Naib Header
	var header_hbox: HBoxContainer = HBoxContainer.new()
	header_hbox.add_theme_constant_override("separation", 10)
	vbox.add_child(header_hbox)

	var portrait_frame: PanelContainer = PanelContainer.new()
	portrait_frame.custom_minimum_size = Vector2(74, 74)
	portrait_frame.add_theme_stylebox_override("panel", _make_box(Color(0.04, 0.03, 0.02, 1.0), COL_BORDER_GOLD, 6, 2, 1))
	header_hbox.add_child(portrait_frame)

	_portrait_rect = TextureRect.new()
	_portrait_rect.custom_minimum_size = Vector2(68, 68)
	_portrait_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_portrait_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	portrait_frame.add_child(_portrait_rect)

	var title_vbox: VBoxContainer = VBoxContainer.new()
	title_vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_vbox.add_theme_constant_override("separation", 3)
	header_hbox.add_child(title_vbox)

	_naibate_name_lbl = Label.new()
	_naibate_name_lbl.text = "Авария и Хунзах"
	_naibate_name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_naibate_name_lbl.add_theme_font_size_override("font_size", 14)
	_naibate_name_lbl.add_theme_color_override("font_color", COL_GOLD)
	title_vbox.add_child(_naibate_name_lbl)

	_naib_name_lbl = Label.new()
	_naib_name_lbl.text = "Хаджи-Мурат Хунзахский"
	_naib_name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_naib_name_lbl.add_theme_font_size_override("font_size", 11)
	_naib_name_lbl.add_theme_color_override("font_color", COL_MUTED)
	title_vbox.add_child(_naib_name_lbl)

	_status_badge_panel = PanelContainer.new()
	_status_badge_panel.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	_status_badge_panel.add_theme_stylebox_override("panel", _make_box(Color(0.08, 0.24, 0.14, 0.9), COL_BORDER_EMERALD, 4, 3, 1))
	title_vbox.add_child(_status_badge_panel)

	_status_badge_lbl = Label.new()
	_status_badge_lbl.text = "УДЕРЖИВАЕТСЯ"
	_status_badge_lbl.add_theme_font_size_override("font_size", 10)
	_status_badge_lbl.add_theme_color_override("font_color", COL_EMERALD)
	_status_badge_panel.add_child(_status_badge_lbl)

	# Naibate stats card
	var stats_card: PanelContainer = PanelContainer.new()
	stats_card.add_theme_stylebox_override("panel", _make_box(COL_BG_CARD, Color(0.35, 0.28, 0.18, 0.7), 6, 7, 1))
	vbox.add_child(stats_card)

	var stats_vbox: VBoxContainer = VBoxContainer.new()
	stats_vbox.add_theme_constant_override("separation", 4)
	stats_card.add_child(stats_vbox)

	var stats_grid: GridContainer = GridContainer.new()
	stats_grid.columns = 2
	stats_grid.add_theme_constant_override("h_separation", 10)
	stats_grid.add_theme_constant_override("v_separation", 2)
	stats_vbox.add_child(stats_grid)

	_stat_garrison_lbl = _make_grid_stat(stats_grid, "Гарнизон: 1450")
	_stat_murtazek_lbl = _make_grid_stat(stats_grid, "Муртазеки: 480")
	_stat_powder_lbl = _make_grid_stat(stats_grid, "Порох аула: 42 пуд.")
	_stat_traits_lbl = _make_grid_stat(stats_grid, "Иман 74 | Горд 94")

	_pressure_lbl = Label.new()
	_pressure_lbl.text = "Нажим Кавказского корпуса: 58%"
	_pressure_lbl.add_theme_font_size_override("font_size", 11)
	_pressure_lbl.add_theme_color_override("font_color", COL_TEXT)
	stats_vbox.add_child(_pressure_lbl)

	_pressure_bar = ProgressBar.new()
	_pressure_bar.min_value = 0.0
	_pressure_bar.max_value = 100.0
	_pressure_bar.value = 58.0
	_pressure_bar.custom_minimum_size = Vector2(0, 14)
	_pressure_bar.show_percentage = false
	stats_vbox.add_child(_pressure_bar)

	# Orders Header
	var ord_hdr: Label = Label.new()
	ord_hdr.text = "ПРИКАЗ ДИВАН-ХАНЫ НАИБУ"
	ord_hdr.add_theme_font_size_override("font_size", 11)
	ord_hdr.add_theme_color_override("font_color", COL_GOLD)
	vbox.add_child(ord_hdr)

	var ord_grid: GridContainer = GridContainer.new()
	ord_grid.columns = 2
	ord_grid.add_theme_constant_override("h_separation", 6)
	ord_grid.add_theme_constant_override("v_separation", 6)
	vbox.add_child(ord_grid)

	var order_defs: Array = [
		["raid", "⚔ Ночной набег"],
		["fortify", "🛡 Укрепить аул"],
		["zakat", "💰 Сбор зейката"],
		["mobilize", "🐎 Мобилизация"],
	]
	for od in order_defs:
		var oid: String = String(od[0])
		var obtn: Button = Button.new()
		obtn.text = String(od[1])
		obtn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		obtn.add_theme_font_size_override("font_size", 11)
		obtn.pressed.connect(func() -> void:
			_selected_order_type = oid
			_update_order_controls()
		)
		_order_buttons[oid] = obtn
		ord_grid.add_child(obtn)

	# Route toggle
	var route_hbox: HBoxContainer = HBoxContainer.new()
	route_hbox.add_theme_constant_override("separation", 6)
	vbox.add_child(route_hbox)

	_route_mountain_btn = Button.new()
	_route_mountain_btn.text = "🏔 Горная тропа"
	_route_mountain_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_route_mountain_btn.add_theme_font_size_override("font_size", 11)
	_route_mountain_btn.pressed.connect(func() -> void:
		_selected_route_mode = "mountain_trail"
		_update_order_controls()
	)
	route_hbox.add_child(_route_mountain_btn)

	_route_fast_btn = Button.new()
	_route_fast_btn.text = "⚡ Быстрый тракт"
	_route_fast_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_route_fast_btn.add_theme_font_size_override("font_size", 11)
	_route_fast_btn.pressed.connect(func() -> void:
		_selected_route_mode = "fast_road"
		_update_order_controls()
	)
	route_hbox.add_child(_route_fast_btn)

	# Powder & Silver Sliders
	var p_row: HBoxContainer = HBoxContainer.new()
	vbox.add_child(p_row)
	_powder_val_lbl = Label.new()
	_powder_val_lbl.text = "Порох гонцу: 15 пуд."
	_powder_val_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_powder_val_lbl.add_theme_font_size_override("font_size", 11)
	_powder_val_lbl.add_theme_color_override("font_color", COL_TEXT)
	p_row.add_child(_powder_val_lbl)

	_powder_slider = HSlider.new()
	_powder_slider.min_value = 0.0
	_powder_slider.max_value = 40.0
	_powder_slider.step = 5.0
	_powder_slider.value = 15.0
	_powder_slider.value_changed.connect(func(_v: float) -> void: _update_order_controls())
	vbox.add_child(_powder_slider)

	var s_row: HBoxContainer = HBoxContainer.new()
	vbox.add_child(s_row)
	_silver_val_lbl = Label.new()
	_silver_val_lbl.text = "Жалование серебром: 30₽"
	_silver_val_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_silver_val_lbl.add_theme_font_size_override("font_size", 11)
	_silver_val_lbl.add_theme_color_override("font_color", COL_TEXT)
	s_row.add_child(_silver_val_lbl)

	_silver_slider = HSlider.new()
	_silver_slider.min_value = 0.0
	_silver_slider.max_value = 120.0
	_silver_slider.step = 10.0
	_silver_slider.value = 30.0
	_silver_slider.value_changed.connect(func(_v: float) -> void: _update_order_controls())
	vbox.add_child(_silver_slider)

	# Probability Forecast Box
	var fcast_card: PanelContainer = PanelContainer.new()
	fcast_card.add_theme_stylebox_override("panel", _make_box(Color(0.08, 0.07, 0.05, 0.95), Color(0.55, 0.42, 0.20, 0.8), 6, 7, 1))
	vbox.add_child(fcast_card)

	_forecast_lbl = Label.new()
	_forecast_lbl.text = "P(exec): 84% • Риск перехвата: 7% • Срок: 2 ход."
	_forecast_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_forecast_lbl.add_theme_font_size_override("font_size", 11)
	_forecast_lbl.add_theme_color_override("font_color", COL_GOLD)
	fcast_card.add_child(_forecast_lbl)

	_dispatch_btn = Button.new()
	_dispatch_btn.text = "ОТПРАВИТЬ ГОНЦА (1 печать)"
	_dispatch_btn.add_theme_font_size_override("font_size", 12)
	_dispatch_btn.add_theme_stylebox_override("normal", _make_box(Color(0.14, 0.34, 0.20, 0.95), COL_BORDER_EMERALD, 6, 8, 1))
	_dispatch_btn.add_theme_stylebox_override("hover", _make_box(Color(0.18, 0.44, 0.25, 0.98), COL_EMERALD, 6, 8, 1))
	_dispatch_btn.add_theme_color_override("font_color", Color(0.92, 0.99, 0.94))
	_dispatch_btn.pressed.connect(_on_dispatch_pressed)
	vbox.add_child(_dispatch_btn)

	_feedback_lbl = Label.new()
	_feedback_lbl.text = ""
	_feedback_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_feedback_lbl.add_theme_font_size_override("font_size", 11)
	_feedback_lbl.add_theme_color_override("font_color", COL_EMERALD)
	vbox.add_child(_feedback_lbl)

	var env_hdr: Label = Label.new()
	env_hdr.text = "ГОНЦЫ В ПУТИ"
	env_hdr.add_theme_font_size_override("font_size", 10)
	env_hdr.add_theme_color_override("font_color", COL_MUTED)
	vbox.add_child(env_hdr)

	_envoys_vbox = VBoxContainer.new()
	_envoys_vbox.add_theme_constant_override("separation", 3)
	vbox.add_child(_envoys_vbox)


func _make_grid_stat(grid: GridContainer, txt: String) -> Label:
	var lbl: Label = Label.new()
	lbl.text = txt
	lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lbl.add_theme_font_size_override("font_size", 11)
	lbl.add_theme_color_override("font_color", COL_TEXT)
	grid.add_child(lbl)
	return lbl


func _build_bottom_bar() -> void:
	var bar: PanelContainer = PanelContainer.new()
	bar.name = "BottomTheaterBar"
	bar.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	bar.offset_left = 10.0
	bar.offset_top = -52.0
	bar.offset_right = 880.0
	bar.offset_bottom = -10.0
	bar.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_BORDER_GOLD, 8, 6, 1))
	add_child(bar)

	var hbox: HBoxContainer = HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 6)
	bar.add_child(hbox)

	_ai_target_lbl = Label.new()
	_ai_target_lbl.text = "⚔ Воронцов → Цель"
	_ai_target_lbl.add_theme_font_size_override("font_size", 11)
	_ai_target_lbl.add_theme_color_override("font_color", COL_CRIMSON)
	hbox.add_child(_ai_target_lbl)

	var sep: VSeparator = VSeparator.new()
	hbox.add_child(sep)

	for item in _camera_presets:
		if item is Dictionary:
			var p: Dictionary = item
			var key: String = String(p.get("key", ""))
			var pbtn: Button = Button.new()
			pbtn.text = String(p.get("label", key))
			pbtn.add_theme_font_size_override("font_size", 10)
			_style_btn(pbtn, false)
			pbtn.pressed.connect(func() -> void: camera_preset_requested.emit(key))
			hbox.add_child(pbtn)

	var sep2: VSeparator = VSeparator.new()
	hbox.add_child(sep2)

	for sp in [["spring", "Весна"], ["summer", "Лето"], ["autumn", "Осень"], ["winter", "Зима"]]:
		var skey: String = String(sp[0])
		var sbtn: Button = Button.new()
		sbtn.text = String(sp[1])
		sbtn.add_theme_font_size_override("font_size", 10)
		sbtn.pressed.connect(func() -> void:
			var gs: Node = _gs()
			if gs != null:
				gs.call("set_season_phase", skey)
		)
		_season_buttons[skey] = sbtn
		hbox.add_child(sbtn)

	fps_label = Label.new()
	fps_label.text = "60 FPS"
	fps_label.add_theme_font_size_override("font_size", 10)
	fps_label.add_theme_color_override("font_color", COL_EMERALD)
	hbox.add_child(fps_label)


func _build_left_drawer() -> void:
	_drawer_panel = PanelContainer.new()
	_drawer_panel.name = "LeftDrawerPanel"
	_drawer_panel.set_anchors_preset(Control.PRESET_LEFT_WIDE)
	_drawer_panel.offset_left = 10.0
	_drawer_panel.offset_top = 68.0
	_drawer_panel.offset_right = 510.0
	_drawer_panel.offset_bottom = -60.0
	_drawer_panel.visible = false
	_drawer_panel.add_theme_stylebox_override("panel", _make_box(Color(0.06, 0.048, 0.038, 0.94), COL_BORDER_GOLD, 10, 10, 1))
	add_child(_drawer_panel)

	var outer: VBoxContainer = VBoxContainer.new()
	outer.add_theme_constant_override("separation", 8)
	_drawer_panel.add_child(outer)

	var top_row: HBoxContainer = HBoxContainer.new()
	outer.add_child(top_row)

	_drawer_title_lbl = Label.new()
	_drawer_title_lbl.text = "КОДЕКС НИЗАМОВ"
	_drawer_title_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_drawer_title_lbl.add_theme_font_size_override("font_size", 14)
	_drawer_title_lbl.add_theme_color_override("font_color", COL_GOLD)
	top_row.add_child(_drawer_title_lbl)

	var close_btn: Button = Button.new()
	close_btn.text = "✕ Закрыть"
	close_btn.add_theme_font_size_override("font_size", 11)
	_style_btn(close_btn, false)
	close_btn.pressed.connect(func() -> void: open_drawer("none"))
	top_row.add_child(close_btn)

	var scroll: ScrollContainer = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	outer.add_child(scroll)

	_drawer_vbox = VBoxContainer.new()
	_drawer_vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_drawer_vbox.add_theme_constant_override("separation", 8)
	scroll.add_child(_drawer_vbox)


func _build_climax_modal() -> void:
	_climax_overlay = ColorRect.new()
	_climax_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_climax_overlay.color = Color(0.02, 0.015, 0.01, 0.72)
	_climax_overlay.visible = false
	add_child(_climax_overlay)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_climax_overlay.add_child(center)

	var modal: PanelContainer = PanelContainer.new()
	modal.custom_minimum_size = Vector2(540, 260)
	modal.add_theme_stylebox_override("panel", _make_box(COL_BG, COL_GOLD, 12, 18, 2))
	center.add_child(modal)

	var mv: VBoxContainer = VBoxContainer.new()
	mv.add_theme_constant_override("separation", 12)
	modal.add_child(mv)

	_climax_title_lbl = Label.new()
	_climax_title_lbl.text = "Кульминация кампании"
	_climax_title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_climax_title_lbl.add_theme_font_size_override("font_size", 18)
	_climax_title_lbl.add_theme_color_override("font_color", COL_GOLD)
	mv.add_child(_climax_title_lbl)

	_climax_body_lbl = Label.new()
	_climax_body_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_climax_body_lbl.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_climax_body_lbl.add_theme_font_size_override("font_size", 13)
	_climax_body_lbl.add_theme_color_override("font_color", COL_TEXT)
	mv.add_child(_climax_body_lbl)

	var btn_row: HBoxContainer = HBoxContainer.new()
	btn_row.add_theme_constant_override("separation", 10)
	mv.add_child(btn_row)

	var cont_btn: Button = Button.new()
	cont_btn.text = "Продолжить кампанию"
	_style_btn(cont_btn, true)
	cont_btn.pressed.connect(func() -> void:
		_climax_overlay.visible = false
		var gs: Node = _gs()
		if gs != null:
			gs.call("dismiss_climax")
	)
	btn_row.add_child(cont_btn)

	var restart_btn: Button = Button.new()
	restart_btn.text = "Начать заново (1845 г.)"
	_style_btn(restart_btn, false)
	restart_btn.pressed.connect(func() -> void:
		_climax_overlay.visible = false
		var gs: Node = _gs()
		if gs != null:
			gs.call("start_new_campaign", "camp_1845", String(gs.get("difficulty")))
	)
	btn_row.add_child(restart_btn)


func is_drawer_open() -> bool:
	return _drawer_panel != null and _drawer_panel.visible


func toggle_drawer(drawer_name: String) -> void:
	if _active_drawer == drawer_name:
		open_drawer("none")
	else:
		open_drawer(drawer_name)


func open_drawer(drawer_name: String) -> void:
	_active_drawer = drawer_name
	_drawer_panel.visible = drawer_name != "none"
	_style_btn(_nizams_toggle_btn, _active_drawer == "nizams")
	_style_btn(_chronicle_toggle_btn, _active_drawer == "chronicle")
	_style_btn(_saves_toggle_btn, _active_drawer == "save")
	if _drawer_panel.visible:
		_rebuild_drawer_contents()


func refresh_all() -> void:
	var gs: Node = _gs()
	if gs == null:
		return

	var res: Dictionary = gs.get("resources")
	var quota: Dictionary = gs.get("action_quota")
	var last_st: Dictionary = gs.get("last_stress")
	var stress: int = int(last_st.get("totalStress", 35))
	var is_zulmat: bool = bool(last_st.get("isZulmat", false))

	var short_month: String = String(gs.get("month_label")).split(" (")[0]
	var cur_turn: int = int(gs.get("turn"))
	var cur_season: String = String(gs.get("season_phase"))
	_turn_label.text = "ХОД %d • %s" % [cur_turn, short_month]
	_season_pill.text = "[%s]" % TurnEngine.get_season_label_ru(cur_season)

	_res_powder_lbl.text = "Порох: %d" % int(res.get("gunpowder", 0))
	_res_prov_lbl.text = "Пров: %d" % int(res.get("provisions", 0))
	_res_silver_lbl.text = "Сереб: %d₽" % int(res.get("silver", 0))
	_res_auth_lbl.text = "Авт: %d%%" % int(res.get("authority", 0))
	_res_stress_lbl.text = "Стресс: %d%%%s" % [stress, " (ЗУЛЬМАТ)" if is_zulmat else ""]
	_res_stress_lbl.add_theme_color_override("font_color", COL_CRIMSON if stress >= 75 else COL_TEXT)
	_res_seals_lbl.text = "Печати: %d/%d" % [int(quota.get("sealsRemaining", 0)), int(quota.get("maxSeals", 3))]
	_khalwat_btn.disabled = int(quota.get("sealsRemaining", 0)) <= 0 or int(quota.get("khalwatUsed", 0)) >= 1

	# Selected Naibate
	var n: Dictionary = gs.call("get_selected_naibate")
	if not n.is_empty():
		var nid: String = String(n.get("id", "khunzakh"))
		var tex: Texture2D = gs.call("get_portrait_texture", nid)
		if tex != null:
			_portrait_rect.texture = tex
		_naibate_name_lbl.text = String(n.get("name", ""))
		_naib_name_lbl.text = String(n.get("naibName", ""))
		var siege: bool = bool(n.get("underSiege", false))
		_status_badge_lbl.text = "ОСАДА! (%d ход.)" % int(n.get("siegeTurns", 1)) if siege else "УДЕРЖИВАЕТСЯ"
		_status_badge_lbl.add_theme_color_override("font_color", COL_CRIMSON if siege else COL_EMERALD)
		_status_badge_panel.add_theme_stylebox_override(
			"panel",
			_make_box(Color(0.28, 0.07, 0.07, 0.92) if siege else Color(0.08, 0.24, 0.14, 0.9), COL_BORDER_CRIMSON if siege else COL_BORDER_EMERALD, 4, 3, 1)
		)

		_stat_garrison_lbl.text = "Гарнизон: %d" % int(n.get("garrison", 0))
		_stat_murtazek_lbl.text = "Муртазеки: %d" % int(n.get("murtazeks", 0))
		_stat_powder_lbl.text = "Порох аула: %d пуд." % int(n.get("gunpowder", 0))
		var tr_var: Variant = n.get("traits", {})
		var tr: Dictionary = tr_var if tr_var is Dictionary else {}
		_stat_traits_lbl.text = "Иман %d | Горд %d" % [int(tr.get("iman", 0)), int(tr.get("pride", 0))]

		var press: float = float(n.get("imperialPressure", 50.0))
		_pressure_lbl.text = "Нажим Кавказского корпуса: %d%%" % int(round(press))
		_pressure_bar.value = press

	# AI Target readout
	var gen: Dictionary = gs.call("get_active_general")
	var imp_ai: Dictionary = gs.get("imperial_ai")
	var target_id: String = String(imp_ai.get("targetNaibateId", ""))
	var t_naib: Dictionary = gs.call("get_naibate_by_id", target_id)
	var t_name: String = String(t_naib.get("name", target_id))
	var gen_short: String = String(gen.get("shortLabelRu", "Штаб РИ"))
	var t_strike: int = int(imp_ai.get("turnsUntilStrike", 1))
	_ai_target_lbl.text = "⚔ %s → %s (%d ход.)" % [gen_short, t_name, t_strike]

	for sk in _season_buttons.keys():
		var sb: Button = _season_buttons[sk]
		_style_btn(sb, String(sk) == cur_season)

	_update_order_controls()
	_rebuild_envoys_list()
	if _drawer_panel.visible:
		_rebuild_drawer_contents()


func _update_order_controls() -> void:
	for oid in _order_buttons.keys():
		var btn: Button = _order_buttons[oid]
		_style_btn(btn, String(oid) == _selected_order_type)

	_style_btn(_route_mountain_btn, _selected_route_mode == "mountain_trail")
	_style_btn(_route_fast_btn, _selected_route_mode == "fast_road")

	var pow_amt: int = int(_powder_slider.value)
	var sil_amt: int = int(_silver_slider.value)
	_powder_val_lbl.text = "Порох гонцу: %d пуд." % pow_amt
	_silver_val_lbl.text = "Жалование серебром: %d₽" % sil_amt

	var gs: Node = _gs()
	if gs != null:
		var sel_id: String = String(gs.get("selected_naibate_id"))
		var preview: Dictionary = gs.call("get_order_preview", sel_id, _selected_order_type, pow_amt, sil_amt, _selected_route_mode)
		_forecast_lbl.text = "Исполнение P(exec): %d%%  |  Перехват: %d%%\nСрок: %d ход.  •  Бонус снабжения: +%s%%" % [
			int(preview.get("chance", 75)),
			int(preview.get("interceptRisk", 10)),
			int(preview.get("estimatedTravelTurns", 1)),
			str(preview.get("supplyBonus", 0)),
		]
		var quota: Dictionary = gs.get("action_quota")
		var seals: int = int(quota.get("sealsRemaining", 0))
		var envoys_sent: int = int(quota.get("envoysSent", 0))
		var max_env: int = int(quota.get("maxEnvoysPerTurn", 2))
		_dispatch_btn.disabled = seals <= 0 or envoys_sent >= max_env


func _rebuild_envoys_list() -> void:
	for ch in _envoys_vbox.get_children():
		ch.queue_free()
	var gs: Node = _gs()
	if gs == null:
		return
	var envoys: Array = gs.get("active_envoys")
	if envoys.is_empty():
		var empty_l: Label = Label.new()
		empty_l.text = "Нет активных гонцов в пути."
		empty_l.add_theme_font_size_override("font_size", 11)
		empty_l.add_theme_color_override("font_color", COL_MUTED)
		_envoys_vbox.add_child(empty_l)
		return
	for e_var in envoys:
		if not (e_var is Dictionary):
			continue
		var env: Dictionary = e_var
		var row: Label = Label.new()
		row.text = "• %s → %s (%d ход., P=%d%%)" % [
			String(env.get("targetName", "")),
			String(env.get("orderType", "")),
			int(env.get("turnsLeft", 1)),
			int(env.get("execChance", 80)),
		]
		row.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		row.add_theme_font_size_override("font_size", 11)
		row.add_theme_color_override("font_color", COL_EMERALD)
		_envoys_vbox.add_child(row)


func _rebuild_drawer_contents() -> void:
	for ch in _drawer_vbox.get_children():
		ch.queue_free()
	var gs: Node = _gs()
	if gs == null:
		return

	if _active_drawer == "nizams":
		_drawer_title_lbl.text = "КОДЕКС НИЗАМОВ ИМАМА ШАМИЛЯ"
		var cur_turn: int = int(gs.get("turn"))
		var quota: Dictionary = gs.get("action_quota")
		var nizams_arr: Array = gs.get("nizams")
		for n_var in nizams_arr:
			if not (n_var is Dictionary):
				continue
			var niz: Dictionary = n_var
			var enacted: bool = bool(niz.get("enacted", false))
			var unlock_t: int = int(niz.get("unlockTurn", 1))
			var card: PanelContainer = PanelContainer.new()
			card.add_theme_stylebox_override("panel", _make_box(COL_BG_CARD, COL_BORDER_EMERALD if enacted else COL_BORDER_GOLD, 6, 8, 1))
			_drawer_vbox.add_child(card)

			var cv: VBoxContainer = VBoxContainer.new()
			cv.add_theme_constant_override("separation", 4)
			card.add_child(cv)

			var tier_lbl: Label = Label.new()
			tier_lbl.text = String(niz.get("tierBadgeRu", ""))
			tier_lbl.add_theme_font_size_override("font_size", 10)
			tier_lbl.add_theme_color_override("font_color", COL_MUTED)
			cv.add_child(tier_lbl)

			var title_lbl: Label = Label.new()
			title_lbl.text = String(niz.get("title", ""))
			title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			title_lbl.add_theme_font_size_override("font_size", 12)
			title_lbl.add_theme_color_override("font_color", COL_GOLD)
			cv.add_child(title_lbl)

			var eff_lbl: Label = Label.new()
			eff_lbl.text = String(niz.get("effectsSummary", ""))
			eff_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			eff_lbl.add_theme_font_size_override("font_size", 11)
			eff_lbl.add_theme_color_override("font_color", COL_EMERALD if enacted else COL_TEXT)
			cv.add_child(eff_lbl)

			var foot: HBoxContainer = HBoxContainer.new()
			cv.add_child(foot)
			var cost_lbl: Label = Label.new()
			cost_lbl.text = "Цена: Авт %d • Серебро %d₽" % [int(niz.get("costAuthority", 10)), int(niz.get("costSilver", 50))]
			cost_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			cost_lbl.add_theme_font_size_override("font_size", 10)
			cost_lbl.add_theme_color_override("font_color", COL_MUTED)
			foot.add_child(cost_lbl)

			var nid: String = String(niz.get("id", ""))
			var btn: Button = Button.new()
			if enacted:
				btn.text = "✓ Принят"
				btn.disabled = true
				_style_btn(btn, true, COL_BORDER_EMERALD)
			elif cur_turn < unlock_t:
				btn.text = "Ход %d+" % unlock_t
				btn.disabled = true
				_style_btn(btn, false)
			else:
				btn.text = "Принять Низам"
				btn.disabled = int(quota.get("sealsRemaining", 0)) <= 0 or int(quota.get("nizamsEnacted", 0)) >= 1
				_style_btn(btn, false)
				btn.pressed.connect(func() -> void:
					var cur_gs: Node = _gs()
					if cur_gs == null:
						return
					var res: Dictionary = cur_gs.call("enact_nizam", nid)
					if not bool(res.get("ok", false)):
						_feedback_lbl.text = String(res.get("errorRu", ""))
						_feedback_lbl.add_theme_color_override("font_color", COL_CRIMSON)
					else:
						_feedback_lbl.text = "Низам провозглашён!"
						_feedback_lbl.add_theme_color_override("font_color", COL_EMERALD)
				)
			btn.add_theme_font_size_override("font_size", 11)
			foot.add_child(btn)

	elif _active_drawer == "chronicle":
		_drawer_title_lbl.text = "ХРОНИКА ДИВАН-ХАНЫ"
		var chron_arr: Array = gs.get("chronicle")
		for c_var in chron_arr:
			if not (c_var is Dictionary):
				continue
			var entry: Dictionary = c_var
			var cat: String = String(entry.get("category", "turn"))
			var border: Color = COL_BORDER_CRIMSON if cat == "battle" else (COL_BORDER_EMERALD if cat == "nizam" else COL_BORDER_GOLD)
			var card: PanelContainer = PanelContainer.new()
			card.add_theme_stylebox_override("panel", _make_box(COL_BG_CARD, border, 6, 8, 1))
			_drawer_vbox.add_child(card)

			var cv: VBoxContainer = VBoxContainer.new()
			cv.add_theme_constant_override("separation", 3)
			card.add_child(cv)

			var meta: Label = Label.new()
			meta.text = "Ход %d • %s" % [int(entry.get("turn", 1)), String(entry.get("sender", ""))]
			meta.add_theme_font_size_override("font_size", 10)
			meta.add_theme_color_override("font_color", COL_MUTED)
			cv.add_child(meta)

			var ttl: Label = Label.new()
			ttl.text = String(entry.get("title", ""))
			ttl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			ttl.add_theme_font_size_override("font_size", 12)
			ttl.add_theme_color_override("font_color", COL_GOLD)
			cv.add_child(ttl)

			var txt: Label = Label.new()
			txt.text = String(entry.get("text", ""))
			txt.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			txt.add_theme_font_size_override("font_size", 11)
			txt.add_theme_color_override("font_color", COL_TEXT)
			cv.add_child(txt)

	elif _active_drawer == "save":
		_drawer_title_lbl.text = "АРХИВ СОХРАНЕНИЙ (.imamat-save v2)"
		var slots: Array = SaveSystem.list_slots()
		for sl_var in slots:
			if not (sl_var is Dictionary):
				continue
			var sl: Dictionary = sl_var
			var sid: String = String(sl.get("slotId", "1"))
			var exists: bool = bool(sl.get("exists", false))
			var label_ru: String = "Автосохранение" if sid == "autosave" else "Слот %s" % sid
			var card: PanelContainer = PanelContainer.new()
			card.add_theme_stylebox_override("panel", _make_box(COL_BG_CARD, COL_BORDER_GOLD, 6, 8, 1))
			_drawer_vbox.add_child(card)

			var row: HBoxContainer = HBoxContainer.new()
			row.add_theme_constant_override("separation", 6)
			card.add_child(row)

			var info: Label = Label.new()
			info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			if exists:
				info.text = "%s — Ход %d (%s)" % [label_ru, int(sl.get("turn", 1)), String(sl.get("savedAt", ""))]
			else:
				info.text = "%s — пусто" % label_ru
			info.add_theme_font_size_override("font_size", 12)
			info.add_theme_color_override("font_color", COL_TEXT if exists else COL_MUTED)
			row.add_child(info)

			var sbtn: Button = Button.new()
			sbtn.text = "Сохранить"
			sbtn.add_theme_font_size_override("font_size", 11)
			_style_btn(sbtn, false)
			sbtn.pressed.connect(func() -> void:
				var cur_gs: Node = _gs()
				if cur_gs == null:
					return
				var res: Dictionary = cur_gs.call("save_game", sid)
				_feedback_lbl.text = "Сохранено в %s" % label_ru if bool(res.get("ok", false)) else String(res.get("errorRu", ""))
				_rebuild_drawer_contents()
			)
			row.add_child(sbtn)

			var lbtn: Button = Button.new()
			lbtn.text = "Загрузить"
			lbtn.disabled = not exists
			lbtn.add_theme_font_size_override("font_size", 11)
			_style_btn(lbtn, false, COL_BORDER_EMERALD)
			lbtn.pressed.connect(func() -> void:
				var cur_gs: Node = _gs()
				if cur_gs == null:
					return
				var res: Dictionary = cur_gs.call("load_game", sid)
				_feedback_lbl.text = "Загружен ход %d" % int(res.get("turn", 1)) if bool(res.get("ok", false)) else String(res.get("errorRu", ""))
			)
			row.add_child(lbtn)

		var reset_btn: Button = Button.new()
		reset_btn.text = "↺ Новая кампания (1845 г. — Даргинский поход)"
		reset_btn.add_theme_font_size_override("font_size", 12)
		_style_btn(reset_btn, true)
		reset_btn.pressed.connect(func() -> void:
			var cur_gs: Node = _gs()
			if cur_gs != null:
				cur_gs.call("start_new_campaign", "camp_1845", String(cur_gs.get("difficulty")))
			open_drawer("none")
		)
		_drawer_vbox.add_child(reset_btn)


func _on_dispatch_pressed() -> void:
	var gs: Node = _gs()
	if gs == null:
		return
	var res: Dictionary = gs.call(
		"dispatch_envoy",
		String(gs.get("selected_naibate_id")),
		_selected_order_type,
		int(_powder_slider.value),
		int(_silver_slider.value),
		_selected_route_mode
	)
	if bool(res.get("ok", false)):
		_feedback_lbl.text = "Гонец отправлен! Смотрите Хронику или «Гонец в пути»."
		_feedback_lbl.add_theme_color_override("font_color", COL_EMERALD)
	else:
		_feedback_lbl.text = String(res.get("errorRu", "Не удалось отправить гонца."))
		_feedback_lbl.add_theme_color_override("font_color", COL_CRIMSON)


func _on_khalwat_pressed() -> void:
	var gs: Node = _gs()
	if gs == null:
		return
	var res: Dictionary = gs.call("perform_khalwat")
	if bool(res.get("ok", false)):
		_feedback_lbl.text = "Хальват совершён — стресс снижен до %d%%" % int(res.get("stress", 30))
		_feedback_lbl.add_theme_color_override("font_color", COL_EMERALD)
	else:
		_feedback_lbl.text = String(res.get("errorRu", ""))
		_feedback_lbl.add_theme_color_override("font_color", COL_CRIMSON)


func _on_end_turn_pressed() -> void:
	var gs: Node = _gs()
	if gs == null:
		return
	var summary: Dictionary = gs.call("end_turn")
	_feedback_lbl.text = "Ход %d: осад %d • индекс %d/100" % [
		int(summary.get("turn", int(gs.get("turn")))),
		int(summary.get("besiegedCount", 0)),
		int(summary.get("victoryScore", 50)),
	]
	_feedback_lbl.add_theme_color_override("font_color", COL_GOLD)


func _on_climax_triggered(climax: Dictionary) -> void:
	_climax_title_lbl.text = String(climax.get("titleRu", "Кульминация кампании"))
	_climax_body_lbl.text = String(climax.get("summaryRu", ""))
	_climax_overlay.visible = true
