"""The heads of what grows by the way: the page draws the stems, which bend, and hangs these on them.

Each has the end of its stem at the origin and grows up from there, or hangs down.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from shapes import lump, tube, turned  # noqa: E402
from studio import clay, make_pictures  # noqa: E402


def petals(count, reach, size, material, height=0.0, squash=0.75, depth=-0.03):
    """A round of petals seen a little from above."""
    for i in range(count):
        angle = 2 * math.pi * (i + 0.25) / count
        x, z = math.cos(angle) * reach, math.sin(angle) * reach * squash
        petal = lump("Petal", (x, depth * math.sin(angle), height + z), (size, size * 0.3, size * 0.42), material, 0.08, 3, i)
        turn = math.atan2(z, x)
        for v in petal.data.vertices:
            dx, dz = v.co.x - x, v.co.z - height - z
            v.co.x = x + dx * math.cos(turn) - dz * math.sin(turn)
            v.co.z = height + z + dx * math.sin(turn) + dz * math.cos(turn)


def moonpenny():
    """Cream petals around a heart of straw."""
    petals(11, 0.085, 0.058, clay("Petal", "#fbf4e2", "#efe6cf"), 0.05)
    lump("Heart", (0, -0.05, 0.05), (0.052, 0.035, 0.042), clay("Heart", "#e8c667", "#d9b04f", 20), 0.2)
    return -0.16, -0.1, 0.32, 0.3, 300


def dewbell():
    """A bell that hangs: its rim is frilled, its clapper pale."""
    skin = clay("Bell", "#f3cfd6", "#e8b9c6", 8)
    turned("Bell", [(0.012, 0.0), (0.05, -0.02), (0.075, -0.07), (0.08, -0.13), (0.115, -0.185), (0.1, -0.18)], skin, waves=0.06, count=6)
    lump("Clapper", (0, -0.04, -0.19), (0.018, 0.018, 0.026), clay("Clapper", "#fff3cf"), 0)
    lump("Cap", (0, 0, -0.005), (0.036, 0.036, 0.022), clay("Cap", "#7fa06a"), 0.1)
    return -0.14, -0.24, 0.28, 0.28, 300


def seedclock():
    """A ball of seeds that wait for wind."""
    thread, down = clay("Thread", "#e9efe6"), clay("Down", "#fbfdf6")
    lump("Heart", (0, 0, 0.12), (0.022,) * 3, clay("Heart", "#a9b38a"), 0.1)
    rng = random.Random(2)
    for i in range(64):
        height = 1 - 2 * (i + 0.5) / 64
        angle = i * 2.39996
        ring = math.sqrt(1 - height * height)
        way = (ring * math.cos(angle), ring * math.sin(angle), height)
        tip = [0.115 * rng.uniform(0.92, 1.04) * w for w in way]
        tube("Thread", [(0, 0, 0.12), (tip[0], tip[1], 0.12 + tip[2])], [0.0028, 0.002], thread)
        lump("Down", (tip[0], tip[1], 0.12 + tip[2]), (0.013,) * 3, down, 0.3, 1, i)
    return -0.15, -0.02, 0.3, 0.3, 300


def reedmace():
    """A brown cob on a reed."""
    turned("Cob", [(0.008, -0.02), (0.036, 0.0), (0.042, 0.05), (0.042, 0.24), (0.034, 0.28), (0.006, 0.29), (0.005, 0.38)], clay("Cob", "#8d6f55", "#74583f", 30))
    return -0.08, -0.03, 0.16, 0.42, 300


def thrift():
    """A pink pompon of the shore."""
    pink = [clay("Pink", "#eec3c4", "#e2aeb6"), clay("Pale", "#f7dcd6", "#efcdcb")]
    rng = random.Random(7)
    for i in range(60):
        angle, tip = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random())
        lump("Petal", (0.095 * tip * math.cos(angle), -0.09 * math.sqrt(1 - tip * tip), 0.065 + 0.07 * tip * math.sin(angle)),
             (0.026, 0.016, 0.021), pink[i % 2], 0.2, 2, i)
    return -0.14, -0.04, 0.28, 0.2, 300


def foamcup():
    """A wide pale cup that holds the light."""
    turned("Cup", [(0.01, 0.0), (0.05, 0.015), (0.1, 0.07), (0.135, 0.14), (0.128, 0.142), (0.09, 0.085)], clay("Cup", "#e6f0e4", "#cfe2da", 9), waves=0.05, count=8)
    lump("Heart", (0, -0.02, 0.09), (0.04, 0.03, 0.035), clay("Heart", "#e6cf83"), 0.2)
    return -0.16, -0.03, 0.32, 0.22, 300


def cottontuft():
    """Bog cotton: a tuft that blows to one side."""
    white = [clay("Cotton", "#fbfaf6", "#ebe8ee"), clay("Shade", "#e4e0ea", "#d6d1e0")]
    rng = random.Random(9)
    for i in range(46):
        t = rng.random()
        lump("Tuft", (0.05 * t + rng.gauss(0, 0.035), rng.uniform(-0.05, 0.03), 0.02 + 0.17 * t), (0.034, 0.026, 0.045), white[i % 2], 0.35, 2, i)
    return -0.12, -0.04, 0.28, 0.3, 300


def duskspike():
    """Small dusty bells, one over the other."""
    tones = [clay("Bell", "#b9a4c4", "#a78fb5"), clay("Pale", "#d2c1d6", "#c4b0cb")]
    for i in range(27):
        t = i / 26
        side = (i % 3 - 1) * 0.034 * (1 - 0.7 * t)
        lump("Bell", (side, -0.03 + 0.01 * (i % 2), 0.36 * t), (0.024 * (1 - 0.55 * t),) * 2 + (0.027 * (1 - 0.45 * t),), tones[i % 2], 0.15, 2, i)
    return -0.08, -0.04, 0.16, 0.46, 300


def shyhood():
    """A hood that hangs over its own light."""
    turned("Hood", [(0.006, 0.0), (0.03, -0.01), (0.062, -0.05), (0.078, -0.1), (0.066, -0.13), (0.055, -0.125)], clay("Hood", "#cfd6e6", "#b7c0d8", 8))
    lump("Light", (0, -0.035, -0.125), (0.035, 0.025, 0.022), clay("Light", "#f8edc9"), 0.05)
    return -0.12, -0.18, 0.24, 0.22, 300


def plume():
    """Dry grass in flower, as soft as a tail."""
    straw = [clay("Straw", "#ead9b0", "#dcc796"), clay("Rose", "#e2c3a8", "#d3b094")]
    rng = random.Random(5)
    for i in range(120):
        t = rng.random()
        wide = 0.06 * math.sin(math.pi * (0.12 + 0.86 * t))
        x = rng.uniform(-1, 1) * wide + 0.07 * t * t
        lump("Seed", (x, rng.uniform(-0.03, 0.02), 0.46 * t), (0.012, 0.01, 0.026), straw[i % 2], 0.2, 1, i)
    return -0.12, -0.03, 0.26, 0.56, 300


def paperlamp():
    """A dry pod of paper with ribs, that hangs and is hollow."""
    turned("Pod", [(0.008, 0.0), (0.05, -0.02), (0.088, -0.08), (0.08, -0.14), (0.035, -0.2), (0.004, -0.24)], clay("Pod", "#f3dfb0", "#e3c78d", 6), waves=0.07, count=6)
    lump("Cap", (0, 0, -0.005), (0.032, 0.032, 0.02), clay("Cap", "#a08a5c"), 0.1)
    return -0.13, -0.27, 0.26, 0.3, 300


def saucer():
    """Flat rounds of cream one over the other, like plates."""
    plate = clay("Plate", "#f4e6cc", "#e8d2b2", 6)
    for x, y, z, r in ((0.0, 0, 0.1, 0.12), (-0.1, -0.03, 0.045, 0.075), (0.11, -0.03, 0.03, 0.07)):
        turned("Plate", [(0.006, z - 0.035), (r * 0.6, z - 0.012), (r, z + 0.012), (r * 0.94, z + 0.02), (0.001, z + 0.006)], plate, (x, y, 0), waves=0.03, count=9)
    return -0.2, -0.02, 0.4, 0.18, 300


make_pictures({
    "moonpenny": moonpenny, "dewbell": dewbell, "seedclock": seedclock, "reedmace": reedmace, "thrift": thrift, "foamcup": foamcup,
    "cottontuft": cottontuft, "duskspike": duskspike, "shyhood": shyhood, "plume": plume, "paperlamp": paperlamp, "saucer": saucer,
})
