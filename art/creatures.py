"""Who lives in the valley: the bodies only. Eyes, legs, necks and threads are drawn by the page, which moves them.

All look to the right, in quiet colours: none of them may look like something to eat, to use or to fear.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from shapes import blades, lump, tube, turned  # noqa: E402
from studio import clay, make_pictures  # noqa: E402


def snib():
    """The one that hides: a plump burrower with two leaves for ears."""
    fur, belly = clay("Fur", "#8d9c8a", "#a3af98", 9), clay("Belly", "#ddd9c3", "#cfcdb6", 9)
    lump("Body", (0, 0, 0.24), (0.21, 0.18, 0.3), fur, 0.06, 4, 1)
    lump("Belly", (0.05, -0.11, 0.17), (0.125, 0.1, 0.19), belly, 0.05, 4, 2)
    leaf = clay("Leaf", "#7fa274", "#98b685", 8)
    for x, lean, tall in ((-0.09, -0.16, 0.3), (0.07, 0.12, 0.34)):
        for i in range(9):
            t = i / 8
            lump("Ear", (x + lean * t, -0.02, 0.46 + tall * t), (0.052 * math.sin(math.pi * (0.16 + 0.8 * t)), 0.02, 0.035), leaf, 0, 3, i)
    for side in (-1, 1):
        lump("Paw", (0.05 + side * 0.13, -0.17, 0.2), (0.045, 0.035, 0.03), fur, 0.1, 3, side)
    lump("Nose", (0.06, -0.19, 0.36), (0.024, 0.02, 0.017), clay("Nose", "#6f5a55"), 0)
    return -0.35, -0.02, 0.7, 0.86, 240


def peerpod_head():
    """The one that watches: a pod that has opened around one eye. The page draws the eye."""
    pod = clay("Pod", "#a9bfa0", "#c0cfae", 7)
    lump("Pod", (0, 0.03, 0), (0.2, 0.17, 0.185), pod, 0.05, 4, 4)
    ring = [(0.03 + 0.135 * math.cos(a), -0.15, 0.135 * math.sin(a)) for a in [i * math.pi / 14 for i in range(29)]]
    tube("Lid", ring, [0.026] * 29, clay("Lid", "#8fa98a"))
    leaf = clay("Leaf", "#7d9d78", "#93b086", 8)
    for i, angle in enumerate((2.3, 1.85, 1.4)):
        for j in range(6):
            r = 0.17 + 0.036 * j
            lump("Crest", (r * math.cos(angle) - 0.02 * j, 0.0, r * math.sin(angle)), (0.032 * (1 - j / 8),) * 3, leaf, 0.1, 2, i)
    return -0.3, -0.24, 0.6, 0.66, 240


def peerpod_foot():
    """Its bulb, half in the ground, with roots for toes."""
    bulb = clay("Bulb", "#c9bd9e", "#b3a587", 8)
    lump("Bulb", (0, 0, 0.09), (0.17, 0.14, 0.13), bulb, 0.12, 4, 3)
    for x in (-0.2, -0.09, 0.1, 0.21):
        tube("Toe", [(x * 0.4, -0.08, 0.08), (x, -0.1, 0.03), (x * 1.35, -0.1, -0.02)], [0.04, 0.03, 0.015], bulb)
    return -0.35, -0.05, 0.7, 0.32, 240


def plod():
    """The one that minds its own business: it carries a small garden about."""
    shell, rim = clay("Shell", "#a99b86", "#8f8371", 5), clay("Rim", "#cdbfa2", "#bdae90", 6)
    lump("Shell", (-0.05, 0, 0.36), (0.42, 0.3, 0.3), shell, 0.08, 4, 5)
    for i, (x, z) in enumerate([(-0.28, 0.42), (-0.05, 0.46), (0.17, 0.41), (-0.17, 0.27), (0.07, 0.28)]):
        ring = [(x + 0.085 * math.cos(a), -0.28 + 0.06 * abs(x + 0.05), z + 0.07 * math.sin(a)) for a in [j * math.pi / 8 for j in range(17)]]
        tube("Scute", ring, [0.011] * 17, rim)
    lump("Skirt", (-0.05, -0.02, 0.17), (0.45, 0.31, 0.06), rim, 0.06, 4, 6)
    skin = clay("Skin", "#d9cdb4", "#c7b99c", 8)
    lump("Neck", (0.42, 0, 0.22), (0.14, 0.09, 0.08), skin, 0.05, 3, 1)
    lump("Head", (0.56, 0, 0.27), (0.12, 0.1, 0.1), skin, 0.05, 4, 2)
    lump("Tail", (-0.52, 0, 0.13), (0.1, 0.05, 0.035), skin, 0.1, 3, 3)
    moss = clay("Moss", "#87a06c", "#a0b57e", 8)
    rng = random.Random(3)
    for i in range(26):
        x = rng.uniform(-0.34, 0.24)
        top = 0.36 + 0.3 * math.sqrt(max(0, 1 - ((x + 0.05) / 0.42) ** 2))
        lump("Moss", (x, -0.03, top), (0.055, 0.05, 0.028), moss, 0.3, 2, i)
    blades("Tuft", [(rng.uniform(-0.28, 0.18), -0.03, 0.6, rng.uniform(0.07, 0.19), rng.uniform(-0.05, 0.05), 0.02) for _ in range(26)], moss)
    petal, heart = clay("Petal", "#fbf4e2"), clay("Heart", "#e8c667")
    for x, z in ((-0.17, 0.83), (0.08, 0.78)):
        tube("Stem", [(x, -0.04, 0.62), (x + 0.01, -0.04, z)], [0.008, 0.006], moss)
        for j in range(6):
            lump("Petal", (x + 0.03 * math.cos(j * 1.05), -0.05, z + 0.03 * math.sin(j * 1.05)), (0.02, 0.01, 0.02), petal, 0, 2)
        lump("Heart", (x, -0.06, z), (0.015,) * 3, heart, 0, 2)
    return -0.68, 0.0, 1.4, 0.9, 220


def stilter():
    """Another that has things to do: a drop with a spoon for a beak, on legs like reeds."""
    down, wing = clay("Down", "#e4ded0", "#d3cbbb", 8), clay("Wing", "#a9b3ae", "#93a09d", 8)
    lump("Body", (0, 0, 0.0), (0.27, 0.17, 0.17), down, 0.05, 4, 2)
    lump("Tail", (-0.27, 0, 0.05), (0.14, 0.06, 0.05), wing, 0.1, 3, 2)
    for i in range(5):
        lump("Feather", (-0.04 - 0.055 * i, -0.15, 0.03 - 0.012 * i), (0.13, 0.03, 0.055), wing, 0.06, 3, i)
    tube("Neck", [(0.2, 0, 0.06), (0.32, 0, 0.18), (0.29, 0, 0.33), (0.34, 0, 0.42)], [0.09, 0.062, 0.05, 0.05], down)
    lump("Head", (0.36, 0, 0.46), (0.095, 0.08, 0.08), down, 0.03, 4, 3)
    bill = clay("Bill", "#c4a878", "#ad9065")
    tube("Bill", [(0.42, -0.01, 0.45), (0.56, -0.01, 0.41), (0.66, -0.01, 0.39)], [0.026, 0.017, 0.02], bill)
    lump("Spoon", (0.69, -0.01, 0.385), (0.05, 0.03, 0.02), bill, 0, 3)
    for i, lean in enumerate((-0.1, -0.05)):
        tube("Crest", [(0.32, 0, 0.52), (0.3 + lean, 0, 0.6 + 0.03 * i), (0.25 + 1.6 * lean, 0, 0.62 + 0.05 * i)], [0.012, 0.009, 0.004], wing)
    return -0.45, -0.2, 1.25, 0.95, 220


def flit_wing():
    """One wing of the one that flees by air; its foot is at the origin."""
    pale, rim = clay("Wing", "#efeadb", "#dfe0d6", 9), clay("Rim", "#9fb0b0", "#8c9ea4", 9)
    lump("Upper", (0.09, 0.02, 0.1), (0.115, 0.012, 0.1), rim, 0.05, 4, 1)
    lump("Upper pale", (0.085, 0.0, 0.095), (0.092, 0.012, 0.08), pale, 0.05, 4, 1)
    lump("Lower", (0.065, 0.02, -0.055), (0.075, 0.012, 0.068), rim, 0.05, 4, 2)
    lump("Lower pale", (0.06, 0.0, -0.05), (0.057, 0.012, 0.05), pale, 0.05, 4, 2)
    lump("Spot", (0.115, -0.012, 0.115), (0.024, 0.008, 0.024), rim, 0, 3)
    return -0.03, -0.15, 0.27, 0.38, 300


def dawdle():
    """The one that follows: a seed that never came down, under a bell of felt."""
    felt, hem = clay("Felt", "#d6dfe2", "#c1cdd6", 7), clay("Hem", "#aab9c6", "#98a8ba", 7)
    turned("Bell", [(0.001, 0.3), (0.1, 0.285), (0.2, 0.22), (0.255, 0.12), (0.27, 0.03), (0.24, 0.0), (0.2, 0.02)], felt, waves=0.025, count=9)
    turned("Hem", [(0.262, 0.075), (0.284, 0.04), (0.274, 0.015), (0.25, 0.01)], hem, waves=0.025, count=9)
    tube("Tip", [(0, 0, 0.29), (0.01, 0, 0.35), (0.04, 0, 0.39)], [0.022, 0.014, 0.008], hem)
    return -0.33, -0.04, 0.66, 0.48, 240


make_pictures({
    "snib": snib, "peerpod-head": peerpod_head, "peerpod-foot": peerpod_foot, "plod": plod, "stilter": stilter,
    "flit-wing": flit_wing, "dawdle": dawdle,
})
