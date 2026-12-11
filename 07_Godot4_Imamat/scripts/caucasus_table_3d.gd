extends Node3D

## Native Godot 4 Forward+ 3D Caucasus Strategic Table vertical slice.
## Renders the real NASA SRTM terrain, 7 animated rivers, 4 bridges,
## 14 studio Blender GLB models, and MultiMesh Caucasus forests.

const StudioTuner := preload("res://scripts/model_tuner.gd")
const DivanHudScript := preload("res://scripts/divan_khana_hud.gd")

const MODEL_PATHS := {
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

const CAMERA_PRESETS := {
	"overview": {
		"label": "Обзор Кавказа",
		"yaw": 0.02,
		"pitch": 0.72,
		"radius": 45.0,
		"target": Vector3(0.0, 1.2, -0.5),
	},
	"cordon_sulak": {
		"label": "Кордон и Сулак",
		"yaw": 3.02,
		"pitch": 0.44,
		"radius": 18.0,
		"target": Vector3(4.5, 0.7, -14.2),
	},
	"sulak_bridge": {
		"label": "Чиркейский мост",
		"yaw": 2.45,
		"pitch": 0.42,
		"radius": 6.4,
		"target": Vector3(4.56, 0.55, -14.3),
	},
	"shamil_vedeno": {
		"label": "Шамиль и Ведено",
		"yaw": 0.48,
		"pitch": 0.32,
		"radius": 6.8,
		"target": Vector3(-9.5, 2.2, -7.5),
	},
	"groznaya_troops": {
		"label": "Грозная и Сунжа",
		"yaw": 2.85,
		"pitch": 0.36,
		"radius": 9.8,
		"target": Vector3(-25.8, 0.65, -14.8),
	},
	"avaria_salty": {
		"label": "Авария и Койсу",
		"yaw": -2.75,
		"pitch": 0.44,
		"radius": 15.0,
		"target": Vector3(11.0, 2.1, 1.2),
	},
}

var grid_w: int = 361
var grid_h: int = 241
var world_w: float = 70.0
var world_d: float = 46.0
var height_grid := PackedFloat32Array()
var mask_bytes := PackedByteArray()

var terrain_mat: ShaderMaterial
var river_mat: ShaderMaterial
var world_env: WorldEnvironment
var sun_light: DirectionalLight3D
var camera_rig: OrbitCameraRig

var terrain_mesh_inst: MeshInstance3D
var rivers_group: Node3D
var structures_group: Node3D
var units_group: Node3D
var forest_group: Node3D

var floating_markers: Array[Dictionary] = []
var label_layer: Control
var fps_label: Label
var season_buttons: Dictionary = {}
var divan_hud: DivanKhanaHud
var siege_rings_by_id: Dictionary = {}
var column_nodes_by_id: Dictionary = {}
var column_markers_by_id: Dictionary = {}
var naibate_markers_by_id: Dictionary = {}

var _dynamic_presets: Dictionary = {}
var _elapsed: float = 0.0
var _metrics: Dictionary = {}

func _ready() -> void:
	_dynamic_presets = CAMERA_PRESETS.duplicate(true)
	_setup_environment()
	_build_terrain()
	_build_rivers()
	_build_bridges_and_structures()
	_build_heroes_and_troops()
	_build_forests()
	_setup_hud()

	camera_rig = get_node_or_null("OrbitCamera") as OrbitCameraRig
	if camera_rig != null:
		var ov: Dictionary = _dynamic_presets["overview"]
		camera_rig.snap_to(ov["yaw"], ov["pitch"], ov["radius"], ov["target"])

	if GameState != null:
		GameState.season_changed.connect(_on_season_changed)
		GameState.state_changed.connect(_sync_3d_campaign_state)
		GameState.turn_resolved.connect(_on_turn_resolved_sync)
		_sync_3d_campaign_state()

	var user_args := OS.get_cmdline_user_args()
	for arg in user_args:
		if arg == "--capture-qa":
			call_deferred("_run_qa_screenshot_sequence")
			break
		elif arg == "--capture-qa-stage2":
			call_deferred("_run_qa_stage2_sequence")
			break

func _process(delta: float) -> void:
	_elapsed += delta
	if terrain_mat != null:
		terrain_mat.set_shader_parameter("u_time", _elapsed)
	if river_mat != null:
		river_mat.set_shader_parameter("u_time", _elapsed)
	if fps_label != null:
		fps_label.text = "%d FPS" % Engine.get_frames_per_second()
	for r_id in siege_rings_by_id.keys():
		var ring: MeshInstance3D = siege_rings_by_id[r_id]
		if ring != null and ring.visible:
			var pulse: float = 1.0 + sin(_elapsed * 3.8) * 0.08
			ring.scale = Vector3(pulse, 1.0, pulse)
	_update_floating_labels()

func get_scene_metrics() -> Dictionary:
	return _metrics

func _setup_environment() -> void:
	world_env = WorldEnvironment.new()
	world_env.name = "WorldEnvironment"
	var env := Environment.new()
	var sky := Sky.new()
	var phys_sky := PhysicalSkyMaterial.new()
	phys_sky.rayleigh_coefficient = 2.0
	phys_sky.mie_coefficient = 0.005
	phys_sky.sun_disk_scale = 1.4
	phys_sky.ground_color = Color(0.16, 0.14, 0.11, 1.0)
	sky.sky_material = phys_sky
	env.sky = sky
	env.background_mode = Environment.BG_SKY
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_sky_contribution = 0.72
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.96
	env.ssao_enabled = true
	env.ssao_radius = 1.15
	env.ssao_intensity = 1.35
	env.glow_enabled = true
	env.glow_intensity = 0.25
	env.fog_enabled = true
	env.fog_light_color = Color(0.74, 0.83, 0.92, 1.0)
	env.fog_density = 0.0026
	world_env.environment = env
	add_child(world_env)

	sun_light = DirectionalLight3D.new()
	sun_light.name = "SunLight"
	sun_light.light_color = Color(1.0, 0.95, 0.86, 1.0)
	sun_light.light_energy = 1.85
	sun_light.shadow_enabled = true
	sun_light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun_light.directional_shadow_max_distance = 135.0
	sun_light.shadow_bias = 0.04
	sun_light.look_at_from_position(Vector3(-34.0, 42.0, -18.0), Vector3.ZERO, Vector3.UP)
	add_child(sun_light)

	var fill_light := DirectionalLight3D.new()
	fill_light.name = "SnowBounceFill"
	fill_light.light_color = Color(0.62, 0.78, 0.98, 1.0)
	fill_light.light_energy = 0.42
	fill_light.shadow_enabled = false
	fill_light.look_at_from_position(Vector3(28.0, 22.0, 26.0), Vector3.ZERO, Vector3.UP)
	add_child(fill_light)

func sample_terrain_y(wx: float, wz: float) -> float:
	if height_grid.is_empty():
		return 0.5
	var fx := clampf((wx + world_w * 0.5) / world_w, 0.0, 1.0) * float(grid_w - 1)
	var fz := clampf((wz + world_d * 0.5) / world_d, 0.0, 1.0) * float(grid_h - 1)
	var ix := mini(grid_w - 2, int(floor(fx)))
	var iz := mini(grid_h - 2, int(floor(fz)))
	var tx := fx - float(ix)
	var tz := fz - float(iz)
	var row0 := iz * grid_w + ix
	var row1 := (iz + 1) * grid_w + ix
	var v00 := height_grid[row0]
	var v10 := height_grid[row0 + 1]
	var v01 := height_grid[row1]
	var v11 := height_grid[row1 + 1]
	return lerpf(lerpf(v00, v10, tx), lerpf(v01, v11, tx), tz)

func sample_mask_rgba(wx: float, wz: float) -> Color:
	if mask_bytes.is_empty():
		return Color(0, 0, 0.5, 0)
	var gx := clampi(int(round(((wx + world_w * 0.5) / world_w) * float(grid_w - 1))), 0, grid_w - 1)
	var gz := clampi(int(round(((wz + world_d * 0.5) / world_d) * float(grid_h - 1))), 0, grid_h - 1)
	var idx := (gz * grid_w + gx) * 4
	return Color(
		float(mask_bytes[idx]) / 255.0,
		float(mask_bytes[idx + 1]) / 255.0,
		float(mask_bytes[idx + 2]) / 255.0,
		float(mask_bytes[idx + 3]) / 255.0
	)

func _build_terrain() -> void:
	var meta: Dictionary = GameState.terrain_meta if GameState != null else {}
	grid_w = int(meta.get("grid_w", 361))
	grid_h = int(meta.get("grid_h", 241))
	world_w = float(meta.get("world_w", 70.0))
	world_d = float(meta.get("world_d", 46.0))

	var h_file := FileAccess.open("res://data/caucasus_terrain_grid.bin", FileAccess.READ)
	if h_file == null:
		push_error("Missing caucasus_terrain_grid.bin")
		return
	var h_raw := h_file.get_buffer(grid_w * grid_h * 4)
	height_grid = h_raw.to_float32_array()

	var m_file := FileAccess.open("res://data/caucasus_masks_grid.bin", FileAccess.READ)
	if m_file != null:
		mask_bytes = m_file.get_buffer(grid_w * grid_h * 4)

	var verts := PackedVector3Array()
	verts.resize(grid_w * grid_h)
	var normals := PackedVector3Array()
	normals.resize(grid_w * grid_h)
	var uvs := PackedVector2Array()
	uvs.resize(grid_w * grid_h)

	var dx := world_w / float(grid_w - 1)
	var dz := world_d / float(grid_h - 1)

	for gz in range(grid_h):
		var v := float(gz) / float(grid_h - 1)
		var wz := -world_d * 0.5 + v * world_d
		for gx in range(grid_w):
			var u := float(gx) / float(grid_w - 1)
			var wx := -world_w * 0.5 + u * world_w
			var idx := gz * grid_w + gx
			verts[idx] = Vector3(wx, height_grid[idx], wz)
			uvs[idx] = Vector2(u, v)

	for gz in range(grid_h):
		var gz_u := maxi(0, gz - 1)
		var gz_d := mini(grid_h - 1, gz + 1)
		for gx in range(grid_w):
			var gx_l := maxi(0, gx - 1)
			var gx_r := mini(grid_w - 1, gx + 1)
			var h_l := height_grid[gz * grid_w + gx_l]
			var h_r := height_grid[gz * grid_w + gx_r]
			var h_u := height_grid[gz_u * grid_w + gx]
			var h_d := height_grid[gz_d * grid_w + gx]
			var n := Vector3((h_l - h_r) / (2.0 * dx), 1.0, (h_u - h_d) / (2.0 * dz)).normalized()
			normals[gz * grid_w + gx] = n

	var quad_count := (grid_w - 1) * (grid_h - 1)
	var indices := PackedInt32Array()
	indices.resize(quad_count * 6)
	var ptr := 0
	for gz in range(grid_h - 1):
		for gx in range(grid_w - 1):
			var a := gz * grid_w + gx
			var b := a + 1
			var c := (gz + 1) * grid_w + gx
			var d := c + 1
			indices[ptr] = a
			indices[ptr + 1] = b
			indices[ptr + 2] = c
			indices[ptr + 3] = b
			indices[ptr + 4] = d
			indices[ptr + 5] = c
			ptr += 6

	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices

	var arr_mesh := ArrayMesh.new()
	arr_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)

	terrain_mat = ShaderMaterial.new()
	terrain_mat.shader = load("res://shaders/caucasus_terrain.gdshader")
	if not mask_bytes.is_empty():
		var mask_img := Image.create_from_data(grid_w, grid_h, false, Image.FORMAT_RGBA8, mask_bytes)
		var mask_tex := ImageTexture.create_from_image(mask_img)
		terrain_mat.set_shader_parameter("u_mask_tex", mask_tex)

	var rock_diff: Variant = ResourceLoader.load("res://assets/textures/pbr/rock_diff.jpg") if ResourceLoader.exists("res://assets/textures/pbr/rock_diff.jpg") else null
	var rock_arm: Variant = ResourceLoader.load("res://assets/textures/pbr/rock_arm.jpg") if ResourceLoader.exists("res://assets/textures/pbr/rock_arm.jpg") else null
	var grass_diff: Variant = ResourceLoader.load("res://assets/textures/pbr/grass_diff.jpg") if ResourceLoader.exists("res://assets/textures/pbr/grass_diff.jpg") else null
	var mud_diff: Variant = ResourceLoader.load("res://assets/textures/pbr/mud_diff.jpg") if ResourceLoader.exists("res://assets/textures/pbr/mud_diff.jpg") else null

	if rock_diff != null and rock_arm != null and grass_diff != null and mud_diff != null:
		terrain_mat.set_shader_parameter("u_has_pbr", 1.0)
		terrain_mat.set_shader_parameter("u_rock_diff", rock_diff)
		terrain_mat.set_shader_parameter("u_rock_arm", rock_arm)
		terrain_mat.set_shader_parameter("u_grass_diff", grass_diff)
		terrain_mat.set_shader_parameter("u_mud_diff", mud_diff)

	terrain_mesh_inst = MeshInstance3D.new()
	terrain_mesh_inst.name = "CaucasusTerrain"
	terrain_mesh_inst.mesh = arr_mesh
	terrain_mesh_inst.material_override = terrain_mat
	terrain_mesh_inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(terrain_mesh_inst)

	# Dark oak & bronze tabletop surround frame
	var apron := MeshInstance3D.new()
	apron.name = "TabletopApron"
	var box := BoxMesh.new()
	box.size = Vector3(world_w + 1.8, 1.4, world_d + 1.8)
	apron.mesh = box
	apron.position = Vector3(0.0, -0.72, 0.0)
	var apron_mat := StandardMaterial3D.new()
	apron_mat.albedo_color = Color(0.11, 0.08, 0.06, 1.0)
	apron_mat.roughness = 0.72
	apron.material_override = apron_mat
	add_child(apron)

	_metrics["terrain_vertices"] = verts.size()
	_metrics["terrain_triangles"] = indices.size() / 3

