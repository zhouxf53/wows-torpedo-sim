"""Export PC Tier X carrier reference statistics, without game assets.

Use --check for offline validation, --refresh for a new snapshot. Python 3.10+ and curl.
"""
import argparse
import csv
import html
import io
import json
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.parse import unquote

DATA = Path(__file__).resolve().parents[1] / "data"
JSON = DATA / "tier-x-carriers.json"
CSV = DATA / "torpedo-bombers.csv"
WIKI = "https://wiki.worldofwarships.com"
ROSTER = WIKI + "/Ship:Aircraft_Carriers"
CATALOG = "https://www.twtships.com/guides?type=AirCarrier&tier=10"
ROLES = {
    "TORPEDO BOMBERS": "torpedo",
    "DIVE BOMBERS": "dive",
    "SKIP BOMBERS": "skip",
    "ROCKET PLANES": "rocket",
    "TACTICAL ROCKET PLANES": "tactical_rocket",
    "TACTICAL DIVE BOMBERS": "tactical_dive",
}
FIELDS = {
    "Hit points": "hp", "Cruise speed (kt)": "cruise_kn", "Speed (kt)": "cruise_kn",
    "Maximum speed (kt)": "max_kn", "Squadrons": "squadrons",
    "Aircraft per squadron": "squadron_size", "Per squadron": "squadron_size",
    "Squadron size": "squadron_size", "Size of attacking flight": "flight_size",
    "Aircraft on deck": "on_deck", "Plane regeneration time (sec)": "regeneration_s",
    "Preparation time (sec)": "listed_preparation_s", "Detectability (km)": "detection_km",
    "Ammo name": "weapon", "Ammo type": "weapon_type", "Rockets in payload": "payload",
    "Damage per rocket": "damage", "Firing delay (sec)": "firing_delay_s",
    "Armor penetration (mm)": "armor_penetration_mm", "Fire chance (%)": "fire_pct",
    "Torpedo name": "weapon", "Torpedoes in payload": "payload", "Torpedo damage": "damage",
    "Flood chance (%)": "flood_pct", "Torpedo speed (kt)": "torpedo_kn",
    "Arming distance (m)": "arming_m", "Torpedo range (km)": "range_km",
    "Bomb name": "weapon", "Bomb type": "weapon_type", "Bombs in payload": "payload",
    "Bomb damage": "damage", "Penetration (mm)": "penetration_mm",
    "Threshold (mm)": "threshold_mm", "Fuse time (s)": "fuse_s", "Fuse time (sec)": "fuse_s",
}
HULL = {
    "Hit Points": "hp", "Torpedo protection damage reduction (%)": "torpedo_protection_pct",
    "Maximum speed (kt)": "max_kn", "Turning circle radius (m)": "turn_radius_m",
    "Rudder-shift time (sec)": "rudder_shift_s", "Detectability by sea (km)": "sea_detection_km",
    "Detectability by air (km)": "air_detection_km", "Detectability by depths (km)": "depth_detection_km",
    "Detectability after firing main guns in smoke (km)": "smoke_detection_km",
    "Belt (mm)": "belt_mm", "Deck (mm)": "deck_mm",
    "Superstructure (mm)": "superstructure_mm", "Extremities (mm)": "extremities_mm",
}
TORP_FIELDS = ["configuration", "aircraft", "hp", "cruise_kn", "max_kn", "squadron_size",
               "flight_size", "on_deck", "regeneration_s", "listed_preparation_s", "detection_km",
               "weapon", "payload", "torpedoes_per_drop", "damage", "flood_pct", "torpedo_kn",
               "arming_m", "range_km"]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def fetch(url, cache, filename):
    if cache:
        return (cache / filename).read_text(encoding="utf-8")
    return subprocess.check_output(
        ["curl", "-fsSL", "--retry", "2", "--max-time", "30", url], text=True, encoding="utf-8")


def text(s):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", s)).split())


def number(s):
    if s in ("", "—", "–", "-"):
        return None
    cleaned = s.rstrip("%").replace(",", "")
    if re.fullmatch(r"\d+(?:\.\d+)?", cleaned):
        n = float(cleaned)
        return int(n) if n.is_integer() else n
    return s


