shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;

uniform sampler2D u_mask_tex : filter_linear, repeat_disable;
uniform sampler2D u_rock_diff : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D u_grass_diff : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D u_mud_diff : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float u_has_pbr = 1.0;
uniform int u_arena_mode = 0; // 0: akhulgo/salty gorge, 1: ichkeria forest ravine, 2: gunib plateau
uniform float u_water_y = 1.0;
uniform float u_time = 0.0;

varying vec3 v_world_pos;
varying vec3 v_world_nrm;

void vertex() {
	v_world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_world_nrm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

vec3 triplanar_sample(sampler2D tex, vec3 p, vec3 n, float scale) {
	vec3 blend = pow(abs(n), vec3(4.0));
	blend /= max(dot(blend, vec3(1.0)), 0.0001);
	vec3 cx = texture(tex, p.zy * scale).rgb;
	vec3 cy = texture(tex, p.xz * scale).rgb;
	vec3 cz = texture(tex, p.xy * scale).rgb;
	return cx * blend.x + cy * blend.y + cz * blend.z;
}

void fragment() {
	vec4 m = texture(u_mask_tex, UV);
	// Convert sRGB satellite tint to linear-friendly muted mountain palette
	vec3 sat_lin = pow(clamp(m.gba, vec3(0.05), vec3(0.95)), vec3(2.2));
	vec3 n = normalize(v_world_nrm);
	float slope = clamp(1.0 - max(n.y, 0.0), 0.0, 1.0);

	vec3 pbr_rock = u_has_pbr > 0.5
		? triplanar_sample(u_rock_diff, v_world_pos, n, 0.36)
		: vec3(0.28, 0.25, 0.21);
	vec3 pbr_grass = u_has_pbr > 0.5
		? texture(u_grass_diff, v_world_pos.xz * 0.32).rgb
		: vec3(0.14, 0.24, 0.10);
	vec3 pbr_mud = u_has_pbr > 0.5
		? texture(u_mud_diff, v_world_pos.xz * 0.36).rgb
		: vec3(0.18, 0.14, 0.10);

	float rock_strata = 0.80 + 0.24 * sin(v_world_pos.y * 5.6 + v_world_pos.x * 0.35 + v_world_pos.z * 0.28);
	vec3 albedo = pbr_rock * 0.65;
	float rough = 0.90;

	if (u_arena_mode == 1) {
		// Ichkeria forest ravine: deep beech humus, lush forest turf, rutted brown road (m.r), dark stream trench (m.g)
		float road_m = m.r;
		float stream_m = m.g;
		vec3 forest_col = mix(pbr_grass * vec3(0.62, 0.84, 0.52), pbr_mud * vec3(0.70, 0.64, 0.54), smoothstep(0.18, 0.52, slope));
		albedo = mix(forest_col, pbr_mud * vec3(0.64, 0.50, 0.38), smoothstep(0.20, 0.70, road_m));
		albedo = mix(albedo, vec3(0.08, 0.14, 0.16), smoothstep(0.32, 0.78, stream_m));
		rough = mix(0.88, 0.45, max(road_m * 0.35, stream_m));
	} else if (u_arena_mode == 2) {
		// Upper Gunib plateau: warm stratified limestone precipices + deep alpine green meadow plateau (m.r)
		float mesa = m.r;
		vec3 cliff_col = mix(pbr_rock * vec3(0.76, 0.68, 0.56), sat_lin * vec3(0.78, 0.72, 0.64), 0.30) * rock_strata;
		vec3 mesa_top = mix(pbr_grass * vec3(0.58, 0.78, 0.48), sat_lin * vec3(0.64, 0.78, 0.52), 0.32);
		float top_blend = smoothstep(0.28, 0.65, mesa) * (1.0 - smoothstep(0.20, 0.45, slope));
		albedo = mix(cliff_col, mesa_top, top_blend);
		rough = mix(0.92, 0.84, top_blend);
	} else {
		// Akhulgo & Salty canyon gorges: warm grey-ochre Dagestan cliffs + olive/emerald mountain turf + dark canyon banks
		float river_dist = m.r;
		float grass_blend = (1.0 - smoothstep(0.14, 0.42, slope)) * smoothstep(0.08, 0.28, river_dist);
		vec3 cliff_col = mix(pbr_rock * vec3(0.74, 0.68, 0.58), sat_lin * vec3(0.76, 0.70, 0.62), 0.32) * rock_strata;
		vec3 terrace_col = mix(pbr_grass * vec3(0.54, 0.74, 0.44), sat_lin * vec3(0.60, 0.74, 0.48), 0.34);
		albedo = mix(cliff_col, terrace_col, grass_blend);
		float wet_bank = 1.0 - smoothstep(u_water_y - 0.1, u_water_y + 0.55, v_world_pos.y);
		albedo = mix(albedo, pbr_mud * 0.52, wet_bank * 0.82);
		rough = mix(0.90, 0.42, wet_bank);
	}

	ALBEDO = clamp(albedo, vec3(0.02), vec3(0.85));
	ROUGHNESS = rough;
	METALLIC = 0.0;
}