func _build_rivers() -> void:
	rivers_group = Node3D.new()
	rivers_group.name = "CaucasusRivers"
	add_child(rivers_group)

	if not FileAccess.file_exists("res://data/caucasus_rivers.json"):
		push_warning("Missing caucasus_rivers.json")
		return

	var raw_txt := FileAccess.get_file_as_string("res://data/caucasus_rivers.json")
	var parsed: Variant = JSON.parse_string(raw_txt)
	if typeof(parsed) != TYPE_ARRAY:
		return

	river_mat = ShaderMaterial.new()
	river_mat.shader = load("res://shaders/caucasus_river.gdshader")

	var river_arr: Array = parsed
	for r_item in river_arr:
		var r_dict: Dictionary = r_item
		var pos_a: Array = r_dict.get("positions", [])
		var uv_a: Array = r_dict.get("uvs", [])
		var rap_a: Array = r_dict.get("rapids", [])
		var prog_a: Array = r_dict.get("progress", [])
		var idx_a: Array = r_dict.get("indices", [])
		var v_count := rap_a.size()
		if v_count == 0 or idx_a.is_empty():
			continue

		var verts := PackedVector3Array()
		verts.resize(v_count)
		var normals := PackedVector3Array()
		normals.resize(v_count)
		var uvs := PackedVector2Array()
		uvs.resize(v_count)
		var colors := PackedColorArray()
		colors.resize(v_count)

		for i in range(v_count):
			verts[i] = Vector3(float(pos_a[i * 3]), float(pos_a[i * 3 + 1]), float(pos_a[i * 3 + 2]))
			normals[i] = Vector3.UP
			uvs[i] = Vector2(float(uv_a[i * 2]), float(uv_a[i * 2 + 1]))
			colors[i] = Color(float(rap_a[i]), float(prog_a[i]), 0.0, 1.0)

		var indices := PackedInt32Array()
		indices.resize(idx_a.size())
		for j in range(idx_a.size()):
			indices[j] = int(idx_a[j])

		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = verts
		arrays[Mesh.ARRAY_NORMAL] = normals
		arrays[Mesh.ARRAY_TEX_UV] = uvs
		arrays[Mesh.ARRAY_COLOR] = colors
		arrays[Mesh.ARRAY_INDEX] = indices

		var r_mesh := ArrayMesh.new()
		r_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)

		var mi := MeshInstance3D.new()
		mi.name = "River_%s" % String(r_dict.get("id", "river"))
		mi.mesh = r_mesh
		mi.material_override = river_mat
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		rivers_group.add_child(mi)

	_metrics["rivers_count"] = river_arr.size()

