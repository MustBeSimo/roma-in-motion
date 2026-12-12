import json, collections, math

src = json.load(open("source/tile.json"))["elements"]
features = {
    k: {o["id"]: o for o in src if o["type"] == k} for k in ("node", "way", "relation")
}
nodes, ways, rels = features.values()
import pyproj, shapely as sh
from shapely.geometry import *


def project(a=41.89021, b=12.49232):
    p = pyproj.Transformer.from_crs(
        4326, f"+proj=aeqd +lat_0={a} +lon_0={b} +datum=WGS84 +units=m", always_xy=True
    )
    return {
        i: (x, -y)
        for i, n in nodes.items()
        for x, y in [p.transform(n["lon"], n["lat"])]
    }


xy = project()


def line(o):
    return LineString([xy[k] for k in o["nodes"]])


def geom(o):
    if o["type"] == "node":
        return Point(xy[o["id"]])
    if o["type"] == "way":
        l = line(o)
        return Polygon(l).buffer(0) if l.is_closed else l
    lines = [
        line(ways[m["ref"]])
        for m in o["members"]
        if m["type"] == "way" and m["ref"] in ways
    ]
    return sh.build_area(sh.MultiLineString(lines))
