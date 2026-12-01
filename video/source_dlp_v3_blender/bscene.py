# Blender (Cycles) version of the DLP dental printer explainer.
# Usage: blender -b --factory-startup -P bscene.py -- <outdir> <startFrame> <endFrame> [step]
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/bframes'
F0 = int(argv[1]) if len(argv) > 1 else 0
F1 = int(argv[2]) if len(argv) > 2 else 1
STEP = int(argv[3]) if len(argv) > 3 else 1
SAMPLES = int(os.environ.get('SAMPLES', '16'))
RW, RH = int(os.environ.get('BW', '540')), int(os.environ.get('BH', '960'))
os.makedirs(OUT, exist_ok=True)

# ---------------- utils ----------------
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def lerp(a, b, t): return a + (b - a) * t
def smooth(t): t = clamp(t); return t * t * (3 - 2 * t)
def ease(a, b, t): return smooth((t - a) / (b - a))
def back_out(t):
    t = clamp(t); s = 1.7; return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2
def fract(x): return x - math.floor(x)
def B(x, y, z): return Vector((x, -z, y))          # three.js (Y-up) -> Blender (Z-up)
def lin(h):
    c = [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
    return tuple(((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)

# ---------------- scene setup ----------------
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
ENGINE = os.environ.get('ENGINE', 'EEVEE')
S.render.engine = 'CYCLES' if ENGINE == 'CYCLES' else 'BLENDER_EEVEE'
E = S.eevee
E.taa_render_samples = int(os.environ.get('TAA', '24')); E.use_gtao = True; E.gtao_distance = 1.5; E.use_soft_shadows = True
E.shadow_cube_size = '1024'; E.shadow_cascade_size = '2048'; E.use_bloom = True; E.bloom_intensity = 0.04; E.bloom_threshold = 1.2
E.use_ssr = True; E.use_ssr_refraction = False
S.render.film_transparent = False
S.render.use_persistent_data = True
if os.environ.get('FAST'): E.use_ssr = False; E.use_soft_shadows = False; E.shadow_cube_size = '512'
S.cycles.device = 'CPU'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = False
S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = 0.05
S.cycles.max_bounces = 4; S.cycles.diffuse_bounces = 2; S.cycles.glossy_bounces = 2; S.cycles.transparent_max_bounces = 8
S.cycles.transmission_bounces = 2; S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False
S.cycles.sample_clamp_indirect = 3.0
S.render.resolution_x, S.render.resolution_y = RW, RH; S.render.resolution_percentage = 100
S.render.image_settings.file_format = 'PNG'
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'
S.render.use_freestyle = os.environ.get('FREESTYLE', '1') == '1'
S.render.line_thickness_mode = 'ABSOLUTE'; S.render.line_thickness = 1.25
vl = S.view_layers[0]; fs = vl.freestyle_settings
ls = fs.linesets[0] if fs.linesets else fs.linesets.new('lines')
ls.select_by_visibility = True; ls.select_silhouette = True; ls.select_border = True; ls.select_crease = False
if ls.linestyle is None: ls.linestyle = bpy.data.linestyles.new('LS')
ls.linestyle.color = (0.06, 0.06, 0.12); ls.linestyle.alpha = 0.8; ls.linestyle.thickness = 1.25
world = bpy.data.worlds.new('W'); S.world = world; world.use_nodes = True
wbg = world.node_tree.nodes['Background']; wbg.inputs[1].default_value = 1.0

COL = dict(bg=0x262a46, red=0xe2513b, gold=0xf2b544, blue=0x4c6fd8, cream=0xf4ead2, white=0xf7f7fb, slate=0x8d93a8,
           slateD=0x4a4f66, navy=0x2e3350, mint=0x5ec98f, teal=0x2b8f8c, tealL=0x3aa9a3, copper=0xe0893e,
           violet=0x9a6bff, resin=0xf6dc9a, tile=0xefe2c4, tileD=0xd9c9a6, silver=0xc9cfdc, amber=0xff9a3a)

MATS = {}
def pmat(name, hexcol, rough=0.38, metal=0.0, alpha=1.0, emit=None, emit_str=0.0, spec=0.5, clip=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(hexcol)
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Specular IOR Level'].default_value = spec
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = False
    if emit is not None:
        p.inputs['Emission Color'].default_value = lin(emit); p.inputs['Emission Strength'].default_value = emit_str
    if clip:  # hide everything below a world height (the model "grows" layer by layer)
        out = nt.nodes['Material Output']
        geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        val = nt.nodes.new('ShaderNodeValue'); val.name = 'clipZ'; val.outputs[0].default_value = -100
        cmp = nt.nodes.new('ShaderNodeMath'); cmp.operation = 'GREATER_THAN'
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(geo.outputs['Position'], sep.inputs[0]); nt.links.new(sep.outputs[2], cmp.inputs[0]); nt.links.new(val.outputs[0], cmp.inputs[1])
        nt.links.new(cmp.outputs[0], mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(p.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs[0])
        m.blend_method = 'CLIP'; m.shadow_method = 'CLIP'; m.alpha_threshold = 0.5
    MATS[name] = m; return m

def emat(name, hexcol, strength=2.0, alpha=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = lin(hexcol); em.inputs[1].default_value = strength
    if alpha is None: nt.links.new(em.outputs[0], out.inputs[0])
    else:
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); add = nt.nodes.new('ShaderNodeMixShader'); add.name = 'mix'
        add.inputs[0].default_value = alpha; m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
        nt.links.new(tr.outputs[0], add.inputs[1]); nt.links.new(em.outputs[0], add.inputs[2]); nt.links.new(add.outputs[0], out.inputs[0])
    MATS[name] = m; return m

M = {k: pmat(k, v) for k, v in COL.items()}
# realistic "pro device" look: gunmetal, black anodised, brushed steel, red UV hood, glowing violet resin
M['gun'] = pmat('gun', 0x3b404c, rough=0.38, metal=0.55)
M['black'] = pmat('black', 0x16181e, rough=0.3, metal=0.2)
M['steel'] = pmat('steel', 0xb7bdc8, rough=0.28, metal=1.0)
M['steelD'] = pmat('steelD', 0x6d7480, rough=0.32, metal=1.0)
M['red'] = pmat('red', 0x8a1c18, rough=0.35)
M['gold'] = M['steel']; M['silver'] = pmat('silver', 0xc9ced8, rough=0.22, metal=1.0)
M['blue'] = M['gun']; M['cream'] = M['gun']; M['navy'] = M['black']; M['slate'] = M['steelD']; M['slateD'] = M['black']
M['mint'] = pmat('pcb', 0x1d4d35, rough=0.5); M['copper'] = pmat('copper', 0xc87a3c, rough=0.3, metal=1.0)
M['teal'] = M['gun']; M['tealL'] = M['gun']; M['tile'] = M['black']; M['tileD'] = M['black']; M['white'] = M['steel']
M['glass'] = pmat('glass', 0xcfe4ff, rough=0.04, alpha=0.16)
M['lid'] = pmat('lid', 0xe0281c, rough=0.32, alpha=0.4)
M['resin'] = pmat('resin', 0xb44cff, rough=0.12, alpha=0.5, emit=0xb44cff, emit_str=0.9)
M['fep'] = pmat('fep', 0xd8c8ff, rough=0.1, alpha=0.25)
M['mirror'] = pmat('mirrorS', 0xeef8ff, rough=0.02, metal=1.0)
M['lens'] = pmat('lensG', 0xcff6ff, rough=0.03, alpha=0.55)
M['model'] = pmat('model', 0xfbe9f2, rough=0.3, clip=True, emit=0xff9fd0, emit_str=0.25)
M['gum'] = pmat('gum', 0xe88fb5, rough=0.4, clip=True, emit=0xff70b0, emit_str=0.2)
M['screen'] = emat('screen', 0x6fd0ff, 1.8)
M['led'] = emat('led', 0x7a4ad0, 2.0)
M['dmdwin'] = emat('dmdwin', 0x9a7ae0, 1.2)
M['bulb'] = emat('bulb', 0xfff2b8, 4.0); M['bulb2'] = emat('bulb2', 0xffc860, 2.0)
M['cone'] = emat('cone', COL['violet'], 2.2, alpha=0.0)
M['mOn'] = pmat('mOn', 0xd4d9e8, rough=0.05, metal=1.0); M['mOff'] = pmat('mOff', 0x40444f, rough=0.15, metal=1.0)
M['mGlow'] = pmat('mGlow', 0xf3eeff, rough=0.05, metal=0.5, emit=0xb090ff, emit_str=3.0)
M['ledgrid'] = emat('ledgrid', 0x9b5cff, 3.0)

ROOT = bpy.data.collections.new('root'); S.collection.children.link(ROOT)
def empty(name, parent=None):
    e = bpy.data.objects.new(name, None); ROOT.objects.link(e)
    if parent: e.parent = parent
    return e

def mesh_obj(name, bm, mat, parent=None, bevel=0.0, segs=3, smooth_on=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); ROOT.objects.link(ob)
    ob.data.materials.append(mat)
    if parent: ob.parent = parent
    if bevel > 0:
        md = ob.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = segs; md.limit_method = 'NONE'; md.harden_normals = False
    if smooth_on:
        for p in me.polygons: p.use_smooth = True
        try:
            me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(40)
        except Exception:
            pass
    return ob

def rbox(parent, x0, y0, z0, x1, y1, z1, mat, r=0.18):
    w, h, d = x1 - x0, y1 - y0, z1 - z0
    r = max(0.0, min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002))
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h))
    ob = mesh_obj('box', bm, mat, parent, bevel=r)
    ob.location = B((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    return ob

def cyl(parent, r, h, mat, x, y, z, axis='y', seg=32, bevel=0.03, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=(r if r2 is None else r2), depth=h)
    ob = mesh_obj('cyl', bm, mat, parent, bevel=min(bevel, r * 0.3, h * 0.3) if bevel else 0)
    ob.location = B(x, y, z)
    if axis == 'x': ob.rotation_euler = (0, math.pi / 2, 0)
    elif axis == 'z': ob.rotation_euler = (math.pi / 2, 0, 0)
    return ob

def sphere(parent, r, mat, x, y, z, sy=1.0):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=r)
    ob = mesh_obj('sph', bm, mat, parent); ob.location = B(x, y, z); ob.scale = (1, 1, sy); return ob

def torus(parent, R, r, mat, x, y, z):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=20, minor_segments=8)
    ob = bpy.context.object; ob.data.materials.append(mat)
    for c in ob.users_collection: c.objects.unlink(ob)
    ROOT.objects.link(ob); ob.location = B(x, y, z)
    if parent: ob.parent = parent
    for p in ob.data.polygons: p.use_smooth = True
    return ob

# ---------------- environment: dark blueprint grid ----------------
ENV = empty('env'); WALL = empty('wall'); BULBS = []
def grid_mat(name, cells, base, line, strength):
    n = 512; img = bpy.data.images.new(name, n, n, alpha=False)
    a = np.zeros((n, n, 4), np.float32); a[..., :3] = base; a[..., 3] = 1
    step = n // cells
    for k in range(0, n, step): a[k:k + 2, :, :3] = line; a[:, k:k + 2, :3] = line
    for k in range(0, n, step * 4): a[k:k + 3, :, :3] = [c * 1.6 for c in line]; a[:, k:k + 3, :3] = [c * 1.6 for c in line]
    img.pixels.foreach_set(a.ravel())
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'
    nt.links.new(tx.outputs[0], p.inputs['Base Color']); nt.links.new(tx.outputs[0], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = strength; p.inputs['Roughness'].default_value = 0.35; p.inputs['Metallic'].default_value = 0.2
    return m
def plane(parent, sx, sy, mat, loc, rot):
    bpy.ops.mesh.primitive_plane_add(size=1); ob = bpy.context.object
    for c in ob.users_collection: c.objects.unlink(ob)
    ROOT.objects.link(ob); ob.parent = parent; ob.scale = (sx, sy, 1); ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat); return ob
floorM = grid_mat('gridFloor', 16, (0.012, 0.02, 0.05), (0.05, 0.12, 0.3), 0.6)
wallM = grid_mat('gridWall', 16, (0.01, 0.018, 0.045), (0.04, 0.1, 0.26), 0.8)
plane(ENV, 64, 64, floorM, Vector((0, 0, 0.0)), (0, 0, 0))
plane(WALL, 64, 64, wallM, B(0, 20, -16), (math.pi / 2, 0, 0))
rbox(ENV, -7.5, -0.4, -6.5, 7.5, 0.0, 6.5, pmat('plinth', 0x1a1f2e, rough=0.25, metal=0.4), 0.4)

# ---------------- printer ----------------
SHELL = empty('shell')
shellR = pmat('shellR', 0x3b404c, rough=0.35, metal=0.55); shellG = pmat('shellG', 0x16181e, rough=0.25, metal=0.2)
shellN = pmat('shellN', 0x0f1116, rough=0.3); shellW = pmat('shellW', 0xb7bdc8, rough=0.25, metal=1.0)
shellGlass = pmat('shellGlass', 0x6a5aa0, rough=0.06, alpha=0.14)
SHELL_MATS = [shellR, shellG, shellN, shellW]
rbox(SHELL, -5, 0, -4.6, 5, 7.6, -3.9, shellR, 0.5)                      # back
rbox(SHELL, -5, 0, -4.6, -4.2, 7.6, 4.6, shellR, 0.5)                    # left
rbox(SHELL, 4.2, 0, -4.6, 5, 7.6, 4.6, shellR, 0.5)                      # right
rbox(SHELL, -5, 0, -4.6, 5, 0.6, 4.6, shellR, 0.3)                       # bottom
rbox(SHELL, -5, 6.6, 3.9, 5, 7.6, 4.6, shellR, 0.3)                      # front top rail
rbox(SHELL, -5, 0, 3.9, 5, 0.9, 4.6, shellR, 0.3)                        # front bottom rail
rbox(SHELL, -4.3, 0.9, 4.25, 4.3, 6.6, 4.35, shellGlass, 0.0)            # dark glass window
rbox(SHELL, -5.06, 6.2, -4.66, 5.06, 6.5, 4.66, shellG, 0.12)            # black seam band
rbox(SHELL, 2.2, 7.0, 4.5, 4.4, 7.45, 4.7, shellN, 0.1)                  # status display bezel
SCREEN = rbox(SHELL, 2.3, 7.07, 4.62, 4.3, 7.38, 4.74, M['screen'], 0.05)
rbox(SHELL, -4.3, 7.05, 4.55, -3.9, 7.4, 4.72, shellW, 0.15)             # power button
for i in range(6): rbox(SHELL, 4.95, 1.5 + i * 0.7, -3.2, 5.05, 1.75 + i * 0.7, 3.2, shellN, 0.05)   # side vents
for x, z in [(-4.2, -3.8), (4.2, -3.8), (-4.2, 3.8), (4.2, 3.8)]: cyl(None, 0.4, 0.3, M['black'], x, -0.05, z)
DECK = empty('deck')
rbox(DECK, -5.15, 7.62, -4.75, -2.8, 8.0, 4.75, M['cream'], 0.15); rbox(DECK, 2.8, 7.62, -4.75, 5.15, 8.0, 4.75, M['cream'], 0.15)
rbox(DECK, -2.9, 7.62, 2.0, 2.9, 8.0, 4.75, M['cream'], 0.15); rbox(DECK, -2.9, 7.62, -4.75, 2.9, 8.0, -2.0, M['cream'], 0.15)
rbox(DECK, -2.8, 7.77, -2.0, 2.8, 7.83, 2.0, M['glass'], 0.0)
rbox(DECK, -3.1, 8.0, -2.55, 3.1, 8.1, -2.2, M['red'], 0.04); rbox(DECK, -3.1, 8.0, 2.2, 3.1, 8.1, 2.55, M['red'], 0.04)
rbox(None, -4.7, 0, -4.3, 4.7, 0.3, 4.3, M['slateD'], 0.1)

ENG = empty('engine')
rbox(ENG, -3.0, 0.3, -0.7, -1.8, 0.9, 0.7, M['copper'], 0.12)
for i in range(7): rbox(ENG, -3.25, 0.3, -0.78 + i * 0.26, -1.55, 0.98, -0.68 + i * 0.26, M['silver'], 0.04)
rbox(ENG, -2.8, 0.95, -0.5, -2.0, 1.25, 0.5, M['gold'], 0.1)
LEDEM = rbox(ENG, -2.62, 1.22, -0.32, -2.18, 1.42, 0.32, M['led'], 0.08)
FAN = empty('fan', ENG); FAN.location = B(-2.4, 0.78, 1.2)
t_ = torus(FAN, 0.6, 0.1, M['navy'], 0, 0, 0); t_.location = (0, 0, 0); t_.rotation_euler = (math.pi / 2, 0, 0)
c_ = cyl(FAN, 0.62, 0.1, M['slateD'], 0, 0, -0.08, axis='z'); c_.location = B(0, 0, -0.08)
FANAX = empty('fanax', FAN); FANAX.rotation_euler = (math.pi / 2, 0, 0)
BLADES = empty('blades', FANAX)
def raw_box(parent, center, dims, mat, r):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * dims[0], v.co.y * dims[1], v.co.z * dims[2]))
    ob = mesh_obj('rb', bm, mat, parent, bevel=r); ob.location = center; return ob