func _build_bridges_and_structures() -> void:
	structures_group = Node3D.new()
	structures_group.name = "FortressesAndBridges"
	add_child(structures_group)

	var entities: Dictionary = GameState.theater_entities if GameState != null else {}

	# 1. All 4 stone arch bridges snapped to Iteration #50 river channels
	var bridges: Array = entities.get("river_bridges", [])
	var bridge_ok := 0
	for br_var in bridges:
		var br: Dictionary = br_var
		var wx := float(br.get("wx", 0.0))
		var wy := float(br.get("wy", 0.35))
		var wz := float(br.get("wz", 0.0))
		var yaw := float(br.get("bridge_yaw", 0.0))
		var sc := float(br.get("arch_span_scale", 1.15))
		var b_inst := StudioTuner.extract_bridge_pair(MODEL_PATHS["fortress_pack"], sc)
		if b_inst != null:
			b_inst.name = "Bridge_%s" % String(br.get("id", "br"))
			b_inst.position = Vector3(wx, wy, wz)
			b_inst.rotation.y = yaw
			structures_group.add_child(b_inst)
			bridge_ok += 1
			floating_markers.append({
				"pos": Vector3(wx, wy + 1.45, wz),
				"text": String(br.get("badgeRu", "Мост")),
				"color": Color(0.56, 0.84, 0.98),
			})

	# 2. All 10 Naibate capitals / citadels (Imam's capital in Dargo-Vedeno, mosque in Salty/Gergebil, stone towers elsewhere)
	var naibates: Array = entities.get("naibates", [])
	var forts_ok := 0
	for nb_var in naibates:
		var nb: Dictionary = nb_var
		var nb_id := String(nb.get("id", ""))
		var wx := float(nb.get("wx", 0.0))
		var wz := float(nb.get("wz", 0.0))
		var wy := sample_terrain_y(wx, wz)
		var is_cap := (nb_id == "vedeno")
		var is_mosque := (nb_id == "gergebil" or nb_id == "andalal")
		var model_key := "fort_capital" if is_cap else ("fort_mosque" if is_mosque else "fort_tower")
		var desired_scale := 0.34 if is_cap else (0.33 if is_mosque else 0.36)
		var inst := StudioTuner.load_and_tune(MODEL_PATHS[model_key], desired_scale, "")
		if inst != null:
			inst.name = "Naibate_%s" % nb_id
			inst.position = Vector3(wx, wy - 0.02, wz)
			inst.rotation.y = float(abs(nb_id.hash()) % 628) * 0.01
			structures_group.add_child(inst)
			forts_ok += 1
			floating_markers.append({
				"kind": "naibate",
				"naibate_id": nb_id,
				"pos": Vector3(wx, wy + (3.2 if is_cap else 2.65), wz),
				"text": String(nb.get("name", nb_id)).split(" ")[0],
				"color": Color(0.98, 0.80, 0.35) if is_cap else Color(0.75, 0.93, 0.72),
			})
			var siege_ring: MeshInstance3D = MeshInstance3D.new()
			siege_ring.name = "SiegeHalo_%s" % nb_id
			var torus: TorusMesh = TorusMesh.new()
			torus.inner_radius = 1.42
			torus.outer_radius = 1.68
			torus.rings = 24
			torus.ring_segments = 12
			siege_ring.mesh = torus
			var s_mat: StandardMaterial3D = StandardMaterial3D.new()
			s_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			s_mat.albedo_color = Color(0.96, 0.18, 0.14, 0.95)
			siege_ring.material_override = s_mat
			siege_ring.position = Vector3(wx, wy + 0.16, wz)
			siege_ring.visible = bool(nb.get("underSiege", false))
			structures_group.add_child(siege_ring)
			siege_rings_by_id[nb_id] = siege_ring

	# 3. Imperial Russian Cordon Star Fortresses (Vnezapnaya, Groznaya, Temir-Khan-Shura) with historic St. Andrew's cross flag
	var cordons: Array = entities.get("cordon_fortresses", [])
	for f_idx in range(cordons.size()):
		var fort: Dictionary = cordons[f_idx]
		var wx := float(fort.get("wx", 0.0))
		var wz := float(fort.get("wz", 0.0))
		var wy := sample_terrain_y(wx, wz)
		var f_inst := StudioTuner.load_and_tune(MODEL_PATHS["fort_imperial"], 0.334, "")
		if f_inst != null:
			f_inst.name = "Fortress_%s" % String(fort.get("id", "cordon"))
			f_inst.position = Vector3(wx, wy - 0.02, wz)
			f_inst.rotation.y = float(f_idx) * 0.48
			structures_group.add_child(f_inst)
			forts_ok += 1
			floating_markers.append({
				"pos": Vector3(wx, wy + 2.4, wz),
				"text": String(fort.get("nameRu", "Крепость")),
				"color": Color(0.96, 0.56, 0.56),
			})

	_metrics["bridges_count"] = bridge_ok
	_metrics["fortresses_count"] = forts_ok

