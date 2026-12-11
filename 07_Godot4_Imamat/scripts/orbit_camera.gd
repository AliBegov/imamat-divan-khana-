class_name OrbitCameraRig
extends Camera3D

## Smooth damped spherical orbit camera for the Caucasus 3D Strategic Table.

@export var yaw: float = 0.0
@export var pitch: float = 0.72
@export var radius: float = 46.0
@export var target: Vector3 = Vector3(0.0, 1.2, -0.4)

@export var min_radius: float = 3.2
@export var max_radius: float = 68.0
@export var min_pitch: float = 0.16
@export var max_pitch: float = 1.38

var _goal_active: bool = false
var _goal_yaw: float = 0.0
var _goal_pitch: float = 0.72
var _goal_radius: float = 46.0
var _goal_target: Vector3 = Vector3.ZERO

var _orbiting: bool = false
var _panning: bool = false

func _ready() -> void:
	fov = 44.0
	near = 0.25
	far = 420.0
	_apply_transform()

func glide_to(next_yaw: float, next_pitch: float, next_radius: float, next_target: Vector3) -> void:
	_goal_yaw = next_yaw
	_goal_pitch = clamp(next_pitch, min_pitch, max_pitch)
	_goal_radius = clamp(next_radius, min_radius, max_radius)
	_goal_target = next_target
	_goal_active = true

func snap_to(next_yaw: float, next_pitch: float, next_radius: float, next_target: Vector3) -> void:
	_goal_active = false
	yaw = next_yaw
	pitch = clamp(next_pitch, min_pitch, max_pitch)
	radius = clamp(next_radius, min_radius, max_radius)
	target = next_target
	_apply_transform()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_orbiting = mb.pressed
			if mb.pressed:
				_goal_active = false
		elif mb.button_index == MOUSE_BUTTON_RIGHT or mb.button_index == MOUSE_BUTTON_MIDDLE:
			_panning = mb.pressed
			if mb.pressed:
				_goal_active = false
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			_goal_active = false
			radius = clamp(radius * 0.90, min_radius, max_radius)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			_goal_active = false
			radius = clamp(radius * 1.11, min_radius, max_radius)
	elif event is InputEventMouseMotion:
		var mm := event as InputEventMouseMotion
		if _orbiting:
			yaw -= mm.relative.x * 0.0055
			pitch = clamp(pitch + mm.relative.y * 0.0048, min_pitch, max_pitch)
		elif _panning:
			var forward := Vector3(-sin(yaw), 0.0, -cos(yaw)).normalized()
			var right := Vector3(cos(yaw), 0.0, -sin(yaw)).normalized()
			var speed := radius * 0.00145
			target -= right * mm.relative.x * speed
			target -= forward * mm.relative.y * speed
			target.x = clamp(target.x, -34.0, 34.0)
			target.z = clamp(target.z, -22.0, 22.0)

func _process(delta: float) -> void:
	var pan_vec := Vector2.ZERO
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		pan_vec.x -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		pan_vec.x += 1.0
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		pan_vec.y -= 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		pan_vec.y += 1.0
	if pan_vec.length_squared() > 0.0:
		_goal_active = false
		var right := Vector3(cos(yaw), 0.0, -sin(yaw)).normalized()
		var fwd := Vector3(sin(yaw), 0.0, cos(yaw)).normalized()
		var move_spd: float = clampf(radius * 0.65, 6.0, 30.0) * delta
		target += (right * pan_vec.x + fwd * pan_vec.y).normalized() * move_spd
		target.x = clamp(target.x, -34.0, 34.0)
		target.z = clamp(target.z, -22.0, 22.0)

	if _goal_active:
		var t: float = clampf(delta * 5.2, 0.0, 1.0)
		yaw = lerp_angle(yaw, _goal_yaw, t)
		pitch = lerp(pitch, _goal_pitch, t)
		radius = lerp(radius, _goal_radius, t)
		target = target.lerp(_goal_target, t)
		if absf(radius - _goal_radius) < 0.05 and target.distance_to(_goal_target) < 0.05:
			_goal_active = false

	_apply_transform()

func _apply_transform() -> void:
	var cos_p := cos(pitch)
	var offset := Vector3(
		sin(yaw) * cos_p * radius,
		sin(pitch) * radius,
		cos(yaw) * cos_p * radius
	)
	var cam_pos := target + offset
	look_at_from_position(cam_pos, target, Vector3.UP)