for i in range(5):
    g = empty('bl', BLADES); g.rotation_euler = (0, 0, i / 5 * 2 * math.pi)
    b = raw_box(g, Vector((0, 0.33, 0)), (0.24, 0.45, 0.05), M['blue'], 0.02); b.rotation_euler = (0, 0.5, 0)
cc = cyl(FAN, 0.17, 0.2, M['gold'], 0, 0, 0.05, axis='z'); cc.location = B(0, 0, 0.05)
rbox(ENG, -4.62, 2.2, -1.4, -4.45, 4.8, 1.4, M['mint'], 0.05)
rbox(ENG, -4.47, 2.85, -0.72, -4.3, 4.15, 0.72, M['slateD'], 0.08)
DMDWIN = rbox(ENG, -4.32, 3.15, -0.42, -4.22, 3.85, 0.42, M['dmdwin'], 0.03)
for i in range(5): cyl(ENG, 0.11, 0.3, M['gold'], -4.4, 2.5, -1.1 + i * 0.55, axis='x', seg=12)
cyl(ENG, 0.62, 2.2, M['slateD'], -2.5, 3.5, 0, axis='x')
for x in (-3.55, -2.5, -1.45): cyl(ENG, 0.7, 0.18, M['gold'], x, 3.5, 0, axis='x')
for x in (-3.66, -1.34): cyl(ENG, 0.5, 0.05, M['lens'], x, 3.5, 0, axis='x', bevel=0)
rbox(ENG, -3.45, 0.3, -0.75, -3.2, 2.9, -0.5, M['slate'], 0.06); rbox(ENG, -1.8, 0.3, -0.75, -1.55, 2.9, -0.5, M['slate'], 0.06)
MIR = empty('mir', ENG); MIR.location = B(0, 3.5, 0); MIR.rotation_euler = (0, -math.pi / 4, 0)
rbox(MIR, -1.3, -0.14, -1.1, 1.3, 0.0, 1.1, M['slateD'], 0.06); rbox(MIR, -1.15, 0.0, -1.0, 1.15, 0.04, 1.0, M['mirror'], 0.0)
rbox(ENG, -0.2, 0.3, -0.95, 0.2, 2.6, -0.65, M['slate'], 0.06); rbox(ENG, -0.2, 0.3, 0.65, 0.2, 2.6, 0.95, M['slate'], 0.06)
# UV light cone (frustum from the mirror to the window)
bm = bmesh.new()
bot = [bm.verts.new(B(sx * 0.75, 3.6, sz * 0.5)) for sx, sz in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
top = [bm.verts.new(B(sx * 2.4, 7.75, sz * 1.6)) for sx, sz in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
for i in range(4): bm.faces.new([bot[i], bot[(i + 1) % 4], top[(i + 1) % 4], top[i]])
CONE = mesh_obj('cone', bm, M['cone'], None, smooth_on=False)
rbox(ENG, 2.5, 0.3, -3.7, 4.4, 2.6, -1.2, M['slate'], 0.2)
for i in range(5): rbox(ENG, 2.7 + i * 0.35, 0.9, -1.25, 2.85 + i * 0.35, 2.2, -1.12, M['navy'], 0.04)
rbox(ENG, 2.4, 0.3, 0.5, 4.4, 0.48, 3.9, M['mint'], 0.05)
for i in range(3): cyl(ENG, 0.22, 0.6, M['gold'], 2.8 + i * 0.6, 0.78, 3.3, seg=16)
for i in range(3): rbox(ENG, 2.7 + i * 0.55, 0.48, 1.0, 3.1 + i * 0.55, 0.68, 1.6, M['navy'], 0.04)
# projected slice image
PROJ_IMG = bpy.data.images.new('proj', 120, 80, alpha=False)
pm = bpy.data.materials.new('projM'); pm.use_nodes = True; nt = pm.node_tree; nt.nodes.clear()
o_ = nt.nodes.new('ShaderNodeOutputMaterial'); em_ = nt.nodes.new('ShaderNodeEmission'); tx_ = nt.nodes.new('ShaderNodeTexImage'); tx_.image = PROJ_IMG; tx_.interpolation = 'Closest'
tr_ = nt.nodes.new('ShaderNodeBsdfTransparent'); ad_ = nt.nodes.new('ShaderNodeAddShader')
nt.links.new(tx_.outputs[0], em_.inputs[0]); em_.inputs[1].default_value = 3.0
nt.links.new(em_.outputs[0], ad_.inputs[0]); nt.links.new(tr_.outputs[0], ad_.inputs[1]); nt.links.new(ad_.outputs[0], o_.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=1); PROJ = bpy.context.object
for c in PROJ.users_collection: c.objects.unlink(PROJ)
ROOT.objects.link(PROJ); PROJ.scale = (4.8, 3.2, 1); PROJ.location = B(0, 8.13, 0); PROJ.data.materials.append(pm)
PROJ.visible_shadow = False

VAT = empty('vat')
rbox(VAT, -3.25, 8.0, -2.45, 3.25, 9.8, -2.2, M['slateD'], 0.08); rbox(VAT, -3.25, 8.0, -2.3, -3.0, 9.8, 2.3, M['slateD'], 0.08); rbox(VAT, 3.0, 8.0, -2.3, 3.25, 9.8, 2.3, M['slateD'], 0.08)
rbox(VAT, -3.15, 8.0, 2.26, 3.15, 9.8, 2.38, M['glass'], 0.0)
rbox(VAT, -3.4, 9.8, -2.6, 3.4, 10.05, -2.2, M['gold'], 0.08); rbox(VAT, -3.4, 9.8, 2.2, 3.4, 10.05, 2.6, M['gold'], 0.08)
rbox(VAT, -3.4, 9.8, -2.2, -3.0, 10.05, 2.2, M['gold'], 0.08); rbox(VAT, 3.0, 9.8, -2.2, 3.4, 10.05, 2.2, M['gold'], 0.08)
rbox(VAT, -3.4, 8.0, 2.2, 3.4, 8.25, 2.6, M['slateD'], 0.08)
for s in (-1, 1): cyl(VAT, 0.24, 0.45, M['gold'], s * 3.55, 9.0, 0, axis='x')
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=30, y_segments=22, size=1.0)
mx = max(abs(v.co.x) for v in bm.verts); my = max(abs(v.co.y) for v in bm.verts)
for v in bm.verts: v.co = Vector((v.co.x / mx * 3.0, v.co.y / my * 2.2, 0))
FEP = mesh_obj('fep', bm, M['fep'], None, smooth_on=True); FEP.location = B(0, 8.06, 0)
FEP_BASE = np.array([v.co[:] for v in FEP.data.vertices])
RESIN = rbox(VAT, -3.0, 8.08, -2.2, 3.0, 9.25, 2.2, M['resin'], 0.0)

ZAX = empty('zax')
rbox(ZAX, -1.0, 7.9, -4.5, 1.0, 21.6, -3.45, M['cream'], 0.3)
for x in (-0.8, 0.8): cyl(ZAX, 0.11, 13.4, M['blue'], x, 14.8, -3.25, seg=12)
cyl(ZAX, 0.16, 12.8, M['gold'], 0, 14.7, -3.0, seg=12)
gD = pmat('goldD', 0xc98a2a, rough=0.3, metal=0.4)
for i in range(30): torus(ZAX, 0.17, 0.045, gD, 0, 8.6 + i * 0.42, -3.0)
cyl(ZAX, 1.15, 0.5, M['gold'], 0, 21.85, -3.2); cyl(ZAX, 1.1, 1.9, M['slate'], 0, 23.05, -3.2)
cyl(ZAX, 1.12, 0.25, M['slateD'], 0, 24.1, -3.2); cyl(ZAX, 0.35, 0.3, M['gold'], 0, 24.35, -3.2)
for i in range(6):
    a = i / 6 * 2 * math.pi; cyl(ZAX, 0.06, 1.9, M['slateD'], math.cos(a) * 1.11, 23.05, -3.2 + math.sin(a) * 1.11, seg=6, bevel=0)

CAR = empty('carriage')
rbox(CAR, -1.25, 1.3, -3.35, 1.25, 3.4, -2.45, M['blue'], 0.25)
cyl(CAR, 0.36, 0.8, M['gold'], 0, 2.35, -3.0, seg=16)
rbox(CAR, -0.6, 1.8, -2.5, 0.6, 2.75, -1.85, M['red'], 0.15)
rbox(CAR, -0.5, 1.95, -1.9, 0.5, 2.55, 0.1, M['cream'], 0.2)
rbox(CAR, -1.0, 0.3, -0.9, 1.0, 1.0, 0.9, M['silver'], 0.2); rbox(CAR, -0.42, 0.95, -0.42, 0.42, 2.0, 0.42, M['silver'], 0.1)
cyl(CAR, 0.42, 0.55, M['gold'], 0, 2.75, 0)
rbox(CAR, -2.45, 0.0, -1.65, 2.45, 0.34, 1.65, M['silver'], 0.12)

# dental arch + crowns (children of the carriage, hanging below the plate)
ARCH = dict(cx=0.0, cz=-1.0, Rx=1.3, Rz=1.25, b=0.36, baseH=0.8)
TEETH, CROWNS = [], []
def build_models():
    a = ARCH; N = 28
    pts = []
    for i in range(N + 1):
        th = -math.pi / 2 + math.pi * i / N; pts.append((a['cx'] + (a['Rx'] + a['b']) * math.sin(th), a['cz'] + (a['Rz'] + a['b']) * math.cos(th)))
    for i in range(N, -1, -1):
        th = -math.pi / 2 + math.pi * i / N; pts.append((a['cx'] + (a['Rx'] - a['b']) * math.sin(th), a['cz'] + (a['Rz'] - a['b']) * math.cos(th)))
    bm = bmesh.new()
    top = [bm.verts.new(B(x, 0.0, z)) for x, z in pts]; bot = [bm.verts.new(B(x, -a['baseH'], z)) for x, z in pts]
    n = len(pts)
    f1 = bm.faces.new(top[::-1]); f2 = bm.faces.new(bot)
    for i in range(n): bm.faces.new([top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i]])
    bmesh.ops.triangulate(bm, faces=[f1, f2], ngon_method='EAR_CLIP')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj('gum', bm, M['gum'], CAR, bevel=0.06, segs=2)
    spec = [(0.17, 1.0), (0.16, 0.95), (0.2, 1.2), (0.22, 1.0), (0.23, 0.95), (0.29, 0.9), (0.3, 0.85)]
    for s in (-1, 1):
        for i in range(7):
            th = s * (8 + i * 11.8) * math.pi / 180; x = a['cx'] + a['Rx'] * math.sin(th); z = a['cz'] + a['Rz'] * math.cos(th); r, ln = spec[i]
            cyl(CAR, r, ln, M['model'], x, -a['baseH'] - ln / 2, z, seg=20, r2=r * 0.85, bevel=0)
            sphere(CAR, r, M['model'], x, -a['baseH'] - ln, z, sy=0.6)
            TEETH.append((x, z, r, ln))
    for x in (-1.85, 1.85):
        z = 1.0
        cyl(CAR, 0.05, 0.5, M['model'], x - 0.1, -0.25, z, seg=8, bevel=0); cyl(CAR, 0.05, 0.5, M['model'], x + 0.1, -0.25, z, seg=8, bevel=0)
        cyl(CAR, 0.31, 0.6, M['model'], x, -0.8, z, seg=24, r2=0.27, bevel=0)
        sphere(CAR, 0.31, M['model'], x, -1.1, z, sy=0.5)
        CROWNS.append((x, z))