func _build_heroes_and_troops() -> void:
	units_group = Node3D.new()
	units_group.name = "HeroesAndTroops"
	add_child(units_group)

	var entities: Dictionary = GameState.theater_entities if GameState != null else {}
	var placed := 0

	# Ceremonial guard: Imam Shamil on white horse right next to actual Dargo-Vedeno capital!
	var vedeno_wx := -18.5
	var vedeno_wz := -3.5
	var naibates_list: Array = entities.get("naibates", [])
	for nb_v in naibates_list:
		var nb_d: Dictionary = nb_v
		if String(nb_d.get("id", "")) == "vedeno":
			vedeno_wx = float(nb_d.get("wx", -18.5))
			vedeno_wz = float(nb_d.get("wz", -3.5))
			break

	var shamil_wx := vedeno_wx + 1.35
	var shamil_wz := vedeno_wz + 1.05
	var shamil_wy := sample_terrain_y(shamil_wx, shamil_wz)
	_dynamic_presets["shamil_vedeno"] = {
		"label": "Шамиль и Ведено",
		"yaw": 2.62,
		"pitch": 0.48,
		"radius": 7.6,
		"target": Vector3(vedeno_wx + 0.15, sample_terrain_y(vedeno_wx, vedeno_wz) + 0.65, vedeno_wz + 0.55),
	}
	var shamil := StudioTuner.load_and_tune(MODEL_PATHS["hero_shamil"], 0.92, "Idle")
	if shamil != null:
		shamil.name = "Ceremonial_ImamShamil"
		shamil.position = Vector3(shamil_wx, shamil_wy - 0.02, shamil_wz)
		shamil.rotation.y = 0.55
		units_group.add_child(shamil)
		placed += 1
		floating_markers.append({
			"pos": Vector3(shamil_wx, shamil_wy + 2.55, shamil_wz),
			"text": "Имам Шамиль",
			"color": Color(0.99, 0.85, 0.40),
		})

	# Field units (Hadji-Murat, Baysungur, Chapar, Artillery, Wagon Caravan, etc.)
	var units: Array = entities.get("field_units", [])
	for u_var in units:
		var u: Dictionary = u_var
		var u_id := String(u.get("id", ""))
		var u_type := String(u.get("type", ""))
		var badge := String(u.get("badgeRu", ""))
		var wx := float(u.get("wx", 0.0))
		var wz := float(u.get("wz", 0.0))
		var wy := sample_terrain_y(wx, wz)

		var model_key := "infantry_murids"
		var desired_scale := 0.84
		if u_id.contains("hadji"):
			model_key = "hero_hadji_murat"
			desired_scale = 0.92
		elif u_id.contains("baysungur"):
			model_key = "hero_baysungur"
			desired_scale = 0.92
		elif u_id.contains("chapar") or u_type == "cavalry":
			model_key = "hero_murtazek"
			desired_scale = 0.92
		elif u_type == "artillery" or badge.to_lower().contains("артил"):
			model_key = "artillery_imamat"
			desired_scale = 0.82
		elif u_type == "wagon" or u_type == "caravan" or badge.to_lower().contains("караван"):
			model_key = "convoy_imamat"
			desired_scale = 0.52

		var inst := StudioTuner.load_and_tune(MODEL_PATHS[model_key], desired_scale, "Idle")
		if inst != null:
			inst.name = "Unit_%s" % u_id
			inst.position = Vector3(wx, wy - 0.02, wz)
			inst.rotation.y = 0.4 if wx > 0.0 else -0.45
			units_group.add_child(inst)
			placed += 1
			if not badge.is_empty():
				floating_markers.append({
					"pos": Vector3(wx, wy + 2.1, wz),
					"text": badge,
					"color": Color(0.55, 0.94, 0.72),
				})

	# Imperial columns: infantry jaegers, artillery unicorn & supply wagons near Cordon (nudged onto dry bank!)
	var columns: Array = entities.get("imperial_columns", [])
	for c_idx in range(columns.size()):
		var col: Dictionary = columns[c_idx]
		var col_id := String(col.get("id", "col"))
		var wx := float(col.get("wx", 0.0))
		var wz := float(col.get("wz", 0.0))
		# Keep columns on dry bank if close to Sunzha/Argun water channel
		if sample_mask_rgba(wx, wz).r > 0.25:
			wx -= 1.4
			wz += 1.2
		var wy := sample_terrain_y(wx, wz)

		var cluster: Node3D = Node3D.new()
		cluster.name = "ColCluster_%s" % col_id
		cluster.position = Vector3(wx, wy - 0.02, wz)
		units_group.add_child(cluster)
		column_nodes_by_id[col_id] = cluster

		var jaeger := StudioTuner.load_and_tune(MODEL_PATHS["infantry_imperial"], 0.84, "Idle")
		if jaeger != null:
			jaeger.name = "ImpInf_%s" % col_id
			jaeger.position = Vector3.ZERO
			jaeger.rotation.y = 0.1
			cluster.add_child(jaeger)
			placed += 1

		if c_idx < 2:
			var gun := StudioTuner.load_and_tune(MODEL_PATHS["artillery_imperial"], 0.82, "Idle")
			if gun != null:
				gun.name = "ImpGun_%s" % col_id
				gun.position = Vector3(-0.95, sample_terrain_y(wx - 0.95, wz + 0.55) - wy, 0.55)
				gun.rotation.y = 0.2
				cluster.add_child(gun)
				placed += 1

			var wag := StudioTuner.load_and_tune(MODEL_PATHS["convoy_imperial"], 0.50, "Idle")
			if wag != null:
				wag.name = "ImpWagon_%s" % col_id
				wag.position = Vector3(0.95, sample_terrain_y(wx + 0.95, wz + 0.75) - wy, 0.75)
				wag.rotation.y = -0.3
				cluster.add_child(wag)
				placed += 1

		var col_marker: Dictionary = {
			"kind": "column",
			"col_id": col_id,
			"pos": Vector3(wx, wy + 2.25, wz),
			"text": String(col.get("nameRu", "Колонна РИ")),
			"color": Color(0.98, 0.58, 0.50),
		}
		floating_markers.append(col_marker)
		column_markers_by_id[col_id] = col_marker

	# Ensure Murids infantry + artillery are also clearly visible by Dargo-Vedeno
	var murid_wx := vedeno_wx - 1.25
	var murid_wz := vedeno_wz + 1.15
	var murids := StudioTuner.load_and_tune(MODEL_PATHS["infantry_murids"], 0.84, "Idle")
	if murids != null:
		murids.name = "Guard_Murids_Vedeno"
		murids.position = Vector3(murid_wx, sample_terrain_y(murid_wx, murid_wz) - 0.02, murid_wz)
		murids.rotation.y = -0.35
		units_group.add_child(murids)
		placed += 1

	var vedeno_gun_wx := vedeno_wx - 0.25
	var vedeno_gun_wz := vedeno_wz + 1.55
	var vedeno_gun := StudioTuner.load_and_tune(MODEL_PATHS["artillery_imamat"], 0.82, "Idle")
	if vedeno_gun != null:
		vedeno_gun.name = "Guard_Artillery_Vedeno"
		vedeno_gun.position = Vector3(vedeno_gun_wx, sample_terrain_y(vedeno_gun_wx, vedeno_gun_wz) - 0.02, vedeno_gun_wz)
		vedeno_gun.rotation.y = 0.25
		units_group.add_child(vedeno_gun)
		placed += 1

	_metrics["units_count"] = placed

