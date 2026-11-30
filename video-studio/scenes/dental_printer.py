"""Dental resin (DLP) 3D printer explainer scene (generic printer, no real brand).

  xvfb-run -a blender -b -P scenes/dental_printer.py -- OUT_DIR FRAMES ENGINE SHOT_JSON

The whole story lives in one scene; SHOT_JSON picks the moment:
  mode   : print (default) | scan | slice | micro | wash | cure | ready
  cam    : preset name, or [from, to] to glide between two presets (continuity)
  p      : [start, end] progress (print / scan / slice progress, 0..1)
  cycles, expo, lift, glow ("off|cycle|on|flicker"): layer exposure + peel cycles
  raise  : [start, end] extra platform height     lid: [start, end] lid lift (0 = closed)
  cutaway: open the body to show the projector    drips, part_removed, push, orbit
Writes OUT_DIR/f_0001.png ... plus OUT_DIR/meta.json (2D anchors per frame for
callout lines, progress p, and audio events)."""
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
MODE = SHOT.get("mode", "print")

def smooth(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)

# ================================================================= materials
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
    em = nt.nodes.new("ShaderNodeEmission"); em.name = "EM"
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
    wave.inputs["Scale"].default_value = 22.0
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.08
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

def led_panel_mat(name, rgb, strength, scale=26):
    """Grid of glowing LED dots on a dark panel (cure box walls)."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    ck = nt.nodes.new("ShaderNodeTexChecker"); ck.inputs["Scale"].default_value = scale
    ck.inputs["Color1"].default_value = (1, 1, 1, 1); ck.inputs["Color2"].default_value = (0, 0, 0, 1)
    em = nt.nodes.new("ShaderNodeEmission"); em.name = "EM"
    em.inputs[0].default_value = (*rgb, 1); em.inputs[1].default_value = strength
    df = nt.nodes.new("ShaderNodeBsdfDiffuse"); df.inputs[0].default_value = (0.08, 0.07, 0.12, 1)
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(ck.outputs["Fac"], mix.inputs[0])
    nt.links.new(df.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    return m

M = dict(
    body=mat("body", (0.93, 0.94, 0.97), 0.0, 0.22, coat=0.6),
    dark=mat("dark", (0.08, 0.085, 0.12), 0.2, 0.38),
    charcoal=mat("charcoal", (0.18, 0.19, 0.24), 0.1, 0.45),
    alu=mat("alu", (0.8, 0.82, 0.88), 0.9, 0.25),
    steel=mat("steel", (0.45, 0.48, 0.56), 0.8, 0.35),
    lid=mat("lid", (1.0, 0.42, 0.04), 0.0, 0.05, alpha=0.38, coat=1.0),
    resin=mat("resin", (0.95, 0.6, 0.18), 0.0, 0.08, alpha=0.5, coat=1.0),
    film=mat("film", (0.7, 0.85, 1.0), 0.0, 0.05, alpha=0.25),
    part=layered_mat("part", (0.96, 0.9, 0.78)),
    pcb=mat("pcb", (0.1, 0.45, 0.25), 0.1, 0.5),
    lens=mat("lens", (0.6, 0.7, 1.0), 0.0, 0.02, alpha=0.5, coat=1.0),
    chip=mat("chip", (0.6, 0.62, 0.75), 1.0, 0.12),
    cut=mat("cut", (0.9, 0.2, 0.12), 0.0, 0.5),              # cut faces of the cutaway
    led=glow_mat("led", (0.55, 0.25, 1.0), 25),
    beam=glow_mat("beam", (0.45, 0.2, 1.0), 2.2, transp=0.82),
    glow=glow_mat("layerglow", (0.8, 0.6, 1.0), 9),
    strip=glow_mat("strip", (0.6, 0.95, 1.0), 4),
    screen=glow_mat("screen", (0.05, 0.12, 0.3), 1.0),
    bar_bg=glow_mat("bar_bg", (0.25, 0.3, 0.45), 1.0),
    bar=glow_mat("bar", (0.2, 1.0, 0.85), 4),
    wall=mat("wall", (0.13, 0.42, 0.48), 0.0, 0.8),
    tiles=checker_mat("tiles", (0.93, 0.89, 0.8), (0.85, 0.8, 0.7), 40),
    wood=mat("wood", (0.5, 0.3, 0.17), 0.0, 0.55),
    bottle_a=mat("bottle_a", (0.95, 0.55, 0.1), 0.0, 0.2, coat=1),
    bottle_b=mat("bottle_b", (0.2, 0.4, 0.9), 0.0, 0.2, coat=1),
    bottle_c=mat("bottle_c", (0.92, 0.92, 0.95), 0.0, 0.2, coat=1),
    red=mat("red", (0.85, 0.12, 0.1), 0.0, 0.35),
    lamp=glow_mat("lamp", (1.0, 0.85, 0.55), 6),
    tablet_screen=glow_mat("tablet_screen", (0.1, 0.35, 0.6), 1.5),
    holo_fill=glow_mat("holo_fill", (0.2, 0.75, 1.0), 1.6, transp=0.72),
    holo_wire=glow_mat("holo_wire", (0.45, 0.95, 1.0), 5),
    holo_cone=glow_mat("holo_cone", (0.2, 0.7, 1.0), 1.2, transp=0.9),
    slice_plane=glow_mat("slice_plane", (0.6, 1.0, 1.0), 1.5, transp=0.88),
    slice_line=glow_mat("slice_line", (1.0, 1.0, 1.0), 12),
    glass=mat("glass", (0.85, 0.92, 1.0), 0.0, 0.03, alpha=0.18, coat=1.0),
    ipa=mat("ipa", (0.45, 0.75, 1.0), 0.0, 0.05, alpha=0.32, coat=1.0),
    ledpanel=led_panel_mat("ledpanel", (0.55, 0.25, 1.0), 0.0, scale=70),
    mono=mat("mono", (1.0, 0.62, 0.15), 0.0, 0.25, coat=1.0),
    pinit=mat("pinit", (0.6, 0.3, 1.0), 0.0, 0.3, emit=1.5, emit_rgb=(0.6, 0.3, 1.0)),
    bond=mat("bond", (1.0, 0.95, 0.8), 0.0, 0.3, emit=2.0, emit_rgb=(1.0, 0.9, 0.6)),
    micro_bg=mat("micro_bg", (0.35, 0.18, 0.05), 0.0, 0.9),
    flash=glow_mat("flash", (0.6, 0.3, 1.0), 0.0, transp=0.4),
    white=mat("white", (0.95, 0.95, 0.97), 0.0, 0.3),
)

# ================================================================= helpers
def _smooth_mesh(me):
    for p in me.polygons: p.use_smooth = True
    if hasattr(me, "use_auto_smooth"):
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(35)

def cuboid(name, x0, x1, y0, y1, z0, z1, m, bevel=0.025, pivot=None, segs=2):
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
        bv = o.modifiers.new("bev", "BEVEL"); bv.width = bevel; bv.segments = segs
        bv.limit_method = "ANGLE"
    _smooth_mesh(me)
    return o

def cyl(name, loc, r, depth, m, rot=(0, 0, 0), verts=28):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    _smooth_mesh(o.data)
    return o

def sphere(name, loc, r, m, segs=14):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=segs, ring_count=segs // 2 + 1)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None); sc.collection.objects.link(o)
    o.location = loc
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o

def parent_keep(child, parent):
    bpy.context.view_layer.update()
    child.parent = parent; child.matrix_parent_inverse = parent.matrix_world.inverted()

def boolean(o, cutter, op="INTERSECT", transfer=False):
    b = o.modifiers.new(cutter.name, "BOOLEAN"); b.operation = op; b.object = cutter; b.solver = "EXACT"
    if transfer: b.material_mode = "TRANSFER"
    return b

def helper_box(name, *bounds, pivot=None, m=None):
    o = cuboid(name, *bounds, m or M["dark"], 0, pivot=pivot)
    o.hide_render = True; o.display_type = "WIRE"
    return o

def hide(objs, flag=True):
    for o in objs:
        o.hide_render = flag; o.hide_viewport = flag

# ================================================================= lab set
cuboid("counter", -7.5, 7.5, -2.4, 2.6, -1.2, 0, M["wood"], 0.05)
cuboid("counter_front", -7.5, 7.5, -2.45, -2.4, -6, -1.2, M["dark"], 0)
cuboid("wall", -10, 10, 2.6, 2.8, -6, 12, M["wall"], 0)
cuboid("tiles", -10, 10, 2.55, 2.6, 0, 2.2, M["tiles"], 0)
cuboid("shelf", -4.5, -1.8, 1.9, 2.6, 4.6, 4.72, M["wood"], 0.02)
for i, (x, mm, h) in enumerate([(-4.2, "bottle_a", 0.75), (-3.7, "bottle_b", 0.6),
                                (-3.2, "bottle_c", 0.7), (-2.6, "bottle_a", 0.55)]):
    cyl(f"bottle{i}", (x, 2.2, 4.72 + h / 2), 0.2, h, M[mm])
    cyl(f"cap{i}", (x, 2.2, 4.72 + h + 0.06), 0.11, 0.12, M["dark"])
for i in range(5):  # warm bulbs along the shelf
    sphere(f"bulb{i}", (-4.4 + i * 0.6, 2.4, 5.6), 0.12, M["lamp"])
cyl("sign_rim", (2.9, 2.58, 5.4), 1.05, 0.06, M["red"], rot=(math.pi / 2, 0, 0), verts=40)
cyl("sign", (2.9, 2.55, 5.4), 0.95, 0.08, M["white"], rot=(math.pi / 2, 0, 0), verts=40)

# ================================================================= printer
BODY_TOP = 2.2
ZF = BODY_TOP + 0.04          # vat floor (film) height
RESIN_TOP = ZF + 0.22
BASE_Z = 0.16

plinth = cuboid("plinth", -1.42, 1.42, -1.22, 1.22, 0.0, BASE_Z + 0.04, M["charcoal"], 0.06, segs=3)
body = cuboid("body", -1.5, 1.5, -1.3, 1.3, BASE_Z, BODY_TOP, M["body"], 0.24, segs=6)
body.data.materials.append(M["cut"])
so = body.modifiers.new("shell", "SOLIDIFY"); so.thickness = 0.07; so.offset = -1; so.use_even_offset = True
vat_hole = helper_box("vat_hole", -1.08, 1.08, -0.8, 0.8, BODY_TOP - 0.4, BODY_TOP + 0.5)
boolean(body, vat_hole, "DIFFERENCE")
cut_box = helper_box("cut_box", -1.25, 1.8, -1.8, 0.92, BASE_Z + 0.16, BODY_TOP - 0.15, m=M["cut"])
cut_mod = boolean(body, cut_box, "DIFFERENCE", transfer=True)

# front touchscreen with a live progress bar + light strip
bezel = cuboid("bezel", 0.3, 1.25, -1.33, -1.27, 1.1, 1.85, M["dark"], 0.03)
scr = cuboid("screen", 0.36, 1.19, -1.335, -1.33, 1.16, 1.79, M["screen"], 0)
bar_bg = cuboid("bar_bg", 0.45, 1.1, -1.34, -1.335, 1.3, 1.36, M["bar_bg"], 0)
bar = cuboid("bar", 0.45, 1.1, -1.345, -1.34, 1.3, 1.36, M["bar"], 0, pivot=(0.45, -1.342, 1.33))
icon = cuboid("screen_icon", 0.62, 0.93, -1.34, -1.335, 1.46, 1.68, M["bar"], 0)
strip = cuboid("strip", -1.25, 1.25, -1.335, -1.31, 0.3, 0.34, M["strip"], 0)
front_bits = [bezel, scr, bar_bg, bar, icon, strip]

# Z tower (part of the body) with a slot for the arm
tower = cuboid("tower", -0.55, 0.55, 0.9, 1.3, BODY_TOP - 0.2, 5.45, M["body"], 0.16, segs=5)
slot = cuboid("slot", -0.14, 0.14, 0.88, 0.92, BODY_TOP + 0.05, 5.25, M["dark"], 0.01)

# vat: black frame with handles, clear film floor, resin
vat_parts = [
    cuboid("vat_l", -1.06, -0.98, -0.76, 0.76, BODY_TOP - 0.05, ZF + 0.3, M["dark"], 0.015),
    cuboid("vat_r", 0.98, 1.06, -0.76, 0.76, BODY_TOP - 0.05, ZF + 0.3, M["dark"], 0.015),
    cuboid("vat_b", -1.06, 1.06, 0.68, 0.76, BODY_TOP - 0.05, ZF + 0.3, M["dark"], 0.015),
]
vat_front = cuboid("vat_f", -1.06, 1.06, -0.76, -0.68, BODY_TOP - 0.05, ZF + 0.3, M["dark"], 0.015)
for sx in (-1, 1):
    vat_parts.append(cyl(f"vat_handle{sx}", (sx * 1.13, 0, ZF + 0.18), 0.05, 0.6, M["charcoal"], rot=(math.pi / 2, 0, 0)))
film = cuboid("vat_film", -0.98, 0.98, -0.68, 0.68, ZF - 0.01, ZF, M["film"], 0)
resin = cuboid("resin", -0.975, 0.975, -0.675, 0.675, ZF, RESIN_TOP, M["resin"], 0)

# build platform on its arm
plat = cuboid("plat", -0.85, 0.85, -0.58, 0.58, ZF, ZF + 0.09, M["alu"], 0.035, pivot=(0, 0, ZF), segs=3)
arm = cuboid("arm", -0.16, 0.16, 0.0, 0.9, ZF + 0.09, ZF + 0.33, M["alu"], 0.04, segs=3); parent_keep(arm, plat)
knob = cyl("knob", (0, 0.15, ZF + 0.45), 0.17, 0.24, M["charcoal"]); parent_keep(knob, plat)
knob_cap = cyl("knob_cap", (0, 0.15, ZF + 0.58), 0.12, 0.03, M["alu"]); parent_keep(knob_cap, plat)

# orange UV-blocking lid (lifts straight up)
lid = cuboid("lid", -1.46, 1.46, -1.28, 0.88, BODY_TOP, BODY_TOP + 2.75, M["lid"], 0.2, segs=5,
             pivot=(0, 0, BODY_TOP))
ls = lid.modifiers.new("shell", "SOLIDIFY"); ls.thickness = 0.03
lid_handle = cuboid("lid_handle", -0.5, 0.5, -1.33, -1.27, BODY_TOP + 0.25, BODY_TOP + 0.33, M["charcoal"], 0.02)
parent_keep(lid_handle, lid)

# ---- projector inside the body
LENS_Z = 1.35
proj = [
    cuboid("pcb", -1.25, -1.1, -0.35, 0.35, 0.55, 1.25, M["pcb"], 0.01),
    cuboid("uv_led", -1.1, -1.02, -0.15, 0.15, 0.75, 1.05, M["led"], 0.01),
    cuboid("optics", -1.0, -0.35, -0.2, 0.2, 0.78, 1.02, M["dark"], 0.02),
    cuboid("led_beam", -0.35, -0.05, -0.07, 0.07, 0.85, 0.95, M["beam"], 0),
    cuboid("dmd_pcb", -0.3, 0.3, -0.3, 0.3, 0.6, 0.68, M["pcb"], 0.01),
    cyl("lens_barrel", (0, 0, 1.12), 0.2, 0.36, M["dark"]),
    cyl("lens_glass", (0, 0, LENS_Z - 0.04), 0.17, 0.06, M["lens"]),
    cyl("proj_stand", (0, 0, 0.42), 0.35, 0.4, M["steel"]),
]
dmd = cuboid("dmd", -0.2, 0.2, -0.2, 0.2, 0.86, 0.9, M["chip"], 0.005)
dmd.rotation_euler[1] = math.radians(-35); proj.append(dmd)

def frustum(name, z0, r0, z1, rx, ry, m, cap=True):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new(v) for v in [(-r0, -r0, z0), (r0, -r0, z0), (r0, r0, z0), (-r0, r0, z0),
                                     (-rx, -ry, z1), (rx, -ry, z1), (rx, ry, z1), (-rx, ry, z1)]]
    faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)] + ([(4, 5, 6, 7)] if cap else [])
    for f in faces: bm.faces.new([vs[i] for i in f])
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    return o
beam = frustum("beam", LENS_Z, 0.12, ZF - 0.012, 0.9, 0.62, M["beam"]); proj.append(beam)

# ================================================================= dental arch
PART_H = 0.55
def build_arch():
    mb = bpy.data.metaballs.new("arch_mb"); mb.resolution = 0.032; mb.render_resolution = 0.032
    mb.threshold = 0.6
    o = bpy.data.objects.new("arch_mb", mb); sc.collection.objects.link(o)
    kinds = [("inc", .075, .035, .12), ("inc", .06, .033, .11), ("can", .055, .055, .14),
             ("pre", .06, .07, .1), ("pre", .06, .07, .1), ("mol", .085, .09, .095), ("mol", .08, .088, .09)]
    def arch_pt(th):
        return Vector((0.66 * math.sin(th), -0.5 * math.cos(th) + 0.12, 0))
    ths = []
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
        if kind in ("mol", "pre"):
            n = 4 if kind == "mol" else 2
            for c in range(n):
                off = Vector(((c % 2 - 0.5) * hw * 1.1, ((c // 2) - 0.5) * tk * 1.1 if n == 4 else (c - 0.5) * tk, 0))
                off.rotate(q)
                b = mb.elements.new(type="BALL"); b.co = p + off + Vector((0, 0, -0.45)); b.radius = hw * 0.58
        if kind == "can":
            b = mb.elements.new(type="BALL"); b.co = p + Vector((0, 0, -0.47)); b.radius = 0.06
    for i in range(29):
        th = -1.45 + i * (2.9 / 28)
        e = mb.elements.new(type="ELLIPSOID"); e.co = arch_pt(th) + Vector((0, 0, -0.17))
        e.radius = 1.0; e.size_x = e.size_y = 0.16; e.size_z = 0.19
    for i in range(29):
        th = -1.45 + i * (2.9 / 28)
        e = mb.elements.new(type="CUBE"); e.co = arch_pt(th) + Vector((0, 0, -0.07))
        e.radius = 0.05; e.size_x = e.size_y = 0.11; e.size_z = 0.05
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    a = bpy.context.object; a.name = "arch"
    a.data.materials.clear(); a.data.materials.append(M["part"])
    for p in a.data.polygons: p.use_smooth = True
    return a
arch = build_arch()
ARCH_MESH = arch.data
arch.location = (0, 0, ZF)      # local z=0 at platform underside
parent_keep(arch, plat)

cured_zone = helper_box("cured_zone", -3, 3, -3, 3, ZF, 9, pivot=(0, 0, ZF))  # bottom = lowest printed layer
boolean(arch, cured_zone)
slab = helper_box("slab", -3, 3, -3, 3, ZF - 0.004, ZF + 0.024)  # dips below the cured face so it shows from under
glow = bpy.data.objects.new("layer_glow", ARCH_MESH.copy()); sc.collection.objects.link(glow)
glow.data.materials.clear(); glow.data.materials.append(M["glow"])
glow.matrix_world = arch.matrix_world.copy(); parent_keep(glow, plat)
boolean(glow, slab)

drops = [sphere(f"drop{i}", (0, 0, -10), 0.025, M["resin"], 12) for i in range(4)]
for d in drops: d.scale = (1, 1, 1.6)

def model_copy(name, loc, scale=1.0, m=None, data=None):
    """Finished model, teeth up (as the dentist sees it)."""
    o = bpy.data.objects.new(name, data or ARCH_MESH); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (math.pi, 0, 0); o.scale = (scale,) * 3
    if m:
        o.data = ARCH_MESH.copy(); o.data.materials.clear(); o.data.materials.append(m)
    return o

# ================================================================= scan + slice (hologram over a tablet)
HOLO = Vector((2.8, -0.6, 0.55))
cuboid("tablet", 2.15, 3.45, -1.15, -0.05, 0.0, 0.07, M["dark"], 0.03)
cuboid("tablet_screen", 2.22, 3.38, -1.08, -0.12, 0.07, 0.075, M["tablet_screen"], 0)
holo_root = empty("holo_root", HOLO)
holo_root.scale = (1.15,) * 3
scan_zone = helper_box("scan_zone", -3, 0, -3, 3, -3, 3, pivot=(0, 0, 0)); parent_keep(scan_zone, holo_root)
hslab = helper_box("hslab", -3, 3, -3, 3, -0.004, 0.004, pivot=(0, 0, 0)); parent_keep(hslab, holo_root)
holo_fill = model_copy("holo_fill", HOLO, 1.0, M["holo_fill"]); parent_keep(holo_fill, holo_root)
holo_wire = model_copy("holo_wire", HOLO, 1.0, M["holo_wire"]); parent_keep(holo_wire, holo_root)
holo_line = model_copy("holo_line", HOLO, 1.0, M["slice_line"]); parent_keep(holo_line, holo_root)
for o in (holo_fill, holo_wire): boolean(o, scan_zone)
dec = holo_wire.modifiers.new("dec", "DECIMATE"); dec.ratio = 0.05
wf = holo_wire.modifiers.new("wire", "WIREFRAME"); wf.thickness = 0.007
boolean(holo_line, hslab)
slice_plane = cuboid("slice_plane", -0.78, 0.78, -0.75, 0.5, -0.003, 0.003, M["slice_plane"], 0, pivot=(0, 0, 0))
parent_keep(slice_plane, holo_root)
holo_cone = frustum("holo_cone", 0.075, 0.45, 0.45, 0.75, 0.7, M["holo_cone"], cap=False)
holo_cone.location = (HOLO.x, HOLO.y, 0)
# intraoral scanner wand
wand = empty("wand", (HOLO.x, HOLO.y - 0.15, 1.55))
wand_parts = [cyl("wand_body", (HOLO.x + 0.28, HOLO.y - 0.15, 1.62), 0.065, 0.62, M["white"], rot=(0, math.radians(70), 0)),
              cuboid("wand_head", HOLO.x - 0.08, HOLO.x + 0.12, HOLO.y - 0.24, HOLO.y - 0.06, 1.48, 1.58, M["white"], 0.03),
              cuboid("wand_window", HOLO.x - 0.05, HOLO.x + 0.09, HOLO.y - 0.21, HOLO.y - 0.09, 1.475, 1.48, M["holo_wire"], 0)]
scan_beam = frustum("scan_beam", 1.475, 0.06, 0.95, 0.25, 0.2, M["holo_cone"], cap=False)
scan_beam.location = (HOLO.x + 0.02, HOLO.y - 0.15, 0); scan_beam.scale = (1, 1, 1)
for o in wand_parts: parent_keep(o, wand)
parent_keep(scan_beam, wand)
holo_objs = [holo_fill, holo_wire, holo_line, slice_plane, holo_cone] + wand_parts + [scan_beam]

# ================================================================= post-processing machines
WASH = Vector((4.7, 0.5, 0)); CURE = Vector((-4.7, 0.5, 0)); READY = Vector((0, -1.95, 0))
wash_objs = [
    cuboid("wash_base", WASH.x - 0.8, WASH.x + 0.8, WASH.y - 0.8, WASH.y + 0.8, 0, 0.38, M["body"], 0.12, segs=4),
    cuboid("wash_band", WASH.x - 0.78, WASH.x + 0.78, WASH.y - 0.81, WASH.y - 0.79, 0.1, 0.16, M["strip"], 0),
    cyl("wash_tank", (WASH.x, WASH.y, 1.05), 0.72, 1.35, M["glass"], verts=40),
    cyl("wash_liquid", (WASH.x, WASH.y, 0.95), 0.68, 1.1, M["ipa"], verts=40),
    cyl("wash_rim", (WASH.x, WASH.y, 1.74), 0.75, 0.06, M["charcoal"], verts=40),
]
basket = cyl("wash_basket", (WASH.x, WASH.y, 0.55), 0.52, 0.03, M["steel"], verts=32)
wash_model = model_copy("wash_model", WASH + Vector((0, 0.11, 0.57)), 0.95); parent_keep(wash_model, basket)
bubbles = [sphere(f"bubble{i}", (0, 0, -10), 0.03, M["glass"], 10) for i in range(12)]

cure_objs = [
    cuboid("cure_floor", CURE.x - 0.95, CURE.x + 0.95, CURE.y - 0.9, CURE.y + 0.9, 0, 0.14, M["body"], 0.06),
    cuboid("cure_back", CURE.x - 0.95, CURE.x + 0.95, CURE.y + 0.78, CURE.y + 0.9, 0, 1.75, M["body"], 0.06),
    cuboid("cure_left", CURE.x - 0.95, CURE.x - 0.83, CURE.y - 0.9, CURE.y + 0.9, 0, 1.75, M["body"], 0.06),
    cuboid("cure_right", CURE.x + 0.83, CURE.x + 0.95, CURE.y - 0.9, CURE.y + 0.9, 0, 1.75, M["body"], 0.06),
    cuboid("cure_top", CURE.x - 0.95, CURE.x + 0.95, CURE.y - 0.9, CURE.y + 0.9, 1.63, 1.75, M["body"], 0.06),
    cuboid("cure_led_b", CURE.x - 0.82, CURE.x + 0.82, CURE.y + 0.76, CURE.y + 0.78, 0.16, 1.6, M["ledpanel"], 0),
    cuboid("cure_led_l", CURE.x - 0.83, CURE.x - 0.81, CURE.y - 0.85, CURE.y + 0.77, 0.16, 1.6, M["ledpanel"], 0),
    cuboid("cure_led_r", CURE.x + 0.81, CURE.x + 0.83, CURE.y - 0.85, CURE.y + 0.77, 0.16, 1.6, M["ledpanel"], 0),
    cuboid("cure_led_t", CURE.x - 0.82, CURE.x + 0.82, CURE.y - 0.85, CURE.y + 0.77, 1.61, 1.63, M["ledpanel"], 0),
]
turntable = cyl("cure_turntable", (CURE.x, CURE.y, 0.18), 0.55, 0.06, M["steel"], verts=40)
cure_model = model_copy("cure_model", CURE + Vector((0, 0.12, 0.21)), 1.0); parent_keep(cure_model, turntable)
bpy.ops.object.light_add(type="POINT", location=(CURE.x, CURE.y, 1.0))
cure_light = bpy.context.object; cure_light.data.color = (0.6, 0.3, 1.0); cure_light.data.energy = 0

pedestal = cyl("pedestal", (READY.x, READY.y, 0.12), 0.95, 0.24, M["white"], verts=48)
ped_ring = cyl("ped_ring", (READY.x, READY.y, 0.245), 0.97, 0.02, M["red"], verts=48)
ready_spin = empty("ready_spin", (READY.x, READY.y, 0.25))
ready_model = model_copy("ready_model", READY + Vector((0, 0.12, 0.255)), 1.0); parent_keep(ready_model, ready_spin)
ready_objs = [pedestal, ped_ring, ready_model]

# ================================================================= micro (chemistry) set, far away
MX = Vector((60, 0, 2.0))
micro_objs = [cuboid("micro_bg", MX.x - 6, MX.x + 6, MX.y + 2.5, MX.y + 2.6, MX.z - 6, MX.z + 6, M["micro_bg"], 0)]
rng = random.Random(7)
monos, monos_base = [], []
for i in range(54):
    p = MX + Vector((rng.uniform(-1.05, 1.05), rng.uniform(-0.45, 0.6), rng.uniform(-1.75, 1.75)))
    monos.append(sphere(f"mono{i}", p, 0.085, M["mono"], 14)); monos_base.append(p.copy())
pinits = []
for i in range(9):
    p = MX + Vector((rng.uniform(-1.0, 1.0), rng.uniform(-0.4, 0.5), rng.uniform(-1.7, 1.7)))
    pinits.append(sphere(f"pinit{i}", p, 0.055, M["pinit"], 12))
pairs = set()
for i, a in enumerate(monos_base):
    near = sorted(range(len(monos_base)), key=lambda j: (monos_base[j] - a).length)[1:3]
    for j in near:
        if (monos_base[j] - a).length < 0.75: pairs.add((min(i, j), max(i, j)))
pairs = sorted(pairs)
bonds = []
for k, (i, j) in enumerate(pairs):
    b = cyl(f"bond{k}", (0, 0, -20), 0.022, 1.0, M["bond"], verts=8)
    zmin = min(monos_base[i].z, monos_base[j].z) - MX.z
    bonds.append((b, i, j, 0.9 + (zmin + 1.8) / 3.6 * 1.6 + rng.uniform(0, 0.25)))
flash = cuboid("micro_flash", MX.x - 3, MX.x + 3, MX.y - 2, MX.y + 2.4, MX.z - 2.4, MX.z - 2.3, M["flash"], 0)
micro_objs += monos + pinits + [b[0] for b in bonds] + [flash]
bpy.ops.object.light_add(type="AREA", location=(MX.x - 2, MX.y - 4, MX.z + 3))
micro_key = bpy.context.object; micro_key.data.energy = 600; micro_key.data.size = 4
micro_key.rotation_euler = (MX - micro_key.location).to_track_quat("-Z", "Y").to_euler()
bpy.ops.object.light_add(type="POINT", location=(MX.x, MX.y - 0.5, MX.z - 2.0))
micro_uv = bpy.context.object; micro_uv.data.color = (0.6, 0.3, 1.0); micro_uv.data.energy = 0

# ================================================================= anchors (for callout lines)
A = {
    "platform": empty("A_platform", (0.85, -0.58, ZF + 0.05), plat),
    "part": empty("A_part", (0.55, -0.15, ZF - 0.3), plat),
    "teeth": empty("A_teeth", (0.0, -0.38, ZF - 0.45), plat),
    "resin": empty("A_resin", (-0.75, -0.6, RESIN_TOP - 0.02)),
    "film": empty("A_film", (0.7, -0.6, ZF - 0.005)),
    "vat": empty("A_vat", (1.06, -0.76, ZF + 0.2)),
    "led": empty("A_led", (-1.06, 0.0, 0.9)),
    "dmd": empty("A_dmd", (0.0, 0.0, 0.88)),
    "lens": empty("A_lens", (0.18, 0.0, 1.2)),
    "beam": empty("A_beam", (0.35, -0.25, 1.85)),
    "glow": empty("A_glow", (0.0, -0.38, ZF)),
    "lid": empty("A_lid", (1.3, -1.28, BODY_TOP + 1.6), lid),
    "screen": empty("A_screen", (0.78, -1.34, 1.33)),
    "strip": empty("A_strip", (-0.9, -1.335, 0.32)),
    "holo": empty("A_holo", (HOLO.x - 0.35, HOLO.y - 0.4, HOLO.z + 0.45)),
    "wand": empty("A_wand", (HOLO.x + 0.1, HOLO.y - 0.24, 1.55), wand),
    "slice": empty("A_slice", (HOLO.x + 0.7, HOLO.y - 0.5, HOLO.z)),
    "mono": empty("A_mono", (0, 0, 0)),
    "pinit": empty("A_pinit", (0, 0, 0)),
    "chain": empty("A_chain", (0, 0, 0)),
    "wash": empty("A_wash", (WASH.x - 0.6, WASH.y - 0.55, 1.2)),
    "cure": empty("A_cure", (CURE.x + 0.82, CURE.y - 0.5, 1.2)),
    "ready": empty("A_ready", (READY.x + 0.4, READY.y - 0.3, 0.75)),
}

# ================================================================= lights / world / camera
def area(loc, energy, size, color=(1, 1, 1), target=(0, 0, 2.3)):
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.object; l.data.energy = energy; l.data.size = size; l.data.color = color
    d = Vector(target) - Vector(loc); l.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return l
area((-5, -6, 8), 700, 5, (1.0, 0.92, 0.8))
area((6, -4, 3), 260, 4, (0.6, 0.75, 1.0))
area((0, 5, 7), 450, 3, (1.0, 0.95, 0.9))
area((0, -3, 9), 350, 8, (1.0, 0.95, 0.85), target=(0, 2.7, 4))
area((7, -5, 5), 350, 4, (1.0, 0.95, 0.9), target=WASH + Vector((0, 0, 1)))
area((-7, -5, 5), 350, 4, (1.0, 0.95, 0.9), target=CURE + Vector((0, 0, 1)))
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

V = Vector
# camera presets: name -> (position, look-at, lens, f-stop or None)
CAMS = {
    "hook":        ((3.4, -10.5, 4.4), (0.2, 0, 2.9), 32, None),
    "hook_close":  ((2.6, -8.2, 4.2), (0.1, 0, 3.0), 32, None),
    "tablet_wide": ((4.6, -4.6, 2.9), (2.8, -0.6, 0.9), 30, 3.0),
    "tablet":      ((3.75, -3.15, 1.85), (2.8, -0.6, 0.95), 32, 2.4),
    "tablet_close": ((3.5, -2.75, 1.75), (2.8, -0.6, 0.85), 32, 2.4),
    "lid_wide":    ((2.6, -7.4, 4.8), (0, 0, 3.1), 30, None),
    "vat_top":     ((1.4, -3.4, 4.5), (0, -0.1, 2.5), 28, 3.0),
    "resin":       ((1.3, -2.7, 3.75), (0.0, -0.15, 2.35), 28, 2.5),
    "projector":   ((2.6, -4.4, 1.9), (-0.2, 0, 1.45), 26, 4.0),
    "micro_wide":  ((MX.x + 1.2, -6.2, MX.z + 0.9), (MX.x, 0, MX.z), 35, 4.0),
    "micro":       ((MX.x + 0.7, -4.4, MX.z + 0.5), (MX.x, 0, MX.z), 35, 3.0),
    "under":       ((0.0, -0.05, 1.05), (0.0, 0.0, 3.0), 18, None),
    "side":        ((4.0, -2.6, 2.75), (0.0, 0, 2.55), 30, 3.0),
    "platform":    ((1.9, -3.6, 3.15), (0.0, 0, 2.6), 30, 2.0),
    "platform_low": ((1.6, -3.4, 2.5), (0.0, 0, 2.65), 30, 2.0),
    "wide":        ((3.0, -6.4, 3.2), (0.0, 0, 2.3), 28, 4.0),
    "wide2":       ((-2.6, -6.2, 3.4), (0.0, 0, 2.4), 28, 4.0),
    "finale":      ((1.8, -3.9, 2.75), (0.0, 0, 3.05), 30, 2.2),
    "finale_out":  ((3.6, -5.4, 2.4), (2.0, 0.2, 2.2), 30, 2.5),
    "wash":        ((5.75, -3.1, 2.4), (4.7, 0.5, 1.0), 30, 2.6),
    "wash_close":  ((5.3, -2.3, 1.75), (4.7, 0.5, 0.95), 30, 2.2),
    "cure":        ((-3.8, -3.2, 2.2), (-4.7, 0.5, 0.9), 30, 2.6),
    "cure_close":  ((-4.25, -2.45, 1.55), (-4.7, 0.5, 0.75), 30, 2.2),
    "ready":       ((1.3, -5.6, 1.7), (0.0, -1.95, 0.55), 35, 2.0),
    "ready_close": ((0.85, -4.6, 1.3), (0.0, -1.95, 0.5), 35, 1.8),
}

def set_cam(spec, t01, push=0.0, orbit=0.0):
    a, b = (spec, spec) if isinstance(spec, str) else spec
    pa, ta, la, fa = CAMS[a]; pb, tb, lb, fb = CAMS[b]
    s = smooth(t01) if a != b else t01
    pos = V(pa).lerp(V(pb), s); tgt = V(ta).lerp(V(tb), s)
    d = pos - tgt
    d.rotate(Quaternion((0, 0, 1), orbit * (t01 - 0.5)))
    cam.location = tgt + d * (1 - push * t01)
    cam_target.location = tgt
    cam_data.lens = la + (lb - la) * s
    cam_data.clip_start = 0.02
    f = fb or fa
    cam_data.dof.use_dof = bool(f)
    if f:
        cam_data.dof.focus_object = cam_target; cam_data.dof.aperture_fstop = f
    tc.up_axis = "UP_X" if "under" in (a, b) else "UP_Y"

# ================================================================= render settings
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

# ================================================================= per-shot setup
cam_spec = SHOT.get("cam", "hook")
p0, p1 = SHOT.get("p", [1.0, 1.0])
cycles = SHOT.get("cycles", 0)
lift_amp = SHOT.get("lift", 0.0)
glow_mode = SHOT.get("glow", "off")
raise_ = SHOT.get("raise", [0.0, 0.0])
lid_ = SHOT.get("lid", [4.0, 4.0])          # lid lift; >= 3.5 means fully open (hidden)
show_cut = SHOT.get("cutaway", False)
show_proj = SHOT.get("projector", show_cut)
drips = SHOT.get("drips", False)
push = SHOT.get("push", 0.05)
orbit = math.radians(SHOT.get("orbit", 0))
part_removed = SHOT.get("part_removed", MODE in ("wash", "cure", "ready"))
EXPO = SHOT.get("expo", 0.42)

cut_mod.show_render = cut_mod.show_viewport = show_cut
hide(front_bits, show_cut)
hide([vat_front], show_cut)
hide(proj, not show_proj)
hide(holo_objs, MODE not in ("scan", "slice"))
hide(wand_parts + [scan_beam], MODE != "scan")
hide([slice_plane, holo_line], MODE != "slice")
hide(micro_objs, MODE != "micro")
hide([wash_model] + bubbles, MODE != "wash")
hide([cure_model], MODE != "cure")
hide(ready_objs, MODE != "ready")
hide([arch], part_removed)
hide(drops, not drips)
if "under" in ([cam_spec] if isinstance(cam_spec, str) else cam_spec):
    hide([body, plinth, lid, lid_handle, tower, slot] + front_bits + proj)
M["ledpanel"].node_tree.nodes["EM"].inputs[1].default_value = 6.0 if MODE == "cure" else 0.0
cure_light.data.energy = 120 if MODE == "cure" else 0

def print_state(t):
    """seconds -> (progress p, platform lift, exposing?)"""
    dur = FRAMES / FPS; u = t / dur
    if cycles <= 0:
        return p0 + (p1 - p0) * u, 0.0, glow_mode == "on"
    c = u * cycles; k = min(int(c), cycles - 1); ph = c - k
    if cycles > 25:  # time-lapse: continuous growth, light flickering
        return p0 + (p1 - p0) * u, 0.0, glow_mode != "off" and random.random() < 0.7
    if ph < EXPO:
        return p0 + (p1 - p0) * k / cycles, 0.0, glow_mode != "off"
    v = (ph - EXPO) / (1 - EXPO)
    return p0 + (p1 - p0) * (k + smooth(v)) / cycles, lift_amp * math.sin(math.pi * v) ** 1.5, False

strip_em = M["strip"].node_tree.nodes["EM"]
meta = {"anchors": [], "events": [], "fps": FPS, "frames": FRAMES}
prev_expo = None; prev_lift = False; bonds_seen = set()
for f in range(FRAMES):
    t = f / FPS; u = f / max(1, FRAMES - 1)
    # ---- printer
    if MODE == "print":
        p, lift, expo = print_state(t)
    else:
        p, lift, expo = p0 + (p1 - p0) * u, 0.0, False
    pp = p if MODE == "print" else 1.0          # print progress shown by the printer itself
    rz = raise_[0] + (raise_[1] - raise_[0]) * smooth(u)
    plat.location.z = ZF + pp * PART_H + lift + rz
    cured_zone.location.z = plat.location.z - pp * PART_H - 0.0005
    lz = lid_[0] + (lid_[1] - lid_[0]) * smooth(u)
    lid.location.z = BODY_TOP + lz
    lid.hide_render = lid_handle.hide_render = lz >= 3.5 or "under" in str(cam_spec)
    glow.hide_render = not expo
    beam.hide_render = (not expo) or (not show_proj)
    uv_light.data.energy = 25 if expo else 0
    bar.scale.x = max(0.02, pp)
    strip_em.inputs[0].default_value = (0.7, 0.35, 1.0, 1) if expo else (0.6, 0.95, 1.0, 1)
    if drips:
        bottom = plat.location.z - PART_H
        for i, d in enumerate(drops):
            ph = (t * 0.9 + i * 0.27) % 1.0
            d.location = (-0.4 + i * 0.27, -0.3 + 0.1 * i, bottom - 0.02 - 1.8 * ph * ph)
            d.hide_render = d.location.z < RESIN_TOP
    # ---- scan / slice hologram
    if MODE in ("scan", "slice"):
        holo_root.rotation_euler[2] = math.radians(-25 + 30 * u)
        if MODE == "scan":
            sx = -0.85 + 1.75 * p
            scan_zone.location = (HOLO.x + sx, HOLO.y, HOLO.z)
            wand.location.x = HOLO.x + sx
            wand.location.z = 1.55 + 0.04 * math.sin(t * 9)
        else:
            scan_zone.location = (HOLO.x + 2.0, HOLO.y, HOLO.z)
            zz = 0.004 + p * (PART_H - 0.008)
            hslab.location = (HOLO.x, HOLO.y, HOLO.z + zz)
            slice_plane.location = (HOLO.x, HOLO.y, HOLO.z + zz)
    # ---- micro chemistry
    if MODE == "micro":
        fl = 0.0 if t < 0.8 else (0.6 + 0.4 * math.sin(t * 30)) * min(1, (t - 0.8) * 4)
        M["flash"].node_tree.nodes["EM"].inputs[1].default_value = 3.0 * fl
        micro_uv.data.energy = 300 * fl
        frozen = {}
        for (b, i, j, tb) in bonds:
            for q in (i, j): frozen[q] = min(frozen.get(q, 99), tb)
        for i, (m_, base) in enumerate(zip(monos, monos_base)):
            tt = min(t, frozen.get(i, 99))
            m_.location = base + Vector((0.05 * math.sin(tt * 7 + i), 0.04 * math.sin(tt * 5 + i * 1.7),
                                         0.05 * math.cos(tt * 6 + i * 0.9)))
        for k, pi_ in enumerate(pinits):
            pi_.scale = (1 + (0.6 * fl if (t * 3 + k) % 2 < 1 else 0),) * 3
        for k, (b, i, j, tb) in enumerate(bonds):
            if t < tb:
                b.hide_render = True; continue
            b.hide_render = False
            a_, c_ = monos[i].location, monos[j].location
            d = c_ - a_; grow = min(1.0, (t - tb) / 0.12)
            b.location = a_ + d * 0.5 * grow
            b.scale = (1, 1, d.length * grow)
            b.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
            if k not in bonds_seen:
                bonds_seen.add(k)
                if len(bonds_seen) % 3 == 1: meta["events"].append({"t": t, "type": "bond"})
        A["mono"].location = monos[max(range(len(monos)), key=lambda q: monos_base[q].z)].location
        A["pinit"].location = pinits[3].location
        fb = min(bonds, key=lambda x: x[3])
        A["chain"].location = fb[0].location if t >= fb[3] else Vector((0, 0, -50))
    # ---- wash / cure / ready
    if MODE == "wash":
        basket.rotation_euler[2] = t * 2.2
        for i, bb in enumerate(bubbles):
            ph = (t * 0.6 + i / len(bubbles)) % 1.0
            ang = i * 2.4 + t
            bb.location = (WASH.x + 0.5 * math.cos(ang) * (0.3 + 0.7 * (i % 3) / 2),
                           WASH.y + 0.5 * math.sin(ang) * (0.3 + 0.7 * (i % 3) / 2), 0.6 + ph * 0.85)
    if MODE == "cure":
        turntable.rotation_euler[2] = t * 1.2
    if MODE == "ready":
        ready_spin.rotation_euler[2] = math.radians(-30) + t * 0.9
    # ---- camera
    set_cam(cam_spec, u, push, orbit)
    # ---- audio events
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

if MODE == "print" and cycles > 25:
    meta["events"].append({"t": 0, "type": "ticks", "rate": cycles / (FRAMES / FPS)})
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"))
