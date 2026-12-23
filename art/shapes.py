"""Soft shapes the things of the valley are built from."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from studio import add, mesh_object


def lump(name, place, size, material, rough=0.12, detail=3, seed=0.0):
    """A ball pushed in and out by noise: a stone, a cap, a crown of leaves."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1.0)
    for v in bm.verts:
        v.co *= 1 + rough * noise.noise(v.co * 1.6 + Vector((seed, seed * 2, 0)))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(place) @ Matrix.Diagonal((*size, 1)), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    mesh.materials.append(material)
    return add(bpy.data.objects.new(name, mesh))


def tube(name, path, thickness, material):
    """A round stem through the points of `path`; `thickness` is a list, one for each."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 1.0
    curve.bevel_resolution = 4
    curve.use_fill_caps = True
    spline = curve.splines.new("POLY")
    spline.points.add(len(path) - 1)
    for point, place, radius in zip(spline.points, path, thickness):
        point.co = (*place, 1)
        point.radius = radius
    spline.use_smooth = True
    curve.materials.append(material)
    return add(bpy.data.objects.new(name, curve))


def turned(name, profile, material, place=(0, 0, 0), sides=40, waves=0.0, count=7):
    """A shape turned on a lathe from (radius, height) pairs; `waves` frills its rim."""
    vertices = []
    for step, (radius, height) in enumerate(profile):
        for i in range(sides):
            angle = 2 * math.pi * i / sides
            r = radius * (1 + waves * math.sin(count * angle + step * 0.6))
            vertices.append((place[0] + r * math.cos(angle), place[1] + r * math.sin(angle), place[2] + height))
    faces = [
        (row * sides + i, row * sides + (i + 1) % sides, (row + 1) * sides + (i + 1) % sides, (row + 1) * sides + i)
        for row in range(len(profile) - 1) for i in range(sides)
    ]
    return mesh_object(name, vertices, faces, material)


def blades(name, roots, material):
    """Grass: `roots` holds (x, y, z, height, lean, width) for each blade."""
    vertices, faces = [], []
    for x, y, z, height, lean, width in roots:
        start = len(vertices)
        for step in range(4):
            t = step / 4
            bend = lean * t * t
            half = width * (1 - t * 0.75) / 2
            vertices += [(x + bend - half, y, z + height * t), (x + bend + half, y - 0.004, z + height * t)]
        vertices.append((x + lean, y, z + height))
        for step in range(3):
            a = start + step * 2
            faces.append((a, a + 1, a + 3, a + 2))
        faces.append((start + 6, start + 7, start + 8))
    return mesh_object(name, vertices, faces, material)