func _build_forests() -> void:
	forest_group = Node3D.new()
	forest_group.name = "CaucasusForests"
	add_child(forest_group)

	var clearings: Array = GameState.terrain_meta.get("clearings", [])
	var cedar_transforms: Array[Transform3D] = []
	var walnut_transforms: Array[Transform3D] = []

	var rng := RandomNumberGenerator.new()
	rng.seed = 18450614

	for _attempt in range(5200):
		if cedar_transforms.size() >= 950 and walnut_transforms.size() >= 850:
			break
		var wx := rng.randf_range(-33.2, 32.5)
		var wz := rng.randf_range(-20.5, 20.5)
		var wy := sample_terrain_y(wx, wz)
		if wy < 0.28 or wy > 4.6:
			continue

		var mask := sample_mask_rgba(wx, wz)
		if mask.r > 0.24 or mask.g > 0.38:
			continue

		# Approximate slope check from neighbors
		var h_x := sample_terrain_y(wx + 0.35, wz) - sample_terrain_y(wx - 0.35, wz)
		var h_z := sample_terrain_y(wx, wz + 0.35) - sample_terrain_y(wx, wz - 0.35)
		if sqrt(h_x * h_x + h_z * h_z) > 0.42:
			continue

		var blocked := false
		for cl_var in clearings:
			var cl: Dictionary = cl_var
			var dx := wx - float(cl.get("wx", 0.0))
			var dz := wz - float(cl.get("wz", 0.0))
			var rad := float(cl.get("r", 2.0))
			if dx * dx + dz * dz < rad * rad:
				blocked = true
				break
		if blocked:
			continue

		# Higher foothills/canyons favor Caucasian cedar; Ichkeria/valleys favor broad walnut/beech
		var is_ichkeria := (wx < 4.0 and wz > -10.5 and wz < 7.0 and wy < 2.9)
		var is_cedar := (wy > 2.2) or (not is_ichkeria and rng.randf() < 0.62)

		var sc := rng.randf_range(0.28, 0.46)
		var rot_y := rng.randf_range(0.0, TAU)
		var basis := Basis(Vector3.UP, rot_y).scaled(Vector3(sc, sc * rng.randf_range(0.88, 1.18), sc))
		var xform := Transform3D(basis, Vector3(wx, wy - 0.03, wz))

		if is_cedar and cedar_transforms.size() < 950:
			cedar_transforms.append(xform)
		elif walnut_transforms.size() < 850:
			walnut_transforms.append(xform)

	var cedar_mm := _make_tree_multimesh("CaucasianCedarForest", _create_cedar_mesh(), cedar_transforms)
	var walnut_mm := _make_tree_multimesh("WalnutBeechForest", _create_walnut_mesh(), walnut_transforms)
	forest_group.add_child(cedar_mm)
	forest_group.add_child(walnut_mm)
	_metrics["trees_total"] = cedar_transforms.size() + walnut_transforms.size()

