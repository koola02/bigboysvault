# Animates a trainer's four cut-out pictures in Blender and renders the map-sheet frames (the owner's original
# trainers, 29 Nov 2026). Input (made by the Animations page's rig): <dir>/<id>.json with, per view (front, quarter,
# side, back), the mesh (UVs, triangles by layer: body, arms, legs) and each of the 12 sheet frames' vertex positions
# (in the picture's pixels; side views also the far limbs), and <dir>/<id>/<view>.png, the clean cut-out.
# Each view becomes Blender meshes textured with the cut-out, one shape key per sheet frame (keyed on the timeline as
# an animation), layered: far limbs (shaded) behind, body, arms in front. Every frame renders on transparency at
# 256 x 320 (four times the 64 x 80 sheet frame), feet on the bottom edge.
# Run in Blender: set ARGS = dict(dir=..., id=..., height_px=..., out=...) then exec this file.
import bpy, json, math, os

FRAMES = 12


def _scene():
    sc = bpy.data.scenes.get('Sprites') or bpy.data.scenes.new('Sprites')
    bpy.context.window.scene = sc
    sc.render.engine = 'BLENDER_EEVEE'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.render.film_transparent = True
    # rendered with room to spare (320 x 400 at the same scale); the sheet maker crops each frame to 256 x 320 and
    # only a frame that would not fit (a raised hand, arms spread) is shrunk a little
    sc.render.resolution_x, sc.render.resolution_y = 320, 400
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    try:
        sc.eevee.taa_render_samples = 16
    except Exception:
        pass
    sc.frame_start, sc.frame_end = 1, FRAMES
    cam = bpy.data.objects.get('SpriteCam') or bpy.data.objects.new('SpriteCam', bpy.data.cameras.new('SpriteCam'))
    if cam.name not in sc.collection.objects:
        sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 1.25          # 1.0 world = 80 sheet pixels; 1.25 gives the room to spare
    cam.location = (0, -5, 0.625 - 0.004)  # ground (z = 0) on the bottom edge
    cam.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = cam
    return sc


