extends Node

## Spatial 3D & music audio controller using the 33 studio MP3 assets exported from Stage 0.
## Supports canyon slapback echo, localized 3D combat cues, ambience loops, and adaptive score stems.

var _sfx_player: AudioStreamPlayer
var _music_player: AudioStreamPlayer
var _ambience_player: AudioStreamPlayer
var _sfx3d_pool: Array[AudioStreamPlayer3D] = []
var _pool_cursor: int = 0
var _stream_cache: Dictionary = {}


func _ready() -> void:
	_sfx_player = AudioStreamPlayer.new()
	_music_player = AudioStreamPlayer.new()
	_ambience_player = AudioStreamPlayer.new()
	add_child(_sfx_player)
	add_child(_music_player)
	add_child(_ambience_player)

	for i in range(10):
		var p3d: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
		p3d.name = "Sfx3D_%d" % i
		p3d.attenuation_model = AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE
		p3d.unit_size = 12.0
		p3d.max_distance = 80.0
		add_child(p3d)
		_sfx3d_pool.append(p3d)


func _load_cached_stream(res_path: String) -> AudioStream:
	if _stream_cache.has(res_path):
		var cached: Variant = _stream_cache[res_path]
		return cached as AudioStream
	if not ResourceLoader.exists(res_path):
		return null
	var res: Resource = load(res_path)
	if res is AudioStream:
		var stream: AudioStream = res as AudioStream
		_stream_cache[res_path] = stream
		return stream
	return null


func list_audio_files(subdir: String) -> PackedStringArray:
	var dir_path: String = "res://assets/audio/%s" % subdir
	var out: PackedStringArray = PackedStringArray()
	var d: DirAccess = DirAccess.open(dir_path)
	if d == null:
		return out
	d.list_dir_begin()
	var f: String = d.get_next()
	while f != "":
		if not d.current_is_dir() and f.ends_with(".mp3"):
			out.append(f)
		f = d.get_next()
	d.list_dir_end()
	out.sort()
	return out


func get_inventory() -> Dictionary:
	return {
		"sfx": list_audio_files("sfx"),
		"ambience": list_audio_files("ambience"),
		"music": list_audio_files("music"),
	}


func play_sfx(cue_key: String, volume_db: float = -6.0) -> void:
	var path: String = "res://assets/audio/sfx/%s.mp3" % cue_key
	var stream: AudioStream = _load_cached_stream(path)
	if stream != null and _sfx_player != null:
		_sfx_player.stream = stream
		_sfx_player.volume_db = volume_db
		_sfx_player.play()


func play_sfx_3d(
	cue_key: String,
	world_pos: Vector3,
	volume_db: float = -4.0,
	canyon_echo: bool = false
) -> void:
	if _sfx3d_pool.is_empty():
		play_sfx(cue_key, volume_db)
		return
	var path: String = "res://assets/audio/sfx/%s.mp3" % cue_key
	var stream: AudioStream = _load_cached_stream(path)
	if stream == null:
		return

	var p3d: AudioStreamPlayer3D = _sfx3d_pool[_pool_cursor % _sfx3d_pool.size()]
	_pool_cursor = (_pool_cursor + 1) % _sfx3d_pool.size()
	p3d.global_position = world_pos
	p3d.stream = stream
	p3d.volume_db = volume_db
	p3d.pitch_scale = randf_range(0.94, 1.06)
	p3d.play()

	if canyon_echo and is_inside_tree() and get_tree() != null:
		var timer: SceneTreeTimer = get_tree().create_timer(0.24)
		timer.timeout.connect(func() -> void:
			if not is_inside_tree() or _sfx3d_pool.is_empty():
				return
			var echo_player: AudioStreamPlayer3D = _sfx3d_pool[_pool_cursor % _sfx3d_pool.size()]
			_pool_cursor = (_pool_cursor + 1) % _sfx3d_pool.size()
			echo_player.global_position = world_pos + Vector3(3.5, 1.5, -2.5)
			echo_player.stream = stream
			echo_player.volume_db = volume_db - 10.0
			echo_player.pitch_scale = 0.89
			echo_player.play()
		)


func play_ambience(amb_key: String = "amb_wind", volume_db: float = -18.0) -> void:
	var path: String = "res://assets/audio/ambience/%s.mp3" % amb_key
	var stream: AudioStream = _load_cached_stream(path)
	if stream != null and _ambience_player != null:
		_ambience_player.stream = stream
		_ambience_player.volume_db = volume_db
		_ambience_player.play()


func stop_ambience() -> void:
	if _ambience_player != null:
		_ambience_player.stop()


func play_music(stem_key: String = "score_march", volume_db: float = -16.0) -> void:
	var path: String = "res://assets/audio/music/%s.mp3" % stem_key
	var stream: AudioStream = _load_cached_stream(path)
	if stream != null and _music_player != null:
		_music_player.stream = stream
		_music_player.volume_db = volume_db
		_music_player.play()


func stop_music() -> void:
	if _music_player != null:
		_music_player.stop()
