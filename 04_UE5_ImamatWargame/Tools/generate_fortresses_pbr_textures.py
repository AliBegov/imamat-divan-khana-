#!/usr/bin/env python3
"""
Generate 1024x1024 studio PBR texture sets for 1845 Caucasus Architecture & Fortifications:
  1. Ashlar_Limestone    (Vainakh / Dagestani dry-stone dressed courses + lichen/mortar)
  2. Warm_MosqueStone    (Sun-warmed cream Dagestani dressed limestone for Salty Mosque)
  3. Slate_Roof          (Stepped mountain dark slate / shale shingles)
  4. Emerald_Copper      (Patina verdigris ribbed copper dome & spire sheets)
  5. Carved_Walnut       (Aged dark Caucasian walnut planks & carved timber)
  6. Imperial_RedBrick   (1845 Caucasus Line red-terracotta brick running bond)
  7. Imperial_GreenIron  (Dark emerald-green painted standing-seam roof tin)
  8. Rampart_Turf        (Highland sloped grass glacis & compacted earthwork)
  9. Warm_Window_Lattice (Dark walnut mullion lattice + amber interior emissive)
 10. Aged_Bronze         (Weathered gun-bronze & blackened forged ironwork)
 11. Gilded_Brass        (Warm burnished brass for crescent finials & ceremonial accents)

Outputs to .../scratch/blender_assets/fortress_tex/
"""
import os
import numpy as np
from PIL import Image, ImageFilter

CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
OUT_DIR = os.path.join(CACHE, "fortress_tex")
os.makedirs(OUT_DIR, exist_ok=True)

SIZE = 1024


def fbm_2d(rng, shape=(SIZE, SIZE), octaves=(4, 8, 16, 32, 64, 128), weights=(0.35, 0.25, 0.18, 0.12, 0.06, 0.04)):
    """Seamless periodic 2D fBM noise on GPU-friendly numpy grid via upsampled tileable noise."""
    acc = np.zeros(shape, dtype=np.float32)
    for freq, w in zip(octaves, weights):
        grid = rng.random((freq, freq), dtype=np.float32)
        im = Image.fromarray((grid * 255.0).astype(np.uint8), mode="L")
        up = im.resize(shape[::-1], Image.Resampling.BICUBIC)
        acc += (np.asarray(up, dtype=np.float32) / 255.0) * w
    mn, mx = float(acc.min()), float(acc.max())
    if mx > mn + 1e-6:
        acc = (acc - mn) / (mx - mn)
    return acc


def height_to_normal(hgt, strength=2.6):
    dx = np.roll(hgt, -1, axis=1) - np.roll(hgt, 1, axis=1)
    dy = np.roll(hgt, -1, axis=0) - np.roll(hgt, 1, axis=0)
    nx = -dx * strength
    ny = dy * strength
    nz = np.ones_like(hgt, dtype=np.float32)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nor = np.stack([(nx * inv) * 0.5 + 0.5, (ny * inv) * 0.5 + 0.5, (nz * inv) * 0.5 + 0.5], axis=-1)
    return np.clip(nor * 255.0, 0.0, 255.0).astype(np.uint8)


def save_rgb(arr01, path):
    Image.fromarray(np.clip(arr01 * 255.0, 0.0, 255.0).astype(np.uint8), mode="RGB").save(path)


def save_l(arr01, path):
    Image.fromarray(np.clip(arr01 * 255.0, 0.0, 255.0).astype(np.uint8), mode="L").save(path)


def save_set(name, albedo, height, rough, normal_strength=2.8, emissive=None):
    save_rgb(albedo, os.path.join(OUT_DIR, f"{name}_Albedo.png"))
    save_l(rough, os.path.join(OUT_DIR, f"{name}_Roughness.png"))
    nor = height_to_normal(height, strength=normal_strength)
    Image.fromarray(nor, mode="RGB").save(os.path.join(OUT_DIR, f"{name}_Normal.png"))
    if emissive is not None:
        save_rgb(emissive, os.path.join(OUT_DIR, f"{name}_Emissive.png"))
    print(f"  [ok] {name}")