func _make_tree_multimesh(node_name: String, tree_mesh: Mesh, transforms: Array[Transform3D]) -> MultiMeshInstance3D:
	var mmi := MultiMeshInstance3D.new()
	mmi.name = node_name
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = tree_mesh
	mm.instance_count = transforms.size()
	for i in range(transforms.size()):
		mm.set_instance_transform(i, transforms[i])
	mmi.multimesh = mm
	return mmi

func _create_cedar_mesh() -> ArrayMesh:
	var mesh := ArrayMesh.new()
	var bark_mat := StandardMaterial3D.new()
	bark_mat.albedo_color = Color(0.28, 0.19, 0.12)
	bark_mat.roughness = 0.92

	var st_bark := SurfaceTool.new()
	st_bark.begin(Mesh.PRIMITIVE_TRIANGLES)
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.07
	trunk.bottom_radius = 0.13
	trunk.height = 1.0
	trunk.radial_segments = 6
	st_bark.append_from(trunk, 0, Transform3D(Basis.IDENTITY, Vector3(0.0, 0.45, 0.0)))
	st_bark.generate_normals()
	st_bark.commit(mesh)
	mesh.surface_set_material(0, bark_mat)

	var pine_colors := [
		Color(0.09, 0.25, 0.11),
		Color(0.12, 0.32, 0.14),
		Color(0.17, 0.39, 0.18),
	]
	for tier in range(3):
		var st_fol := SurfaceTool.new()
		st_fol.begin(Mesh.PRIMITIVE_TRIANGLES)
		var cone := CylinderMesh.new()
		cone.top_radius = 0.02
		cone.bottom_radius = 0.72 - float(tier) * 0.14
		cone.height = 0.78 - float(tier) * 0.08
		cone.radial_segments = 7
		st_fol.append_from(cone, 0, Transform3D(Basis.IDENTITY, Vector3(0.0, 0.72 + float(tier) * 0.42, 0.0)))
		st_fol.generate_normals()
		st_fol.commit(mesh)
		var fol_mat := StandardMaterial3D.new()
		fol_mat.albedo_color = pine_colors[tier]
		fol_mat.roughness = 0.86
		mesh.surface_set_material(tier + 1, fol_mat)

	return mesh

