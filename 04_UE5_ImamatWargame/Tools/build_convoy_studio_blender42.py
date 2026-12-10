#!/usr/bin/env python3
"""
Studio-Grade 1845 Caucasus War Supply Convoy & Twin Draft Horses Builder (Blender 4.2.9 LTS)
Builds historical museum-quality animated GLBs:
  --variant imperial -> Convoy_Wagon_Imperial_Studio_v1.glb (1845 Separate Caucasus Corps "Сухарный фургон")
  --variant imamat   -> Convoy_Wagon_Imamat_Studio_v1.glb   (1845 Imamat Mountain Powder & Supply Arba)
"""
import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

REPO = "/Users/alibegov/Downloads/Кавказская война"
CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
ART = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f"

HORSE_BLEND = os.path.join(CACHE, "horse_master_rigged.blend")
HUMAN_BLEND = os.path.join(
    CACHE, "human_base_meshes", "human-base-meshes-bundle-v1.4.1", "human_base_meshes_bundle.blend"
)
SHAMIL_TEX = os.path.join(CACHE, "shamil_tex")
HEROES_TEX = os.path.join(CACHE, "heroes_tex")
HORSE_TEX = os.path.join(CACHE, "horse_tex")
ART_TEX = os.path.join(CACHE, "artillery_tex")
INF_TEX = os.path.join(CACHE, "infantry_tex")
CONVOY_TEX = os.path.join(CACHE, "convoy_tex")

VARIANT_SPECS = {
    "imperial": {
        "faction": "imperial",
        "glb": "Convoy_Wagon_Imperial_Studio_v1.glb",
        "blend": "convoy_imperial_studio.blend",
        "cycles_png": "iter40_convoy_imperial_cycles.png",
        "horse_l": ("Horse_DarkBay_Albedo.png", "Horsehair_Black_Cards.png"),
        "horse_r": ("Horse_DappleGrey_Albedo.png", "Horsehair_Grey_Cards.png"),
        "r_front": 0.42,
        "r_rear": 0.56,
        "bed_z": 0.78,
        "bed_len": 2.48,
        "bed_w": 1.24,
        "side_h": 0.56,
        "hoop_crown": 1.48,
    },
    "imamat": {
        "faction": "imamat",
        "glb": "Convoy_Wagon_Imamat_Studio_v1.glb",
        "blend": "convoy_imamat_studio.blend",
        "cycles_png": "iter40_convoy_imamat_cycles.png",
        "horse_l": ("Horse_RavenBlack_Albedo.png", "Horsehair_Black_Cards.png"),
        "horse_r": ("Horse_DarkBay_Albedo.png", "Horsehair_Black_Cards.png"),
        "r_front": 0.46,
        "r_rear": 0.62,
        "bed_z": 0.84,
        "bed_len": 2.42,
        "bed_w": 1.22,
        "side_h": 0.58,
        "hoop_crown": 1.50,
    },
}

# Shared longitudinal layout (Blender -Y = Forward -> Three.js +Z)
Y_HORSE_OFFSET = -1.52   # Horse nose ~ -3.14, horse rump ~ -0.67
Z_HORSE_OFFSET = -0.051  # Hooves at Z=0.051 in horse_master_rigged -> rest at Z=0.000
HORSE_SCALE_X = 1.04
HORSE_SPREAD_X = 0.46
AXLE_Y_FRONT = 0.04
AXLE_Y_REAR = 1.72
TRACK_HALF_X = 0.74


def parse_variant_arg():
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        for i, a in enumerate(args):
            if a == "--variant" and i + 1 < len(args):
                v = args[i + 1].strip().lower()
                if v in VARIANT_SPECS:
                    return v
    return "imperial"


def load_img(path, colorspace="sRGB"):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = colorspace
    return im


def make_pbr_mat(
    name,
    diff_path=None,
    rough_path=None,
    nor_path=None,
    metal_path=None,
    rough_val=0.85,
    metallic=0.0,
    nor_str=1.0,
    base_tint=None,
    specular_val=0.24,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough_val
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular_val if metallic < 0.2 else 0.5
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.0

    if diff_path:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = load_img(diff_path, "sRGB")
        if base_tint:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs[7].default_value = (base_tint[0], base_tint[1], base_tint[2], 1.0)
            nt.links.new(t.outputs["Color"], mix.inputs[6])
            nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        else:
            nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    elif base_tint:
        bsdf.inputs["Base Color"].default_value = (base_tint[0], base_tint[1], base_tint[2], 1.0)

    if rough_path:
        tr = nt.nodes.new("ShaderNodeTexImage")
        tr.image = load_img(rough_path, "Non-Color")
        nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])

    if metal_path:
        tm = nt.nodes.new("ShaderNodeTexImage")
        tm.image = load_img(metal_path, "Non-Color")
        nt.links.new(tm.outputs["Color"], bsdf.inputs["Metallic"])

    if nor_path:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = load_img(nor_path, "Non-Color")
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = nor_str
        nt.links.new(tn.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_alpha_card_mat(name, rgba_path, rough_val=0.76):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough_val
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.22
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.0
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = load_img(rgba_path, "sRGB")
    nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat.blend_method = "CLIP"
    mat.alpha_threshold = 0.34
    mat.use_backface_culling = False
    return mat


def smooth_mesh(obj):
    if obj and obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def ensure_box_uv(obj, scale=2.5):
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv[li].uv = (co.x * scale, co.y * scale)
            elif ax >= ay and ax >= az:
                uv[li].uv = (co.y * scale, co.z * scale)
            else:
                uv[li].uv = (co.x * scale, co.z * scale)


def link_new_mesh(name, bm, mat, uv_scale=2.5, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if uv_scale is not None:
        ensure_box_uv(obj, uv_scale)
    if smooth:
        smooth_mesh(obj)
    return obj


def add_box(bm, center, size_xyz, rot_euler=(0.0, 0.0, 0.0), bevel_amt=0.004):
    mat = (
        Matrix.Translation(center)
        @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((size_xyz[0], size_xyz[1], size_xyz[2], 1.0))
    )
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    if bevel_amt > 0.0:
        verts = res["verts"]
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel_amt, segments=2, affect="EDGES", clamp_overlap=True)


def add_cyl(bm, p0, p1, r0, r1=None, segs=12, cap_ends=True):
    if r1 is None:
        r1 = r0
    dv = p1 - p0
    length = dv.length
    if length < 1e-5:
        return
    z_ax = dv / length
    up_ref = Vector((0, 0, 1)) if abs(z_ax.z) < 0.92 else Vector((1, 0, 0))
    x_ax = up_ref.cross(z_ax).normalized()
    y_ax = z_ax.cross(x_ax).normalized()
    rot = Matrix((x_ax, y_ax, z_ax)).transposed().to_4x4()
    mid = (p0 + p1) * 0.5
    bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segs,
        radius1=r0,
        radius2=r1,
        depth=length,
        matrix=Matrix.Translation(mid) @ rot,
    )


