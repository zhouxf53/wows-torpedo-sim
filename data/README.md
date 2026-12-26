# World of Warships PC · Tier X carrier data

Snapshot retrieved **2026-12-26** for the flight trainer. These files are reference data. They do not alter the simulator's selectable aircraft or flight model.

- [tier-x-carriers.json](tier-x-carriers.json) contains the 13 carriers listed by the [World of Warships Wiki](https://wiki.worldofwarships.com/Ship:Aircraft_Carriers), with 57 aircraft configurations. Each record carries its Wiki URL, page revision, Wargaming ship ID and secondary source URL. The IDs are decimal strings.
- [torpedo-bombers.csv](torpedo-bombers.csv) contains all 19 torpedo-bomber configurations from those ships. Filter by carrier and configuration to compare a stock flight with its upgrade.
- An additional eight records in `catalog_only` come from [TWT Ships' patch 15.11 PC catalog](https://www.twtships.com/guides?type=AirCarrier&tier=10). They include bracketed variants, two preliminary profiles and other entries outside the Wiki roster. Their limited default stats are stored separately to avoid assuming availability or inferring missing launch parameters.

## Coverage

| Nation | Carriers with full Wiki records |
| --- | --- |
| US | Essex, Midway, Franklin D. Roosevelt |
| Japan | Hakuryū, Shinano, AL Shinano |
| Germany | Manfred von Richthofen, Max Immelmann |
| UK | Audacious, Malta, Ocean |
| USSR | Admiral Nakhimov |
| Pan-America | Independencia |

The selection includes Tier X aircraft carriers. Superships, lower tiers, hybrid cruisers and battleships are outside this selection. AL Shinano has its own ship ID. Ships with multiple researchable modules retain separate records, including the two Midway rocket upgrades.

## Reading the data

- `hull` includes HP, torpedo protection, armor, maneuverability and detection. Armor ranges are preserved as text. `systems` preserves the column headings and rows for available secondary armament, ASW and AA tables. Some rows give one shared value across both control modes.
- `aircraft` contains the published configurations. The `role` identifies rocket, torpedo, dive, skip and tactical squadrons. `configuration` is stock, researchable or fixed. The Wiki's single aircraft speed field is mapped to `cruise_kn`. Maximum speed is left absent when unpublished.
- `flight_size` counts the aircraft in one attack. `payload` is weapons per aircraft. `torpedoes_per_drop` is calculated by multiplying them. `damage` is the base damage of one weapon, before protection or damage-over-time effects.
- Fields ending in `_kn`, `_m`, `_km`, `_mm` and `_s` are in knots, meters, kilometers, millimeters and seconds. Percentages use 0–100. Missing values are omitted or null in JSON and blank in CSV.
- `listed_preparation_s` mirrors the Wiki's preparation field. Its meaning varies across pages. **Do not use it as the duration of the player's descent or attack window.** Turn rates, boost duration, reticle convergence and speed scaling need separate calibration.

## Cross-checks

TWT Ships reports default configurations from Wargaming's public API. The export compares plane HP and cruise speed, torpedo damage, speed and range against each Wiki stock or fixed torpedo configuration. The Wiki columns are preserved, and the secondary readings are under `catalog_default_torpedo`. Review the `conflicts` field before using any flagged values.

| Carrier | Field | Wiki | TWT Ships |
| --- | --- | ---: | ---: |
| [Franklin D. Roosevelt](https://wiki.worldofwarships.com/Ship:Franklin_D._Roosevelt) | Damage per torpedo | 4,223 | [4,233](https://www.twtships.com/ship/3760175088) |
| [Malta](https://wiki.worldofwarships.com/Ship:Malta) | Torpedo plane cruise speed | 184 kn | [136 kn](https://www.twtships.com/ship/3760175056) |

The TWT listing for [Admiral Nakhimov](https://www.twtships.com/ship/4179604944) did not supply default torpedo data. Its two Wiki configurations are present. The secondary source does not provide an independent check of the arming distances. Wiki pages are individually versioned and may differ from the live game.

## Regeneration

Run from the repo root with Python 3.10+ and curl.

```sh
python3 tools/export_carriers.py --check
python3 tools/export_carriers.py --refresh
python3 tools/export_carriers.py --check
```

The first command checks the local data offline. Refresh downloads the two public rosters and individual stat pages, validates the results, then replaces the JSON and CSV. Review the diff and any new discrepancies before publishing. Only numerical data, factual identifiers and stat labels are included.
