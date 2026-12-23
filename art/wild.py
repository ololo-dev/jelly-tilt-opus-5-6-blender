"""What stands in the way or helps along: a clump of bramble, the post of a drum, a mouth of wind."""
import math
import random

from shapes import lump, tube, turned
from studio import clay, mesh_object


def thorn(place, direction, size, material):
    """A flat cone that sits on a cane and points away from it."""
    x, y, z = place
    dx, dz = direction
    vertices, faces = [], []
    for i in range(6):
        angle = 2 * math.pi * i / 6
        side, depth = math.cos(angle) * size * 0.26, math.sin(angle) * size * 0.26
        vertices.append((x - dz * side, y + depth, z + dx * side))
    vertices.append((x + dx * size, y - 0.01, z + dz * size))
    faces = [(i, (i + 1) % 6, 6) for i in range(6)]
    mesh_object("Thorn", vertices, faces, material, smooth=False)


def bramble():
    """Canes that arch up and over one another, dark wine, every thorn pale: it reads as sharp from afar."""
    cane = clay("Cane", "#6d2a4f", "#8c3a5a", 5, roughness=0.6)
    dark = clay("Dark cane", "#4a2040", "#5d2a4c", 5)
    pale = clay("Thorn", "#ffe9d2", "#ffd9c0", 5, roughness=0.5)
    leaf = clay("Leaf", "#8a4a58", "#a3605f", 5)
    rng = random.Random(11)
    for layer in range(15):
        behind = layer < 6
        start = rng.uniform(-0.72, 0.72)
        reach = rng.choice((-1, 1)) * rng.uniform(0.3, 0.62)
        end = max(-0.78, min(0.78, start + reach))
        top = rng.uniform(0.62, 0.93)
        y = 0.25 if behind else -0.02 * layer
        path = []
        for i in range(17):
            t = i / 16
            path.append((start + (end - start) * t + 0.03 * math.sin(9 * t + layer), y, top * math.sin(math.pi * (0.04 + 0.86 * t)) - 0.03))
        tube("Cane", path, [0.036 - 0.018 * i / 16 for i in range(17)], dark if behind else cane)
        for i in range(2, 16, 2):
            (ax, _, az), (bx, _, bz) = path[i - 1], path[i + 1 if i < 16 else i]
            size = math.hypot(bx - ax, bz - az) or 1
            side = 1 if i % 4 == 0 else -1
            normal = (-(bz - az) / size * side, (bx - ax) / size * side)
            thorn((path[i][0], y - 0.02, path[i][2]), normal, rng.uniform(0.085, 0.125), pale)
        if layer % 3 == 0:
            tip = path[-3]
            lump("Leaf", (tip[0], y - 0.03, tip[2]), (0.07, 0.02, 0.045), leaf, 0.2, 2, layer)
    return -0.85, 0.0, 1.7, 1.0, 220


def drum_post():
    """A turned post, bound with cord, to which the skin is tied."""
    wood = clay("Wood", "#7a5238", "#95694a", 6)
    turned("Post", [(0.0, 0.33), (0.1, 0.32), (0.16, 0.26), (0.17, 0.2), (0.12, 0.13), (0.15, 0.08), (0.15, -0.36), (0.1, -0.46), (0, -0.5)], wood)
    cord = clay("Cord", "#8a3f5c", "#a5506e", 6)
    for z in (-0.02, 0.03, -0.07):
        ring = [(0.165 * math.cos(a), 0.165 * math.sin(a), z + 0.008 * math.sin(3 * a)) for a in [i * math.pi / 12 for i in range(25)]]
        tube("Cord", ring, [0.026] * 25, cord)
    return -0.3, -0.54, 0.6, 0.9, 220


def vent():
    """A ring of worn stones around a dark mouth, seen a little from above."""
    stone = clay("Stone", "#93a69f", "#728780", 3)
    dark = clay("Mouth", "#0d2624", roughness=1.0)
    lump("Mouth", (0, 0.0, 0.05), (0.52, 0.1, 0.11), dark, 0.0, 4)
    rng = random.Random(5)
    for i in range(18):
        angle = 2 * math.pi * i / 18
        x, z = 0.6 * math.cos(angle), 0.04 + 0.16 * math.sin(angle)
        size = rng.uniform(0.1, 0.15)
        lump("Stone", (x, -0.12 * math.sin(angle) * -1 - 0.1, z), (size * 1.15, size, size * 0.8), stone, 0.25, 3, i)
    moss = clay("Moss", "#6b8f55", "#86a866")
    for i in range(9):
        x = rng.uniform(-0.68, 0.68)
        lump("Moss", (x, -0.25, -0.13 + 0.05 * abs(x)), (0.09, 0.05, 0.045), moss, 0.3, 2, i)
    return -0.8, -0.38, 1.6, 0.8, 180


WILD = {"bramble": bramble, "drum-post": drum_post, "vent": vent}