func _create_walnut_mesh() -> ArrayMesh:
	var mesh := ArrayMesh.new()
	var bark_mat := StandardMaterial3D.new()
	bark_mat.albedo_color = Color(0.30, 0.22, 0.14)
	bark_mat.roughness = 0.92

	var st_bark := SurfaceTool.new()
	st_bark.begin(Mesh.PRIMITIVE_TRIANGLES)
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.08
	trunk.bottom_radius = 0.15
	trunk.height = 0.78
	trunk.radial_segments = 6
	st_bark.append_from(trunk, 0, Transform3D(Basis.IDENTITY, Vector3(0.0, 0.38, 0.0)))
	st_bark.generate_normals()
	st_bark.commit(mesh)
	mesh.surface_set_material(0, bark_mat)

	var st_fol := SurfaceTool.new()
	st_fol.begin(Mesh.PRIMITIVE_TRIANGLES)
	var crown_offsets := [
		Vector3(0.0, 1.08, 0.0),
		Vector3(-0.34, 0.92, 0.18),
		Vector3(0.32, 0.95, -0.16),
	]
	var crown_radii := [0.68, 0.46, 0.48]
	for idx in range(crown_offsets.size()):
		var sph := SphereMesh.new()
		sph.radius = crown_radii[idx]
		sph.height = crown_radii[idx] * 1.48
		sph.radial_segments = 8
		sph.rings = 5
		st_fol.append_from(sph, 0, Transform3D(Basis.IDENTITY, crown_offsets[idx]))
	st_fol.generate_normals()
	st_fol.commit(mesh)
	var fol_mat := StandardMaterial3D.new()
	fol_mat.albedo_color = Color(0.18, 0.36, 0.13)
	fol_mat.roughness = 0.88
	mesh.surface_set_material(1, fol_mat)
	return mesh

func _setup_hud() -> void:
	var marker_canvas: CanvasLayer = CanvasLayer.new()
	marker_canvas.name = "MarkerLayer"
	marker_canvas.layer = 1
	add_child(marker_canvas)

	label_layer = Control.new()
	label_layer.name = "FloatingMarkers"
	label_layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	label_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	marker_canvas.add_child(label_layer)

	for m in floating_markers:
		if String(m.get("kind", "")) == "naibate":
			var nb_id: String = String(m.get("naibate_id", ""))
			var btn: Button = Button.new()
			btn.text = String(m["text"])
			btn.add_theme_font_size_override("font_size", 11)
			btn.pressed.connect(_on_naibate_marker_clicked.bind(nb_id))
			m["control"] = btn
			naibate_markers_by_id[nb_id] = m
			label_layer.add_child(btn)
		else:
			var lbl: Label = Label.new()
			lbl.text = String(m["text"])
			lbl.add_theme_font_size_override("font_size", 10)
			lbl.add_theme_color_override("font_color", m["color"])
			lbl.add_theme_color_override("font_outline_color", Color(0.04, 0.03, 0.02, 0.95))
			lbl.add_theme_constant_override("outline_size", 4)
			lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
			m["control"] = lbl
			label_layer.add_child(lbl)

	var preset_list: Array = []
	for pk in ["overview", "cordon_sulak", "sulak_bridge", "shamil_vedeno", "groznaya_troops", "avaria_salty"]:
		if _dynamic_presets.has(pk):
			var d: Dictionary = _dynamic_presets[pk]
			preset_list.append({"key": pk, "label": String(d.get("label", pk)).split(" ")[0]})

	divan_hud = DivanHudScript.new(preset_list)
	divan_hud.name = "HudLayer"
	add_child(divan_hud)
	divan_hud.camera_preset_requested.connect(_on_preset_clicked)
	fps_label = divan_hud.fps_label

func _on_naibate_marker_clicked(nb_id: String) -> void:
	if GameState != null:
		GameState.select_naibate(nb_id)
		var n: Dictionary = GameState.get_naibate_by_id(nb_id)
		if not n.is_empty() and camera_rig != null:
			var wx: float = float(n.get("wx", 0.0))
			var wz: float = float(n.get("wz", 0.0))
			var wy: float = sample_terrain_y(wx, wz)
			camera_rig.glide_to(0.15, 0.52, 13.5, Vector3(wx, wy + 0.8, wz))

func _sync_3d_campaign_state() -> void:
	if GameState == null:
		return
	for n_var in GameState.naibates:
		if not (n_var is Dictionary):
			continue
		var n: Dictionary = n_var
		var nid: String = String(n.get("id", ""))
		var under_siege: bool = bool(n.get("underSiege", false))
		var is_selected: bool = (nid == GameState.selected_naibate_id)

		if siege_rings_by_id.has(nid):
			var ring: MeshInstance3D = siege_rings_by_id[nid]
			if ring != null:
				ring.visible = under_siege

		if naibate_markers_by_id.has(nid):
			var m: Dictionary = naibate_markers_by_id[nid]
			var btn_var: Variant = m.get("control")
			if btn_var is Button:
				var btn: Button = btn_var
				var base_name: String = String(n.get("name", nid)).split(" ")[0]
				btn.text = "🔥 %s" % base_name if under_siege else base_name
				var sb: StyleBoxFlat = StyleBoxFlat.new()
				sb.bg_color = Color(0.26, 0.07, 0.06, 0.88) if under_siege else (Color(0.24, 0.17, 0.07, 0.90) if is_selected else Color(0.06, 0.05, 0.04, 0.80))
				sb.border_color = Color(0.98, 0.30, 0.25, 0.95) if under_siege else (Color(0.98, 0.82, 0.42, 0.98) if is_selected else Color(0.55, 0.44, 0.24, 0.72))
				sb.set_border_width_all(2 if (is_selected or under_siege) else 1)
				sb.set_corner_radius_all(5)
				sb.set_content_margin_all(4)
				btn.add_theme_stylebox_override("normal", sb)
				btn.add_theme_stylebox_override("hover", sb)
				btn.add_theme_color_override("font_color", Color(1.0, 0.86, 0.52) if is_selected else (Color(1.0, 0.70, 0.65) if under_siege else Color(0.88, 0.92, 0.84)))

	for col_var in GameState.imperial_columns:
		if not (col_var is Dictionary):
			continue
		var col: Dictionary = col_var
		var cid: String = String(col.get("id", ""))
		if column_nodes_by_id.has(cid):
			var cluster: Node3D = column_nodes_by_id[cid]
			var wx: float = float(col.get("wx", cluster.position.x))
			var wz: float = float(col.get("wz", cluster.position.z))
			var wy: float = sample_terrain_y(wx, wz)
			cluster.position = Vector3(wx, wy - 0.02, wz)
			if column_markers_by_id.has(cid):
				var cm: Dictionary = column_markers_by_id[cid]
				cm["pos"] = Vector3(wx, wy + 2.25, wz)