def add_tube(bm, points, radius=0.01, n_ring=8, scale_xy=None, cap_ends=True):
    if len(points) < 2:
        return
    rings = []
    for idx, pt in enumerate(points):
        if idx == 0:
            tang = (points[1] - points[0]).normalized()
        elif idx == len(points) - 1:
            tang = (points[-1] - points[-2]).normalized()
        else:
            tang = (points[idx + 1] - points[idx - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.9 else Vector((1, 0, 0))
        b1 = tang.cross(up).normalized()
        b2 = tang.cross(b1).normalized()
        s1, s2 = (scale_xy if scale_xy else (1.0, 1.0))
        ring = []
        for k in range(n_ring):
            a = (k / n_ring) * math.pi * 2.0
            ring.append(bm.verts.new(pt + (b1 * (math.cos(a) * s1) + b2 * (math.sin(a) * s2)) * radius))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for ic in range(n_ring):
            icn = (ic + 1) % n_ring
            f = bm.faces.new((rings[i][ic], rings[i + 1][ic], rings[i + 1][icn], rings[i][icn]))
            f.smooth = True
    if cap_ends:
        bm.faces.new(list(reversed(rings[0]))).smooth = True
        bm.faces.new(rings[-1]).smooth = True


def interp_curve(x, pts):
    if x <= pts[0][0]:
        return pts[0][1]
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        if x <= x1:
            t = (x - x0) / max(1e-6, x1 - x0)
            return y0 * (1.0 - t) + y1 * t
    return pts[-1][1]


def build_convoy_materials(faction):
    is_imp = (faction == "imperial")
    wood_prefix = "imperial_wagon_wood" if is_imp else "imamat_wagon_wood"
    canopy_prefix = "canvas_tilt_imperial" if is_imp else "felt_canopy_imamat"

    mats = {
        "wagon_wood": make_pbr_mat(
            "Convoy_WagonWood_Mat",
            os.path.join(CONVOY_TEX, f"{wood_prefix}_diff.png"),
            os.path.join(CONVOY_TEX, f"{wood_prefix}_rough.png"),
            os.path.join(CONVOY_TEX, f"{wood_prefix}_nor.png"),
            rough_val=0.80, nor_str=1.30,
        ),
        "oak_plain": make_pbr_mat(
            "Convoy_OakPole_Mat",
            os.path.join(ART_TEX, "oak_diff.png"),
            os.path.join(ART_TEX, "oak_rough.png"),
            os.path.join(ART_TEX, "oak_nor.png"),
            rough_val=0.84, nor_str=1.30,
        ),
        "barrel_oak": make_pbr_mat(
            "Convoy_BarrelOak_Mat",
            os.path.join(CONVOY_TEX, "oak_barrel_diff.png"),
            os.path.join(CONVOY_TEX, "oak_barrel_rough.png"),
            os.path.join(CONVOY_TEX, "oak_barrel_nor.png"),
            rough_val=0.84, nor_str=1.30,
        ),
        "canopy": make_pbr_mat(
            "Convoy_Canopy_Mat",
            os.path.join(CONVOY_TEX, f"{canopy_prefix}_diff.png"),
            os.path.join(CONVOY_TEX, f"{canopy_prefix}_rough.png"),
            os.path.join(CONVOY_TEX, f"{canopy_prefix}_nor.png"),
            rough_val=0.92, nor_str=1.35, specular_val=0.18,
        ),
        "burlap": make_pbr_mat(
            "Convoy_BurlapSack_Mat",
            os.path.join(CONVOY_TEX, "burlap_sack_diff.png"),
            os.path.join(CONVOY_TEX, "burlap_sack_rough.png"),
            os.path.join(CONVOY_TEX, "burlap_sack_nor.png"),
            rough_val=0.92, nor_str=1.40, specular_val=0.18,
        ),
        "leather": make_pbr_mat(
            "Convoy_HarnessLeather_Mat",
            os.path.join(CONVOY_TEX, "harness_leather_diff.png"),
            os.path.join(CONVOY_TEX, "harness_leather_rough.png"),
            os.path.join(CONVOY_TEX, "harness_leather_nor.png"),
            rough_val=0.56, nor_str=1.20, specular_val=0.25,
        ),
        "black_leather": make_pbr_mat(
            "Convoy_BlackLeather_Mat",
            os.path.join(INF_TEX, "pack_leather_diff.png"),
            os.path.join(INF_TEX, "pack_leather_rough.png"),
            os.path.join(INF_TEX, "pack_leather_nor.png"),
            rough_val=0.48, nor_str=1.15, base_tint=(0.35, 0.35, 0.36), specular_val=0.28,
        ),
        "iron": make_pbr_mat(
            "Convoy_ForgedIron_Mat",
            os.path.join(CONVOY_TEX, "forged_iron_diff.png"),
            os.path.join(CONVOY_TEX, "forged_iron_rough.png"),
            os.path.join(CONVOY_TEX, "forged_iron_nor.png"),
            rough_val=0.52, metallic=0.84, nor_str=1.30,
        ),
        "brass": make_pbr_mat(
            "Convoy_Brass_Mat",
            os.path.join(ART_TEX, "brass_diff.png"),
            rough_val=0.30, metallic=0.88,
        ),
        "silver": make_pbr_mat(
            "Convoy_Silver_Mat",
            os.path.join(SHAMIL_TEX, "kubachi_niello_diff.png"),
            rough_val=0.28, metallic=0.92,
        ),
        "rope": make_pbr_mat(
            "Convoy_HempRope_Mat",
            os.path.join(ART_TEX, "rope_diff.png"),
            rough_val=0.92, specular_val=0.16,
        ),
        "tar_dark": make_pbr_mat(
            "Convoy_TarDark_Mat",
            None, rough_val=0.32, base_tint=(0.04, 0.035, 0.03), specular_val=0.35,
        ),
        "skin": make_pbr_mat(
            "Driver_Skin_Mat",
            os.path.join(SHAMIL_TEX, "shamil_skin_diff.png"),
            os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"),
            None,
            rough_val=0.60,
        ),
        "eye": make_pbr_mat(
            "Driver_Eye_Mat",
            os.path.join(SHAMIL_TEX, "shamil_eye_diff.png"),
            rough_val=0.12, specular_val=0.45,
        ),
        "forage_hay": make_pbr_mat(
            "Convoy_ForageHay_Mat",
            os.path.join(ART_TEX, "rope_diff.png"),
            rough_val=0.95, base_tint=(0.76, 0.68, 0.36), specular_val=0.14,
        ),
    }

    if is_imp:
        mats.update({
            "driver_coat": make_pbr_mat(
                "Driver_Greatcoat_Mat",
                os.path.join(INF_TEX, "greatcoat_grey_diff.png"),
                os.path.join(INF_TEX, "greatcoat_grey_rough.png"),
                os.path.join(INF_TEX, "greatcoat_grey_nor.png"),
                rough_val=0.92, nor_str=1.35, specular_val=0.20,
            ),
            "driver_cap": make_pbr_mat(
                "Driver_CapGreen_Mat",
                os.path.join(ART_TEX, "imp_uniform_diff.png"),
                os.path.join(ART_TEX, "imp_uniform_rough.png"),
                os.path.join(ART_TEX, "imp_uniform_nor.png"),
                rough_val=0.88, nor_str=1.25, specular_val=0.20,
            ),
            "driver_trim": make_pbr_mat(
                "Driver_RedTrim_Mat",
                os.path.join(ART_TEX, "imp_red_trim_diff.png"),
                os.path.join(ART_TEX, "imp_red_trim_rough.png"),
                os.path.join(ART_TEX, "imp_red_trim_nor.png"),
                rough_val=0.86, nor_str=1.10, specular_val=0.20,
            ),
            "driver_trousers": make_pbr_mat(
                "Driver_Trousers_Mat",
                os.path.join(ART_TEX, "imp_uniform_diff.png"),
                os.path.join(ART_TEX, "imp_uniform_rough.png"),
                rough_val=0.90, base_tint=(0.38, 0.42, 0.38), specular_val=0.18,
            ),
            "driver_face": make_pbr_mat(
                "Driver_Face_Mat",
                os.path.join(ART_TEX, "imp_face_bombardier_diff.png"),
                os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"),
                None,
                rough_val=0.60,
            ),
            "driver_hair": make_pbr_mat(
                "Driver_Mustache_Mat",
                None, rough_val=0.82, base_tint=(0.14, 0.09, 0.06), specular_val=0.20,
            ),
            "driver_belt": make_pbr_mat(
                "Driver_BuffStrap_Mat",
                os.path.join(CONVOY_TEX, "burlap_sack_diff.png"),
                rough_val=0.82, base_tint=(0.82, 0.78, 0.66), specular_val=0.22,
            ),
        })
    else:
        mats.update({
            "driver_coat": make_pbr_mat(
                "Driver_Cherkesska_Mat",
                os.path.join(HEROES_TEX, "murtazek", "cherkesska_diff.png"),
                os.path.join(HEROES_TEX, "murtazek", "cherkesska_rough.png"),
                os.path.join(HEROES_TEX, "murtazek", "cherkesska_nor.png"),
                rough_val=0.92, nor_str=1.35, specular_val=0.20,
            ),
            "driver_beshmet": make_pbr_mat(
                "Driver_Beshmet_Mat",
                os.path.join(INF_TEX, "murid3_beshmet_diff.png"),
                os.path.join(INF_TEX, "murid3_beshmet_rough.png"),
                os.path.join(INF_TEX, "murid3_beshmet_nor.png"),
                rough_val=0.66, nor_str=1.0, specular_val=0.25,
            ),
            "driver_papakha": make_pbr_mat(
                "Driver_Papakha_Mat",
                os.path.join(SHAMIL_TEX, "papakha_fur_diff.png"),
                os.path.join(SHAMIL_TEX, "papakha_fur_rough.png"),
                os.path.join(SHAMIL_TEX, "papakha_fur_nor.png"),
                rough_val=0.95, nor_str=1.55, specular_val=0.18,
            ),
            "driver_face": make_pbr_mat(
                "Driver_MuridFace_Mat",
                os.path.join(HEROES_TEX, "murtazek", "face_diff.png"),
                os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"),
                None,
                rough_val=0.60,
            ),
            "driver_beard_vol": make_pbr_mat(
                "Driver_BeardVol_Mat",
                os.path.join(HEROES_TEX, "murtazek", "beard_pbr_diff.png"),
                os.path.join(HEROES_TEX, "murtazek", "beard_pbr_rough.png"),
                os.path.join(HEROES_TEX, "murtazek", "beard_pbr_nor.png"),
                rough_val=0.84, nor_str=1.35, specular_val=0.18,
            ),
            "driver_beard_cards": make_alpha_card_mat(
                "Driver_BeardCards_Mat",
                os.path.join(HEROES_TEX, "murtazek", "beard_cards.png"),
                rough_val=0.80,
            ),
            "driver_trousers": make_pbr_mat(
                "Driver_Trousers_Mat",
                os.path.join(HEROES_TEX, "murtazek", "cherkesska_diff.png"),
                os.path.join(HEROES_TEX, "murtazek", "cherkesska_rough.png"),
                rough_val=0.90, base_tint=(0.40, 0.36, 0.32), specular_val=0.18,
            ),
            "driver_belt": make_pbr_mat(
                "Driver_Belt_Mat",
                os.path.join(INF_TEX, "pack_leather_diff.png"),
                os.path.join(INF_TEX, "pack_leather_rough.png"),
                rough_val=0.52, base_tint=(0.40, 0.36, 0.34), specular_val=0.28,
            ),
        })
    return mats


def create_master_rig():
    arm_data = bpy.data.armatures.new("Convoy_Master_Rig_Data")
    rig = bpy.data.objects.new("Convoy_Master_Rig", arm_data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    root = eb.new("Convoy_Root")
    root.head = Vector((0.0, 0.0, 0.0))
    root.tail = Vector((0.0, 0.0, 0.25))

    w_root = eb.new("Wagon_Body")
    w_root.head = Vector((0.0, 0.85, 0.60))
    w_root.tail = Vector((0.0, 0.85, 1.15))
    w_root.parent = root

    for bname, head, tail in [
        ("Driver_Spine", Vector((0.0, -0.06, 1.38)), Vector((0.0, -0.06, 1.92))),
        ("Driver_Head", Vector((0.0, -0.06, 1.92)), Vector((0.0, -0.06, 2.18))),
    ]:
        b = eb.new(bname)
        b.head = head
        b.tail = tail
        b.parent = w_root if bname == "Driver_Spine" else eb["Driver_Spine"]

    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def add_wheel_bones(rig, spec):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    w_root = eb["Wagon_Body"]
    wheel_specs = [
        ("Wheel_FL", -TRACK_HALF_X, AXLE_Y_FRONT, spec["r_front"]),
        ("Wheel_FR", +TRACK_HALF_X, AXLE_Y_FRONT, spec["r_front"]),
        ("Wheel_RL", -TRACK_HALF_X, AXLE_Y_REAR, spec["r_rear"]),
        ("Wheel_RR", +TRACK_HALF_X, AXLE_Y_REAR, spec["r_rear"]),
    ]
    for bname, wx, wy, wr in wheel_specs:
        b = eb.new(bname)
        # Align wheel bone along world X so local Y rotation or Z rotation?
        # Orient tail along +X so bone local +Y axis is wheel rotation axis? Let's make bone along +Y forward -> wait:
        # Easiest: vertical bone head=(wx, wy, wr), tail=(wx, wy, wr+0.25), then rotation_euler.x rotates around world +X!
        b.head = Vector((wx, wy, wr))
        b.tail = Vector((wx, wy, wr + 0.28))
        b.roll = 0.0
        b.parent = w_root
    bpy.ops.object.mode_set(mode="OBJECT")


def weight_to_bone(objs, rig, bone_name):
    for obj in objs:
        obj.parent = rig
        vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
        vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
        obj.modifiers.new("Armature", "ARMATURE").object = rig


def import_draft_horse(rig, prefix, offset_x, albedo_file, hair_file):
    before_objs = set(bpy.data.objects.keys())
    wanted = {"Horse (Beige) PL", "Horse_Body", "Horse_Eyes", "Horse_Mane", "Horse_Tail"}
    with bpy.data.libraries.load(HORSE_BLEND, link=False) as (data_from, data_to):
        data_to.objects = [name for name in data_from.objects if name in wanted]

    imported = [o for o in data_to.objects if o is not None]
    src_arm = None
    horse_meshes = {}
    for o in imported:
        if o.name not in bpy.context.collection.objects:
            bpy.context.collection.objects.link(o)
        if o.type == "ARMATURE":
            src_arm = o
        elif o.type == "MESH":
            base = o.name.split(".")[0]
            horse_meshes[base] = o

    # Read exact bone hierarchy & rest positions from src_arm Edit Mode
    bpy.context.view_layer.objects.active = src_arm
    bpy.ops.object.mode_set(mode="EDIT")
    src_bones = []
    for eb in src_arm.data.edit_bones:
        src_bones.append({
            "name": eb.name,
            "parent": eb.parent.name if eb.parent else None,
            "connect": eb.use_connect,
            "head": Vector((eb.head.x * HORSE_SCALE_X + offset_x, eb.head.y + Y_HORSE_OFFSET, eb.head.z + Z_HORSE_OFFSET)),
            "tail": Vector((eb.tail.x * HORSE_SCALE_X + offset_x, eb.tail.y + Y_HORSE_OFFSET, eb.tail.z + Z_HORSE_OFFSET)),
            "roll": eb.roll,
        })
    bpy.ops.object.mode_set(mode="OBJECT")

    # Add renamed bones into Convoy_Master_Rig
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb_dst = rig.data.edit_bones
    created = {}
    for bd in src_bones:
        nb = eb_dst.new(f"{prefix}_{bd['name']}")
        nb.head = bd["head"]
        nb.tail = bd["tail"]
        nb.roll = bd["roll"]
        created[bd["name"]] = nb
    for bd in src_bones:
        nb = created[bd["name"]]
        if bd["parent"] and bd["parent"] in created:
            nb.parent = created[bd["parent"]]
            nb.use_connect = bd["connect"]
        else:
            nb.parent = eb_dst["Convoy_Root"]
    bpy.ops.object.mode_set(mode="OBJECT")

    # Apply coat & hair card materials independently for this horse
    coat_img = load_img(os.path.join(HORSE_TEX, albedo_file), "sRGB")
    hair_mat = make_alpha_card_mat(f"{prefix}_HairCards_Mat", os.path.join(HORSE_TEX, hair_file), rough_val=0.76)

    horse_body = horse_meshes["Horse_Body"]
    new_mats = []
    for m in horse_body.data.materials:
        mc = m.copy()
        mc.name = f"{prefix}_{m.name}"
        if mc.use_nodes:
            for node in mc.node_tree.nodes:
                if node.type == "BSDF_PRINCIPLED":
                    if "Specular IOR Level" in node.inputs:
                        node.inputs["Specular IOR Level"].default_value = 0.22
                    if "Coat Weight" in node.inputs:
                        node.inputs["Coat Weight"].default_value = 0.0
                elif node.type == "TEX_IMAGE" and node.image and "Albedo" in node.image.name:
                    node.image = coat_img
        new_mats.append(mc)
    horse_body.data.materials.clear()
    for mc in new_mats:
        horse_body.data.materials.append(mc)

    horse_eyes = horse_meshes.get("Horse_Eyes")
    if horse_eyes:
        eye_mat = make_pbr_mat(f"{prefix}_HorseEye_Mat", None, rough_val=0.06, base_tint=(0.04, 0.025, 0.015), specular_val=0.5)
        horse_eyes.data.materials.clear()
        horse_eyes.data.materials.append(eye_mat)

    for key_h in ("Horse_Mane", "Horse_Tail"):
        mh = horse_meshes.get(key_h)
        if mh:
            mh.data.materials.clear()
            mh.data.materials.append(hair_mat)

    # Shift vertices, rename vertex groups, bind to Convoy_Master_Rig
    for key_m, mo in horse_meshes.items():
        mo.name = f"{prefix}_{key_m.replace('Horse_', '')}"
        mo.modifiers.clear()
        mo.parent = rig
        for v in mo.data.vertices:
            v.co = Vector((v.co.x * HORSE_SCALE_X + offset_x, v.co.y + Y_HORSE_OFFSET, v.co.z + Z_HORSE_OFFSET))
        for vg in mo.vertex_groups:
            if vg.name in created:
                vg.name = f"{prefix}_{vg.name}"
        mo.modifiers.new("Armature", "ARMATURE").object = rig

    # Enhance double-sided mane hair cards cleanly in translated horse coordinates
    bm_m = bmesh.new()
    uv_l = bm_m.loops.layers.uv.new("UVMap")
    base_pts = [
        Vector((0.0, -1.27, 1.94)),
        Vector((0.0, -1.16, 1.92)),
        Vector((0.0, -1.04, 1.85)),
        Vector((0.0, -0.91, 1.76)),
        Vector((0.0, -0.77, 1.67)),
        Vector((0.0, -0.63, 1.60)),
    ]
    mane_w = [0.22, 0.28, 0.32, 0.31, 0.26, 0.18]
    for side_x, droop_vec, layers in [
        (0.020, Vector((0.17, 0.04, -0.88)), 2),
        (-0.018, Vector((-0.18, 0.03, -0.86)), 2),
    ]:
        n_segs = len(base_pts) - 1
        for l_idx in range(layers):
            lat = Vector((math.copysign(0.015 * l_idx, side_x), 0.0, 0.005 * l_idx))
            rows = []
            for i, bp in enumerate(base_pts):
                t = i / n_segs
                rp = Vector((bp.x * HORSE_SCALE_X + offset_x, bp.y + Y_HORSE_OFFSET, bp.z + Z_HORSE_OFFSET))
                root_v = rp + Vector((side_x, 0, 0)) + lat
                tip_v = root_v + droop_vec * mane_w[i]
                mid_v = (root_v + tip_v) * 0.5 + Vector((math.copysign(0.035, side_x), 0, 0.014))
                rows.append((bm_m.verts.new(root_v), bm_m.verts.new(mid_v), bm_m.verts.new(tip_v), t))
            for i in range(n_segs):
                for idx_col, v0, v1 in [(0, 0.0, 0.5), (1, 0.5, 1.0)]:
                    f = bm_m.faces.new((rows[i][idx_col], rows[i + 1][idx_col], rows[i + 1][idx_col + 1], rows[i][idx_col + 1]))
                    f.smooth = True
                    uvs = [(rows[i][3], 1.0 - v0), (rows[i + 1][3], 1.0 - v0), (rows[i + 1][3], 1.0 - v1), (rows[i][3], 1.0 - v1)]
                    for lp, uvc in zip(f.loops, uvs):
                        lp[uv_l].uv = uvc
    mane_extra = link_new_mesh(f"{prefix}_ExtraManeCards", bm_m, hair_mat, uv_scale=None, smooth=True)
    mane_extra.parent = rig
    for bnm in (f"{prefix}_neck.001", f"{prefix}_neck.002", f"{prefix}_neck.003", f"{prefix}_spine.006"):
        mane_extra.vertex_groups.new(name=bnm)
    for v in mane_extra.data.vertices:
        vy = v.co.y - Y_HORSE_OFFSET
        if vy < -1.10:
            mane_extra.vertex_groups[f"{prefix}_neck.003"].add([v.index], 1.0, "REPLACE")
        elif vy < -0.84:
            mane_extra.vertex_groups[f"{prefix}_neck.002"].add([v.index], 0.7, "REPLACE")
            mane_extra.vertex_groups[f"{prefix}_neck.003"].add([v.index], 0.3, "REPLACE")
        else:
            mane_extra.vertex_groups[f"{prefix}_neck.001"].add([v.index], 0.8, "REPLACE")
            mane_extra.vertex_groups[f"{prefix}_spine.006"].add([v.index], 0.2, "REPLACE")
    mane_extra.modifiers.new("Armature", "ARMATURE").object = rig

    bpy.data.objects.remove(src_arm, do_unlink=True)
    return horse_body


def build_wagon_wheel(name, rig, bone_name, center_x, center_y, radius, mats):
    """Build 12-spoke wooden wheel centered at local Y/Z axle so bone X rotation spins cleanly."""
    bm_wood = bmesh.new()
    bm_iron = bmesh.new()

    cx, cy, cz = center_x, center_y, radius
    dir_out = -1.0 if cx < 0 else 1.0

    # 1. Turned wooden hub (`ступица`) & outer iron bands
    add_cyl(bm_wood, Vector((cx - dir_out * 0.085, cy, cz)), Vector((cx + dir_out * 0.115, cy, cz)), 0.092, 0.078, segs=18)
    add_cyl(bm_iron, Vector((cx - dir_out * 0.075, cy, cz)), Vector((cx - dir_out * 0.055, cy, cz)), 0.096, 0.095, segs=18)
    add_cyl(bm_iron, Vector((cx + dir_out * 0.088, cy, cz)), Vector((cx + dir_out * 0.118, cy, cz)), 0.082, 0.076, segs=18)
    # Linchpin end cap (`чека`)
    add_box(bm_iron, Vector((cx + dir_out * 0.125, cy, cz)), (0.014, 0.018, 0.125), bevel_amt=0.002)

    # 2. 12 Tapered Disched Spokes (`спицы`)
    n_spokes = 12
    rim_r_in = radius - 0.068
    rim_r_out = radius - 0.016
    for isp in range(n_spokes):
        a = (isp / n_spokes) * math.pi * 2.0
        p0 = Vector((cx, cy + math.cos(a) * 0.075, cz + math.sin(a) * 0.075))
        p1 = Vector((cx + dir_out * 0.016, cy + math.cos(a) * (rim_r_in + 0.010), cz + math.sin(a) * (rim_r_in + 0.010)))
        add_cyl(bm_wood, p0, p1, 0.022, 0.018, segs=8)

    # 3. Felloe Timber Rim (`обод`) & Forged Iron Tire (`шина`) with bolts
    n_ring = 32
    felloe_w = 0.056
    for idx_r in range(n_ring):
        a0 = (idx_r / n_ring) * math.pi * 2.0
        a1 = ((idx_r + 1) / n_ring) * math.pi * 2.0
        # 4 cross-section points per angle for wooden rim
        c0, s0 = math.cos(a0), math.sin(a0)
        c1, s1 = math.cos(a1), math.sin(a1)
        x_l = cx + dir_out * 0.016 - felloe_w * 0.5
        x_r = cx + dir_out * 0.016 + felloe_w * 0.5
        ring0 = [
            bm_wood.verts.new((x_l, cy + c0 * rim_r_in, cz + s0 * rim_r_in)),
            bm_wood.verts.new((x_r, cy + c0 * rim_r_in, cz + s0 * rim_r_in)),
            bm_wood.verts.new((x_r, cy + c0 * rim_r_out, cz + s0 * rim_r_out)),
            bm_wood.verts.new((x_l, cy + c0 * rim_r_out, cz + s0 * rim_r_out)),
        ]
        ring1 = [
            bm_wood.verts.new((x_l, cy + c1 * rim_r_in, cz + s1 * rim_r_in)),
            bm_wood.verts.new((x_r, cy + c1 * rim_r_in, cz + s1 * rim_r_in)),
            bm_wood.verts.new((x_r, cy + c1 * rim_r_out, cz + s1 * rim_r_out)),
            bm_wood.verts.new((x_l, cy + c1 * rim_r_out, cz + s1 * rim_r_out)),
        ]
        for k in range(4):
            kn = (k + 1) % 4
            bm_wood.faces.new((ring0[k], ring1[k], ring1[kn], ring0[kn])).smooth = True

        # Outer Iron Tire flush at R = radius (`Z = 0` at bottom!)
        r_ir_in = rim_r_out - 0.002
        r_ir_out = radius
        x_il = cx + dir_out * 0.016 - felloe_w * 0.52
        x_ir = cx + dir_out * 0.016 + felloe_w * 0.52
        ir0 = [
            bm_iron.verts.new((x_il, cy + c0 * r_ir_in, cz + s0 * r_ir_in)),
            bm_iron.verts.new((x_ir, cy + c0 * r_ir_in, cz + s0 * r_ir_in)),
            bm_iron.verts.new((x_ir, cy + c0 * r_ir_out, cz + s0 * r_ir_out)),
            bm_iron.verts.new((x_il, cy + c0 * r_ir_out, cz + s0 * r_ir_out)),
        ]
        ir1 = [
            bm_iron.verts.new((x_il, cy + c1 * r_ir_in, cz + s1 * r_ir_in)),
            bm_iron.verts.new((x_ir, cy + c1 * r_ir_in, cz + s1 * r_ir_in)),
            bm_iron.verts.new((x_ir, cy + c1 * r_ir_out, cz + s1 * r_ir_out)),
            bm_iron.verts.new((x_il, cy + c1 * r_ir_out, cz + s1 * r_ir_out)),
        ]
        for k in range(4):
            kn = (k + 1) % 4
            bm_iron.faces.new((ir0[k], ir1[k], ir1[kn], ir0[kn])).smooth = True

    o_w = link_new_mesh(f"{name}_Wood", bm_wood, mats["wagon_wood"], uv_scale=3.2)
    o_i = link_new_mesh(f"{name}_Iron", bm_iron, mats["iron"], uv_scale=4.5)
    weight_to_bone([o_w, o_i], rig, bone_name)
    return [o_w, o_i]


def build_wagon_chassis_canopy_cargo(rig, spec, mats):
    """Build 4-wheeled wagon bed, running gear, poles, hoops, canopy, cargo, spade & tar bucket."""
    is_imp = (spec["faction"] == "imperial")
    bm_wood = bmesh.new()
    bm_oak = bmesh.new()
    bm_iron = bmesh.new()
    bm_canopy = bmesh.new()
    bm_rope = bmesh.new()
    bm_burlap = bmesh.new()
    bm_barrel = bmesh.new()
    bm_leather = bmesh.new()
    bm_tar = bmesh.new()
    bm_hay = bmesh.new()

    rf = spec["r_front"]
    rr = spec["r_rear"]
    bz = spec["bed_z"]
    bl = spec["bed_len"]
    bw = spec["bed_w"]
    sh = spec["side_h"]

    y_front = AXLE_Y_FRONT - 0.34   # -0.30
    y_rear = y_front + bl           # +2.18 / +2.12
    y_canopy_start = y_front + 0.56 # Open front space for driver seat!

    # 1. Running Gear: Front & Rear Axletrees + Perch + Bolsters + Fifth-wheel circle
    add_box(bm_wood, Vector((0.0, AXLE_Y_FRONT, rf)), (1.16, 0.11, 0.10), bevel_amt=0.005)
    add_box(bm_wood, Vector((0.0, AXLE_Y_REAR, rr)), (1.16, 0.12, 0.11), bevel_amt=0.005)
    # Axle bolster blocks raising bed level above front/rear wheels
    add_box(bm_wood, Vector((0.0, AXLE_Y_FRONT, (rf + bz) * 0.5)), (0.94, 0.14, bz - rf), bevel_amt=0.004)
    add_box(bm_wood, Vector((0.0, AXLE_Y_REAR, (rr + bz) * 0.5)), (0.94, 0.14, max(0.08, bz - rr)), bevel_amt=0.004)
    # Reach perch pole connecting front and rear axles + iron fifth-wheel ring
    add_box(bm_wood, Vector((0.0, (AXLE_Y_FRONT + AXLE_Y_REAR) * 0.5, bz - 0.14)), (0.10, AXLE_Y_REAR - AXLE_Y_FRONT + 0.18, 0.08), bevel_amt=0.004)
    fw_pts = [Vector((math.cos((k / 20.0) * math.pi * 2.0) * 0.24, AXLE_Y_FRONT + math.sin((k / 20.0) * math.pi * 2.0) * 0.24, rf + 0.12)) for k in range(21)]
    add_tube(bm_iron, fw_pts, radius=0.015, n_ring=8)
    for sx in (-1.0, 1.0):
        add_cyl(bm_iron, Vector((sx * 0.54, AXLE_Y_FRONT, rf)), Vector((sx * 0.86, AXLE_Y_FRONT, rf)), 0.036, 0.032, segs=12)
        add_cyl(bm_iron, Vector((sx * 0.54, AXLE_Y_REAR, rr)), Vector((sx * 0.86, AXLE_Y_REAR, rr)), 0.040, 0.036, segs=12)

    # 2. Central Draft Pole (`дышло`), Front Sweeps (`вальки`), Swingletree Bar (`вага`) & Chains/Ropes!
    # Wagon pole extends from front axle bolster (Y=-0.04, Z=rf+0.08) straight forward between horses to Y=-2.86, Z=0.92
    pole_back = Vector((0.0, AXLE_Y_FRONT + 0.02, rf + 0.10))
    pole_front = Vector((0.0, Y_HORSE_OFFSET - 1.32, 0.88))
    add_cyl(bm_oak, pole_back, pole_front, 0.046, 0.034, segs=12)
    # Iron neck-yoke ring & hook on front tip of pole
    add_cyl(bm_iron, pole_front + Vector((0, 0.06, 0)), pole_front, 0.040, 0.039, segs=12)
    add_tube(
        bm_iron,
        [pole_front + Vector((math.cos((k / 14.0) * math.pi * 2.0) * 0.042, 0.0, math.sin((k / 14.0) * math.pi * 2.0) * 0.042)) for k in range(15)],
        radius=0.010, n_ring=6,
    )
    # Doubletree / Evener bar (`вага`) mounted on pole just ahead of front axle (`Y = -0.58`) + twin whiffletrees (`вальки`)
    evener_y = -0.56
    evener_z = 0.72
    add_box(bm_oak, Vector((0.0, evener_y, evener_z)), (1.16, 0.065, 0.055), bevel_amt=0.004)
    add_box(bm_iron, Vector((0.0, evener_y, evener_z)), (0.12, 0.080, 0.068), bevel_amt=0.002)
    for sx in (-1.0, 1.0):
        wx_c = sx * HORSE_SPREAD_X
        add_cyl(bm_oak, Vector((wx_c - 0.22, evener_y - 0.12, evener_z)), Vector((wx_c + 0.22, evener_y - 0.12, evener_z)), 0.024, 0.024, segs=10)
        add_cyl(bm_iron, Vector((wx_c, evener_y, evener_z)), Vector((wx_c, evener_y - 0.12, evener_z)), 0.012, 0.012, segs=8)
        # Neck-yoke chains/straps from pole tip to each horse's collar bottom!
        collar_bot = Vector((wx_c, Y_HORSE_OFFSET - 0.80, 1.04))
        add_tube(bm_iron if is_imp else bm_rope, [pole_front, (pole_front + collar_bot) * 0.5 + Vector((0, 0, -0.04)), collar_bot], radius=0.010, n_ring=6)

    # 3. Wagon Body: Longitudinal Deck Planks + Beveled Side Plank Boards + Vertical Rib Stakes + Iron Brackets!
    # Deck Floor
    n_floor_planks = 6
    plank_w = bw / n_floor_planks
    for ip in range(n_floor_planks):
        px = -bw * 0.5 + plank_w * (ip + 0.5)
        add_box(bm_wood, Vector((px, (y_front + y_rear) * 0.5, bz)), (plank_w - 0.006, bl, 0.036), bevel_amt=0.003)

    # Side walls (flared slightly outward by 4 deg for authentic wagon silhouette)
    n_side_planks = 3 if is_imp else 4
    side_plank_h = sh / n_side_planks
    for sx in (-1.0, 1.0):
        flare_top = 0.055
        if is_imp:
            # Imperial solid tongue-and-groove wagon planks
            for ip in range(n_side_planks):
                tz = (ip + 0.5) / n_side_planks
                z_p = bz + 0.02 + tz * sh
                x_p = sx * (bw * 0.5 + tz * flare_top)
                add_box(bm_wood, Vector((x_p, (y_front + y_rear) * 0.5, z_p)), (0.034, bl, side_plank_h - 0.008), (0.0, sx * math.radians(-4.5), 0.0), bevel_amt=0.003)
        else:
            # Imamat slatted/beveled Caucasian walnut rail planks with narrow authentic gaps
            for ip in range(n_side_planks):
                tz = (ip + 0.5) / n_side_planks
                z_p = bz + 0.02 + tz * sh
                x_p = sx * (bw * 0.5 + tz * flare_top)
                add_box(bm_wood, Vector((x_p, (y_front + y_rear) * 0.5, z_p)), (0.032, bl, side_plank_h * 0.78), (0.0, sx * math.radians(-5.5), 0.0), bevel_amt=0.003)

        # 5 External vertical timber stakes (`стойки`) + forged iron tie bolts & canopy cleat hooks!
        for k_st in range(5):
            y_st = y_front + 0.14 + (k_st / 4.0) * (bl - 0.28)
            add_box(bm_wood, Vector((sx * (bw * 0.5 + 0.048), y_st, bz + sh * 0.52)), (0.042, 0.052, sh + 0.12), (0.0, sx * math.radians(-4.5), 0.0), bevel_amt=0.003)
            # Forged iron strap across outer corner stakes
            if k_st in (0, 4):
                add_box(bm_iron, Vector((sx * (bw * 0.5 + 0.068), y_st, bz + sh * 0.85)), (0.016, 0.065, 0.045), bevel_amt=0.002)

    # Front bulkhead & driver footboard + box seat (`козлы` & подножка)
    add_box(bm_wood, Vector((0.0, y_front + 0.02, bz + sh * 0.42)), (bw + 0.02, 0.036, sh * 0.84), bevel_amt=0.003)
    # Angled driver footboard projecting forward at Y = -0.30..-0.54, Z = 0.88..0.98
    add_box(bm_wood, Vector((0.0, y_front - 0.12, bz + 0.14)), (bw * 0.88, 0.28, 0.032), (math.radians(-22), 0.0, 0.0), bevel_amt=0.004)
    # Iron support brackets under footboard
    for sx in (-0.42, 0.42):
        add_cyl(bm_iron, Vector((sx, y_front + 0.02, bz + 0.02)), Vector((sx, y_front - 0.22, bz + 0.18)), 0.014, 0.014, segs=8)
    # Driver Box Seat & Side Armrests at Y = -0.06, Z_top = 1.35!
    seat_z = bz + 0.50
    add_box(bm_wood, Vector((0.0, -0.04, seat_z)), (bw + 0.02, 0.34, 0.045), bevel_amt=0.005)
    add_box(bm_wood, Vector((0.0, 0.11, seat_z + 0.12)), (bw, 0.032, 0.22), bevel_amt=0.004)  # Backrest rail
    add_box(bm_leather, Vector((0.0, -0.05, seat_z + 0.032)), (bw * 0.56, 0.28, 0.038), bevel_amt=0.010)  # Driver leather cushion!

    # Rear Tailgate Plank + Iron Hinges & Lock Straps
    add_box(bm_wood, Vector((0.0, y_rear - 0.02, bz + sh * 0.38)), (bw + 0.04, 0.036, sh * 0.74), bevel_amt=0.003)
    for sx in (-0.42, 0.42):
        add_box(bm_iron, Vector((sx, y_rear + 0.002, bz + sh * 0.38)), (0.036, 0.016, sh * 0.74), bevel_amt=0.002)

    # 4. Five Bent Wooden Canopy Hoops + Draped Weathered Canvas / Wool Felt Canopy + Lashing Ropes
    n_hoops = 5
    hoop_y_list = [y_canopy_start + (ih / (n_hoops - 1)) * (y_rear - 0.04 - y_canopy_start) for ih in range(n_hoops)]
    z_eave = bz + sh + 0.02
    rx_hoop = bw * 0.5 + 0.055
    rz_hoop = (bz + spec["hoop_crown"]) - z_eave

    for yh in hoop_y_list:
        h_pts = []
        for k in range(19):
            a = (k / 18.0) * math.pi
            h_pts.append(Vector((-math.cos(a) * rx_hoop, yh, z_eave + math.sin(a) * rz_hoop)))
        add_tube(bm_oak, h_pts, radius=0.020, n_ring=8, scale_xy=(0.8, 1.35))

    # Build draped sculpted canopy surface spanning Y from y_canopy_start - 0.06 to y_rear + 0.06 with natural sags between hoops
    uv_can = bm_canopy.loops.layers.uv.new("UVMap")
    nu_c, nv_c = 28, 22
    c_grid = []
    for iv in range(nv_c + 1):
        tv = iv / nv_c
        yc = (y_canopy_start - 0.05) * (1.0 - tv) + (y_rear + 0.05) * tv
        # Distance to nearest hoop -> fabric sags smoothly up to 3.5cm between hoops!
        min_hd = min(abs(yc - yh) for yh in hoop_y_list)
        hoop_span = (y_rear - y_canopy_start) / (n_hoops - 1)
        sag = 0.036 * math.sin(min(1.0, (min_hd / (hoop_span * 0.5))) * math.pi * 0.5)
        flare_front_back = 0.015 * math.sin(tv * math.pi)
        row = []
        for iu in range(nu_c + 1):
            tu = iu / nu_c
            # Wrap slightly below eaves (ang from -0.10*pi to 1.10*pi)
            ang = math.radians(-16.0 + tu * 212.0)
            r_x = rx_hoop + 0.038 + flare_front_back - sag * 0.18 * math.sin(ang)
            r_z = rz_hoop + 0.038 - sag * (0.45 + 0.35 * math.sin(ang))
            # Soft vertical cloth folds
            fold = 0.010 * math.sin(tv * math.pi * 12.0 + math.sin(ang) * 2.5) * (0.35 + 0.65 * (1.0 - abs(math.cos(ang))))
            px = -math.cos(ang) * (r_x + fold)
            pz = z_eave + math.sin(ang) * (r_z + fold)
            if ang < 0.0 or ang > math.pi:
                px = math.copysign(rx_hoop + 0.036 + 0.008 * math.sin(tv * 18.0), px)
                pz = z_eave - abs(math.sin(ang)) * 0.16
            row.append(bm_canopy.verts.new((px, yc, pz)))
        c_grid.append(row)

    for iv in range(nv_c):
        v0, v1 = iv / nv_c, (iv + 1) / nv_c
        for iu in range(nu_c):
            u0, u1 = iu / nu_c, (iu + 1) / nu_c
            f = bm_canopy.faces.new((c_grid[iv][iu], c_grid[iv + 1][iu], c_grid[iv + 1][iu + 1], c_grid[iv][iu + 1]))
            f.smooth = True
            for lp, (uu, vv) in zip(f.loops, [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]):
                lp[uv_can].uv = (uu * 2.0, vv * 2.0)

    # Horizontally rolled rear curtain lashed neatly across the upper back arch
    roll_pts = []
    roll_y = y_rear + 0.015
    for k in range(15):
        t = k / 14.0
        tx = -1.0 + t * 2.0
        px_r = tx * (rx_hoop * 0.72)
        pz_r = z_eave + rz_hoop * 0.64 - 0.045 * (1.0 - tx * tx)
        roll_pts.append(Vector((px_r, roll_y, pz_r)))
    add_tube(bm_canopy, roll_pts, radius=0.052, n_ring=10, scale_xy=(0.95, 1.05))
    for tx_tie in (-0.36, 0.36):
        tie_c = Vector((tx_tie * rx_hoop, roll_y, z_eave + rz_hoop * 0.61))
        tie_pts = [tie_c + Vector((0.0, math.cos((k / 10.0) * math.pi * 2.0) * 0.056, math.sin((k / 10.0) * math.pi * 2.0) * 0.062)) for k in range(11)]
        add_tube(bm_rope, tie_pts, radius=0.006, n_ring=6)
        add_cyl(bm_rope, tie_c + Vector((0, 0, 0.05)), Vector((tx_tie * rx_hoop * 0.9, y_rear - 0.04, z_eave + rz_hoop * 0.85)), 0.0055, 0.0055, segs=6)

    # Hemp lashing ropes zig-zagging from canopy edge eyelets down to the 5 side timber stakes
    for sx in (-1.0, 1.0):
        for ih in range(n_hoops):
            y_st = y_front + 0.14 + (ih / 4.0) * (bl - 0.28)
            y_up = hoop_y_list[ih]
            p_top = Vector((sx * (rx_hoop + 0.030), y_up, z_eave - 0.04))
            p_hook = Vector((sx * (bw * 0.5 + 0.064), y_st, bz + sh * 0.42))
            add_cyl(bm_rope, p_top, p_hook, 0.0065, 0.0065, segs=6)
        # Longitudinal tension rope along lower hem
        hem_pts = [Vector((sx * (rx_hoop + 0.032), yh, z_eave - 0.04)) for yh in hoop_y_list]
        add_tube(bm_rope, hem_pts, radius=0.007, n_ring=6)

    # 5. Authentic Visible Cargo Loaded Inside Bed (visible cleanly from rear & front!)
    # 2 Oak Biscuit/Powder Barrels near rear left/right + 1 deep inside
    barrel_locs = [
        (Vector((-0.34, y_rear - 0.34, bz + 0.02)), 0.21, 0.54, (0.04, 0.05, 0.3)),
        (Vector((+0.34, y_rear - 0.42, bz + 0.02)), 0.20, 0.52, (-0.03, -0.04, -0.5)),
        (Vector((-0.26, y_rear - 0.96, bz + 0.02)), 0.22, 0.56, (0.0, 0.0, 0.1)),
    ]
    for b_pos, br_max, bh, b_rot in barrel_locs:
        n_rings_b, segs_b = 7, 16
        b_rot_m = Euler(b_rot, "XYZ").to_matrix()
        brings = []
        for ir in range(n_rings_b):
            tz = ir / (n_rings_b - 1)
            rr_b = br_max * (0.80 + 0.20 * math.sin(tz * math.pi))
            brings.append([bm_barrel.verts.new(b_pos + b_rot_m @ Vector((math.cos((k / segs_b) * math.pi * 2.0) * rr_b, math.sin((k / segs_b) * math.pi * 2.0) * rr_b, tz * bh))) for k in range(segs_b)])
        for ir in range(n_rings_b - 1):
            for k in range(segs_b):
                kn = (k + 1) % segs_b
                bm_barrel.faces.new((brings[ir][k], brings[ir + 1][k], brings[ir + 1][kn], brings[ir][kn])).smooth = True
        bm_barrel.faces.new(brings[-1]).smooth = True
        bm_barrel.faces.new(list(reversed(brings[0]))).smooth = True
        # Iron hoops around barrels
        for htz in (0.14, 0.38, 0.68, 0.88):
            hrr = br_max * (0.80 + 0.20 * math.sin(htz * math.pi)) + 0.005
            hp = [b_pos + b_rot_m @ Vector((math.cos((k / 16.0) * math.pi * 2.0) * hrr, math.sin((k / 16.0) * math.pi * 2.0) * hrr, htz * bh)) for k in range(17)]
            add_tube(bm_iron, hp, radius=0.007, n_ring=6, scale_xy=(0.6, 1.4))

    # Burlap Flour / Grain Sacks stacked inside bed
    sack_specs = [
        (Vector((0.02, y_rear - 0.50, bz + 0.14)), (0.24, 0.30, 0.13), (0.12, -0.05, 0.2)),
        (Vector((0.28, y_rear - 0.86, bz + 0.14)), (0.23, 0.29, 0.13), (-0.08, 0.08, -0.3)),
        (Vector((0.00, y_rear - 0.72, bz + 0.36)), (0.22, 0.27, 0.12), (0.05, 0.10, 0.45)),
        (Vector((-0.08, y_rear - 1.14, bz + 0.22)), (0.26, 0.32, 0.16), (0.0, 0.0, 0.15)),
    ]
    for s_pos, s_rad, s_rot in sack_specs:
        mat_s = Matrix.Translation(s_pos) @ Euler(s_rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((s_rad[0], s_rad[1], s_rad[2], 1.0))
        res_s = bmesh.ops.create_icosphere(bm_burlap, subdivisions=2, radius=1.0, matrix=mat_s)
        for v in res_s["verts"]:
            v.co.z += 0.015 * math.sin(v.co.x * 16.0) * math.cos(v.co.y * 14.0)
            for f in v.link_faces:
                f.smooth = True

    if is_imp:
        # Imperial Wooden Cartridge Crate + Side Entrenching Spade (`сапёрная лопата`)
        add_box(bm_oak, Vector((0.32, y_rear - 0.24, bz + 0.16)), (0.36, 0.32, 0.24), (0.0, 0.0, -0.18), bevel_amt=0.004)
        add_box(bm_iron, Vector((0.32, y_rear - 0.24, bz + 0.16)), (0.37, 0.025, 0.25), (0.0, 0.0, -0.18), bevel_amt=0.002)
        # Side Spade strapped onto left outer planks!
        sp_p0 = Vector((-bw * 0.5 - 0.075, y_front + 0.65, bz + 0.18))
        sp_p1 = Vector((-bw * 0.5 - 0.090, y_front + 1.55, bz + 0.44))
        add_cyl(bm_oak, sp_p0 + (sp_p1 - sp_p0) * 0.22, sp_p1, 0.018, 0.017, segs=8)
        add_box(bm_iron, sp_p0 + Vector((-0.002, 0.08, 0.02)), (0.012, 0.22, 0.16), (math.radians(-16), 0.0, 0.0), bevel_amt=0.002)
        add_box(bm_leather, Vector((-bw * 0.5 - 0.078, y_front + 1.15, bz + 0.31)), (0.028, 0.04, 0.09), bevel_amt=0.003)
    else:
        # Imamat Leather Burdyuk Waterskin & Ribbed Bound Forage Hay Sheaf in the back!
        bur_m = Matrix.Translation((+0.34, y_rear - 0.22, bz + 0.20)) @ Euler((0.45, -0.25, 0.3), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((0.12, 0.18, 0.11, 1.0))
        res_b = bmesh.ops.create_icosphere(bm_leather, subdivisions=2, radius=1.0, matrix=bur_m)
        for v in res_b["verts"]:
            for f in v.link_faces:
                f.smooth = True
        sheaf_c = Vector((-0.02, y_rear - 0.32, bz + 0.44))
        add_cyl(bm_hay, sheaf_c + Vector((-0.26, 0.0, 0.0)), sheaf_c + Vector((+0.26, 0.0, 0.0)), 0.135, 0.115, segs=14)
        for tw_x in (-0.11, +0.11):
            add_tube(bm_rope, [sheaf_c + Vector((tw_x, math.cos((k / 14.0) * math.pi * 2.0) * 0.125, math.sin((k / 14.0) * math.pi * 2.0) * 0.125)) for k in range(15)], radius=0.008, n_ring=6)
        add_box(bm_burlap, Vector((0.02, y_rear - 0.26, bz + 0.20)), (0.34, 0.36, 0.22), (0.05, -0.04, 0.25), bevel_amt=0.028)

    # 6. Suspended Tar Bucket (`дёгтярное ведро`) beneath the Rear Axle!
    buck_c = Vector((0.0, AXLE_Y_REAR + 0.05, rr - 0.34))
    add_cyl(bm_barrel, buck_c, buck_c + Vector((0, 0, 0.22)), 0.088, 0.112, segs=14)
    add_cyl(bm_tar, buck_c + Vector((0, 0, 0.18)), buck_c + Vector((0, 0, 0.19)), 0.102, 0.102, segs=14)
    for hz in (0.04, 0.18):
        add_cyl(bm_iron, buck_c + Vector((0, 0, hz)), buck_c + Vector((0, 0, hz + 0.016)), 0.095 + hz * 0.08, 0.097 + hz * 0.08, segs=14)
    add_tube(
        bm_iron,
        [buck_c + Vector((-0.115, 0, 0.21)), Vector((-0.09, 0.02, rr)), Vector((0.0, 0.02, rr + 0.04)), Vector((+0.09, 0.02, rr)), buck_c + Vector((+0.115, 0, 0.21))],
        radius=0.007, n_ring=6,
    )

    objs = [
        link_new_mesh("Wagon_Body_Wood", bm_wood, mats["wagon_wood"], uv_scale=2.2),
        link_new_mesh("Wagon_Pole_Oak", bm_oak, mats["oak_plain"], uv_scale=2.4),
        link_new_mesh("Wagon_Hardware_Iron", bm_iron, mats["iron"], uv_scale=4.0),
        link_new_mesh("Wagon_Canopy", bm_canopy, mats["canopy"], uv_scale=None),
        link_new_mesh("Wagon_Lashing_Rope", bm_rope, mats["rope"], uv_scale=5.0),
        link_new_mesh("Cargo_Burlap_Sacks", bm_burlap, mats["burlap"], uv_scale=3.2),
        link_new_mesh("Cargo_Oak_Barrels", bm_barrel, mats["barrel_oak"], uv_scale=3.2),
        link_new_mesh("Cargo_Gear_Leather", bm_leather, mats["leather"], uv_scale=3.5),
        link_new_mesh("Wagon_Bucket_Tar", bm_tar, mats["tar_dark"], uv_scale=3.0),
    ]
    if len(bm_hay.verts) > 0:
        objs.append(link_new_mesh("Cargo_Forage_Hay", bm_hay, mats["forage_hay"], uv_scale=4.0))
    else:
        bm_hay.free()

    weight_to_bone(objs, rig, "Wagon_Body")
    return objs


def build_draft_harness_and_reins(rig, horse_bodies, driver_hands, spec, mats):
    """Build BVH-fitted horse collars, bridles, blinders, breeching, traces to whiffletrees, and leather reins."""
    is_imp = (spec["faction"] == "imperial")
    dg = bpy.context.evaluated_depsgraph_get()

    bm_leather = bmesh.new()
    bm_rope = bmesh.new()
    bm_metal = bmesh.new()
    bm_black_leather = bmesh.new()

    vgroups_tack = {}  # obj vertex list -> weight info built per side

    # Build separate skinnable meshes so collar/bridle/girth/breeching/reins follow horse bones cleanly!
    def build_horse_harness_side(prefix, offset_x, horse_body):
        bvh = BVHTree.FromObject(horse_body, dg)

        def snap(pt, out=0.010):
            loc, nor, _, _ = bvh.find_nearest(pt)
            if loc:
                return loc + nor * out
            return pt

        # Bone anchor world-space Z references:
        # Horse neck/chest collar sits around Y = Y_HORSE_OFFSET - 0.72, Z ~ 1.05..1.66
        # Horse belly girth around Y = Y_HORSE_OFFSET - 0.16, Z ~ 0.90..1.42
        # Horse rump breeching around Y = Y_HORSE_OFFSET + 0.65..0.85, Z ~ 1.10..1.48
        bm_h = bmesh.new()
        bm_m = bmesh.new()

        # 1. Heavy Russian Horse Collar (`хомут`) OR Caucasian Breastplate Collar (`шлея`)
        # Sloped forward from withers (top, Y=-0.58) down to brisket (bottom, Y=-0.86) matching real horse shoulders!
        col_pts = []
        n_col = 22
        cy_c = Y_HORSE_OFFSET - 0.72
        cz_c = 1.32
        for k in range(n_col + 1):
            a = (k / n_col) * math.pi * 2.0
            rx_c = 0.21 * math.sin(a)
            rz_c = 0.26 * math.cos(a)
            ry_c = +0.13 * math.cos(a)
            q = Vector((offset_x + rx_c, cy_c + ry_c, cz_c + rz_c))
            col_pts.append(snap(q, 0.020))
        add_tube(bm_h, col_pts, radius=0.042 if is_imp else 0.032, n_ring=10, scale_xy=(0.95, 1.25), cap_ends=False)
        # Brass hames (`клещи`) offset cleanly proud along front rim of collar leather!
        if is_imp:
            hames_pts = [pt + Vector((0.0, -0.046, 0.0)) for pt in col_pts]
            add_tube(bm_m, hames_pts, radius=0.013, n_ring=8, cap_ends=False)
            top_c = col_pts[0] + Vector((0.0, -0.028, 0.018))
            add_cyl(bm_m, top_c, top_c + Vector((0, -0.01, 0.055)), 0.012, 0.018, segs=10)

        o_col = link_new_mesh(f"{prefix}_HarnessCollar", bm_h, mats["leather"], uv_scale=4.0)
        o_col.parent = rig
        vg_s6 = o_col.vertex_groups.new(name=f"{prefix}_spine.006")
        vg_n1 = o_col.vertex_groups.new(name=f"{prefix}_neck.001")
        for v in o_col.data.vertices:
            w = 0.7 if v.co.z < 1.48 else 0.35
            vg_s6.add([v.index], w, "REPLACE")
            vg_n1.add([v.index], 1.0 - w, "REPLACE")
        o_col.modifiers.new("Armature", "ARMATURE").object = rig

        if len(bm_m.verts) > 0:
            o_cm = link_new_mesh(f"{prefix}_HarnessHames", bm_m, mats["brass"] if is_imp else mats["iron"], uv_scale=6.0)
            o_cm.parent = rig
            vg_s6m = o_cm.vertex_groups.new(name=f"{prefix}_spine.006")
            vg_n1m = o_cm.vertex_groups.new(name=f"{prefix}_neck.001")
            for v in o_cm.data.vertices:
                w = 0.7 if v.co.z < 1.48 else 0.35
                vg_s6m.add([v.index], w, "REPLACE")
                vg_n1m.add([v.index], 1.0 - w, "REPLACE")
            o_cm.modifiers.new("Armature", "ARMATURE").object = rig
        else:
            bm_m.free()

        # 2. Saddle-pad (`седелка`) & Belly Girth (`подпруга`) weighted to spine.004
        bm_g = bmesh.new()
        gy = Y_HORSE_OFFSET - 0.24
        g_pts = []
        for k in range(21):
            a = (k / 20.0) * math.pi * 2.0
            q = Vector((offset_x + 0.32 * math.sin(a), gy, 1.12 + 0.29 * math.cos(a)))
            g_pts.append(snap(q, 0.011))
        add_tube(bm_g, g_pts, radius=0.022, n_ring=8, scale_xy=(0.45, 1.5), cap_ends=False)
        # Back saddle-pad cushion on top
        pad_pts = [snap(Vector((offset_x + s_x, gy + dy, 1.38)), 0.015) for s_x in (-0.16, -0.08, 0.0, 0.08, 0.16) for dy in (0.0,)]
        add_tube(bm_g, pad_pts, radius=0.036, n_ring=8, scale_xy=(1.8, 0.45))
        o_girth = link_new_mesh(f"{prefix}_HarnessGirth", bm_g, mats["leather"], uv_scale=4.5)
        weight_to_bone([o_girth], rig, f"{prefix}_spine.004")

        # 3. Quarter / Breeching Strap (`шлея` around hindquarters) + Crupper Loop weighted to spine.001
        bm_br = bmesh.new()
        breech_pts = []
        for k in range(15):
            t = k / 14.0
            a = math.radians(-85.0 + t * 170.0)
            q = Vector((offset_x + 0.32 * math.sin(a), Y_HORSE_OFFSET + 0.68 + 0.24 * math.cos(a), 1.14))
            breech_pts.append(snap(q, 0.012))
        add_tube(bm_br, breech_pts, radius=0.016, n_ring=8, scale_xy=(0.45, 1.45))
        # Hip straps down from croup top (`spine.001`) to breeching
        for sx in (-1.0, 1.0):
            top_r = snap(Vector((offset_x + sx * 0.04, Y_HORSE_OFFSET + 0.62, 1.48)), 0.012)
            mid_r = snap(Vector((offset_x + sx * 0.24, Y_HORSE_OFFSET + 0.72, 1.36)), 0.012)
            bot_r = snap(Vector((offset_x + sx * 0.30, Y_HORSE_OFFSET + 0.72, 1.14)), 0.012)
            add_tube(bm_br, [top_r, mid_r, bot_r], radius=0.012, n_ring=6, scale_xy=(0.5, 1.3))
        o_breech = link_new_mesh(f"{prefix}_HarnessBreeching", bm_br, mats["leather"], uv_scale=4.5)
        weight_to_bone([o_breech], rig, f"{prefix}_spine.001")

        # 4. Bridle (`уздечка`), Cheek Straps, Noseband, Blinders (`шоры` for imperial) & Brass/Iron Bits (`удила`)
        bm_hd = bmesh.new()
        bm_bit = bmesh.new()
        nose_pts = [snap(Vector((offset_x + 0.14 * math.sin((k / 14.0) * math.pi * 2.0), Y_HORSE_OFFSET - 1.42, 1.56 + 0.14 * math.cos((k / 14.0) * math.pi * 2.0))), 0.010) for k in range(15)]
        add_tube(bm_hd, nose_pts, radius=0.009, n_ring=6, scale_xy=(0.55, 1.25), cap_ends=False)
        brow_pts = [snap(Vector((offset_x + 0.16 * math.sin(math.radians(-70 + k * 14)), Y_HORSE_OFFSET - 1.34, 1.82)), 0.010) for k in range(11)]
        add_tube(bm_hd, brow_pts, radius=0.009, n_ring=6)
        bit_pts = {}
        for sx in (-1.0, 1.0):
            crown = snap(Vector((offset_x + sx * 0.07, Y_HORSE_OFFSET - 1.28, 1.88)), 0.011)
            cheek = snap(Vector((offset_x + sx * 0.10, Y_HORSE_OFFSET - 1.38, 1.72)), 0.011)
            mouth_bit = snap(Vector((offset_x + sx * 0.065, Y_HORSE_OFFSET - 1.52, 1.46)), 0.012)
            add_tube(bm_hd, [crown, cheek, mouth_bit], radius=0.009, n_ring=6, scale_xy=(0.55, 1.25))
            res_r = bmesh.ops.create_icosphere(bm_bit, subdivisions=1, radius=0.020, matrix=Matrix.Translation(mouth_bit))
            for v in res_r["verts"]:
                for f in v.link_faces:
                    f.smooth = True
            bit_pts[sx] = mouth_bit
            if is_imp:
                # Imperial blinders (`шоры`) beside horse eyes
                bl_c = snap(Vector((offset_x + sx * 0.098, Y_HORSE_OFFSET - 1.37, 1.72)), 0.022)
                add_box(bm_black_leather, bl_c, (0.014, 0.088, 0.092), (0.28, 0.0, sx * 0.18), bevel_amt=0.003)

        o_hd = link_new_mesh(f"{prefix}_HarnessBridle", bm_hd, mats["leather"], uv_scale=4.5)
        o_bit = link_new_mesh(f"{prefix}_HarnessBit", bm_bit, mats["brass"] if is_imp else mats["iron"], uv_scale=6.0)
        weight_to_bone([o_hd, o_bit], rig, f"{prefix}_head")

        # 5. Traces (`постромки`) attached straight onto left/right collar sides (`col_pts`) and bowed cleanly outside horse barrel back to whiffletrees!
        bm_tr = bmesh.new()
        col_side_l = col_pts[int(n_col * 0.72)]  # -X outer/left side of collar
        col_side_r = col_pts[int(n_col * 0.28)]  # +X outer/right side of collar
        for sx, p_col in [(-1.0, col_side_l), (+1.0, col_side_r)]:
            p_belly = Vector((offset_x + sx * 0.34, Y_HORSE_OFFSET - 0.12, 1.00))
            p_hip = Vector((offset_x + sx * 0.32, Y_HORSE_OFFSET + 0.65, 0.86))
            p_whiff = Vector((offset_x + sx * 0.22, -0.68, 0.72))
            add_tube(bm_tr, [p_col, p_belly, p_hip, p_whiff], radius=0.011, n_ring=8)
        o_tr = link_new_mesh(f"{prefix}_HarnessTraces", bm_tr, mats["leather"] if is_imp else mats["rope"], uv_scale=4.0)
        o_tr.parent = rig
        vg_hc = o_tr.vertex_groups.new(name=f"{prefix}_spine.006")
        vg_wr = o_tr.vertex_groups.new(name="Wagon_Body")
        for v in o_tr.data.vertices:
            t_tr = max(0.0, min(1.0, (-0.68 - v.co.y) / max(0.2, (-0.68 - (Y_HORSE_OFFSET - 0.68)))))
            vg_hc.add([v.index], t_tr, "REPLACE")
            vg_wr.add([v.index], 1.0 - t_tr, "REPLACE")
        o_tr.modifiers.new("Armature", "ARMATURE").object = rig

        # 6. Twin Leather Reins (`вожжи`) spanning smoothly from horse bit rings directly to driver's hands!
        bm_rn = bmesh.new()
        for sx, hand_pt in [(-1.0, driver_hands[0]), (+1.0, driver_hands[1])]:
            p_start = bit_pts[sx]
            p_pass = snap(Vector((offset_x + sx * 0.15, Y_HORSE_OFFSET - 0.76, 1.56)), 0.035)
            p_sag = (p_pass + hand_pt) * 0.5 + Vector((0, 0, -0.09))
            add_tube(bm_rn, [p_start, (p_start + p_pass) * 0.5 + Vector((0, 0, -0.02)), p_pass, p_sag, hand_pt], radius=0.0065, n_ring=6)
        o_rn = link_new_mesh(f"{prefix}_Reins", bm_rn, mats["leather"], uv_scale=4.0)
        o_rn.parent = rig
        vg_hd = o_rn.vertex_groups.new(name=f"{prefix}_head")
        vg_dr = o_rn.vertex_groups.new(name="Driver_Spine")
        y_hand = (driver_hands[0].y + driver_hands[1].y) * 0.5
        y_bit = (bit_pts[-1.0].y + bit_pts[1.0].y) * 0.5
        for v in o_rn.data.vertices:
            tr = max(0.0, min(1.0, (y_hand - v.co.y) / max(0.2, y_hand - y_bit)))
            vg_hd.add([v.index], tr, "REPLACE")
            vg_dr.add([v.index], 1.0 - tr, "REPLACE")
        o_rn.modifiers.new("Armature", "ARMATURE").object = rig

    build_horse_harness_side("HorseL", -HORSE_SPREAD_X, horse_bodies[0])
    build_horse_harness_side("HorseR", +HORSE_SPREAD_X, horse_bodies[1])
    if len(bm_black_leather.verts) > 0:
        # Blinders follow heads individually? Even simpler: attach imperial blinders to HorseL/R_head via vertex proximity to X < 0 vs X > 0!
        o_bl = link_new_mesh("Horse_Blinders", bm_black_leather, mats["black_leather"], uv_scale=5.0)
        o_bl.parent = rig
        vg_l = o_bl.vertex_groups.new(name="HorseL_head")
        vg_r = o_bl.vertex_groups.new(name="HorseR_head")
        for v in o_bl.data.vertices:
            (vg_l if v.co.x < 0.0 else vg_r).add([v.index], 1.0, "REPLACE")
        o_bl.modifiers.new("Armature", "ARMATURE").object = rig
    else:
        bm_black_leather.free()
    bm_leather.free()
    bm_rope.free()
    bm_metal.free()


def build_seated_teamster(rig, spec, mats):
    """Import realistic human base mesh, seat him firmly on front wagon box seat, sculpt uniform/beard & return (hand_l, hand_r)."""
    is_imp = (spec["faction"] == "imperial")
    seat_pos = Vector((0.0, -0.06, spec["bed_z"] + 0.56))  # Sitting flush on leather cushion (Z ~ 1.34..1.40)

    with bpy.data.libraries.load(HUMAN_BLEND, link=False) as (df, dt):
        dt.objects = [
            "GEO-body_male_realistic",
            "GEO-body_male_realistic.eye.L",
            "GEO-body_male_realistic.eye.R",
        ]
    body = eye_l = eye_r = None
    for ob in dt.objects:
        if ob is None:
            continue
        bpy.context.collection.objects.link(ob)
        if ob.name.endswith(".eye.L"):
            eye_l = ob
        elif ob.name.endswith(".eye.R"):
            eye_r = ob
        else:
            body = ob

    for ob in (body, eye_l, eye_r):
        ob.modifiers.clear()
        ob.vertex_groups.clear()
        ob.constraints.clear()
        if ob.animation_data:
            ob.animation_data_clear()

    scale_h = 1.035
    base_offset = Vector((0.0, 0.0, 0.006))
    eye_l_rel = Vector((0.0329, -0.1218, 1.5737))
    eye_r_rel = Vector((-0.0329, -0.1218, 1.5737))

    body.location = Vector((0.0, 0.0, 0.0))
    body.rotation_euler = Euler((0, 0, 0))
    body.scale = Vector((scale_h, scale_h, scale_h))
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    body.location = base_offset
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)

    for eo, rel in [(eye_l, eye_l_rel), (eye_r, eye_r_rel)]:
        eo.parent = None
        eo.scale = Vector((scale_h, scale_h, scale_h))
        eo.location = base_offset + rel * scale_h
        bpy.context.view_layer.objects.active = eo
        bpy.ops.object.select_all(action="DESELECT")
        eo.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Finger curl for gripping leather reins
    for v in body.data.vertices:
        lx = v.co.x / scale_h
        lz = (v.co.z - base_offset.z) / scale_h
        if abs(lx) > 0.388 and lz < 0.80:
            t_f = min(1.0, (abs(lx) - 0.388) / 0.115)
            v.co.y = v.co.y * (1.0 - t_f * 0.55) + 0.068 * t_f
            v.co.z += t_f * 0.052
            v.co.x += math.copysign(t_f * 0.052, -v.co.x)

    # Vertex tags for uniform shell extraction
    vg_coat = body.vertex_groups.new(name="TAG_COAT")
    vg_boots = body.vertex_groups.new(name="TAG_BOOTS")
    vg_trousers = body.vertex_groups.new(name="TAG_TROUSERS")
    vg_hl = body.vertex_groups.new(name="TAG_HAND_L")
    vg_hr = body.vertex_groups.new(name="TAG_HAND_R")

    sho_r = Vector((-0.155, 0.01, 1.34))
    wri_r = Vector((-0.390, -0.02, 0.88))
    arm_v_r = wri_r - sho_r
    arm_len2_r = arm_v_r.dot(arm_v_r)
    sho_l = Vector((0.155, 0.01, 1.34))
    wri_l = Vector((0.390, -0.02, 0.88))
    arm_v_l = wri_l - sho_l
    arm_len2_l = arm_v_l.dot(arm_v_l)

    for v in body.data.vertices:
        lx = v.co.x / scale_h
        ly = (v.co.y - base_offset.y) / scale_h
        lz = (v.co.z - base_offset.z) / scale_h
        lpt = Vector((lx, ly, lz))
        if 0.84 <= lz <= 1.445 and abs(lx) < 0.255:
            vg_coat.add([v.index], 1.0, "REPLACE")
        if lx < -0.13:
            t_r = (lpt - sho_r).dot(arm_v_r) / arm_len2_r
            perp_r = (lpt - (sho_r + arm_v_r * t_r)).length
            if -0.08 <= t_r <= 0.97 and perp_r < 0.14:
                vg_coat.add([v.index], 1.0, "REPLACE")
            if t_r > 0.94 and perp_r < 0.14:
                vg_hr.add([v.index], 1.0, "REPLACE")
        elif lx > 0.13:
            t_l = (lpt - sho_l).dot(arm_v_l) / arm_len2_l
            perp_l = (lpt - (sho_l + arm_v_l * t_l)).length
            if -0.08 <= t_l <= 0.97 and perp_l < 0.14:
                vg_coat.add([v.index], 1.0, "REPLACE")
            if t_l > 0.94 and perp_l < 0.14:
                vg_hl.add([v.index], 1.0, "REPLACE")
        if 0.36 <= lz <= 0.92 and abs(lx) < 0.23:
            vg_trousers.add([v.index], 1.0, "REPLACE")
        if lz <= 0.45 and abs(lx) < 0.28:
            vg_boots.add([v.index], 1.0, "REPLACE")

    # Quick sitting pose rig (legs bent forward on footboard, torso upright, both hands holding reins)
    arm_d = bpy.data.armatures.new("Driver_Temp_Rig_Data")
    t_rig = bpy.data.objects.new("Driver_Temp_Rig", arm_d)
    bpy.context.collection.objects.link(t_rig)
    bpy.context.view_layer.objects.active = t_rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_d.edit_bones

    def ab(nm, h, t, par=None, conn=False):
        b = eb.new(nm)
        b.head = base_offset + Vector(h) * scale_h
        b.tail = base_offset + Vector(t) * scale_h
        if par:
            b.parent = par
            b.use_connect = conn
        return b

    pel = ab("Pelvis", (0, 0, 0.84), (0, 0, 0.99))
    spn = ab("Spine", (0, 0, 0.99), (0, 0, 1.16), pel, True)
    cht = ab("Chest", (0, 0, 1.16), (0, 0, 1.38), spn, True)
    nck = ab("Neck", (0, -0.01, 1.38), (0, -0.02, 1.48), cht, True)
    ab("Head", (0, -0.02, 1.48), (0, -0.02, 1.67), nck, True)
    for side, sgn in [(".L", 1.0), (".R", -1.0)]:
        th = ab(f"Thigh{side}", (sgn * 0.098, 0.0, 0.85), (sgn * 0.135, -0.01, 0.45), pel)
        sh = ab(f"Shin{side}", (sgn * 0.135, -0.01, 0.45), (sgn * 0.155, 0.01, 0.075), th, True)
        ab(f"Foot{side}", (sgn * 0.155, 0.01, 0.075), (sgn * 0.175, -0.13, 0.01), sh, True)
        sh_b = ab(f"Shoulder{side}", (sgn * 0.04, 0, 1.33), (sgn * 0.155, 0.01, 1.34), cht)
        ua = ab(f"UpperArm{side}", (sgn * 0.155, 0.01, 1.34), (sgn * 0.295, 0.02, 1.10), sh_b, True)
        fa = ab(f"Forearm{side}", (sgn * 0.295, 0.02, 1.10), (sgn * 0.405, -0.02, 0.86), ua, True)
        ab(f"Hand{side}", (sgn * 0.405, -0.02, 0.86), (sgn * 0.445, -0.05, 0.77), fa, True)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    t_rig.select_set(True)
    bpy.context.view_layer.objects.active = t_rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    for eo in (eye_l, eye_r):
        eo.parent = t_rig
        eo.vertex_groups.new(name="Head").add([v.index for v in eo.data.vertices], 1.0, "REPLACE")
        eo.modifiers.new("Armature", "ARMATURE").object = t_rig

    bpy.ops.object.mode_set(mode="POSE")
    pb = t_rig.pose.bones
    for side, sgn in [(".L", 1.0), (".R", -1.0)]:
        pb[f"Thigh{side}"].rotation_mode = "XYZ"
        pb[f"Thigh{side}"].rotation_euler = Euler((math.radians(-78), math.radians(sgn * 6), math.radians(sgn * -8)), "XYZ")
        pb[f"Shin{side}"].rotation_mode = "XYZ"
        pb[f"Shin{side}"].rotation_euler = Euler((math.radians(74), 0.0, 0.0), "XYZ")
        pb[f"Foot{side}"].rotation_mode = "XYZ"
        pb[f"Foot{side}"].rotation_euler = Euler((math.radians(8), 0.0, 0.0), "XYZ")

    # Both arms forward & inward holding reins! (Plus whip in Right Hand)
    for side_k, angs in [
        ("L", ((-28, 12, -18), (-78, -10, 14), (-6, 12, 0))),
        ("R", ((-26, -12, 18), (-74, 10, -14), (-8, -12, 0))),
    ]:
        for bpart, degs in zip(["UpperArm", "Forearm", "Hand"], angs):
            bn = f"{bpart}.{side_k}"
            pb[bn].rotation_mode = "XYZ"
            pb[bn].rotation_euler = Euler(tuple(math.radians(d) for d in degs), "XYZ")
    pb["Spine"].rotation_mode = "XYZ"
    pb["Spine"].rotation_euler = Euler((math.radians(5), 0.0, 0.0), "XYZ")
    pb["Head"].rotation_mode = "XYZ"
    pb["Head"].rotation_euler = Euler((math.radians(2), 0.0, math.radians(-4 if is_imp else 4)), "XYZ")

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    # Bake posed meshes & place pelvis cleanly on driver bench seat!
    dg = bpy.context.evaluated_depsgraph_get()
    for ob_r, nm in [(body, "Driver_Body"), (eye_l, "Driver_Eye_L"), (eye_r, "Driver_Eye_R")]:
        ev = ob_r.evaluated_get(dg)
        b_me = bpy.data.meshes.new_from_object(ev)
        ob_r.modifiers.clear()
        ob_r.parent = None
        ob_r.data = b_me
        ob_r.matrix_world = Matrix.Identity(4)
        ob_r.name = nm
    bpy.data.objects.remove(t_rig, do_unlink=True)
    bpy.data.armatures.remove(arm_d)

    # Shift driver so seated hip (around Z=0.76 after Thigh=-78 bend) sits at seat_pos.z + 0.01!
    hip_z = min(v.co.z for v in body.data.vertices if abs(v.co.y) < 0.14 and abs(v.co.x) < 0.20)
    shift = Vector((seat_pos.x, seat_pos.y + 0.04, seat_pos.z - hip_z - 0.015))
    for ob_r in (body, eye_l, eye_r):
        for v in ob_r.data.vertices:
            v.co += shift

    me_b = body.data
    def vset(gn):
        idx = body.vertex_groups[gn].index
        return {v.index for v in me_b.vertices if any(g.group == idx and g.weight > 0.25 for g in v.groups)}

    s_coat = vset("TAG_COAT")
    s_boots = vset("TAG_BOOTS")
    s_trousers = vset("TAG_TROUSERS")
    s_hl = vset("TAG_HAND_L")
    s_hr = vset("TAG_HAND_R")
    hand_l_pos = sum([me_b.vertices[i].co.copy() for i in s_hl], Vector()) / max(1, len(s_hl))
    hand_r_pos = sum([me_b.vertices[i].co.copy() for i in s_hr], Vector()) / max(1, len(s_hr))

    eye_l_c = sum((v.co for v in eye_l.data.vertices), Vector()) / len(eye_l.data.vertices)
    eye_r_c = sum((v.co for v in eye_r.data.vertices), Vector()) / len(eye_r.data.vertices)
    eye_center = (eye_l_c + eye_r_c) * 0.5
    head_verts = [(v.co.copy(), v.normal.copy()) for v in me_b.vertices if v.co.z > eye_center.z - 0.165 and (v.co - eye_center).length < 0.21]
    nose_tip = min((v.co for v in me_b.vertices if eye_center.z - 0.055 < v.co.z < eye_center.z + 0.015 and abs(v.co.x - eye_center.x) < 0.03), key=lambda c: c.y).copy()

    def snap_head(pt_q, off):
        bv, bn = head_verts[0]
        bd2 = (bv - pt_q).length_squared
        for vc, vn in head_verts[1:]:
            d2 = (vc - pt_q).length_squared
            if d2 < bd2:
                bd2 = d2
                bv, bn = vc, vn
        return bv + bn * off, bn

    # UV & materials for driver eyes & face
    for eo in (eye_l, eye_r):
        eme = eo.data
        cen = sum((v.co for v in eme.vertices), Vector()) / len(eme.vertices)
        r_e = max(0.012, max((v.co - cen).length for v in eme.vertices))
        if not eme.uv_layers:
            eme.uv_layers.new(name="UVMap")
        uv_d = eme.uv_layers.active.data
        for poly in eme.polygons:
            for li in poly.loop_indices:
                rel = eme.vertices[eme.loops[li].vertex_index].co - cen
                uv_d[li].uv = (0.05, 0.05) if rel.y > 0.0 else (0.5 + rel.x / (r_e * 2.05), 0.5 + rel.z / (r_e * 2.05))
        eo.data.materials.clear()
        eo.data.materials.append(mats["eye"])
        smooth_mesh(eo)

    body.data.materials.clear()
    body.data.materials.append(mats["driver_face"])
    body.data.materials.append(mats["skin"])
    if not me_b.uv_layers:
        me_b.uv_layers.new(name="UVMap")
    uv_b = me_b.uv_layers.active.data
    fz0, fz1 = eye_center.z - 0.165, eye_center.z + 0.165
    for poly in me_b.polygons:
        if poly.center.z > fz0 and poly.center.y < eye_center.y + 0.068:
            poly.material_index = 0
            for li in poly.loop_indices:
                vc = me_b.vertices[me_b.loops[li].vertex_index].co
                u = 0.5 + (vc.x - eye_center.x) / 0.19
                vv = (vc.z - fz0) / (fz1 - fz0)
                uv_b[li].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, vv)))
        else:
            poly.material_index = 1
    smooth_mesh(body)

    def offset_shell(v_set, name, mat, off=0.014, sol=0.008):
        bm = bmesh.new()
        vmap = {vi: bm.verts.new(me_b.vertices[vi].co + me_b.vertices[vi].normal * off) for vi in v_set}
        for p in me_b.polygons:
            if all(vi in vmap for vi in p.vertices):
                bm.faces.new([vmap[vi] for vi in p.vertices]).smooth = True
        ob = link_new_mesh(name, bm, mat, uv_scale=4.8)
        if sol > 0:
            mod = ob.modifiers.new("Solidify", "SOLIDIFY")
            mod.thickness = sol
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.modifier_apply(modifier=mod.name)
        return ob

    d_objs = [
        body,
        eye_l,
        eye_r,
        offset_shell(s_coat, "Driver_CoatShell", mats["driver_coat"], off=0.016, sol=0.011),
        offset_shell(s_trousers, "Driver_Trousers", mats["driver_trousers"], off=0.011, sol=0.007),
        offset_shell(s_boots, "Driver_Boots", mats["black_leather"], off=0.009, sol=0.006),
    ]

    # Seat-draped coat skirts (`полы шинели / черкески`) wrapping cleanly OVER bent thighs!
    bm_sk = bmesh.new()
    sk_rings = []
    for t_z in (0.0, 0.35, 0.70, 1.0):
        z_r = seat_pos.z + 0.16 - t_z * 0.22
        y_f = seat_pos.y - 0.28 - t_z * 0.16
        y_b = seat_pos.y + 0.16 + t_z * 0.03
        rx = 0.22 + t_z * 0.05
        ring = []
        for k in range(20):
            a = (k / 20.0) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            ring.append(bm_sk.verts.new((seat_pos.x + ca * rx, (y_f * max(0.0, -sa) + y_b * max(0.0, sa) + seat_pos.y * (1.0 - abs(sa))), z_r)))
        sk_rings.append(ring)
    for ir in range(len(sk_rings) - 1):
        for k in range(20):
            kn = (k + 1) % 20
            bm_sk.faces.new((sk_rings[ir][k], sk_rings[ir][kn], sk_rings[ir + 1][kn], sk_rings[ir + 1][k])).smooth = True
    d_objs.append(link_new_mesh("Driver_CoatSkirt", bm_sk, mats["driver_coat"], uv_scale=4.2))

    # Standing coat collar (`воротник`) aligned to actual neck center
    bm_dc = bmesh.new()
    neck_c = Vector((eye_center.x, eye_center.y + 0.090, eye_center.z - 0.21))
    col_rings = [[bm_dc.verts.new(neck_c + Vector((math.cos((k / 20.0) * math.pi * 2.0) * rr_c, math.sin((k / 20.0) * math.pi * 2.0) * (rr_c * 1.12), dz_c))) for k in range(20)] for dz_c, rr_c in [(0.0, 0.092), (0.045, 0.080), (0.085, 0.074)]]
    for ir in range(len(col_rings) - 1):
        for k in range(20):
            kn = (k + 1) % 20
            bm_dc.faces.new((col_rings[ir][k], col_rings[ir][kn], col_rings[ir + 1][kn], col_rings[ir + 1][k])).smooth = True
    d_objs.append(link_new_mesh("Driver_CoatCollar", bm_dc, mats["driver_coat"], uv_scale=5.0))

    # Driver Belt & Equipment + Headgear + Facial Hair
    bm_belt = bmesh.new()
    add_tube(bm_belt, [Vector((seat_pos.x + math.cos((k / 20.0) * math.pi * 2.0) * 0.195, seat_pos.y + math.sin((k / 20.0) * math.pi * 2.0) * 0.155, seat_pos.z + 0.16)) for k in range(21)], radius=0.020, n_ring=8, scale_xy=(0.5, 1.6))
    d_objs.append(link_new_mesh("Driver_Belt", bm_belt, mats["driver_belt"], uv_scale=4.5))

    if is_imp:
        # Cross strap cleanly proud over grey greatcoat + brass buttons + Green Peaked Forage Cap (`фуражка`) + Mustache + Wooden Whip (`кнут`)
        bm_xb = bmesh.new()
        add_tube(bm_xb, [Vector((seat_pos.x - 0.12, seat_pos.y - 0.155, seat_pos.z + 0.57)), Vector((seat_pos.x + 0.01, seat_pos.y - 0.195, seat_pos.z + 0.36)), Vector((seat_pos.x + 0.14, seat_pos.y - 0.160, seat_pos.z + 0.18)), Vector((seat_pos.x + 0.18, seat_pos.y + 0.03, seat_pos.z + 0.16)), Vector((seat_pos.x + 0.09, seat_pos.y + 0.155, seat_pos.z + 0.36)), Vector((seat_pos.x - 0.10, seat_pos.y + 0.06, seat_pos.z + 0.58))], radius=0.018, n_ring=8, scale_xy=(1.55, 0.32))
        d_objs.append(link_new_mesh("Driver_CrossStrap", bm_xb, mats["driver_belt"], uv_scale=4.5))
        bm_dbtn = bmesh.new()
        for ib in range(5):
            bp = Vector((seat_pos.x, seat_pos.y - 0.192, seat_pos.z + 0.48 - ib * 0.064))
            bmesh.ops.create_icosphere(bm_dbtn, subdivisions=1, radius=0.0085, matrix=Matrix.Translation(bp))
        d_objs.append(link_new_mesh("Driver_BrassButtons", bm_dbtn, mats["brass"], uv_scale=10.0))

        # Forage Cap (`фуражка`)
        hc = eye_center + Vector((0.0, 0.084, 0.038))
        bm_fc = bmesh.new()
        fc_prof = [(-0.022, 0.102), (0.022, 0.098), (0.068, 0.128), (0.088, 0.125), (0.096, 0.005)]
        frings = [[bm_fc.verts.new(hc + Vector((math.cos((k / 24.0) * math.pi * 2.0) * rf, math.sin((k / 24.0) * math.pi * 2.0) * (rf * 1.12), zf))) for k in range(24)] for zf, rf in fc_prof]
        for i in range(len(frings) - 1):
            for k in range(24):
                kn = (k + 1) % 24
                bm_fc.faces.new((frings[i][k], frings[i + 1][k], frings[i + 1][kn], frings[i][kn])).smooth = True
        bm_fc.faces.new(frings[-1]).smooth = True
        d_objs.append(link_new_mesh("Driver_ForageCap", bm_fc, mats["driver_cap"], uv_scale=5.0))

        bm_pip = bmesh.new()
        add_tube(bm_pip, [hc + Vector((math.cos((k / 24.0) * math.pi * 2.0) * 0.127, math.sin((k / 24.0) * math.pi * 2.0) * 0.142, 0.072)) for k in range(25)], radius=0.005, n_ring=6)
        add_tube(bm_pip, [hc + Vector((math.cos((k / 24.0) * math.pi * 2.0) * 0.103, math.sin((k / 24.0) * math.pi * 2.0) * 0.115, 0.004)) for k in range(25)], radius=0.009, n_ring=6)
        d_objs.append(link_new_mesh("Driver_CapPiping", bm_pip, mats["driver_trim"], uv_scale=8.0))

        bm_vis = bmesh.new()
        v_pts = [hc + Vector((math.sin(math.radians(-68 + k * 13.6)) * 0.102, -math.cos(math.radians(-68 + k * 13.6)) * 0.115, -0.020)) for k in range(11)]
        for idx_v in range(len(v_pts) - 1):
            p0, p1 = v_pts[idx_v], v_pts[idx_v + 1]
            bm_vis.faces.new((bm_vis.verts.new(p0), bm_vis.verts.new(p1), bm_vis.verts.new(p1 + Vector((p1.x * 0.25, -0.044, -0.022))), bm_vis.verts.new(p0 + Vector((p0.x * 0.25, -0.044, -0.022))))).smooth = True
        vis_o = link_new_mesh("Driver_ForageVisor", bm_vis, mats["black_leather"], uv_scale=6.0)
        sol_v = vis_o.modifiers.new("Solidify", "SOLIDIFY")
        sol_v.thickness = 0.005
        bpy.context.view_layer.objects.active = vis_o
        bpy.ops.object.modifier_apply(modifier=sol_v.name)
        d_objs.append(vis_o)

        bm_ms = bmesh.new()
        mouth_z = nose_tip.z - 0.022
        ms_pts = [Vector((eye_center.x + (-1.0 if (-1.0 + 2.0 * (k / 16.0)) < 0 else 1.0) * 0.056 * (abs(-1.0 + 2.0 * (k / 16.0)) ** 0.9), nose_tip.y + 0.008 + abs(-1.0 + 2.0 * (k / 16.0)) * 0.022, mouth_z + 0.012 - 0.018 * (abs(-1.0 + 2.0 * (k / 16.0)) ** 1.6))) for k in range(17)]
        add_tube(bm_ms, ms_pts, radius=0.007, n_ring=8)
        d_objs.append(link_new_mesh("Driver_Mustache", bm_ms, mats["driver_hair"], uv_scale=6.0))

        # Wooden Driver Whip (`кнут`) held upright in Right Hand
        bm_whip = bmesh.new()
        add_cyl(bm_whip, hand_r_pos + Vector((0, 0.02, -0.06)), hand_r_pos + Vector((-0.08, -0.34, 0.56)), 0.009, 0.003, segs=8)
        d_objs.append(link_new_mesh("Driver_Whip", bm_whip, mats["oak_plain"], uv_scale=5.0))
    else:
        # Imamat Teamster: Navy Beshmet collar, Silver-Capped Gazyrs proud on chest, Kindjal dagger, Curly Karakul Papakha & Full Temple-to-Temple Beard!
        bm_gaz = bmesh.new()
        bm_sil = bmesh.new()
        for side_s in (-1.0, 1.0):
            for ig in range(6):
                gx = seat_pos.x + side_s * (0.068 + ig * 0.017)
                gy = seat_pos.y - 0.158 + abs(ig - 2.5) * 0.008
                gz = seat_pos.z + 0.43 - ig * 0.004
                add_cyl(bm_gaz, Vector((gx, gy, gz - 0.042)), Vector((gx, gy, gz + 0.036)), 0.0085, 0.0085, segs=8)
                add_cyl(bm_sil, Vector((gx, gy, gz + 0.034)), Vector((gx, gy, gz + 0.048)), 0.009, 0.008, segs=8)
        # Kindjal dagger cleanly slung across front belly belt
        kd_p0 = Vector((seat_pos.x - 0.08, seat_pos.y - 0.175, seat_pos.z + 0.20))
        kd_p1 = Vector((seat_pos.x + 0.12, seat_pos.y - 0.180, seat_pos.z + 0.06))
        add_cyl(bm_sil, kd_p0, kd_p0 + (kd_p0 - kd_p1).normalized() * 0.10, 0.015, 0.011, segs=8)
        add_box(bm_sil, (kd_p0 + kd_p1) * 0.5, (0.028, 0.016, 0.25), (math.radians(8), math.radians(-48), 0.0), bevel_amt=0.003)
        d_objs.append(link_new_mesh("Driver_GazyrBody", bm_gaz, mats["driver_beshmet"], uv_scale=6.0))
        d_objs.append(link_new_mesh("Driver_SilverGear", bm_sil, mats["silver"], uv_scale=8.0))

        # Tall Curly Karakul Papakha (`папаха`) seated slightly lower to frame temples seamlessly
        pp_c = eye_center + Vector((0.0, 0.082, 0.044))
        bm_pp = bmesh.new()
        nz_p, na_p = 10, 26
        pgrid = []
        for iz in range(nz_p + 1):
            tz = iz / nz_p
            dome = -0.022 * max(0.0, (tz - 0.72) / 0.28) ** 2
            r_p = 0.106 + 0.016 * math.sin(tz * math.pi * 0.75) + dome
            z_p = -0.028 + tz * 0.21
            pgrid.append([bm_pp.verts.new(pp_c + Vector((math.cos((ia / na_p) * math.pi * 2.0) * (r_p + 0.010 * math.sin((ia / na_p) * 14.0 * math.pi + tz * 9.0)), math.sin((ia / na_p) * math.pi * 2.0) * (r_p * 1.12 + 0.010 * math.sin((ia / na_p) * 14.0 * math.pi + tz * 9.0)), z_p))) for ia in range(na_p + 1)])
        for iz in range(nz_p):
            for ia in range(na_p):
                bm_pp.faces.new((pgrid[iz][ia], pgrid[iz][ia + 1], pgrid[iz + 1][ia + 1], pgrid[iz + 1][ia])).smooth = True
        t_cap = bm_pp.verts.new(pp_c + Vector((0, 0, 0.184)))
        for ia in range(na_p):
            bm_pp.faces.new((pgrid[-1][ia], pgrid[-1][ia + 1], t_cap)).smooth = True
        d_objs.append(link_new_mesh("Driver_Papakha", bm_pp, mats["driver_papakha"], uv_scale=6.0))

        # Full Temple-to-Temple Volumetric Black Beard + Alpha Fringe Hair-Cards!
        mouth_z = nose_tip.z - 0.026
        jaw_y = nose_tip.y + 0.036
        d_list = [0.116, 0.110, 0.095, 0.074, 0.050]
        bm_bv = bmesh.new()
        uv_bv = bm_bv.loops.layers.uv.new("UVMap")
        nu_bv, nv_bv = 32, 12
        pivot_y = eye_center.y + 0.095
        fg, bg_l = [], []
        for iu in range(nu_bv + 1):
            s = -1.0 + 2.0 * (iu / nu_bv)
            sa = abs(s)
            ang = s * math.radians(112.0)
            z_top = interp_curve(sa, [(0.0, mouth_z - 0.016), (0.32, mouth_z), (0.65, mouth_z + 0.018), (0.86, eye_center.z + 0.016), (1.0, eye_center.z + 0.042)])
            p_top, _ = snap_head(Vector((eye_center.x + math.sin(ang) * 0.076, jaw_y + 0.010 - math.cos(ang) * 0.056 + (sa ** 1.85) * 0.058, z_top)), -0.002)
            z_bot = min(p_top.z - 0.045, interp_curve(sa, [(0.0, mouth_z - d_list[0]), (0.4, mouth_z - d_list[1]), (0.7, mouth_z - d_list[2]), (0.88, mouth_z - d_list[3]), (1.0, mouth_z - d_list[4])]))
            x_bot = eye_center.x + (p_top.x - eye_center.x) * (1.0 - 0.14 * (sa ** 1.6))
            y_bot = (p_top.y * 0.45 + (nose_tip.y - 0.018) * 0.55) if sa < 0.6 else (p_top.y * 0.88 + nose_tip.y * 0.12)
            col_f, col_b = [], []
            for iv in range(nv_bv + 1):
                v = iv / nv_bv
                p_raw = Vector((p_top.x + (x_bot - p_top.x) * (v ** 1.75), p_top.y * (1.0 - v) + y_bot * v - 0.011 * math.sin(v * math.pi * 0.85) * (1.0 - 0.5 * sa * sa), p_top.z * (1.0 - v) + z_bot * v))
                n_sn, hw = Vector((0, -1, 0)), 0.0
                if v < 0.60:
                    psn, n_sn = snap_head(p_raw, 0.0)
                    hw = 1.0 - (v / 0.60) ** 1.5
                    p_sp = p_raw.lerp(psn, hw)
                else:
                    p_sp = p_raw
                rd = Vector((p_sp.x - eye_center.x, min(-0.004, p_sp.y - pivot_y), 0.0))
                rd = rd.normalized() if rd.length > 1e-4 else Vector((0, -1, 0))
                od = rd.lerp(Vector((n_sn.x, n_sn.y, n_sn.z * 0.25)), 0.55 * hw).normalized()
                bulge = (0.019 * (1.0 - 0.35 * sa) + 0.004) * math.sin(min(1.0, v * 1.15) * math.pi * 0.72 + 0.06)
                if v == 0.0:
                    bulge = -0.001
                curl = math.sin(min(1.0, v * 1.05) * math.pi) * (0.003 * math.sin(s * 14.0 + v * 9.0) + 0.0025 * math.cos(v * 20.0 + s * 11.0))
                pf = p_sp + od * (bulge + curl)
                col_f.append(pf)
                col_b.append(pf - od * max(0.004, max(0.003, bulge) * 0.85 + 0.005 * math.sin(v * math.pi)))
            fg.append(col_f)
            bg_l.append(col_b)
        vf = [[bm_bv.verts.new(pv) for pv in col] for col in fg]
        vb = [[bm_bv.verts.new(pv) for pv in col] for col in bg_l]
        for iu in range(nu_bv):
            u0, u1 = (iu / nu_bv) * 1.45, ((iu + 1) / nu_bv) * 1.45
            for iv in range(nv_bv):
                v0, v1 = 1.0 - (iv / nv_bv) * 1.15, 1.0 - ((iv + 1) / nv_bv) * 1.15
                f1 = bm_bv.faces.new((vf[iu][iv], vf[iu + 1][iv], vf[iu + 1][iv + 1], vf[iu][iv + 1]))
                f2 = bm_bv.faces.new((vb[iu + 1][iv], vb[iu][iv], vb[iu][iv + 1], vb[iu + 1][iv + 1]))
                for fq, coords in [(f1, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]), (f2, [(u1, v0), (u0, v0), (u0, v1), (u1, v1)])]:
                    fq.smooth = True
                    for lp, uvc in zip(fq.loops, coords):
                        lp[uv_bv].uv = uvc
        d_objs.append(link_new_mesh("Driver_BeardVol", bm_bv, mats["driver_beard_vol"], uv_scale=None))

        bm_cd = bmesh.new()
        uv_cd = bm_cd.loops.layers.uv.new("UVMap")
        for iu in range(16):
            i0 = min(nu_bv - 2, iu * 2)
            i1 = min(nu_bv, i0 + 2)
            f_c = bm_cd.faces.new((bm_cd.verts.new(fg[i0][-3]), bm_cd.verts.new(fg[i1][-3]), bm_cd.verts.new(fg[i1][-1] + Vector((0, -0.002, -0.018))), bm_cd.verts.new(fg[i0][-1] + Vector((0, -0.002, -0.018)))))
            for lp, uvc in zip(f_c.loops, [(0.0, 1.0), (1.0, 1.0), (1.0, 0.0), (0.0, 0.0)]):
                lp[uv_cd].uv = uvc
        d_objs.append(link_new_mesh("Driver_BeardCards", bm_cd, mats["driver_beard_cards"], uv_scale=None, smooth=False))

    # Weight all driver meshes cleanly onto Driver_Spine / Driver_Head!
    z_split = eye_center.z - 0.14
    for dob in d_objs:
        dob.parent = rig
        vg_sp = dob.vertex_groups.get("Driver_Spine") or dob.vertex_groups.new(name="Driver_Spine")
        vg_hd = dob.vertex_groups.get("Driver_Head") or dob.vertex_groups.new(name="Driver_Head")
        for v in dob.data.vertices:
            if "Cap" in dob.name or "Papakha" in dob.name or "Beard" in dob.name or "Eye" in dob.name or "Mustache" in dob.name or v.co.z > z_split:
                vg_hd.add([v.index], 1.0, "REPLACE")
            else:
                vg_sp.add([v.index], 1.0, "REPLACE")
        dob.modifiers.new("Armature", "ARMATURE").object = rig

    return (hand_l_pos, hand_r_pos)