def make_ashlar_masonry(
    rng,
    rows=12,
    cols_base=5,
    stone_base=(0.56, 0.52, 0.45),
    stone_var=(0.11, 0.10, 0.09),
    mortar_col=(0.30, 0.28, 0.25),
    lichen_strength=0.14,
    joint_w=0.055,
    warm_shift=0.0,
):
    y_norm, x_norm = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) / SIZE
    row_f = y_norm * rows
    row_i = np.floor(row_f).astype(np.int32)
    row_loc = row_f - row_i

    # Stagger running bond + pseudo-random block width modulation
    stagger = ((row_i % 2) * 0.47 + (row_i * 0.19) % 0.35) % 1.0
    col_f = ((x_norm + stagger) % 1.0) * cols_base
    col_i = np.floor(col_f).astype(np.int32)
    col_loc = col_f - col_i

    # Per-block hash for tone & face bump variation
    block_hash = ((row_i * 73 + col_i * 151) % 97) / 97.0
    block_hash2 = ((row_i * 37 + col_i * 199) % 89) / 89.0

    noise_a = fbm_2d(rng)
    noise_micro = fbm_2d(rng, octaves=(32, 64, 128, 256), weights=(0.35, 0.30, 0.20, 0.15))

    # Irregular mortar edge warp from noise
    edge_j = joint_w * (0.85 + 0.45 * noise_micro)
    dy_edge = np.minimum(row_loc, 1.0 - row_loc)
    dx_edge = np.minimum(col_loc, 1.0 - col_loc) * (rows / max(1, cols_base)) * 0.85
    min_edge = np.minimum(dy_edge, dx_edge)
    mortar_mask = np.clip(1.0 - (min_edge - edge_j * 0.45) / np.maximum(1e-4, edge_j), 0.0, 1.0)

    # Slight pillow/chisel crown per stone block
    bevel = np.clip(min_edge / 0.22, 0.0, 1.0)
    stone_h = (0.35 + 0.38 * np.sqrt(bevel) + 0.18 * noise_a + 0.10 * noise_micro) * (1.0 - mortar_mask)
    stone_h += 0.08 * block_hash * (1.0 - mortar_mask)

    tone = (block_hash - 0.5) * 2.0
    tone2 = (block_hash2 - 0.5) * 2.0
    albedo = np.zeros((SIZE, SIZE, 3), dtype=np.float32)
    for c in range(3):
        base_c = stone_base[c] + (warm_shift if c == 0 else warm_shift * 0.5 if c == 1 else -warm_shift * 0.4)
        stone_c = base_c + tone * stone_var[c] + (noise_a - 0.5) * 0.16 + (noise_micro - 0.5) * 0.09 + tone2 * 0.03
        albedo[:, :, c] = stone_c * (1.0 - mortar_mask) + mortar_col[c] * mortar_mask

    # Weathering / subtle olive-grey mountain lichen in crevices
    if lichen_strength > 0:
        moss_map = np.clip((noise_a - 0.56) * 2.4, 0.0, 1.0) * (0.35 + 0.65 * mortar_mask)
        moss_col = np.array([0.28, 0.34, 0.22], dtype=np.float32)
        albedo = albedo * (1.0 - moss_map[:, :, None] * lichen_strength) + moss_col[None, None, :] * (
            moss_map[:, :, None] * lichen_strength
        )

    rough = 0.72 + 0.16 * mortar_mask + (1.0 - noise_micro) * 0.12 - 0.05 * block_hash
    return np.clip(albedo, 0.03, 0.96), np.clip(stone_h, 0.0, 1.0), np.clip(rough, 0.55, 0.96)


