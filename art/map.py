"""The map: the whole country seen from a hill in front of it, with every level at its place.

A level's file says where it stands on the picture (`place`, in per cent of its
width and height), its region and what is in it; the land, the trail and
the landmarks follow from that. The page draws the same trail over the picture
(`src/page/trail.js`), so the curve here must stay the one there.
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(__file__))
from flag import cloth, cloth_material  # noqa: E402
from props import PROPS  # noqa: E402
from regions import REGIONS  # noqa: E402
from shapes import lump, tube, turned  # noqa: E402
from studio import Nodes, add, arguments, clay, new_scene, render, rgb, save_picture, smooth  # noqa: E402
from wild import WILD  # noqa: E402

WIDTH, HEIGHT = 2048, 1152
EYE = np.array((0.0, -70.0, 62.0))
PITCH = math.radians(21.5)
LENS, SENSOR = 40.0, 36.0
LEFT, RIGHT, NEAR, FAR = -130.0, 130.0, -14.0, 210.0
CELL = 0.4
MIST = "#d3e4dc"


def ray(place):
    """The direction from the eye through a place on the picture."""
    across = (place[0] / 100 - 0.5) * SENSOR / LENS
    up = (0.5 - place[1] / 100) * SENSOR / LENS * HEIGHT / WIDTH
    return np.array((across, math.cos(PITCH) + up * math.sin(PITCH), up * math.cos(PITCH) - math.sin(PITCH)))


def trail_through(places, parts=24):
    """A Catmull-Rom curve through the places: `parts` points from each to the next."""
    points = [np.array(place, float) for place in places]
    line = [points[0] * 2 - points[1], *points, points[-1] * 2 - points[-2]]
    curve = []
    for a, b, c, d in zip(line, line[1:], line[2:], line[3:]):
        for i in range(parts):
            t = i / parts
            curve.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return [*curve, points[-1]]


def rolling(x, y):
    """The land before anything is put on it: hills that grow to mountains at the back."""
    hills = 5.2 * noise.noise(Vector((x * 0.033, y * 0.033, 3))) + 1.1 * noise.noise(Vector((x * 0.09, y * 0.09, 8)))
    back = float(smooth(60, 120, y)) * 7
    peaks = float(smooth(128, 172, y)) * (9 + 46 * abs(noise.noise(Vector((x * 0.024, y * 0.016, 1)))))
    crags = float(smooth(125, 160, y)) * 6 * noise.noise(Vector((x * 0.12, y * 0.12, 5)))
    return hills + back + peaks + crags


def seen_at(place):
    """The point of the land that one sees at a place on the picture."""
    way = ray(place)
    for step in range(200, 3000):
        point = EYE + way * step * 0.1
        if point[2] <= rolling(point[0], point[1]):
            return point
    raise ValueError(f"No land at {place}")


class Country:
    """The land as a net of heights, with ponds and a trail worn into it."""

    def __init__(self, levels):
        self.levels = levels
        self.stops = [seen_at(level["place"]) for level in levels]
        self.trail = np.array([seen_at(place) for place in trail_through([level["place"] for level in levels])])
        self.ponds = [(self.shore_of(stop), 7.6, 4.4) for level, stop in zip(levels, self.stops)
                      if any(thing["kind"] == "water" for thing in level.get("things", []))]
        xs, ys = np.arange(LEFT, RIGHT, CELL), np.arange(NEAR, FAR, CELL)
        self.x, self.y = np.meshgrid(xs, ys)
        self.z = np.array([[rolling(x, y) for x in xs] for y in ys])
        self.worn = self.away_from_trail(self.x, self.y)
        for (px, py, pz), wide, deep in self.ponds:
            reach = np.hypot((self.x - px) / wide, (self.y - py) / deep)
            self.z += (pz - 0.2 - self.z) * smooth(2.6, 1.05, reach)
            self.z -= 2.4 * smooth(1.05, 0.6, reach)

    def shore_of(self, stop):
        """The middle of a pond near a stop, where the trail stays dry."""
        ways = [np.array((x, y, 0)) for x, y in ((0, 8), (8, 7), (-8, 7), (11, 5), (-11, 5), (9, -7), (-9, -7))]
        return max((stop + way for way in ways), key=lambda spot: self.away_from_trail(spot[:1], spot[1:2])[0])

    def away_from_trail(self, x, y):
        best = np.full(np.shape(x), np.inf)
        for a, b in zip(self.trail, self.trail[1:]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            t = np.clip(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1)
            best = np.minimum(best, np.hypot(x - a[0] - t * dx, y - a[1] - t * dy))
        return best

    def height(self, x, y):
        row, column = int(round((y - NEAR) / CELL)), int(round((x - LEFT) / CELL))
        return float(self.z[min(row, self.z.shape[0] - 1), min(column, self.z.shape[1] - 1)])

    def region_at(self, x, y):
        """The region of the level that is nearest."""
        near = min(range(len(self.stops)), key=lambda i: math.hypot(x - self.stops[i][0], y - self.stops[i][1]))
        return self.levels[near]["region"]

    def soil_shares(self, which):
        """The colour of the turf (or of its shade) everywhere: each level's soil around its place."""
        total, colors = np.zeros(self.x.shape), np.zeros((*self.x.shape, 3))
        for level, stop in zip(self.levels, self.stops):
            weight = 1 / (1 + ((self.x - stop[0]) ** 2 + (self.y - stop[1]) ** 2) / 60) ** 2
            total += weight
            colors += weight[..., None] * np.array(rgb(REGIONS[level["region"]]["turf"][which])[:3])
        return colors / total[..., None]

    def build(self):
        rows, columns = self.x.shape
        index = np.arange(rows * columns).reshape(rows, columns)
        faces = np.stack([index[:-1, :-1], index[:-1, 1:], index[1:, 1:], index[1:, :-1]], axis=-1).reshape(-1, 4)
        mesh = bpy.data.meshes.new("Land")
        mesh.from_pydata(np.stack([self.x, self.y, self.z], axis=-1).reshape(-1, 3), [], faces)
        for name, which in (("shade", 0), ("turf", 1)):
            colors = np.concatenate([self.soil_shares(which), np.ones((rows, columns, 1))], axis=-1)
            mesh.attributes.new(name, "FLOAT_COLOR", "POINT").data.foreach_set("color", colors.astype(np.float32).ravel())
        mesh.attributes.new("worn", "FLOAT", "POINT").data.foreach_set("value", self.worn.astype(np.float32).ravel())
        mesh.shade_smooth()
        mesh.materials.append(land_material())
        add(bpy.data.objects.new("Land", mesh))
        water = clay("Water", "#3f9cb0", "#2f86a0", 0.5, roughness=0.12)
        for (px, py, pz), wide, deep in self.ponds:
            pond = turned("Pond", [(0.001, 0), (1.25, 0)], water)
            pond.location, pond.scale = (px, py, pz - 0.75), (wide, deep, 1)


