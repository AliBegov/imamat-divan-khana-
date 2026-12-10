#!/usr/bin/env python3
"""
Generate 1K matte studio PBR textures for Studio Infantry (Imamat Murids + Imperial Jaegers 1845):
  - imamat_banner_diff.png / imamat_banner_nor.png (emerald silk/wool with gold brocade, crescent & calligraphy)
  - st_george_banner_diff.png / st_george_banner_nor.png (white cross, orange/black St. George rays, gold wreath & eagle)
  - greatcoat_grey_diff/rough/nor.png (coarse Russian grey wool greatcoat)
  - pack_leather_diff/rough/nor.png (pebbled dark cowhide knapsack leather)
  - murid3_coat_diff/rough/nor.png & murid3_beshmet_diff/rough/nor.png (slate-brown wool + deep burgundy silk)
  - gold_bullion_diff.png (officer epaulette twisted gold bullion)
  - walnut_stock_diff.png (dark oiled walnut musket stock)
  - officer_sash_diff.png (silver-black officer waist sash)
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
PH_DIR = os.path.join(CACHE, "pbr")
INF_TEX = os.path.join(CACHE, "infantry_tex")
os.makedirs(INF_TEX, exist_ok=True)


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


def build_banners(size=1024):
    # Shared cloth weave normal map
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    weave = np.sin(xx * (2.0 * math.pi / 8.0)) * 0.14 + np.sin(yy * (2.0 * math.pi / 8.0)) * 0.14
    rng = np.random.default_rng(1848)
    slub = rng.normal(0.0, 0.03, (size, size)).astype(np.float32)
    cloth_h = np.clip(0.5 + weave + slub, 0.0, 1.0)
    cloth_nor = height_to_normal(cloth_h, strength=1.8)
    Image.fromarray(cloth_nor).save(os.path.join(INF_TEX, "imamat_banner_nor.png"))
    Image.fromarray(cloth_nor).save(os.path.join(INF_TEX, "st_george_banner_nor.png"))

    # 1. Imamat Banner (`#124f2d` emerald silk/wool + double gold brocade border + crescent + stylized calligraphic cartouche)
    im = Image.new("RGB", (size, size), (18, 79, 45))
    dr = ImageDraw.Draw(im)
    gold = (208, 168, 72)
    gold_hi = (232, 198, 108)
    # Outer & inner brocade trim
    dr.rectangle([18, 18, size - 18, size - 18], outline=gold, width=22)
    dr.rectangle([52, 52, size - 52, size - 52], outline=gold_hi, width=7)
    # Central Crescent opening upward/right + calligraphic horizontal & arched script motifs
    cx, cy = size // 2, size // 2
    dr.ellipse([cx - 175, cy - 175, cx + 175, cy + 175], fill=gold)
    dr.ellipse([cx - 145, cy - 196, cx + 155, cy + 125], fill=(18, 79, 45))
    # Ornamental Kufic / Naskh calligraphic horizontal ribbon across crescent
    for i in range(9):
        bx = 220 + i * 74
        h_s = 76 if i % 2 == 0 else 44
        dr.line([(bx, cy - h_s // 2), (bx, cy + h_s // 2)], fill=gold_hi, width=10)
        dr.arc([bx - 16, cy + 18, bx + 42, cy + 56], 0, 180, fill=gold_hi, width=8)
    dr.line([(200, cy + 52), (size - 200, cy + 52)], fill=gold, width=10)
    # Corner rosettes
    for rx, ry in [(115, 115), (size - 115, 115), (115, size - 115), (size - 115, size - 115)]:
        dr.ellipse([rx - 32, ry - 32, rx + 32, ry + 32], outline=gold, width=8)
        dr.ellipse([rx - 10, ry - 10, rx + 10, ry + 10], fill=gold_hi)

    im_arr = np.array(im, dtype=np.float32) / 255.0
    im_arr = np.clip(im_arr * (0.90 + weave[..., None] * 0.25 + slub[..., None]), 0.04, 0.95)
    save_rgb(im_arr, os.path.join(INF_TEX, "imamat_banner_diff.png"))

    # 2. 1845 Russian St. George Regimental Flag (white cross, radiating orange/black corner rays, central gold wreath & double-headed eagle)
    sg = Image.new("RGB", (size, size), (232, 224, 206))
    sd = ImageDraw.Draw(sg)
    orange = (214, 118, 32)
    black = (26, 26, 28)
    # 4 Corner wedges divided into Orange-Black-Orange St. George rays
    corners = [(0, 0), (size, 0), (size, size), (0, size)]
    for x0, y0 in corners:
        # Full triangular corner wedge converging at center, avoiding white cross arms (`width = 210`)
        sx = 1 if x0 == 0 else -1
        sy = 1 if y0 == 0 else -1
        arm = 115
        # Three rays inside each corner quadrant
        sd.polygon([(cx + sx * arm, cy + sy * arm), (x0, y0 + sy * int(size * 0.36)), (x0 + sx * int(size * 0.16), y0)], fill=orange)
        sd.polygon([(cx + sx * arm, cy + sy * arm), (x0 + sx * int(size * 0.16), y0), (x0 + sx * int(size * 0.34), y0)], fill=black)
        sd.polygon([(cx + sx * arm, cy + sy * arm), (x0 + sx * int(size * 0.34), y0), (x0, y0 + sy * int(size * 0.36))], fill=orange)
        # Simpler & sharper crisp radial corner triangles:
        sd.polygon([(cx, cy), (x0, y0), (x0 + sx * int(size * 0.38), y0)], fill=orange)
        sd.polygon([(cx, cy), (x0, y0), (x0, y0 + sy * int(size * 0.38))], fill=orange)
        sd.polygon([(cx, cy), (x0, y0 + sy * int(size * 0.16)), (x0 + sx * int(size * 0.16), y0)], fill=black)
    # Clean cream-white St. George cross over rays + gold trim border
    sd.rectangle([cx - 108, 0, cx + 108, size], fill=(234, 226, 208))
    sd.rectangle([0, cy - 108, size, cy + 108], fill=(234, 226, 208))
    sd.rectangle([14, 14, size - 14, size - 14], outline=gold, width=20)
    # Central Gold Laurel Wreath Medallion & Black Double-Headed Eagle silhouette
    sd.ellipse([cx - 155, cy - 155, cx + 155, cy + 155], fill=(234, 226, 208), outline=gold, width=22)
    sd.ellipse([cx - 122, cy - 122, cx + 122, cy + 122], outline=gold_hi, width=6)
    # Eagle body + spread wings + twin heads + crown
    sd.ellipse([cx - 38, cy - 48, cx + 38, cy + 62], fill=black)
    sd.polygon([(cx - 25, cy - 28), (cx - 105, cy - 68), (cx - 95, cy + 28)], fill=black)
    sd.polygon([(cx + 25, cy - 28), (cx + 105, cy - 68), (cx + 95, cy + 28)], fill=black)
    sd.ellipse([cx - 38, cy - 78, cx - 10, cy - 48], fill=black)
    sd.ellipse([cx + 10, cy - 78, cx + 38, cy - 48], fill=black)
    sd.ellipse([cx - 18, cy - 106, cx + 18, cy - 76], fill=gold_hi)
    sd.ellipse([cx - 22, cy - 18, cx + 22, cy + 28], fill=(166, 32, 30))

    sg_arr = np.array(sg, dtype=np.float32) / 255.0
    sg_arr = np.clip(sg_arr * (0.91 + weave[..., None] * 0.25 + slub[..., None]), 0.04, 0.96)
    save_rgb(sg_arr, os.path.join(INF_TEX, "st_george_banner_diff.png"))


def build_props_textures(size=1024):
    rng = np.random.default_rng(1849)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)

    # Gold bullion epaulettes + officer sash
    ridge = np.sin(xx * (2.0 * math.pi / 22.0)) * 0.14 + rng.normal(0.0, 0.02, (size, size))
    gold_base = np.array([0.80, 0.65, 0.25], dtype=np.float32)
    save_rgb(np.clip(gold_base[None, None, :] * (0.90 + ridge[..., None]), 0.1, 0.98), os.path.join(INF_TEX, "gold_bullion_diff.png"))

    # Silver-black officer waist sash (alternating horizontal silver & black-orange stripes)
    band = ((yy / 64.0).astype(np.int32) % 3)
    sash = np.zeros((size, size, 3), dtype=np.float32)
    sash[band == 0] = np.array([0.72, 0.72, 0.73])
    sash[band == 1] = np.array([0.14, 0.14, 0.15])
    sash[band == 2] = np.array([0.70, 0.44, 0.16])
    sash *= (0.92 + np.sin(xx * 0.35)[..., None] * 0.08)
    save_rgb(sash, os.path.join(INF_TEX, "officer_sash_diff.png"))

    # Dark oiled walnut stock for flintlock/percussion muskets
    grain = np.sin((yy * 0.06 + np.sin(xx * 0.015) * 4.0) * math.pi) * 0.22 + rng.normal(0.0, 0.025, (size, size))
    walnut = np.array([0.24, 0.13, 0.07], dtype=np.float32)
    save_rgb(np.clip(walnut[None, None, :] * (0.88 + grain[..., None]), 0.04, 0.55), os.path.join(INF_TEX, "walnut_stock_diff.png"))


def main():
    build_tinted_pbr(INF_TEX, "caban", "greatcoat_grey", (128, 122, 112), 0.90, 0.98, contrast=2.1, add_weave=True)
    build_tinted_pbr(INF_TEX, "brown_leather", "pack_leather", (42, 30, 22), 0.68, 0.84, contrast=1.5)
    build_tinted_pbr(INF_TEX, "caban", "murid3_coat", (92, 76, 62), 0.91, 0.98, contrast=2.05, add_weave=True)
    build_tinted_pbr(INF_TEX, "caban", "murid3_beshmet", (102, 28, 36), 0.60, 0.72, contrast=1.10)
    build_banners(1024)
    build_props_textures(1024)
    print("Generated all 1K studio infantry PBR textures in", INF_TEX)


if __name__ == "__main__":
    main()
