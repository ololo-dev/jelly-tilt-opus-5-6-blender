"""What grows behind the blob. Muted and misty, so that the blob stays the loud one.

Each prop is a function that builds it with its foot at the origin and gives the
size of its picture, (width, height), in metres.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from regions import light_of  # noqa: E402
from shapes import blades, lump, tube, turned  # noqa: E402
from studio import arguments, clay, mesh_object, new_scene, render  # noqa: E402

BARK = ("#9a8468", "#7c6a57")


def heap(place, size, squash, leaves, count, leaf, seed, rng):
    """A mass of leaves: one big lump, and small ones all over the side one sees."""
    x, y, z = place
    lump("Heap", place, (size, size * 0.8, size * squash), leaves[int(seed) % 2], 0.3, 4, seed=seed)
    for _ in range(count):
        angle, tip = rng.uniform(0, 2 * math.pi), math.sqrt(rng.uniform(0, 1.05))
        reach = min(1, tip)
        spot = (x + size * tip * math.cos(angle), y - size * 0.8 * math.sqrt(1 - reach * reach),
                z + size * squash * tip * math.sin(angle))
        r = leaf * rng.uniform(0.7, 1.3)
        lump("Leaf", spot, (r * 1.25, r * 0.6, r * 0.75), leaves[rng.random() < 0.4], 0.25, 2, seed=rng.random())


def pine(rng):
    """A stack of frilled skirts, each leaning a little its own way."""
    tube("Trunk", [(0, 0, -0.1), (0.03, 0, 0.6), (0, 0, 3.6)], [0.13, 0.1, 0.03], clay("Bark", *BARK))
    needles = [clay("Needles", "#6f9a80", "#86ad8a", 2.5), clay("Shade needles", "#5c8975", "#73a084", 2.5)]
    floors = 7
    for i in range(floors):
        t = i / (floors - 1)
        radius = 1.02 * (1 - t) ** 0.85 + 0.17
        base = 0.62 + 3.35 * t ** 0.92
        rise = 0.95 - 0.25 * t
        skirt = turned("Skirt", [(radius * 0.55, 0.12), (radius, 0), (radius * 0.86, 0.12), (radius * 0.45, rise * 0.55),
                                 (0.02, rise)], needles[i % 2], waves=0.07, count=9)
        skirt.location = (rng.uniform(-0.05, 0.05), 0, base)
        skirt.rotation_euler = (0.1, rng.uniform(-0.06, 0.06), rng.uniform(0, 6))
    return 2.6, 5.0


def round_tree(rng):
    """A crooked trunk under heaps of leaves."""
    bark = clay("Bark", *BARK)
    tube("Trunk", [(0, 0, -0.1), (0.06, 0, 0.7), (-0.05, 0, 1.4), (0.05, 0, 2.6)], [0.17, 0.12, 0.1, 0.05], bark)
    tube("Bough", [(-0.02, 0, 1.25), (0.4, -0.05, 1.8), (0.75, 0, 2.3)], [0.08, 0.06, 0.03], bark)
    leaves = [clay("Leaves", "#98b78c", "#afc79a", 3), clay("Shade leaves", "#7ba184", "#90b28c", 3)]
    heaps = [(0, 0, 2.95, 0.95), (-0.72, 0.1, 2.35, 0.68), (0.78, 0.05, 2.5, 0.7), (0.32, -0.3, 2.2, 0.55),
             (-0.35, -0.3, 2.6, 0.62), (0.45, -0.25, 3.05, 0.6)]
    for i, (x, y, z, size) in enumerate(heaps):
        heap((x, y, z), size, 0.82, leaves, 120, 0.1, i, rng)
    return 3.4, 4.0


def bush(rng):
    leaves = [clay("Leaves", "#86ab7c", "#a3c08a", 4), clay("Shade leaves", "#6d9674", "#84a97f", 4)]
    for i, (x, z, size) in enumerate([(-0.42, 0.28, 0.36), (0.4, 0.3, 0.38), (0, 0.45, 0.45)]):
        heap((x, 0, z), size, 0.95, leaves, 90, 0.055, i, rng)
    berry = clay("Berry", "#e9e2cf")
    for _ in range(9):
        lump("Berry", (rng.uniform(-0.55, 0.55), -0.42, rng.uniform(0.15, 0.7)), (0.03,) * 3, berry, 0, 2)
    return 1.8, 1.0


def fern(rng, green=("#7ba47a", "#9abb86")):
    """Fronds that curl over, with leaflets along both sides."""
    green = clay("Fern", *green)
    vertices, faces = [], []
    for i in range(7):
        side = (i - 3) / 3
        length = 1.05 - 0.22 * abs(side)
        path = []
        for step in range(15):
            t = step / 14
            path.append((side * length * 0.85 * t ** 1.2, (i % 3) * 0.05, length * (t - 0.55 * abs(side) * t ** 2.4)))
        tube("Stem", path, [0.016 * (1 - 0.7 * step / 14) for step in range(15)], green)
        for step in range(2, 15):
            (x0, y, z0), (x1, _, z1) = path[step - 1], path[step]
            dx, dz = x1 - x0, z1 - z0
            size = math.hypot(dx, dz)
            leaflet = 0.2 * math.sin(math.pi * min(1, step / 14 + 0.12)) + 0.03
            for flank in (-1, 1):
                tip = (x1 + (dx * 0.7 - flank * dz) / size * leaflet, y - 0.03, z1 + (dz * 0.7 + flank * dx) / size * leaflet)
                start = len(vertices)
                vertices += [(x0, y, z0), tip, (x1 + dx * 0.15, y, z1 + dz * 0.15)]
                faces.append((start, start + 1, start + 2))
    mesh_object("Leaflets", vertices, faces, green, smooth=False)
    return 2.1, 1.0


def mushrooms(rng):
    stem = clay("Stem", "#ece3cd", "#d9cdb2")
    cap = clay("Cap", "#a7a0b8", "#8f8aa8", 5, roughness=0.55)
    spot = clay("Spot", "#efe9da")
    for x, y, height, size, lean in [(-0.05, 0, 0.62, 0.3, 0.04), (0.36, -0.1, 0.36, 0.2, 0.05), (-0.42, -0.1, 0.27, 0.16, -0.05)]:
        tube("Stem", [(x, y, -0.05), (x + lean * 0.3, y, height * 0.5), (x + lean, y, height)],
             [size * 0.3, size * 0.22, size * 0.2], stem)
        profile = [(size * 0.25, -0.02), (size * 0.98, -0.05), (size * 1.02, 0), (size * 0.92, size * 0.3),
                   (size * 0.62, size * 0.62), (size * 0.25, size * 0.8), (0.001, size * 0.84)]
        turned("Cap", profile, cap, (x + lean, y, height))
        for angle, up in [(-2.3, 0.3), (-1.4, 0.42), (-0.7, 0.24), (-1.8, 0.64)]:
            reach = size * math.sqrt(max(0, 1 - (up / 0.86) ** 2))
            place = (x + lean + reach * math.cos(angle), y + reach * math.sin(angle) * 0.98, height + size * up)
            lump("Spot", place, (size * 0.12, size * 0.07, size * 0.1), spot, 0.1, 2)
    grass = clay("Grass", "#7f9f6a", "#94b178")
    blades("Tuft", [(rng.uniform(-0.6, 0.6), -0.2, -0.05, rng.uniform(0.12, 0.26), rng.uniform(-0.08, 0.08), 0.025)
                    for _ in range(46)], grass)
    return 1.4, 1.0


def parasol(rng):
    """A tall bare trunk that the wind has bent, with flat cushions of needles on top."""
    bark = clay("Bark", "#a08668", "#85694f")
    tube("Trunk", [(-0.35, 0, -0.1), (-0.25, 0, 0.9), (0.0, 0, 2.0), (0.35, 0, 3.1), (0.5, 0, 3.7)], [0.15, 0.12, 0.09, 0.07, 0.05], bark)
    tube("Bough", [(0.05, 0, 2.1), (-0.4, 0, 2.7), (-0.8, 0, 3.0)], [0.06, 0.05, 0.03], bark)
    needles = [clay("Needles", "#8fa982", "#a8bb8e", 3), clay("Shade needles", "#77967a", "#8aa583", 3)]
    for i, (x, z, size) in enumerate([(0.55, 3.75, 0.95), (1.05, 3.45, 0.6), (-0.8, 3.15, 0.62), (0.1, 3.4, 0.6)]):
        heap((x, 0.05 * i, z), size, 0.36, needles, 130, 0.075, i, rng)
    return 3.8, 4.4


def willow(rng):
    """Strands that hang from a low crown almost to the ground."""
    bark = clay("Bark", "#a3927a", "#8a7a66")
    tube("Trunk", [(0, 0, -0.1), (0.08, 0, 0.9), (0, 0, 2.2)], [0.16, 0.12, 0.08], bark)
    leaves = [clay("Leaves", "#b9c490", "#ced3a4", 3), clay("Shade leaves", "#9cb088", "#b0be94", 3)]
    heap((0, 0.1, 2.75), 0.95, 0.72, leaves, 110, 0.09, 1, rng)
    for i in range(46):
        side = rng.uniform(-1, 1)
        top = 3.2 - 0.9 * abs(side)
        length = rng.uniform(1.1, 2.0) * (1 - 0.15 * abs(side))
        path = [(side * (1 + 0.42 * math.sin(math.pi * t / 2)), -0.3 - 0.01 * i, top - length * t ** 1.4) for t in (j / 8 for j in range(9))]
        tube("Strand", path, [0.045 * (1 - 0.6 * j / 8) for j in range(9)], leaves[i % 2])
        for j in range(2, 9):
            x, y, z = path[j]
            lump("Leaf", (x, y - 0.02, z), (0.055, 0.03, 0.09), leaves[(i + j) % 2], 0.2, 2, j)
    return 3.4, 4.0


def marram(rng):
    """A dune's hair: long dry blades that all lean a little."""
    pale, green = clay("Pale", "#d3c98c", "#e3daa4"), clay("Green", "#a3ab6c", "#bcbf80")
    for i, material in enumerate((green, pale)):
        blades("Blades", [(rng.uniform(-0.3, 0.3), -0.1 * i + rng.uniform(-0.05, 0.05), -0.05, rng.uniform(0.45, 0.95),
                           rng.uniform(-0.45, 0.55), 0.035) for _ in range(60)], material)
    return 1.8, 1.0