def color_attribute(n, name):
    return n.node("ShaderNodeAttribute", output="Color", attribute_name=name)


def land_material():
    """Turf in the colour of its region, rock where it is steep, a pale trail, and mist in the distance."""
    n = Nodes("Land")
    grass = n.mix(n.ramp(n.noise(0.22, 5), 0.35, 0.65), color_attribute(n, "shade"), color_attribute(n, "turf"))
    grass = n.mix(n.math("MULTIPLY", n.ramp(n.noise(1.6), 0.5, 0.7), 0.35), grass, color_attribute(n, "shade"))
    normal = n.node("ShaderNodeNewGeometry", output="Normal")
    steep = n.node("ShaderNodeSeparateXYZ", {0: normal}, output="Z")
    height = n.node("ShaderNodeSeparateXYZ", {0: n.place()}, output="Z")
    color = n.mix(n.ramp(steep, 0.8, 0.66), grass, rgb("#8d9a92"))
    snow = n.math("ADD", height, n.math("MULTIPLY", n.noise(0.3), 9))
    color = n.mix(n.ramp(snow, 30, 33), color, rgb("#fbfbf4"))
    edge = n.math("ADD", n.attribute("worn"), n.math("MULTIPLY", n.math("SUBTRACT", n.noise(1.3), 0.5), 0.9))
    color = n.mix(n.ramp(edge, 1.25, 0.9), color, rgb("#d9c396"))
    lit = n.surface(color, 0.95, bump=n.noise(1.4, 5), strength=0.9)
    away = n.node("ShaderNodeSeparateXYZ", {0: n.place()}, output="Y")
    return n.finish(n.fade(n.math("MULTIPLY", n.ramp(away, 90, 215), 0.72), lit, rgb(MIST)))


