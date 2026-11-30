"""Bake soft sky shadow (ambient occlusion) for the Equinox 3D house, for the website.

    npx tsx scripts/export-house.ts out/house-geo.json        # the house the viewer draws
    python3 scripts/bake_house.py out/house-geo.json out/      # (bpy module) or: blender -b -P scripts/bake_house.py -- in out

Writes, for public-equinox/house/:
  house.bin      the house as triangles: positions, normals, texture UVs and lightmap UVs
  house.json     where each part is in house.bin, plus the shrubs and trees
  house_ao.jpg   soft shadow for the house (under eaves, round windows, wall to ground...)
  ground_ao.jpg  the house's soft shadow on the lawn and patio (multiplied over them)

Axes are the website's: x along the house, y up, z out from the back wall (garden is -z).
Blender is z-up, so (x, y, z) web = (x, z, -y) here... we keep it simple: build in Blender with
(x, -z, y) so the web's z becomes Blender's -y, and convert back on the way out."""
import bpy, bmesh, json, math, os, struct, sys
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SRC = a[0] if a else 'house-geo.json'
OUT = a[1] if len(a) > 1 else 'house-out'
RES = int(os.environ.get('BAKE_RES', 2048))
SAMPLES = int(os.environ.get('BAKE_SAMPLES', 96))
os.makedirs(OUT, exist_ok=True)
G = json.load(open(SRC))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
to_b = lambda x, y, z: (x, -z, y)          # web -> Blender
to_w = lambda v: (v[0], v[2], -v[1])        # Blender -> web

# ---- the house, one object per material --------------------------------------------
objs = []
for key, g in G['parts'].items():
    P, I, UV, N = g['p'], g['i'], g['uv'], g['n']
    verts = [to_b(P[k], P[k + 1], P[k + 2]) for k in range(0, len(P), 3)]
    faces = [(I[k], I[k + 2], I[k + 1]) for k in range(0, len(I), 3)]   # web is left-handed: flip winding
    me = bpy.data.meshes.new(key)
    me.from_pydata(verts, [], faces)
    me.update()
    uv = me.uv_layers.new(name='tex')
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            uv.data[li].uv = (UV[vi * 2], UV[vi * 2 + 1])
    me.normals_split_custom_set_from_vertices([to_b(N[k], N[k + 1], N[k + 2]) for k in range(0, len(N), 3)])
    ob = bpy.data.objects.new(key, me)
    sc.collection.objects.link(ob)
    objs.append(ob)

# occluders that aren't baked: the lawn and the patio slab (default 14 x 13 ft roof)
def box(name, lo, hi):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    ob.location = [(l + h) / 2 for l, h in zip(lo, hi)]; ob.scale = [h - l for l, h in zip(lo, hi)]
    return ob
lawn = box('lawn', (-60, -60, -0.2), (60, 60, 0.0))
patio = box('patio', (-2.6, 0, 0), (2.75, 4.6, 0.12))      # web z 0..-4.6 = Blender y 0..4.6

# ---- one shared lightmap atlas for the whole house ------------------------------------
for ob in objs:
    ob.data.uv_layers.new(name='lm')
    ob.data.uv_layers.active = ob.data.uv_layers['lm']
bpy.ops.object.select_all(action='DESELECT')
for ob in objs: ob.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002, area_weight=1.0, scale_to_bounds=False)
bpy.ops.uv.pack_islands(rotate=True, margin=0.003)
bpy.ops.object.mode_set(mode='OBJECT')

# ---- bake ------------------------------------------------------------------------------
sc.render.engine = 'CYCLES'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = t; prefs.get_devices()
            if any(d.type == t for d in prefs.devices):
                for d in prefs.devices: d.use = d.type == t
                sc.cycles.device = 'GPU'; print('baking on', t); break
        except TypeError: pass
except KeyError: pass
world = bpy.data.worlds.new('w'); sc.world = world
world.light_settings.distance = 1.5          # how far the soft shadow reaches
# glass and what's behind it neither cast nor take the soft shadow (the website leaves them out)
NO_AO = {'winglass', 'interior', 'curtain'}
for ob in objs:
    if ob.name in NO_AO: ob.hide_render = True
baked_objs = [ob for ob in objs if ob.name not in NO_AO]

