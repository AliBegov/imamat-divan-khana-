#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
IMAMAT: DIVAN-KHANA — 60s Steam Trailer Post-Production Assets Generator (Milestone M17)
Generates industry-standard video editing & localization files in:
  05_Steam_Release_and_Playtest_Kit/Trailer_PostProduction/
    1) Imamat_Steam_Trailer_60s_RU.srt (SubRip Russian voiceover + lower-third subtitles)
    2) Imamat_Steam_Trailer_60s_EN.srt (SubRip English voiceover + lower-third subtitles)
    3) Imamat_Steam_Trailer_60s_CMX3600.edl (CMX 3600 Edit Decision List @ 24fps for DaVinci Resolve / Premiere Pro)
    4) Imamat_Steam_Trailer_60s_Timeline.json (Full NLE & UE5 Movie Render Queue metadata)
"""

import json
import pathlib
from datetime import datetime, timezone

ROOT_DIR = pathlib.Path(__file__).resolve().parents[2]
OUT_DIR = ROOT_DIR / "05_Steam_Release_and_Playtest_Kit" / "Trailer_PostProduction"

TRAILER_SHOTS = [
    {
        "index": 1,
        "reel": "SHOT_01",
        "srtStart": "00:00:00,000",
        "srtEnd": "00:00:10,000",
        "edlSrcIn": "01:00:00:00",
        "edlSrcOut": "01:00:10:00",
        "edlRecIn": "00:00:00:00",
        "edlRecOut": "00:00:10:00",
        "clipName": "LS_SteamTrailer_Shot01_CaucasusTable4Seasons_35mm.exr",
        "lens": "35mm Prime, f/2.0 (Smooth Orbit Glide)",
        "audioLayer": "Audio51_Hearth_HighlandWind_ChamberCelloScore",
        "titleRu": "Кадр 1: 3D-стол Кавказа, 4 сезона погоды и очаг Диван-ханы",
        "titleEn": "Shot 1: 3D Caucasus Table, 4-Season Weather & Divan-Khana Hearth",
        "voRu": "«Ведено, 1845 год. Сквозь весенний туман и зимнюю пургу за дубовым столом — живой 3D-рельеф Кавказа, порох и воля десяти наибов...»",
        "voEn": "\"Vedeno, 1845. Across spring mist and winter blizzards on this oak table lies living 3D Caucasus terrain, gunpowder, and the will of ten Naibs...\"",
        "lowerThirdRu": "4-СЕЗОННЫЙ 3D-СТОЛ КАВКАЗА (UE 5.5 SRTM • 3D-ЛЕНТЫ МАРША • ЗВУК 5.1)",
        "lowerThirdEn": "4-SEASON 3D CAUCASUS TABLE (UE 5.5 SRTM • 3D MARCH RIBBONS • AUDIO 5.1)",
    },
    {
        "index": 2,
        "reel": "SHOT_02",
        "srtStart": "00:00:10,000",
        "srtEnd": "00:00:20,000",
        "edlSrcIn": "01:00:10:00",
        "edlSrcOut": "01:00:20:00",
        "edlRecIn": "00:00:10:00",
        "edlRecOut": "00:00:20:00",
        "clipName": "LS_SteamTrailer_Shot02_ShamilSignetAndGallop_50mm.exr",
        "lens": "50mm Macro Anamorphic, f/1.4",
        "audioLayer": "Audio51_SignetSeal_CC0GallopingHorses_MarchHorns",
        "titleRu": "Кадр 2: Печать Шамиля, конные чапары и студийный звук 5.1",
        "titleEn": "Shot 2: Shamil's Signet Seal, Mounted Chapars & Studio Audio 5.1",
        "voRu": "«Каждый приказ скрепляется серебряным перстнем. Но доедет ли чапар сквозь летучие кордоны Фрейтага — и подчинится ли гордый наиб?»",
        "voEn": "\"Every decree is sealed in silver. Yet will your courier pierce Freytag's cordons — and will a proud Naib obey?\"",
        "lowerThirdRu": "МАТЕМАТИКА ПОВИНОВЕНИЯ P(exec) • 33 СТУДИЙНЫЕ ЗАПИСИ CC0 + 3D HRTF",
        "lowerThirdEn": "NAIB OBEDIENCE MATH P(exec) • 33 CC0 STUDIO RECORDINGS + 3D HRTF",
    },
    {
        "index": 3,
        "reel": "SHOT_03",
        "srtStart": "00:00:20,000",
        "srtEnd": "00:00:32,000",
        "edlSrcIn": "01:00:20:00",
        "edlSrcOut": "01:00:32:00",
        "edlRecIn": "00:00:20:00",
        "edlRecOut": "00:00:32:00",
        "clipName": "LS_SteamTrailer_Shot03_MilyutinCutawayReplay_24mm.exr",
        "lens": "24mm Wide Tilt-Shift, f/2.8 (Cutaway Orbit Glide)",
        "audioLayer": "Audio51_HRTF_KoysuRapids_MortarArc_CamoufletBlast",
        "titleRu": "Кадр 3: 3D-разрез Милютина, дуги мортир, камуфлет и 1-клик повтор",
        "titleEn": "Shot 3: Milyutin 3D Cutaway, Mortar Arcs, Camouflet & 1-Click Replay",
        "voRu": "«Рассеките скалу по чертежам Милютина, взорвите встречный камуфлет по медному тазу Сафарова и повторите любой залп в 3D в один клик!»",
        "voEn": "\"Slice the cliff along Milyutin's blueprints, fire Safarov's copper-basin camouflet, and replay any impact point in 3D with one click!\"",
        "lowerThirdRu": "3D-ГЕОДЕЗИЯ ОСАД • ВСПЛЫВАЮЩИЕ 3D-СВОДКИ • ПОВТОР ЗАЛПА В 1 КЛИК",
        "lowerThirdEn": "3D SIEGE GEODESY • FLOATING 3D CALLOUTS • 1-CLICK VOLLEY REPLAY",
    },
    {
        "index": 4,
        "reel": "SHOT_04",
        "srtStart": "00:00:32,000",
        "srtEnd": "00:00:44,000",
        "edlSrcIn": "01:00:32:00",
        "edlSrcOut": "01:00:44:00",
        "edlRecIn": "00:00:32:00",
        "edlRecOut": "00:00:44:00",
        "clipName": "LS_SteamTrailer_Shot04_IchkeriaAbatisDebrief_28mm.exr",
        "lens": "28mm Handheld Combat, f/2.0",
        "audioLayer": "Audio51_HRTF_ForestBrook_FellingAxes_Flintlocks_Blades",
        "titleRu": "Кадр 4: Буковый лес Ичкерии, 18 газырей и разбор FTacticalBattleResult",
        "titleEn": "Shot 4: Ichkeria 3D Beech Forest, 18 Gazyrs & FTacticalBattleResult Debrief",
        "voRu": "«Обрушьте буковую засеку на обоз Воронцова, отстреляйте 18 нагрудных газырей до шашек и оцените итог боя перед передачей в Диван-хану!»",
        "voEn": "\"Drop the beech abatis onto Vorontsov's convoy, fire all 18 chest gazyrs into Bazalai melee, and inspect your Tactical Debrief before reporting to Divan-Khana!\"",
        "lowerThirdRu": "18 НАГРУДНЫХ ГАЗЫРЕЙ • КАРТОЧКА РАЗБОРА БОЯ (FTacticalBattleResult)",
        "lowerThirdEn": "18 CHEST GAZYRS • TACTICAL BATTLE DEBRIEF CARD (FTacticalBattleResult)",
    },
    {
        "index": 5,
        "reel": "SHOT_05",
        "srtStart": "00:00:44,000",
        "srtEnd": "00:00:52,000",
        "edlSrcIn": "01:00:44:00",
        "edlSrcOut": "01:00:52:00",
        "edlRecIn": "00:00:44:00",
        "edlRecOut": "00:00:52:00",
        "clipName": "LS_SteamTrailer_Shot05_Crimean4BranchesModBuilder2_40mm.exr",
        "lens": "40mm Anamorphic, f/2.2",
        "audioLayer": "Audio51_OrchestralBattleBrass_ChronicleParchment_Signet",
        "titleRu": "Кадр 5: 4 ветви Крымского окна 1853–1859, 24 000 партий и Mod Builder 2.0",
        "titleEn": "Shot 5: 4 Crimean Branches 1853–1859, 24,000 Campaigns & Mod Builder 2.0",
        "voRu": "«Выберите одну из 4 ветвей Крымского окна 1853–1859 гг., проверенных на 24 000 симуляций, и создавайте свои сценарии в Mod Builder 2.0.»",
        "voEn": "\"Choose one of 4 post-Crimean 1853–1859 branches validated across 24,000 simulations — and build community scenarios in Mod Builder 2.0.\"",
        "lowerThirdRu": "4 ПОСТ-КРЫМСКИЕ ВЕТВИ • 24 000 МОНТЕ-КАРЛО • MOD BUILDER 2.0 (.imamat-mod.json)",
        "lowerThirdEn": "4 POST-CRIMEAN BRANCHES • 24,000 MONTE CARLO • MOD BUILDER 2.0 (.imamat-mod.json)",
    },
    {
        "index": 6,
        "reel": "SHOT_06",
        "srtStart": "00:00:52,000",
        "srtEnd": "00:01:00,000",
        "edlSrcIn": "01:00:52:00",
        "edlSrcOut": "01:01:00:00",
        "edlRecIn": "00:00:52:00",
        "edlRecOut": "00:01:00:00",
        "clipName": "LS_SteamTrailer_Shot06_GunibNextFestPackshot_18mm.exr",
        "lens": "85mm Macro -> 18mm Wide Reveal, f/4.0",
        "audioLayer": "Audio51_OrchestralCrescendo_AlpineWind_EagleCry_WarHorn",
        "titleRu": "Кадр 6: Верхний Гуниб и пэкшот Демо Steam Next Fest (v2.6)",
        "titleEn": "Shot 6: Upper Gunib & Steam Next Fest Demo Packshot (v2.6)",
        "voRu": "«ИМАМАТ: ДИВАН-ХАНА (1834–1859). Кто думает о последствиях — тот не храбрец. Испытайте демо Steam Next Fest и добавьте в Желаемое!»",
        "voEn": "\"IMAMAT: DIVAN-KHANA (1834–1859). He who ponders the consequences is not brave. Play the Steam Next Fest Demo and Wishlist today!\"",
        "lowerThirdRu": "ИМАМАТ: ДИВАН-ХАНА — ДЕМО STEAM NEXT FEST • ДОБАВЬТЕ В ЖЕЛАЕМОЕ",
        "lowerThirdEn": "IMAMAT: DIVAN-KHANA — PLAY STEAM NEXT FEST DEMO • WISHLIST NOW",
    },
]


def build_srt(lang: str) -> str:
    blocks = []
    for s in TRAILER_SHOTS:
        vo = s["voRu"] if lang == "ru" else s["voEn"]
        lt = s["lowerThirdRu"] if lang == "ru" else s["lowerThirdEn"]
        block = f"{s['index']}\n{s['srtStart']} --> {s['srtEnd']}\n{vo}\n[{lt}]\n"
        blocks.append(block)
    return "\n".join(blocks)


def build_cmx3600_edl() -> str:
    lines = [
        "TITLE: IMAMAT_DIVAN_KHANA_STEAM_TRAILER_60S",
        "FCM: NON-DROP FRAME",
        "",
    ]
    for s in TRAILER_SHOTS:
        idx_str = f"{s['index']:03d}"
        lines.append(
            f"{idx_str}  {s['reel']:<8} V     C        {s['edlSrcIn']} {s['edlSrcOut']} {s['edlRecIn']} {s['edlRecOut']}"
        )
        lines.append(f"* FROM CLIP NAME: {s['clipName']}")
        lines.append(f"* COMMENT: LENS: {s['lens']} | AUDIO_CUE: {s['audioLayer']}")
        lines.append(f"* LOC_TITLE_RU: {s['titleRu']}")
        lines.append(f"* LOC_TITLE_EN: {s['titleEn']}")
        lines.append(f"* SUBTITLE_EN: {s['voEn']}")
        lines.append("")
    return "\n".join(lines)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    srt_ru_path = OUT_DIR / "Imamat_Steam_Trailer_60s_RU.srt"
    srt_en_path = OUT_DIR / "Imamat_Steam_Trailer_60s_EN.srt"
    edl_path = OUT_DIR / "Imamat_Steam_Trailer_60s_CMX3600.edl"
    json_path = OUT_DIR / "Imamat_Steam_Trailer_60s_Timeline.json"

    srt_ru_path.write_text(build_srt("ru"), encoding="utf-8")
    srt_en_path.write_text(build_srt("en"), encoding="utf-8")
    edl_path.write_text(build_cmx3600_edl(), encoding="utf-8")

    timeline_manifest = {
        "schemaVersion": "ImamatTrailerPostProd_v2.6",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "frameRateFps": 24,
        "resolution": "3840x1608 (2.39:1 Anamorphic Scope) & 3840x2160 (16:9 Steam Store)",
        "audioPolicy": "Studio Audio Engine 5.1 — 33 CC0 1.0 Recordings (24 Foley + 6 Real Nature Field Loops + 3 Neutral Cinematic Orchestral Stems) + 3D HRTF Spatial Reverb",
        "ue5LevelSequenceAsset": "/Game/ImamatWargame/Cinematics/LS_SteamTrailer_60s",
        "syncedPillars": [
            "4-Branch Crimean Window & Post-Crimean Legacy (1853-1859)",
            "24,000-Campaign Monte Carlo Balance Matrix",
            "4-Season 3D Caucasus Table & Parabolic Ballistic VFX",
            "Live 3D Combat Feed, 1-Click Volley Replay & FTacticalBattleResult Debrief",
            "Studio Audio Engine 5.1 (33 CC0 Studio Recordings + 3D HRTF)",
            "Mod Builder 2.0 (.imamat-mod.json Community Studio)"
        ],
        "shotsCount": len(TRAILER_SHOTS),
        "shots": TRAILER_SHOTS,
    }
    json_path.write_text(json.dumps(timeline_manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print("=" * 88)
    print("IMAMAT: DIVAN-KHANA — 60s STEAM TRAILER POST-PRODUCTION ASSETS GENERATOR (M17)")
    print("=" * 88)
    for p in [srt_ru_path, srt_en_path, edl_path, json_path]:
        print(f"  [OK] {p.name:<40} ({p.stat().st_size:,} bytes)")
    print("=" * 88)


if __name__ == "__main__":
    main()
