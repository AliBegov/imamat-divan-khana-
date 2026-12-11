shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;

uniform float u_time = 0.0;
uniform float u_season_mix = 0.0; // -1.0 Spring, 0.0 Summer, +1.0 Autumn, +2.0 Winter
uniform float u_has_pbr = 0.0;

uniform sampler2D u_mask_tex : filter_linear, repeat_disable;
uniform sampler2D u_rock_diff : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D u_rock_arm : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D u_grass_diff : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D u_mud_diff : source_color, filter_linear_mipmap_anisotropic, repeat_enable;

varying vec3 v_world_pos;
varying vec3 v_world_normal;
varying vec2 v_map_uv;

float c_hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float c_noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(c_hash(i), c_hash(i + vec2(1.0, 0.0)), u.x),
		mix(c_hash(i + vec2(0.0, 1.0)), c_hash(i + vec2(1.0, 1.0)), u.x),
		u.y
	);
}

float c_fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	mat2 rot = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8));
	for (int i = 0; i < 4; i++) {
		v += a * c_noise(p);
		p = rot * p * 2.07;
		a *= 0.5;
	}
	return v;
}

vec3 c_triplanar(sampler2D tex, vec3 wp, vec3 bw, float scale) {
	vec3 sx = texture(tex, wp.zy * scale).rgb;
	vec3 sy = texture(tex, wp.xz * scale).rgb;
	vec3 sz = texture(tex, wp.xy * scale).rgb;
	return sx * bw.x + sy * bw.y + sz * bw.z;
}

float c_triplanar_crag(vec3 wp, vec3 wn) {
	vec3 bw = pow(abs(wn), vec3(4.0));
	bw /= max(0.0001, bw.x + bw.y + bw.z);
	vec2 warp = vec2(c_noise(wp.xz * 0.42), c_noise(wp.xz * 0.42 + 7.3)) * 1.35;
	float sx = c_fbm(vec2(wp.z * 0.88, wp.y * 0.95) + warp);
	float sy = c_fbm(wp.xz * 0.82 + warp);
	float sz = c_fbm(vec2(wp.x * 0.88, wp.y * 0.95) - warp);
	float base_rock = sx * bw.x + sy * bw.y + sz * bw.z;
	float tilted_vein = c_fbm(vec2(wp.x * 0.35 + wp.z * 0.28 + base_rock * 2.2, wp.y * 1.15 + base_rock * 1.9));
	return mix(base_rock, tilted_vein, 0.42);
}

void vertex() {
	v_world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_world_normal = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	v_map_uv = UV;
}