def make_slate_roof(rng):
    y_norm, x_norm = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) / SIZE
    rows, cols = 16, 10
    row_f = y_norm * rows
    row_i = np.floor(row_f).astype(np.int32)
    row_loc = row_f - row_i
    col_f = ((x_norm + (row_i % 2) * 0.5) % 1.0) * cols
    col_i = np.floor(col_f).astype(np.int32)
    col_loc = col_f - col_i

    h1 = fbm_2d(rng)
    h2 = fbm_2d(rng, octaves=(32, 64, 128), weights=(0.45, 0.35, 0.20))
    tile_id = ((row_i * 41 + col_i * 113) % 79) / 79.0

    seam_x = np.clip(1.0 - np.minimum(col_loc, 1.0 - col_loc) / 0.045, 0.0, 1.0)
    lip_y = np.clip(row_loc, 0.0, 1.0)
    shadow_step = np.clip((0.12 - row_loc) / 0.12, 0.0, 1.0)
    hgt = 0.25 + 0.55 * lip_y * (1.0 - 0.5 * seam_x) + 0.16 * h1 + 0.08 * h2

    base = np.array([0.21, 0.23, 0.26], dtype=np.float32)
    albedo = base[None, None, :] + (tile_id[:, :, None] - 0.5) * 0.065 + (h1[:, :, None] - 0.5) * 0.06
    albedo *= 1.0 - 0.28 * seam_x[:, :, None] - 0.24 * shadow_step[:, :, None]
    rough = 0.58 + 0.18 * (1.0 - h2) + 0.10 * seam_x
    return np.clip(albedo, 0.04, 0.85), np.clip(hgt, 0.0, 1.0), np.clip(rough, 0.45, 0.90)


def make_emerald_copper(rng):
    _, x_norm = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) / SIZE
    ribs = 20
    rib_phase = (x_norm * ribs) % 1.0
    seam = np.exp(-((np.minimum(rib_phase, 1.0 - rib_phase) / 0.075) ** 2))
    ridge = np.sin(rib_phase * np.pi)

    patina = fbm_2d(rng)
    streak = fbm_2d(rng, octaves=(8, 16, 64), weights=(0.5, 0.3, 0.2))
    hgt = 0.35 + 0.22 * ridge + 0.42 * seam + 0.08 * patina

    emerald = np.array([0.11, 0.46, 0.34], dtype=np.float32)
    verdigris = np.array([0.24, 0.62, 0.49], dtype=np.float32)
    dark_copper = np.array([0.07, 0.24, 0.19], dtype=np.float32)
    albedo = emerald * (1.0 - 0.45 * patina[:, :, None]) + verdigris * (0.45 * patina[:, :, None])
    albedo = albedo * (1.0 - 0.35 * seam[:, :, None]) + dark_copper * (0.35 * seam[:, :, None])
    albedo *= 0.88 + 0.22 * streak[:, :, None]

    rough = 0.34 + 0.24 * patina + 0.08 * (1.0 - seam)
    return np.clip(albedo, 0.04, 0.90), np.clip(hgt, 0.0, 1.0), np.clip(rough, 0.26, 0.72)


def make_carved_walnut(rng):
    y_norm, x_norm = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) / SIZE
    planks = 8
    plank_i = np.floor(x_norm * planks).astype(np.int32)
    plank_loc = (x_norm * planks) % 1.0
    gap = np.clip(1.0 - np.minimum(plank_loc, 1.0 - plank_loc) / 0.032, 0.0, 1.0)

    n_fine = fbm_2d(rng, octaves=(16, 64, 128, 256), weights=(0.30, 0.35, 0.25, 0.10))
    grain = np.sin(x_norm * 140.0 + y_norm * 12.0 + n_fine * 9.5 + plank_i * 1.9) * 0.5 + 0.5
    plank_tone = ((plank_i * 29) % 13) / 13.0 - 0.5

    hgt = (0.55 + 0.25 * grain + 0.12 * n_fine) * (1.0 - 0.65 * gap)
    dark_w = np.array([0.19, 0.12, 0.08], dtype=np.float32)
    light_w = np.array([0.34, 0.22, 0.14], dtype=np.float32)
    albedo = dark_w * (1.0 - grain[:, :, None]) + light_w * grain[:, :, None]
    albedo += plank_tone[:, :, None] * 0.04
    albedo *= 1.0 - 0.60 * gap[:, :, None]
    rough = 0.64 + 0.18 * (1.0 - grain) + 0.12 * gap
    return np.clip(albedo, 0.03, 0.85), np.clip(hgt, 0.0, 1.0), np.clip(rough, 0.48, 0.92)


