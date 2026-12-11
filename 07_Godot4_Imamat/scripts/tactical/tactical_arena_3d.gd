extends Node3D

## Unified Native Godot 4 Forward+ 3D Tactical Battle Arena.
## Dynamically builds Akhulgo (1839), Salty (1847), Ichkeria Forest Ambush (1845), or Upper Gunib (1859)
## from exported 129x129 1:1 DEM heightfields, studio Blender GLB models, MultiMesh forests,
## CombatVfx3D, and 3D spatial canyon-echo AudioDirector.

const StudioTuner := preload("res://scripts/model_tuner.gd")
const TacticalHudScript := preload("res://scripts/tactical/tactical_hud.gd")
const CombatVfxScript := preload("res://scripts/tactical/combat_vfx_3d.gd")

const MODEL_PATHS: Dictionary = {
	"hero_shamil": "res://assets/models/Hero_Shamil_Studio_v2.glb",
	"hero_hadji_murat": "res://assets/models/Hero_Hadji_Murat_Studio_v2.glb",
	"hero_baysungur": "res://assets/models/Hero_Baysungur_Studio_v2.glb",
	"hero_murtazek": "res://assets/models/Hero_Murtazek_Studio_v2.glb",
	"infantry_murids": "res://assets/models/Infantry_Murids_Studio_v1.glb",
	"infantry_imperial": "res://assets/models/Infantry_Imperial_Jaegers_Studio_v1.glb",
	"artillery_imamat": "res://assets/models/Artillery_Unicorn_Imamat_Studio_v1.glb",
	"artillery_imperial": "res://assets/models/Artillery_Unicorn_Imperial_Studio_v1.glb",
	"convoy_imamat": "res://assets/models/Convoy_Wagon_Imamat_Studio_v1.glb",
	"convoy_imperial": "res://assets/models/Convoy_Wagon_Imperial_Studio_v1.glb",
	"fort_capital": "res://assets/models/Fortress_Imamat_Capital_Studio_v1.glb",
	"fort_imperial": "res://assets/models/Fortress_Imperial_Bastion_Studio_v1.glb",
	"fort_mosque": "res://assets/models/Fortress_Salty_Mosque_Studio_v1.glb",
	"fort_tower": "res://assets/models/Fortress_Vainakh_Tower_Studio_v1.glb",
	"fortress_pack": "res://assets/models/Caucasus_Sculpted_Fortresses_Pack.glb",
}

var _arenas_meta: Dictionary = {}
var _current_arena_id: String = "akhulgo"
var _current_meta: Dictionary = {}
var _battle_state: Dictionary = {}

var _grid_size: int = 129
var _world_span: float = 34.0
var _height_grid: PackedFloat32Array = PackedFloat32Array()
var _mask_bytes: PackedByteArray = PackedByteArray()

var _arena_content: Node3D
var _terrain_mat: ShaderMaterial
var _river_mat: ShaderMaterial
var _cloud_mesh: MeshInstance3D
var _vfx: CombatVfx3D
var _hud: TacticalHud
var camera_rig: OrbitCameraRig

var _def_anchor: Vector3 = Vector3.ZERO
var _flank_anchor: Vector3 = Vector3.ZERO
var _atk_anchor: Vector3 = Vector3.ZERO
var _elapsed: float = 0.0
var _shake_amp: float = 0.0
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _metrics: Dictionary = {}


func _gs() -> Node:
	if get_tree() == null or get_tree().root == null:
		return null
	return get_tree().root.get_node_or_null("GameState")


func _audio() -> Node:
	if get_tree() == null or get_tree().root == null:
		return null
	return get_tree().root.get_node_or_null("AudioDirector")


func _ready() -> void:
	_rng.seed = 18450614
	_load_arenas_meta()
	_setup_environment()
	camera_rig = get_node_or_null("OrbitCamera") as OrbitCameraRig

	_vfx = CombatVfxScript.new()
	_vfx.name = "CombatVfx3D"
	_vfx.shake_requested.connect(func(amp: float) -> void: _shake_amp = maxf(_shake_amp, amp))
	add_child(_vfx)

	_hud = TacticalHudScript.new()
	_hud.name = "TacticalHud"
	_hud.arena_switch_requested.connect(load_arena)
	_hud.stance_selected.connect(_on_stance_selected)
	_hud.order_triggered.connect(trigger_tactical_order)
	_hud.camera_preset_requested.connect(_on_camera_preset_requested)
	_hud.return_to_table_requested.connect(_on_return_to_table)
	_hud.restart_battle_requested.connect(func() -> void: load_arena(_current_arena_id))
	add_child(_hud)

	var start_id: String = "akhulgo"
	var gs: Node = _gs()
	if gs != null and not String(gs.get("active_tactical_arena_id")).is_empty():
		start_id = String(gs.get("active_tactical_arena_id"))
	load_arena(start_id)

	var user_args: PackedStringArray = OS.get_cmdline_user_args()
	for arg in user_args:
		if arg == "--capture-qa-stage3":
			call_deferred("_run_qa_stage3_sequence")
			break