def revision(page):
    return int(re.search(r'"wgRevisionId":(\d+)', page)[1])


def tables(page):
    for table in re.findall(r"<table\b.*?</table>", page, re.S):
        rows = []
        for row in re.findall(r"<tr\b.*?>(.*?)</tr>", table, re.S):
            cells = [text(c) for c in re.findall(r"<t[hd]\b.*?>(.*?)</t[hd]>", row, re.S)]
            if cells:
                rows.append(cells)
        if rows:
            yield rows


def aircraft(rows):
    header, *columns = rows[0]
    role, _, model = header.partition(" (")
    for index, column in enumerate(columns, 1):
        if model:
            configuration, plane = "fixed", model.removesuffix(")")
        else:
            label, plane = column.split(" (", 1)
            configuration, plane = label.lower(), plane.removesuffix(")")
        a = {"role": ROLES[role], "configuration": configuration, "aircraft": plane}
        for row in rows[1:]:
            require(len(row) == len(rows[0]), f"Misaligned aircraft data for {plane}")
            name = row[0].removeprefix("• ")
            a[FIELDS[name]] = number(row[index])
        if role == "TORPEDO BOMBERS":
            a["torpedoes_per_drop"] = a["flight_size"] * a["payload"]
        yield a


def from_wiki(path, cache):
    name = unquote(path.split(":", 1)[1]).replace("_", " ")
    page = fetch(WIKI + path, cache, "carriers/" + path[6:] + ".html")
    result = {"name": name, "wiki": WIKI + path, "revision": revision(page),
              "hull": {}, "systems": {}, "aircraft": []}
    for rows in tables(page):
        category = rows[0][0]
        if category in ("SURVIVABILITY", "ARMOR DETAIL", "MANEUVERABILITY", "CONCEALMENT"):
            for label, value in rows[1:]:
                result["hull"][HULL[label.removeprefix("• ")]] = number(value)
        elif category.partition(" (")[0] in ROLES:
            result["aircraft"].extend(aircraft(rows))
        elif category.startswith(("SECONDARY", "ASW AIRSTRIKE", "AA ARMAMENT", "RANGE", "EXPLOSIONS / SALVO")):
            # Preserve mixed automatic/manual columns and compound AA arrangements.
            result["systems"][category] = {
                "columns": rows[0][1:],
                "rows": [[r[0].removeprefix("• "), *map(number, r[1:])] for r in rows[1:]],
            }
    return result


def from_catalog(row, cache):
    status, ship_id, cells = row
    name = text(re.search(r'<a href="/ship/\d+"[^>]*>(.*?)</a>', cells, re.S)[1])
    nation = text(re.search(r"Aircraft carrier</span><span>(.*?)</span>", cells)[1])
    url = "https://www.twtships.com/ship/" + ship_id
    page = fetch(url, cache, f"dossier-{ship_id}.html")
    require(name in text(page), f"Unexpected catalog page {ship_id}")
    item = {"name": name, "nation": nation, "ship_id": ship_id, "catalog_url": url,
            "catalog_status": status}
    for label, key in (("Hit points", "hp"), ("Speed", "max_kn")):
        cell = text(re.search(fr'data-label="{label}">(.*?)</td>', cells, re.S)[1])
        item[key] = number(cell.split()[0])
    match = re.search(r"<h3>Torpedo bombers</h3>.*?<p[^>]*>(.*?)</p>.*?<dl[^>]*>(.*?)</dl>", page, re.S)
    if match:
        fields = {text(k): text(v).split()[0] for k, v in
                  re.findall(r"<dt>(.*?)</dt>\s*<dd>(.*?)</dd>", match[2], re.S)}
        item["default_torpedo"] = {
            "aircraft": text(match[1]), "hp": number(fields["Aircraft health"]),
            "cruise_kn": number(fields["Cruise speed"]),
            "damage": number(fields["Maximum damage per torpedo"]),
            "range_km": number(fields["Torpedo range"]), "torpedo_kn": number(fields["Torpedo speed"]),
        }
    return item


def torpedoes(ship):
    return [a for a in ship["aircraft"] if a["role"] == "torpedo"]


