"""Lummock's skin: a ball of jelly with light coming through it.

Only the skin: the page stretches it to the shape the rules give, and draws the
bubbles, the pip and the face itself.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from shapes import lump  # noqa: E402
from studio import Nodes, add, arguments, new_scene, render, rgb  # noqa: E402

MARGIN = 1.12


def jelly():
    n = Nodes("Jelly")
    height = n.node("ShaderNodeSeparateXYZ", {0: n.place()}, output="Z")
    color = n.mix(n.ramp(height, -1.05, 0.75), rgb("#ff9446"), rgb("#d63a26"))
    return n.finish(n.node("ShaderNodeBsdfPrincipled", {
        "Base Color": color,
        "Roughness": 0.16,
        "Subsurface Weight": 1.0,
        "Subsurface Radius": (1.0, 0.32, 0.12),
        "Subsurface Scale": 0.6,
        "Coat Weight": 0.45,
        "Coat Roughness": 0.05,
    }))


def window(place, size, energy, color):
    """A soft light with an edge: it shows as a bright patch on the wet skin."""
    from mathutils import Vector
    light = bpy.data.lights.new("Window", "AREA")
    light.shape = "ELLIPSE"
    light.size, light.size_y = size
    light.energy = energy
    light.color = color
    lamp = add(bpy.data.objects.new("Window", light))
    lamp.location = place
    lamp.rotation_euler = (-Vector(place)).to_track_quat("-Z", "Y").to_euler()


def main():
    options = arguments()
    new_scene(samples=160, sun=1.6, sky=0.55)
    lump("Lummock", (0, 0, 0), (1, 1, 1), jelly(), rough=0, detail=6)
    window((-3.2, -4.2, 4.2), (2.4, 1.3), 330, (1, 0.95, 0.85))
    window((2.6, 2.4, -2.6), (4.5, 4.5), 200, (1, 0.62, 0.3))
    render(os.path.join(options["out"], "blob.webp"), -MARGIN, -MARGIN, 2 * MARGIN, 2 * MARGIN, 448 / (2 * MARGIN))


main()