func _process(delta: float) -> void:
	_elapsed += delta
	if _terrain_mat != null:
		_terrain_mat.set_shader_parameter("u_time", _elapsed)
	if _river_mat != null:
		_river_mat.set_shader_parameter("u_time", _elapsed)
	if _cloud_mesh != null:
		_cloud_mesh.position.x = sin(_elapsed * 0.22) * 1.4
		_cloud_mesh.position.z = cos(_elapsed * 0.16) * 0.9
	if _hud != null and _hud.fps_label != null:
		_hud.fps_label.text = "%d FPS" % Engine.get_frames_per_second()
	if _shake_amp > 0.005 and camera_rig != null:
		camera_rig.h_offset = randf_range(-_shake_amp, _shake_amp) * 0.22
		camera_rig.v_offset = randf_range(-_shake_amp, _shake_amp) * 0.22
		_shake_amp = lerpf(_shake_amp, 0.0, minf(1.0, delta * 9.0))
	elif camera_rig != null and (absf(camera_rig.h_offset) > 0.001 or absf(camera_rig.v_offset) > 0.001):
		camera_rig.h_offset = 0.0
		camera_rig.v_offset = 0.0


func get_scene_metrics() -> Dictionary:
	return _metrics


func get_battle_state() -> Dictionary:
	return _battle_state


func _load_arenas_meta() -> void:
	var path: String = "res://data/tactical/tactical_arenas_meta.json"
	if not FileAccess.file_exists(path):
		push_error("Missing tactical_arenas_meta.json")
		return
	var txt: String = FileAccess.get_file_as_string(path)
	var parsed: Variant = JSON.parse_string(txt)
	if parsed is Dictionary:
		_arenas_meta = parsed


func _setup_environment() -> void:
	var we: WorldEnvironment = WorldEnvironment.new()
	we.name = "WorldEnvironment"
	var env: Environment = Environment.new()
	var sky: Sky = Sky.new()
	var phys_sky: PhysicalSkyMaterial = PhysicalSkyMaterial.new()
	phys_sky.rayleigh_coefficient = 2.0
	phys_sky.mie_coefficient = 0.005
	phys_sky.sun_disk_scale = 1.4
	phys_sky.ground_color = Color(0.18, 0.15, 0.12, 1.0)
	sky.sky_material = phys_sky
	env.sky = sky
	env.background_mode = Environment.BG_SKY
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_sky_contribution = 0.74
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.98
	env.ssao_enabled = true
	env.ssao_radius = 1.1
	env.ssao_intensity = 1.25
	env.glow_enabled = true
	env.glow_intensity = 0.35
	env.fog_enabled = true
	env.fog_light_color = Color(0.75, 0.83, 0.92, 1.0)
	env.fog_density = 0.0022
	we.environment = env
	add_child(we)

	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.name = "SunLight"
	sun.light_color = Color(1.0, 0.94, 0.84, 1.0)
	sun.light_energy = 1.42
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 110.0
	sun.shadow_bias = 0.04
	sun.look_at_from_position(Vector3(-28.0, 36.0, -16.0), Vector3.ZERO, Vector3.UP)
	add_child(sun)

	var fill: DirectionalLight3D = DirectionalLight3D.new()
	fill.name = "BounceFill"
	fill.light_color = Color(0.64, 0.79, 0.98, 1.0)
	fill.light_energy = 0.34
	fill.shadow_enabled = false
	fill.look_at_from_position(Vector3(24.0, 20.0, 22.0), Vector3.ZERO, Vector3.UP)
	add_child(fill)


func sample_terrain_y(wx: float, wz: float) -> float:
	if _height_grid.is_empty():
		return 1.0
	var fx: float = clampf((wx + _world_span * 0.5) / _world_span, 0.0, 1.0) * float(_grid_size - 1)
	var fz: float = clampf((wz + _world_span * 0.5) / _world_span, 0.0, 1.0) * float(_grid_size - 1)
	var ix: int = mini(_grid_size - 2, int(floor(fx)))
	var iz: int = mini(_grid_size - 2, int(floor(fz)))
	var tx: float = fx - float(ix)
	var tz: float = fz - float(iz)
	var r0: int = iz * _grid_size + ix
	var r1: int = (iz + 1) * _grid_size + ix
	return lerpf(
		lerpf(_height_grid[r0], _height_grid[r0 + 1], tx),
		lerpf(_height_grid[r1], _height_grid[r1 + 1], tx),
		tz
	)