def _material(name, img, dim=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Cubic'
    tex.extension = 'CLIP'
    em = nt.nodes.new('ShaderNodeEmission')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mixs = nt.nodes.new('ShaderNodeMixShader')
    if dim != 1.0:
        mul = nt.nodes.new('ShaderNodeMix')
        mul.data_type = 'RGBA'
        mul.blend_type = 'MULTIPLY'
        mul.inputs['Factor'].default_value = 1.0
        mul.inputs['B'].default_value = (dim, dim, dim * 1.02, 1)
        nt.links.new(tex.outputs['Color'], mul.inputs['A'])
        nt.links.new(mul.outputs['Result'], em.inputs['Color'])
    else:
        nt.links.new(tex.outputs['Color'], em.inputs['Color'])
    nt.links.new(tex.outputs['Alpha'], mixs.inputs['Fac'])
    nt.links.new(tr.outputs[0], mixs.inputs[1])
    nt.links.new(em.outputs[0], mixs.inputs[2])
    nt.links.new(mixs.outputs[0], out.inputs['Surface'])
    try:
        m.surface_render_method = 'BLENDED'
    except Exception:
        m.blend_method = 'BLEND'
    return m


def _layer(sc, col, name, v, tris, frames, mat, depth, scale):
    """One layer of one view: its triangles, textured, with a shape key per sheet frame."""
    if not tris:
        return None
    used = sorted(set(tris))
    remap = {o: i for i, o in enumerate(used)}
    mx, by = v['mx'], v['by']

    def pts(fr):
        return [((fr[o * 2] - mx) * scale, 0.0, (by - fr[o * 2 + 1]) * scale) for o in used]
    me = bpy.data.meshes.new(name)
    faces = [(remap[tris[i]], remap[tris[i + 1]], remap[tris[i + 2]]) for i in range(0, len(tris), 3)]
    me.from_pydata(pts(frames[0]), [], faces)
    uvl = me.uv_layers.new(name='UV')
    uv = v['uv']
    for poly in me.polygons:
        for li in poly.loop_indices:
            o = used[me.loops[li].vertex_index]
            uvl.data[li].uv = (uv[o * 2], 1.0 - uv[o * 2 + 1])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = (0, depth, 0)
    col.objects.link(ob)
    ob.shape_key_add(name='Frame 0')
    for k in range(1, len(frames)):
        key = ob.shape_key_add(name=f'Frame {k}')
        for i, p in enumerate(pts(frames[k])):
            key.data[i].co = p
    # the animation on the timeline: frame k+1 shows sheet frame k
    keys = ob.data.shape_keys.key_blocks
    for k in range(1, len(frames)):
        for f in range(1, FRAMES + 1):
            keys[k].value = 1.0 if f == k + 1 else 0.0
            keys[k].keyframe_insert('value', frame=f)
    return ob


def render_trainer(d, cid, height_px, out):
    sc = _scene()
    data = json.load(open(os.path.join(d, f'{cid}.json'), encoding='utf-8'))
    col = bpy.data.collections.get('Sprite ' + cid)
    if col:
        for o in list(col.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        col = bpy.data.collections.new('Sprite ' + cid)
        sc.collection.children.link(col)
    # only this trainer is rendered: every other trainer's collection is hidden from the render
    for other in sc.collection.children:
        if other.name.startswith('Sprite '):
            other.hide_render = other is not col
    os.makedirs(os.path.join(out, cid), exist_ok=True)
    made = {}
    for view in ('front', 'quarter', 'side', 'back'):
        v = data.get(view)
        if not v:
            continue
        def load(suffix):
            im = bpy.data.images.load(os.path.join(d, cid, f'{view}{suffix}.png'), check_existing=False)
            im.name = f'{cid} {view}{suffix}'
            im.alpha_mode = 'STRAIGHT'
            return im
        # three pictures: the whole cut-out (legs of the far side), the body with the arms painted out, the arms alone
        img, img_body, img_arm = load(''), load('-body'), load('-arm')
        arm_tri = json.load(open(os.path.join(d, cid, f'{view}-layers.json'), encoding='utf-8'))['arm_tri']
        scale = (height_px / 80.0) / v['Hb']
        m_body, m_arm = _material(f'{cid} {view} body', img_body), _material(f'{cid} {view} arm', img_arm)
        m_far_leg, m_far_arm = _material(f'{cid} {view} far leg', img, 0.7), _material(f'{cid} {view} far arm', img_arm, 0.7)
        layers = []
        if v.get('far'):
            # the far side: its leg and its arm, shaded, behind everything
            layers.append(_layer(sc, col, f'{cid} {view} far leg', v, v['legs'], v['far'], m_far_leg, 0.08, scale))
            layers.append(_layer(sc, col, f'{cid} {view} far arm', v, arm_tri, v['far'], m_far_arm, 0.06, scale))
        # the body never follows the arms; the arms move on their own in front
        layers.append(_layer(sc, col, f'{cid} {view} body', v, v['tri'], v['body'], m_body, 0.0, scale))
        layers.append(_layer(sc, col, f'{cid} {view} arms', v, arm_tri, v['near'], m_arm, -0.06, scale))
        made[view] = [l for l in layers if l]
    # render each view's frames with only that view showing
    for view, obs in made.items():
        for other, oo in made.items():
            for o in oo:
                o.hide_render = other != view
        for k in range(FRAMES):
            sc.frame_set(k + 1)   # the timeline holds the animation: frame k+1 shows sheet frame k
            sc.render.filepath = os.path.join(out, cid, f'{view}-{k:02d}.png')
            bpy.ops.render.render(write_still=True, scene=sc.name)
    for oo in made.values():
        for o in oo:
            o.hide_render = False
    return {v: len(o) for v, o in made.items()}


if 'ARGS' in globals():
    RESULT = render_trainer(ARGS['dir'], ARGS['id'], ARGS['height_px'], ARGS['out'])
