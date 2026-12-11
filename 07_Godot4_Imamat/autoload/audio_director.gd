extends Node

## Spatial & music audio controller using the 33 studio MP3 assets exported from Stage 0.

var _sfx_player: AudioStreamPlayer
var _music_player: AudioStreamPlayer
var _ambience_player: AudioStreamPlayer

func _ready() -> void:
	_sfx_player = AudioStreamPlayer.new()
	_music_player = AudioStreamPlayer.new()
	_ambience_player = AudioStreamPlayer.new()
	add_child(_sfx_player)
	add_child(_music_player)
	add_child(_ambience_player)

func list_audio_files(subdir: String) -> PackedStringArray:
	var dir_path := "res://assets/audio/%s" % subdir
	var out := PackedStringArray()
	var d := DirAccess.open(dir_path)
	if d == null:
		return out
	d.list_dir_begin()
	var f := d.get_next()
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
	var path := "res://assets/audio/sfx/%s.mp3" % cue_key
	if not ResourceLoader.exists(path):
		return
	var stream: Resource = load(path)
	if stream is AudioStream:
		_sfx_player.stream = stream
		_sfx_player.volume_db = volume_db
		_sfx_player.play()

func play_music(stem_key: String = "score_march", volume_db: float = -16.0) -> void:
	var path := "res://assets/audio/music/%s.mp3" % stem_key
	if not ResourceLoader.exists(path):
		return
	var stream: Resource = load(path)
	if stream is AudioStream:
		_music_player.stream = stream
		_music_player.volume_db = volume_db
		_music_player.play()
