# Genera gli umani di RESIDUI: personaggi MakeHuman (CC0) con rig cmu_mb, animati con motion capture CMU (BVH),
# esportati in glTF incorporato. Uso: blender -b --factory-startup --python gen_humans.py -- OUT ASSETZIP BVHDIR
import bpy, sys, os, json, zipfile, shutil, math, traceback
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, ASSETZIP, BVHDIR = argv[0], argv[1], argv[2]
os.makedirs(os.path.join(OUT, 'prev'), exist_ok=True)
LOG = open(os.path.join(OUT, 'log.txt'), 'w')
def log(*a):
    s = ' '.join(str(x) for x in a); print('[GEN]', s); LOG.write(s + '\n'); LOG.flush()

import addon_utils
mod = None
for name in ('bl_ext.user_default.mpfb', 'mpfb'):
    try:
        addon_utils.enable(name, default_set=True, handle_error=None); mod = name; break
    except Exception as e:
        log('enable fail', name, e)
log('mpfb module', mod)
import importlib
LS = importlib.import_module(mod + '.services.locationservice').LocationService
AS = importlib.import_module(mod + '.services.assetservice').AssetService
HS = importlib.import_module(mod + '.services.humanservice').HumanService
RS = importlib.import_module(mod + '.services.rigservice').RigService

UD = LS.get_user_data()
log('user data', UD)
if not os.path.isdir(os.path.join(UD, 'skins')):
    zipfile.ZipFile(ASSETZIP).extractall(UD)
    if not os.path.isdir(os.path.join(UD, 'skins')):
        for d in os.listdir(UD):
            p = os.path.join(UD, d)
            if os.path.isdir(os.path.join(p, 'skins')):
                for x in os.listdir(p): shutil.move(os.path.join(p, x), os.path.join(UD, x))
log('user data dirs', sorted(os.listdir(UD)))
try: AS.update_all_asset_lists()
except Exception as e: log('update lists', e)

def files(sub, ext):
    out = []
    for dp, _, fs in os.walk(os.path.join(UD, sub)):
        out += [os.path.join(dp, f) for f in fs if f.endswith(ext)]
    return out
for sub, ext in [('skins', '.mhmat'), ('clothes', '.mhclo'), ('proxymeshes', '.proxy'), ('hair', '.mhclo'), ('eyebrows', '.mhclo'), ('eyelashes', '.mhclo'), ('eyes', '.mhclo'), ('teeth', '.mhclo')]:
    log(sub, [os.path.basename(f) for f in files(sub, ext)][:60])

def pick(sub, ext, prefs):
    fl = files(sub, ext)
    for p in prefs:
        for f in fl:
            if p in os.path.basename(f).lower():
                return os.path.basename(os.path.dirname(f)) + '/' + os.path.basename(f)
    return (os.path.basename(os.path.dirname(fl[0])) + '/' + os.path.basename(fl[0])) if fl else ''

PRESETS = {
    'worker': dict(gender=1.0, age=.72, weight=.6, muscle=.5, height=.5, skin=['middleage_caucasian_male', 'middleage_lightskinned_male', 'young_caucasian_male', 'male'],
                   clothes=[['worksuit', 'casualsuit0', 'male_casualsuit'], ['shoes0', 'shoes']], hair=['short02', 'short04', 'short'], proxy=['male_generic']),
    'clerk': dict(gender=0.0, age=.55, weight=.5, muscle=.45, height=.45, skin=['young_caucasian_female', 'middleage_caucasian_female', 'female'],
                  clothes=[['female_elegantsuit', 'female_casualsuit', 'casualsuit'], ['shoes0', 'shoes']], hair=['bob', 'ponytail', 'long'], proxy=['female_generic']),
}

CLIPS = [  # nome, file, frame iniziale, frame finale (a 120 fps), loop
    ('crawl', '111/111_03.bvh', 0, 1400, True),
    ('getup', '111/111_06.bvh', 0, 900, False),
    ('hurtwalk', '091/91_26.bvh', 0, 1400, True),
    ('limp', '077/77_19.bvh', 0, 1200, True),
    ('zombie', '104/104_41.bvh', 0, 1200, True),
    ('sweep', '086/86_12.bvh', 0, 2400, True),
    ('fall', '090/90_16.bvh', 0, 700, False),
    ('liedown', '113/113_08.bvh', 0, 1300, False),
    ('sit', '013/13_04.bvh', 0, 1300, True),
    ('look', '077/77_05.bvh', 0, 1500, True),
]

def bone_order(arm):
    out = []
    def rec(b):
        out.append(b.name)
        for c in b.children: rec(c)
    for b in arm.data.bones:
        if b.parent is None: rec(b)
    return out