def make_imperial_green_iron(rng):
    _, x_norm = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) / SIZE
    seams = 14
    loc = (x_norm * seams) % 1.0
    rib = np.exp(-((np.minimum(loc, 1.0 - loc) / 0.055) ** 2))
    wear = fbm_2d(rng)
    hgt = 0.42 + 0.48 * rib + 0.06 * wear

    paint = np.array([0.12, 0.27, 0.19], dtype=np.float32)
    highlight = np.array([0.18, 0.36, 0.26], dtype=np.float32)
    albedo = paint * (1.0 - 0.35 * wear[:, :, None]) + highlight * (0.35 * wear[:, :, None])
    albedo *= 0.86 + 0.22 * rib[:, :, None]
    rough = 0.38 + 0.22 * wear + 0.05 * (1.0 - rib)
    return np.clip(albedo, 0.04, 0.85), np.clip(hgt, 0.0, 1.0), np.clip(rough, 0.28, 0.72)


def make_rampart_turf(rng):
    n1 = fbm_2d(rng, octaves=(4, 8, 16, 32), weights=(0.35, 0.30, 0.20, 0.15))
    n2 = fbm_2d(rng, octaves=(64, 128, 256), weights=(0.45, 0.35, 0.20))
    grass_a = np.array([0.24, 0.30, 0.17], dtype=np.float32)
    grass_b = np.array([0.33, 0.36, 0.21], dtype=np.float32)
    soil = np.array([0.33, 0.28, 0.21], dtype=np.float32)

    earth_mix = np.clip((0.36 - n1) * 2.8, 0.0, 1.0)
    albedo = grass_a * (1.0 - n2[:, :, None]) + grass_b * n2[:, :, None]
    albedo = albedo * (1.0 - earth_mix[:, :, None]) + soil * earth_mix[:, :, None]
    hgt = 0.35 + 0.40 * n1 + 0.25 * n2
    rough = 0.80 + 0.14 * (1.0 - n2)
    return np.clip(albedo, 0.04, 0.85), np.clip(hgt, 0.0, 1.0), np.clip(rough, 0.70, 0.96)


def make_window_lattice(rng):
    y_norm, x_norm = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) / SIZE
    gx = (x_norm * 4.0) % 1.0
    gy = (y_norm * 6.0) % 1.0
    border = (x_norm < 0.08) | (x_norm > 0.92) | (y_norm < 0.08) | (y_norm > 0.92)
    mullion = (gx < 0.13) | (gx > 0.87) | (gy < 0.12) | (gy > 0.88) | border

    flicker = fbm_2d(rng, octaves=(4, 8, 16), weights=(0.5, 0.3, 0.2))
    glass_albedo = np.zeros((SIZE, SIZE, 3), dtype=np.float32)
    glass_albedo[:, :, 0] = 0.86 + 0.12 * flicker
    glass_albedo[:, :, 1] = 0.56 + 0.16 * flicker
    glass_albedo[:, :, 2] = 0.20 + 0.10 * flicker

    frame_col = np.array([0.13, 0.09, 0.06], dtype=np.float32)
    albedo = np.where(mullion[:, :, None], frame_col[None, None, :], glass_albedo)
    emissive = np.where(mullion[:, :, None], 0.0, glass_albedo * 1.15)
    hgt = np.where(mullion, 0.82, 0.22)
    rough = np.where(mullion, 0.72, 0.14)
    return np.clip(albedo, 0.02, 0.98), np.clip(hgt, 0.0, 1.0), np.clip(rough, 0.08, 0.85), np.clip(emissive, 0.0, 1.0)