def create_convoy_animations(rig, spec):
    """Build Idle & March NLA animations driving twin horses, 4 wheels, wagon rock & driver sway."""
    rig.animation_data_create()
    rear_ratio = spec["r_rear"] / spec["r_front"]

    def make_action(name, frame_end, key_fn):
        act = bpy.data.actions.new(name)
        rig.animation_data.action = act
        bpy.context.scene.frame_start = 1
        bpy.context.scene.frame_end = frame_end
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="POSE")
        for pb in rig.pose.bones:
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = Euler((0, 0, 0), "XYZ")
            pb.location = Vector((0, 0, 0))
        for f in range(1, frame_end + 2):
            key_fn(rig.pose.bones, (f - 1) / float(frame_end), f)
        bpy.ops.object.mode_set(mode="OBJECT")
        trk = rig.animation_data.nla_tracks.new()
        trk.name = name
        strip = trk.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end

    def key_idle(pb, t, f):
        ang = t * math.pi * 2.0
        for pfx, ph in [("HorseL", 0.0), ("HorseR", 1.15)]:
            a = ang + ph
            for bn, rx, ry, rz in [
                ("neck.001", 0.022 * math.sin(a), 0.0, 0.015 * math.sin(a * 0.5)),
                ("head", -0.030 * math.sin(a), 0.020 * math.sin(a), 0.025 * math.cos(a)),
                ("spine.004", 0.009 * math.sin(a), 0.0, 0.0),
                ("ear.L", 0.06 * math.sin(a * 2.0), 0.0, 0.0),
                ("ear.R", 0.05 * math.cos(a * 2.0), 0.0, 0.0),
            ]:
                k = f"{pfx}_{bn}"
                if k in pb:
                    pb[k].rotation_euler = Euler((rx, ry, rz), "XYZ")
                    pb[k].keyframe_insert("rotation_euler", frame=f)
        if "Driver_Spine" in pb:
            pb["Driver_Spine"].rotation_euler = Euler((0.018 * math.sin(ang), 0.0, 0.015 * math.cos(ang)), "XYZ")
            pb["Driver_Spine"].keyframe_insert("rotation_euler", frame=f)
        if "Driver_Head" in pb:
            pb["Driver_Head"].rotation_euler = Euler((-0.015 * math.sin(ang), 0.0, 0.025 * math.sin(ang)), "XYZ")
            pb["Driver_Head"].keyframe_insert("rotation_euler", frame=f)

    def key_march(pb, t, f):
        a_base = t * math.pi * 2.0
        # 4 Wheels spin forward (-Y direction -> negative X rotation!) smoothly: 1 full rev for rear, scaled for front!
        rot_r = -a_base
        rot_f = -a_base * rear_ratio
        for bn, rx in [("Wheel_FL", rot_f), ("Wheel_FR", rot_f), ("Wheel_RL", rot_r), ("Wheel_RR", rot_r)]:
            if bn in pb:
                pb[bn].rotation_euler = Euler((rx, 0.0, 0.0), "XYZ")
                pb[bn].keyframe_insert("rotation_euler", frame=f)

        # Gentle Wagon & Driver Cobblestone/Mud-Rut Rocking
        if "Wagon_Body" in pb:
            pb["Wagon_Body"].location = Vector((0.0, 0.0, 0.010 * math.sin(a_base * 2.0)))
            pb["Wagon_Body"].rotation_euler = Euler((0.012 * math.sin(a_base * 2.0), 0.016 * math.sin(a_base), 0.0), "XYZ")
            pb["Wagon_Body"].keyframe_insert("location", frame=f)
            pb["Wagon_Body"].keyframe_insert("rotation_euler", frame=f)
        if "Driver_Spine" in pb:
            pb["Driver_Spine"].rotation_euler = Euler((0.035 * math.sin(a_base * 2.0), 0.018 * math.cos(a_base), 0.0), "XYZ")
            pb["Driver_Spine"].keyframe_insert("rotation_euler", frame=f)

        # Steady Pull-Walk Stride on BOTH Draft Horses (with natural phase offset between left and right horse!)
        for pfx, h_phase in [("HorseL", 0.0), ("HorseR", 0.72)]:
            a = a_base + h_phase
            if f"{pfx}_spine.003" in pb:
                pb[f"{pfx}_spine.003"].rotation_euler = Euler((0.045 * math.sin(a * 2.0), 0.0, 0.0), "XYZ")
                pb[f"{pfx}_spine.003"].keyframe_insert("rotation_euler", frame=f)
            if f"{pfx}_neck.002" in pb:
                pb[f"{pfx}_neck.002"].rotation_euler = Euler((0.095 * math.sin(a * 2.0 + 0.35), 0.0, 0.0), "XYZ")
                pb[f"{pfx}_neck.002"].keyframe_insert("rotation_euler", frame=f)
            if f"{pfx}_head" in pb:
                pb[f"{pfx}_head"].rotation_euler = Euler((-0.075 * math.sin(a * 2.0 + 0.35), 0.0, 0.0), "XYZ")
                pb[f"{pfx}_head"].keyframe_insert("rotation_euler", frame=f)

            for (b_up, b_mid, b_low), ph in {
                ("upper_arm.L", "forearm.L", "forefoot.L"): a,
                ("upper_arm.R", "forearm.R", "forefoot.R"): a + math.pi,
                ("thigh.L", "lower_leg.L", "hind_foot.L"): a + math.pi * 0.55,
                ("thigh.R", "lower_leg.R", "hind_foot.R"): a + math.pi * 1.55,
            }.items():
                s, c = math.sin(ph), math.cos(ph)
                if f"{pfx}_{b_up}" in pb:
                    pb[f"{pfx}_{b_up}"].rotation_euler = Euler((0.32 * s, 0.0, 0.0), "XYZ")
                    pb[f"{pfx}_{b_up}"].keyframe_insert("rotation_euler", frame=f)
                if f"{pfx}_{b_mid}" in pb:
                    pb[f"{pfx}_{b_mid}"].rotation_euler = Euler((max(-0.10, -0.44 * max(0.0, c + 0.2)), 0.0, 0.0), "XYZ")
                    pb[f"{pfx}_{b_mid}"].keyframe_insert("rotation_euler", frame=f)
                if f"{pfx}_{b_low}" in pb:
                    pb[f"{pfx}_{b_low}"].rotation_euler = Euler((0.20 * s, 0.0, 0.0), "XYZ")
                    pb[f"{pfx}_{b_low}"].keyframe_insert("rotation_euler", frame=f)

    make_action("Idle", 60, key_idle)
    make_action("March", 48, key_march)
    rig.animation_data.action = None


