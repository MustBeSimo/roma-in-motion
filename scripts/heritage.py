"""Join the OSM features in the Rome map to Wikidata. Run separately from the offline app build."""

from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
import json, re, time

ROOT = Path(__file__).resolve().parents[1]
src = ROOT / "source"
data = json.loads((ROOT / "public/roma.json").read_text())
objects = {b["id"] for b in data["buildings"]} | {s[0] for s in data["sights"]}
tags = {
    f"{o['type']}/{o['id']}": o.get("tags", {})
    for o in json.loads((src / "tile.json").read_text())["elements"]
}
linked = {
    key: tags[key]["wikidata"]
    for key in sorted(objects)
    if re.fullmatch(r"Q[1-9]\d*", tags[key].get("wikidata", ""))
}

# The Borgia tower's linked description points to Naples, and the Finance
# department item describes an organisation. Keep their ordinary OSM cards.
for id in ("way/1383952044", "relation/1894863"):
    linked.pop(id, None)


def fetch(ids, props):
    out = {}
    ids = sorted(set(ids))
    for start in range(0, len(ids), 25):
        params = dict(
            action="wbgetentities",
            format="json",
            ids="|".join(ids[start : start + 25]),
            props=props,
            languages="en|it",
            sitefilter="enwiki|itwiki|commonswiki",
        )
        url = "https://www.wikidata.org/w/api.php?" + urlencode(params)
        req = Request(
            url,
            headers={
                "User-Agent": "RomaInMotion/1.0 (https://github.com/MustBeSimo/roma-in-motion)"
            },
        )
        for attempt in range(3):
            try:
                with urlopen(req, timeout=35) as res:
                    block = json.load(res)
                out.update(block["entities"])
                break
            except (OSError, KeyError):
                if attempt == 2:
                    raise
                time.sleep(2**attempt)
        time.sleep(0.35)
    return out


def values(item, prop):
    return [
        s["mainsnak"]["datavalue"]["value"]
        for s in item["claims"].get(prop, [])
        if s["rank"] != "deprecated" and "datavalue" in s["mainsnak"]
    ]


fields = {"P149": "style", "P186": "materials", "P84": "architect"}
items = fetch(linked.values(), "labels|descriptions|claims|sitelinks")
entities = fetch(
    [
        v["id"]
        for i in items.values()
        for p in fields
        for v in values(i, p)
        if isinstance(v, dict) and "id" in v
    ],
    "labels",
)
centres = {b["id"]: b["c"] for b in data["buildings"]}
centres.update({i: [x, z] for i, _, x, z, _ in data["sights"]})
lat, lon = data["center"]
for osm, q in linked.items():
    coords = values(items[q], "P625")
    if not coords:
        continue
    x, z = centres[osm]
    delta = (
        (x - (coords[0]["longitude"] - lon) * 83000) ** 2
        + (z - (lat - coords[0]["latitude"]) * 111100) ** 2
    ) ** 0.5
    if delta > 150:
        print(osm, q, "Check distance", round(delta))


def label(i, lang="en"):
    return i["labels"].get(lang, {}).get("value")


places = {}
for key, item in items.items():
    record = {
        "name": label(item) or label(item, "it"),
        "local": label(item, "it"),
        "intro": item.get("descriptions", {}).get("en", {}).get("value"),
    }
    if record["name"] == record["local"]:
        record.pop("local")
    site = item.get("sitelinks", {})
    for lang in ["en", "it"]:
        if lang + "wiki" in site:
            record[lang] = site[lang + "wiki"]["title"]
    if values(item, "P373"):
        record["commons"] = values(item, "P373")[0]
    for p, f in fields.items():
        names = [
            label(entities[v["id"]]) or label(entities[v["id"]], "it")
            for v in values(item, p)
            if isinstance(v, dict) and "id" in v
        ]
        if names:
            record[f] = ", ".join(dict.fromkeys(t for t in names if t))
    if key == "Q3629734":
        record["name"] = "Aula Isiaca"
    places[key] = {k: v for k, v in record.items() if v}
if set(linked.values()) != set(places) or not all(
    p.get("name") for p in places.values()
):
    raise ValueError("Missing Wikidata entities")
out = {"features": linked, "places": places}
(ROOT / "src/heritage.json").write_text(
    json.dumps(out, sort_keys=True, ensure_ascii=False, indent=2) + "\n"
)
print(len(linked), "OSM objects", len(places), "Wikidata entities")