func _on_turn_resolved_sync(_turn_num: int, _summary: Dictionary) -> void:
	_sync_3d_campaign_state()

func _update_floating_labels() -> void:
	if camera_rig == null:
		return
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	var right_limit: float = vp_size.x - 360.0
	var left_limit: float = 518.0 if (divan_hud != null and divan_hud.is_drawer_open()) else 12.0
	for m in floating_markers:
		var ctrl: Control = m.get("control")
		if ctrl == null:
			continue
		var wp: Vector3 = m["pos"]
		if camera_rig.is_position_behind(wp):
			ctrl.visible = false
			continue
		var sp: Vector2 = camera_rig.unproject_position(wp)
		if sp.x < left_limit or sp.y < 68.0 or sp.x > right_limit or sp.y > vp_size.y - 56.0:
			ctrl.visible = false
			continue
		ctrl.visible = true
		ctrl.position = sp - Vector2(ctrl.size.x * 0.5, 16.0)

func _run_qa_stage2_sequence() -> void:
	var out_dir: String = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f"
	var ov: Dictionary = _dynamic_presets["overview"]
	if camera_rig != null:
		camera_rig.snap_to(ov["yaw"], ov["pitch"], ov["radius"], ov["target"])
	if GameState != null:
		GameState.set_rng_seed(18450706)
		GameState.select_naibate("khunzakh")
	for _f in range(14):
		await get_tree().process_frame
	var img1: Image = get_viewport().get_texture().get_image()
	if img1 != null:
		var err1: int = img1.save_png(out_dir.path_join("godot4_stage2_hud_turn1.png"))
		print("QA_STAGE2_SHOT godot4_stage2_hud_turn1.png err=", err1)

	if GameState != null:
		GameState.dispatch_envoy("khunzakh", "raid", 15, 30, "fast_road")
		GameState.end_turn()
	if divan_hud != null:
		divan_hud.open_drawer("chronicle")
	for _f2 in range(14):
		await get_tree().process_frame
	var img2: Image = get_viewport().get_texture().get_image()
	if img2 != null:
		var err2: int = img2.save_png(out_dir.path_join("godot4_stage2_turn2_chronicle.png"))
		print("QA_STAGE2_SHOT godot4_stage2_turn2_chronicle.png err=", err2)

	if GameState != null:
		for n_var in GameState.nizams:
			if n_var is Dictionary and not bool((n_var as Dictionary).get("enacted", false)) and int((n_var as Dictionary).get("unlockTurn", 1)) <= GameState.turn:
				GameState.enact_nizam(String((n_var as Dictionary).get("id", "")))
				break
	if divan_hud != null:
		divan_hud.open_drawer("nizams")
	for _f3 in range(14):
		await get_tree().process_frame
	var img3: Image = get_viewport().get_texture().get_image()
	if img3 != null:
		var err3: int = img3.save_png(out_dir.path_join("godot4_stage2_nizams_drawer.png"))
		print("QA_STAGE2_SHOT godot4_stage2_nizams_drawer.png err=", err3)

	print("QA_STAGE2_DONE")
	get_tree().quit(0)

func _on_preset_clicked(preset_key: String) -> void:
	if camera_rig == null or not _dynamic_presets.has(preset_key):
		return
	var p: Dictionary = _dynamic_presets[preset_key]
	camera_rig.glide_to(p["yaw"], p["pitch"], p["radius"], p["target"])

func _on_season_changed(_phase: String, season_mix: float) -> void:
	if terrain_mat != null:
		terrain_mat.set_shader_parameter("u_season_mix", season_mix)
	if river_mat != null:
		river_mat.set_shader_parameter("u_season_mix", season_mix)

func _run_qa_screenshot_sequence() -> void:
	var shots := [
		["overview", "godot4_stage1_overview.png"],
		["cordon_sulak", "godot4_stage1_cordon_sulak.png"],
		["shamil_vedeno", "godot4_stage1_shamil_vedeno.png"],
		["groznaya_troops", "godot4_stage1_groznaya_troops.png"],
	]
	var out_dir := "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f"
	for item in shots:
		var p: Dictionary = _dynamic_presets[item[0]]
		if camera_rig != null:
			camera_rig.snap_to(p["yaw"], p["pitch"], p["radius"], p["target"])
		for _f in range(10):
			await get_tree().process_frame
		var img := get_viewport().get_texture().get_image()
		if img != null:
			var err := img.save_png(out_dir.path_join(item[1]))
			print("QA_SHOT ", item[1], " err=", err)
	get_tree().quit(0)