void fragment() {
	vec3 wp = v_world_pos;
	vec3 wn = normalize(v_world_normal);
	vec3 tri_bw = pow(abs(wn), vec3(4.0));
	tri_bw /= max(0.0001, tri_bw.x + tri_bw.y + tri_bw.z);

	float slope = 1.0 - clamp(wn.y, 0.0, 1.0);
	vec4 masks = texture(u_mask_tex, clamp(v_map_uv, vec2(0.0), vec2(1.0)));
	float river_mask = masks.r;
	float road_mask = masks.g;
	float tpi = masks.b;
	float elev_norm = masks.a;

	float macro_n = c_fbm(wp.xz * 0.14);
	float mid_n = c_fbm(wp.xz * 0.68);
	float detail_n = c_fbm(wp.xz * 2.65);
	float fine_n = c_noise(wp.xz * 9.5);
	float crag = c_triplanar_crag(wp, wn);

	vec3 photo_rock = vec3(0.42, 0.36, 0.29);
	vec3 photo_rock_arm = vec3(1.0, 0.86, 0.0);
	vec3 photo_grass = vec3(0.24, 0.31, 0.14);
	vec3 photo_mud = vec3(0.25, 0.19, 0.13);

	if (u_has_pbr > 0.5) {
		vec3 rock_macro = c_triplanar(u_rock_diff, wp, tri_bw, 0.22);
		vec3 rock_mid = c_triplanar(u_rock_diff, wp + vec3(3.1, 1.7, 2.4), tri_bw, 0.74);
		vec3 rock_ultra = c_triplanar(u_rock_diff, wp + vec3(6.7, 4.1, 1.9), tri_bw, 2.05);
		photo_rock = mix(mix(rock_macro, rock_mid, 0.46), rock_ultra, 0.34);
		photo_rock_arm = c_triplanar(u_rock_arm, wp, tri_bw, 0.42);

		vec3 grass_a = texture(u_grass_diff, wp.xz * 0.22).rgb;
		vec3 grass_b = texture(u_grass_diff, wp.xz * 0.64 + vec2(0.31, 0.57)).rgb;
		vec3 grass_c = texture(u_grass_diff, wp.xz * 1.85 + vec2(0.73, 0.29)).rgb;
		photo_grass = mix(mix(grass_a, grass_b, 0.42), grass_c, 0.26);

		vec3 mud_a = texture(u_mud_diff, wp.xz * 0.34).rgb;
		vec3 mud_b = texture(u_mud_diff, wp.xz * 0.86 + vec2(0.19, 0.43)).rgb;
		photo_mud = mix(mud_a, mud_b, 0.42);
	}

	float caspian_sea = (1.0 - smoothstep(0.045, 0.088, wp.y)) * smoothstep(16.0, 24.0, wp.x);
	float caspian_beach = (1.0 - smoothstep(0.075, 0.17, wp.y)) * smoothstep(15.0, 23.0, wp.x) * (1.0 - caspian_sea);

	float steppe_zone = (1.0 - smoothstep(0.05, 0.14, elev_norm)) * (1.0 - smoothstep(-12.0, -3.5, wp.z));
	float ichkeria_forest = (1.0 - smoothstep(-3.0, 6.5, wp.x)) * smoothstep(0.06, 0.14, elev_norm) * (1.0 - smoothstep(0.42, 0.58, elev_norm));
	float inner_dagestan = smoothstep(-5.5, 4.5, wp.x) * smoothstep(0.08, 0.22, elev_norm) * (1.0 - smoothstep(0.58, 0.74, elev_norm));
	float high_shale = smoothstep(0.54, 0.72, elev_norm);

	vec3 steppe_col = mix(vec3(0.24, 0.26, 0.12), vec3(0.40, 0.34, 0.17), macro_n * 0.55 + detail_n * 0.45) * (0.90 + 0.20 * fine_n);
	vec3 forest_floor = mix(vec3(0.07, 0.15, 0.05), vec3(0.14, 0.24, 0.08), mid_n * 0.6 + detail_n * 0.4);
	vec3 alpine_meadow = mix(vec3(0.13, 0.22, 0.08), vec3(0.24, 0.30, 0.13), macro_n);
	vec3 dagestan_grass = mix(vec3(0.29, 0.26, 0.14), vec3(0.42, 0.35, 0.19), mid_n * 0.65 + detail_n * 0.35);

	float valley_orchard_mask = smoothstep(0.46, 0.24, tpi) * inner_dagestan * (1.0 - smoothstep(0.24, 0.44, elev_norm));
	vec3 valley_orchard_col = mix(vec3(0.08, 0.20, 0.07), vec3(0.16, 0.29, 0.10), detail_n);

	float spring_factor = clamp(-u_season_mix, 0.0, 1.0);
	if (spring_factor > 0.01) {
		forest_floor = mix(forest_floor, vec3(0.16, 0.33, 0.09), spring_factor * 0.68);
		alpine_meadow = mix(alpine_meadow, vec3(0.24, 0.39, 0.13), spring_factor * 0.62);
		dagestan_grass = mix(dagestan_grass, vec3(0.26, 0.36, 0.14), spring_factor * 0.52);
		steppe_col = mix(steppe_col, vec3(0.24, 0.35, 0.12), spring_factor * 0.58);
	}
	float autumn_factor = clamp(1.0 - abs(u_season_mix - 1.0), 0.0, 1.0);
	if (autumn_factor > 0.01) {
		forest_floor = mix(forest_floor, mix(vec3(0.28, 0.13, 0.04), vec3(0.42, 0.24, 0.07), detail_n), autumn_factor * 0.78);
		alpine_meadow = mix(alpine_meadow, vec3(0.36, 0.27, 0.11), autumn_factor * 0.60);
		dagestan_grass = mix(dagestan_grass, vec3(0.44, 0.31, 0.14), autumn_factor * 0.54);
	}

	vec3 biome_col = alpine_meadow;
	biome_col = mix(biome_col, dagestan_grass, inner_dagestan * 0.88);
	biome_col = mix(biome_col, valley_orchard_col, valley_orchard_mask * 0.78);
	biome_col = mix(biome_col, mix(forest_floor, photo_mud * 0.82, 0.22), ichkeria_forest * 0.90);
	biome_col = mix(biome_col, steppe_col, steppe_zone * 0.92);

	vec3 grounded_veg = biome_col * mix(vec3(1.0), photo_grass * 2.1, u_has_pbr * 0.66);

	vec3 honey_limestone = mix(vec3(0.54, 0.45, 0.33), photo_rock * vec3(1.25, 1.15, 0.98), u_has_pbr * 0.75);
	vec3 ivory_limestone = mix(vec3(0.65, 0.58, 0.46), photo_rock * vec3(1.38, 1.30, 1.16), u_has_pbr * 0.70);
	vec3 terracotta_marl = mix(vec3(0.46, 0.28, 0.19), photo_rock * vec3(1.18, 0.84, 0.66), u_has_pbr * 0.70);
	vec3 dark_slate = mix(vec3(0.16, 0.17, 0.19), photo_rock * vec3(0.54, 0.56, 0.61), u_has_pbr * 0.74);

	float dip_tilt = wp.x * 0.055 - wp.z * 0.095;
	float strata_bed = c_fbm(vec2(wp.x * 0.18 + wp.z * 0.14, (wp.y + dip_tilt) * 1.95 + macro_n * 2.2));
	float fine_bed = c_fbm(vec2(wp.x * 0.46 - wp.z * 0.38, (wp.y + dip_tilt) * 5.2 + mid_n * 1.8));
	float red_marl = smoothstep(0.58, 0.78, c_fbm(vec2(wp.x * 0.11, (wp.y + dip_tilt) * 1.35 + macro_n * 1.9))) * inner_dagestan;

	float canyon_slate_mix = clamp(high_shale * 0.85 + smoothstep(0.44, 0.20, tpi) * 0.56, 0.0, 0.90);
	vec3 dag_rock = mix(honey_limestone, terracotta_marl, red_marl * 0.46);
	dag_rock = mix(dag_rock, ivory_limestone, smoothstep(0.54, 0.76, tpi) * inner_dagestan * 0.50);
	vec3 rock_base = mix(dag_rock, dark_slate, canyon_slate_mix);

	float fracture_joint = smoothstep(0.20, 0.80, crag * 0.65 + strata_bed * 0.35);
	vec3 cliff_rock = mix(dark_slate * 0.76, rock_base, fracture_joint);
	cliff_rock *= (0.86 + 0.24 * fine_bed) * (0.86 + 0.24 * detail_n) * mix(1.0, 0.72 + 0.44 * photo_rock_arm.r, u_has_pbr);

	float cliff_thresh = mix(0.15, 0.11, inner_dagestan);
	float cliff_mask = smoothstep(cliff_thresh, cliff_thresh + 0.19, slope + (crag - 0.5) * 0.13);
	float scree_mask = smoothstep(0.09, 0.20, slope) * (1.0 - smoothstep(0.24, 0.38, slope));
	vec3 scree_col = mix(vec3(0.30, 0.27, 0.22), photo_rock * 0.84, u_has_pbr * 0.65);

	vec3 surface_col = mix(grounded_veg, scree_col, scree_mask * 0.50);
	surface_col = mix(surface_col, cliff_rock, cliff_mask);

	// Mountain tracks & military roads
	float road_shoulder = smoothstep(0.18, 0.55, road_mask);
	float road_core = smoothstep(0.58, 0.92, road_mask);
	vec3 trail_col = mix(photo_mud * 1.25, photo_mud * 0.86, road_core);
	float active_road = road_shoulder * (1.0 - river_mask * 0.88) * (1.0 - smoothstep(0.34, 0.54, slope));
	surface_col = mix(surface_col, trail_col, active_road * 0.78);

	// Wet pebble shore along 7 rivers
	float bank_terrace = smoothstep(0.12, 0.50, river_mask);
	float bank_edge = smoothstep(0.45, 0.92, river_mask);
	vec3 bank_col = mix(photo_rock * 0.68, photo_rock * vec3(0.38, 0.41, 0.44), bank_edge) * (0.86 + 0.24 * fine_n);
	surface_col = mix(surface_col, bank_col, bank_terrace * 0.84);

	if (caspian_beach > 0.01) {
		surface_col = mix(surface_col, vec3(0.46, 0.40, 0.28) * (0.9 + 0.2 * fine_n), caspian_beach * 0.82);
	}
	if (caspian_sea > 0.01) {
		float c_wave = c_noise(wp.xz * 0.9 + vec2(-u_time * 0.22, u_time * 0.12));
		surface_col = mix(surface_col, mix(vec3(0.04, 0.21, 0.32), vec3(0.09, 0.34, 0.44), c_wave), caspian_sea);
	}

	// Glaciers & winter snow blanket
	float north_shade = clamp(-wn.z * 0.5 + 0.5, 0.0, 1.0);
	float winter_factor = clamp(u_season_mix - 1.0, 0.0, 1.0);
	float snow_line = mix(0.68, 0.48, clamp(u_season_mix, 0.0, 1.0));
	snow_line = mix(snow_line, 0.55, spring_factor);
	snow_line = mix(snow_line, 0.04, winter_factor);
	float snow_potential = elev_norm + north_shade * 0.06 + (tpi - 0.5) * 0.08 + (mid_n - 0.5) * 0.07 - smoothstep(0.24, 0.56, slope) * (0.34 - winter_factor * 0.12);
	float snow_mask = smoothstep(snow_line, snow_line + 0.11, snow_potential) * (1.0 - river_mask * (0.88 - winter_factor * 0.35)) * (1.0 - caspian_sea);
	vec3 snow_col = mix(vec3(0.52, 0.68, 0.84), vec3(0.89, 0.93, 0.97), smoothstep(0.26, 0.72, tpi * 0.45 + detail_n * 0.55));
	surface_col = mix(surface_col, snow_col, snow_mask);

	float canyon_ao = mix(0.62, 1.06, smoothstep(0.16, 0.78, tpi));
	ALBEDO = surface_col * canyon_ao * (0.95 + 0.10 * fine_n);

	float rock_rough = u_has_pbr > 0.5 ? photo_rock_arm.g : 0.84;
	float r = mix(0.92, clamp(rock_rough, 0.64, 0.96), smoothstep(0.14, 0.38, slope));
	r = mix(r, 0.48, river_mask * 0.48);
	r = mix(r, 0.16, caspian_sea);
	ROUGHNESS = r;
	METALLIC = 0.02;
	SPECULAR = mix(0.26, 0.72, caspian_sea);
}
