"""The solid ground of a level, cut open like a cake, in tiles.

It follows the level's own points exactly, so the picture stands where the rules
say the ground is. Argument: {"level": ..., "out": folder, "only": [tiles] or null}
"""
import math
import os
import random
import sys

import numpy as np
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(__file__))
from regions import REGIONS, light_of  # noqa: E402
from shapes import blades, lump, tube  # noqa: E402
from studio import Nodes, arguments, clay, mesh_object, new_scene, render, rgb, set_attribute, smooth  # noqa: E402

PIXELS_PER_METRE = 96
EARTH = "#1d3532"
COLUMN = 0.06
EDGE = 0.16
TUCK = 0.03


class Surface:
    """The lines of a level: its lands, carried on beyond both ends, its cliffs and its rocks."""

    def __init__(self, level):
        picture = level["picture"]
        self.left = picture["left"]
        self.right = self.left + picture["tiles"] * picture["tileWidth"]
        self.rocks = level.get("rocks", [])
        self.lands = [list(map(tuple, land)) for land in level["ground"]]
        first, last = self.lands[0], self.lands[-1]
        first.insert(0, (self.left - 1, first[0][1]))
        last.append((self.right + 1, last[-1][1]))
        self.steps = [a[0] for land in self.lands for a, b in zip(land, land[1:]) if a[0] == b[0]]
        self.cliffs = [land[-1] for land in self.lands[:-1]] + [land[0] for land in self.lands[1:]]
        self.lines = [
            *self.lands,
            *([top, (top[0], top[1] - 40)] for top in self.cliffs),
            *([*rock, rock[0]] for rock in self.rocks),
        ]
        self.edges = [*self.steps, *(x for x, _ in self.cliffs)]

    def height(self, x, side=1):
        """Height of the land at x; at a wall, on its left (-1) or right (1) side; None over a pit."""
        spans = [(a, b) for land in self.lands for a, b in zip(land, land[1:]) if a[0] != b[0] and a[0] <= x <= b[0]]
        if not spans:
            return None
        a, b = spans[0] if side < 0 else spans[-1]
        return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])

    def meadows(self):
        """Where grass grows, as (from, to, height at x): the lands and the flat tops of the rocks."""
        for land in self.lands:
            yield land[0][0], land[-1][0], self.height
        for rock in self.rocks:
            top = max(z for _, z in rock)
            xs = [x for x, z in rock if z == top]
            yield min(xs), max(xs), lambda x, top=top: top

    def is_calm(self, x, room):
        """Land with no wall or cliff nearer than `room`: a place where something can stand."""
        return self.height(x) is not None and all(abs(x - edge) > room for edge in self.edges)

    def distance(self, x, z):
        best = np.full(np.shape(x), np.inf)
        for line in self.lines:
            for (ax, az), (bx, bz) in zip(line, line[1:]):
                dx, dz = bx - ax, bz - az
                t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
                best = np.minimum(best, np.hypot(x - ax - t * dx, z - az - t * dz))
        return best

    def depth(self, x, z):
        """How far one place is from every surface."""
        return self.distance(np.array([x]), np.array([z]))[0]