class Kits:
    """Things built once and set down many times."""

    def __init__(self):
        self.kits = {}

    def make(self, name, build):
        scene = bpy.context.scene.collection
        before = set(scene.objects)
        build()
        kit = bpy.data.collections.new(name)
        for ob in set(scene.objects) - before:
            scene.objects.unlink(ob)
            kit.objects.link(ob)
        self.kits[name] = kit

    def put(self, name, place, size, turn=0.0):
        spot = add(bpy.data.objects.new(name, None))
        spot.instance_type = "COLLECTION"
        spot.instance_collection = self.kits[name]
        spot.location, spot.scale, spot.rotation_euler = place, (size,) * 3, (0, 0, turn)


def drum():
    """A drum in the ground, as wide as a house."""
    skin, cord, wood = clay("Skin", "#f2ddb4", "#e6cb9c"), clay("Cord", "#8a3f5c"), clay("Wood", "#7b563c", "#5f412e")
    turned("Barrel", [(1.7, -0.6), (2.0, 0.2), (2.0, 0.9)], wood)
    turned("Skin", [(2.08, 0.7), (2.08, 0.96), (1.9, 1.04), (0.001, 1.0)], skin)
    for i in range(12):
        a, b = math.pi * i / 6, math.pi * (i + 0.5) / 6
        tube("Cord", [(2.1 * math.cos(a), 2.1 * math.sin(a), 0.8), (1.95 * math.cos(b), 1.95 * math.sin(b), 0)], [0.07] * 2, cord)


def dolmen():
    """Two stones and a slab over them: a squeeze."""
    stone = clay("Stone", "#a3aca2", "#828f88", 1.5)
    lump("Left", (-1.5, 0, 0.8), (0.7, 0.8, 1.3), stone, 0.3, 3, 1)
    lump("Right", (1.5, 0, 0.8), (0.75, 0.8, 1.2), stone, 0.3, 3, 2)
    lump("Slab", (0, 0, 2.3), (2.7, 1.2, 0.55), stone, 0.25, 3, 3)


def big_flag():
    tube("Pole", [(0, 0, -0.1), (0, 0, 2.45)], [0.06, 0.04], clay("Pole", "#efe4c8"))
    cloth(0, 0.2, cloth_material())
    for i in range(6):
        lump("Cairn", (0.28 * math.cos(i), 0.28 * math.sin(i), 0.05), (0.2, 0.2, 0.15), clay("Stone", "#9fa79c"), 0.2, 2, i)


def stop():
    """A flat stone to rest on."""
    lump("Stop", (0, 0, 0.1), (2.1, 1.7, 0.42), clay("Stop", "#ece2c8", "#d6c9a9", 1.2), 0.1, 4)


LANDMARKS = {"bounce": ("drum", 1.15), "wind": ("vent", 3.4), "thorns": ("bramble", 2.6), "rocks": ("dolmen", 1.1)}
SPOTS = ((4.6, 3.2), (-4.8, 3.0), (5.4, -1.8), (-5.4, -1.6))


def furnish(country, kits, rng):
    """Sets down each level's stop and landmarks; returns the places that are taken, as (x, y, room)."""
    taken = [(px, py, wide * 1.5) for (px, py, _), wide, _ in country.ponds]
    for i, (level, (x, y, _)) in enumerate(zip(country.levels, country.stops)):
        kits.put("stop", (x, y, country.height(x, y)), 1)
        taken.append((x, y, 3.4))
        marks = [thing["kind"] for thing in level.get("things", [])] + ["rocks"] * bool(level.get("rocks"))
        wet = [(px, py) for (px, py, _), _, _ in country.ponds]
        spots = [(x + dx, y + dy) for dx, dy in SPOTS
                 if all(math.hypot((x + dx - px) / 11, (y + dy - py) / 7) > 1 for px, py in wet)
                 and country.away_from_trail(np.array([x + dx]), np.array([y + dy]))[0] > 2.4]
        for mark, (at_x, at_y) in zip([m for m in dict.fromkeys(marks) if m in LANDMARKS], spots):
            name, size = LANDMARKS[mark]
            kits.put(name, (at_x, at_y, country.height(at_x, at_y)), size, rng.uniform(-0.3, 0.3))
            taken.append((at_x, at_y, 3.6))
    x, y, _ = country.stops[-1]
    kits.put("flag", (x + 2.6, y + 1.6, country.height(x + 2.6, y + 1.6)), 3.4)
    return [*taken, (x + 4, y + 1.6, 5)]


