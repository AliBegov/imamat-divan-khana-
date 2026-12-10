#!/usr/bin/env python3
"""
Generate 1K studio PBR textures for 1845 Caucasus War Convoy & Draft Horses:
  - Imperial Russian "Sukhar" Provision Wagon (отдельный Кавказский корпус)
  - Caucasian Imamat Powder & Supply Arba (горская арба Имамата)
Outputs to .../scratch/blender_assets/convoy_tex/
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
PH_DIR = os.path.join(CACHE, "pbr")
CONVOY_TEX = os.path.join(CACHE, "convoy_tex")
os.makedirs(CONVOY_TEX, exist_ok=True)


def load_ph(pid, kind, size=1024):
    for ext in ("jpg", "png"):
        p = os.path.join(PH_DIR, pid, f"{pid}_{kind}.{ext}")
        if os.path.exists(p):
            im = Image.open(p)
            if im.size != (size, size):
                im = im.resize((size, size), Image.Resampling.LANCZOS)
            return im
    raise FileNotFoundError(f"Missing Poly Haven {pid}_{kind}")


def height_to_normal(hgt, strength=2.4):
    dx = np.roll(hgt, -1, axis=1) - np.roll(hgt, 1, axis=1)
    dy = np.roll(hgt, -1, axis=0) - np.roll(hgt, 1, axis=0)
    nx = -dx * strength
    ny = dy * strength
    nz = np.ones_like(hgt)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nor = np.stack([(nx * inv) * 0.5 + 0.5, (ny * inv) * 0.5 + 0.5, (nz * inv) * 0.5 + 0.5], axis=-1)
    return np.clip(nor * 255.0, 0, 255).astype(np.uint8)


def save_rgb(arr01, path):
    Image.fromarray(np.clip(arr01 * 255.0, 0, 255).astype(np.uint8)).save(path)


def save_l(arr01, path):
    Image.fromarray(np.clip(arr01 * 255.0, 0, 255).astype(np.uint8)).save(path)


def fbm_field(size, seed, octaves=(16, 40, 96)):
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    weights = [0.55, 0.30, 0.15]
    for res, w in zip(octaves, weights):
        grid = np.clip(0.5 + rng.normal(0.0, 0.30, (res, res)), 0.0, 1.0) * 255.0
        up = (
            np.array(
                Image.fromarray(grid.astype(np.uint8))
                .resize((size, size), Image.Resampling.BICUBIC)
                .filter(ImageFilter.GaussianBlur(max(1.2, size / (res * 3.0)))),
                dtype=np.float32,
            )
            / 255.0
        )
        acc += up * w
    return np.clip(acc, 0.0, 1.0)


def build_wagon_woods(size=1024):
    rng = np.random.default_rng(184501)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size

    blotch = fbm_field(size, 184502, (24, 64, 140))
    mud_blotch = fbm_field(size, 184503, (20, 52, 128))
    fine = rng.normal(0.0, 0.022, (size, size)).astype(np.float32)

    warp = np.sin(u * math.pi * 5.0) * 0.028 + np.sin(u * math.pi * 15.0 + v * 4.0) * 0.012
    grain = np.sin((v + warp) * math.pi * 70.0) * 0.24 + np.sin((v + warp) * math.pi * 165.0) * 0.10
    plank_seam = np.exp(-((np.abs((v * 5.0) - np.round(v * 5.0))) / 0.011) ** 2)
    grain_01 = np.clip(0.5 + grain * 0.75 + (blotch - 0.5) * 0.48 + fine, 0.0, 1.0)[..., None]

    # 1) Healed/weathered Caucasian walnut & oak (Imamat arba)
    walnut_base = np.array([0.36, 0.25, 0.16], dtype=np.float32)
    walnut_dark = np.array([0.19, 0.13, 0.08], dtype=np.float32)
    mud_col = np.array([0.28, 0.22, 0.15], dtype=np.float32)
    im_col = walnut_dark * (1.0 - grain_01) + walnut_base * grain_01
    im_col = im_col * (1.0 - plank_seam[..., None] * 0.58)
    dust_w = np.clip((mud_blotch - 0.56) * 2.2, 0.0, 0.42)[..., None]
    im_col = im_col * (1.0 - dust_w) + mud_col * dust_w
    im_rough = np.clip(0.86 + (0.5 - grain_01[..., 0]) * 0.12 + plank_seam * 0.06 + dust_w[..., 0] * 0.06, 0.74, 0.96)
    hgt_im = np.clip(0.5 + grain * 0.38 - plank_seam * 0.34 + (mud_blotch - 0.5) * 0.15 + fine * 0.5, 0.0, 1.0)

    save_rgb(im_col, os.path.join(CONVOY_TEX, "imamat_wagon_wood_diff.png"))
    save_l(im_rough, os.path.join(CONVOY_TEX, "imamat_wagon_wood_rough.png"))
    Image.fromarray(height_to_normal(hgt_im, strength=2.6)).save(os.path.join(CONVOY_TEX, "imamat_wagon_wood_nor.png"))

    # 2) Weathered Imperial Russian regulation olive-green wagon wood with chipped oak & mud splatter
    paint_green = np.array([0.215, 0.305, 0.195], dtype=np.float32)
    paint_dark = np.array([0.145, 0.210, 0.132], dtype=np.float32)
    chip_mask = np.clip((blotch - 0.61) * 3.8 + fine * 1.8, 0.0, 0.85)[..., None]
    raw_oak = walnut_dark * (1.0 - grain_01) + walnut_base * grain_01
    imp_col = (paint_dark * 0.35 + paint_green * 0.65) * (0.88 + grain * 0.20)[..., None]
    imp_col = imp_col * (1.0 - chip_mask) + raw_oak * chip_mask
    imp_col = imp_col * (1.0 - plank_seam[..., None] * 0.45)
    splatter = np.clip((mud_blotch - 0.58) * 2.4, 0.0, 0.38)[..., None]
    imp_col = imp_col * (1.0 - splatter) + mud_col * splatter
    imp_rough = np.clip(0.76 + chip_mask[..., 0] * 0.16 + splatter[..., 0] * 0.12 + fine * 0.6, 0.66, 0.96)

    save_rgb(imp_col, os.path.join(CONVOY_TEX, "imperial_wagon_wood_diff.png"))
    save_l(imp_rough, os.path.join(CONVOY_TEX, "imperial_wagon_wood_rough.png"))
    Image.fromarray(height_to_normal(hgt_im, strength=2.4)).save(os.path.join(CONVOY_TEX, "imperial_wagon_wood_nor.png"))


def build_canopies(size=1024):
    rng = np.random.default_rng(184504)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size

    dirt = fbm_field(size, 184505, (18, 48, 128))
    rain_streaks = fbm_field(size, 184506, (16, 48, 96))
    # Combine vertical rain streak look
    streak_v = np.mean(rain_streaks.reshape(size // 4, 4, size), axis=1).repeat(4, axis=0)
    fine = rng.normal(0.0, 0.025, (size, size)).astype(np.float32)

    # 1) Unbleached linen canvas tilt for Imperial wagon
    weave = np.sin(u * math.pi * 240.0) * 0.035 + np.sin(v * math.pi * 240.0) * 0.035
    seam = np.exp(-((np.abs((u * 4.0) - np.round(u * 4.0))) / 0.010) ** 2)
    base_canvas = np.array([0.78, 0.74, 0.64], dtype=np.float32)
    stain_canvas = np.array([0.52, 0.46, 0.36], dtype=np.float32)
    w_stain = np.clip((dirt - 0.48) * 1.4 + (streak_v - 0.5) * 0.7, 0.0, 0.58)[..., None]
    c_col = base_canvas * (1.0 - w_stain) + stain_canvas * w_stain
    c_col = np.clip(c_col * (0.96 + weave[..., None] + fine[..., None] - seam[..., None] * 0.22), 0.15, 0.92)
    c_rough = np.clip(0.88 + weave * 0.4 + w_stain[..., 0] * 0.08 + fine * 0.4, 0.80, 0.98)
    c_hgt = np.clip(0.5 + weave * 1.6 - seam * 0.25 + fine * 0.5, 0.0, 1.0)

    save_rgb(c_col, os.path.join(CONVOY_TEX, "canvas_tilt_imperial_diff.png"))
    save_l(c_rough, os.path.join(CONVOY_TEX, "canvas_tilt_imperial_rough.png"))
    Image.fromarray(height_to_normal(c_hgt, strength=2.2)).save(os.path.join(CONVOY_TEX, "canvas_tilt_imperial_nor.png"))

    # 2) Rough earthy brown/ochre wool felt canopy for Imamat arba
    caban_diff = np.array(load_ph("caban", "Diffuse", size).convert("RGB"), dtype=np.float32) / 255.0
    caban_rough = np.array(load_ph("caban", "Rough", size).convert("L"), dtype=np.float32) / 255.0
    caban_nor = np.array(load_ph("caban", "nor_gl", size).convert("RGB"), dtype=np.float32)
    lum = 0.299 * caban_diff[..., 0] + 0.587 * caban_diff[..., 1] + 0.114 * caban_diff[..., 2]
    lum_n = np.clip((lum - lum.mean()) * 1.85 + 0.5, 0.10, 1.15)
    felt_tint = np.array([0.48, 0.36, 0.24], dtype=np.float32)
    felt_stain = np.array([0.30, 0.22, 0.15], dtype=np.float32)
    f_col = felt_tint[None, None, :] * (0.50 + 0.85 * lum_n[..., None])
    f_stain_w = np.clip((dirt - 0.50) * 1.35 + (streak_v - 0.5) * 0.55, 0.0, 0.50)[..., None]
    f_col = np.clip(f_col * (1.0 - f_stain_w) + felt_stain * f_stain_w - seam[..., None] * 0.08, 0.06, 0.72)
    f_rough = np.clip(0.88 + (caban_rough - 0.5) * 0.14 + f_stain_w[..., 0] * 0.06, 0.82, 0.99)

    save_rgb(f_col, os.path.join(CONVOY_TEX, "felt_canopy_imamat_diff.png"))
    save_l(f_rough, os.path.join(CONVOY_TEX, "felt_canopy_imamat_rough.png"))
    Image.fromarray(caban_nor.astype(np.uint8)).save(os.path.join(CONVOY_TEX, "felt_canopy_imamat_nor.png"))


def build_cargo_and_tack(size=1024):
    rng = np.random.default_rng(184507)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size
    dirt = fbm_field(size, 184508, (20, 56, 128))
    fine = rng.normal(0.0, 0.025, (size, size)).astype(np.float32)

    # 1) Burlap sack weave
    warp_w = np.sin(u * math.pi * 150.0) * 0.11 + np.sin(v * math.pi * 150.0) * 0.11
    burlap_base = np.array([0.56, 0.47, 0.34], dtype=np.float32)
    burlap_dark = np.array([0.38, 0.31, 0.22], dtype=np.float32)
    bw = np.clip((dirt - 0.45) * 1.6, 0.0, 0.55)[..., None]
    b_col = np.clip((burlap_base * (1.0 - bw) + burlap_dark * bw) * (0.92 + warp_w[..., None] + fine[..., None]), 0.12, 0.82)
    b_rough = np.clip(0.90 + warp_w * 0.15 + fine * 0.4, 0.82, 0.99)
    b_hgt = np.clip(0.5 + warp_w * 1.3 + fine * 0.6, 0.0, 1.0)
    save_rgb(b_col, os.path.join(CONVOY_TEX, "burlap_sack_diff.png"))
    save_l(b_rough, os.path.join(CONVOY_TEX, "burlap_sack_rough.png"))
    Image.fromarray(height_to_normal(b_hgt, strength=2.6)).save(os.path.join(CONVOY_TEX, "burlap_sack_nor.png"))

    # 2) Oak barrel staves (vertical slats)
    stave_seam = np.exp(-((np.abs((u * 12.0) - np.round(u * 12.0))) / 0.015) ** 2)
    stave_grain = np.sin((v + np.sin(u * math.pi * 24.0) * 0.02) * math.pi * 90.0) * 0.15
    bar_light = np.array([0.44, 0.32, 0.20], dtype=np.float32)
    bar_dark = np.array([0.24, 0.17, 0.11], dtype=np.float32)
    stave_var = np.sin(np.floor(u * 12.0) * 3.7) * 0.18 + 0.5
    bar_w = np.clip(stave_var + stave_grain + (dirt - 0.5) * 0.35 + fine, 0.0, 1.0)[..., None]
    bar_col = (bar_dark * (1.0 - bar_w) + bar_light * bar_w) * (1.0 - stave_seam[..., None] * 0.62)
    bar_rough = np.clip(0.84 + stave_seam * 0.10 + fine * 0.4, 0.72, 0.96)
    bar_hgt = np.clip(0.5 + stave_grain * 0.45 - stave_seam * 0.42 + fine * 0.5, 0.0, 1.0)
    save_rgb(bar_col, os.path.join(CONVOY_TEX, "oak_barrel_diff.png"))
    save_l(bar_rough, os.path.join(CONVOY_TEX, "oak_barrel_rough.png"))
    Image.fromarray(height_to_normal(bar_hgt, strength=2.6)).save(os.path.join(CONVOY_TEX, "oak_barrel_nor.png"))

    # 3) Saddle & harness leather (weathered dark espresso brown from Poly Haven brown_leather)
    l_diff = np.array(load_ph("brown_leather", "Diffuse", size).convert("RGB"), dtype=np.float32) / 255.0
    l_rough = np.array(load_ph("brown_leather", "Rough", size).convert("L"), dtype=np.float32) / 255.0
    l_nor = np.array(load_ph("brown_leather", "nor_gl", size).convert("RGB"), dtype=np.float32)
    l_col = np.clip(l_diff * np.array([0.52, 0.42, 0.34], dtype=np.float32)[None, None, :] + fine[..., None] * 0.25, 0.04, 0.45)
    l_r_out = np.clip(0.54 + (l_rough - 0.5) * 0.22, 0.42, 0.78)
    save_rgb(l_col, os.path.join(CONVOY_TEX, "harness_leather_diff.png"))
    save_l(l_r_out, os.path.join(CONVOY_TEX, "harness_leather_rough.png"))
    Image.fromarray(l_nor.astype(np.uint8)).save(os.path.join(CONVOY_TEX, "harness_leather_nor.png"))

    # 4) Forged iron with dirt patina
    hammer = fbm_field(size, 184509, (24, 64, 140))
    iron_d = np.array([0.13, 0.135, 0.14], dtype=np.float32)
    iron_w = np.array([0.27, 0.275, 0.285], dtype=np.float32)
    iw = np.clip((hammer - 0.55) * 2.1, 0.0, 0.68)[..., None]
    i_col = np.clip(iron_d * (1.0 - iw) + iron_w * iw + fine[..., None] * 0.35, 0.05, 0.45)
    i_rough = np.clip(0.60 - iw[..., 0] * 0.20 + fine * 0.8, 0.36, 0.76)
    i_hgt = np.clip(0.5 + (hammer - 0.5) * 0.7 + fine * 0.5, 0.0, 1.0)
    save_rgb(i_col, os.path.join(CONVOY_TEX, "forged_iron_diff.png"))
    save_l(i_rough, os.path.join(CONVOY_TEX, "forged_iron_rough.png"))
    Image.fromarray(height_to_normal(i_hgt, strength=2.4)).save(os.path.join(CONVOY_TEX, "forged_iron_nor.png"))


def main():
    build_wagon_woods(1024)
    build_canopies(1024)
    build_cargo_and_tack(1024)
    print("Generated all 1K convoy PBR textures in", CONVOY_TEX)


if __name__ == "__main__":
    main()
