#!/usr/bin/env python3
"""
Generate high-definition crisp matte PBR textures (1024px hero textiles & skin)
for Master Hero #1 (Imam Shamil) from Poly Haven CC0 scans.
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
PH_DIR = os.path.join(CACHE, "pbr")
OUT_DIR = os.path.join(CACHE, "shamil_tex")
os.makedirs(OUT_DIR, exist_ok=True)


def load_ph(pid, kind, size=1024):
    for ext in ("jpg", "png"):
        p = os.path.join(PH_DIR, pid, f"{pid}_{kind}.{ext}")
        if os.path.exists(p):
            im = Image.open(p)
            if im.size != (size, size):
                im = im.resize((size, size), Image.Resampling.LANCZOS)
            return im
    raise FileNotFoundError(f"Missing Poly Haven {pid}_{kind}")


def build_tinted_pbr(pid, name, tint_rgb, rough_min, rough_max, contrast=1.0, add_weave=False):
    diff = np.array(load_ph(pid, "Diffuse", 1024).convert("RGB"), dtype=np.float32) / 255.0
    rough = np.array(load_ph(pid, "Rough", 1024).convert("L"), dtype=np.float32) / 255.0
    nor = np.array(load_ph(pid, "nor_gl", 1024).convert("RGB"), dtype=np.float32)

    lum = 0.299 * diff[..., 0] + 0.587 * diff[..., 1] + 0.114 * diff[..., 2]
    lum_norm = np.clip((lum - lum.mean()) * contrast + 0.5, 0.05, 1.15)

    if add_weave:
        # Crisp homespun diagonal twill wool grain so closeup renders show genuine fabric threads!
        yy, xx = np.mgrid[0:1024, 0:1024]
        twill = np.sin((xx + yy) * (2.0 * math.pi / 6.0)) * 0.045 + np.sin((xx - yy) * (2.0 * math.pi / 4.0)) * 0.025
        rng = np.random.default_rng(1845)
        slub = rng.normal(0.0, 0.028, (512, 1024)).repeat(2, axis=0)
        lum_norm = np.clip(lum_norm + twill + slub, 0.05, 1.15)
        # Inject subtle high-frequency normal weave relief too
        nor[..., 0] = np.clip(nor[..., 0] + twill * 220.0 + slub * 160.0, 0, 255)
        nor[..., 1] = np.clip(nor[..., 1] - twill * 180.0 + slub * 160.0, 0, 255)

    base_tint = np.array(tint_rgb, dtype=np.float32) / 255.0
    col = np.clip(base_tint[None, None, :] * (0.44 + 0.88 * lum_norm[..., None]), 0.0, 1.0)
    r_out = np.clip(rough_min + (rough - rough.min()) / max(1e-3, rough.max() - rough.min()) * (rough_max - rough_min), 0.04, 0.99)

    Image.fromarray((col * 255.0).astype(np.uint8)).save(os.path.join(OUT_DIR, f"{name}_diff.png"))
    Image.fromarray((r_out * 255.0).astype(np.uint8)).save(os.path.join(OUT_DIR, f"{name}_rough.png"))
    Image.fromarray(nor.astype(np.uint8)).save(os.path.join(OUT_DIR, f"{name}_nor.png"))


def build_shabrack_emerald_gold():
    diff = np.array(load_ph("caban", "Diffuse", 1024).convert("RGB"), dtype=np.float32) / 255.0
    rough = np.array(load_ph("caban", "Rough", 1024).convert("L"), dtype=np.float32) / 255.0
    nor = load_ph("caban", "nor_gl", 1024).convert("RGB")

    lum = 0.299 * diff[..., 0] + 0.587 * diff[..., 1] + 0.114 * diff[..., 2]
    emerald = np.array([0.042, 0.175, 0.095], dtype=np.float32)
    col = np.clip(emerald[None, None, :] * (0.64 + 0.72 * lum[..., None]), 0.0, 1.0)
    r_out = np.clip(0.85 + rough * 0.10, 0.80, 0.95)

    im = Image.fromarray((col * 255.0).astype(np.uint8))
    rim = Image.new("L", (1024, 1024), 0)
    dr = ImageDraw.Draw(rim)
    dr.rectangle([28, 28, 995, 995], outline=255, width=24)
    dr.rectangle([68, 68, 955, 955], outline=220, width=10)
    for cx, cy in [(130, 130), (894, 130), (130, 894), (894, 894)]:
        dr.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], outline=240, width=8)
        dr.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], outline=220, width=6)
        dr.line([cx - 40, cy, cx + 40, cy], fill=210, width=5)
        dr.line([cx, cy - 40, cx, cy + 40], fill=210, width=5)

    rim_arr = np.array(rim.filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255.0
    gold_rgb = np.array([0.60, 0.46, 0.19], dtype=np.float32)
    col_arr = np.array(im, dtype=np.float32) / 255.0
    col_arr = col_arr * (1.0 - rim_arr[..., None]) + (gold_rgb * (0.76 + 0.38 * lum[..., None])) * rim_arr[..., None]
    r_out = r_out * (1.0 - rim_arr * 0.45)

    Image.fromarray(np.clip(col_arr * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(OUT_DIR, "shabrack_diff.png"))
    Image.fromarray(np.clip(r_out * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(OUT_DIR, "shabrack_rough.png"))
    nor.save(os.path.join(OUT_DIR, "shabrack_nor.png"))


def build_hair_cards(name, base_rgb, hi_rgb, low_rgb, grey_frac=0.18, n_strands=1450, width_scale=1.0, grey_rgb=(138, 128, 120)):
    W, H = 1024, 1024
    col = Image.new("RGBA", (W, H), (base_rgb[0], base_rgb[1], base_rgb[2], 0))
    draw = ImageDraw.Draw(col)
    rng = np.random.default_rng(1859 if "beard" in name else 1845)
    is_beard = "beard" in name
    for _ in range(n_strands):
        x0 = rng.uniform(0.03 * W, 0.97 * W)
        y0 = rng.uniform(0.0, 0.12 * H)
        length = rng.uniform(0.45 * H, 0.96 * H)
        amp = rng.uniform(-34.0, 34.0) if is_beard else rng.uniform(-22.0, 22.0)
        freq = rng.uniform(1.8, 4.2) if is_beard else rng.uniform(1.0, 2.8)
        phase = rng.uniform(0, 6.28)
        pick = rng.random()
        if pick < grey_frac:
            c = np.array(grey_rgb, dtype=np.float32)
        elif pick < 0.52:
            t = rng.random()
            c = np.array(base_rgb) * (1 - t) + np.array(hi_rgb) * t
        else:
            t = rng.random()
            c = np.array(base_rgb) * (1 - t) + np.array(low_rgb) * t
        pts = []
        segs = 20
        for s in range(segs + 1):
            t = s / segs
            px = x0 + math.sin(t * math.pi * freq + phase) * amp * (0.35 + 0.65 * t)
            py = y0 + t * length
            pts.append((px, py))
        alpha_root = int(rng.uniform(210, 255))
        for s in range(segs):
            t = s / segs
            a = int(alpha_root * math.sin(min(1.0, (1.0 - t) * 1.12) * math.pi * 0.5))
            shade = 0.76 + 0.26 * (1.0 - t * 0.45)
            rgb = tuple(int(np.clip(v * shade, 0, 255)) for v in c)
            w_px = max(1, int(round(3.1 * width_scale * (1.0 - t * 0.68))))
            draw.line([pts[s], pts[s + 1]], fill=(rgb[0], rgb[1], rgb[2], a), width=w_px)
    col.save(os.path.join(OUT_DIR, f"{name}.png"))


def build_beard_pbr():
    W, H = 1024, 1024
    col_im = Image.new("RGB", (W, H), (15, 14, 15))
    hgt_im = Image.new("L", (W, H), 48)
    cd = ImageDraw.Draw(col_im)
    hd = ImageDraw.Draw(hgt_im)
    rng = np.random.default_rng(185901)

    for _ in range(2800):
        x0 = rng.uniform(0.0, W)
        y0 = rng.uniform(-0.18 * H, 0.92 * H)
        length = rng.uniform(0.16 * H, 0.42 * H)
        amp = rng.uniform(14.0, 32.0) * rng.choice([-1.0, 1.0])
        freq = rng.uniform(2.5, 5.5)
        phase = rng.uniform(0, 6.28)
        pick = rng.random()
        if pick < 0.04:
            rgb = (72, 68, 65)
            hv = int(rng.uniform(210, 245))
        elif pick < 0.36:
            rgb = (48, 44, 42)
            hv = int(rng.uniform(175, 225))
        elif pick < 0.74:
            rgb = (22, 20, 20)
            hv = int(rng.uniform(120, 175))
        else:
            rgb = (8, 8, 9)
            hv = int(rng.uniform(60, 115))
        segs = 16
        pts = []
        for s in range(segs + 1):
            t = s / segs
            px = x0 + math.sin(t * math.pi * freq + phase) * amp * (0.4 + 0.6 * math.sin(t * math.pi))
            py = y0 + t * length
            pts.append((px, py))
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
    col_arr = col_arr * (0.82 + 0.36 * curl_lum[..., None]) + np.array([0.012, 0.011, 0.012]) * curl_lum[..., None]
    col_arr = np.clip(col_arr, 0.01, 0.55)
    Image.fromarray((col_arr * 255.0).astype(np.uint8)).save(os.path.join(OUT_DIR, "shamil_beard_pbr_diff.png"))

    h_arr = np.array(hgt_im.filter(ImageFilter.GaussianBlur(1.1)), dtype=np.float32) / 255.0
    h_blend = h_arr * 0.78 + curl_lum * 0.22
    gx = (np.roll(h_blend, -1, axis=1) - np.roll(h_blend, 1, axis=1)) * 2.6
    gy = (np.roll(h_blend, -1, axis=0) - np.roll(h_blend, 1, axis=0)) * 2.6
    nz = np.ones_like(gx)
    inv_len = 1.0 / np.sqrt(gx * gx + gy * gy + nz * nz)
    nx_gl = (-gx * inv_len) * 0.5 + 0.5
    ny_gl = (gy * inv_len) * 0.5 + 0.5
    nz_gl = (nz * inv_len) * 0.5 + 0.5
    nor_strand = np.stack([nx_gl, ny_gl, nz_gl], axis=-1) * 255.0
    nor_out = np.clip(nor_strand * 0.80 + curl_nor * 0.20, 0, 255).astype(np.uint8)
    Image.fromarray(nor_out).save(os.path.join(OUT_DIR, "shamil_beard_pbr_nor.png"))

    rough_arr = np.clip(0.86 - h_blend * 0.24, 0.62, 0.86)
    Image.fromarray((rough_arr * 255.0).astype(np.uint8)).save(os.path.join(OUT_DIR, "shamil_beard_pbr_rough.png"))


def build_skin_and_eye_and_kubachi():
    rng = np.random.default_rng(1839)
    H, W = 512, 512
    pore = rng.normal(0.0, 0.028, (H, W))
    base = np.array([0.62, 0.46, 0.37], dtype=np.float32)
    skin = np.clip(base[None, None, :] + pore[..., None], 0.1, 0.88)
    Image.fromarray((skin * 255.0).astype(np.uint8)).save(os.path.join(OUT_DIR, "shamil_skin_diff.png"))
    r_skin = np.clip(0.78 + rng.normal(0.0, 0.035, (H, W)), 0.68, 0.88)
    Image.fromarray((r_skin * 255.0).astype(np.uint8)).save(os.path.join(OUT_DIR, "shamil_skin_rough.png"))

    # Weathered 50yo face UV (u=0..1 left->right, v=0..1 top->bottom)
    face = Image.new("RGB", (512, 512), (160, 116, 92))
    fd = ImageDraw.Draw(face)
    for ex in (190, 322):
        fd.ellipse([ex - 48, 176, ex + 48, 232], fill=(104, 68, 54))
        fd.ellipse([ex - 30, 192, ex + 30, 222], fill=(58, 38, 32))
    fd.rectangle([232, 146, 280, 196], fill=(116, 76, 60))
    fd.ellipse([126, 230, 214, 308], fill=(144, 94, 74))
    fd.ellipse([298, 230, 386, 308], fill=(144, 94, 74))
    fd.rectangle([244, 194, 268, 286], fill=(170, 126, 102))
    fd.ellipse([228, 272, 284, 298], fill=(114, 72, 56))
    fd.ellipse([222, 314, 290, 336], fill=(126, 76, 66))
    # Gentle warm shadow strictly behind beard edge (no muddy grey stains on cheeks or neck)
    fd.chord([148, 336, 364, 464], 0, 180, fill=(132, 98, 78))
    face = face.filter(ImageFilter.GaussianBlur(8.5))
    f_arr = np.array(face, dtype=np.float32) / 255.0 + rng.normal(0.0, 0.025, (512, 512, 3))
    Image.fromarray(np.clip(f_arr * 255.0, 0, 255).astype(np.uint8)).save(os.path.join(OUT_DIR, "shamil_face_diff.png"))

    eye = Image.new("RGB", (256, 256), (206, 198, 190))
    ed = ImageDraw.Draw(eye)
    ed.ellipse([54, 54, 202, 202], fill=(32, 42, 34), outline=(18, 22, 19), width=6)
    ed.ellipse([66, 66, 190, 190], fill=(56, 72, 58))
    ed.ellipse([102, 102, 154, 154], fill=(8, 8, 8))
    ed.rectangle([0, 0, 256, 78], fill=(64, 52, 46))
    eye.filter(ImageFilter.GaussianBlur(1.2)).save(os.path.join(OUT_DIR, "shamil_eye_diff.png"))

    k_img = Image.new("RGB", (512, 512), (168, 168, 174))
    kd = ImageDraw.Draw(k_img)
    for y in range(16, 512, 32):
        kd.line([0, y, 512, y], fill=(30, 28, 32), width=4)
        for x in range(16, 512, 32):
            kd.arc([x - 12, y - 12, x + 12, y + 12], 0, 270, fill=(24, 22, 26), width=3)
            kd.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(210, 210, 216))
    k_arr = np.array(k_img, dtype=np.float32) + rng.normal(0.0, 6.0, (512, 512, 3))
    Image.fromarray(np.clip(k_arr, 18, 235).astype(np.uint8)).save(os.path.join(OUT_DIR, "kubachi_niello_diff.png"))


def main():
    build_tinted_pbr("caban", "cherkesska_ivory", (188, 178, 155), 0.91, 0.98, contrast=2.05, add_weave=True)
    build_tinted_pbr("caban", "turban_linen", (210, 203, 184), 0.90, 0.96, contrast=1.60, add_weave=True)
    build_tinted_pbr("curly_teddy_natural", "papakha_fur", (36, 27, 22), 0.92, 0.98, contrast=1.80)
    build_tinted_pbr("curly_teddy_natural", "burka_felt", (28, 22, 19), 0.92, 0.98, contrast=1.80)
    build_tinted_pbr("caban", "beshmet_emerald", (15, 62, 38), 0.56, 0.68, contrast=1.10)
    build_tinted_pbr("brown_leather", "saddle_leather", (102, 62, 36), 0.55, 0.72, contrast=1.35)
    build_tinted_pbr("fabric_leather_01", "black_leather", (28, 25, 24), 0.58, 0.76, contrast=1.35)

    build_shabrack_emerald_gold()
    build_beard_pbr()
    build_hair_cards(
        "henna_beard_cards",
        base_rgb=(18, 17, 18),
        hi_rgb=(50, 46, 44),
        low_rgb=(8, 8, 9),
        grey_frac=0.04,
        n_strands=1550,
        width_scale=0.88,
        grey_rgb=(74, 70, 68),
    )
    build_hair_cards(
        "dark_fur_cards",
        base_rgb=(32, 24, 20),
        hi_rgb=(54, 41, 34),
        low_rgb=(16, 12, 10),
        grey_frac=0.05,
        n_strands=1200,
        width_scale=1.35,
    )
    build_skin_and_eye_and_kubachi()
    print("Generated crisp 1K weave & weathered textures in", OUT_DIR)


if __name__ == "__main__":
    main()