# The woods of each region: a tall tree, a round one, and what grows low.
TREES = {"meadow": ("pine", "round-tree", "bush"), "banks": ("parasol", "willow", "marram"),
         "heath": ("birch", "standing-stone", "heather"), "ridge": ("cypress", "gold-tree", "sage")}


def plant(country, kits, taken, rng):
    """Woods where nothing else stands, thick in some places and open in others."""
    for _ in range(5200):
        x, y = rng.uniform(-105, 105), rng.uniform(2, 142)
        wood = noise.noise(Vector((x * 0.05, y * 0.05, 20)))
        if rng.random() > 0.12 + 1.5 * wood:
            continue
        if any(math.hypot(x - a, y - b) < room for a, b, room in taken):
            continue
        # Nor on the trail, nor in front of it.
        if min(country.away_from_trail(np.array([x] * 3), np.array([y, y + 3, y + 6]))) < 2.6:
            continue
        tall, round_one, low = TREES[country.region_at(x + rng.uniform(-4, 4), y + rng.uniform(-4, 4))]
        name = tall if noise.noise(Vector((x * 0.03, y * 0.03, 40))) + rng.uniform(-0.2, 0.2) > -0.05 else round_one
        if rng.random() < 0.22:
            name = low
        size = rng.uniform(0.7, 1.15) * (1.6 if name == low else 0.85)
        kits.put(name, (x, y, country.height(x, y) - 0.1), size, rng.uniform(0, 6))
        taken.append((x, y, 1.5))


def look():
    camera = add(bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera")))
    camera.data.lens, camera.data.sensor_width, camera.data.clip_end = LENS, SENSOR, 600
    camera.location, camera.rotation_euler = EYE, (math.pi / 2 - PITCH, 0, 0)
    bpy.context.scene.camera = camera


def cloud():
    """A heap of mist that lies over what is still out of reach."""
    white = clay("Cloud", "#fffdf6", "#f3f4ec", 1.0, roughness=1.0)
    rng = random.Random(4)
    for i in range(26):
        t = rng.uniform(-1, 1)
        size = 0.9 * (1 - 0.55 * abs(t)) * rng.uniform(0.7, 1.1)
        lump("Puff", (3.0 * t, rng.uniform(-0.4, 0.4), size * 0.55 + rng.uniform(0, 0.8) * (1 - abs(t))), (size * 1.15, size, size * 0.8),
             white, 0.16, 4, i)


def draw_country(levels, share):
    new_scene(samples=round(96 * share), sun=3.6, sky=0.8)
    rng = random.Random(12)
    country = Country(levels)
    country.build()
    kits = Kits()
    for name in sorted({name for trees in TREES.values() for name in trees}):
        kits.make(name, lambda name=name: PROPS[name][0](random.Random(name)))
    for name, build in {**WILD, "drum": drum, "dolmen": dolmen, "flag": big_flag, "stop": stop}.items():
        kits.make(name, build)
    plant(country, kits, furnish(country, kits, rng), rng)
    look()


def main():
    options = arguments()
    share = options.get("share", 1)
    if "map" in (options.get("only") or ["map"]):
        draw_country(options["levels"], share)
        save_picture(os.path.join(options["out"], "map.webp"), round(WIDTH * share), round(HEIGHT * share))
    if "cloud" in (options.get("only") or ["cloud"]):
        new_scene(samples=64, sun=2.2, sky=1.5)
        cloud()
        render(os.path.join(options["out"], "cloud.webp"), -4.4, -0.8, 8.8, 3.4, 80)


main()
