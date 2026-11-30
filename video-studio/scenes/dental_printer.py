"""Dental resin (DLP) 3D printer scene: generic printer (no real brand),
resin vat, UV projector, build platform and an upside-down dental arch that
grows layer by layer.

  xvfb-run -a blender -b -P scenes/dental_printer.py -- OUT_DIR FRAMES ENGINE SHOT_JSON

SHOT_JSON (a JSON string) drives camera + animation, e.g.
  {"cam": "hook", "p": [0.4, 0.46], "cycles": 3, "lift": 0.12, "glow": "cycle"}
Writes OUT_DIR/f_0001.png... plus OUT_DIR/meta.json with per-frame 2D anchor
positions (for callout lines) and audio events (exposures, lifts, layers)."""
import bpy, bmesh, sys, math, json, os, random
from mathutils import Vector, Quaternion
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/render"
FRAMES = int(argv[1]) if len(argv) > 1 else 30
ENGINE = argv[2] if len(argv) > 2 else "BLENDER_EEVEE"
SHOT = json.loads(argv[3]) if len(argv) > 3 else {}
FPS = 30
W, H_PX = 360, 640
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
random.seed(4)

# ---------------------------------------------------------------- materials
def mat(name, rgb, metal=0.0, rough=0.45, alpha=1.0, emit=0.0, emit_rgb=None, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = (*(emit_rgb or rgb), 1)
        b.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"; m.shadow_method = "NONE"; m.show_transparent_back = False
    return m

def glow_mat(name, rgb, strength, transp=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*rgb, 1); em.inputs[1].default_value = strength
    if transp:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader"); mix.inputs[0].default_value = transp
        nt.links.new(em.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs[0])
        m.blend_method = "BLEND"; m.shadow_method = "NONE"
    else:
        nt.links.new(em.outputs[0], out.inputs[0])
    return m

def layered_mat(name, rgb):
    """Cured resin: tooth-ivory with faint horizontal layer lines (bump)."""
    m = mat(name, rgb, 0.0, 0.32, coat=0.3)
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 9.0
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.25
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m

def checker_mat(name, c1, c2, scale):
    m = mat(name, c1, 0.0, 0.6); nt = m.node_tree
    ck = nt.nodes.new("ShaderNodeTexChecker"); ck.inputs["Scale"].default_value = scale
    ck.inputs["Color1"].default_value = (*c1, 1); ck.inputs["Color2"].default_value = (*c2, 1)
    nt.links.new(ck.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m

M = dict(
    body=mat("body", (0.9, 0.91, 0.95), 0.0, 0.35),
    dark=mat("dark", (0.1, 0.11, 0.16), 0.2, 0.4),
    alu=mat("alu", (0.78, 0.8, 0.86), 0.85, 0.28),
    steel=mat("steel", (0.45, 0.48, 0.56), 0.8, 0.35),
    lid=mat("lid", (1.0, 0.45, 0.05), 0.0, 0.1, alpha=0.42),
    resin=mat("resin", (0.95, 0.6, 0.18), 0.0, 0.08, alpha=0.5, coat=1.0),
    film=mat("film", (0.7, 0.85, 1.0), 0.0, 0.05, alpha=0.25),
    part=layered_mat("part", (0.96, 0.9, 0.78)),
    pcb=mat("pcb", (0.1, 0.45, 0.25), 0.1, 0.5),
    lens=mat("lens", (0.6, 0.7, 1.0), 0.0, 0.02, alpha=0.5, coat=1.0),
    chip=mat("chip", (0.6, 0.62, 0.75), 1.0, 0.12),
    led=glow_mat("led", (0.55, 0.25, 1.0), 25),
    beam=glow_mat("beam", (0.45, 0.2, 1.0), 2.2, transp=0.82),
    glow=glow_mat("layerglow", (0.8, 0.6, 1.0), 9),
    wall=mat("wall", (0.13, 0.42, 0.48), 0.0, 0.8),
    tiles=checker_mat("tiles", (0.93, 0.89, 0.8), (0.85, 0.8, 0.7), 40),
    wood=mat("wood", (0.5, 0.3, 0.17), 0.0, 0.55),
    bottle_a=mat("bottle_a", (0.95, 0.55, 0.1), 0.0, 0.2, coat=1),
    bottle_b=mat("bottle_b", (0.2, 0.4, 0.9), 0.0, 0.2, coat=1),
    bottle_c=mat("bottle_c", (0.92, 0.92, 0.95), 0.0, 0.2, coat=1),
    red=mat("red", (0.85, 0.12, 0.1), 0.0, 0.35),
    lamp=glow_mat("lamp", (1.0, 0.85, 0.55), 6),
    screen=glow_mat("screen", (0.3, 0.8, 1.0), 1.2),
)

# ---------------------------------------------------------------- helpers
def cuboid(name, x0, x1, y0, y1, z0, z1, m, bevel=0.025, pivot=None):
    """Axis-aligned box from bounds; pivot = object origin (default centre)."""
    px, py, pz = pivot or ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = (x0 if v.co.x < 0 else x1) - px
        v.co.y = (y0 if v.co.y < 0 else y1) - py
        v.co.z = (z0 if v.co.z < 0 else z1) - pz
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    o.location = (px, py, pz); me.materials.append(m)
    if bevel:
        bv = o.modifiers.new("bev", "BEVEL"); bv.width = bevel; bv.segments = 2
        bv.limit_method = "ANGLE"
    for p in me.polygons: p.use_smooth = True
    return o

def cyl(name, loc, r, depth, m, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o

def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None); sc.collection.objects.link(o)
    o.location = loc
    if parent:
        o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o

def parent_keep(child, parent):
    bpy.context.view_layer.update()
    child.parent = parent; child.matrix_parent_inverse = parent.matrix_world.inverted()

# ---------------------------------------------------------------- lab set
cuboid("counter", -7, 7, -2.2, 2.6, -1.2, 0, M["wood"], 0.05)
cuboid("counter_front", -7, 7, -2.25, -2.2, -6, -1.2, M["dark"], 0)
cuboid("wall", -9, 9, 2.6, 2.8, -6, 12, M["wall"], 0)
cuboid("tiles", -9, 9, 2.55, 2.6, 0, 2.2, M["tiles"], 0)
cuboid("shelf", -4.5, -1.8, 1.9, 2.6, 4.6, 4.72, M["wood"], 0.02)
for i, (x, mm, h) in enumerate([(-4.2, "bottle_a", 0.75), (-3.7, "bottle_b", 0.6),
                                (-3.2, "bottle_c", 0.7), (-2.6, "bottle_a", 0.55)]):
    cyl(f"bottle{i}", (x, 2.2, 4.72 + h / 2), 0.2, h, M[mm])
    cyl(f"cap{i}", (x, 2.2, 4.72 + h + 0.06), 0.11, 0.12, M["dark"])
# tooth sign on the wall (generic, no brand)
cyl("sign", (2.9, 2.55, 5.4), 0.95, 0.08, M["body"], rot=(math.pi / 2, 0, 0), verts=40)
cyl("sign_rim", (2.9, 2.58, 5.4), 1.05, 0.06, M["red"], rot=(math.pi / 2, 0, 0), verts=40)
for i in range(5):  # warm bulbs along the shelf
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(-4.4 + i * 0.6, 2.4, 5.6))
    bpy.context.object.data.materials.append(M["lamp"])
# small tablet showing the print job, next to the printer
cuboid("tablet", 2.0, 3.1, -0.6, -0.5, 0, 0.75, M["dark"], 0.03)
cuboid("tablet_screen", 2.06, 3.04, -0.62, -0.6, 0.06, 0.69, M["screen"], 0)

# ---------------------------------------------------------------- printer
BODY_TOP = 2.2
ZF = BODY_TOP + 0.04          # vat floor (film) height
RESIN_TOP = ZF + 0.22
walls = {
    "floor": cuboid("pr_floor", -1.5, 1.5, -1.3, 1.3, 0.0, 0.1, M["dark"]),
    "back": cuboid("pr_back", -1.5, 1.5, 1.2, 1.3, 0.0, BODY_TOP, M["body"]),
    "left": cuboid("pr_left", -1.5, -1.4, -1.3, 1.3, 0.0, BODY_TOP, M["body"]),
    "right": cuboid("pr_right", 1.4, 1.5, -1.3, 1.3, 0.0, BODY_TOP, M["body"]),
    "front": cuboid("pr_front", -1.5, 1.5, -1.3, -1.2, 0.0, BODY_TOP, M["body"]),
    "top_l": cuboid("pr_top_l", -1.5, -1.05, -1.3, 1.3, BODY_TOP - 0.1, BODY_TOP, M["dark"]),
    "top_r": cuboid("pr_top_r", 1.05, 1.5, -1.3, 1.3, BODY_TOP - 0.1, BODY_TOP, M["dark"]),
    "top_f": cuboid("pr_top_f", -1.05, 1.05, -1.3, -0.75, BODY_TOP - 0.1, BODY_TOP, M["dark"]),
    "top_b": cuboid("pr_top_b", -1.05, 1.05, 0.75, 1.3, BODY_TOP - 0.1, BODY_TOP, M["dark"]),
}
stripe = cuboid("pr_stripe", -1.51, 1.51, -1.31, -1.29, 0.35, 0.5, M["red"], 0)
btn = cyl("pr_button", (0.9, -1.32, 1.6), 0.09, 0.05, M["red"], rot=(math.pi / 2, 0, 0))
cutaway = [walls["front"], walls["right"], stripe, btn]

# vat (tray) sitting in the top opening
cuboid("vat_wall_l", -1.05, -0.97, -0.75, 0.75, BODY_TOP, ZF + 0.32, M["steel"], 0.01)
cuboid("vat_wall_r", 0.97, 1.05, -0.75, 0.75, BODY_TOP, ZF + 0.32, M["steel"], 0.01)
cuboid("vat_wall_f", -1.05, 1.05, -0.75, -0.67, BODY_TOP, ZF + 0.32, M["steel"], 0.01)
cuboid("vat_wall_b", -1.05, 1.05, 0.67, 0.75, BODY_TOP, ZF + 0.32, M["steel"], 0.01)
film = cuboid("vat_film", -0.97, 0.97, -0.67, 0.67, ZF - 0.01, ZF, M["film"], 0)
resin = cuboid("resin", -0.965, 0.965, -0.665, 0.665, ZF, RESIN_TOP, M["resin"], 0)

# Z tower + arm + build platform
cuboid("tower", -0.25, 0.25, 0.95, 1.25, BODY_TOP, 5.3, M["dark"], 0.03)
cuboid("rail", -0.08, 0.08, 0.9, 0.95, BODY_TOP + 0.1, 5.2, M["steel"], 0.01)
cuboid("tower_cap", -0.3, 0.3, 0.9, 1.3, 5.3, 5.42, M["body"], 0.03)
plat = cuboid("plat", -0.85, 0.85, -0.58, 0.58, ZF, ZF + 0.08, M["alu"], 0.02, pivot=(0, 0, ZF))
arm = cuboid("arm", -0.18, 0.18, 0.0, 0.95, ZF + 0.08, ZF + 0.3, M["alu"], 0.02); parent_keep(arm, plat)
knob = cyl("knob", (0, 0.2, ZF + 0.42), 0.12, 0.2, M["dark"]); parent_keep(knob, plat)
carriage = cuboid("carriage", -0.2, 0.2, 0.86, 0.96, ZF, ZF + 0.5, M["steel"], 0.02); parent_keep(carriage, plat)

# amber UV-blocking lid, hinged at the back
lid = cuboid("lid", -1.45, 1.45, -1.25, 1.25, BODY_TOP, BODY_TOP + 3.35, M["lid"], 0.06,
             pivot=(0, 1.25, BODY_TOP + 3.35))

# ---------------------------------------------------------------- projector
LENS_Z = 1.35
cuboid("pcb", -1.25, -1.1, -0.35, 0.35, 0.55, 1.25, M["pcb"], 0.01)
led = cuboid("uv_led", -1.1, -1.02, -0.15, 0.15, 0.75, 1.05, M["led"], 0.01)
cuboid("optics", -1.0, -0.35, -0.2, 0.2, 0.78, 1.02, M["dark"], 0.02)
cuboid("led_beam", -0.35, -0.05, -0.07, 0.07, 0.85, 0.95, M["beam"], 0)
dmd = cuboid("dmd", -0.2, 0.2, -0.2, 0.2, 0.86, 0.9, M["chip"], 0.005)
dmd.rotation_euler[1] = math.radians(-35)
cuboid("dmd_pcb", -0.3, 0.3, -0.3, 0.3, 0.6, 0.68, M["pcb"], 0.01)
cyl("lens_barrel", (0, 0, 1.12), 0.2, 0.36, M["dark"])
cyl("lens_glass", (0, 0, LENS_Z - 0.04), 0.17, 0.06, M["lens"])
cyl("proj_stand", (0, 0, 0.35), 0.35, 0.5, M["steel"])

def frustum(name, z0, r0, z1, rx, ry, m):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new(v) for v in [(-r0, -r0, z0), (r0, -r0, z0), (r0, r0, z0), (-r0, r0, z0),
                                     (-rx, -ry, z1), (rx, -ry, z1), (rx, ry, z1), (-rx, ry, z1)]]
    for f in [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]:
        bm.faces.new([vs[i] for i in f])
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    return o
beam = frustum("beam", LENS_Z, 0.12, ZF - 0.012, 0.9, 0.62, M["beam"])
projector_objs = [o for o in sc.objects if o.name in
                  ("pcb", "uv_led", "optics", "led_beam", "dmd", "dmd_pcb", "lens_barrel", "lens_glass", "proj_stand", "beam")]

