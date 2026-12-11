class_name CombatVfx3D
extends Node3D

## Native Forward+ 3D combat VFX manager: cannon/mortar ballistic arcs,
## musket tracer volleys, shashka melee steel arcs, limestone boulder slides,
## and subterranean sapper camouflet blasts.

signal shake_requested(intensity: float)

var _projectiles: Array[Dictionary] = []
var _particles: Array[Dictionary] = []
var _rings: Array[Dictionary] = []
var _flashes: Array[Dictionary] = []


func _process(delta: float) -> void:
	_step_projectiles(delta)
	_step_particles(delta)
	_step_rings(delta)
	_step_flashes(delta)


func get_active_effect_count() -> int:
	return _projectiles.size() + _particles.size() + _rings.size() + _flashes.size()


func clear_all() -> void:
	for p in _projectiles:
		var node: Node3D = p.get("node")
		if node != null:
			node.queue_free()
	for pt in _particles:
		var node: Node3D = pt.get("node")
		if node != null:
			node.queue_free()
	for r in _rings:
		var node: Node3D = r.get("node")
		if node != null:
			node.queue_free()
	for fl in _flashes:
		var node: Node3D = fl.get("node")
		if node != null:
			node.queue_free()
	_projectiles.clear()
	_particles.clear()
	_rings.clear()
	_flashes.clear()


func spawn_cannon_arc(from_pos: Vector3, to_pos: Vector3, is_mortar: bool = false) -> void:
	_spawn_muzzle_flash(from_pos, Color(1.0, 0.72, 0.25), 4.5, 0.22)
	_spawn_smoke_cluster(from_pos + Vector3(0.0, 0.35, 0.0), 6, Color(0.84, 0.82, 0.78), 0.75)

	var shell: MeshInstance3D = MeshInstance3D.new()
	var sph: SphereMesh = SphereMesh.new()
	sph.radius = 0.24 if is_mortar else 0.18
	sph.height = sph.radius * 2.0
	shell.mesh = sph
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(1.0, 0.65, 0.18)
	shell.material_override = mat
	shell.position = from_pos + Vector3(0.0, 0.45, 0.0)
	add_child(shell)

	_projectiles.append({
		"kind": "cannon",
		"node": shell,
		"start": shell.position,
		"end": to_pos + Vector3(0.0, 0.25, 0.0),
		"arc_h": 6.4 if is_mortar else 3.2,
		"t": 0.0,
		"dur": 0.68 if is_mortar else 0.44,
		"trail_cd": 0.0,
		"explodes": true,
		"scale_mult": 1.35 if is_mortar else 1.0,
	})


func spawn_rifle_volley(from_pos: Vector3, to_pos: Vector3, count: int = 12, is_murid: bool = true) -> void:
	_spawn_muzzle_flash(from_pos, Color(1.0, 0.82, 0.42), 2.8, 0.14)
	_spawn_smoke_cluster(from_pos + Vector3(0.0, 0.45, 0.0), 8, Color(0.88, 0.88, 0.85), 0.55)

	var tint: Color = Color(1.0, 0.88, 0.42) if is_murid else Color(1.0, 0.45, 0.26)
	for i in range(count):
		var jitter_src: Vector3 = Vector3(randf_range(-1.6, 1.6), randf_range(0.3, 0.9), randf_range(-1.6, 1.6))
		var jitter_dst: Vector3 = Vector3(randf_range(-2.2, 2.2), randf_range(0.2, 1.0), randf_range(-2.2, 2.2))
		var s_pos: Vector3 = from_pos + jitter_src
		var e_pos: Vector3 = to_pos + jitter_dst

		var bolt: MeshInstance3D = MeshInstance3D.new()
		var box: BoxMesh = BoxMesh.new()
		box.size = Vector3(0.06, 0.06, 0.72)
		bolt.mesh = box
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = tint
		bolt.material_override = mat
		bolt.position = s_pos
		add_child(bolt)
		if e_pos.distance_to(s_pos) > 0.1:
			bolt.look_at(e_pos, Vector3.UP)

		_projectiles.append({
			"kind": "tracer",
			"node": bolt,
			"start": s_pos,
			"end": e_pos,
			"arc_h": 0.45,
			"t": -float(i) * 0.025,
			"dur": 0.28,
			"trail_cd": 99.0,
			"explodes": false,
			"scale_mult": 0.35,
		})


