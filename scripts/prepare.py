"""Convert an OSM API map response into a metric scene; local origin is the arena."""

from read import *
from py_straight_skeleton import compute_skeleton
import random, re

random.seed(971)
tile = box(-500, -500, 500, 500)
d = {
    k: []
    for k in "roads paths parks walls buildings trees metro tracks crossings sights".split()
}
d.update(
    center=[41.89021, 12.49232],
    extent=1000,
    attribution="© OpenStreetMap contributors · ODbL 1.0",
    source="https://api.openstreetmap.org/api/0.6/map.json?bbox=12.48612,41.88566,12.49834,41.8948",
    retrieved="2026-12-12",
)


def shape(g, typ):
    if g.is_empty:
        return
    if g.geom_type == typ:
        yield g
    elif hasattr(g, "geoms"):
        for s in g.geoms:
            yield from shape(s, typ)


def fix(v):
    return round(v, 2)


def pts(l):
    return [[fix(x), fix(z)] for x, z in l.coords]


def rings(g):
    return [pts(r)[:-1] for r in [g.exterior, *g.interiors]]


def center(g):
    return [fix(g.centroid.x), fix(g.centroid.y)]


def num(v):
    m = re.match("[0-9.]+", v or "")
    return float(m.group(0)) if m else None


def roof(g):
    try:
        r = rings(g)
        s = compute_skeleton(r[0], r[1:])
        p = [[fix(n.position.x), fix(n.position.y), fix(n.time)] for n in s.nodes]
        return [[p[i] for i in f[:-1]] for f in s.get_faces()]
    except Exception:
        return []


green = []
blocked = [Point(0, 0).buffer(103)]
trees = []
for i, n in nodes.items():
    t = n.get("tags", {})
    p = Point(xy[i])
    if not tile.contains(p):
        continue
    if t.get("natural") == "tree":
        trees.append(p)
        d["trees"].append([*center(p), i])
    if t.get("highway") == "crossing":
        d["crossings"].append(center(p))
    if i == 13119048948:
        d["sights"].append([f"node/{i}", t["name"], *center(p), t.get("start_date")])
