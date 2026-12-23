"""What the blob meets: a berry to eat, a weigh-stone to lie on, a door of stone to open.

The page stretches the stones to the size the level gives them and lights the
sockets of the weigh-stone itself, as many as the level asks for.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from shapes import lump, tube  # noqa: E402
from studio import clay, make_pictures, mesh_object  # noqa: E402
from wild import WILD  # noqa: E402


def berry():
    skin = clay("Skin", "#4b3f97", "#6555b5", 3, roughness=0.32)
    lump("Berry", (0, 0, 0), (0.2, 0.2, 0.19), skin, 0.05, 4)
    crown = clay("Crown", "#352a6d")
    for i in range(6):
        angle = 2 * math.pi * i / 6
        lump("Tooth", (0.055 * math.cos(angle), -0.03 + 0.05 * math.sin(angle), 0.195), (0.03, 0.02, 0.035), crown, 0, 2)
    leaf = clay("Leaf", "#6d9a4e", "#8cb45f")
    tube("Stem", [(0, 0, 0.17), (0.02, 0, 0.25), (0.06, 0, 0.29)], [0.014, 0.012, 0.01], leaf)
    points = [(0.05, 0, 0.27), (0.12, -0.03, 0.33), (0.23, -0.02, 0.3), (0.14, -0.03, 0.24)]
    mesh_object("Blade", points, [(0, 1, 2, 3)], leaf, smooth=False)
    return -0.3, -0.25, 0.6, 0.6, 200


def slab(width, height, material, wobble=0.03):
    """A dressed stone: a box with worn edges and a face that is not quite flat."""
    rng = random.Random(width)
    profile = 26
    vertices, faces = [], []
    for ring in range(4):
        inset = [0.05, 0, 0, 0.09][ring] if ring < 3 else 0.09
        y = [0.3, 0.2, -0.12, -0.2][ring]
        for i in range(4 * profile):
            side, t = i // profile, (i % profile) / profile
            corner = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            (ax, az), (bx, bz) = corner[side], corner[(side + 1) % 4]
            x, z = ax + (bx - ax) * t, az + (bz - az) * t
            worn = 1 - 0.035 * abs(x * z) ** 8 + rng.uniform(-wobble, 0) * 0.4
            vertices.append((x * worn * (width / 2 - inset), y, z * worn * (height / 2 - inset)))
    count = 4 * profile
    for ring in range(3):
        faces += [(ring * count + i, ring * count + (i + 1) % count, (ring + 1) * count + (i + 1) % count, (ring + 1) * count + i)
                  for i in range(count)]
    faces.append(tuple(3 * count + i for i in range(count)))
    return mesh_object("Slab", vertices, faces, material, smooth=False)


def door():
    stone = clay("Stone", "#8fa09a", "#73877f", 3)
    slab(1.0, 3.4, stone)
    groove = clay("Groove", "#4d6460")
    path = []
    for i in range(90):
        t = i / 89
        angle = t * 5 * math.pi
        path.append((0.33 * t * math.cos(angle), -0.2, 0.45 + 0.33 * t * math.sin(angle)))
    tube("Spiral", path, [0.028] * len(path), groove)
    for z in (-0.35, -0.7, -1.05):
        tube("Line", [(-0.3, -0.2, z), (0, -0.2, z + 0.08), (0.3, -0.2, z)], [0.024] * 3, groove)
    moss = clay("Moss", "#6b8f55", "#86a866")
    rng = random.Random(3)
    for _ in range(26):
        lump("Moss", (rng.uniform(-0.48, 0.48), -0.17, 1.66 - abs(rng.gauss(0, 0.13))), (0.09, 0.06, 0.05), moss, 0.3, 2, rng.random())
    return -0.5, -1.7, 1.0, 3.4, 130


def weigh_stone():
    slab(3.0, 0.62, clay("Stone", "#a3b0a4", "#84968c", 3))
    return -1.5, -0.31, 3.0, 0.62, 130


THINGS = {"berry": berry, "door": door, "weigh-stone": weigh_stone, **WILD}


make_pictures(THINGS)