build_models()
PTOT, LAYERS = 2.25, 460

def inside_np(X, Z, d):
    a = ARCH; res = np.zeros(X.shape, bool)
    if d <= a['baseH']:
        dx, dz = X - a['cx'], Z - a['cz']
        eo = dx ** 2 / (a['Rx'] + a['b']) ** 2 + dz ** 2 / (a['Rz'] + a['b']) ** 2
        ei = dx ** 2 / (a['Rx'] - a['b']) ** 2 + dz ** 2 / (a['Rz'] - a['b']) ** 2
        res |= (dz >= -0.02) & (eo <= 1) & (ei >= 1)
    else:
        dd = d - a['baseH']
        for x, z, r, ln in TEETH:
            rr = r
            if dd > ln:
                k = (dd - ln) / (0.6 * r)
                if k > 1: continue
                rr = r * math.sqrt(1 - k * k)
            res |= (X - x) ** 2 + (Z - z) ** 2 <= rr * rr
    for x, z in CROWNS:
        r2 = (X - x) ** 2 + (Z - z) ** 2
        if d <= 0.5: res |= ((X - x + 0.1) ** 2 + (Z - z) ** 2 < 0.01) | ((X - x - 0.1) ** 2 + (Z - z) ** 2 < 0.01)
        elif d <= 1.1: res |= r2 <= 0.09
        else:
            k = (d - 1.1) / 0.155
            if k <= 1: res |= r2 <= 0.096 * (1 - k * k)
    return res
