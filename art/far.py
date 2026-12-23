"""Two far layers in the mist for each region, made to repeat: what leaves on the right comes in on the left."""
import math
import os
import random
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from regions import light_of  # noqa: E402
from shapes import lump, turned  # noqa: E402
from studio import Nodes, arguments, mesh_object, new_scene, render, rgb  # noqa: E402

PERIOD = 32
PIXELS_PER_METRE = 56


def misty(name, color, second, mist, share, low, high):
    """A lit surface that the mist takes more and more of towards the bottom."""
    n = Nodes(name)
    height = n.node("ShaderNodeSeparateXYZ", {0: n.place()}, output="Z")
    tone = n.mix(n.ramp(n.noise(0.7), 0.35, 0.65), rgb(color), rgb(second))
    lit = n.surface(tone, 0.95, bump=n.noise(2.2), strength=0.25)
    taken = n.node("ShaderNodeMapRange", {"Value": height, "From Min": low, "From Max": high, "To Min": 1.0, "To Max": share},
                   interpolation_type="SMOOTHSTEP")
    return n.finish(n.fade(taken, lit, rgb(mist)))


class Ridge:
    """A line of hills from waves that all fit the period."""

    def __init__(self, base, waves):
        self.base = base
        self.waves = waves

    def height(self, x):
        return self.base + sum(size * math.sin(2 * math.pi * count * x / PERIOD + shift) for count, size, shift in self.waves)

    def build(self, y, material):
        xs = np.arange(-2, PERIOD + 2.01, 0.1)
        rows = 26
        vertices = []
        for x in xs:
            top = self.height(x)
            for r in range(rows):
                t = r / (rows - 1)
                vertices.append((x, y - 7 * t ** 1.6 + 0.4 * math.sin(x * 0.7 + r) * t, top - 9 * t ** 2.1))
        faces = [(c * rows + r, c * rows + r + 1, (c + 1) * rows + r + 1, (c + 1) * rows + r)
                 for c in range(len(xs) - 1) for r in range(rows - 1)]
        mesh_object("Ridge", vertices, faces, material)


def repeated(x, reach):
    """The same thing again on the other side when it crosses the edge."""
    return [x + shift for shift in (-PERIOD, 0, PERIOD) if -reach < x + shift < PERIOD + reach]


def small_pine(x, y, z, size, material):
    for floor in range(4):
        t = floor / 4
        r = size * 0.27 * (1 - t * 0.8)
        turned("Skirt", [(r, 0), (r * 0.5, size * 0.2), (0.005, size * 0.42)], material, (x, y, z + size * (0.12 + 0.6 * t)), 12)


def round_crown(x, y, z, size, material):
    lump("Crown", (x, y, z + size * 0.62), (size * 0.3, size * 0.25, size * 0.36), material, 0.25, 3, x)
    turned("Trunk", [(size * 0.03, 0), (size * 0.02, size * 0.5)], material, (x, y, z), 6)


def flat_crown(x, y, z, size, material):
    lump("Crown", (x + size * 0.08, y, z + size * 0.86), (size * 0.44, size * 0.3, size * 0.13), material, 0.2, 3, x)
    turned("Trunk", [(size * 0.035, 0), (size * 0.025, size * 0.85)], material, (x, y, z), 6)


def spire(x, y, z, size, material):
    lump("Spire", (x, y, z + size * 0.6), (size * 0.12, size * 0.12, size * 0.62), material, 0.12, 3, x)


def cairn(x, y, z, size, material, seed):
    """Stones that somebody very big has balanced on each other."""
    rng = random.Random(seed)
    top = z - size * 0.12
    for i, share in enumerate([1.0, 0.78, 0.86, 0.5, 0.3]):
        wide, tall = size * 0.36 * share, size * 0.17 * (0.7 + 0.5 * share)
        lump("Boulder", (x + rng.uniform(-0.09, 0.09) * size, y, top + tall * 0.85), (wide, wide * 0.8, tall), material, 0.28, seed=seed + i)
        top += tall * 1.72


def sail(x, y, z, size, material, seed):
    """A dune that the wind has drawn up to a crest, steep on one side."""
    for i in range(3):
        lump("Dune", (x + size * (0.55 * i - 0.5), y + 0.3 * i, z), (size * (1.1 - 0.2 * i), size * 0.5, size * (0.62 - 0.16 * i)), material, 0.12, 4, seed + i)


def ring_of_stones(x, y, z, size, material, seed):
    """Tall stones in a round, some of them fallen."""
    rng = random.Random(seed)
    for i in range(7):
        tall = size * rng.uniform(0.28, 0.5) * (0.45 if i == 4 else 1)
        lump("Menhir", (x + size * (i - 3) * 0.27, y + 0.4 * math.sin(i * 2.1), z + tall * 0.7), (size * 0.075, size * 0.07, tall), material, 0.2, 3, seed + i)


def table_mountain(x, y, z, size, material, seed):
    """Steps of rock with a flat top."""
    for i, (wide, tall) in enumerate([(1.0, 0.7), (0.72, 1.25), (0.42, 1.75)]):
        profile = [(size * wide * 0.72, -1), (size * wide * 0.56, size * (tall - 0.24)), (size * wide * 0.53, size * tall),
                   (size * wide * 0.46, size * (tall + 0.05)), (0.001, size * (tall + 0.06))]
        turned("Table", profile, material, (x + size * 0.2 * i, y, z), 30, waves=0.05, count=5 + seed % 3)