def make_metal(rng, base_col, dark_col, r_min, r_max):
    n1 = fbm_2d(rng)
    n2 = fbm_2d(rng, octaves=(32, 64, 128), weights=(0.45, 0.35, 0.20))
    albedo = base_col * (1.0 - 0.45 * n1[:, :, None]) + dark_col * (0.45 * n1[:, :, None])
    albedo *= 0.92 + 0.14 * n2[:, :, None]
    hgt = 0.4 + 0.35 * n1 + 0.25 * n2
    rough = r_min + (r_max - r_min) * (0.65 * n1 + 0.35 * n2)
    return np.clip(albedo, 0.04, 0.96), np.clip(hgt, 0.0, 1.0), np.clip(rough, r_min, r_max)


def main():
    rng = np.random.default_rng(184507)
    print(f"Generating 1K studio architectural PBR textures -> {OUT_DIR}")

    # 1. Vainakh / Avar grey dressed mountain ashlar masonry
    a, h, r = make_ashlar_masonry(
        rng,
        rows=12,
        cols_base=5,
        stone_base=(0.55, 0.52, 0.47),
        stone_var=(0.09, 0.08, 0.07),
        mortar_col=(0.37, 0.35, 0.32),
        lichen_strength=0.14,
        joint_w=0.042,
    )
    save_set("Ashlar_Limestone", a, h, r, normal_strength=2.4)

    # 2. Warm Dagestani limestone masonry (Salty Mosque & Auls)
    a, h, r = make_ashlar_masonry(
        rng,
        rows=14,
        cols_base=6,
        stone_base=(0.75, 0.68, 0.56),
        stone_var=(0.06, 0.055, 0.05),
        mortar_col=(0.60, 0.54, 0.44),
        lichen_strength=0.05,
        joint_w=0.036,
        warm_shift=0.02,
    )
    save_set("Warm_MosqueStone", a, h, r, normal_strength=2.0)

    # 3. Mountain Slate Roof
    a, h, r = make_slate_roof(rng)
    save_set("Slate_Roof", a, h, r, normal_strength=2.6)

    # 4. Emerald Copper (Dome & Spire)
    a, h, r = make_emerald_copper(rng)
    save_set("Emerald_Copper", a, h, r, normal_strength=2.2)

    # 5. Carved Walnut Timber
    a, h, r = make_carved_walnut(rng)
    save_set("Carved_Walnut", a, h, r, normal_strength=2.4)

    # 6. Imperial Red-Terracotta Brick
    a, h, r = make_ashlar_masonry(
        rng,
        rows=20,
        cols_base=9,
        stone_base=(0.48, 0.23, 0.17),
        stone_var=(0.07, 0.04, 0.035),
        mortar_col=(0.56, 0.52, 0.46),
        lichen_strength=0.06,
        joint_w=0.052,
    )
    save_set("Imperial_RedBrick", a, h, r, normal_strength=2.1)

    # 7. Imperial Green Painted Standing-Seam Iron Roof
    a, h, r = make_imperial_green_iron(rng)
    save_set("Imperial_GreenIron", a, h, r, normal_strength=2.2)

    # 8. Rampart Glacis Turf
    a, h, r = make_rampart_turf(rng)
    save_set("Rampart_Turf", a, h, r, normal_strength=2.5)

    # 9. Warm Window Lattice + Emissive
    a, h, r, em = make_window_lattice(rng)
    save_set("Warm_Window_Lattice", a, h, r, normal_strength=2.0, emissive=em)

    # 10. Aged Bronze & Cast Iron
    a, h, r = make_metal(
        rng,
        np.array([0.42, 0.34, 0.21], dtype=np.float32),
        np.array([0.20, 0.24, 0.18], dtype=np.float32),
        0.34,
        0.58,
    )
    save_set("Aged_Bronze", a, h, r, normal_strength=1.8)

    # 11. Gilded Brass (Finials / Crescents)
    a, h, r = make_metal(
        rng,
        np.array([0.92, 0.75, 0.28], dtype=np.float32),
        np.array([0.74, 0.56, 0.18], dtype=np.float32),
        0.22,
        0.38,
    )
    save_set("Gilded_Brass", a, h, r, normal_strength=1.5)


if __name__ == "__main__":
    main()