PX, PZ = np.meshgrid(-2.4 + 4.8 * (np.arange(120) + 0.5) / 120, -1.6 + 3.2 * (np.arange(80) + 0.5) / 80)

LIDP = empty('lidPivot'); LIDP.location = B(0, 25.0, -4.7)
LID = empty('lid', LIDP); LID.location = B(0, -25.0, 4.7)   # cancels the pivot offset
rbox(LID, -5.1, 8.05, -4.7, 5.1, 25.0, 4.7, M['lid'], 1.5)
rbox(LID, -5.15, 8.0, -4.75, 5.15, 8.35, 4.75, pmat('lidRim', 0x5a1210, rough=0.3), 0.12)

# DMD macro (far away)
MX = 90.0
MAC = empty('macro'); MAC.location = B(MX, 0, 0)
rbox(MAC, -11, -1.0, -8, 11, -0.6, 8, M['mint'], 0.1)
for i in range(9): rbox(MAC, -8 + i * 2, -0.6, 5.6, -7.2 + i * 2, -0.3, 6.6, M['gold'], 0.1)
for i in range(6): cyl(MAC, 0.4, 0.8, M['gold'], -9 + i * 0.9, -0.2, -6.5, seg=16)
rbox(MAC, -6.6, -0.6, -4.8, 6.6, 0.4, 4.8, M['slateD'], 0.3)
rbox(MAC, -5.6, 0.35, -3.8, 5.6, 0.55, 3.8, M['gold'], 0.1)
rbox(MAC, -5.2, 0.4, -3.4, 5.2, 0.62, 3.4, M['navy'], 0.05)
MC, MR, PITCH, MSIZE = 12, 8, 0.82, 0.68
MIRRORS = []
DIAG = Vector((1, 1, 0)).normalized()   # three (1,0,1) -> blender (1,-1,0); tilt axis along the diagonal
DIAG = Vector((1, -1, 0)).normalized()
for j in range(MR):
    for i in range(MC):
        x = (i - (MC - 1) / 2) * PITCH; z = (j - (MR - 1) / 2) * PITCH
        cyl(MAC, 0.07, 0.5, M['slate'], x, 0.87, z, seg=8, bevel=0)
        g = empty('mg', MAC); g.location = B(x, 1.15, z); g.rotation_mode = 'AXIS_ANGLE'
        m = rbox(g, -MSIZE / 2, -0.03, -MSIZE / 2, MSIZE / 2, 0.03, MSIZE / 2, M['mOff'], 0.02)
        MIRRORS.append((g, m, i, j, x, z))
