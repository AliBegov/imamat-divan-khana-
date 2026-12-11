class_name StudioModelTuner
extends RefCounted

## Tunes imported Blender GLB instances for Godot 4 Forward+:
## removes synthetic plastic clearcoat, configures double-sided alpha-cutout
## foliage/hair/beard/banner cards, enables shadow casting, and kicks off animations.

static func load_and_tune(glb_path: String, desired_scale: float = 1.0, anim_hint: String = "Idle") -> Node3D:
	if not ResourceLoader.exists(glb_path):
		push_warning("StudioModelTuner: missing GLB at %s" % glb_path)
		return null
	var packed: Resource = load(glb_path)
	if packed == null or not (packed is PackedScene):
		push_warning("StudioModelTuner: failed to load PackedScene at %s" % glb_path)
		return null
	var inst_raw: Node = (packed as PackedScene).instantiate()
	if inst_raw == null or not (inst_raw is Node3D):
		return null
	var inst: Node3D = inst_raw as Node3D
	inst.scale = Vector3.ONE * desired_scale
	tune_subtree(inst)
	play_matching_animation(inst, anim_hint)
	return inst

static func extract_bridge_pair(pack_glb_path: String, desired_scale: float = 1.0) -> Node3D:
	var root := load_and_tune(pack_glb_path, 1.0, "")
	if root == null:
		return null
	var bridge_host := Node3D.new()
	bridge_host.name = "BridgeHost"
	bridge_host.scale = Vector3.ONE * desired_scale
	var found_any := false

	var stone_mat := StandardMaterial3D.new()
	stone_mat.albedo_color = Color(0.76, 0.71, 0.63)
	stone_mat.roughness = 0.86
	if ResourceLoader.exists("res://assets/textures/pbr/masonry_diff.jpg"):
		stone_mat.albedo_texture = load("res://assets/textures/pbr/masonry_diff.jpg") as Texture2D
		stone_mat.uv1_scale = Vector3(2.4, 2.4, 2.4)

	var road_mat := StandardMaterial3D.new()
	road_mat.albedo_color = Color(0.46, 0.42, 0.36)
	road_mat.roughness = 0.92
	if ResourceLoader.exists("res://assets/textures/pbr/mud_diff.jpg"):
		road_mat.albedo_texture = load("res://assets/textures/pbr/mud_diff.jpg") as Texture2D
		road_mat.uv1_scale = Vector3(3.0, 3.0, 3.0)

	for target_name in ["BridgeIntactStone", "BridgeIntactRoad"]:
		var sub := root.find_child(target_name, true, false)
		if sub != null and sub is MeshInstance3D:
			var dup := sub.duplicate() as MeshInstance3D
			dup.transform = Transform3D.IDENTITY
			dup.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			var mat := stone_mat if target_name == "BridgeIntactStone" else road_mat
			var surf_cnt := dup.mesh.get_surface_count() if dup.mesh != null else 1
			for s_i in range(surf_cnt):
				dup.set_surface_override_material(s_i, mat)
			bridge_host.add_child(dup)
			found_any = true
	root.queue_free()
	if not found_any:
		bridge_host.queue_free()
		return null
	return bridge_host

static func tune_subtree(node: Node) -> void:
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		var mesh_name := mi.name.to_lower()
		var surf_count := mi.get_surface_override_material_count()
		if mi.mesh != null:
			surf_count = max(surf_count, mi.mesh.get_surface_count())
		for i in range(surf_count):
			var mat: Material = mi.get_active_material(i)
			if mat == null:
				continue
			if mat is BaseMaterial3D:
				var std := (mat.duplicate() as BaseMaterial3D)
				std.clearcoat_enabled = false
				std.clearcoat = 0.0
				std.clearcoat_roughness = 1.0
				var mat_name := std.resource_name.to_lower()
				var is_card := (
					mat_name.contains("hair")
					or mat_name.contains("mane")
					or mat_name.contains("tail")
					or mat_name.contains("beard")
					or mat_name.contains("fur")
					or mat_name.contains("card")
					or mesh_name.contains("hair")
					or mesh_name.contains("mane")
					or mesh_name.contains("tail")
					or mesh_name.contains("beard")
					or mesh_name.contains("cards")
				)
				var is_cloth := (
					mat_name.contains("banner")
					or mesh_name.contains("banner")
					or mat_name.contains("canopy")
					or mesh_name.contains("canopy")
				)
				if is_card:
					std.cull_mode = BaseMaterial3D.CULL_DISABLED
					std.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
					std.alpha_scissor_threshold = 0.34
					std.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_OPAQUE_ONLY
				elif is_cloth:
					std.cull_mode = BaseMaterial3D.CULL_DISABLED
				mi.set_surface_override_material(i, std)
	for child in node.get_children():
		tune_subtree(child)

static func play_matching_animation(root: Node, anim_hint: String = "Idle") -> void:
	if anim_hint.is_empty():
		return
	var ap := root.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if ap == null:
		return
	var anims := ap.get_animation_list()
	if anims.is_empty():
		return
	var chosen := String(anims[0])
	var hint_low := anim_hint.to_lower()
	for a in anims:
		if String(a).to_lower().contains(hint_low):
			chosen = String(a)
			break
	var anim_res := ap.get_animation(chosen)
	if anim_res != null:
		anim_res.loop_mode = Animation.LOOP_LINEAR
	ap.play(chosen)
	ap.speed_scale = 0.85