func load_arena(arena_id: String) -> void:
	if not _arenas_meta.has(arena_id):
		arena_id = "akhulgo"
	_current_arena_id = arena_id
	_current_meta = _arenas_meta[arena_id]
	var gs: Node = _gs()
	var diff: String = String(gs.get("difficulty")) if gs != null else "normal"
	_battle_state = TacticalBattleEngine.create_battle_state(arena_id, diff)

	if _vfx != null:
		_vfx.clear_all()
	if _arena_content != null:
		_arena_content.queue_free()
		_arena_content = null
	_cloud_mesh = null
	_river_mat = null

	_arena_content = Node3D.new()
	_arena_content.name = "Arena_%s" % arena_id
	add_child(_arena_content)

	_build_arena_terrain()
	_build_arena_water_or_clouds()
	var placed_units: int = _build_arena_structures_and_units()
	var trees_placed: int = _build_arena_vegetation()

	_metrics = {
		"arena_id": arena_id,
		"terrain_vertices": _grid_size * _grid_size,
		"units_count": placed_units,
		"trees_total": trees_placed,
		"world_span": _world_span,
	}

	_snap_camera_overview()

	var aud: Node = _audio()
	if aud != null:
		aud.call("play_ambience", String(_current_meta.get("ambience_key", "amb_wind")), -18.0)

	if _hud != null:
		_hud.update_state(_battle_state, _current_meta)


func _snap_camera_overview() -> void:
	if camera_rig == null:
		return
	var cam_var: Variant = _current_meta.get("camera", {})
	if cam_var is Dictionary and not (cam_var as Dictionary).is_empty():
		var c: Dictionary = cam_var
		var tgt_arr: Array = c.get("target", [0.0, 3.0, 0.0])
		camera_rig.snap_to(
			float(c.get("yaw", 0.45)),
			float(c.get("pitch", 0.45)),
			float(c.get("radius", 22.0)),
			Vector3(float(tgt_arr[0]), float(tgt_arr[1]), float(tgt_arr[2]))
		)


