#!/usr/bin/env python3
"""
Generate 1K studio PBR textures for 1838 Mountain Bronze Unicorn Artillery & 2-Man Crew
(both Imamat Murids & Imperial Separate Caucasus Corps 1845 variants).
Outputs to .../scratch/blender_assets/artillery_tex/
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
PH_DIR = os.path.join(CACHE, "pbr")
ART_TEX = os.path.join(CACHE, "artillery_tex")
os.makedirs(ART_TEX, exist_ok=True)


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


def build_bronze_pbr(size=1024):
    rng = np.random.default_rng(1838)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size

    # Subtle lathe turning lines along circumferential u/v + fine cast bronze grain
    lathe = np.sin(v * math.pi * 240.0) * 0.025 + np.sin(v * math.pi * 68.0) * 0.030
    patina_low = np.array(
        Image.fromarray(np.clip((0.5 + rng.normal(0.0, 0.28, (64, 64))) * 255, 0, 255).astype(np.uint8))
        .resize((size, size), Image.Resampling.BICUBIC)
        .filter(ImageFilter.GaussianBlur(7.0)),
        dtype=np.float32,
    ) / 255.0
    micro = rng.normal(0.0, 0.022, (size, size)).astype(np.float32)

    base_bronze = np.array([0.62, 0.49, 0.27], dtype=np.float32)
    patina_olive = np.array([0.33, 0.34, 0.22], dtype=np.float32)
    verdigris = np.array([0.32, 0.46, 0.38], dtype=np.float32)

    p_mix = np.clip((patina_low - 0.46) * 1.9, 0.0, 0.52)[..., None]
    col = base_bronze * (1.0 - p_mix) + patina_olive * p_mix
    # Sparse verdigris flecks in recessed patina zones
    verd_mask = np.clip((patina_low - 0.68) * 3.8, 0.0, 0.30)[..., None]
    col = col * (1.0 - verd_mask) + verdigris * verd_mask
    col = np.clip(col * (0.94 + lathe[..., None] * 1.4 + micro[..., None]), 0.05, 0.92)

    rough = np.clip(0.30 + p_mix[..., 0] * 0.24 + micro * 0.9 - lathe * 0.5, 0.22, 0.62)
    metal = np.clip(0.92 - p_mix[..., 0] * 0.28 - verd_mask[..., 0] * 0.45, 0.58, 0.96)
    hgt = np.clip(0.5 + lathe * 0.8 + micro * 0.6 + patina_low * 0.25, 0.0, 1.0)

    save_rgb(col, os.path.join(ART_TEX, "bronze_diff.png"))
    save_l(rough, os.path.join(ART_TEX, "bronze_rough.png"))
    save_l(metal, os.path.join(ART_TEX, "bronze_metal.png"))
    Image.fromarray(height_to_normal(hgt, strength=2.0)).save(os.path.join(ART_TEX, "bronze_nor.png"))


def build_iron_pbr(size=1024):
    rng = np.random.default_rng(1840)
    hammer_coarse = np.array(
        Image.fromarray(np.clip((0.5 + rng.normal(0.0, 0.32, (96, 96))) * 255, 0, 255).astype(np.uint8))
        .resize((size, size), Image.Resampling.BICUBIC)
        .filter(ImageFilter.GaussianBlur(3.2)),
        dtype=np.float32,
    ) / 255.0
    fine = rng.normal(0.0, 0.03, (size, size)).astype(np.float32)

    iron_dark = np.array([0.14, 0.145, 0.155], dtype=np.float32)
    iron_worn = np.array([0.28, 0.29, 0.31], dtype=np.float32)
    worn_w = np.clip((hammer_coarse - 0.56) * 2.2, 0.0, 0.72)[..., None]
    col = np.clip(iron_dark * (1.0 - worn_w) + iron_worn * worn_w + fine[..., None] * 0.4, 0.06, 0.48)
    rough = np.clip(0.58 - worn_w[..., 0] * 0.22 + fine * 1.1, 0.32, 0.72)
    hgt = np.clip(0.5 + (hammer_coarse - 0.5) * 0.75 + fine * 0.5, 0.0, 1.0)

    save_rgb(col, os.path.join(ART_TEX, "iron_diff.png"))
    save_l(rough, os.path.join(ART_TEX, "iron_rough.png"))
    Image.fromarray(height_to_normal(hgt, strength=2.6)).save(os.path.join(ART_TEX, "iron_nor.png"))


def build_wood_pbr(size=1024):
    rng = np.random.default_rng(1841)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size

    warp = np.sin(u * math.pi * 6.0) * 0.035 + np.sin(u * math.pi * 14.0 + v * 3.0) * 0.015
    grain = np.sin((v + warp) * math.pi * 64.0) * 0.24 + np.sin((v + warp) * math.pi * 140.0) * 0.10
    plank_seam = np.exp(-((np.abs((v * 4.0) - np.round(v * 4.0))) / 0.012) ** 2)
    blotch = np.array(
        Image.fromarray(np.clip((0.5 + rng.normal(0.0, 0.28, (64, 64))) * 255, 0, 255).astype(np.uint8))
        .resize((size, size), Image.Resampling.BICUBIC)
        .filter(ImageFilter.GaussianBlur(8.0)),
        dtype=np.float32,
    ) / 255.0
    fine = rng.normal(0.0, 0.022, (size, size)).astype(np.float32)

    oak_base = np.array([0.42, 0.31, 0.21], dtype=np.float32)
    oak_dark = np.array([0.23, 0.16, 0.10], dtype=np.float32)
    grain_01 = np.clip(0.5 + grain * 0.8 + (blotch - 0.5) * 0.55 + fine, 0.0, 1.0)[..., None]
    oak_col = oak_dark * (1.0 - grain_01) + oak_base * grain_01
    oak_col = oak_col * (1.0 - plank_seam[..., None] * 0.55)
    oak_rough = np.clip(0.84 + (0.5 - grain_01[..., 0]) * 0.14 + plank_seam * 0.08, 0.74, 0.96)
    hgt = np.clip(0.5 + grain * 0.35 - plank_seam * 0.32 + fine * 0.5, 0.0, 1.0)

    save_rgb(oak_col, os.path.join(ART_TEX, "oak_diff.png"))
    save_l(oak_rough, os.path.join(ART_TEX, "oak_rough.png"))
    Image.fromarray(height_to_normal(hgt, strength=2.6)).save(os.path.join(ART_TEX, "oak_nor.png"))

    # Imperial 1845 Olive-Green Paint (#3c5437 = 0.235, 0.329, 0.216) over oak with chipped edges
    paint_green = np.array([0.225, 0.320, 0.205], dtype=np.float32)
    paint_dark = np.array([0.160, 0.235, 0.148], dtype=np.float32)
    chip_mask = np.clip((blotch - 0.65) * 4.5 + fine * 2.0, 0.0, 0.85)[..., None]
    g_col = (paint_dark * 0.35 + paint_green * 0.65) * (0.86 + grain * 0.22)[..., None]
    g_col = g_col * (1.0 - chip_mask) + oak_col * chip_mask
    g_col = g_col * (1.0 - plank_seam[..., None] * 0.42)
    g_rough = np.clip(0.68 + chip_mask[..., 0] * 0.22 + fine * 0.8, 0.58, 0.94)

    save_rgb(g_col, os.path.join(ART_TEX, "imp_green_wood_diff.png"))
    save_l(g_rough, os.path.join(ART_TEX, "imp_green_wood_rough.png"))
    Image.fromarray(height_to_normal(hgt, strength=2.4)).save(os.path.join(ART_TEX, "imp_green_wood_nor.png"))


def build_tinted_pbr(out_dir, pid, name, tint_rgb, rough_min, rough_max, contrast=1.0, add_weave=False):
    diff = np.array(load_ph(pid, "Diffuse", 1024).convert("RGB"), dtype=np.float32) / 255.0
    rough = np.array(load_ph(pid, "Rough", 1024).convert("L"), dtype=np.float32) / 255.0
    nor = np.array(load_ph(pid, "nor_gl", 1024).convert("RGB"), dtype=np.float32)

    lum = 0.299 * diff[..., 0] + 0.587 * diff[..., 1] + 0.114 * diff[..., 2]
    lum_norm = np.clip((lum - lum.mean()) * contrast + 0.5, 0.05, 1.15)

    if add_weave:
        yy, xx = np.mgrid[0:1024, 0:1024]
        twill = np.sin((xx + yy) * (2.0 * math.pi / 6.0)) * 0.045 + np.sin((xx - yy) * (2.0 * math.pi / 4.0)) * 0.025
        rng = np.random.default_rng(1845)
        slub = rng.normal(0.0, 0.028, (512, 1024)).repeat(2, axis=0)
        lum_norm = np.clip(lum_norm + twill + slub, 0.05, 1.15)
        nor[..., 0] = np.clip(nor[..., 0] + twill * 220.0 + slub * 160.0, 0, 255)
        nor[..., 1] = np.clip(nor[..., 1] - twill * 180.0 + slub * 160.0, 0, 255)

    base_tint = np.array(tint_rgb, dtype=np.float32) / 255.0
    col = np.clip(base_tint[None, None, :] * (0.44 + 0.88 * lum_norm[..., None]), 0.0, 1.0)
    r_out = np.clip(rough_min + (rough - rough.min()) / max(1e-3, rough.max() - rough.min()) * (rough_max - rough_min), 0.04, 0.99)

    Image.fromarray((col * 255.0).astype(np.uint8)).save(os.path.join(out_dir, f"{name}_diff.png"))
    Image.fromarray((r_out * 255.0).astype(np.uint8)).save(os.path.join(out_dir, f"{name}_rough.png"))
    Image.fromarray(nor.astype(np.uint8)).save(os.path.join(out_dir, f"{name}_nor.png"))


def build_misc_artillery_maps(size=1024):
    rng = np.random.default_rng(1846)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)

    # Brass (elevating screw, handwheel, shako badge, uniform buttons)
    brush = np.sin(yy * 0.5) * 0.02 + rng.normal(0.0, 0.018, (size, size))
    brass_col = np.clip(np.array([0.74, 0.59, 0.26], dtype=np.float32)[None, None, :] * (0.94 + brush[..., None]), 0.1, 0.95)
    save_rgb(brass_col, os.path.join(ART_TEX, "brass_diff.png"))

    # Shako Black Felt (matte brushed felt with fine hairs)
    felt_n = rng.normal(0.0, 0.016, (size, size))
    shako_col = np.clip(0.085 + felt_n, 0.04, 0.15)
    save_rgb(np.stack([shako_col, shako_col, shako_col * 1.03], axis=-1), os.path.join(ART_TEX, "shako_felt_diff.png"))

    # Sheepskin rammer sponge (rammer_wool_diff.png)
    wool_im = Image.new("RGB", (512, 512), (178, 168, 146))
    wd = ImageDraw.Draw(wool_im)
    for _ in range(1800):
        cx = rng.uniform(0, 512)
        cy = rng.uniform(0, 512)
        rr = rng.uniform(4, 14)
        tone = int(rng.uniform(138, 212))
        wd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(tone, int(tone * 0.94), int(tone * 0.80)))
    wool_im = wool_im.filter(ImageFilter.GaussianBlur(1.4)).resize((size, size), Image.Resampling.BICUBIC)
    wool_im.save(os.path.join(ART_TEX, "rammer_wool_diff.png"))

    # Hemp slow-match / drag rope (rope_diff.png)
    twist = np.sin((xx + yy * 1.4) * (2.0 * math.pi / 26.0)) * 0.18 + rng.normal(0.0, 0.03, (size, size))
    rope_base = np.array([0.54, 0.45, 0.31], dtype=np.float32)
    rope_col = np.clip(rope_base[None, None, :] * (0.85 + twist[..., None]), 0.15, 0.85)
    save_rgb(rope_col, os.path.join(ART_TEX, "rope_diff.png"))


def build_imperial_faces():
    # Two weathered European 1845 Russian artillerymen faces (same UV region as build_caucasus_hero_blender42.py)
    for fname, has_moustache, seed in [
        ("imp_face_loader_diff.png", False, 1844),
        ("imp_face_bombardier_diff.png", True, 1847),
    ]:
        rng = np.random.default_rng(seed)
        face = Image.new("RGB", (512, 512), (178, 134, 110))
        fd = ImageDraw.Draw(face)
        # Eye sockets & weathered brow creases
        for ex in (190, 322):
            fd.ellipse([ex - 44, 178, ex + 44, 228], fill=(138, 96, 78))
            fd.ellipse([ex - 28, 194, ex + 28, 218], fill=(96, 64, 52))
            # Eyebrows (dark chestnut/brown)
            fd.arc([ex - 40, 162, ex + 40, 200], 195, 345, fill=(72, 46, 32), width=10)
        # Glabella / nose / cheeks / nostrils / lips
        fd.rectangle([244, 194, 268, 286], fill=(186, 142, 118))
        fd.ellipse([130, 236, 210, 304], fill=(166, 112, 92))
        fd.ellipse([302, 236, 382, 304], fill=(166, 112, 92))
        fd.ellipse([230, 274, 282, 298], fill=(134, 88, 70))
        fd.ellipse([224, 314, 288, 336], fill=(142, 86, 76))
        # Sideburns (far temple edges only, warm soft chestnut blend so never across cheeks)
        fd.ellipse([24, 195, 76, 310], fill=(116, 82, 64))
        fd.ellipse([436, 195, 488, 310], fill=(116, 82, 64))
        if has_moustache:
            # Soft warm mouth shadow under 3D sculpted mustache
            fd.chord([196, 294, 316, 330], 185, 355, fill=(134, 94, 76))
        else:
            # Subtle warm jaw shading (no dark cheek blotches)
            fd.chord([164, 336, 348, 456], 0, 180, fill=(158, 118, 96))
        face = face.filter(ImageFilter.GaussianBlur(5.5))
        f_arr = np.array(face, dtype=np.float32) / 255.0 + rng.normal(0.0, 0.022, (512, 512, 3))
        Image.fromarray(np.clip(f_arr * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(ART_TEX, fname))


def build_olive_murid_gunner2():
    # Deep olive-brown wool cherkesska + dark-navy beshmet for Murid Gunner #2
    m2_dir = os.path.join(ART_TEX, "murid_gunner2")
    os.makedirs(m2_dir, exist_ok=True)
    build_tinted_pbr(m2_dir, "caban", "cherkesska", (78, 66, 44), 0.90, 0.98, contrast=2.0, add_weave=True)
    build_tinted_pbr(m2_dir, "caban", "beshmet", (24, 34, 58), 0.60, 0.72, contrast=1.10)


def main():
    build_bronze_pbr(1024)
    build_iron_pbr(1024)
    build_wood_pbr(1024)
    build_tinted_pbr(ART_TEX, "caban", "imp_uniform", (26, 48, 33), 0.86, 0.95, contrast=2.05, add_weave=True)
    build_tinted_pbr(ART_TEX, "caban", "imp_red_trim", (162, 30, 28), 0.84, 0.94, contrast=1.6, add_weave=True)
    build_misc_artillery_maps(1024)
    build_imperial_faces()
    build_olive_murid_gunner2()
    print("Generated all 1K artillery PBR textures in", ART_TEX)


if __name__ == "__main__":
    main()