def driftwood(rng):
    wood = clay("Drift", "#cbbda6", "#a99a86", 5)
    tube("Log", [(-0.85, 0, 0.12), (-0.3, 0, 0.17), (0.35, 0, 0.2), (0.85, 0, 0.34)], [0.13, 0.17, 0.14, 0.07], wood)
    tube("Limb", [(0.05, -0.05, 0.2), (0.1, -0.08, 0.5), (0.32, -0.05, 0.78)], [0.08, 0.055, 0.03], wood)
    tube("Stub", [(-0.4, -0.05, 0.2), (-0.55, -0.08, 0.46)], [0.07, 0.04], wood)
    sprigs = clay("Sprigs", "#a9b07a", "#c2c48c")
    blades("Tuft", [(rng.uniform(-0.8, 0.75), -0.2, -0.05, rng.uniform(0.12, 0.3), rng.uniform(-0.1, 0.1), 0.025) for _ in range(44)], sprigs)
    return 2.2, 1.0


def birch(rng):
    """Two pale trunks with dark marks, and leaves so thin that the sky shows."""
    bark, mark = clay("Bark", "#e6e2e4", "#cfcad4"), clay("Mark", "#6a6478")
    trunks = [[(0.15, 0, -0.1), (0.1, 0, 1.3), (0.25, 0, 2.7), (0.2, 0, 4.2)], [(-0.1, 0.1, -0.1), (-0.3, 0.1, 1.2), (-0.45, 0.1, 2.6), (-0.7, 0.1, 3.5)]]
    for path in trunks:
        tube("Trunk", path, [0.095, 0.08, 0.055, 0.02], bark)
        for _ in range(9):
            t = rng.uniform(0.2, 2.2)
            (x0, y, z0), (x1, _, z1) = path[int(t)], path[int(t) + 1]
            part = t - int(t)
            lump("Mark", (x0 + (x1 - x0) * part + rng.uniform(-0.03, 0.03), y - 0.08, z0 + (z1 - z0) * part), (0.045, 0.02, 0.014), mark, 0.2, 2)
    leaves = [clay("Leaves", "#a3b8b4", "#bccbc0", 3), clay("Shade leaves", "#8ba3ab", "#a0b4b6", 3)]
    for i in range(420):
        t = rng.random()
        x = -0.15 + rng.gauss(0, 0.62) * (1.1 - 0.6 * t)
        lump("Leaf", (x, rng.uniform(-0.4, 0.3), 1.9 + 2.5 * t), (0.085, 0.03, 0.06), leaves[i % 2], 0.25, 2, i)
    return 3.2, 4.8