for o in [*ways.values(), *rels.values()]:
    t = o.get("tags", {})
    i = o["id"]
    id = f"{o['type']}/{i}"
    if not t or o["type"] == "relation" and t.get("type") != "multipolygon":
        continue
    g = geom(o)
    if not g.is_valid:
        g = sh.make_valid(g)
    g = g.intersection(tile)
    if g.is_empty:
        continue
    if (
        t.get("name")
        and (t.get("historic") or t.get("building") == "amphitheatre")
        and g.area > 15
    ):
        d["sights"].append([id, t["name"], *center(g), t.get("start_date")])
    if o["type"] == "way":
        l = line(o).intersection(tile)
        for a in shape(l, "LineString"):
            if t.get("railway") == "subway":
                d["metro"].append([t["name"][-1], pts(a), i, t.get("service")])
            if t.get("railway") == "tram":
                d["tracks"].append(pts(a))
            if (
                t.get("barrier")
                in ("hedge", "fence", "wall", "retaining_wall", "bollard", "chain")
                and not t.get("building")
                and not t.get("indoor")
            ):
                d["walls"].append(
                    [t["barrier"], pts(a.simplify(0.16)), num(t.get("height"))]
                )
            h = t.get("highway")
            if (
                not h
                or t.get("tunnel")
                or t.get("indoor")
                or t.get("area") == "yes"
                or h in ("corridor", "elevator", "platform")
            ):
                continue
            if h in [
                "residential",
                "service",
                "unclassified",
                "tertiary",
                "secondary",
                "living_street",
            ]:
                one = t.get("oneway") in ("yes", "-1")
                lanes = int(num(t.get("lanes")) or (1 if one or h == "service" else 2))
                w = num(t.get("width")) or (
                    3.4 if h == "service" else max(4.6, lanes * 3.25 + 1)
                )
                v = pts(a)
                if t.get("oneway") == "-1":
                    v.reverse()
                drive = (
                    t.get("access") not in ("no", "private")
                    and t.get("motor_vehicle") != "no"
                    and h != "service"
                )
                d["roads"].append(
                    dict(
                        p=v,
                        w=w,
                        lanes=lanes,
                        one=one,
                        drive=drive,
                        name=t.get("name", ""),
                        id=i,
                    )
                )
            else:
                w = min(
                    num(t.get("width"))
                    or {"pedestrian": 5, "steps": 2.7, "footway": 2}.get(h, 1.6),
                    10,
                )
                d["paths"].append([h, pts(a), w])
            blocked.append(a.buffer(w * 0.5 + 1.6))
    for a in shape(g, "Polygon"):
        a = sh.orient_polygons(a.simplify(0.09))
        if a.is_empty or a.area < 0.08:
            continue
        kind = t.get("landuse") or t.get("natural") or t.get("leisure")
        if t.get("highway") == "pedestrian" and (
            t.get("area") == "yes" or o["type"] == "relation"
        ):
            kind = "plaza"
        if kind in (
            "water",
            "grass",
            "forest",
            "scrub",
            "garden",
            "meadow",
            "pitch",
            "park",
            "plaza",
        ):
            d["parks"].append([kind, rings(a), round(a.area)])
            if kind not in ("water", "pitch", "plaza"):
                green.append((a, kind))
            else:
                blocked.append(a)
        if i in [1834818, 23590989, 23913953]:
            d.setdefault("landmarks", []).append(
                dict(
                    id=id,
                    xyz=center(a),
                    outline=rings(a),
                    height=num(t.get("height") or rels[1834827]["tags"]["height"]),
                    year=t.get("start_date"),
                    name=t.get("name"),
                )
            )
            blocked.append(a.buffer(4))
            continue
        b = t.get("building")
        if not b and t.get("building:part") in [
            "bell_tower",
            "column",
            "bell tower",
            "dome",
            "cupola",
        ]:
            b = t["building:part"]
        if (
            not b
            or b == "no"
            or a.centroid.distance(Point(0, 0)) < 75
            or t.get("location") == "underground"
        ):
            continue
        ruin = (
            bool(t.get("ruins"))
            or b in ("ruins", "temple", "aqueduct")
            or t.get("historic") == "ruins"
        )
        height = num(t.get("height"))
        levels = num(t.get("building:levels"))
        roofed = (
            not ruin
            and a.area > 32
            and b
            not in (
                "amphitheatre",
                "roof",
                "tower",
                "terrace",
                "dome",
                "cupola",
                "column",
            )
            and t.get("roof:shape") != "flat"
        )
        a = sh.orient_polygons(a.simplify(0.42 if roofed else 0.1))
        if not a.is_valid or a.is_empty:
            continue
        blocked.append(a.buffer(0.8))
        d["buildings"].append(
            dict(
                p=rings(a),
                id=id,
                kind=b,
                name=t.get("name", ""),
                height=height,
                levels=levels,
                year=t.get("start_date"),
                ruin=ruin,
                roof=roof(a) if roofed else [],
                c=center(a),
                area=round(a.area, 1),
            )
        )
# Extra model trees from mapped green land, excluding built areas & public paths.
exclude = sh.union_all(blocked)
sh.prepare(exclude)
grid = collections.defaultdict(list)


def cell(p):
    return int(p.x // 6), int(p.y // 6)


for p in trees:
    grid[cell(p)].append(p)
for a, kind in sorted(green, key=lambda t: t[0].area):
    x, z, r, b = a.bounds
    sh.prepare(a)
    for j in range(
        int(
            (r - x)
            * (b - z)
            / {"forest": 27, "park": 117, "garden": 90, "scrub": 30}.get(kind, 260)
        )
    ):
        p = Point(random.uniform(x, r), random.uniform(z, b))
        if not a.contains(p) or exclude.contains(p):
            continue
        u, v = cell(p)
        if any(
            q.distance(p) < 5.6
            for j in range(u - 1, u + 2)
            for k in range(v - 1, v + 2)
            for q in grid[j, k]
        ):
            continue
        grid[u, v].append(p)
        d["trees"].append([*center(p), 0])
print(
    {k: len(a) for k, a in d.items() if type(a) == list},
    "roofs",
    sum(bool(a["roof"]) for a in d["buildings"]),
)
json.dump(d, open("public/roma.json", "w"), ensure_ascii=False, separators=(",", ":"))
