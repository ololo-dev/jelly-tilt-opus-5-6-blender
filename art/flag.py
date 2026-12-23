"""The flag: a bleached pole in a cairn, and a cloth that waves in 12 frames, side by side."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from shapes import lump, tube  # noqa: E402
from studio import Nodes, arguments, clay, mesh_object, new_scene, render, rgb, set_attribute  # noqa: E402

FRAMES = 12
WIDTH, HEIGHT = 1.92, 2.88  # one frame, in metres
FOOT_X, FOOT_BELOW = 0.36, 0.12  # where the pole stands in it
TOP = 2.4


def cloth_material():
    n = Nodes("Cloth")
    along = n.attribute("along")
    up = n.attribute("up")
    # A dark round sun with a notch of cloth around it: dark on light, readable in grey.
    dx = n.math("MULTIPLY", n.math("SUBTRACT", along, 0.36), 1.25)
    dy = n.math("MULTIPLY", n.math("SUBTRACT", up, 0.5), 0.8)
    away = n.math("SQRT", n.math("ADD", n.math("MULTIPLY", dx, dx), n.math("MULTIPLY", dy, dy)))
    color = n.mix(n.ramp(away, 0.2, 0.185), rgb("#f2b632"), rgb("#1f4a47"))
    return n.finish(n.surface(color, 0.8, bump=n.noise(40), strength=0.15))


def cloth(x0, phase, material):
    columns, rows = 40, 12
    vertices, faces, along, up = [], [], [], []
    for i in range(columns + 1):
        t = i / columns
        for j in range(rows + 1):
            s = j / rows
            wave = math.sin(2 * math.pi * (t * 1.15 - phase) + s * 0.7)
            half = 0.4 * (1 - 0.42 * t)
            x = x0 + 0.05 + 1.25 * t - 0.03 * t * wave
            z = TOP - 0.45 - 0.16 * t * t + (s - 0.5) * 2 * half + 0.07 * t * wave
            vertices.append((x, 0.24 * t ** 0.8 * wave, z))
            along.append(t)
            up.append(s)
    for i in range(columns):
        for j in range(rows):
            a = i * (rows + 1) + j
            faces.append((a, a + rows + 1, a + rows + 2, a + 1))
    ob = mesh_object("Cloth", vertices, faces, material)
    set_attribute(ob, "along", along)
    set_attribute(ob, "up", up)


def main():
    options = arguments()
    new_scene(samples=64)
    wood = clay("Pole", "#cfc3a6", "#a8997c", 9)
    stones = [clay("Stone", "#9fa79c", "#7f8c84"), clay("Dark stone", "#6b7c78", "#566a68")]
    canvas = cloth_material()
    for frame in range(FRAMES):
        x = frame * WIDTH + FOOT_X
        tube("Pole", [(x, 0, -0.1), (x + 0.012, 0, 1.2), (x, 0, TOP + 0.05)], [0.05, 0.042, 0.036], wood)
        lump("Knob", (x, 0, TOP + 0.08), (0.075, 0.075, 0.07), stones[1], 0.1)
        for i, (dx, size) in enumerate([(-0.17, 0.13), (0.16, 0.15), (0.0, 0.12), (0.31, 0.08)]):
            lump("Stone", (x + dx, -0.12, size * 0.5), (size * 1.25, size, size * 0.85), stones[i % 2], 0.25, seed=i)
        cloth(x, frame / FRAMES, canvas)
    render(os.path.join(options["out"], "flag.webp"), 0, -FOOT_BELOW, WIDTH * FRAMES, HEIGHT, 100)


if __name__ == "__main__":
    main()
