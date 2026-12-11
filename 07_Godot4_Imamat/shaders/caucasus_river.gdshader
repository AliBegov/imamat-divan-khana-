shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform float u_time = 0.0;
uniform float u_season_mix = 0.0;

varying vec3 v_world_pos;
varying float v_rapids;
varying float v_progress;

float r_hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float r_noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(r_hash(i), r_hash(i + vec2(1.0, 0.0)), u.x),
		mix(r_hash(i + vec2(0.0, 1.0)), r_hash(i + vec2(1.0, 1.0)), u.x),
		u.y
	);
}

void vertex() {
	v_world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_rapids = COLOR.r;
	v_progress = COLOR.g;
}

void fragment() {
	float bank_dist = min(UV.x, 1.0 - UV.x) * 2.0;
	float end_fade = smoothstep(0.0, 0.018, v_progress) * (1.0 - smoothstep(0.992, 1.0, v_progress));
	float bank_alpha = smoothstep(0.0, 0.22, bank_dist) * end_fade;
	if (bank_alpha < 0.02) {
		discard;
	}

	vec2 flow_warp = vec2(
		r_noise(vec2(UV.x * 4.0, UV.y * 2.2 - u_time * 1.1)) - 0.5,
		r_noise(vec2(UV.x * 4.5 + 3.2, UV.y * 2.6 - u_time * 1.35)) - 0.5
	) * 0.22;

	float n1 = r_noise(vec2(UV.x * 5.8, UV.y * 3.8 - u_time * 1.95) + flow_warp);
	float n2 = r_noise(vec2(UV.x * 11.8 + 1.7, UV.y * 8.4 - u_time * 2.85) - flow_warp * 0.65);
	float n_streak = r_noise(vec2(UV.x * 19.0 - 0.8, UV.y * 2.4 - u_time * 3.6) + flow_warp * 0.4);
	float n_chop = r_noise(vec2(UV.x * 26.0 + 4.3, UV.y * 15.0 - u_time * 4.2));
	float ripple = n1 * 0.42 + n2 * 0.30 + n_streak * 0.16 + n_chop * 0.12;

	float optical_depth = smoothstep(0.0, 0.90, bank_dist) * (0.62 + 0.72 * (1.0 - v_rapids * 0.65));
	vec3 beer_lambert = exp(-optical_depth * vec3(2.65, 0.86, 0.66));
	vec3 deep_glacial = mix(vec3(0.02, 0.17, 0.26), vec3(0.07, 0.36, 0.43), smoothstep(0.18, 0.84, ripple));
	deep_glacial += vec3(0.04, 0.18, 0.16) * smoothstep(0.45, 0.85, ripple) * (0.35 + 0.65 * v_rapids);
	vec3 river_bed = vec3(0.20, 0.22, 0.19);
	vec3 water_col = mix(deep_glacial, river_bed, beer_lambert);

	float shore_band = 1.0 - smoothstep(0.03, 0.28, bank_dist);
	float rapid_f = clamp(v_rapids, 0.0, 1.0);
	float foam_streaks = smoothstep(0.68 - rapid_f * 0.14, 0.90, n_streak * 0.56 + n_chop * 0.26 + n2 * 0.18);
	float standing_crest = smoothstep(0.72 - rapid_f * 0.16, 0.92, n1 * 0.40 + n_chop * 0.60) * smoothstep(0.22, 0.85, rapid_f);
	float shore_froth = smoothstep(0.52, 0.84, n2 * 0.50 + n_chop * 0.50) * shore_band;
	float total_foam = clamp(max(foam_streaks * (0.48 + 0.34 * rapid_f), standing_crest * 0.78) + shore_froth * 0.72, 0.0, 0.84);
	vec3 foam_color = mix(vec3(0.68, 0.84, 0.88), vec3(0.92, 0.97, 1.0), smoothstep(0.32, 0.82, total_foam));
	water_col = mix(water_col, foam_color, total_foam * 0.76);

	float spring_flow = clamp(-u_season_mix, 0.0, 1.0);
	if (spring_flow > 0.01) {
		water_col = mix(water_col, vec3(0.14, 0.52, 0.56), spring_flow * 0.24);
	}
	float winter_ice = clamp(u_season_mix - 1.0, 0.0, 1.0);
	if (winter_ice > 0.01) {
		float shore_ice = (1.0 - smoothstep(0.06, 0.52, bank_dist)) * winter_ice;
		water_col = mix(water_col, vec3(0.70, 0.80, 0.90), shore_ice * 0.82);
	}

	ALBEDO = water_col;
	ROUGHNESS = mix(0.08, 0.45, total_foam);
	SPECULAR = 0.75 * (1.0 - total_foam * 0.45);
	METALLIC = 0.04;
	ALPHA = bank_alpha * mix(0.86, 0.98, max(total_foam * 0.85, 1.0 - beer_lambert.r * 0.62));
}