func spawn_shashka_charge(from_pos: Vector3, to_pos: Vector3) -> void:
	var clash_pos: Vector3 = from_pos.lerp(to_pos, 0.58)
	_spawn_smoke_cluster(clash_pos, 10, Color(0.76, 0.68, 0.52), 0.9)
	_spawn_ring(clash_pos + Vector3(0.0, 0.2, 0.0), Color(1.0, 0.85, 0.38), 3.6, 0.55)

	for i in range(6):
		var arc: MeshInstance3D = MeshInstance3D.new()
		var torus: TorusMesh = TorusMesh.new()
		torus.inner_radius = 0.42
		torus.outer_radius = 0.49
		torus.rings = 14
		torus.ring_segments = 8
		arc.mesh = torus
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color(0.92, 0.96, 1.0, 0.85)
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		arc.material_override = mat
		arc.position = clash_pos + Vector3(randf_range(-1.4, 1.4), 0.55 + randf_range(0.0, 0.6), randf_range(-1.4, 1.4))
		arc.rotation = Vector3(randf_range(-0.5, 0.5), randf_range(0.0, TAU), randf_range(-0.4, 0.4))
		add_child(arc)

		_particles.append({
			"node": arc,
			"mat": mat,
			"vel": Vector3(randf_range(-1.2, 1.2), 1.1, randf_range(-1.2, 1.2)),
			"spin": Vector3(0.0, 12.0, 2.0),
			"age": 0.0,
			"life": 0.36,
			"grow": 1.3,
		})

	shake_requested.emit(0.22)


func spawn_boulder_slide(from_pos: Vector3, to_pos: Vector3, count: int = 8) -> void:
	_spawn_smoke_cluster(from_pos + Vector3(0.0, 0.3, 0.0), 6, Color(0.68, 0.64, 0.58), 0.9)
	for i in range(count):
		var rock: MeshInstance3D = MeshInstance3D.new()
		var box: BoxMesh = BoxMesh.new()
		var sz: float = randf_range(0.32, 0.58)
		box.size = Vector3(sz, sz * 0.82, sz * 0.95)
		rock.mesh = box
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.albedo_color = Color(0.46, 0.44, 0.40)
		mat.roughness = 0.92
		rock.material_override = mat
		var s_pos: Vector3 = from_pos + Vector3(randf_range(-2.2, 2.2), 0.5, randf_range(-2.2, 2.2))
		var e_pos: Vector3 = to_pos + Vector3(randf_range(-2.4, 2.4), 0.25, randf_range(-2.4, 2.4))
		rock.position = s_pos
		add_child(rock)

		_projectiles.append({
			"kind": "boulder",
			"node": rock,
			"start": s_pos,
			"end": e_pos,
			"arc_h": 1.4,
			"t": -float(i) * 0.06,
			"dur": 0.72,
			"trail_cd": 0.08,
			"explodes": false,
			"scale_mult": 0.8,
		})

	shake_requested.emit(0.30)


func spawn_camouflet_blast(pos: Vector3) -> void:
	spawn_explosion(pos, 1.25)
	_spawn_ring(pos + Vector3(0.0, 0.25, 0.0), Color(1.0, 0.42, 0.14), 4.6, 0.68)
	# Tall vertical earth & smoke plume
	for i in range(14):
		_spawn_single_particle(
			pos + Vector3(randf_range(-0.7, 0.7), 0.25, randf_range(-0.7, 0.7)),
			Vector3(randf_range(-1.9, 1.9), randf_range(3.2, 6.8), randf_range(-1.9, 1.9)),
			Color(0.95, 0.48, 0.16) if i < 5 else Color(0.24, 0.21, 0.18),
			randf_range(0.16, 0.34),
			randf_range(0.55, 1.05),
			i < 5
		)
	shake_requested.emit(0.55)


func spawn_explosion(pos: Vector3, scale_mult: float = 1.0) -> void:
	_spawn_muzzle_flash(pos + Vector3(0.0, 0.6, 0.0), Color(1.0, 0.55, 0.18), 5.5 * scale_mult, 0.28)
	_spawn_ring(pos + Vector3(0.0, 0.18, 0.0), Color(1.0, 0.68, 0.22), 2.8 * scale_mult, 0.50)

	for i in range(8):
		_spawn_single_particle(
			pos + Vector3(randf_range(-0.4, 0.4), 0.2, randf_range(-0.4, 0.4)),
			Vector3(randf_range(-1.5, 1.5), randf_range(1.6, 3.8) * scale_mult, randf_range(-1.5, 1.5)),
			Color(1.0, 0.58, 0.14) if i < 3 else Color(0.32, 0.30, 0.27),
			randf_range(0.14, 0.28) * scale_mult,
			randf_range(0.45, 0.90),
			i < 3
		)
	shake_requested.emit(0.32 * scale_mult)


func _spawn_smoke_cluster(pos: Vector3, count: int, col: Color, radius_scale: float) -> void:
	for i in range(count):
		_spawn_single_particle(
			pos + Vector3(randf_range(-0.6, 0.6), 0.15, randf_range(-0.6, 0.6)),
			Vector3(randf_range(-0.9, 0.9), randf_range(1.1, 2.4), randf_range(-0.9, 0.9)),
			col,
			0.28 * radius_scale,
			randf_range(0.55, 1.05),
			false
		)


func _spawn_single_particle(
	pos: Vector3,
	vel: Vector3,
	col: Color,
	radius: float,
	life: float,
	unshaded: bool
) -> void:
	var p: MeshInstance3D = MeshInstance3D.new()
	var sph: SphereMesh = SphereMesh.new()
	sph.radius = radius
	sph.height = radius * 2.0
	sph.radial_segments = 8
	sph.rings = 4
	p.mesh = sph
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = col
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if unshaded:
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	else:
		mat.roughness = 0.95
	p.material_override = mat
	p.position = pos
	add_child(p)

	_particles.append({
		"node": p,
		"mat": mat,
		"vel": vel,
		"spin": Vector3.ZERO,
		"age": 0.0,
		"life": life,
		"grow": 1.85,
	})