def mirror_on(k, i, j):
    d = [0.4, 1.0, 1.5][k % 3]
    px = -2.4 + 4.8 * (i + 0.5) / MC; pz = -1.6 + 3.2 * (j + 0.5) / MR
    pts = np.array([[px, px + 0.15, px]]); zs = np.array([[pz, pz, pz + 0.15]])
    return bool(inside_np(pts, zs, d).any())
PATTERN = {k: [[mirror_on(k, i, j) for i in range(MC)] for j in range(MR)] for k in range(3)}
# macro lights
bpy.ops.object.light_add(type='AREA', location=B(MX - 6, 10, 6)); ML = bpy.context.object; ML.data.energy = 4000; ML.data.size = 8
ML.data.color = (0.85, 0.8, 1.0); ML.rotation_euler = (0.6, -0.5, 0)
for c in ML.users_collection: c.objects.unlink(ML)
ROOT.objects.link(ML)

# lights
def add_light(kind, loc, energy, color=(1, 1, 1), size=1.0, rot=(0, 0, 0)):
    bpy.ops.object.light_add(type=kind, location=loc); L = bpy.context.object
    for c in L.users_collection: c.objects.unlink(L)
    ROOT.objects.link(L); L.data.energy = energy; L.data.color = color
    if kind == 'AREA': L.data.size = size
    if kind == 'SUN': L.data.angle = math.radians(size)
    L.rotation_euler = rot; return L