def make_human(key, P):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try: addon_utils.enable(mod, default_set=True)
    except Exception: pass
    hi = HS._create_default_human_info_dict()
    ph = hi['phenotype']
    for k in ('gender', 'age', 'weight', 'muscle', 'height'):
        if k in ph: ph[k] = P[k]
    hi['rig'] = 'cmu_mb'
    hi['skin_mhmat'] = pick('skins', '.mhmat', P['skin'])
    hi['skin_material_type'] = 'GAMEENGINE'
    hi['eyes'] = pick('eyes', '.mhclo', ['low-poly', 'high-poly'])
    hi['eyes_material_type'] = 'GAMEENGINE'
    hi['eyebrows'] = pick('eyebrows', '.mhclo', ['eyebrow001', 'eyebrow'])
    hi['eyelashes'] = pick('eyelashes', '.mhclo', ['eyelashes01', 'eyelashes'])
    hi['hair'] = pick('hair', '.mhclo', P['hair'])
    hi['proxy'] = pick('proxymeshes', '.proxy', P['proxy'])
    hi['clothes'] = [c for c in (pick('clothes', '.mhclo', pr) for pr in P['clothes']) if c]
    hi['clothes_material_type'] = 'GAMEENGINE'
    hi['name'] = key
    log('human_info', key, json.dumps({k: hi[k] for k in ('skin_mhmat', 'eyes', 'eyebrows', 'hair', 'proxy', 'clothes')}))
    st = HS.get_default_deserialization_settings()
    st['subdiv_levels'] = 0
    st['override_clothes_model'] = 'GAMEENGINE'
    st['override_eyes_model'] = 'GAMEENGINE'
    base = HS.deserialize_from_dict(hi, st)
    rig = base.parent if base.parent and base.parent.type == 'ARMATURE' else next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    log('objects', [(o.name, o.type) for o in bpy.data.objects])
    # T-pose come posa di riposo (stessa posa di riposo dei BVH CMU)
    pose = json.load(open(os.path.join(LS.get_mpfb_data('poses'), 'cmu_mb_fk', 't-pose.json')))
    for o in bpy.data.objects: o.select_set(False)
    bpy.context.view_layer.objects.active = rig; rig.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    RS.set_pose_from_dict(rig, pose)
    bpy.ops.object.mode_set(mode='OBJECT')
    RS.apply_pose_as_rest_pose(rig)
    bpy.ops.object.mode_set(mode='OBJECT')
    return base, rig

def retarget(rig, clip):
    name, fn, f0, f1, loop = clip
    path = os.path.join(BVHDIR, fn)
    if not os.path.isfile(path):
        log('manca bvh', path); return False
    for o in bpy.context.selected_objects: o.select_set(False)
    bpy.ops.import_anim.bvh(filepath=path, global_scale=1.0, frame_start=0, use_fps_scale=False, update_scene_fps=False, update_scene_duration=False, rotate_mode='NATIVE', axis_forward='-Z', axis_up='Y')
    src = bpy.context.selected_objects[0]
    sc = bpy.context.scene
    # orientamento: allinea il "verso sinistra" del bvh a quello del rig
    def leftv(o):
        bl, br = o.data.bones.get('LeftUpLeg'), o.data.bones.get('RightUpLeg')
        return (o.matrix_world @ bl.head_local) - (o.matrix_world @ br.head_local)
    sc.frame_set(0)
    a = leftv(src); b = leftv(rig); a.z = b.z = 0
    ang = math.atan2(b.y, b.x) - math.atan2(a.y, a.x)
    src.rotation_euler.z += ang
    bpy.context.view_layer.update()
    # scala: altezza dei fianchi
    def hh(o):
        hip = (o.matrix_world @ o.data.bones['Hips'].head_local).z
        toe = min((o.matrix_world @ o.data.bones[n].head_local).z for n in ('LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot') if n in o.data.bones)
        return hip - toe
    k = hh(rig) / max(1e-4, hh(src))
    src.scale = (src.scale[0] * k,) * 3
    bpy.context.view_layer.update()
    order = [n for n in bone_order(rig) if n in src.pose.bones]
    srest = {n: (src.matrix_world @ src.data.bones[n].matrix_local).to_3x3().normalized() for n in order}
    trest = {n: (rig.matrix_world @ rig.data.bones[n].matrix_local).to_3x3().normalized() for n in order}
    rw = rig.matrix_world.to_3x3().normalized(); rwi = rw.inverted()
    act = bpy.data.actions.new(name); act.use_fake_user = True
    rig.animation_data_create(); rig.animation_data.action = act
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    nframes = 0
    end = min(f1, int(src.animation_data.action.frame_range[1]))
    for fi, f in enumerate(range(f0, end, 4)):
        sc.frame_set(f)
        des = {}
        for n in order:
            Ws = (src.matrix_world @ src.pose.bones[n].matrix).to_3x3().normalized()
            Rt = rwi @ (Ws @ srest[n].inverted() @ trest[n])
            des[n] = Rt
            bone = rig.data.bones[n]; pb = rig.pose.bones[n]
            Bl = bone.matrix_local.to_3x3().normalized()
            if bone.parent is None or bone.parent.name not in des:
                q = (Bl.inverted() @ Rt).to_quaternion()
                hp = rig.matrix_world.inverted() @ (src.matrix_world @ src.pose.bones[n].head)
                pb.location = Bl.inverted() @ (hp - bone.head_local)
                pb.keyframe_insert('location', frame=fi)
            else:
                Pb = bone.parent.matrix_local.to_3x3().normalized()
                q = ((des[bone.parent.name] @ Pb.inverted() @ Bl).inverted() @ Rt).to_quaternion()
            pb.rotation_quaternion = q
            pb.keyframe_insert('rotation_quaternion', frame=fi)
        nframes += 1
    # rendi i quaternioni continui
    for fc in act.fcurves:
        pass
    track = rig.animation_data.nla_tracks.new(); track.name = name
    track.strips.new(name, 0, act); rig.animation_data.action = None
    bpy.data.objects.remove(src, do_unlink=True)
    log('clip', name, 'frames', nframes, 'scale', round(k, 3))
    return True

