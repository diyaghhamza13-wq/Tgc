"""Demo Blender scene: a stylised clipper blade (gold comb + sliding top blade
+ off-centre pin). Run headless:
  xvfb-run -a blender -b -P scenes/demo_clipper.py -- OUT_DIR FRAMES ENGINE '{"cycles": 3}'
Renders small frames (360x640) that the pixel-art pipeline later upscales."""
import bpy, sys, math, json
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = argv[0] if argv else "/tmp/render"
frames = int(argv[1]) if len(argv) > 1 else 60
engine = argv[2] if len(argv) > 2 else "BLENDER_EEVEE"

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, rgb, metal=0.0, rough=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    return m

GOLD = mat("gold", (1.0, 0.68, 0.15), 0.35, 0.35)
STEEL = mat("steel", (0.75, 0.78, 0.9), 0.3, 0.3)
WHITE = mat("white", (0.9, 0.9, 0.95), 0.0, 0.5)
RED = mat("red", (0.9, 0.12, 0.06), 0.0, 0.4)
BLUE = mat("wire", (0.25, 0.4, 0.95), 0.6, 0.3)

def box(name, loc, scale, m):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale
    o.data.materials.append(m)
    bev = o.modifiers.new("bev", "BEVEL"); bev.width = 0.03; bev.segments = 3
    return o

def comb(name, z, y, m, n=12):
    base = box(name, (0, y, z), (2.4, 0.08, 0.5), m)
    bpy.ops.object.transform_apply(scale=True)  # so teeth aren't squashed
    objs = [base]
    for i in range(n):
        x = -2.2 + i * (4.4 / (n - 1))
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.2, depth=0.9,
                                        location=(x, y, z + 0.95), rotation=(0, 0, math.pi / 4))
        t = bpy.context.object; t.scale = (1, 0.35, 1); objs.append(t)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = base
    bpy.ops.object.join()
    return base

bottom = comb("bottom", 0, 0.0, STEEL, 14)
top = comb("top", -0.1, -0.18, GOLD, 12)
pin_block = box("yoke", (0, -0.5, -0.9), (0.6, 0.25, 0.35), WHITE)
bpy.ops.mesh.primitive_cylinder_add(radius=0.15, depth=0.5, location=(0, -0.75, -0.9))
pin = bpy.context.object; pin.rotation_euler[0] = math.pi / 2; pin.data.materials.append(RED)

# Animate: off-centre pin goes round, top blade slides side to side (2 mm -> 4 mm slide)
cycles = float(json.loads(argv[3]).get("cycles", 3)) if len(argv) > 3 else 3
for f in range(frames + 1):
    a = 2 * math.pi * cycles * f / frames
    top.location.x = 0.35 * math.sin(a); top.keyframe_insert("location", index=0, frame=f + 1)
    pin.location.x = 0.35 * math.sin(a); pin.location.z = -0.9 + 0.12 * math.cos(a)
    pin.keyframe_insert("location", frame=f + 1)
    pin_block.location.x = 0.35 * math.sin(a); pin_block.keyframe_insert("location", index=0, frame=f + 1)

# Camera + lights
bpy.ops.object.empty_add(location=(0, 0, -0.2)); target = bpy.context.object
bpy.ops.object.camera_add(location=(1.2, -6.8, 1.6))
sc.camera = bpy.context.object; sc.camera.data.lens = 24
tc = sc.camera.constraints.new("TRACK_TO"); tc.target = target
tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"
bpy.ops.object.light_add(type="SUN", location=(-3, -4, 5), rotation=(0.7, -0.4, 0)); bpy.context.object.data.energy = 4
bpy.ops.object.light_add(type="AREA", location=(4, -2, 2)); bpy.context.object.data.energy = 300
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True
sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.12, 0.13, 0.25, 1)

sc.render.engine = engine
if engine == "CYCLES":
    sc.cycles.samples = 16; sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 360, 640
sc.render.resolution_percentage = 100
sc.render.film_transparent = False
sc.view_settings.view_transform = "Standard"
sc.frame_start, sc.frame_end = 1, frames
sc.render.fps = 30
sc.render.image_settings.file_format = "PNG"
sc.render.filepath = out.rstrip("/") + "/f_"
bpy.ops.render.render(animation=True)