func _build_arena_terrain() -> void:
	_grid_size = int(_current_meta.get("grid_size", 129))
	_world_span = float(_current_meta.get("world_span", 34.0))

	var h_path: String = "res://data/tactical/%s_height.bin" % _current_arena_id
	var hf: FileAccess = FileAccess.open(h_path, FileAccess.READ)
	if hf == null:
		push_error("Missing tactical height bin: %s" % h_path)
		return
	_height_grid = hf.get_buffer(_grid_size * _grid_size * 4).to_float32_array()

	var m_path: String = "res://data/tactical/%s_mask.bin" % _current_arena_id
	var mf: FileAccess = FileAccess.open(m_path, FileAccess.READ)
	if mf != null:
		_mask_bytes = mf.get_buffer(_grid_size * _grid_size * 4)

	var verts: PackedVector3Array = PackedVector3Array()
	verts.resize(_grid_size * _grid_size)
	var normals: PackedVector3Array = PackedVector3Array()
	normals.resize(_grid_size * _grid_size)
	var uvs: PackedVector2Array = PackedVector2Array()
	uvs.resize(_grid_size * _grid_size)

	var step: float = _world_span / float(_grid_size - 1)
	for gz in range(_grid_size):
		var v: float = float(gz) / float(_grid_size - 1)
		var wz: float = -_world_span * 0.5 + v * _world_span
		for gx in range(_grid_size):
			var u: float = float(gx) / float(_grid_size - 1)
			var wx: float = -_world_span * 0.5 + u * _world_span
			var idx: int = gz * _grid_size + gx
			verts[idx] = Vector3(wx, _height_grid[idx], wz)
			uvs[idx] = Vector2(u, v)

	for gz in range(_grid_size):
		var gzu: int = maxi(0, gz - 1)
		var gzd: int = mini(_grid_size - 1, gz + 1)
		for gx in range(_grid_size):
			var gxl: int = maxi(0, gx - 1)
			var gxr: int = mini(_grid_size - 1, gx + 1)
			var hl: float = _height_grid[gz * _grid_size + gxl]
			var hr: float = _height_grid[gz * _grid_size + gxr]
			var hu: float = _height_grid[gzu * _grid_size + gx]
			var hd: float = _height_grid[gzd * _grid_size + gx]
			normals[gz * _grid_size + gx] = Vector3((hl - hr) / (2.0 * step), 1.0, (hu - hd) / (2.0 * step)).normalized()

	var indices: PackedInt32Array = PackedInt32Array()
	indices.resize((_grid_size - 1) * (_grid_size - 1) * 6)
	var ptr: int = 0
	for gz in range(_grid_size - 1):
		for gx in range(_grid_size - 1):
			var a: int = gz * _grid_size + gx
			var b: int = a + 1
			var c: int = (gz + 1) * _grid_size + gx
			var d: int = c + 1
			indices[ptr] = a
			indices[ptr + 1] = b
			indices[ptr + 2] = c
			indices[ptr + 3] = b
			indices[ptr + 4] = d
			indices[ptr + 5] = c
			ptr += 6

	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices

	var arr_mesh: ArrayMesh = ArrayMesh.new()
	arr_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)

	_terrain_mat = ShaderMaterial.new()
	_terrain_mat.shader = load("res://shaders/tactical_terrain.gdshader")
	if not _mask_bytes.is_empty():
		var m_img: Image = Image.create_from_data(_grid_size, _grid_size, false, Image.FORMAT_RGBA8, _mask_bytes)
		var m_tex: ImageTexture = ImageTexture.create_from_image(m_img)
		_terrain_mat.set_shader_parameter("u_mask_tex", m_tex)

	var rock_diff: Variant = ResourceLoader.load("res://assets/textures/pbr/rock_diff.jpg") if ResourceLoader.exists("res://assets/textures/pbr/rock_diff.jpg") else null
	var grass_diff: Variant = ResourceLoader.load("res://assets/textures/pbr/grass_diff.jpg") if ResourceLoader.exists("res://assets/textures/pbr/grass_diff.jpg") else null
	var mud_diff: Variant = ResourceLoader.load("res://assets/textures/pbr/mud_diff.jpg") if ResourceLoader.exists("res://assets/textures/pbr/mud_diff.jpg") else null
	if rock_diff != null and grass_diff != null and mud_diff != null:
		_terrain_mat.set_shader_parameter("u_has_pbr", 1.0)
		_terrain_mat.set_shader_parameter("u_rock_diff", rock_diff)
		_terrain_mat.set_shader_parameter("u_grass_diff", grass_diff)
		_terrain_mat.set_shader_parameter("u_mud_diff", mud_diff)
	_terrain_mat.set_shader_parameter("u_arena_mode", int(_current_meta.get("arena_mode", 0)))
	var wy_var: Variant = _current_meta.get("water_y", 0.9)
	_terrain_mat.set_shader_parameter("u_water_y", float(wy_var) if wy_var != null else 0.0)

	var terrain_inst: MeshInstance3D = MeshInstance3D.new()
	terrain_inst.name = "TacticalTerrainMesh"
	terrain_inst.mesh = arr_mesh
	terrain_inst.material_override = _terrain_mat
	terrain_inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_arena_content.add_child(terrain_inst)

	# Dark base plinth beneath arena
	var plinth: MeshInstance3D = MeshInstance3D.new()
	var box: BoxMesh = BoxMesh.new()
	box.size = Vector3(_world_span + 1.2, 1.8, _world_span + 1.2)
	plinth.mesh = box
	plinth.position = Vector3(0.0, -1.6, 0.0)
	var pmat: StandardMaterial3D = StandardMaterial3D.new()
	pmat.albedo_color = Color(0.10, 0.08, 0.06)
	pmat.roughness = 0.85
	plinth.material_override = pmat
	_arena_content.add_child(plinth)


func _build_arena_water_or_clouds() -> void:
	if bool(_current_meta.get("has_river", false)):
		var water_y_var: Variant = _current_meta.get("water_y", 1.0)
		var wy: float = float(water_y_var) if water_y_var != null else 0.85
		var water: MeshInstance3D = MeshInstance3D.new()
		water.name = "ArenaRiverWater"
		var pl: PlaneMesh = PlaneMesh.new()
		pl.size = Vector2(_world_span - 0.6, _world_span - 0.6)
		pl.subdivide_width = 32
		pl.subdivide_depth = 32
		water.mesh = pl
		water.position = Vector3(0.0, wy, 0.0)
		var wmat: StandardMaterial3D = StandardMaterial3D.new()
		wmat.albedo_color = Color(0.10, 0.34, 0.44, 0.86)
		wmat.roughness = 0.14
		wmat.metallic = 0.12
		wmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		water.material_override = wmat
		_arena_content.add_child(water)

	if bool(_current_meta.get("has_cloud_sea", false)):
		var cy_var: Variant = _current_meta.get("cloud_sea_y", 2.35)
		var cy: float = float(cy_var) if cy_var != null else 2.35
		_cloud_mesh = MeshInstance3D.new()
		_cloud_mesh.name = "GunibCloudSea"
		var cpl: PlaneMesh = PlaneMesh.new()
		cpl.size = Vector2(_world_span + 26.0, _world_span + 26.0)
		_cloud_mesh.mesh = cpl
		_cloud_mesh.position = Vector3(0.0, cy, 0.0)
		var cmat: StandardMaterial3D = StandardMaterial3D.new()
		cmat.albedo_color = Color(0.92, 0.94, 0.98, 0.72)
		cmat.roughness = 0.95
		cmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_cloud_mesh.material_override = cmat
		_arena_content.add_child(_cloud_mesh)