def preview(rig, key):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x, sc.render.resolution_y = 360, 480
    sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    for tr in rig.animation_data.nla_tracks:
        act = tr.strips[0].action; n = int(act.frame_range[1])
        rig.animation_data.action = act
        for tr2 in rig.animation_data.nla_tracks: tr2.mute = True
        for i, f in enumerate([0, n // 3, (2 * n) // 3]):
            sc.frame_set(f)
            hp = rig.matrix_world @ rig.pose.bones['Hips'].head
            cam.location = Vector((hp.x + 2.2, hp.y - 3.2, 1.3)); d = Vector((hp.x, hp.y, max(.5, hp.z))) - cam.location
            cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = os.path.join(OUT, 'prev', f'{key}_{act.name}_{i}.png')
            bpy.ops.render.render(write_still=True)
        rig.animation_data.action = None
    for tr2 in rig.animation_data.nla_tracks: tr2.mute = False
    # posa di riposo
    sc.frame_set(0); rig.animation_data.action = None
    for tr2 in rig.animation_data.nla_tracks: tr2.mute = True
    hp = rig.matrix_world @ rig.pose.bones['Hips'].head
    cam.location = Vector((hp.x, hp.y - 3.4, 1.2)); cam.rotation_euler = (Vector((hp.x, hp.y, 1.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(OUT, 'prev', f'{key}_rest.png'); bpy.ops.render.render(write_still=True)
    for tr2 in rig.animation_data.nla_tracks: tr2.mute = False

def export(base, rig, key):
    for img in bpy.data.images:
        try:
            if img.size[0] > 512: img.scale(512, max(1, int(512 * img.size[1] / img.size[0])))
        except Exception as e: log('img', img.name, e)
    for o in bpy.data.objects: o.select_set(False)
    rig.select_set(True)
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.parent == rig and o != base: o.select_set(True)
    if not any(o.type == 'MESH' and o.select_get() for o in bpy.data.objects): base.select_set(True)
    log('export', [o.name for o in bpy.data.objects if o.select_get()])
    path = os.path.join(OUT, key + '.json')
    tmp = os.path.join(OUT, 'tmp_' + key); os.makedirs(tmp, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(tmp, key + '.gltf'), export_format='GLTF_SEPARATE', use_selection=True, export_apply=False,
                              export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_step=1,
                              export_image_format='JPEG', export_morph=False, export_skins=True, export_yup=True)
    import base64
    g = json.load(open(os.path.join(tmp, key + '.gltf')))
    for b in g.get('buffers', []):
        if 'uri' in b and not b['uri'].startswith('data:'):
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(open(os.path.join(tmp, b['uri']), 'rb').read()).decode()
    for im in g.get('images', []):
        if 'uri' in im and not im['uri'].startswith('data:'):
            ext = im['uri'].lower().rsplit('.', 1)[-1]; mt = 'image/png' if ext == 'png' else 'image/jpeg'
            im['uri'] = 'data:' + mt + ';base64,' + base64.b64encode(open(os.path.join(tmp, im['uri']), 'rb').read()).decode()
    json.dump(g, open(path, 'w'), separators=(',', ':'))
    shutil.rmtree(tmp, ignore_errors=True)
    log('saved', path, os.path.getsize(path))

for key, P in PRESETS.items():
    try:
        base, rig = make_human(key, P)
        bpy.context.scene.render.fps = 30
        for c in CLIPS:
            try: retarget(rig, c)
            except Exception: log('clip error', c[0], traceback.format_exc())
        try: preview(rig, key)
        except Exception: log('preview error', traceback.format_exc())
        export(base, rig, key)
    except Exception:
        log('human error', key, traceback.format_exc())
LOG.close()