KEY = add_light('SUN', B(9, 20, 14), 2.2, (0.9, 0.93, 1.0), 6, (math.radians(40), math.radians(-25), math.radians(30)))
FILL = add_light('AREA', B(-16, 14, 14), 1800, (0.55, 0.7, 1.0), 14)
FILL.rotation_euler = (math.radians(50), math.radians(-40), math.radians(-40))
RIM = add_light('AREA', B(10, 18, -14), 3500, (0.35, 0.6, 1.0), 10)
RIM.rotation_euler = (math.radians(-60), math.radians(30), 0)
for _L in (KEY, FILL, RIM):
    try: _L.data.shadow_buffer_bias = 0.6
    except Exception: pass
INNER = add_light('POINT', B(0.5, 4.5, 1.5), 650, (0.62, 0.38, 1.0)); INNER.data.shadow_soft_size = 2.5
RIM2 = add_light('AREA', B(-12, 12, -10), 2500, (0.9, 0.25, 0.3), 10); RIM2.rotation_euler = (math.radians(-55), math.radians(-35), 0)
VATL = add_light('POINT', B(0, 9.0, 0), 90, (0.75, 0.4, 1.0)); VATL.data.shadow_soft_size = 2.0
UVL = add_light('POINT', B(0, 8.4, 0), 0, (0.62, 0.42, 1.0)); UVL.data.shadow_soft_size = 1.5