func _place_model(key: String, node_name: String, wx: float, wz: float, scale_val: float, rot_y: float = 0.0, anim: String = "Idle", add_plinth: bool = false) -> Vector3:
	var wy: float = sample_terrain_y(wx, wz)
	var inst: Node3D = StudioTuner.load_and_tune(MODEL_PATHS[key], scale_val, anim)
	if inst != null:
		inst.name = node_name
		inst.position = Vector3(wx, wy - (0.14 if add_plinth else 0.03), wz)
		inst.rotation.y = rot_y
		_arena_content.add_child(inst)
	if add_plinth:
		var ped: MeshInstance3D = MeshInstance3D.new()
		var cyl: CylinderMesh = CylinderMesh.new()
		cyl.top_radius = 0.82
		cyl.bottom_radius = 1.25
		cyl.height = 2.4
		ped.mesh = cyl
		ped.position = Vector3(wx, wy - 1.32, wz)
		var pmat: StandardMaterial3D = StandardMaterial3D.new()
		var m_tex: Variant = ResourceLoader.load("res://assets/textures/pbr/masonry_diff.jpg") if ResourceLoader.exists("res://assets/textures/pbr/masonry_diff.jpg") else null
		if m_tex is Texture2D:
			pmat.albedo_texture = m_tex as Texture2D
			pmat.uv1_scale = Vector3(2.0, 2.0, 2.0)
		pmat.albedo_color = Color(0.58, 0.54, 0.48)
		pmat.roughness = 0.94
		ped.material_override = pmat
		_arena_content.add_child(ped)
	return Vector3(wx, wy, wz)