def earth_material(bottom, soil):
    """Turf, humus, clay with pale bands, then the quiet dark that the page goes on with."""
    n = Nodes("Earth")
    above, below, bands = map(rgb, soil["earth"])
    dark, light, fringed = map(rgb, soil["turf"])
    depth = n.attribute("depth")  # straight down from the line: where turf lies
    away = n.attribute("away")  # from the nearest surface: layers bend around a ledge
    height = n.node("ShaderNodeSeparateXYZ", {0: n.place()}, output="Z")
    uneven = n.math("ADD", away, n.math("MULTIPLY", n.math("SUBTRACT", n.noise(1.7), 0.5), 0.5))
    band = n.node("ShaderNodeTexNoise", {"Vector": n.node("ShaderNodeCombineXYZ", {"Z": uneven}), "Scale": 3.2})
    color = n.mix(n.ramp(uneven, 0.3, 0.75), above, below)
    color = n.mix(n.math("MULTIPLY", n.ramp(band, 0.52, 0.6), 0.55), color, bands)
    color = n.mix(n.ramp(uneven, 1.0, 2.6), color, rgb("#35504a"))
    color = n.mix(n.math("MULTIPLY", n.noise(14), 0.35), color, rgb("#2b2f30"))
    fringe = n.math("ADD", depth, n.math("MULTIPLY", n.math("SUBTRACT", n.noise(5.5, 2), 0.5), 0.26))
    grass = n.mix(n.ramp(n.noise(3), 0.35, 0.65), dark, light)
    grass = n.mix(n.ramp(fringe, 0.05, 0.24), grass, fringed)
    turf = n.ramp(fringe, 0.235, 0.215)
    color = n.mix(turf, color, grass)
    lit = n.surface(color, 0.92, bump=n.noise(22, 4), strength=0.45)
    gone = n.math("MAXIMUM", n.ramp(away, 1.9, 4.4), n.ramp(height, bottom + 2.4, bottom + 0.3))
    return n.finish(n.fade(gone, lit, rgb(EARTH)))


def columns_of(surface):
    """Where the land has its columns, as (x, x to take the height at, side of a wall, stretch).
    A wall parts two stretches, and the lower one goes on a little behind the higher, so
    that no gap shows. A pit parts them too."""
    columns = []
    stretch = 0
    for land in surface.lands:
        steps = [x for x in surface.steps if land[0][0] <= x <= land[-1][0]]
        ends = [land[0][0], *steps, land[-1][0]]
        for start, end in zip(ends, ends[1:]):
            inner = np.arange(start + COLUMN, end - COLUMN / 4, COLUMN)
            under_left = start in steps and surface.height(start, 1) < surface.height(start, -1)
            under_right = end in steps and surface.height(end, -1) < surface.height(end, 1)
            columns += [(start - TUCK * under_left, start, 1, stretch), *((x, x, 1, stretch) for x in inner),
                        (end + TUCK * under_right, end, -1, stretch)]
            stretch += 1
    return columns


def build_sheet(name, surface, x, z, depth, tucked, stretches, material):
    """The cut face through given places, one row of them for each column."""
    rows = x.shape[1]
    shape = x.shape
    x, z, depth = x.ravel(), z.ravel(), depth.ravel()
    away = surface.distance(x, z)
    # Deeper than this the picture is one flat colour: no need to shape it.
    shaped = np.flatnonzero(away < 4.6)
    lumps = np.zeros(len(x))
    lumps[shaped] = [noise.fractal(Vector((x[i] * 1.1, 0, z[i] * 1.5)), 0.9, 2.0, 4) for i in shaped]
    inwards = np.clip(EDGE - away, 0, EDGE)
    rounding = EDGE - np.sqrt(np.maximum(EDGE ** 2 - inwards ** 2, 0))
    turf = 0.09 * smooth(0.30, 0.16, depth)
    y = rounding - turf - 0.13 * lumps * smooth(0.1, 0.5, away) + 0.01 * np.repeat(tucked, rows)
    faces = [(c * rows + r, c * rows + r + 1, (c + 1) * rows + r + 1, (c + 1) * rows + r)
             for c in range(shape[0] - 1) if stretches[c] == stretches[c + 1] for r in range(rows - 1)]
    ob = mesh_object(name, np.column_stack([x, y, z]), faces, material)
    set_attribute(ob, "depth", depth)
    set_attribute(ob, "away", away)


def build_land(surface, bottom, material):
    columns = columns_of(surface)
    depths = np.concatenate([np.arange(0, 1.5, 0.04), np.arange(1.5, 13, 0.1)])
    tops = np.array([surface.height(at, side) for _, at, side, _ in columns])
    x = np.repeat([[c[0]] for c in columns], len(depths), axis=1)
    depth = np.tile(depths, (len(columns), 1))
    z = np.maximum(tops[:, None] - depth, bottom - 0.5)
    tucked = np.array([x != at for x, at, _, _ in columns])
    build_sheet("Land", surface, x, z, depth, tucked, [c[3] for c in columns], material)