# camera
CAMO = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); ROOT.objects.link(CAMO); S.camera = CAMO
CAMO.data.sensor_fit = 'VERTICAL'; CAMO.data.clip_start = 1.0; CAMO.data.clip_end = 300
TGT = empty('tgt'); tc = CAMO.constraints.new('TRACK_TO'); tc.target = TGT; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'

# ---------------- timeline (same as the three.js version) ----------------
SEG = dict(title=(0, 4.2), s1=(4.2, 10.6), s2=(10.6, 16.6), s3=(16.6, 22.6), s4=(22.6, 30.2), s5=(30.2, 36.4),
           s6=(36.4, 42.4), s7=(42.4, 48.4), chain=(48.4, 52.4), real=(52.4, 54.9), loop=(54.9, 57.6))
CYC = 2.4
def print_state(t):
    tt = t - SEG['loop'][0] if t >= SEG['loop'][0] else t
    done = tt > SEG['real'][0] + 0.6 and t < SEG['loop'][0]
    printed = PTOT * (0.42 + 0.48 * clamp(tt / SEG['real'][0]))
    c = tt / CYC; p = fract(c)
    expose = lift = fepD = 0.0; phase = 'settle'
    if not done:
        if p < 0.42: expose = clamp(p / 0.03) * clamp((0.42 - p) / 0.02); phase = 'expose'
        elif p < 0.84:
            q = (p - 0.42) / 0.42; lift = math.sin(math.pi * q) * 1.1; phase = 'peel'
            fepD = lift * 0.75 if q < 0.28 else max(0.0, math.sin(math.pi * 0.28) * 1.1 * 0.75 * math.exp(-(q - 0.28) * 12) * math.cos((q - 0.28) * 36))
    plateY = 8.1 + printed + lift
    if done: printed = PTOT; plateY = lerp(8.1 + PTOT, 13.5, ease(SEG['real'][0] + 0.6, SEG['real'][1], t))
    return dict(printed=printed, lift=lift, expose=expose, fepD=fepD, plateY=plateY, phase=phase, p=p, c=c)

MXV = [MX, 1.2, 0]
CAM = [
    [0.0, [0, 11.0, 0], 20, 12, 50, -45], [3.6, [0, 11.0, 0], 27, 13, 46, -45],
    [4.6, [0, 9.4, 0], 26, 8, 17, -35], [10.4, [0, 9.5, 0], 14, 6, 16, -35],
    [11.2, [0.3, 8.8, 0], 34, 24, 19, -85], [16.4, [0.3, 8.8, 0], 22, 22, 18, -85],
    [17.4, [-2.6, 1.8, 0], 22, 22, 14, -95], [22.4, [-2.6, 1.8, 0], 34, 20, 13, -95],
    [22.6, MXV, 18, 58, 19, -85], [30.0, MXV, 32, 50, 16, -85],
    [30.2, [-2.0, 3.9, 0], 8, 10, 17, -85], [36.2, [-1.8, 4.6, 0], 22, 12, 19, -85],
    [37.0, [0, 8.9, 0], 24, 16, 12.5, -85], [42.2, [0, 8.9, 0], 36, 14, 12, -85],
    [43.0, [0, 15, -2.6], 34, 10, 26, -75], [48.2, [0, 15, -2.6], 24, 8, 25, -75],
    [49.0, [0, 10.5, 0], 8, 6, 54, -60], [52.2, [0, 10.5, 0], 2, 6, 52, -60],
    [54.9, [0, 11.0, 0], 20, 12, 50, -45],
]
def cam_from(a, b, u):
    tg = [lerp(a[1][k], b[1][k], u) for k in range(3)]
    yaw, pit, d, off = (math.radians(lerp(a[2], b[2], u)), math.radians(lerp(a[3], b[3], u)), lerp(a[4], b[4], u), lerp(a[5], b[5], u))
    p = [tg[0] + d * math.cos(pit) * math.sin(yaw), tg[1] + d * math.sin(pit), tg[2] + d * math.cos(pit) * math.cos(yaw)]
    return p, tg, off, d