func _spawn_ring(pos: Vector3, col: Color, target_scale: float, life: float) -> void:
	var mi: MeshInstance3D = MeshInstance3D.new()
	var torus: TorusMesh = TorusMesh.new()
	torus.inner_radius = 0.82
	torus.outer_radius = 1.0
	torus.rings = 24
	torus.ring_segments = 8
	mi.mesh = torus
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = col
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mi.material_override = mat
	mi.position = pos
	mi.scale = Vector3(0.3, 0.3, 0.3)
	add_child(mi)

	_rings.append({
		"node": mi,
		"mat": mat,
		"age": 0.0,
		"life": life,
		"target_scale": target_scale,
	})


func _spawn_muzzle_flash(pos: Vector3, col: Color, energy: float, life: float) -> void:
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = col
	light.light_energy = energy
	light.omni_range = 10.0
	light.position = pos
	add_child(light)
	_flashes.append({
		"node": light,
		"base_energy": energy,
		"age": 0.0,
		"life": life,
	})


func _step_projectiles(delta: float) -> void:
	for i in range(_projectiles.size() - 1, -1, -1):
		var pr: Dictionary = _projectiles[i]
		var t: float = float(pr["t"]) + delta / maxf(0.05, float(pr["dur"]))
		pr["t"] = t
		var node: Node3D = pr["node"]
		if t < 0.0:
			node.visible = false
			continue
		node.visible = true

		var cl_t: float = clampf(t, 0.0, 1.0)
		var s: Vector3 = pr["start"]
		var e: Vector3 = pr["end"]
		var arc_y: float = 4.0 * float(pr["arc_h"]) * cl_t * (1.0 - cl_t)
		var pos: Vector3 = s.lerp(e, cl_t) + Vector3(0.0, arc_y, 0.0)
		node.position = pos

		if String(pr["kind"]) == "boulder":
			node.rotate_x(delta * 9.0)
			node.rotate_z(delta * 6.0)

		var tcd: float = float(pr["trail_cd"]) - delta
		if tcd <= 0.0:
			pr["trail_cd"] = 0.045
			_spawn_single_particle(pos, Vector3(0.0, 0.5, 0.0), Color(0.75, 0.72, 0.68, 0.8), 0.16, 0.45, false)

		if t >= 1.0:
			if bool(pr["explodes"]):
				spawn_explosion(e, float(pr["scale_mult"]))
			else:
				_spawn_single_particle(e, Vector3(0.0, 1.1, 0.0), Color(0.70, 0.65, 0.56, 0.85), 0.24, 0.35, false)
			node.queue_free()
			_projectiles.remove_at(i)


func _step_particles(delta: float) -> void:
	for i in range(_particles.size() - 1, -1, -1):
		var pt: Dictionary = _particles[i]
		var age: float = float(pt["age"]) + delta
		pt["age"] = age
		var life: float = float(pt["life"])
		var node: Node3D = pt["node"]
		if age >= life:
			node.queue_free()
			_particles.remove_at(i)
			continue
		var vel: Vector3 = pt["vel"]
		node.position += vel * delta
		pt["vel"] = vel * 0.96
		var spin: Vector3 = pt["spin"]
		if spin != Vector3.ZERO:
			node.rotation += spin * delta
		var frac: float = age / life
		var sc: float = lerpf(1.0, float(pt["grow"]), frac)
		node.scale = Vector3(sc, sc, sc)
		var mat: StandardMaterial3D = pt["mat"]
		var c: Color = mat.albedo_color
		c.a = clampf(1.0 - frac * frac, 0.0, 1.0)
		mat.albedo_color = c


func _step_rings(delta: float) -> void:
	for i in range(_rings.size() - 1, -1, -1):
		var r: Dictionary = _rings[i]
		var age: float = float(r["age"]) + delta
		r["age"] = age
		var life: float = float(r["life"])
		var node: Node3D = r["node"]
		if age >= life:
			node.queue_free()
			_rings.remove_at(i)
			continue
		var frac: float = age / life
		var sc: float = lerpf(0.35, float(r["target_scale"]), frac)
		node.scale = Vector3(sc, 0.4, sc)
		var mat: StandardMaterial3D = r["mat"]
		var c: Color = mat.albedo_color
		c.a = clampf(1.0 - frac, 0.0, 1.0)
		mat.albedo_color = c


func _step_flashes(delta: float) -> void:
	for i in range(_flashes.size() - 1, -1, -1):
		var fl: Dictionary = _flashes[i]
		var age: float = float(fl["age"]) + delta
		fl["age"] = age
		var life: float = float(fl["life"])
		var light: OmniLight3D = fl["node"]
		if age >= life:
			light.queue_free()
			_flashes.remove_at(i)
			continue
		light.light_energy = float(fl["base_energy"]) * clampf(1.0 - age / life, 0.0, 1.0)