def build(cache):
    roster = fetch(ROSTER, cache, "articles.html")
    catalog = fetch(CATALOG, cache, "twt.html")
    paths = re.findall(r'<b>X</b></span>&#160;<a href="(/Ship:[^"]+)"', roster)
    entries = re.findall(r'<tr data-status="(\w+)" data-ship-id="(\d+)"[^>]*>(.*?)</tr>', catalog, re.S)
    require(len(paths) >= 13 and len(entries) >= 21, "Roster incomplete, check source markup")
    with ThreadPoolExecutor(max_workers=4) as pool:
        wiki = list(pool.map(lambda x: from_wiki(x, cache), paths))
        extra = {v["name"]: v for v in pool.map(lambda x: from_catalog(x, cache), entries)}
    for ship in wiki:
        catalog_ship = extra.pop(ship["name"])
        ship["nation"] = catalog_ship["nation"]
        ship["ship_id"] = catalog_ship["ship_id"]
        ship["catalog_url"] = catalog_ship["catalog_url"]
        reference = catalog_ship.get("default_torpedo")
        ship["catalog_default_torpedo"] = reference
        base = torpedoes(ship)[0]
        ship["conflicts"] = [field for field in ("hp", "cruise_kn", "torpedo_kn", "range_km", "damage")
                             if reference and reference[field] != base[field]]
    return {"game": "World of Warships PC", "tier": 10, "retrieved": date.today().isoformat(),
            "wiki_roster": ROSTER, "wiki_roster_revision": revision(roster),
            "catalog": CATALOG, "catalog_patch": re.search(r"Patch (\d+\.\d+)", catalog)[1],
            "carriers": wiki, "catalog_only": list(extra.values())}


def csv_text(data):
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(["ship_id", "carrier", "nation", *TORP_FIELDS, "conflicts", "source"])
    for ship in data["carriers"]:
        for i, a in enumerate(torpedoes(ship)):
            issues = "|".join(ship["conflicts"]) if i == 0 else ""
            writer.writerow([ship["ship_id"], ship["name"], ship["nation"],
                             *(a.get(k) for k in TORP_FIELDS), issues, ship["wiki"]])
    return buf.getvalue()


def validate(data):
    carriers = data["carriers"]
    all_ships = carriers + data["catalog_only"]
    require(len(carriers) >= 13 and len(all_ships) >= 21, "Check carrier counts")
    require(len({x["ship_id"] for x in all_ships}) == len(all_ships), "Duplicate ship IDs")
    for ship in carriers:
        name = ship["name"]
        require(ship["hull"]["hp"] > 0 and ship["revision"] > 0, name)
        require(len(torpedoes(ship)) in (1, 2), name)
        for t in torpedoes(ship):
            require(0 < t["flight_size"] <= t["squadron_size"], name)
            require(t["torpedoes_per_drop"] == t["flight_size"] * t["payload"], name)
            require(0 < t["arming_m"] < t["range_km"] * 1000, name)
            require(0 < t["flood_pct"] <= 100 and min(t["hp"], t["cruise_kn"], t["torpedo_kn"], t["damage"]) > 0, name)
    print(f'{len(carriers)} carriers, {sum(len(x["aircraft"]) for x in carriers)} aircraft configurations, '
          f'{sum(len(torpedoes(x)) for x in carriers)} torpedo configurations, '
          f'{len(data["catalog_only"])} catalog-only entries')


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    task = parser.add_mutually_exclusive_group(required=True)
    task.add_argument("--check", action="store_true")
    task.add_argument("--refresh", action="store_true")
    parser.add_argument("--cache", type=Path, help="Read previously saved public HTML instead of downloading")
    args = parser.parse_args()
    if args.check:
        data = json.loads(JSON.read_text(encoding="utf-8"))
        validate(data)
        require(CSV.read_text(encoding="utf-8") == csv_text(data), "CSV is out of sync")
    else:
        data = build(args.cache)
        validate(data)
        DATA.mkdir(exist_ok=True)
        contents = csv_text(data)
        JSON.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        CSV.write_text(contents, encoding="utf-8")