def cam_at(t):
    if t >= SEG['loop'][0]: return cam_from(CAM[0], CAM[1], smooth((t - SEG['loop'][0]) / 3.6))
    i = 0
    while i < len(CAM) - 2 and t > CAM[i + 1][0]: i += 1
    a, b = CAM[i], CAM[i + 1]; return cam_from(a, b, smooth((t - a[0]) / (b[0] - a[0])))

LOW_H = 640.0
def apply(t):
    st = print_state(t)
    cut = ease(16.6, 17.6, t) * (1 - ease(52.4, 53.4, t)) if t < SEG['loop'][0] else 0.0
    op = 1 - cut * 0.97
    SHELL.hide_render = op < 0.05
    for ob in SHELL.children: ob.hide_render = op < 0.05
    for m in SHELL_MATS:
        m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = op
        m.blend_method = 'OPAQUE' if op > 0.98 else 'BLEND'; m.shadow_method = 'OPAQUE' if op > 0.98 else 'NONE'; m.show_transparent_back = False
    for ob in SHELL.children: ob.visible_shadow = op > 0.98
    shellGlass.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0.14 * op
    lid_open = ease(3.7, 4.7, t) * (1 - ease(52.6, 54.0, t)) if t < SEG['loop'][0] else 0.0
    LIDP.rotation_euler = (-lid_open * 1.75, 0, 0)
    CAR.location = B(0, st['plateY'], 0)
    clipz = st['plateY'] - st['printed'] - 0.002
    for k in ('model', 'gum'): M[k].node_tree.nodes['clipZ'].outputs[0].default_value = clipz
    uv = st['expose'] * (0.85 + 0.15 * math.sin(t * 50))
    UVL.data.energy = uv * 420
    M['cone'].node_tree.nodes['mix'].inputs[0].default_value = uv * 0.12
    M['led'].node_tree.nodes['Emission'].inputs[0].default_value = lin(0xf2eaff if uv > 0.3 else 0x7a4ad0)
    M['led'].node_tree.nodes['Emission'].inputs[1].default_value = 8.0 if uv > 0.3 else 2.0

    M['dmdwin'].node_tree.nodes['Emission'].inputs[0].default_value = lin(0xd9c8ff if uv > 0.3 else 0x9a8acc)
    BLADES.rotation_euler = (0, 0, t * 14)
    # FEP film flex
    co = FEP_BASE.copy(); X = co[:, 0]; Y = co[:, 1]
    co[:, 2] = st['fepD'] * np.exp(-(X * X / 6 + Y * Y / 3))
    FEP.data.vertices.foreach_set('co', co.ravel()); FEP.data.update()
    # projected slice
    img = np.zeros((80, 120, 4), np.float32); img[..., 3] = 1
    if uv > 0.3:
        msk = inside_np(PX, PZ, st['printed'])[::-1, :]   # image rows go bottom-up
        msk = msk[:, ::-1] if False else msk
        img[msk] = (0.62, 0.48, 1.0, 1.0)
    PROJ_IMG.pixels.foreach_set(img.ravel()); PROJ_IMG.update()
    # DMD mirrors
    pk = int(math.floor(st['c'])); flip = back_out(clamp(st['p'] / 0.05))
    for g, m, i, j, x, z in MIRRORS:
        on = PATTERN[pk % 3][j][i]; prev = PATTERN[(pk - 1) % 3][j][i]
        ang = lerp(0.36 if prev else -0.36, 0.36 if on else -0.36, flip)
        g.rotation_axis_angle = (ang, DIAG.x, DIAG.y, DIAG.z)
        m.data.materials[0] = (M['mGlow'] if uv > 0.3 else M['mOn']) if on else M['mOff']
    # camera (matches three.js PerspectiveCamera(34) + setViewOffset)
    p, tg, off, d = cam_at(t)
    CAMO.location = B(*p); TGT.location = B(*tg)
    k = off
    eff = 2 * math.atan(math.tan(math.radians(17)) * LOW_H / (LOW_H + 2 * abs(k)))
    CAMO.data.angle_y = eff
    CAMO.data.shift_y = -k / LOW_H
    wide = t < SEG['title'][1] - 0.3 or t > SEG['loop'][0] + 0.1 or (SEG['real'][0] + 0.3 < t < SEG['loop'][0])
    wbg.inputs[0].default_value = lin(0x1a2546); wbg.inputs[1].default_value = 0.5
    CAMO.data.dof.use_dof = not wide
    CAMO.data.dof.focus_distance = d; CAMO.data.dof.aperture_fstop = 1.4
    return st

# ---------------- render loop ----------------
for f in range(F0, F1, STEP):
    t = f / 30.0
    apply(t)
    S.render.filepath = os.path.join(OUT, f'f_{f:04d}.png')
    t0 = time.time(); bpy.ops.render.render(write_still=True)
    print(f'FRAME {f} {time.time() - t0:.1f}s', flush=True)