def crossings(rock, x):
    """The lowest and the highest place of a rock at x."""
    heights = []
    for (ax, az), (bx, bz) in zip(rock, [*rock[1:], rock[0]]):
        if min(ax, bx) <= x <= max(ax, bx):
            heights += [az, bz] if ax == bx else [az + (bz - az) * (x - ax) / (bx - ax)]
    return min(heights), max(heights)


def build_rock(surface, rock, material):
    left, right = min(x for x, _ in rock), max(x for x, _ in rock)
    xs = np.linspace(left, right, int((right - left) / 0.04))
    ends = np.array([crossings(rock, x) for x in xs])
    share = np.linspace(0, 1, 160)
    z = ends[:, 1:] + (ends[:, :1] - ends[:, 1:]) * share
    x = np.repeat(xs[:, None], len(share), axis=1)
    top = ends[:, 1:].max()
    # Turf grows on the flat top only, not down the steep sides.
    depth = np.where(ends[:, 1:] > top - 0.02, ends[:, 1:] - z, 9.0)
    build_sheet("Rock", surface, x, z, depth, np.zeros(len(xs)), [0] * len(xs), material)


def places_to_bury(surface, rng):
    """Places in the land, more of them near the top, and all over the rocks."""
    for _ in range(int((surface.right - surface.left) * 3.4)):
        x = rng.uniform(surface.left, surface.right)
        top = surface.height(x)
        if top is not None:
            yield x, top - 0.42 - rng.random() ** 1.6 * 2.6
    for rock in surface.rocks:
        left, right = min(x for x, _ in rock), max(x for x, _ in rock)
        for _ in range(int((right - left) * 9)):
            x = rng.uniform(left, right)
            yield x, rng.uniform(*crossings(rock, x))


def scatter_buried(surface, bottom, rng):
    stones = [clay("Pale stone", "#a59c86", "#7f8c84"), clay("Dark stone", "#5b6d6b", "#44565a")]
    for i, (x, z) in enumerate(places_to_bury(surface, rng)):
        size = rng.uniform(0.04, 0.17) * (1.5 if rng.random() < 0.12 else 1)
        if z < bottom + 1 or surface.depth(x, z) < size + 0.2:
            continue
        lump("Stone", (x, -0.02, z), (size * rng.uniform(1, 1.6), size * 0.8, size), rng.choice(stones), 0.3, seed=i)


def spiral(place, size, material):
    path, thickness = [], []
    for i in range(70):
        t = i / 69
        angle = t * 5.2 * math.pi
        r = size * (0.12 + 0.88 * t ** 1.3)
        path.append((place[0] + r * math.cos(angle), -0.08, place[1] + r * math.sin(angle)))
        thickness.append(size * (0.05 + 0.21 * t) * (1 + 0.12 * math.sin(i * 2.4)))
    tube("Shell", path, thickness, material)


def bone(place, angle, size, material):
    dx, dz = math.cos(angle) * size, math.sin(angle) * size
    x, z = place
    tube("Bone", [(x - dx, -0.1, z - dz), (x, -0.12, z), (x + dx, -0.1, z + dz)],
         [size * 0.17, size * 0.12, size * 0.17], material)
    for end in (-1, 1):
        for side in (-1, 1):
            lump("Knuckle", (x + end * dx - side * dz * 0.17, -0.12, z + end * dz + side * dx * 0.17),
                 (size * 0.21,) * 3, material, 0.05)