# For each region its mists, hills and trees: the back and the front of the far layer, then of the near one.
LOOKS = {
    "meadow": {"far": ("#bdd6cd", ("#b9d5d2", "#c3dcd6"), ("#9cc4ba", "#aecfc0"), ("#b3c9c0", "#a0bab2")), "mark": cairn,
               "near": ("#8fb6ab", ("#8fb79d", "#a4c5a4"), ("#77a68c", "#8db795"), ("#6e9f8a", "#7fae93")), "tree": small_pine},
    "banks": {"far": ("#dfe0c8", ("#cfe0d8", "#dbe6da"), ("#e0dcbc", "#ebe4c6"), ("#e9dfba", "#ddd2aa")), "mark": sail,
              "near": ("#c0c29b", ("#cfcb9f", "#dcd5ab"), ("#b2b98d", "#c3c598"), ("#93a986", "#a5b591")), "tree": flat_crown},
    "heath": {"far": ("#c3bfd6", ("#c4c2de", "#d0cbe2"), ("#a9a7ca", "#b8b2d0"), ("#9d9abd", "#8d8bb0")), "mark": ring_of_stones,
              "near": ("#9793b4", ("#a3a3c4", "#aea9c6"), ("#8788a8", "#9a92b0"), ("#7c8aa3", "#8b97ad")), "tree": round_crown},
    "ridge": {"far": ("#e8c8b8", ("#edd2c6", "#f1dccb"), ("#dfb5a4", "#e7c2ac"), ("#d9ab9c", "#cf9c90")), "mark": table_mountain,
              "near": ("#c09a8c", ("#cba392", "#d5b09a"), ("#b18779", "#bf9681"), ("#8f8a70", "#9f967a")), "tree": spire},
}
# The waves of the hills: count in a period, height, shift.
WAVES = {
    "meadow": ([(2, 0.9, 0.6), (3, 0.7, 2.1), (7, 0.28, 0.3), (13, 0.1, 1.0)], [(1, 0.5, 4.0), (3, 0.65, 0.2), (5, 0.35, 1.7), (11, 0.08, 0)]),
    "banks": ([(1, 0.5, 0.2), (2, 0.35, 2.0)], [(1, 0.35, 3.0), (2, 0.5, 1.2), (5, 0.12, 0.4)]),
    "heath": ([(1, 1.0, 1.4), (2, 0.6, 0.2)], [(1, 0.7, 5.0), (3, 0.35, 1.0)]),
    "ridge": ([(2, 0.5, 0.6), (5, 0.3, 2.1), (9, 0.2, 0.3)], [(2, 0.45, 4.0), (6, 0.3, 0.2), (11, 0.12, 1.7)]),
}


def far_layer(region, rng):
    mist, rear, fore, marks = LOOKS[region]["far"]
    back, front = misty("Back", *rear, mist, 0.55, 2.4, 7.5), misty("Front", *fore, mist, 0.35, 1.0, 5.2)
    behind, before = WAVES[region]
    Ridge(6.0, behind).build(12, back)
    hills = Ridge(3.9, before)
    hills.build(4, front)
    material = misty("Marks", *marks, mist, 0.5, 1.0, 5.2)
    for i, (place, size) in enumerate([(5.2, 2.3), (15.8, 1.6), (25.4, 2.8)]):
        for x in repeated(place, 5):
            LOOKS[region]["mark"](x, 3.4, hills.height(place), size, material, i * 7)
    return 9.6


def near_layer(region, rng):
    mist, behind, before, leaves = LOOKS[region]["near"]
    back, front = misty("Back", *behind, mist, 0.42, 1.2, 5.4), misty("Front", *before, mist, 0.22, 0.4, 4.0)
    trees = misty("Trees", *leaves, mist, 0.3, 0.6, 4.6)
    rear = Ridge(4.3, [(2, 0.55, 2.4), (3, 0.5, 0.3), (7, 0.16, 1.1)])
    fore = Ridge(2.9, [(1, 0.35, 1.0), (4, 0.45, 0.9), (6, 0.2, 2.2)])
    rear.build(9, back)
    fore.build(2, front)
    for ridge, y, count, size in ((rear, 8.4, 34, 1.15), (fore, 1.4, 26, 1.5)):
        for _ in range(count):
            # In groves, with open ground between them.
            place = (rng.choice([3, 9.5, 14, 21, 27.5]) + y + rng.gauss(0, 1.1)) % PERIOD
            tall = size * rng.uniform(0.65, 1.2)
            for x in repeated(place, 1):
                LOOKS[region]["tree"](x, y, ridge.height(place) - 0.12, tall, trees)
    return 7.2


LAYERS = {"far": far_layer, "near": near_layer}


def main():
    options = arguments()
    for region in LOOKS:
        for name, build in LAYERS.items():
            if f"{name}-{region}" not in (options.get("only") or [f"{name}-{region}"]):
                continue
            new_scene(samples=40, **light_of(region))
            height = build(region, random.Random(name))
            render(os.path.join(options["out"], f"{name}-{region}.webp"), 0, 0, PERIOD, height, PIXELS_PER_METRE)


main()