def standing_stone(rng):
    """Someone set it up, someone carved a round into it, and the moss came."""
    stone = clay("Stone", "#c2c0b4", "#a3a298", 1.6)
    body = lump("Stone", (0, 0, 1.0), (0.52, 0.34, 1.35), stone, 0.24, 5, 3)
    body.rotation_euler = (0, 0.05, 0)
    groove = clay("Groove", "#77738c")
    path = []
    for i in range(50):
        t = i / 49
        path.append((0.02 + 0.27 * t * math.cos(5 * math.pi * t), -0.36 + 0.06 * t, 1.45 + 0.27 * t * math.sin(5 * math.pi * t)))
    tube("Round", path, [0.018] * 50, groove)
    moss = clay("Moss", "#8aa998", "#a5bfa8")
    for i in range(26):
        lump("Moss", (rng.uniform(-0.4, 0.4), -0.2, rng.choice((rng.uniform(0, 0.3), rng.uniform(2.1, 2.3)))), (0.12, 0.08, 0.05), moss, 0.3, 2, i)
    return 1.8, 2.6


def heather(rng):
    """A cushion of small dusty spikes."""
    green = [clay("Green", "#7b9a8c", "#8fab98", 4), clay("Shade", "#6c8a84", "#7f9b90", 4)]
    for i, (x, z, size) in enumerate([(-0.4, 0.18, 0.34), (0.42, 0.2, 0.36), (0, 0.28, 0.42)]):
        heap((x, 0, z), size, 0.8, green, 60, 0.05, i, rng)
    bloom = [clay("Bloom", "#b795b4", "#cdb0c6"), clay("Shade bloom", "#a383a8", "#b999b8")]
    for i in range(70):
        x = rng.uniform(-0.72, 0.72)
        foot = 0.55 * math.sqrt(max(0, 1 - (x / 0.85) ** 2)) * rng.uniform(0.4, 1)
        lean = x * 0.12
        for j in range(5):
            lump("Bell", (x + lean * j / 4, -0.42, foot + 0.05 * j), (0.035 * (1 - j / 8),) * 3, bloom[i % 2], 0.1, 2)
    return 1.8, 1.0


