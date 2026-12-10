#!/usr/bin/env python3
"""
Generate 1K matte studio PBR textures (horse coats, alpha manes/tails, wool cherkesskas,
beshmet silks, velvet shabracks, wavy-curly beards, and character faces) for
Hadji Murad, Baysungur Benoevsky, and Centurion of Murtazeks.
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
PH_DIR = os.path.join(CACHE, "pbr")
HORSE_TEX = os.path.join(CACHE, "horse_tex")
HEROES_TEX = os.path.join(CACHE, "heroes_tex")
os.makedirs(HORSE_TEX, exist_ok=True)
os.makedirs(HEROES_TEX, exist_ok=True)


def load_ph(pid, kind, size=1024):
    for ext in ("jpg", "png"):
        p = os.path.join(PH_DIR, pid, f"{pid}_{kind}.{ext}")
        if os.path.exists(p):
            im = Image.open(p)
            if im.size != (size, size):
                im = im.resize((size, size), Image.Resampling.LANCZOS)
            return im
    raise FileNotFoundError(f"Missing Poly Haven {pid}_{kind}")


def build_horse_coats_and_manes():
    base_img = Image.open(os.path.join(HORSE_TEX, "Default_OBJ_Base_color.jpg")).convert("RGB")
    h, w = base_img.height, base_img.width
    b_arr = np.array(base_img, dtype=np.float32) / 255.0
    lum = 0.299 * b_arr[..., 0] + 0.587 * b_arr[..., 1] + 0.114 * b_arr[..., 2]
    yy = np.linspace(0.0, 1.0, h)[:, None]
    hoof_mask = np.clip((0.195 - yy) / 0.03, 0.0, 1.0).astype(np.float32)
    pink_mask = np.clip((b_arr[..., 0] - b_arr[..., 2] - 0.09) * 5.0, 0.0, 1.0)
    dark_skin = np.clip((0.18 - lum) / 0.14, 0.0, 1.0)
    rng = np.random.default_rng(1848)
    fine_strand = rng.normal(0.0, 0.016, (h // 2, w)).repeat(2, axis=0)

    # Smooth blurred multi-scale organic dapple pattern in UV space (clearly readable on Dapple-Grey)
    dapple_im = Image.new("L", (w, h), 128)
    dd = ImageDraw.Draw(dapple_im)
    for _ in range(560):
        cx = rng.uniform(0, w)
        cy = rng.uniform(0.20 * h, 0.98 * h)
        rx = rng.uniform(0.011 * w, 0.032 * w)
        ry = rx * rng.uniform(0.65, 1.35)
        val = int(rng.choice([38, 62, 178, 206]))
        dd.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=val)
    dapple_arr = (np.array(dapple_im.filter(ImageFilter.GaussianBlur(6.5)), dtype=np.float32) / 255.0 - 0.5) * 0.36

    hoof_dark = np.stack([
        np.clip(lum * 0.65 + 0.06, 0.08, 0.34),
        np.clip(lum * 0.63 + 0.055, 0.08, 0.32),
        np.clip(lum * 0.60 + 0.05, 0.07, 0.30),
    ], axis=-1)

    # 1. Hadji Murad: Dapple-Grey Arabo-Kabardian
    grey_val = np.clip(0.68 + (lum - 0.38) * 0.32 + dapple_arr + fine_strand, 0.40, 0.88)
    dapple_rgb = np.stack([grey_val * 0.98, grey_val * 0.98, grey_val * 0.99], axis=-1)
    dapple_rgb = dapple_rgb * (1.0 - dark_skin[..., None] * 0.62) + np.array([0.22, 0.22, 0.24]) * (dark_skin[..., None] * 0.62)
    dapple_rgb = dapple_rgb * (1.0 - pink_mask[..., None] * 0.42) + np.array([0.58, 0.48, 0.47]) * (pink_mask[..., None] * 0.42)
    dapple_final = dapple_rgb * (1.0 - hoof_mask[..., None]) + hoof_dark * hoof_mask[..., None]
    Image.fromarray(np.clip(dapple_final * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(HORSE_TEX, "Horse_DappleGrey_Albedo.png"))

    # 2. Baysungur: Dark Bay with Black Points
    bay_base = np.array([0.36, 0.16, 0.08], dtype=np.float32)
    bay_mod = np.clip(0.72 + (lum - 0.36) * 0.85 + fine_strand, 0.36, 1.32)
    bay_rgb = np.clip(bay_base[None, None, :] * bay_mod[..., None], 0.04, 0.62)
    bay_rgb = bay_rgb * (1.0 - dark_skin[..., None] * 0.78) + np.array([0.07, 0.055, 0.05]) * (dark_skin[..., None] * 0.78)
    bay_rgb = bay_rgb * (1.0 - pink_mask[..., None] * 0.35) + np.array([0.42, 0.26, 0.22]) * (pink_mask[..., None] * 0.35)
    bay_final = bay_rgb * (1.0 - hoof_mask[..., None]) + hoof_dark * hoof_mask[..., None]
    Image.fromarray(np.clip(bay_final * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(HORSE_TEX, "Horse_DarkBay_Albedo.png"))

    # 3. Murtazek: Raven-Black with readable muscular highlights
    blk_base = np.array([0.11, 0.11, 0.12], dtype=np.float32)
    blk_mod = np.clip(0.84 + (lum - 0.36) * 0.90 + fine_strand * 0.6, 0.46, 1.55)
    blk_rgb = np.clip(blk_base[None, None, :] * blk_mod[..., None], 0.045, 0.24)
    blk_rgb = blk_rgb * (1.0 - dark_skin[..., None] * 0.55) + np.array([0.04, 0.04, 0.045]) * (dark_skin[..., None] * 0.55)
    blk_rgb = blk_rgb * (1.0 - pink_mask[..., None] * 0.30) + np.array([0.28, 0.21, 0.21]) * (pink_mask[..., None] * 0.30)
    blk_final = blk_rgb * (1.0 - hoof_mask[..., None]) + (hoof_dark * 0.65) * hoof_mask[..., None]
    Image.fromarray(np.clip(blk_final * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(HORSE_TEX, "Horse_RavenBlack_Albedo.png"))

    # Alpha Horsehair Cards (Grey for Hadji Murad, Black for Baysungur & Murtazek)
    for out_name, tone_lo, tone_hi, bg_rgb in [
        ("Horsehair_Grey_Cards.png", 142, 214, (176, 176, 178)),
        ("Horsehair_Black_Cards.png", 14, 46, (22, 21, 22)),
    ]:
        Wh, Hh = 1024, 1024
        col = Image.new("RGBA", (Wh, Hh), (bg_rgb[0], bg_rgb[1], bg_rgb[2], 0))
        draw = ImageDraw.Draw(col)
        hrng = np.random.default_rng(79 if "Grey" in out_name else 83)
        for _ in range(1050):
            x0 = hrng.uniform(0.03 * Wh, 0.97 * Wh)
            y0 = hrng.uniform(0.0, 0.12 * Hh)
            length = hrng.uniform(0.55 * Hh, 0.96 * Hh)
            amp = hrng.uniform(-18.0, 18.0)
            freq = hrng.uniform(0.8, 2.2)
            phase = hrng.uniform(0, 6.28)
            tone = int(hrng.uniform(tone_lo, tone_hi))
            alpha_root = int(hrng.uniform(200, 255))
            pts = []
            segs = 18
            for s in range(segs + 1):
                t = s / segs
                px = x0 + math.sin(t * math.pi * freq + phase) * amp * t
                py = y0 + t * length
                pts.append((px, py))
            for s in range(segs):
                t = s / segs
                a = int(alpha_root * math.sin(min(1.0, (1.0 - t) * 1.15) * math.pi * 0.5))
                c_sh = int(tone * (0.84 + 0.16 * (1.0 - t * 0.5)))
                w_px = max(1, int(round(3.6 * (1.0 - t * 0.68))))
                draw.line([pts[s], pts[s + 1]], fill=(c_sh, c_sh, int(min(255, c_sh * 1.02)), a), width=w_px)
        col.save(os.path.join(HORSE_TEX, out_name))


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


def build_shabrack(out_dir, cloth_rgb, trim_rgb, has_medallions=True, r_base=0.85):
    diff = np.array(load_ph("caban", "Diffuse", 1024).convert("RGB"), dtype=np.float32) / 255.0
    rough = np.array(load_ph("caban", "Rough", 1024).convert("L"), dtype=np.float32) / 255.0
    nor = load_ph("caban", "nor_gl", 1024).convert("RGB")
    lum = 0.299 * diff[..., 0] + 0.587 * diff[..., 1] + 0.114 * diff[..., 2]
    col = np.clip(np.array(cloth_rgb, dtype=np.float32)[None, None, :] * (0.64 + 0.72 * lum[..., None]), 0.0, 1.0)
    r_out = np.clip(r_base + rough * 0.10, 0.78, 0.96)

    im = Image.fromarray((col * 255.0).astype(np.uint8))
    rim = Image.new("L", (1024, 1024), 0)
    dr = ImageDraw.Draw(rim)
    dr.rectangle([28, 28, 995, 995], outline=255, width=22)
    dr.rectangle([68, 68, 955, 955], outline=210, width=9)
    if has_medallions:
        for cx, cy in [(130, 130), (894, 130), (130, 894), (894, 894)]:
            dr.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], outline=240, width=8)
            dr.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], outline=220, width=6)
            dr.line([cx - 40, cy, cx + 40, cy], fill=210, width=5)
            dr.line([cx, cy - 40, cx, cy + 40], fill=210, width=5)

    rim_arr = np.array(rim.filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255.0
    col_arr = np.array(im, dtype=np.float32) / 255.0
    t_rgb = np.array(trim_rgb, dtype=np.float32)
    col_arr = col_arr * (1.0 - rim_arr[..., None]) + (t_rgb * (0.76 + 0.38 * lum[..., None])) * rim_arr[..., None]
    r_out = r_out * (1.0 - rim_arr * 0.42)

    Image.fromarray(np.clip(col_arr * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, "shabrack_diff.png"))
    Image.fromarray(np.clip(r_out * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, "shabrack_rough.png"))
    nor.save(os.path.join(out_dir, "shabrack_nor.png"))


def build_beard_pbr_and_cards(out_dir, base_rgb, hi_rgb, low_rgb, grey_rgb, grey_frac, seed=1850):
    W, H = 1024, 1024
    col_im = Image.new("RGB", (W, H), low_rgb)
    hgt_im = Image.new("L", (W, H), 48)
    cd = ImageDraw.Draw(col_im)
    hd = ImageDraw.Draw(hgt_im)
    rng = np.random.default_rng(seed)

    for _ in range(2800):
        x0 = rng.uniform(0.0, W)
        y0 = rng.uniform(-0.18 * H, 0.92 * H)
        length = rng.uniform(0.16 * H, 0.42 * H)
        amp = rng.uniform(14.0, 32.0) * rng.choice([-1.0, 1.0])
        freq = rng.uniform(2.5, 5.5)
        phase = rng.uniform(0, 6.28)
        pick = rng.random()
        if pick < grey_frac:
            rgb = grey_rgb
            hv = int(rng.uniform(210, 245))
        elif pick < grey_frac + 0.34:
            rgb = hi_rgb
            hv = int(rng.uniform(175, 225))
        elif pick < 0.74:
            rgb = base_rgb
            hv = int(rng.uniform(120, 175))
        else:
            rgb = low_rgb
            hv = int(rng.uniform(60, 115))
        segs = 16
        pts = [(x0 + math.sin((s / segs) * math.pi * freq + phase) * amp * (0.4 + 0.6 * math.sin((s / segs) * math.pi)), y0 + (s / segs) * length) for s in range(segs + 1)]
        w_px = int(rng.choice([2, 3, 4]))
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                if 0 <= x0 + ox <= W + 64 and -120 <= y0 + oy <= H + 120:
                    s_pts = [(p[0] + ox, p[1] + oy) for p in pts]
                    cd.line(s_pts, fill=rgb, width=w_px)
                    hd.line(s_pts, fill=hv, width=w_px)

    curl_diff = np.array(load_ph("curly_teddy_natural", "Diffuse", 1024).convert("RGB"), dtype=np.float32) / 255.0
    curl_lum = 0.299 * curl_diff[..., 0] + 0.587 * curl_diff[..., 1] + 0.114 * curl_diff[..., 2]
    curl_nor = np.array(load_ph("curly_teddy_natural", "nor_gl", 1024).convert("RGB"), dtype=np.float32)

    col_arr = np.array(col_im, dtype=np.float32) / 255.0
    col_arr = np.clip(col_arr * (0.82 + 0.36 * curl_lum[..., None]) + np.array([0.012, 0.011, 0.012]) * curl_lum[..., None], 0.01, 0.68)
    Image.fromarray((col_arr * 255.0).astype(np.uint8)).save(os.path.join(out_dir, "beard_pbr_diff.png"))

    h_arr = np.array(hgt_im.filter(ImageFilter.GaussianBlur(1.1)), dtype=np.float32) / 255.0
    h_blend = h_arr * 0.78 + curl_lum * 0.22
    gx = (np.roll(h_blend, -1, axis=1) - np.roll(h_blend, 1, axis=1)) * 2.6
    gy = (np.roll(h_blend, -1, axis=0) - np.roll(h_blend, 1, axis=0)) * 2.6
    nz = np.ones_like(gx)
    inv_len = 1.0 / np.sqrt(gx * gx + gy * gy + nz * nz)
    nor_strand = np.stack([(-gx * inv_len) * 0.5 + 0.5, (gy * inv_len) * 0.5 + 0.5, (nz * inv_len) * 0.5 + 0.5], axis=-1) * 255.0
    Image.fromarray(np.clip(nor_strand * 0.80 + curl_nor * 0.20, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, "beard_pbr_nor.png"))

    rough_arr = np.clip(0.86 - h_blend * 0.24, 0.62, 0.86)
    Image.fromarray((rough_arr * 255.0).astype(np.uint8)).save(os.path.join(out_dir, "beard_pbr_rough.png"))

    # Alpha beard cards for bottom fringe & mustache tips
    cards = Image.new("RGBA", (W, H), (base_rgb[0], base_rgb[1], base_rgb[2], 0))
    cdr = ImageDraw.Draw(cards)
    crng = np.random.default_rng(seed + 17)
    for _ in range(1500):
        x0 = crng.uniform(0.03 * W, 0.97 * W)
        y0 = crng.uniform(0.0, 0.12 * H)
        length = crng.uniform(0.45 * H, 0.96 * H)
        amp = crng.uniform(-32.0, 32.0)
        freq = crng.uniform(1.8, 4.2)
        phase = crng.uniform(0, 6.28)
        pick = crng.random()
        if pick < grey_frac:
            c = np.array(grey_rgb, dtype=np.float32)
        elif pick < grey_frac + 0.42:
            t = crng.random()
            c = np.array(base_rgb) * (1 - t) + np.array(hi_rgb) * t
        else:
            t = crng.random()
            c = np.array(base_rgb) * (1 - t) + np.array(low_rgb) * t
        segs = 20
        pts = [(x0 + math.sin((s / segs) * math.pi * freq + phase) * amp * (0.35 + 0.65 * (s / segs)), y0 + (s / segs) * length) for s in range(segs + 1)]
        alpha_root = int(crng.uniform(210, 255))
        for s in range(segs):
            t = s / segs
            a = int(alpha_root * math.sin(min(1.0, (1.0 - t) * 1.12) * math.pi * 0.5))
            shade = 0.76 + 0.26 * (1.0 - t * 0.45)
            rgb = tuple(int(np.clip(v * shade, 0, 255)) for v in c)
            cdr.line([pts[s], pts[s + 1]], fill=(rgb[0], rgb[1], rgb[2], a), width=max(1, int(round(2.7 * (1.0 - t * 0.68)))))
    cards.save(os.path.join(out_dir, "beard_cards.png"))


def build_face_tex(out_dir, age_shadow=1.0, scar=False):
    rng = np.random.default_rng(1849 if scar else 1842)
    face = Image.new("RGB", (512, 512), (160, 116, 92))
    fd = ImageDraw.Draw(face)
    for ex in (190, 322):
        fd.ellipse([ex - 48, 176, ex + 48, 232], fill=(104, 68, 54) if age_shadow >= 1.0 else (120, 82, 66))
        fd.ellipse([ex - 30, 192, ex + 30, 222], fill=(58, 38, 32) if age_shadow >= 1.0 else (72, 48, 40))
    fd.rectangle([232, 146, 280, 196], fill=(118, 78, 62))
    fd.ellipse([126, 230, 214, 308], fill=(144, 94, 74))
    fd.ellipse([298, 230, 386, 308], fill=(144, 94, 74))
    fd.rectangle([244, 194, 268, 286], fill=(170, 126, 102))
    fd.ellipse([228, 272, 284, 298], fill=(114, 72, 56))
    fd.ellipse([222, 314, 290, 336], fill=(126, 76, 66))
    fd.chord([148, 336, 364, 464], 0, 180, fill=(132, 98, 78))
    if scar:
        # Weathered saber scar across left brow & upper cheek below eye patch
        fd.line([(295, 162), (356, 276)], fill=(124, 68, 58), width=5)
    face = face.filter(ImageFilter.GaussianBlur(8.5))
    f_arr = np.array(face, dtype=np.float32) / 255.0 + rng.normal(0.0, 0.025, (512, 512, 3))
    Image.fromarray(np.clip(f_arr * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, "face_diff.png"))


def main():
    build_horse_coats_and_manes()

    # Hero #2: Hadji Murad
    hm_dir = os.path.join(HEROES_TEX, "hadji_murat")
    os.makedirs(hm_dir, exist_ok=True)
    build_tinted_pbr(hm_dir, "caban", "cherkesska", (196, 188, 168), 0.91, 0.98, contrast=2.0, add_weave=True)
    build_tinted_pbr(hm_dir, "caban", "beshmet", (68, 38, 28), 0.58, 0.70, contrast=1.10)
    build_shabrack(hm_dir, cloth_rgb=(0.42, 0.075, 0.075), trim_rgb=(0.64, 0.49, 0.21), has_medallions=True)
    build_beard_pbr_and_cards(hm_dir, base_rgb=(26, 18, 14), hi_rgb=(54, 38, 28), low_rgb=(10, 8, 7), grey_rgb=(78, 62, 50), grey_frac=0.02, seed=1851)
    build_face_tex(hm_dir, age_shadow=0.85, scar=False)

    # Hero #3: Baysungur Benoevsky
    bs_dir = os.path.join(HEROES_TEX, "baysungur")
    os.makedirs(bs_dir, exist_ok=True)
    build_tinted_pbr(bs_dir, "caban", "cherkesska", (34, 32, 31), 0.92, 0.98, contrast=2.1, add_weave=True)
    build_tinted_pbr(bs_dir, "caban", "beshmet", (22, 54, 36), 0.62, 0.74, contrast=1.10)
    build_shabrack(bs_dir, cloth_rgb=(0.08, 0.20, 0.12), trim_rgb=(0.18, 0.24, 0.14), has_medallions=False, r_base=0.88)
    build_beard_pbr_and_cards(bs_dir, base_rgb=(24, 23, 24), hi_rgb=(54, 51, 49), low_rgb=(10, 10, 11), grey_rgb=(122, 118, 114), grey_frac=0.32, seed=1861)
    build_face_tex(bs_dir, age_shadow=1.0, scar=True)

    # Hero #4: Centurion of Murtazeks
    mz_dir = os.path.join(HEROES_TEX, "murtazek")
    os.makedirs(mz_dir, exist_ok=True)
    build_tinted_pbr(mz_dir, "caban", "cherkesska", (42, 48, 56), 0.91, 0.98, contrast=2.05, add_weave=True)
    build_tinted_pbr(mz_dir, "caban", "beshmet", (96, 22, 26), 0.56, 0.68, contrast=1.10)
    build_shabrack(mz_dir, cloth_rgb=(0.30, 0.065, 0.072), trim_rgb=(0.66, 0.67, 0.70), has_medallions=True)
    build_beard_pbr_and_cards(mz_dir, base_rgb=(18, 17, 18), hi_rgb=(48, 45, 43), low_rgb=(8, 8, 9), grey_rgb=(74, 70, 68), grey_frac=0.03, seed=1853)
    build_face_tex(mz_dir, age_shadow=0.90, scar=False)

    print("Generated 1K horse coats, manes, wool/silk/shabrack/beard/face textures in", HEROES_TEX)


if __name__ == "__main__":
    main()