# ---------------------------------------------------------------- dental arch
PART_H = 0.55
def build_arch():
    mb = bpy.data.metaballs.new("arch_mb"); mb.resolution = 0.032; mb.render_resolution = 0.032
    mb.threshold = 0.6
    o = bpy.data.objects.new("arch_mb", mb); sc.collection.objects.link(o)
    # tooth table, centre -> back: (type, half-width along arch, thickness, height)
    kinds = [("inc", .075, .035, .12), ("inc", .06, .033, .11), ("can", .055, .055, .14),
             ("pre", .06, .07, .1), ("pre", .06, .07, .1), ("mol", .085, .09, .095), ("mol", .08, .088, .09)]
    def arch_pt(th):  # horseshoe; th in [-1.4, 1.4]
        return Vector((0.66 * math.sin(th), -0.5 * math.cos(th) + 0.12, 0))
    ths = []; th = 0.0
    for side in (1, -1):
        th = 0.11
        for k, (_, hw, _, _) in enumerate(kinds):
            ths.append((side * th, kinds[k])); th += (hw * 2 + 0.012) / 0.6
    for th, (kind, hw, tk, ht) in ths:
        p = arch_pt(th)
        tang = (arch_pt(th + 0.01) - arch_pt(th - 0.01)).normalized()
        q = Quaternion((0, 0, 1), math.atan2(tang.y, tang.x))
        e = mb.elements.new(type="ELLIPSOID"); e.co = p + Vector((0, 0, -0.34))
        e.radius = 1.0; e.size_x, e.size_y, e.size_z = hw * 1.45, tk * 1.7, ht * 1.7; e.rotation = q
        if kind == "mol" or kind == "pre":
            n = 4 if kind == "mol" else 2
            for c in range(n):
                off = Vector(((c % 2 - 0.5) * hw * 1.1, ((c // 2) - 0.5) * tk * 1.1 if n == 4 else (c - 0.5) * tk, 0))
                off.rotate(q)
                b = mb.elements.new(type="BALL"); b.co = p + off + Vector((0, 0, -0.45)); b.radius = hw * 0.75
        if kind == "can":
            b = mb.elements.new(type="BALL"); b.co = p + Vector((0, 0, -0.47)); b.radius = 0.06
    # gum / plinth: a thick horseshoe under (=above, upside down) the teeth
    for i in range(29):
        th = -1.45 + i * (2.9 / 28)
        e = mb.elements.new(type="ELLIPSOID"); e.co = arch_pt(th) + Vector((0, 0, -0.15))
        e.radius = 1.0; e.size_x = e.size_y = 0.15; e.size_z = 0.13
    for i in range(29):  # flat top so it sits flush on the platform
        th = -1.45 + i * (2.9 / 28)
        e = mb.elements.new(type="CUBE"); e.co = arch_pt(th) + Vector((0, 0, -0.07))
        e.radius = 0.05; e.size_x = e.size_y = 0.11; e.size_z = 0.05
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    a = bpy.context.object; a.name = "arch"
    a.data.materials.clear(); a.data.materials.append(M["part"])
    for p in a.data.polygons: p.use_smooth = True
    # clip anything above z=0 (platform contact) so it's flat
    return a
arch = build_arch()
arch.location = (0, 0, ZF)      # local z=0 at platform underside
parent_keep(arch, plat)

# "already printed" region: everything above the vat floor
cured_zone = cuboid("cured_zone", -3, 3, -3, 3, ZF, 9, M["dark"], 0); cured_zone.hide_render = True
cured_zone.display_type = "WIRE"
bo = arch.modifiers.new("cured", "BOOLEAN"); bo.operation = "INTERSECT"; bo.object = cured_zone; bo.solver = "EXACT"
# glowing slice: the same model cut to one thin layer at the floor
slab = cuboid("slab", -3, 3, -3, 3, ZF + 0.001, ZF + 0.028, M["dark"], 0); slab.hide_render = True
slab.display_type = "WIRE"
glow = bpy.data.objects.new("layer_glow", arch.data.copy()); sc.collection.objects.link(glow)
glow.data.materials.clear(); glow.data.materials.append(M["glow"])
glow.matrix_world = arch.matrix_world.copy(); parent_keep(glow, plat)
bg = glow.modifiers.new("slice", "BOOLEAN"); bg.operation = "INTERSECT"; bg.object = slab; bg.solver = "EXACT"

# resin drips (finale)
drops = []
for i in range(4):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.025, location=(0, 0, -10), segments=12, ring_count=8)
    d = bpy.context.object; d.data.materials.append(M["resin"]); d.scale = (1, 1, 1.6); drops.append(d)

# ---------------------------------------------------------------- anchors
A = {
    "platform": empty("A_platform", (0.85, -0.58, ZF + 0.04), plat),
    "part": empty("A_part", (0.55, -0.15, ZF - 0.3), plat),
    "teeth": empty("A_teeth", (0.0, -0.38, ZF - 0.45), plat),
    "resin": empty("A_resin", (-0.75, -0.6, RESIN_TOP - 0.02)),
    "film": empty("A_film", (0.7, -0.6, ZF - 0.005)),
    "vat": empty("A_vat", (1.05, -0.75, ZF + 0.2)),
    "led": empty("A_led", (-1.06, 0.0, 0.9)),
    "dmd": empty("A_dmd", (0.0, 0.0, 0.88)),
    "lens": empty("A_lens", (0.18, 0.0, 1.2)),
    "beam": empty("A_beam", (0.35, -0.25, 1.85)),
    "glow": empty("A_glow", (0.0, -0.38, ZF)),
    "glow_side": empty("A_glow_side", (0.6, -0.2, ZF)),
    "tower": empty("A_tower", (0.25, 0.95, 4.2)),
    "lid": empty("A_lid", (1.45, -1.25, 4.5)),
}

# ---------------------------------------------------------------- lights / world / camera
def area(loc, energy, size, color=(1, 1, 1), target=(0, 0, 2.3)):
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.object; l.data.energy = energy; l.data.size = size; l.data.color = color
    d = Vector(target) - Vector(loc); l.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return l
area((-5, -6, 8), 700, 5, (1.0, 0.92, 0.8))           # warm key
area((6, -4, 3), 260, 4, (0.6, 0.75, 1.0))            # cool fill
area((0, 5, 7), 450, 3, (1.0, 0.95, 0.9))            # rim
wall_light = area((0, -3, 9), 350, 8, (1.0, 0.95, 0.85), target=(0, 2.7, 4))
bpy.ops.object.light_add(type="POINT", location=(0, 0, ZF + 0.05))
uv_light = bpy.context.object; uv_light.data.color = (0.6, 0.3, 1.0); uv_light.data.energy = 0
uv_light.data.shadow_soft_size = 0.05; uv_light.data.specular_factor = 0.0

sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True
sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.04, 0.045, 0.1, 1)

cam_data = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_data)
sc.collection.objects.link(cam); sc.camera = cam
cam_target = empty("cam_target", (0, 0, 2.5))
tc = cam.constraints.new("TRACK_TO"); tc.target = cam_target
tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"

# camera presets: (position, look-at, lens, dof f-stop or None, roll)
CAMS = {
    "hook":     ((3.4, -10.5, 4.4), (0.2, 0, 2.9), 32, None),
    "platform": ((1.9, -3.6, 3.15), (0.0, 0, 2.6), 30, 2.0),
    "resin":    ((1.3, -2.7, 3.75), (0.0, -0.15, 2.35), 28, 2.5),
    "projector": ((2.6, -4.4, 1.9), (-0.2, 0, 1.45), 26, 4.0),
    "under":    ((0.0, -0.05, 1.05), (0.0, 0.0, 3.0), 18, None),
    "side":     ((4.0, -2.6, 2.75), (0.0, 0, 2.55), 30, 3.0),
    "wide":     ((3.0, -6.4, 3.2), (0.0, 0, 2.3), 28, 4.0),
    "finale":   ((1.8, -3.9, 2.75), (0.0, 0, 3.05), 30, 2.2),
}

def set_cam(name, t01, push=0.06, orbit=0.0):
    pos, tgt, lens, fstop = CAMS[name]
    pos, tgt = Vector(pos), Vector(tgt)
    d = pos - tgt
    d.rotate(Quaternion((0, 0, 1), orbit * (t01 - 0.5)))
    cam.location = tgt + d * (1 - push * t01)
    cam_target.location = tgt
    cam_data.lens = lens
    cam_data.clip_start = 0.02
    if fstop:
        cam_data.dof.use_dof = True; cam_data.dof.focus_object = cam_target
        cam_data.dof.aperture_fstop = fstop
    else:
        cam_data.dof.use_dof = False
    if name == "under":  # look straight up, long axis of the vat vertical on screen
        tc.up_axis = "UP_X"

# ---------------------------------------------------------------- render settings
sc.render.engine = ENGINE
if ENGINE == "BLENDER_EEVEE":
    ee = sc.eevee
    ee.taa_render_samples = 16
    ee.use_bloom = True; ee.bloom_intensity = 0.03; ee.bloom_threshold = 1.2; ee.bloom_radius = 2.5
    ee.use_gtao = True; ee.gtao_distance = 0.6
    ee.use_ssr = True; ee.use_soft_shadows = True
    ee.shadow_cube_size = "1024"; ee.shadow_cascade_size = "2048"
else:
    sc.cycles.samples = 24
sc.render.resolution_x, sc.render.resolution_y = W, H_PX
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = "Standard"
sc.view_settings.look = "None"
sc.render.image_settings.file_format = "PNG"

# ---------------------------------------------------------------- per-shot state
cam_name = SHOT.get("cam", "hook")
p0, p1 = SHOT.get("p", [1.0, 1.0])
cycles = SHOT.get("cycles", 0)
lift_amp = SHOT.get("lift", 0.0)
glow_mode = SHOT.get("glow", "off")          # off | cycle | on | flicker
raise_ = SHOT.get("raise", [0.0, 0.0])       # extra platform height (start, end)
lid_angle = SHOT.get("lid", 180)              # degrees open
show_cut = SHOT.get("cutaway", False)
show_proj = SHOT.get("projector", show_cut)
drips = SHOT.get("drips", False)
push = SHOT.get("push", 0.06)
orbit = math.radians(SHOT.get("orbit", 0))

for o in cutaway: o.hide_render = show_cut
for o in projector_objs: o.hide_render = not show_proj
if cam_name == "under":
    for o in cutaway + [walls["floor"], walls["left"], walls["back"]] + projector_objs:
        o.hide_render = True
lid.rotation_euler[0] = -math.radians(lid_angle)
lid.hide_render = lid_angle >= 180
wall_light.hide_render = cam_name not in ("hook",)

def smooth(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)

def state(t):
    """t in seconds -> (progress p, platform lift, exposing?)"""
    dur = FRAMES / FPS; u = t / dur
    if cycles <= 0:
        return p0 + (p1 - p0) * u, 0.0, glow_mode in ("on",)
    c = u * cycles; k = min(int(c), cycles - 1); ph = c - k
    if cycles > 25:  # time-lapse: continuous growth, light flickering
        return p0 + (p1 - p0) * u, 0.0, glow_mode != "off" and random.random() < 0.7
    expo = SHOT.get("expo", 0.42)
    if ph < expo:
        return p0 + (p1 - p0) * k / cycles, 0.0, glow_mode != "off"
    v = (ph - expo) / (1 - expo)
    return (p0 + (p1 - p0) * (k + smooth(v)) / cycles, lift_amp * math.sin(math.pi * v) ** 1.5, False)

meta = {"anchors": [], "events": [], "fps": FPS, "frames": FRAMES}
prev_expo = None; prev_lift = False
for f in range(FRAMES):
    t = f / FPS; u = f / max(1, FRAMES - 1)
    p, lift, expo = state(t)
    rz = raise_[0] + (raise_[1] - raise_[0]) * smooth(u)
    plat.location.z = ZF + p * PART_H + lift + rz
    glow.hide_render = not expo
    beam.hide_render = (not expo) or (not show_proj)
    uv_light.data.energy = 25 if expo else 0
    set_cam(cam_name, u, push, orbit)
    if drips:
        bottom = plat.location.z - PART_H
        for i, d in enumerate(drops):
            ph = (t * 0.9 + i * 0.27) % 1.0
            d.location = (-0.4 + i * 0.27, -0.3 + 0.1 * i, bottom - 0.02 - 1.8 * ph * ph)
            d.hide_render = d.location.z < RESIN_TOP
    # audio events
    if expo and not prev_expo: meta["events"].append({"t": t, "type": "expose"})
    if lift > 0.005 and not prev_lift: meta["events"].append({"t": t, "type": "lift"})
    prev_expo, prev_lift = expo, lift > 0.005
    bpy.context.view_layer.update()
    pts = {}
    for k, e in A.items():
        v = world_to_camera_view(sc, cam, e.matrix_world.translation)
        if 0 <= v.x <= 1 and 0 <= v.y <= 1 and v.z > 0:
            pts[k] = [round(v.x * W, 1), round((1 - v.y) * H_PX, 1)]
    meta["anchors"].append({"pts": pts, "p": p})
    sc.render.filepath = os.path.join(OUT, f"f_{f + 1:04d}.png")
    bpy.ops.render.render(write_still=True)

if cycles > 25:
    meta["events"].append({"t": 0, "type": "ticks", "rate": cycles / (FRAMES / FPS)})
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"))