def bury_treasures(surface, rng):
    """Now and then the cut shows something old: shells, bones."""
    chalk = clay("Chalk", "#d8cda9", "#b9ae8e")
    x = surface.left + 5
    while x < surface.right - 2:
        z = surface.height(x) - rng.uniform(0.95, 1.5) if surface.is_calm(x, 0.8) else None
        if z is not None and surface.depth(x, z) > 0.8:
            if rng.random() < 0.55:
                spiral((x, z), rng.uniform(0.2, 0.32), chalk)
            else:
                bone((x, z), rng.uniform(-0.7, 0.7), rng.uniform(0.2, 0.3), chalk)
        x += rng.uniform(4.5, 7.5)


def grow_roots(surface, scenery, rng):
    bark = clay("Root", "#8a6d50", "#6b5442")
    for tree in (s for s in scenery if s["size"] > 3):
        for side in (-1, 1):
            x, z = tree["x"] + side * 0.08, surface.height(tree["x"]) - 0.12
            heading = side * rng.uniform(0.25, 0.8)
            path = [(x, 0.03, z)]
            for _ in range(9):
                heading += rng.uniform(-0.45, 0.45) - heading * 0.15
                x += math.sin(heading) * 0.15
                z -= math.cos(heading) * 0.15
                path.append((x, -0.05, z))
            if min(surface.distance(np.array([p[0] for p in path[2:]]), np.array([p[2] for p in path[2:]]))) > 0.12:
                tube("Root", path, [0.055 * (1 - i / 10.5) for i in range(10)], bark)


def grow_grass(surface, soil, rng):
    greens = [clay("Grass", dark, light) for dark, light in soil["blades"]]
    fields = ([], [])
    for start, end, height_at in surface.meadows():
        sow(fields, surface, start, end, height_at, rng)
    for field, green in zip(fields, greens):
        blades("Grass", field, green)


def sow(fields, surface, start, end, height_at, rng):
    x = start + 0.1
    while x < end - 0.1:
        tuft = rng.uniform(0.6, 1.3)
        for _ in range(rng.randint(5, 9)):
            at = x + rng.uniform(-0.07, 0.07)
            if any(abs(at - edge) < 0.05 for edge in surface.edges):
                continue
            y = rng.uniform(-0.03, 0.12)
            height = rng.uniform(0.05, 0.12) * tuft * (1.35 if y > 0.05 else 0.9)
            fields[rng.random() < 0.4].append(
                (at, y, height_at(at) - 0.03, height + 0.03, rng.uniform(-0.06, 0.07), 0.022))
        x += rng.uniform(0.07, 0.2)


def grow_flowers(surface, rng):
    petals = clay("Petal", "#f7efd6")
    heart = clay("Heart", "#e2b04a")
    x = surface.left + 1
    while x < surface.right:
        if surface.is_calm(x, 0.2):
            z = surface.height(x) + rng.uniform(0.03, 0.09)
            for i in range(5):
                angle = 2 * math.pi * i / 5
                lump("Petal", (x + 0.03 * math.cos(angle), -0.08, z + 0.03 * math.sin(angle)), (0.02, 0.01, 0.02),
                     petals, 0, 2)
            lump("Heart", (x, -0.09, z), (0.015,) * 3, heart, 0, 2)
        x += rng.choice([0.16, 0.22, 1.3, 2.4, 3.1])


def main():
    options = arguments()
    level = options["level"]
    picture = level["picture"]
    bottom = picture["top"] - picture["tileHeight"]
    rng = random.Random(level["number"])
    new_scene(samples=40, **light_of(level["region"]))
    surface = Surface(level)
    soil = REGIONS[level["region"]]
    earth = earth_material(bottom, soil)
    build_land(surface, bottom, earth)
    for rock in surface.rocks:
        build_rock(surface, rock, earth)
    scatter_buried(surface, bottom, rng)
    bury_treasures(surface, rng)
    grow_roots(surface, level["scenery"], rng)
    grow_grass(surface, soil, rng)
    grow_flowers(surface, rng)
    for tile in options.get("only") or range(picture["tiles"]):
        render(os.path.join(options["out"], f"ground-{tile}.webp"), picture["left"] + tile * picture["tileWidth"], bottom,
               picture["tileWidth"], picture["tileHeight"], PIXELS_PER_METRE)


main()