def render_cycles_beauty(out_png_path):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 900
    sc.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("Studio_Convoy_World")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.38, 0.39, 0.40, 1.0)
    bg.inputs["Strength"].default_value = 1.05

    ld = bpy.data.lights.new("SunKey", type="SUN")
    ld.energy = 2.7
    ld.angle = math.radians(14.0)
    ld.color = (1.0, 0.96, 0.89)
    sun = bpy.data.objects.new("SunKey", ld)
    sc.collection.objects.link(sun)
    sun.rotation_euler = Euler((math.radians(50), math.radians(-18), math.radians(-42)), "XYZ")

    rl = bpy.data.lights.new("RimLight", type="SUN")
    rl.energy = 0.85
    rl.angle = math.radians(16.0)
    rl.color = (0.78, 0.86, 0.96)
    rim = bpy.data.objects.new("RimLight", rl)
    sc.collection.objects.link(rim)
    rim.rotation_euler = Euler((math.radians(125), math.radians(20), math.radians(135)), "XYZ")

    bm_g = bmesh.new()
    bmesh.ops.create_circle(bm_g, cap_ends=True, radius=9.0, segments=48)
    gme = bpy.data.meshes.new("StudioGround")
    bm_g.to_mesh(gme)
    bm_g.free()
    gobj = bpy.data.objects.new("StudioGround", gme)
    sc.collection.objects.link(gobj)
    gmat = bpy.data.materials.new("StudioGroundMat")
    gmat.use_nodes = True
    gb = gmat.node_tree.nodes.get("Principled BSDF")
    gb.inputs["Base Color"].default_value = (0.21, 0.20, 0.18, 1.0)
    gb.inputs["Roughness"].default_value = 0.94
    gobj.data.materials.append(gmat)

    cam_d = bpy.data.cameras.new("StudioCam")
    cam_d.lens = 50.0
    cam = bpy.data.objects.new("StudioCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = Vector((-5.50, -5.85, 2.20))
    direction = (Vector((0.0, -0.58, 1.12)) - cam.location).normalized()
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.filepath = out_png_path
    bpy.ops.render.render(write_still=True)
    print("Cycles render saved:", out_png_path)

    for tmp in (sun, rim, gobj, cam):
        bpy.data.objects.remove(tmp, do_unlink=True)


def downscale_images_for_web():
    for img in bpy.data.images:
        w, h = img.size[0], img.size[1]
        if w == 0 or h == 0:
            continue
        if any(k in img.name.lower() for k in ("albedo", "horse", "wagon", "canopy", "felt", "canvas", "cherkesska", "greatcoat", "beard")):
            cap = 1024
        elif any(k in img.name.lower() for k in ("leather", "barrel", "burlap", "papakha", "face", "iron", "oak")):
            cap = 512
        else:
            cap = 512
        if w > cap or h > cap:
            try:
                img.scale(min(cap, w), min(cap, h))
            except Exception:
                pass


def main():
    variant = parse_variant_arg()
    spec = VARIANT_SPECS[variant]
    out_blend = os.path.join(CACHE, spec["blend"])
    out_glb = os.path.join(REPO, "03_Веб_прототип_Диван_Хана", "public", "models", spec["glb"])
    out_cycles = os.path.join(ART, spec["cycles_png"])

    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = build_convoy_materials(spec["faction"])

    rig = create_master_rig()
    add_wheel_bones(rig, spec)

    hl_body = import_draft_horse(rig, "HorseL", -HORSE_SPREAD_X, *spec["horse_l"])
    hr_body = import_draft_horse(rig, "HorseR", +HORSE_SPREAD_X, *spec["horse_r"])

    build_wagon_chassis_canopy_cargo(rig, spec, mats)
    build_wagon_wheel("Wheel_FL", rig, "Wheel_FL", -TRACK_HALF_X, AXLE_Y_FRONT, spec["r_front"], mats)
    build_wagon_wheel("Wheel_FR", rig, "Wheel_FR", +TRACK_HALF_X, AXLE_Y_FRONT, spec["r_front"], mats)
    build_wagon_wheel("Wheel_RL", rig, "Wheel_RL", -TRACK_HALF_X, AXLE_Y_REAR, spec["r_rear"], mats)
    build_wagon_wheel("Wheel_RR", rig, "Wheel_RR", +TRACK_HALF_X, AXLE_Y_REAR, spec["r_rear"], mats)

    driver_hands = build_seated_teamster(rig, spec, mats)
    build_draft_harness_and_reins(rig, (hl_body, hr_body), driver_hands, spec, mats)

    create_convoy_animations(rig, spec)

    render_cycles_beauty(out_cycles)

    total_tris = sum(sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"CONVOY {variant} TOTAL TRIANGLES:", total_tris, "MESHES:", len([o for o in bpy.data.objects if o.type == "MESH"]))

    bpy.ops.outliner.orphans_purge(do_recursive=True)
    downscale_images_for_web()
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)

    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=80,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=True,
        export_nla_strips=True,
        export_def_bones=True,
        export_skins=True,
    )
    print(f"Exported GLB ({variant}): {out_glb} ({os.path.getsize(out_glb)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