def bake_into(objects, img, uvname):
    for ob in objects:
        m = bpy.data.materials.new('bake-' + ob.name); m.use_nodes = True
        nt = m.node_tree
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = uvname
        nt.links.new(uvn.outputs['UV'], n.inputs['Vector'])
        nt.nodes.active = n
        ob.data.materials.clear(); ob.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects: ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    sc.render.bake.margin = 6
    sc.render.bake.use_clear = True
    bpy.ops.object.bake(type='AO', uv_layer=uvname)

img = bpy.data.images.new('house_ao', RES, RES, alpha=False)
img.colorspace_settings.name = 'Non-Color'
bake_into(baked_objs, img, 'lm')
img.filepath_raw = os.path.join(OUT, 'house_ao.png'); img.file_format = 'PNG'; img.save()
print('house AO baked')

# the lawn and patio around the house: a plane, baked from above
X0, X1, Z0, Z1 = -15.0, 12.0, -16.0, 10.0      # web extent (z: garden -16 .. behind the house +10)
GRES = RES // 2
bm = bmesh.new()
vs = [bm.verts.new(to_b(x, 0.002, z)) for x, z in ((X0, Z0), (X1, Z0), (X1, Z1), (X0, Z1))]
bm.faces.new(vs); me = bpy.data.meshes.new('groundAO'); bm.to_mesh(me); bm.free()
gp = bpy.data.objects.new('groundAO', me); sc.collection.objects.link(gp)
uv = me.uv_layers.new(name='lm')
for poly in me.polygons:
    if poly.normal.z < 0: poly.flip()
for poly in me.polygons:
    for li in poly.loop_indices:
        co = me.vertices[me.loops[li].vertex_index].co
        x, _, z = to_w(co)
        uv.data[li].uv = ((x - X0) / (X1 - X0), (z - Z0) / (Z1 - Z0))
lawn.hide_render = True; patio.hide_render = True     # the ground itself mustn't shade itself
gimg = bpy.data.images.new('ground_ao', GRES, GRES, alpha=False)
gimg.colorspace_settings.name = 'Non-Color'
bake_into([gp], gimg, 'lm')
gimg.filepath_raw = os.path.join(OUT, 'ground_ao.png'); gimg.file_format = 'PNG'; gimg.save()
print('ground AO baked')

# ---- write the house for the web --------------------------------------------------------
parts, blob = {}, bytearray()
for ob in objs:
    me = ob.data
    me.calc_loop_triangles()
    tex, lm = me.uv_layers['tex'].data, me.uv_layers['lm'].data
    corner_n = me.corner_normals if hasattr(me, 'corner_normals') else None
    idx, verts = [], {}
    pos, nrm, uv1, uv2 = [], [], [], []
    for tri in me.loop_triangles:
        for li in (tri.loops[0], tri.loops[2], tri.loops[1]):            # back to left-handed winding
            vi = me.loops[li].vertex_index
            co = to_w(me.vertices[vi].co)
            nn = to_w(corner_n[li].vector if corner_n is not None else me.loops[li].normal)
            k = (vi, round(tex[li].uv[0], 5), round(tex[li].uv[1], 5), round(lm[li].uv[0], 5), round(lm[li].uv[1], 5), round(nn[0], 3), round(nn[1], 3), round(nn[2], 3))
            j = verts.get(k)
            if j is None:
                j = verts[k] = len(pos) // 3
                pos += co; nrm += nn; uv1 += tex[li].uv[:]; uv2 += lm[li].uv[:]
            idx.append(j)
    entry = {'vertices': len(pos) // 3, 'indices': len(idx)}
    for name, arr, fmt in (('position', pos, 'f'), ('normal', nrm, 'f'), ('uv', uv1, 'f'), ('uv2', uv2, 'f'), ('index', idx, 'I')):
        while len(blob) % 4: blob.append(0)
        entry[name] = [len(blob), len(arr)]
        blob += struct.pack('<%d%s' % (len(arr), fmt), *arr)
    parts[ob.name] = entry
open(os.path.join(OUT, 'house.bin'), 'wb').write(blob)
json.dump({'version': 1, 'noAO': sorted(NO_AO), 'parts': parts, 'shrubs': G['shrubs'], 'trees': G['trees'],
           'ground': {'x0': X0, 'x1': X1, 'z0': Z0, 'z1': Z1}}, open(os.path.join(OUT, 'house.json'), 'w'))
print('wrote', len(blob) // 1000, 'KB,', sum(p['vertices'] for p in parts.values()), 'vertices')
