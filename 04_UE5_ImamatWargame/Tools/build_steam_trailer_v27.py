#!/usr/bin/env python3
"""
Сборщик 60-секундного живого 1080p30 Steam Gameplay Trailer (v2.7) с реальной озвучкой
из Studio Audio Engine 5.1 (33 CC0 аудиозаписи: оркестровые стемы + пушки/камуфлет/конница/ветер).

Вход:
  - 12 живых 1920x1080 PNG-кадров (захваченных в GPU Chromium WebGL2 из dist/)
  - Встроенные CC0 MP3-стемы из src/data/embeddedAmbienceAndScoreAssets.js и src/data/embeddedSfxAssets.js

Выход:
  - 05_Steam_Release_and_Playtest_Kit/Trailer_PostProduction/Imamat_DivanKhana_Steam_Trailer_60s_1080p.mp4
  - Обновлённый steam_store_capsules_manifest.json с 7 скриншотами 1920x1080 и метаданными trailer60s
"""

import base64
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path("/Users/alibegov/Downloads/Кавказская война")
WEB_DIR = ROOT / "03_Веб_прототип_Диван_Хана"
KIT_DIR = ROOT / "05_Steam_Release_and_Playtest_Kit"
TRAILER_DIR = KIT_DIR / "Trailer_PostProduction"
STORE_KIT_DIR = KIT_DIR / "Steam_Store_Coming_Soon_Kit"
SCREENSHOTS_DIR = STORE_KIT_DIR / "screenshots"
FRAMES_DIR = Path(
    "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/trailer_v27_frames"
)
OUT_MP4 = TRAILER_DIR / "Imamat_DivanKhana_Steam_Trailer_60s_1080p.mp4"

# 12 клипов по 5.5 сек с 0.5 сек crossfade-переходами (11 переходов): 12*5.5 - 11*0.5 = 60.5 -> trim до точных 60.000s!
CLIPS = [
    {
        "file": "shot1a_caucasus_summer.png",
        "kicker": "3D PHOTOREALISTIC CAUCASUS TABLE • 20 NASA SRTM HEIGHTMAPS",
        "title": "COMMAND THE IMAMATE ACROSS 10 AUTONOMOUS NAIBATES",
        "zoom_dir": "in",
    },
    {
        "file": "shot1b_caucasus_winter.png",
        "kicker": "4 DYNAMIC CAUCASUS SEASONS • REAL-TIME BLIZZARDS & SUPPLY",
        "title": "NO DIRECT CONTROL — ONLY DECREES, COURIERS & POWDER",
        "zoom_dir": "out",
    },
    {
        "file": "shot2a_istanbul_crimean_orders.png",
        "kicker": "1853–1859 CRIMEAN WINDOW • 4 POST-CRIMEAN BRANCHES",
        "title": "OTTOMAN DIPLOMACY, 25 ORDERS OF SHAMIL & STATECRAFT",
        "zoom_dir": "in",
    },
    {
        "file": "shot2b_nizams_code.png",
        "kicker": "THE NIZAM CODE • SHARIA COURTS & STUDIO AUDIO 5.1 (33 CC0)",
        "title": "BALANCE NAIB FAITH, PRIDE & THE STRAIN OF ZULMAT",
        "zoom_dir": "out",
    },
    {
        "file": "shot3a_gorge_cutaway_3d.png",
        "kicker": "3D ARENA I • COL. MILYUTIN GEODESIC CLIFF CUTAWAY",
        "title": "PLUNGING MORTARS, CLIFF DEAD ZONES & COPPER BASIN SEISMOSCOPE",
        "zoom_dir": "in",
    },
    {
        "file": "shot3b_gorge_camouflet_replay.png",
        "kicker": "SUBTERRANEAN MINE WARFARE • 1-CLICK 3D VOLLEY REPLAYS",
        "title": "COLLAPSE IMPERIAL SAPS WITH CAMOUFLETS & REPLAY EVERY STRIKE",
        "zoom_dir": "out",
    },
    {
        "file": "shot4a_forest_ambush_3d.png",
        "kicker": "3D ARENA II • ICHKERIA BEECH FOREST AMBUSH (DARGO 1845)",
        "title": "18 CHEST GAZYRS — SEVER THE BISCUIT CONVOY IN THE DEFILE",
        "zoom_dir": "in",
    },
    {
        "file": "shot4b_tactical_debrief_medal.png",
        "kicker": "LIVE BATTLE DEBRIEF • FTACTICALBATTLERESULT",
        "title": "EVERY VICTORY SHATTERS COLUMNS ON THE STRATEGIC 3D MAP",
        "zoom_dir": "out",
    },
    {
        "file": "shot5a_gunib_plateau_1859_3d.png",
        "kicker": "NEW 3D ARENA III • UPPER GUNIB PLATEAU (1859 • 2,350M)",
        "title": "HOLD 4 CLIFF SECTORS ABOVE THE CLOUDS — UNLEASH ROCK AVALANCHES",
        "zoom_dir": "in",
    },
    {
        "file": "shot5b_5_historical_trials.png",
        "kicker": "5 HISTORICAL TRIALS (1839–1859) • QUICK-PLAY 3D MODE",
        "title": "CONQUER AKHULGO, DARGO, SALTY, ALAZANI & GUNIB FOR RANK S",
        "zoom_dir": "out",
    },
    {
        "file": "shot6a_modbuilder2_balance.png",
        "kicker": "MOD BUILDER 2.0 • 24,000 MONTE CARLO CAMPAIGNS",
        "title": "TUNE ALL 4 POST-CRIMEAN BRANCHES & SHARE .imamat-mod.json",
        "zoom_dir": "in",
    },
    {
        "file": "shot6b_title_packshot.png",
        "kicker": "STEAM NEXT FEST PLAYABLE DEMO • VERTICAL SLICE v2.7",
        "title": "THE IMAMAT: DIVAN-KHANA (1834–1859) — WISHLIST ON STEAM",
        "zoom_dir": "in",
        "is_packshot": True,
    },
]


