#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
IMAMAT: DIVAN-KHANA — Master Unreal Engine 5.5 String Table & Localization Exporter (Milestone M19)
Combines base UI/Naibates/Formula strings from DT_ImamatLocalization_RU_EN.json (49 rows)
with the 11 Historical Archive Museum Exhibits, 6 Steam Trailer Storyboard Shots,
3 Historical Ironman Challenges, and 5 Diplomatic Dispatches into:
  - 04_UE5_ImamatWargame/Content/DataTables/ST_ImamatMaster_RU_EN.json
  - 04_UE5_ImamatWargame/Content/DataTables/ST_ImamatMaster_RU_EN.csv
"""

import csv
import json
import pathlib

ROOT_DIR = pathlib.Path(__file__).resolve().parents[2]
DT_DIR = ROOT_DIR / "04_UE5_ImamatWargame" / "Content" / "DataTables"

EXTENDED_M19_ROWS = [
    # 6 Steam 60s Gameplay Trailer Storyboard Shots (Synced v2.6 — 3D VFX, Audio 5.1, Replays & 4-Branch 1853–1859)
    {
        "RowName": "TRAILER_SHOT_01_DIVAN_TABLE",
        "Category": "Trailer_60s",
        "RuText": "3D-стол Кавказа с 4 сезонами (весенний туман, осень, зимняя пурга), светящиеся ленты марша, очаг Диван-ханы и кинематографический оркестр 5.1.",
        "EnText": "3D Caucasus command table across 4 seasons (spring mist, autumn, winter blizzard), glowing march ribbons, Divan-Khana hearth, and Cinema Orchestra 5.1."
    },
    {
        "RowName": "TRAILER_SHOT_02_SIGNET_STAMP",
        "Category": "Trailer_60s",
        "RuText": "Восьмиугольная печать Шамиля, расчёт повиновения P(exec), студийный топот конницы (33 записи CC0 + 3D HRTF) и перелёт камеры к осаде.",
        "EnText": "Shamil's octagonal signet seal, P(exec) obedience math, studio galloping hooves (33 CC0 recordings + 3D HRTF), and smooth camera glide to the siege."
    },
    {
        "RowName": "TRAILER_SHOT_03_MILYUTIN_CUTAWAY",
        "Category": "Trailer_60s",
        "RuText": "3D-разрез скалы Милютина, параболические дуги мортир, медный таз Сафарова, всплывающие 3D-сводки и мгновенный повтор залпа в 1 клик.",
        "EnText": "Milyutin's 3D rock cutaway, parabolic mortar shell arcs, Safarov's copper basin sonar, floating 3D callouts, and 1-click volley replay."
    },
    {
        "RowName": "TRAILER_SHOT_04_ICHKERIA_18_GAZYRS",
        "Category": "Trailer_60s",
        "RuText": "Буковый лес Ичкерии в 3D: валка засек, 18 нагрудных газырей, рейд на обоз и итоговая карточка разбора перед FTacticalBattleResult.",
        "EnText": "Ichkeria 3D beech forest: felling abatis, 18 chest gazyrs, convoy raid, and tactical debrief card before transmitting FTacticalBattleResult."
    },
    {
        "RowName": "TRAILER_SHOT_05_NIZAM_GERGEBIL",
        "Category": "Trailer_60s",
        "RuText": "4 пост-крымские ветви 1853–1859 гг. (Трабзон / Тифлис / Шали / Париж), матрица 24 000 кампаний Монте-Карло и Mod Builder 2.0 (.imamat-mod.json).",
        "EnText": "4 post-Crimean branches (1853–1859: Trabzon / Tiflis / Shali / Post-Paris), 24,000-campaign Monte Carlo matrix, and Mod Builder 2.0 (.imamat-mod.json)."
    },
    {
        "RowName": "TRAILER_SHOT_06_GUNIB_PACKSHOT",
        "Category": "Trailer_60s",
        "RuText": "Вертикальная панорама Верхнего Гуниба над облаками и пэкшот ИМАМАТ: ДИВАН-ХАНА (1834–1859) — Демо Steam Next Fest уже доступно.",
        "EnText": "Vertical reveal of Upper Gunib above the clouds and packshot IMAMAT: DIVAN-KHANA (1834–1859) — Play the Steam Next Fest Demo & Wishlist now."
    },
    # 11 Historical Archive Museum Exhibits (M17)
    {
        "RowName": "MUSEUM_EX_01_SHAMIL_DENIER",
        "Category": "Museum_Portraits",
        "RuText": "Имам Шамиль (Альбуминовый фотопортрет А. И. Деньера, Санкт-Петербург, октябрь 1859 г., Эрмитаж / ГАРФ).",
        "EnText": "Imam Shamil (Albumen print by A. I. Denier, St. Petersburg, October 1859, Hermitage / GARF)."
    },
    {
        "RowName": "MUSEUM_EX_02_HADJI_MURAT_GAGARIN",
        "Category": "Museum_Portraits",
        "RuText": "Наиб Хаджи-Мурат Хунзахский (Акварель с натуры кн. Г. Г. Гагарина, Тифлис, 1851 г., Русский музей).",
        "EnText": "Naib Hadji Murad of Khunzakh (Watercolor from life by Prince G. G. Gagarin, Tiflis, 1851, Russian Museum)."
    },
    {
        "RowName": "MUSEUM_EX_03_SAFAROV_ENGINEER",
        "Category": "Museum_Portraits",
        "RuText": "Мудир и главный военный инженер Хаджи-Юсуф Сафаров — создатель минных галерей, 3-накатных блиндажей и сонара медного таза.",
        "EnText": "Mudir and Chief Military Engineer Hajji-Yusuf Safarov — architect of counter-mines, 3-layer log blindages, and the copper basin sonar."
    },
    {
        "RowName": "MUSEUM_EX_04_GHAZI_MUHAMMAD_MARSHAL",
        "Category": "Museum_Portraits",
        "RuText": "Старший сын имама Гази-Мухаммад — наиб Карата (1850–1859) и впоследствии османский маршал (мушир) в Стамбуле и Медине.",
        "EnText": "Eldest active military son Ghazi-Muhammad — Naib of Karata (1850–1859) and later Ottoman Field Marshal (Mushir) in Istanbul and Medina."
    },
    {
        "RowName": "MUSEUM_EX_05_BAZALAI_GURDA_ARMS",
        "Category": "Museum_Weapons",
        "RuText": "Кинжал кама старого Чилла-Базалая (Казанище) и шашка волчок «Гурда» с клеймом генуэзских челюстей.",
        "EnText": "Kama dagger by Old Chilla-Bazalai (Kazanishche) and 'Gurda' shashka saber bearing the Genoese jaws hallmark."
    },
    {
        "RowName": "MUSEUM_EX_06_18_GAZYRS_KRIMKAKH",
        "Category": "Museum_Weapons",
        "RuText": "18 нагрудных газырей черкески (отмеренные заряды пороха Ведено) и нарезная кремнёвая винтовка крым-ках (Кубачи / Харбук).",
        "EnText": "18 chest gazyr tubes (pre-measured Vedeno gunpowder charges) and a Kubachi/Kharbuk rifled flintlock musket (Krim-Kakh)."
    },
    {
        "RowName": "MUSEUM_EX_07_VEDENO_BRONZE_UNICORN",
        "Category": "Museum_Weapons",
        "RuText": "Горный бронзовый единорог литейного двора Дарго-Ведено и чугунные гранаты с деревянными дистанционными трубками.",
        "EnText": "Mountain bronze licorne cannon cast at the Dargo-Vedeno foundry with fused cast-iron shells."
    },
    {
        "RowName": "MUSEUM_EX_08_SILVER_ORDERS_SEAL",
        "Category": "Museum_Orders",
        "RuText": "Серебряные чернёные ордена Шамиля («Кто думает о последствиях — тот не храбрец») и восьмиугольная печать Диван-ханы.",
        "EnText": "Shamil's nielloed silver orders ('He who ponders the consequences lacks courage') and the octagonal signet seal of the Divan-Khana."
    },
    {
        "RowName": "MUSEUM_EX_09_MILYUTIN_ATLAS_1839",
        "Category": "Museum_Maps",
        "RuText": "Геодезический план и вертикальный разрез скалы Старого и Нового Ахульго (капитан Генштаба Д. А. Милютин, 1839 г., РГВИА ф. 846).",
        "EnText": "Geodetic survey plan and vertical cutaway of Old and New Akhulgo (General Staff Capt. D. A. Milyutin, 1839, RGVIA F. 846)."
    },
    {
        "RowName": "MUSEUM_EX_10_SAFAROV_ARABIC_MAP_1856",
        "Category": "Museum_Maps",
        "RuText": "Арабоязычная военно-административная карта наибств Имамата Хаджи-Юсуфа Сафарова и хроника Мухаммед-Тахира аль-Карахи.",
        "EnText": "Hajji-Yusuf Safarov's 1856 Arabic administrative map of the Imamate Naibates and the chronicle of Muhammad-Tahir al-Qarakhi."
    },
    {
        "RowName": "MUSEUM_EX_11_THREE_ARCHIVES_SYNTHESIS",
        "Category": "Museum_Sources",
        "RuText": "Синтез трёх архивных корпусов (31 глава, 2.23 МБ): труды проф. Х. М. Доного, АКАК/РГВИА и Османский архив BOA в Стамбуле.",
        "EnText": "Synthesis of three archival corpora (31 chapters, 2.23 MB): works of Prof. Kh. M. Donogo, AKAK/RGVIA, and the Ottoman BOA archive in Istanbul."
    },
    # 3 Historical Ironman Challenges (M15)
    {
        "RowName": "IRONMAN_01_AKHULGO_1839",
        "Category": "Ironman_Challenge",
        "RuText": "Испытание Ironman 1839: 80 дней блокады Ахульго (доктрина ген. П. Х. Граббе «Осадный таран и мины», порох Ведено 115 пуд.).",
        "EnText": "Ironman Challenge 1839: 80 Days of Akhulgo (Gen. P. Kh. Grabbe 'Siege Ram & Mines' doctrine, Vedeno gunpowder 115 poods)."
    },
    {
        "RowName": "IRONMAN_02_DARGO_1845",
        "Category": "Ironman_Challenge",
        "RuText": "Испытание Ironman 1845: Сухарная экспедиция в Ичкерийском лесу (доктрина кн. М. С. Воронцова «Глубокий клин на Дарго»).",
        "EnText": "Ironman Challenge 1845: The Biscuit Expedition in Ichkeria (Prince M. S. Vorontsov 'Deep Column to Dargo' doctrine)."
    },
    {
        "RowName": "IRONMAN_03_GUNIB_1857",
        "Category": "Ironman_Challenge",
        "RuText": "Испытание Ironman 1857–1859: Просеки и кольцо кн. А. И. Барятинского (критический дефицит пороха 85 пуд. и тотальная блокада).",
        "EnText": "Ironman Challenge 1857–1859: Prince A. I. Baryatinsky's Forest Clearings & Ring (critical powder shortage 85 poods and total blockade)."
    },
    # 5 Diplomatic Dispatches & Treaties (M19)
    {
        "RowName": "DISPATCH_01_SULTAN_ABDULMEJID_1853",
        "Category": "Diplomacy_Chancellery",
        "RuText": "Фирман султану Абдул-Меджиду I и сераскиру Риза-паше (Стамбул / Трапезунд, 1853, BOA İ.DH. 284/17852): прорыв фелуки с порохом.",
        "EnText": "Firman to Sultan Abdülmejid I & Serasker Riza Pasha (Istanbul / Trebizond, 1853, BOA İ.DH. 284/17852): felucca gunpowder blockade run."
    },
    {
        "RowName": "DISPATCH_02_MICHIK_JAMALUDDIN_1855",
        "Category": "Diplomacy_Chancellery",
        "RuText": "Трактат на реке Мичик (10 марта 1855 г., РГВИА ф. 846): обмен поручика Джемалуддина и 40 000 руб. серебром на княгинь Чавчавадзе и Орбелиани.",
        "EnText": "Michik River Treaty (March 10, 1855, RGVIA F. 846): exchange of Lt. Jamaluddin and 40,000 silver rubles for Princesses Chavchavadze and Orbeliani."
    },
    {
        "RowName": "DISPATCH_03_ANATOLIAN_MUSHIR_1854",
        "Category": "Diplomacy_Chancellery",
        "RuText": "Депеша муширу Анатолийской армии Абди-паше у Карса (июль 1854 г., BOA A.MKT.UM): диверсия в Кахетии и караван селитры.",
        "EnText": "Dispatch to Anatolian Mushir Abdi Pasha at Kars (July 1854, BOA A.MKT.UM): Kakheti diversion and nitre caravan."
    },
    {
        "RowName": "DISPATCH_04_KABARDA_MANIFESTO_1846",
        "Category": "Diplomacy_Chancellery",
        "RuText": "Воззвание с восьмиугольной печатью к князьям и узденям Кабарды (апрель 1846 г., РГВИА ф. ВУА): прорыв кордонов на Тереке и Сунже.",
        "EnText": "Octagonal Signet Manifesto to the Princes & Uzdens of Kabarda (April 1846, RGVIA F. VUA): breaking the Terek and Sunzha cordons."
    },
    {
        "RowName": "DISPATCH_05_VORONTSOV_PARLEY_1845",
        "Category": "Diplomacy_Chancellery",
        "RuText": "Парламентёрская нота Диван-ханы князю М. С. Воронцову (июль 1845 г., АКАК т. X): трёхдневное перемирие на перевалах Анди.",
        "EnText": "Divan-Khana Truce Note to Prince M. S. Vorontsov (July 1845, AKAK Vol. X): three-day parley on the Andi passes."
    },
    # 16 New Vertical Slice v2.6 / Steam Next Fest Rows (Crimean 4-Branch 1853–1859, 3D VFX, Audio 5.1, Replays & Mod Builder 2.0)
    {
        "RowName": "CRIMEAN_DIR_01_BLACK_SEA",
        "Category": "Crimean_Window_1853_1859",
        "RuText": "Директива 1853–1856: Прорыв блокады к Черноморью (Трабзон — Черкесия): +14% доставки боеприпасов и +10% золота, но +3 трений с наибами.",
        "EnText": "1853–1856 Directive: Black Sea Corridor (Trabzon–Circassia): +14% munitions delivery & +10% gold, at +3 Naib political friction."
    },
    {
        "RowName": "CRIMEAN_DIR_02_KAKHETI_TIFLIS",
        "Category": "Crimean_Window_1853_1859",
        "RuText": "Директива 1853–1856: Удар на Кахетию и Тифлис (Алазань): −12% натиска РИ и +90₽ трофеев/ход, но −18 пороха, −45 зерна и +3 стресса.",
        "EnText": "1853–1856 Directive: Kakheti–Tiflis Offensive (Alazani): −12% Imperial pressure & +90r booty/turn, at −18 powder, −45 grain & +3 strain."
    },
    {
        "RowName": "CRIMEAN_DIR_03_SHALI_REAR",
        "Category": "Crimean_Window_1853_1859",
        "RuText": "Директива 1853–1856: Укрепление тыла и житницы Шали: +85 зерна и −5 стресса перед 1856 г., ценой −8% отвлечения 2-го фронта.",
        "EnText": "1853–1856 Directive: Fortify Rear & Shali Granary: +85 grain & −5 stress before 1856, forfeiting 8% 2nd-front relief."
    },
    {
        "RowName": "POST_CRIMEAN_01_HISTORICAL",
        "Category": "Crimean_Window_1853_1859",
        "RuText": "Ветвь 1856–1859 (Исторический путь): после Парижского мира — базовая линия (выжив. 64.0% Мастер / 32.4% Военный, +2 стресса в ходы 9–11).",
        "EnText": "1856–1859 Branch (Historical Path): post-Paris baseline (64.0% Master / 32.4% Military survival, +2 post-Paris strain on turns 9–11)."
    },
    {
        "RowName": "POST_CRIMEAN_02_TRABZON",
        "Category": "Crimean_Window_1853_1859",
        "RuText": "Ветвь 1856–1859 (Арсеналы Трабзона): +5 пороха/ход и −4% натиска Барятинского (выжив. 67.2%, рекорд пороха T20: 230.2 п.), но +4 трений наибов.",
        "EnText": "1856–1859 Branch (Trabzon Arsenals): +5 powder/turn & −4% Baryatinsky strike (67.2% survival, peak T20 powder 230.2 p.), at +4 Naib friction."
    },
    {
        "RowName": "POST_CRIMEAN_03_ALAZANI",
        "Category": "Crimean_Window_1853_1859",
        "RuText": "Ветвь 1856–1859 (Алазанский заслон): −9% удара Барятинского и +40₽ до 1857 г. (выжив. 70.4%, минимум осад 2.47), но −36 зерна и +5 стресса.",
        "EnText": "1856–1859 Branch (Alazani Deterrent): −9% Baryatinsky strike & +40r through 1857 (70.4% survival, lowest sieges 2.47), at −36 grain & +5 strain."
    },
    {
        "RowName": "POST_CRIMEAN_04_SHALI_GRANARY",
        "Category": "Crimean_Window_1853_1859",
        "RuText": "Ветвь 1856–1859 (Подземные житницы Шали): +60/+30 зерна, −20% просек, −6 стресса (в 4× ниже Зульмат: 0.6%), но +4% удара нераздельной армии.",
        "EnText": "1856–1859 Branch (Shali Granaries): +60/+30 grain, −20% clearing drain, −6 stress (4× lower Zulmat: 0.6%), yet +4% undivided army strike."
    },
    {
        "RowName": "VFX_3D_FOUR_SEASONS",
        "Category": "3D_Visuals_VFX",
        "RuText": "4-сезонная атмосфера 3D-стола Кавказа: весенний туман, золотой листопад, горный ливень и зимняя пурга с 3D-лентами марша и дугами ядер.",
        "EnText": "4-season 3D Caucasus atmosphere: spring mist, autumn leaves, mountain downpour, and winter blizzard with 3D march ribbons & ballistic shell arcs."
    },
    {
        "RowName": "VFX_3D_CAMERA_CALLOUTS",
        "Category": "3D_Visuals_VFX",
        "RuText": "Плавные кинематографические перелёты 3D-камеры, 1-клик погода/освещение на HUD и всплывающие 3D-сводки прямо над точкой разрыва.",
        "EnText": "Smooth cinematic 3D camera glides, 1-click HUD weather/time pills, and world-anchored floating 3D combat callouts over impact points."
    },
    {
        "RowName": "AUDIO_51_STUDIO_ENGINE",
        "Category": "Studio_Audio_51",
        "RuText": "Студийный аудио-движок 5.1: 33 офлайн-записи CC0 1.0 (24 фоли + 6 петель живой природы + 3 нейтральные оркестровые кинотемы) и 3D HRTF.",
        "EnText": "Studio Audio Engine 5.1: 33 offline CC0 1.0 recordings (24 foley + 6 real nature field loops + 3 neutral cinematic orchestral stems) & 3D HRTF."
    },
    {
        "RowName": "TACTICAL_LIVE_FEED_REPLAY",
        "Category": "Tactical_Replays",
        "RuText": "Живой журнал боя в 3D-Ущелье и Буковом лесу: мгновенный фокус камеры («Точка») и повтор 3D-залпа/камуфлета в 1 клик без расхода газырей.",
        "EnText": "Live Combat Feed in 3D Gorge & Beech Forest: instant camera focus and 1-click 3D volley/camouflet replay with zero ammo spent."
    },
    {
        "RowName": "TACTICAL_DEBRIEF_RESULT_CARD",
        "Category": "Tactical_Replays",
        "RuText": "Итоговая карточка разбора боя перед передачей FTacticalBattleResult в Диван-хану: оценка S/A/B/C, потери колонны, трофеи и возврат в бой.",
        "EnText": "Tactical Battle Debrief Card prior to FTacticalBattleResult transmission: S/A/B/C grade, column losses, spoils, and Return-to-Battle option."
    },
    {
        "RowName": "MOD_BUILDER_20_STUDIO",
        "Category": "Mod_Builder_20",
        "RuText": "Mod Builder 2.0: настройка 4 пост-крымских ветвей и дилемм 1856–1859 гг., живой баланс по 4 ветвям и пакеты сообщества (.imamat-mod.json).",
        "EnText": "Mod Builder 2.0: 1856–1859 4-branch & dilemma editor, live 4-branch balance forecast, and community scenario packages (.imamat-mod.json)."
    },
    {
        "RowName": "MONTE_CARLO_24K_SUITE",
        "Category": "Balance_Proof",
        "RuText": "Верифицированный баланс: 24 000 кампаний Монте-Карло (4 000 базовых + 16 000 матрица 4×4 доктрин + 4 000 Крымских ветвей 1853–1859 гг.).",
        "EnText": "Verified Balance Proof: 24,000 Monte Carlo campaigns (4,000 baseline + 16,000 4×4 doctrine matrix + 4,000 1853–1859 Crimean branch runs)."
    },
    {
        "RowName": "NEXT_FEST_DEMO_HOOK",
        "Category": "Steam_Next_Fest",
        "RuText": "Демоверсия Steam Next Fest: 4 хода кампании 1845 г., 3D-Ущелье, Буковый лес, звук 5.1 и перенос сохранения в полную версию игры.",
        "EnText": "Steam Next Fest Demo: 4-turn 1845 campaign, 3D Gorge, Beech Forest ambush, Studio Audio 5.1, and seamless full-game save carry-over."
    },
    {
        "RowName": "AAR_AL_QARAKHI_EXPORT",
        "Category": "Chronograph_AAR",
        "RuText": "Хронограф аль-Карахи: экспорт полного двуязычного разбора кампании (Markdown/JSON) с матрицей 4 пост-крымских ветвей и печатью командира.",
        "EnText": "Al-Qarakhi Chronograph: bilingual campaign AAR export (Markdown/JSON) with 4-branch post-Crimean matrix and Commander's Seal certificate."
    }
]


def main():
    base_loc_path = DT_DIR / "DT_ImamatLocalization_RU_EN.json"
    base_rows = json.loads(base_loc_path.read_text(encoding="utf-8")) if base_loc_path.exists() else []

    existing_keys = {r.get("Name") or r.get("Key") for r in base_rows}
    master_rows = list(base_rows)
    for row in EXTENDED_M19_ROWS:
        r_key = row["RowName"]
        if r_key not in existing_keys:
            master_rows.append({
                "Name": r_key,
                "Key": r_key,
                "Namespace": f"Imamat_{row['Category']}",
                "SourceStringRU": row["RuText"],
                "TranslationEN": row["EnText"],
                "HistoricalContextNote": f"Milestone M16–M19 ({row['Category']})",
            })

    out_json = DT_DIR / "ST_ImamatMaster_RU_EN.json"
    out_csv = DT_DIR / "ST_ImamatMaster_RU_EN.csv"

    out_json.write_text(json.dumps(master_rows, ensure_ascii=False, indent=2), encoding="utf-8")

    with out_csv.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=["---", "Key", "Namespace", "SourceStringRU", "TranslationEN", "HistoricalContextNote"],
        )
        writer.writeheader()
        for r in master_rows:
            writer.writerow({
                "---": r.get("Name", r.get("Key", "")),
                "Key": r.get("Key", r.get("Name", "")),
                "Namespace": r.get("Namespace", "Imamat_General"),
                "SourceStringRU": r.get("SourceStringRU", ""),
                "TranslationEN": r.get("TranslationEN", ""),
                "HistoricalContextNote": r.get("HistoricalContextNote", ""),
            })

    print("=" * 88)
    print(" IMAMAT: DIVAN-KHANA — UE5.5 MASTER STRING TABLE EXPORTER (MILESTONE M19)")
    print("=" * 88)
    print(f"  [OK] Base DT_ImamatLocalization_RU_EN rows : {len(base_rows)}")
    print(f"  [OK] Extended M16–M19 rows added           : {len(EXTENDED_M19_ROWS)}")
    print(f"  [OK] Total Master String Table rows        : {len(master_rows)}")
    print(f"  [OK] JSON -> {out_json} ({out_json.stat().st_size:,} bytes)")
    print(f"  [OK] CSV  -> {out_csv} ({out_csv.stat().st_size:,} bytes)")
    print("=" * 88)


if __name__ == "__main__":
    main()