func _build_arena_structures_and_units() -> int:
	var count: int = 0
	var lm: Dictionary = _current_meta.get("landmarks", {})

	if _current_arena_id == "akhulgo":
		var new_ak: Dictionary = lm.get("new_akhulgo", {"wx": 3.23, "wz": -1.02})
		var old_ak: Dictionary = lm.get("old_akhulgo", {"wx": -1.53, "wz": -1.63})
		var surkh: Dictionary = lm.get("surkhaev_peak", {"wx": 2.31, "wz": 2.79})
		var gr_s: Dictionary = lm.get("grabbe_south", {"wx": -4.25, "wz": 5.17})
		var gr_e: Dictionary = lm.get("grabbe_east", {"wx": 9.69, "wz": 3.81})

		_place_model("fort_capital", "NewAkhulgo", float(new_ak["wx"]), float(new_ak["wz"]), 0.25, 0.4, "", true)
		_place_model("fort_tower", "SurkhaevTower", float(surkh["wx"]), float(surkh["wz"]), 0.32, -0.5, "", true)
		_def_anchor = _place_model("hero_shamil", "ShamilAkhulgo", float(new_ak["wx"]) - 0.6, float(new_ak["wz"]) + 0.7, 0.85, -0.4, "Idle")
		_flank_anchor = _place_model("infantry_murids", "MuridsOldAkhulgo", float(old_ak["wx"]), float(old_ak["wz"]), 0.80, 0.3, "Idle")
		_place_model("artillery_imamat", "ImamatGunAkhulgo", float(surkh["wx"]) - 0.45, float(surkh["wz"]) + 0.45, 0.76, 2.5, "Idle")

		_atk_anchor = _place_model("infantry_imperial", "GrabbeJaegersSouth", float(gr_s["wx"]), float(gr_s["wz"]), 0.80, 0.7, "Idle")
		_place_model("artillery_imperial", "GrabbeBatterySouth", float(gr_s["wx"]) - 1.0, float(gr_s["wz"]) + 0.7, 0.76, 0.65, "Idle")
		_place_model("infantry_imperial", "GrabbeJaegersEast", float(gr_e["wx"]), float(gr_e["wz"]), 0.80, -1.1, "Idle")
		_place_model("artillery_imperial", "GrabbeBatteryEast", float(gr_e["wx"]) + 0.9, float(gr_e["wz"]) + 0.7, 0.76, -1.2, "Idle")
		count = 9

	elif _current_arena_id == "salty":
		var aul: Dictionary = lm.get("salty_aul", {"wx": -1.09, "wz": -0.61})
		var bast: Dictionary = lm.get("blindage_bastion", {"wx": 1.29, "wz": -0.41})
		var v_bat: Dictionary = lm.get("vorontsov_battery", {"wx": 8.23, "wz": -1.77})
		var v_sou: Dictionary = lm.get("vorontsov_south", {"wx": 9.01, "wz": 3.91})

		_place_model("fort_mosque", "SaltyMosque", float(aul["wx"]), float(aul["wz"]), 0.36, 0.2, "")
		_place_model("fort_tower", "SaltyBlindageTower", float(bast["wx"]), float(bast["wz"]), 0.34, -0.4, "")
		_def_anchor = _place_model("hero_hadji_murat", "HadjiMuratSalty", float(bast["wx"]) + 0.5, float(bast["wz"]) + 0.8, 0.92, 1.3, "Idle")
		_flank_anchor = _place_model("infantry_murids", "MuridsSalty", float(aul["wx"]) + 0.9, float(aul["wz"]) + 1.0, 0.85, 1.4, "Idle")
		_place_model("artillery_imamat", "ImamatGunSalty", float(bast["wx"]) - 0.6, float(bast["wz"]) + 1.1, 0.82, 1.5, "Idle")

		_atk_anchor = _place_model("artillery_imperial", "VorontsovBattery1", float(v_bat["wx"]), float(v_bat["wz"]), 0.84, -1.5, "Idle")
		_place_model("infantry_imperial", "VorontsovJaegers", float(v_bat["wx"]) - 1.1, float(v_bat["wz"]) + 0.9, 0.85, -1.6, "Idle")
		_place_model("artillery_imperial", "VorontsovBattery2", float(v_sou["wx"]), float(v_sou["wz"]), 0.84, -2.1, "Idle")
		_place_model("convoy_imperial", "VorontsovPark", float(v_sou["wx"]) + 1.2, float(v_sou["wz"]) + 0.8, 0.52, -1.9, "Idle")
		count = 9

	elif _current_arena_id == "ichkeria":
		_def_anchor = _place_model("hero_baysungur", "BaysungurWestRidge", -8.5, -2.8, 0.94, 1.45, "Idle")
		_place_model("infantry_murids", "MuridsWestRidge", -7.4, -1.5, 0.86, 1.35, "Idle")
		_flank_anchor = _place_model("hero_murtazek", "MurtazekEastRidge", 8.2, 2.0, 0.94, -1.65, "Idle")
		_place_model("infantry_murids", "MuridsEastRidge", 7.2, 0.8, 0.86, -1.75, "Idle")
		_place_model("artillery_imamat", "AmbushGunWest", -7.8, -4.1, 0.82, 1.4, "Idle")

		_atk_anchor = _place_model("convoy_imperial", "TrappedWagon1", 0.3, -1.4, 0.54, 0.15, "Idle")
		_place_model("convoy_imperial", "TrappedWagon2", 1.1, 2.2, 0.54, -0.18, "Idle")
		_place_model("infantry_imperial", "VorontsovEscort1", -1.1, 0.4, 0.86, 0.3, "Idle")
		_place_model("artillery_imperial", "VorontsovEscortGun", 1.2, -3.6, 0.82, -0.4, "Idle")
		count = 9

	else:
		# Upper Gunib 1859
		var aul_g: Dictionary = lm.get("upper_aul", {"wx": 2.64, "wz": -0.24})
		var gates_g: Dictionary = lm.get("gates", {"wx": 13.92, "wz": 6.48})
		var cliff_g: Dictionary = lm.get("cliff_trail", {"wx": -0.24, "wz": -10.32})
		var birch_g: Dictionary = lm.get("birch_grove", {"wx": -6.48, "wz": -4.08})

		_place_model("fort_capital", "GunibUpperAul", float(aul_g["wx"]), float(aul_g["wz"]), 0.40, 0.3, "")
		_place_model("fort_tower", "GunibGatesTower", float(gates_g["wx"]) - 1.6, float(gates_g["wz"]) - 1.2, 0.38, 0.8, "")
		_def_anchor = _place_model("hero_shamil", "ShamilGunib", float(aul_g["wx"]) + 1.2, float(aul_g["wz"]) + 1.1, 0.94, 0.9, "Idle")
		_flank_anchor = _place_model("infantry_murids", "MuridsBirchGrove", float(birch_g["wx"]), float(birch_g["wz"]), 0.86, 0.4, "Idle")
		_place_model("artillery_imamat", "GunibCrestBattery", float(gates_g["wx"]) - 2.4, float(gates_g["wz"]) - 0.5, 0.84, 0.95, "Idle")

		_atk_anchor = _place_model("infantry_imperial", "BaryatinskyGatesStorm", float(gates_g["wx"]) + 1.4, float(gates_g["wz"]) + 1.1, 0.86, -2.1, "Idle")
		_place_model("artillery_imperial", "BaryatinskyGun", float(gates_g["wx"]) + 2.8, float(gates_g["wz"]) + 1.8, 0.84, -2.2, "Idle")
		_place_model("infantry_imperial", "ApsheronCliffStorm", float(cliff_g["wx"]), float(cliff_g["wz"]) - 2.4, 0.86, 0.1, "Idle")
		count = 8

	return count