def cypress(rng):
    """A tall narrow flame of dull green."""
    tube("Trunk", [(0, 0, -0.1), (0, 0, 0.7)], [0.1, 0.08], clay("Bark", *BARK))
    leaves = [clay("Leaves", "#8e9a72", "#a5ab80", 3), clay("Shade leaves", "#77876a", "#8b9875", 3)]
    lump("Heart", (0, 0, 2.4), (0.48, 0.45, 2.05), leaves[1], 0.12, 5, 2)
    for i in range(520):
        t = rng.random()
        wide = 0.5 * math.sin(math.pi * min(0.98, 0.08 + 0.9 * t)) ** 0.75
        angle = rng.uniform(-math.pi, 0)
        lump("Leaf", (wide * math.cos(angle), wide * math.sin(angle), 0.4 + 4.1 * t), (0.06, 0.045, 0.13), leaves[rng.random() < 0.4], 0.2, 2, i)
    return 1.6, 5.0


def gold_tree(rng):
    """A round tree whose leaves have turned: straw and rose, never as loud as the blob."""
    bark = clay("Bark", "#8c7064", "#735a52")
    tube("Trunk", [(0, 0, -0.1), (-0.08, 0, 0.8), (0.1, 0, 1.6), (0, 0, 2.6)], [0.17, 0.12, 0.09, 0.05], bark)
    tube("Bough", [(0.05, 0, 1.3), (-0.4, -0.05, 1.9), (-0.85, 0, 2.3)], [0.07, 0.05, 0.03], bark)
    leaves = [clay("Leaves", "#d8bf7f", "#e6d197", 3), clay("Shade leaves", "#c4a375", "#d3b684", 3)]
    for i, (x, z, size) in enumerate([(0.1, 3.0, 0.85), (-0.8, 2.45, 0.62), (0.8, 2.6, 0.66), (-0.3, 2.5, 0.6)]):
        heap((x, -0.08 * i, z), size, 0.66, leaves, 125, 0.09, i, rng)
    return 3.4, 4.0


