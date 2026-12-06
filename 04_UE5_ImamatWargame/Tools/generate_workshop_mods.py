#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
IMAMAT: DIVAN-KHANA — Steam Workshop & Community Mod Pack Generator (Mod Builder 2.0)
Generates 4 ready-to-import historical scenario packages in:
  05_Steam_Release_and_Playtest_Kit/Workshop_Mods/
    1. Mod_1839_Akhulgo_Siege.json
    2. Mod_1843_Avaria_Uprising.json
    3. Mod_1857_Baryatinsky_Endgame.json
    4. Mod_1856_PostParis_Crossroads.imamat-mod.json (4 Post-Crimean Branches + Custom Dilemma)
"""

import copy
import json
import pathlib
from datetime import datetime, timezone

ROOT_DIR = pathlib.Path(__file__).resolve().parents[2]
DT_NAIBATES_PATH = ROOT_DIR / "04_UE5_ImamatWargame" / "Content" / "DataTables" / "DT_Naibates_1845.json"
WORKSHOP_DIR = ROOT_DIR / "05_Steam_Release_and_Playtest_Kit" / "Workshop_Mods"

DEFAULT_BRANCH_OVERRIDES = {
    "historical_missed": {
        "powderDelta": 0,
        "provisionsHeldDelta": 0,
        "strikePressurePctDelta": 0,
        "clearingPenaltyMult": 1.0,
        "stressDelta": 2,
        "frictionDelta": 0,
    },
    "black_sea_corridor": {
        "powderDelta": 5,
        "provisionsHeldDelta": 0,
        "strikePressurePctDelta": -4,
        "clearingPenaltyMult": 1.0,
        "stressDelta": 0,
        "frictionDelta": 4,
    },
    "kakheti_tiflis_thrust": {
        "powderDelta": 0,
        "provisionsHeldDelta": -36,
        "strikePressurePctDelta": -9,
        "clearingPenaltyMult": 1.0,
        "stressDelta": 5,
        "frictionDelta": 0,
    },
    "shali_fortress_rear": {
        "powderDelta": -2,
        "provisionsHeldDelta": 60,
        "strikePressurePctDelta": 4,
        "clearingPenaltyMult": 0.8,
        "stressDelta": -6,
        "frictionDelta": 0,
    },
}

DEFAULT_CRISIS_OVERRIDES = {
    "crisis_jamaluddin_karata_1856": {"enabled": True, "unlockTurn": 11},
    "crisis_paris_baryatinsky_1856": {"enabled": True, "unlockTurn": 12},
    "crisis_vedeno_siege_1859": {"enabled": True, "unlockTurn": 14},
    "crisis_gunib_council_1859": {"enabled": True, "unlockTurn": 15},
}


def build_mod_payload(
    mod_id,
    title_ru,
    title_en,
    year_ru,
    year_en,
    general_idx,
    resources,
    naibates_mutator,
    post_crimean_config=None,
):
    base_naibates = json.loads(DT_NAIBATES_PATH.read_text(encoding="utf-8"))
    modified = []
    for row in base_naibates:
        item = copy.deepcopy(row)
        naibates_mutator(item)
        modified.append(item)

    cfg = post_crimean_config or {
        "startingBranchMode": "player_choice",
        "startInPostCrimeanEra": False,
        "branchOverrides": copy.deepcopy(DEFAULT_BRANCH_OVERRIDES),
        "crisisOverrides": copy.deepcopy(DEFAULT_CRISIS_OVERRIDES),
        "customDilemmas": [],
    }

    return {
        "schemaVersion": "ImamatCommunityMod_v2",
        "format": "imamat-mod",
        "exportedAtUtc": datetime.now(timezone.utc).isoformat(),
        "modId": mod_id,
        "author": "Divan-Khana Official Steam Workshop Pack",
        "titleRu": title_ru,
        "titleEn": title_en,
        "yearLabel": year_ru,
        "yearLabelEn": year_en,
        "generalIdx": general_idx,
        "initialResources": resources,
        "DT_Naibates_1845": modified,
        "postCrimeanConfig": cfg,
    }


def main():
    WORKSHOP_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Mod_1839_Akhulgo_Siege.json
    def mutate_1839(n):
        n["gunpowder"] = max(16, int(n.get("GunpowderPoods", n.get("gunpowder", 40))) - 12)
        n["imperialPressure"] = min(92, int(n.get("ImperialPressure", n.get("imperialPressure", 55))) + 16)
        n["underSiege"] = n.get("NaibateID", n.get("id")) in ("gunib", "karata", "gergebil") or n["imperialPressure"] >= 78
        if "traits" in n and isinstance(n["traits"], dict):
            n["traits"]["courage"] = min(100, int(n["traits"].get("courage", 85)) + 6)

    mod_1839 = build_mod_payload(
        mod_id="Mod_1839_Akhulgo_Siege",
        title_ru="1839: Осада Ахульго и Сурхаевой башни (Ген. П. Х. Граббе)",
        title_en="1839: Siege of Akhulgo & Surkhay's Tower (Gen. P. Kh. Grabbe)",
        year_ru="1839 г. — 80 дней обороны скалы Ахульго",
        year_en="1839 — 80-Day Defense of Mount Akhulgo",
        general_idx=1,
        resources={"gunpowder": 110, "provisions": 680, "silver": 310, "authority": 82, "ottomanSupport": 25},
        naibates_mutator=mutate_1839,
    )

    # 2. Mod_1843_Avaria_Uprising.json
    def mutate_1843(n):
        n["gunpowder"] = int(n.get("GunpowderPoods", n.get("gunpowder", 45))) + 30
        n["murtazeks"] = int(n.get("MurtazekCavalry", n.get("murtazeks", 400))) + 120
        n["imperialPressure"] = max(20, int(n.get("ImperialPressure", n.get("imperialPressure", 55))) - 15)
        n["underSiege"] = False
        if "traits" in n and isinstance(n["traits"], dict):
            n["traits"]["iman"] = min(100, int(n["traits"].get("iman", 80)) + 8)

    mod_1843 = build_mod_payload(
        mod_id="Mod_1843_Avaria_Uprising",
        title_ru="1843: Сверкающий Газават и освобождение Аварии (Ген. Р. К. Фрейтаг)",
        title_en="1843: The Shining Ghazawat & Liberation of Avaria (Gen. R. K. Freytag)",
        year_ru="1843 г. — Золотой век Имамата",
        year_en="1843 — Golden Age of the Imamate",
        general_idx=2,
        resources={"gunpowder": 345, "provisions": 1950, "silver": 1120, "authority": 95, "ottomanSupport": 70},
        naibates_mutator=mutate_1843,
    )

    # 3. Mod_1857_Baryatinsky_Endgame.json
    def mutate_1857(n):
        n["gunpowder"] = max(12, int(n.get("GunpowderPoods", n.get("gunpowder", 40))) - 18)
        n["imperialPressure"] = min(94, int(n.get("ImperialPressure", n.get("imperialPressure", 55))) + 20)
        n["underSiege"] = n["imperialPressure"] >= 78
        if n.get("NaibateID", n.get("id")) in ("shali", "benoy", "vedeno"):
            n["pastureAccess"] = False

    post_1857_cfg = {
        "startingBranchMode": "historical_missed",
        "startInPostCrimeanEra": True,
        "branchOverrides": copy.deepcopy(DEFAULT_BRANCH_OVERRIDES),
        "crisisOverrides": {
            "crisis_jamaluddin_karata_1856": {"enabled": True, "unlockTurn": 1},
            "crisis_paris_baryatinsky_1856": {"enabled": True, "unlockTurn": 2},
            "crisis_vedeno_siege_1859": {"enabled": True, "unlockTurn": 4},
            "crisis_gunib_council_1859": {"enabled": True, "unlockTurn": 6},
        },
        "customDilemmas": [],
    }
    mod_1857 = build_mod_payload(
        mod_id="Mod_1857_Baryatinsky_Endgame",
        title_ru="1857–1859: Просеки Барятинского и оборона Ведено (Кн. А. И. Барятинский)",
        title_en="1857–1859: Baryatinsky's Clearings & Defense of Vedeno (Prince A. I. Baryatinsky)",
        year_ru="1857–1859 гг. — Системная блокада просек и Джайляу",
        year_en="1857–1859 — Systemic Forest Clearings & Pasture Blockade",
        general_idx=3,
        resources={"gunpowder": 85, "provisions": 520, "silver": 210, "authority": 74, "ottomanSupport": 15},
        naibates_mutator=mutate_1857,
        post_crimean_config=post_1857_cfg,
    )

    # 4. Mod_1856_PostParis_Crossroads.imamat-mod.json (NEW Mod Builder 2.0 Flagship Package)
    def mutate_1856(n):
        n["gunpowder"] = max(16, int(n.get("GunpowderPoods", n.get("gunpowder", 40))) - 4)
        n["imperialPressure"] = min(88, int(n.get("ImperialPressure", n.get("imperialPressure", 55))) + 10)
        n["underSiege"] = n["imperialPressure"] >= 78

    ov_1856 = copy.deepcopy(DEFAULT_BRANCH_OVERRIDES)
    ov_1856["black_sea_corridor"]["powderDelta"] = 8
    ov_1856["black_sea_corridor"]["strikePressurePctDelta"] = -6
    post_1856_cfg = {
        "startingBranchMode": "black_sea_corridor",
        "startInPostCrimeanEra": True,
        "branchOverrides": ov_1856,
        "crisisOverrides": {
            "crisis_jamaluddin_karata_1856": {"enabled": True, "unlockTurn": 2},
            "crisis_paris_baryatinsky_1856": {"enabled": True, "unlockTurn": 3},
            "crisis_vedeno_siege_1859": {"enabled": True, "unlockTurn": 6},
            "crisis_gunib_council_1859": {"enabled": True, "unlockTurn": 8},
        },
        "customDilemmas": [
            {
                "id": "mod_dilemma_1856_1",
                "unlockTurn": 4,
                "branchCondition": "any",
                "yearRu": "1857 г. (1274 г. х.)",
                "yearEn": "1857 (1274 AH)",
                "titleRu": "Тайный караван капсюлей из Сухума и спор старейшин",
                "titleEn": "Clandestine Percussion-Cap Caravan from Sukhum & Elder Debate",
                "contextRu": "После Парижского мира царские крейсеры перекрыли бухты, но убыхские проводники предлагают провести вьючный караван штуцеров и капсюлей через зимние перевалы в обмен на серебро Байт аль-маль.",
                "contextEn": "After the Treaty of Paris Imperial cruisers sealed the coves, yet Ubykh guides offer to run a pack caravan of rifled carbines and percussion caps over winter passes in exchange for Bayt al-Mal silver.",
                "optionA": {
                    "labelRu": "Оплатить караван из казны и вооружить нарезными штуцерами отряды Чечни",
                    "labelEn": "Fund the caravan from treasury and equip Chechen squadrons with rifled carbines",
                    "powderDelta": 35,
                    "silverDelta": -110,
                    "provisionsDelta": 0,
                    "authorityDelta": 4,
                    "pressureDelta": -10,
                },
                "optionB": {
                    "labelRu": "Сберечь серебро для хлебных запасов и укрепления подземных житниц Шали",
                    "labelEn": "Preserve silver for grain stockpiles and fortify subterranean granaries in Shali",
                    "powderDelta": 0,
                    "silverDelta": 45,
                    "provisionsDelta": 220,
                    "authorityDelta": 6,
                    "pressureDelta": -4,
                },
            }
        ],
    }
    mod_1856 = build_mod_payload(
        mod_id="Mod_1856_PostParis_Crossroads",
        title_ru="1856: Перепутье Парижского мира (4 пост-крымские ветви)",
        title_en="1856: Post-Paris Crossroads (4 Post-Crimean Branches)",
        year_ru="1856–1859 гг. — Наследие Крымского окна",
        year_en="1856–1859 — Legacy of the Crimean Window",
        general_idx=3,
        resources={"gunpowder": 165, "provisions": 1150, "silver": 540, "authority": 82, "ottomanSupport": 40},
        naibates_mutator=mutate_1856,
        post_crimean_config=post_1856_cfg,
    )

    mods = [
        ("Mod_1839_Akhulgo_Siege.json", mod_1839),
        ("Mod_1843_Avaria_Uprising.json", mod_1843),
        ("Mod_1857_Baryatinsky_Endgame.json", mod_1857),
        ("Mod_1856_PostParis_Crossroads.imamat-mod.json", mod_1856),
    ]

    print("=" * 88)
    print(" STEAM WORKSHOP & COMMUNITY MOD PACK GENERATOR — MOD BUILDER 2.0")
    print("=" * 88)
    for filename, payload in mods:
        out_path = WORKSHOP_DIR / filename
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[OK] {filename:<46} -> {out_path.stat().st_size:,} bytes (10 Naibates)")
    print("=" * 88)


if __name__ == "__main__":
    main()