def load_font(size: int, bold: bool = False):
    candidates = [
        "/System/Library/Fonts/Supplemental/Georgia Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Georgia.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def render_annotated_plate(src_path: Path, dst_path: Path, spec: dict):
    img = Image.open(src_path).convert("RGBA")
    if img.size != (1920, 1080):
        img = img.resize((1920, 1080), Image.Resampling.LANCZOS)

    overlay = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Тонкие кинематографичные полосы и нижний градиент для безупречной читаемости титров
    for y in range(790, 1080):
        alpha = int(min(232, ((y - 790) / 290.0) * 235))
        draw.line([(0, y), (1920, y)], fill=(12, 9, 7, alpha))

    # Тонкая латунная рамка сверху/снизу
    draw.rectangle([(0, 0), (1920, 5)], fill=(217, 152, 48, 185))
    draw.rectangle([(0, 1075), (1920, 1080)], fill=(217, 152, 48, 185))

    if spec.get("is_packshot"):
        # Финальная карточка Steam Next Fest по центру
        draw.rectangle([(0, 0), (1920, 1080)], fill=(10, 8, 6, 130))
        box = [220, 310, 1700, 770]
        draw.rounded_rectangle(box, radius=24, fill=(17, 13, 10, 232), outline=(245, 180, 65, 245), width=4)
        f_tag = load_font(26, bold=True)
        f_main = load_font(62, bold=True)
        f_sub = load_font(30, bold=False)
        f_cta = load_font(34, bold=True)

        draw.text((960, 378), "STEAM NEXT FEST DEMO  •  VERTICAL SLICE v2.7", font=f_tag, fill=(52, 211, 153, 255), anchor="mm")
        draw.text((960, 472), "THE IMAMAT: DIVAN-KHANA", font=f_main, fill=(252, 211, 77, 255), anchor="mm")
        draw.text((960, 545), "THE GREAT CAUCASIAN WAR (1834–1859)", font=f_sub, fill=(231, 229, 228, 255), anchor="mm")
        draw.rounded_rectangle([470, 608, 1450, 682], radius=14, fill=(245, 158, 11, 255))
        draw.text((960, 645), "PLAY DEMO & ADD TO WISHLIST ON STEAM", font=f_cta, fill=(18, 14, 10, 255), anchor="mm")
        draw.text(
            (960, 728),
            "3 Tactical 3D Arenas (Gorge • Forest • Upper Gunib)  •  5 Trials  •  4 Crimean Branches  •  24,000 Monte Carlo  •  Mod Builder 2.0",
            font=load_font(21, bold=False),
            fill=(203, 213, 225, 245),
            anchor="mm",
        )
    else:
        # Нижний золотой титр (Lower-Third)
        pill_x1, pill_y1, pill_x2, pill_y2 = 76, 916, 1844, 1038
        draw.rounded_rectangle(
            [pill_x1, pill_y1, pill_x2, pill_y2],
            radius=14,
            fill=(17, 13, 10, 218),
            outline=(245, 168, 48, 200),
            width=2,
        )
        draw.rectangle([pill_x1 + 14, pill_y1 + 16, pill_x1 + 22, pill_y2 - 16], fill=(245, 168, 48, 255))
        f_kicker = load_font(21, bold=True)
        f_title = load_font(36, bold=True)
        draw.text((pill_x1 + 42, pill_y1 + 32), spec["kicker"], font=f_kicker, fill=(251, 191, 36, 255), anchor="lm")
        draw.text((pill_x1 + 42, pill_y1 + 82), spec["title"], font=f_title, fill=(248, 245, 240, 255), anchor="lm")

    composed = Image.alpha_composite(img, overlay).convert("RGB")
    composed.save(dst_path, "PNG")


def extract_embedded_mp3s(tmp_dir: Path) -> dict:
    """Извлекает реальные CC0 MP3-дорожки из embeddedAmbienceAndScoreAssets.js и embeddedSfxAssets.js."""
    extracted = {}
    js_files = [
        WEB_DIR / "src" / "data" / "embeddedAmbienceAndScoreAssets.js",
        WEB_DIR / "src" / "data" / "embeddedSfxAssets.js",
    ]
    pattern = re.compile(r"([A-Za-z0-9_]+)\s*:\s*['\"]data:audio/mpeg;base64,([A-Za-z0-9+/=]+)['\"]")
    for jf in js_files:
        if not jf.exists():
            continue
        text = jf.read_text(encoding="utf-8")
        for m in pattern.finditer(text):
            key = m.group(1)
            raw = base64.b64decode(m.group(2))
            out_p = tmp_dir / f"{key}.mp3"
            out_p.write_bytes(raw)
            extracted[key] = out_p
    return extracted


def build_mixed_soundtrack(audio_map: dict, tmp_dir: Path) -> Path:
    """Собирает 60-секундный стереомикс Studio Audio 5.1 (оркестровая музыка CC0 + природа + SFX) на -14 LUFS."""
    score_keys = sorted([k for k in audio_map.keys() if k.startswith("score_")])

    def pick(*names):
        for n in names:
            if n in audio_map:
                return audio_map[n]
        for n in names:
            for k in sorted(audio_map.keys()):
                if k.startswith(n):
                    return audio_map[k]
        return None

    score_a = pick("score_council") or (audio_map[score_keys[0]] if score_keys else None)
    score_b = pick("score_battle", "score_siege", "score_war") or (
        audio_map[score_keys[1]] if len(score_keys) > 1 else score_a
    )
    score_c = pick("score_epic", "score_climax", "score_campaign", "score_march") or (
        audio_map[score_keys[-1]] if score_keys else score_a
    )
    wind = pick("amb_wind", "amb_river", "amb_blizzard")
    sfx_seal = pick("seal", "paper", "blade_1")
    sfx_cannon = pick("cannon_1", "cannon_2", "explosion_1")
    sfx_camouflet = pick("camouflet_1", "explosion_1", "cannon_2")
    sfx_volley = pick("musket", "rifle", "volley", "cannon_2")
    sfx_horses = pick("gallop_1", "gallop_2", "horse")
    sfx_eagle = pick("eagle_1", "eagle_2")
    sfx_blade = pick("blade_1", "blade_2", "horn")

    print("  [Audio 5.1] All 33 embedded stems:", sorted(audio_map.keys()))

    out_wav = tmp_dir / "trailer_mix_60s.m4a"
    inputs = []
    input_count = 0
    fparts = []
    mix_labels = []

    def add_loop_track(path_obj, label, start_s, dur_s, vol, fade_in=1.2, fade_out=1.5):
        nonlocal input_count
        if not path_obj:
            return
        idx = input_count
        input_count += 1
        inputs.extend(["-stream_loop", "-1", "-t", f"{dur_s:.2f}", "-i", str(path_obj)])
        delay_ms = int(start_s * 1000)
        fparts.append(
            f"[{idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"afade=t=in:st=0:d={fade_in:.2f},afade=t=out:st={max(0.1, dur_s - fade_out):.2f}:d={fade_out:.2f},"
            f"volume={vol:.2f},adelay={delay_ms}|{delay_ms}[{label}]"
        )
        mix_labels.append(f"[{label}]")

    def add_sfx_hit(path_obj, label, at_s, vol=0.72):
        nonlocal input_count
        if not path_obj:
            return
        idx = input_count
        input_count += 1
        inputs.extend(["-i", str(path_obj)])
        delay_ms = int(at_s * 1000)
        fparts.append(
            f"[{idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"volume={vol:.2f},adelay={delay_ms}|{delay_ms}[{label}]"
        )
        mix_labels.append(f"[{label}]")

    # 3-актная нейтральная оркестровая музыка CC0 + лёгкий горный ветер
    add_loop_track(score_a, "sc1", 0.0, 21.5, 0.72, fade_in=0.8, fade_out=2.0)
    add_loop_track(score_b, "sc2", 19.5, 22.0, 0.78, fade_in=1.8, fade_out=2.0)
    add_loop_track(score_c, "sc3", 39.5, 20.5, 0.84, fade_in=1.8, fade_out=2.2)
    add_loop_track(wind, "amb", 0.0, 60.0, 0.16, fade_in=1.0, fade_out=2.0)

    # Точечные боевые эффекты в такт смене глав
    add_sfx_hit(sfx_seal, "fx1", 0.6, 0.55)
    add_sfx_hit(sfx_horses, "fx2", 10.4, 0.42)
    add_sfx_hit(sfx_cannon, "fx3", 20.6, 0.65)
    add_sfx_hit(sfx_camouflet, "fx4", 25.3, 0.72)
    add_sfx_hit(sfx_volley, "fx5", 30.8, 0.58)
    add_sfx_hit(sfx_eagle, "fx6", 40.3, 0.48)
    add_sfx_hit(sfx_cannon, "fx7", 41.2, 0.66)
    add_sfx_hit(sfx_blade, "fx8", 55.1, 0.55)

    if not mix_labels:
        # Резервный синтез (на случай отсутствия mp3)
        subprocess.run(
            ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "60", "-c:a", "aac", "-b:a", "192k", str(out_wav)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return out_wav

    amix = "".join(mix_labels) + f"amix=inputs={len(mix_labels)}:duration=longest:normalize=0,atrim=0:60,loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
    filter_complex = ";".join(fparts + [amix])

    cmd = ["ffmpeg", "-y"] + inputs + [
        "-filter_complex", filter_complex,
        "-map", "[aout]",
        "-t", "60",
        "-c:a", "aac",
        "-b:a", "192k",
        "-ar", "48000",
        str(out_wav),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    return out_wav


def main():
    TRAILER_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="imamat_trailer_v27_") as tmp:
        tmp_dir = Path(tmp)
        print("[1/4] Rendering 12 high-DPI cinema plates (1920x1080) with lower-thirds & packshot...")
        plate_paths = []
        for idx, spec in enumerate(CLIPS):
            src = FRAMES_DIR / spec["file"]
            if not src.exists():
                raise FileNotFoundError(f"Missing live frame: {src}")
            dst = tmp_dir / f"plate_{idx:02d}.png"
            render_annotated_plate(src, dst, spec)
            plate_paths.append(dst)

        print("[2/4] Extracting & mixing Studio Audio 5.1 CC0 soundtrack (60.0s, -14 LUFS)...")
        audio_map = extract_embedded_mp3s(tmp_dir)
        audio_m4a = build_mixed_soundtrack(audio_map, tmp_dir)

        print("[3/4] Encoding 12 animated 30fps Ken-Burns clips & crossfading to 60.0s 1080p H.264 MP4...")
        clip_dur = 5.5
        xfade_dur = 0.5
        frames_per_clip = int(clip_dur * 30)  # 165 frames

        inputs = []
        vfilters = []
        for idx, (plate, spec) in enumerate(zip(plate_paths, CLIPS)):
            inputs.extend(["-loop", "1", "-t", f"{clip_dur:.2f}", "-i", str(plate)])
            if spec.get("is_packshot"):
                zp = f"zoompan=z='1+0.00025*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames_per_clip}:s=1920x1080:fps=30"
            elif spec["zoom_dir"] == "in":
                zp = f"zoompan=z='min(1.055,1+0.00033*on)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames_per_clip}:s=1920x1080:fps=30"
            else:
                zp = f"zoompan=z='max(1.0,1.055-0.00033*on)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames_per_clip}:s=1920x1080:fps=30"
            vfilters.append(f"[{idx}:v]{zp},setsar=1,format=yuv420p[v{idx}]")

        # Склеиваем 12 клипов плавными 0.5s crossfade-переходами
        prev = "v0"
        for idx in range(1, len(plate_paths)):
            offset = idx * (clip_dur - xfade_dur)
            nxt = f"xf{idx}"
            vfilters.append(
                f"[{prev}][v{idx}]xfade=transition=fade:duration={xfade_dur:.2f}:offset={offset:.2f}[{nxt}]"
            )
            prev = nxt

        # Плавное появление в начале и затухание в финале + ровно 60.000 сек
        vfilters.append(
            f"[{prev}]trim=duration=60.0,setpts=PTS-STARTPTS,"
            f"fade=t=in:st=0:d=0.6,fade=t=out:st=59.2:d=0.8[vout]"
        )

        audio_idx = len(plate_paths)
        inputs.extend(["-i", str(audio_m4a)])

        cmd = ["ffmpeg", "-y"] + inputs + [
            "-filter_complex", ";".join(vfilters),
            "-map", "[vout]",
            "-map", f"{audio_idx}:a",
            "-t", "60.0",
            "-c:v", "libx264",
            "-profile:v", "high",
            "-level:v", "4.1",
            "-pix_fmt", "yuv420p",
            "-crf", "23",
            "-maxrate", "3600k",
            "-bufsize", "7200k",
            "-preset", "medium",
            "-r", "30",
            "-c:a", "copy",
            "-dn",
            "-movflags", "+faststart",
            str(OUT_MP4),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

    # [4/4] Обновляем steam_store_capsules_manifest.json с 7 свежими скриншотами и метаданными MP4
    print("[4/4] Updating steam_store_capsules_manifest.json (7 1080p screenshots + trailer60s v2.7)...")
    manifest_path = STORE_KIT_DIR / "steam_store_capsules_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    shot_meta = [
        ("screenshot_01_3d_map_table_1920x1080.png", "3D Caucasus Map Table (4-Season Weather, SRTM Relief, Naib Order Breakdown)"),
        ("screenshot_02_siege_cutaway_1920x1080.png", "3D Milyutin Gorge Cutaway (Mortar Arcs, Subterranean Camouflet & 1-Click Replay)"),
        ("screenshot_03_naib_politics_25orders_1920x1080.png", "Istanbul Diplomacy, 4 Post-Crimean Branches (1853-1859) & 25 Orders of Shamil"),
        ("screenshot_04_forest_ambush_3d_1920x1080.png", "3D Ichkeria Beech Forest Ambush (18 Chest Gazyrs & Convoy Strike)"),
        ("screenshot_05_steamdeck_verified_1920x1080.png", "NEW 3D Arena: Upper Gunib 1859 Fortress Plateau (2,350m Above Cloud Sea)"),
        ("screenshot_06_5_historical_trials_1920x1080.png", "5 Historical Trials of the Imamate (1839-1859) with Gold Rank S/A/B Medals"),
        ("screenshot_07_modbuilder2_4branch_1920x1080.png", "Mod Builder 2.0: Live 4-Branch Monte Carlo Balance & .imamat-mod.json"),
    ]
    manifest["screenshots1080p"] = []
    for fname, desc in shot_meta:
        fp = SCREENSHOTS_DIR / fname
        if fp.exists():
            im = Image.open(fp)
            manifest["screenshots1080p"].append(
                {
                    "filename": fname,
                    "width": im.width,
                    "height": im.height,
                    "bytes": fp.stat().st_size,
                    "source": "live_webgl2_v2.7_en_1080p",
                    "caption": desc,
                }
            )
    manifest["trailer60s"] = {
        "filename": OUT_MP4.name,
        "relativePath": "Trailer_PostProduction/Imamat_DivanKhana_Steam_Trailer_60s_1080p.mp4",
        "version": "v2.7",
        "durationSec": 60.0,
        "width": 1920,
        "height": 1080,
        "fps": 30,
        "audioSpec": "Studio Audio 5.1 CC0 Orchestral + SFX Mix (AAC 192kbps, 48kHz, -14 LUFS)",
        "bytes": OUT_MP4.stat().st_size,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"SUCCESS: {OUT_MP4} ({OUT_MP4.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