def sage(rng):
    leaves = [clay("Leaves", "#aeb196", "#c3c4a8", 4), clay("Shade leaves", "#979c86", "#aaad94", 4)]
    for i, (x, z, size) in enumerate([(-0.36, 0.24, 0.34), (0.38, 0.28, 0.36), (0, 0.42, 0.42)]):
        heap((x, 0, z), size, 0.85, leaves, 100, 0.05, i, rng)
    return 1.8, 1.0


def stack(rng):
    """Flat stones that lie on each other, as the weather left them."""
    stone = [clay("Stone", "#c9a690", "#b28b78", 3), clay("Band", "#a67c6d", "#936a5f", 3)]
    top = 0.0
    for i, wide in enumerate([0.55, 0.42, 0.46, 0.27, 0.17]):
        tall = 0.085 + 0.02 * (i % 2)
        lump("Slab", (rng.uniform(-0.05, 0.05), 0, top + tall), (wide, wide * 0.7, tall), stone[i % 2], 0.22, 3, i)
        top += tall * 1.8
    dry = clay("Dry grass", "#cfae6c", "#e0c585")
    blades("Tuft", [(rng.uniform(-0.6, 0.6), -0.3, -0.05, rng.uniform(0.12, 0.28), rng.uniform(-0.1, 0.1), 0.025) for _ in range(40)], dry)
    return 1.4, 1.0


def bracken(rng):
    return fern(rng, ("#a39a86", "#bfae90"))


# What grows where, and how tall its picture is in pixels.
PROPS = {
    "pine": (pine, "meadow", 520), "round-tree": (round_tree, "meadow", 460), "bush": (bush, "meadow", 224),
    "fern": (fern, "meadow", 224), "mushrooms": (mushrooms, "meadow", 224),
    "parasol": (parasol, "banks", 480), "willow": (willow, "banks", 460), "marram": (marram, "banks", 224),
    "driftwood": (driftwood, "banks", 224),
    "birch": (birch, "heath", 520), "standing-stone": (standing_stone, "heath", 330), "heather": (heather, "heath", 224),
    "bracken": (bracken, "heath", 224),
    "cypress": (cypress, "ridge", 520), "gold-tree": (gold_tree, "ridge", 460), "sage": (sage, "ridge", 224),
    "stack": (stack, "ridge", 224),
}


def main():
    options = arguments()
    for name in options.get("only") or PROPS:
        build, region, pixels = PROPS[name]
        new_scene(samples=48, **light_of(region))
        width, height = build(random.Random(name))
        sunk = height * 0.03  # the page sets the foot this much into the ground
        render(os.path.join(options["out"], f"{name}.webp"), -width / 2, -sunk, width, height, pixels / height)


if __name__ == "__main__":
    main()
