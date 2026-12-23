"""What every picture of the valley shares: one low morning sun, one camera, one output.

Pictures are looked at straight from the side (x right, z up), 1 unit = 1 m.
"""
import json
import math
import os
import sys

import bpy
import numpy as np

SUN = (0.62, 0.66, -0.78)  # the way the light goes: from the upper left, in front


def arguments():
    return json.loads(sys.argv[sys.argv.index("--") + 1])


def rgb(hex_color):
    """A #rrggbb as linear light, which is what shaders take."""
    parts = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts) + (1.0,)


def new_scene(samples=48, sun=3.4, sky=0.75, sun_color=(1.0, 0.9, 0.72), sky_color="#bfe0e2"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    preferences = bpy.context.preferences.addons["cycles"].preferences
    preferences.compute_device_type = "METAL"
    preferences.get_devices()
    for device in preferences.devices:
        device.use = True
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("Sky")
    world.use_nodes = True
    background = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs["Color"].default_value = rgb(sky_color)
    background.inputs["Strength"].default_value = sky
    scene.world = world

    light = bpy.data.lights.new("Sun", "SUN")
    light.energy = sun
    light.angle = math.radians(6)
    light.color = sun_color
    lamp = add(bpy.data.objects.new("Sun", light))
    from mathutils import Vector
    lamp.rotation_euler = Vector(SUN).to_track_quat("-Z", "Y").to_euler()
    return scene


def smooth(low, high, value):
    """0 below `low`, 1 above `high`, smooth between; for numbers and whole arrays of them."""
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def add(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def mesh_object(name, vertices, faces, material=None, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in vertices], [], [tuple(f) for f in faces])
    mesh.update()
    if smooth:
        mesh.shade_smooth()
    if material:
        mesh.materials.append(material)
    return add(bpy.data.objects.new(name, mesh))


def set_attribute(ob, name, values):
    attribute = ob.data.attributes.new(name, "FLOAT", "POINT")
    attribute.data.foreach_set("value", np.asarray(values, dtype=np.float32))


class Nodes:
    """A short way to write a shader: every call adds a node and gives its output."""

    def __init__(self, name):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.tree.nodes.clear()

    def node(self, kind, inputs=None, output=0, **settings):
        node = self.tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, node.inputs[key])
            else:
                node.inputs[key].default_value = value
        return node.outputs[output]

    def attribute(self, name):
        return self.node("ShaderNodeAttribute", output="Fac", attribute_name=name)

    def place(self):
        return self.node("ShaderNodeNewGeometry", output="Position")

    def noise(self, scale, detail=3, where=None):
        return self.node("ShaderNodeTexNoise",
                         {"Vector": where or self.place(), "Scale": scale, "Detail": detail})

    def math(self, operation, a, b=0.0):
        return self.node("ShaderNodeMath", {0: a, 1: b}, operation=operation)

    def ramp(self, value, low, high):
        """0 below `low`, 1 above `high`, smooth between."""
        return self.node("ShaderNodeMapRange", {"Value": value, "From Min": low, "From Max": high},
                         interpolation_type="SMOOTHSTEP")

    def mix(self, share, a, b):
        node = self.tree.nodes.new("ShaderNodeMix")
        node.data_type = "RGBA"
        sockets = {s.identifier: s for s in node.inputs}
        for key, value in (("Factor_Float", share), ("A_Color", a), ("B_Color", b)):
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, sockets[key])
            else:
                sockets[key].default_value = value
        return next(s for s in node.outputs if s.identifier == "Result_Color")

    def surface(self, color, roughness=0.85, bump=None, strength=0.3, **more):
        inputs = {"Base Color": color, "Roughness": roughness, **more}
        if bump:
            inputs["Normal"] = self.node("ShaderNodeBump", {"Height": bump, "Strength": strength, "Distance": 0.05})
        return self.node("ShaderNodeBsdfPrincipled", inputs)

    def fade(self, share, shader, color):
        """Mixes a lit surface into a flat colour that no light touches."""
        flat = self.node("ShaderNodeEmission", {"Color": color})
        return self.node("ShaderNodeMixShader", {0: share, 1: shader, 2: flat})

    def finish(self, shader):
        self.node_out = self.tree.nodes.new("ShaderNodeOutputMaterial")
        self.tree.links.new(shader, self.node_out.inputs["Surface"])
        return self.material


def clay(name, color, second=None, scale=4.0, roughness=0.85, **more):
    """Matt, a little uneven in colour and surface: the stuff the valley is made of."""
    n = Nodes(name)
    tone = n.mix(n.ramp(n.noise(scale), 0.35, 0.65), rgb(color), rgb(second or color))
    return n.finish(n.surface(tone, roughness, bump=n.noise(scale * 6), **more))


def render(path, left, bottom, width, height, pixels_per_metre):
    """Renders the rectangle of the world seen from the side into a WebP with alpha."""
    scene = bpy.context.scene
    camera = bpy.data.objects.get("Camera")
    if camera is None:
        camera = add(bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera")))
        camera.data.type = "ORTHO"
        camera.data.clip_end = 400
        camera.rotation_euler = (math.radians(90), 0, 0)
        scene.camera = camera
    camera.location = (left + width / 2, -100, bottom + height / 2)
    camera.data.ortho_scale = max(width, height)
    save_picture(path, round(width * pixels_per_metre), round(height * pixels_per_metre))


def save_picture(path, wide, high):
    """Renders what the camera sees into a WebP with alpha."""
    scene = bpy.context.scene
    scene.render.resolution_x = wide
    scene.render.resolution_y = high
    scene.render.resolution_percentage = 100
    settings = scene.render.image_settings
    settings.file_format = "WEBP"
    settings.color_mode = "RGBA"
    settings.quality = 82
    os.makedirs(os.path.dirname(path), exist_ok=True)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    if os.environ.get("KEEP_BLEND"):  # for a look at the model with blender-asset-qa
        name = os.path.splitext(os.path.basename(path))[0]
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.environ["KEEP_BLEND"], name + ".blend"), copy=True)
    print("made", path, os.path.getsize(path) // 1024, "KB")


def make_pictures(makers):
    """Renders each named thing: its maker builds it and gives (left, bottom, width, height, pixels per metre)."""
    options = arguments()
    for name in options.get("only") or makers:
        new_scene(samples=64)
        render(os.path.join(options["out"], f"{name}.webp"), *makers[name]())