func _build_arena_vegetation() -> int:
	var target_trees: int = 1200 if _current_arena_id == "ichkeria" else 340
	var tree_xforms: Array[Transform3D] = []
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = _current_arena_id.hash() + 1859

	var water_y_var: Variant = _current_meta.get("water_y", -5.0)
	var min_tree_y: float = (float(water_y_var) + 0.25) if water_y_var != null else 0.5

	for _attempt in range(target_trees * 5):
		if tree_xforms.size() >= target_trees:
			break
		var wx: float = rng.randf_range(-_world_span * 0.46, _world_span * 0.46)
		var wz: float = rng.randf_range(-_world_span * 0.46, _world_span * 0.46)
		var wy: float = sample_terrain_y(wx, wz)
		if wy < min_tree_y:
			continue
		if _current_arena_id == "ichkeria":
			# Keep sunken convoy center clear so wagons & road stay clearly visible!
			if absf(wx - sin(wz * 0.14) * 3.8) < 2.9:
				continue
		# Avoid overlapping primary battle anchors
		if Vector2(wx - _def_anchor.x, wz - _def_anchor.z).length() < 2.2:
			continue
		if Vector2(wx - _atk_anchor.x, wz - _atk_anchor.z).length() < 2.2:
			continue

		var hx: float = sample_terrain_y(wx + 0.3, wz) - sample_terrain_y(wx - 0.3, wz)
		var hz: float = sample_terrain_y(wx, wz + 0.3) - sample_terrain_y(wx, wz - 0.3)
		if sqrt(hx * hx + hz * hz) > 0.52:
			continue

		var sc: float = rng.randf_range(0.32, 0.55)
		var basis: Basis = Basis(Vector3.UP, rng.randf_range(0.0, TAU)).scaled(Vector3(sc, sc * rng.randf_range(0.85, 1.25), sc))
		tree_xforms.append(Transform3D(basis, Vector3(wx, wy - 0.04, wz)))

	var mmi: MultiMeshInstance3D = MultiMeshInstance3D.new()
	mmi.name = "ArenaForestMultiMesh"
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = _create_arena_tree_mesh(_current_arena_id == "ichkeria")
	mm.instance_count = tree_xforms.size()
	for i in range(tree_xforms.size()):
		mm.set_instance_transform(i, tree_xforms[i])
	mmi.multimesh = mm
	_arena_content.add_child(mmi)
	return tree_xforms.size()


func _create_arena_tree_mesh(broadleaf: bool) -> ArrayMesh:
	var mesh: ArrayMesh = ArrayMesh.new()
	var bark_mat: StandardMaterial3D = StandardMaterial3D.new()
	bark_mat.albedo_color = Color(0.28, 0.20, 0.13)
	bark_mat.roughness = 0.92

	var st_b: SurfaceTool = SurfaceTool.new()
	st_b.begin(Mesh.PRIMITIVE_TRIANGLES)
	var trunk: CylinderMesh = CylinderMesh.new()
	trunk.top_radius = 0.08
	trunk.bottom_radius = 0.14
	trunk.height = 0.95
	trunk.radial_segments = 6
	st_b.append_from(trunk, 0, Transform3D(Basis.IDENTITY, Vector3(0.0, 0.45, 0.0)))
	st_b.generate_normals()
	st_b.commit(mesh)
	mesh.surface_set_material(0, bark_mat)

	var st_f: SurfaceTool = SurfaceTool.new()
	st_f.begin(Mesh.PRIMITIVE_TRIANGLES)
	if broadleaf:
		var sph: SphereMesh = SphereMesh.new()
		sph.radius = 0.72
		sph.height = 1.05
		sph.radial_segments = 8
		sph.rings = 5
		st_f.append_from(sph, 0, Transform3D(Basis.IDENTITY, Vector3(0.0, 1.15, 0.0)))
	else:
		for tier in range(2):
			var cone: CylinderMesh = CylinderMesh.new()
			cone.top_radius = 0.03
			cone.bottom_radius = 0.70 - float(tier) * 0.18
			cone.height = 0.85
			cone.radial_segments = 7
			st_f.append_from(cone, 0, Transform3D(Basis.IDENTITY, Vector3(0.0, 0.82 + float(tier) * 0.45, 0.0)))
	st_f.generate_normals()
	st_f.commit(mesh)
	var fol_mat: StandardMaterial3D = StandardMaterial3D.new()
	fol_mat.albedo_color = Color(0.19, 0.36, 0.13) if broadleaf else Color(0.11, 0.29, 0.13)
	fol_mat.roughness = 0.86
	mesh.surface_set_material(1, fol_mat)
	return mesh


