# Toon character kit for Blender 5.2 (the owner's original trainers, 29 Nov 2026). Builds stylised cel-shaded
# characters from code: bodies and clothes grown round a few joints (Skin modifier, smoothed), heads shaped from
# spheres, tapered hair strands, flat anime eyes, toon materials (light read through Shader to RGB into a stepped
# ramp) and dark outlines (an inverted shell: Solidify with flipped normals and a back-face-culled black material).
# Everything goes into its own scene and collection; the turnaround views are rendered with an orthographic camera.
# Run inside Blender: exec(open(path).read()) then use the functions.
import bpy, bmesh, math
from mathutils import Vector, Matrix


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


def mix(a, b, t):
    pa, pb = a.lstrip('#'), b.lstrip('#')
    ca = [int(pa[i:i + 2], 16) for i in (0, 2, 4)]
    cb = [int(pb[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(ca, cb))


# ---------------------------------------------------------------- scene
def scene(name):
    sc = bpy.data.scenes.get(name) or bpy.data.scenes.new(name)
    bpy.context.window.scene = sc
    sc.render.engine = 'BLENDER_EEVEE'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = 1100, 1400
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    try:
        sc.eevee.taa_render_samples = 32
    except Exception:
        pass
    if not sc.world:
        sc.world = bpy.data.worlds.new(name + ' World')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (0.75, 0.75, 0.77, 1)
        bg.inputs[1].default_value = 0.6
    return sc


def collection(sc, name):
    col = bpy.data.collections.get(name)
    if col:
        for o in list(col.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        col = bpy.data.collections.new(name)
    if col.name not in sc.collection.children:
        sc.collection.children.link(col)
    return col


# ---------------------------------------------------------------- materials
_MATS = {}


def toon(name, base, shade=None, light=None, steps=(0.38, 0.78)):
    """A flat toon material: shadow, base and highlight bands from how much light falls on it."""
    key = (name, base)
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse')
    dif.inputs['Color'].default_value = (1, 1, 1, 1)
    s2r = nt.nodes.new('ShaderNodeShaderToRGB')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.0, srgb(shade or mix(base, '#1a1430', 0.32))
    el[1].position, el[1].color = steps[0], srgb(base)
    e3 = el.new(steps[1])
    e3.color = srgb(light or mix(base, '#ffffff', 0.22))
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(dif.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs['Color'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    _MATS[key] = m
    return m


def flat(name, col):
    """A flat colour that ignores light (eyes, lines on the face)."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = srgb(col)
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m


def outline_mat():
    m = bpy.data.materials.get('Outline')
    if m:
        return m
    m = flat('Outline', '#16121c')
    m.use_backface_culling = True
    return m


# ---------------------------------------------------------------- objects
def _link(obj, col, parent=None):
    col.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def finish(obj, mat, outline=0.006, subsurf=2, smooth=True):
    """Material, smooth shading, subdivision and the outline shell."""
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if obj.type == 'MESH' and smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    if subsurf:
        m = obj.modifiers.new('Smooth', 'SUBSURF')
        m.levels, m.render_levels = subsurf, subsurf
    if outline:
        obj.data.materials.append(outline_mat())
        s = obj.modifiers.new('Outline', 'SOLIDIFY')
        s.thickness = outline
        s.offset = 1.0
        s.use_flip_normals = True
        s.use_rim = False
        s.material_offset = 1
    return obj


def skin(name, col, verts, edges, radii, mat, parent=None, outline=0.006, subsurf=2):
    """A smooth tube body grown round joints (Skin modifier); radii per joint, (rx, ry) or r."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([Vector(v) for v in verts], edges, [])
    obj = _link(bpy.data.objects.new(name, me), col, parent)
    sk = obj.modifiers.new('Skin', 'SKIN')
    sk.use_smooth_shade = True
    sk.branch_smoothing = 0.6
    for i, r in enumerate(radii):
        rx, ry = (r, r) if isinstance(r, (int, float)) else r
        me.skin_vertices[0].data[i].radius = (rx, ry)
    me.skin_vertices[0].data[0].use_root = True
    obj.data.materials.append(mat)
    if subsurf:
        m = obj.modifiers.new('Smooth', 'SUBSURF')
        m.levels, m.render_levels = subsurf, subsurf
    if outline:
        obj.data.materials.append(outline_mat())
        s = obj.modifiers.new('Outline', 'SOLIDIFY')
        s.thickness, s.offset, s.use_flip_normals, s.use_rim, s.material_offset = outline, 1.0, True, False, 1
    return obj


def bake(obj, keep=lambda co, n: True, cloth=0.0, mat=None, outline=0.006):
    """Turns a grown body (skin + smoothing) into a plain mesh, keeps only the faces where keep(centre, normal) is
    true (so a jacket can be opened at the front), gives it cloth thickness and an outline."""
    import bmesh as _bm
    dg = bpy.context.evaluated_depsgraph_get()
    for m in list(obj.modifiers):
        if m.type == 'SOLIDIFY':
            obj.modifiers.remove(m)
    dg.update()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    bm = _bm.new()
    bm.from_mesh(me)
    gone = [f for f in bm.faces if not keep(f.calc_center_median(), f.normal)]
    _bm.ops.delete(bm, geom=gone, context='FACES')
    bm.to_mesh(me)
    bm.free()
    mats = [m for m in obj.data.materials if m and m.name != 'Outline']
    obj.modifiers.clear()
    old = obj.data
    obj.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    me.materials.clear()
    me.materials.append(mat or (mats[0] if mats else None))
    for p in me.polygons:
        p.use_smooth = True
        p.material_index = 0
    if cloth:
        s = obj.modifiers.new('Cloth', 'SOLIDIFY')
        s.thickness, s.offset = cloth, 1.0
    if outline:
        me.materials.append(outline_mat())
        s = obj.modifiers.new('Outline', 'SOLIDIFY')
        s.thickness, s.offset, s.use_flip_normals, s.use_rim, s.material_offset = outline, 1.0, True, False, 1
    return obj


def blob(name, col, center, size, mat, parent=None, rot=(0, 0, 0), shape=None, outline=0.006, segments=24, subsurf=1):
    """A sphere stretched to `size` (half-extents), optionally reshaped point by point by shape(v) -> v."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=segments // 2 + 2, radius=1.0)
    for v in bm.verts:
        p = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if shape:
            p = Vector(shape(p))
        v.co = p
    bm.to_mesh(me)
    bm.free()
    obj = _link(bpy.data.objects.new(name, me), col, parent)
    obj.location = Vector(center)
    obj.rotation_euler = rot
    return finish(obj, mat, outline, subsurf)


def box(name, col, center, size, mat, parent=None, rot=(0, 0, 0), bevel=0.4, outline=0.006):
    """A rounded box (half-extents), corners rounded by `bevel` (share of the smallest half-extent)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bm.to_mesh(me)
    bm.free()
    obj = _link(bpy.data.objects.new(name, me), col, parent)
    obj.location, obj.rotation_euler = Vector(center), rot
    b = obj.modifiers.new('Round', 'BEVEL')
    b.width = min(size) * bevel
    b.segments = 4
    return finish(obj, mat, outline, 1)


def tube(name, col, points, radii, mat, parent=None, outline=0.005, resolution=10):
    """A tapered tube along points (hair strands, straps, ropes): a bezier curve made into a mesh."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 4
    cu.resolution_u = resolution
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, p, r in zip(sp.bezier_points, points, radii):
        bp.co = Vector(p)
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
        bp.radius = r
    tmp = bpy.data.objects.new(name + '_c', cu)
    col.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    obj = _link(bpy.data.objects.new(name, me), col, parent)
    return finish(obj, mat, outline, 0)


def disc(name, col, center, size, mat, parent=None, normal=(0, -1, 0), rot=0.0, segments=32, shape=None):
    """A flat shape facing `normal` (eyes, mouths, marks): an ellipse, or any outline given by shape(t) for t in 0..1."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    pts = []
    for i in range(segments):
        t = i / segments
        if shape:
            x, z = shape(t)
        else:
            a = t * math.tau
            x, z = math.cos(a), math.sin(a)
        pts.append(bm.verts.new((x * size[0], 0.0, z * size[1])))
    bm.faces.new(pts)
    bm.to_mesh(me)
    bm.free()
    obj = _link(bpy.data.objects.new(name, me), col, parent)
    n = Vector(normal).normalized()
    q = Vector((0, -1, 0)).rotation_difference(n)
    obj.rotation_euler = (q.to_matrix() @ Matrix.Rotation(rot, 3, 'Y')).to_euler()
    obj.location = Vector(center)
    obj.data.materials.append(mat)
    return obj


def empty(name, col, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    col.objects.link(e)
    return e


# ---------------------------------------------------------------- camera, light, views
def stage(sc, col, height=1.5, center_z=None):
    cam = bpy.data.objects.get('TurnCam')
    if not cam:
        cam = bpy.data.objects.new('TurnCam', bpy.data.cameras.new('TurnCam'))
    if cam.name not in col.objects:
        col.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = height * 1.12
    cz = center_z if center_z is not None else height * 0.5
    cam.location = (0, -6, cz)
    cam.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = cam
    sun = bpy.data.objects.get('TurnSun')
    if not sun:
        sun = bpy.data.objects.new('TurnSun', bpy.data.lights.new('TurnSun', 'SUN'))
    if sun.name not in col.objects:
        col.objects.link(sun)
    sun.data.energy = 3.0
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(52), math.radians(-18), math.radians(-32))
    return cam


VIEWS = (('front', 0), ('quarter', 35), ('side', 90), ('back', 180))


def render_views(sc, root, outdir, prefix):
    import os
    os.makedirs(outdir, exist_ok=True)
    out = []
    for view, deg in VIEWS:
        root.rotation_euler = (0, 0, math.radians(deg))
        sc.render.filepath = os.path.join(outdir, f'{prefix}-{view}.png')
        bpy.ops.render.render(write_still=True, scene=sc.name)
        out.append(sc.render.filepath)
    root.rotation_euler = (0, 0, 0)
    return out