func _on_stance_selected(stance_id: String) -> void:
	_battle_state["stanceId"] = stance_id
	if _hud != null:
		_hud.update_state(_battle_state, _current_meta)


func _on_camera_preset_requested(preset_id: String) -> void:
	if camera_rig == null:
		return
	if preset_id == "defenders":
		camera_rig.glide_to(0.45, 0.42, 11.5, _def_anchor + Vector3(0.0, 0.8, 0.0))
	elif preset_id == "attackers":
		camera_rig.glide_to(-0.85, 0.44, 12.0, _atk_anchor + Vector3(0.0, 0.8, 0.0))
	else:
		_snap_camera_overview()


func trigger_tactical_order(order_id: String) -> Dictionary:
	var res: Dictionary = TacticalBattleEngine.execute_order(_battle_state, order_id, _rng)
	if not bool(res.get("ok", false)):
		return res
	_battle_state = res["state"]

	var vfx_type: String = String(res.get("vfxType", "rifle_volley"))
	var sfx_key: String = String(res.get("sfxKey", "rifle_murid_1"))
	var echo: bool = bool(_current_meta.get("canyon_echo", false))
	_dispatch_vfx_and_audio(vfx_type, sfx_key, _def_anchor, _atk_anchor, echo)

	if bool(res.get("enemyCounterFired", false)) and is_inside_tree() and get_tree() != null:
		var enemy_sfx: String = String(res.get("enemySfxKey", "rifle_imp_1"))
		var timer: SceneTreeTimer = get_tree().create_timer(0.32)
		timer.timeout.connect(func() -> void:
			if is_inside_tree():
				_dispatch_vfx_and_audio("cannon_arc" if enemy_sfx == "cannon_2" else "rifle_volley", enemy_sfx, _atk_anchor, _def_anchor, echo, false)
		)

	if _hud != null:
		_hud.update_state(_battle_state, _current_meta)
	return res


func _dispatch_vfx_and_audio(
	vfx_type: String,
	sfx_key: String,
	src: Vector3,
	dst: Vector3,
	canyon_echo: bool,
	is_murid: bool = true
) -> void:
	if _vfx != null:
		match vfx_type:
			"cannon_arc":
				_vfx.spawn_cannon_arc(src, dst, sfx_key == "mortar_1")
			"camouflet_blast":
				_vfx.spawn_camouflet_blast(dst)
			"boulder_slide":
				_vfx.spawn_boulder_slide(src, dst, 8)
			"shashka_charge":
				_vfx.spawn_shashka_charge(src, dst)
			_:
				_vfx.spawn_rifle_volley(src, dst, 12, is_murid)

	var aud: Node = _audio()
	if aud != null:
		aud.call("play_sfx_3d", sfx_key, src.lerp(dst, 0.4), -3.0, canyon_echo)


func _on_return_to_table(apply_result: bool) -> void:
	var gs: Node = _gs()
	if gs != null and apply_result:
		var victory: bool = String(_battle_state.get("outcome", "ongoing")) == "victory"
		gs.call(
			"apply_tactical_battle_result",
			_current_arena_id,
			victory,
			int(_battle_state.get("spoilsPowder", 0)),
			int(_battle_state.get("spoilsSilver", 0)),
			24 if victory else 10
		)
	var aud: Node = _audio()
	if aud != null:
		aud.call("stop_ambience")
	get_tree().change_scene_to_file("res://scenes/map/CaucasusTable3D.tscn")


func _run_qa_stage3_sequence() -> void:
	var out_dir: String = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f"
	var showcase: Array = [
		["akhulgo", "surkhaev_mortar", "godot4_stage3_akhulgo_1839.png"],
		["salty", "counter_camouflet", "godot4_stage3_salty_1847.png"],
		["ichkeria", "convoy_slash", "godot4_stage3_ichkeria_1845.png"],
		["gunib", "keger_boulders", "godot4_stage3_gunib_1859.png"],
	]

	for item in showcase:
		var aid: String = String(item[0])
		var oid: String = String(item[1])
		var fname: String = String(item[2])
		load_arena(aid)
		for _f0 in range(6):
			await get_tree().process_frame
		# Trigger primary signature VFX + secondary volley so battle looks alive mid-frame!
		trigger_tactical_order(oid)
		var orders: Array = TacticalBattleEngine.get_arena_orders(aid)
		if not orders.is_empty():
			var ord0: Dictionary = orders[0]
			trigger_tactical_order(String(ord0.get("id", "")))
		for _f in range(12):
			await get_tree().process_frame
		var img: Image = get_viewport().get_texture().get_image()
		if img != null:
			var err: int = img.save_png(out_dir.path_join(fname))
			print("QA_STAGE3_SHOT ", fname, " err=", err)

	print("QA_STAGE3_DONE")
	get_tree().quit(0)
