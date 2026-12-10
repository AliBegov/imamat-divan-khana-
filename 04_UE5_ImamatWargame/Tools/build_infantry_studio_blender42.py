#!/usr/bin/env python3
"""
Studio-Grade 3-Man Infantry Vanguard Builder (Blender 4.2.9 LTS)
Builds historical museum-quality animated GLBs:
  --faction murids   -> Infantry_Murids_Studio_v1.glb (Imamat Murids 1845)
  --faction imperial -> Infantry_Imperial_Jaegers_Studio_v1.glb (Separate Caucasus Corps 1845)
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
HUMAN_BLEND = os.path.join(
    CACHE,
    "human_base_meshes",
    "human-base-meshes-bundle-v1.4.1",
    "human_base_meshes_bundle.blend",
)
SHAMIL_TEX = os.path.join(CACHE, "shamil_tex")
HEROES_TEX = os.path.join(CACHE, "heroes_tex")
ART_TEX = os.path.join(CACHE, "artillery_tex")
INF_TEX = os.path.join(CACHE, "infantry_tex")

FACTION_SPECS = {
    "murids": {
        "glb": "Infantry_Murids_Studio_v1.glb",
        "blend": "infantry_murids_studio.blend",
        "cycles_png": "iter33_infantry_murids_cycles.png",
        "faction": "murids",
    },
    "imperial": {
        "glb": "Infantry_Imperial_Jaegers_Studio_v1.glb",
        "blend": "infantry_imperial_studio.blend",
        "cycles_png": "iter33_infantry_imperial_cycles.png",
        "faction": "imperial",
    },
}

SOLDIER_SLOTS = {
    "officer": {"pos": Vector((-0.46, -0.34, 0.0)), "rot_z": -0.10, "bone": "Officer_Bone"},
    "standard": {"pos": Vector((+0.46, -0.32, 0.0)), "rot_z": +0.08, "bone": "Standard_Bone"},
    "rifle": {"pos": Vector((-0.02, +0.36, 0.0)), "rot_z": 0.00, "bone": "Rifleman_Bone"},
}


def parse_faction_arg():
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        for i, a in enumerate(args):
            if a == "--faction" and i + 1 < len(args):
                v = args[i + 1].strip().lower()
                if v in FACTION_SPECS:
                    return v
    return "murids"


def load_img(path, colorspace="sRGB"):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = colorspace
    return im


def make_pbr_mat(
    name,
    diff_path=None,
    rough_path=None,
    nor_path=None,
    rough_val=0.88,
    metallic=0.0,
    nor_str=1.0,
    base_tint=None,
    specular_val=0.25,
    double_sided=False,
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

    if nor_path:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = load_img(nor_path, "Non-Color")
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = nor_str
        nt.links.new(tn.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    if double_sided:
        mat.use_backface_culling = False
    return mat


def make_alpha_card_mat(name, rgba_path, rough_val=0.78):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough_val
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.22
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


def ensure_box_uv(obj, scale=4.0):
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


def link_new_mesh(name, bm, mat, uv_scale=4.0, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if smooth:
        smooth_mesh(obj)
    if uv_scale is not None:
        ensure_box_uv(obj, scale=uv_scale)
    return obj


def add_tube(bm, pts, radius=0.014, n_ring=10, scale_xy=(1.0, 1.0), cap_ends=True):
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        up_ref = Vector((0, 0, 1)) if abs(tan.z) < 0.92 else Vector((1, 0, 0))
        b1 = tan.cross(up_ref).normalized()
        b2 = tan.cross(b1).normalized()
        ring = []
        for ic in range(n_ring):
            a = (ic / n_ring) * math.pi * 2.0
            off = b1 * (math.cos(a) * radius * scale_xy[0]) + b2 * (math.sin(a) * radius * scale_xy[1])
            ring.append(bm.verts.new(p + off))
        rings.append(ring)
    for i in range(n - 1):
        for ic in range(n_ring):
            icn = (ic + 1) % n_ring
            f = bm.faces.new((rings[i][ic], rings[i + 1][ic], rings[i + 1][icn], rings[i][icn]))
            f.smooth = True
    if cap_ends:
        bm.faces.new(list(reversed(rings[0]))).smooth = True
        bm.faces.new(rings[-1]).smooth = True


def add_box(bm, center, size_xyz, rot_euler=(0.0, 0.0, 0.0), bevel_amt=0.005):
    mat = Matrix.Translation(center) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size_xyz[0], size_xyz[1], size_xyz[2], 1.0))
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


def build_infantry_materials(faction):
    hm_tex = os.path.join(HEROES_TEX, "hadji_murat")
    mz_tex = os.path.join(HEROES_TEX, "murtazek")
    m2_tex = os.path.join(ART_TEX, "murid_gunner2")

    mats = {
        "oak": make_pbr_mat("Inf_Oak_Mat", os.path.join(ART_TEX, "oak_diff.png"), os.path.join(ART_TEX, "oak_rough.png"), os.path.join(ART_TEX, "oak_nor.png"), rough_val=0.84, nor_str=1.3),
        "walnut": make_pbr_mat("Inf_WalnutStock_Mat", os.path.join(INF_TEX, "walnut_stock_diff.png"), rough_val=0.58),
        "brass": make_pbr_mat("Inf_Brass_Mat", os.path.join(ART_TEX, "brass_diff.png"), rough_val=0.28, metallic=0.90),
        "kubachi": make_pbr_mat("Inf_Kubachi_Mat", os.path.join(SHAMIL_TEX, "kubachi_niello_diff.png"), rough_val=0.36, metallic=0.88),
        "steel": make_pbr_mat("Inf_Steel_Mat", None, rough_val=0.30, metallic=0.92, base_tint=(0.62, 0.64, 0.66)),
        "forged_iron": make_pbr_mat("Inf_Iron_Mat", os.path.join(ART_TEX, "iron_diff.png"), os.path.join(ART_TEX, "iron_rough.png"), rough_val=0.44, metallic=0.88),
        "black_leather": make_pbr_mat("Inf_BlackLeather_Mat", os.path.join(SHAMIL_TEX, "black_leather_diff.png"), os.path.join(SHAMIL_TEX, "black_leather_rough.png"), os.path.join(SHAMIL_TEX, "black_leather_nor.png"), rough_val=0.64, nor_str=1.0),
        "white_leather": make_pbr_mat("Inf_WhiteLeather_Mat", os.path.join(SHAMIL_TEX, "turban_linen_diff.png"), os.path.join(SHAMIL_TEX, "turban_linen_rough.png"), os.path.join(SHAMIL_TEX, "turban_linen_nor.png"), rough_val=0.78, nor_str=0.85, base_tint=(0.95, 0.93, 0.87)),
        "eye": make_pbr_mat("Inf_Eye_Mat", os.path.join(SHAMIL_TEX, "shamil_eye_diff.png"), rough_val=0.06),
    }

    if faction == "murids":
        mats.update({
            "skin": make_pbr_mat("Murid_Skin_Mat", os.path.join(SHAMIL_TEX, "shamil_skin_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.76),
            "trousers": make_pbr_mat("Murid_Trousers_Mat", os.path.join(SHAMIL_TEX, "burka_felt_diff.png"), os.path.join(SHAMIL_TEX, "burka_felt_rough.png"), os.path.join(SHAMIL_TEX, "burka_felt_nor.png"), rough_val=0.95, nor_str=1.4),
            "banner": make_pbr_mat("Imamat_Banner_Mat", os.path.join(INF_TEX, "imamat_banner_diff.png"), None, os.path.join(INF_TEX, "imamat_banner_nor.png"), rough_val=0.86, nor_str=1.1, double_sided=True),

            "officer_coat": make_pbr_mat("Murid_OffCoat_Mat", os.path.join(mz_tex, "cherkesska_diff.png"), os.path.join(mz_tex, "cherkesska_rough.png"), os.path.join(mz_tex, "cherkesska_nor.png"), rough_val=0.92, nor_str=1.4),
            "officer_beshmet": make_pbr_mat("Murid_OffBesh_Mat", os.path.join(mz_tex, "beshmet_diff.png"), os.path.join(mz_tex, "beshmet_rough.png"), os.path.join(mz_tex, "beshmet_nor.png"), rough_val=0.62, nor_str=0.65),
            "officer_papakha": make_pbr_mat("Murid_OffPap_Mat", os.path.join(SHAMIL_TEX, "papakha_fur_diff.png"), os.path.join(SHAMIL_TEX, "papakha_fur_rough.png"), os.path.join(SHAMIL_TEX, "papakha_fur_nor.png"), rough_val=0.95, nor_str=1.6),
            "officer_face": make_pbr_mat("Murid_OffFace_Mat", os.path.join(mz_tex, "face_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.76),
            "officer_beard_vol": make_pbr_mat("Murid_OffBeard_Mat", os.path.join(mz_tex, "beard_pbr_diff.png"), os.path.join(mz_tex, "beard_pbr_rough.png"), os.path.join(mz_tex, "beard_pbr_nor.png"), rough_val=0.76, nor_str=1.6),
            "officer_beard_cards": make_alpha_card_mat("Murid_OffCards_Mat", os.path.join(mz_tex, "beard_cards.png"), rough_val=0.76),

            "standard_coat": make_pbr_mat("Murid_StdCoat_Mat", os.path.join(m2_tex, "cherkesska_diff.png"), os.path.join(m2_tex, "cherkesska_rough.png"), os.path.join(m2_tex, "cherkesska_nor.png"), rough_val=0.92, nor_str=1.4),
            "standard_beshmet": make_pbr_mat("Murid_StdBesh_Mat", os.path.join(m2_tex, "beshmet_diff.png"), os.path.join(m2_tex, "beshmet_rough.png"), os.path.join(m2_tex, "beshmet_nor.png"), rough_val=0.64, nor_str=0.65),
            "standard_papakha": make_pbr_mat("Murid_StdPap_Mat", os.path.join(SHAMIL_TEX, "papakha_fur_diff.png"), os.path.join(SHAMIL_TEX, "papakha_fur_rough.png"), os.path.join(SHAMIL_TEX, "papakha_fur_nor.png"), rough_val=0.95, nor_str=1.6, base_tint=(0.45, 0.34, 0.24)),
            "standard_face": make_pbr_mat("Murid_StdFace_Mat", os.path.join(hm_tex, "face_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.76),
            "standard_beard_vol": make_pbr_mat("Murid_StdBeard_Mat", os.path.join(hm_tex, "beard_pbr_diff.png"), os.path.join(hm_tex, "beard_pbr_rough.png"), os.path.join(hm_tex, "beard_pbr_nor.png"), rough_val=0.76, nor_str=1.6),
            "standard_beard_cards": make_alpha_card_mat("Murid_StdCards_Mat", os.path.join(hm_tex, "beard_cards.png"), rough_val=0.76),

            "rifle_coat": make_pbr_mat("Murid_RifCoat_Mat", os.path.join(INF_TEX, "murid3_coat_diff.png"), os.path.join(INF_TEX, "murid3_coat_rough.png"), os.path.join(INF_TEX, "murid3_coat_nor.png"), rough_val=0.92, nor_str=1.4),
            "rifle_beshmet": make_pbr_mat("Murid_RifBesh_Mat", os.path.join(INF_TEX, "murid3_beshmet_diff.png"), os.path.join(INF_TEX, "murid3_beshmet_rough.png"), os.path.join(INF_TEX, "murid3_beshmet_nor.png"), rough_val=0.64, nor_str=0.65),
            "rifle_papakha": make_pbr_mat("Murid_RifPap_Mat", os.path.join(SHAMIL_TEX, "papakha_fur_diff.png"), os.path.join(SHAMIL_TEX, "papakha_fur_rough.png"), os.path.join(SHAMIL_TEX, "papakha_fur_nor.png"), rough_val=0.95, nor_str=1.6, base_tint=(0.75, 0.72, 0.70)),
            "rifle_face": make_pbr_mat("Murid_RifFace_Mat", os.path.join(mz_tex, "face_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.76),
            "rifle_beard_vol": make_pbr_mat("Murid_RifBeard_Mat", os.path.join(mz_tex, "beard_pbr_diff.png"), os.path.join(mz_tex, "beard_pbr_rough.png"), os.path.join(mz_tex, "beard_pbr_nor.png"), rough_val=0.76, nor_str=1.6),
            "rifle_beard_cards": make_alpha_card_mat("Murid_RifCards_Mat", os.path.join(mz_tex, "beard_cards.png"), rough_val=0.76),
        })
    else:
        mats.update({
            "skin": make_pbr_mat("Imp_Skin_Mat", os.path.join(ART_TEX, "imp_face_loader_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.74, base_tint=(1.0, 0.96, 0.94)),
            "imp_uniform": make_pbr_mat("Imp_Uniform_Mat", os.path.join(ART_TEX, "imp_uniform_diff.png"), os.path.join(ART_TEX, "imp_uniform_rough.png"), os.path.join(ART_TEX, "imp_uniform_nor.png"), rough_val=0.89, nor_str=1.35),
            "imp_red_trim": make_pbr_mat("Imp_RedTrim_Mat", os.path.join(ART_TEX, "imp_red_trim_diff.png"), os.path.join(ART_TEX, "imp_red_trim_rough.png"), os.path.join(ART_TEX, "imp_red_trim_nor.png"), rough_val=0.86, nor_str=1.1),
            "imp_shako": make_pbr_mat("Imp_ShakoFelt_Mat", os.path.join(ART_TEX, "shako_felt_diff.png"), rough_val=0.94),
            "imp_trousers": make_pbr_mat("Imp_Trousers_Mat", os.path.join(ART_TEX, "imp_uniform_diff.png"), os.path.join(ART_TEX, "imp_uniform_rough.png"), os.path.join(ART_TEX, "imp_uniform_nor.png"), rough_val=0.91, nor_str=1.3, base_tint=(0.76, 0.78, 0.78)),
            "greatcoat": make_pbr_mat("Imp_Greatcoat_Mat", os.path.join(INF_TEX, "greatcoat_grey_diff.png"), os.path.join(INF_TEX, "greatcoat_grey_rough.png"), os.path.join(INF_TEX, "greatcoat_grey_nor.png"), rough_val=0.94, nor_str=1.45),
            "pack_leather": make_pbr_mat("Imp_Knapsack_Mat", os.path.join(INF_TEX, "pack_leather_diff.png"), os.path.join(INF_TEX, "pack_leather_rough.png"), os.path.join(INF_TEX, "pack_leather_nor.png"), rough_val=0.76, nor_str=1.25),
            "gold_bullion": make_pbr_mat("Imp_GoldBullion_Mat", os.path.join(INF_TEX, "gold_bullion_diff.png"), rough_val=0.34, metallic=0.88),
            "officer_sash": make_pbr_mat("Imp_OfficerSash_Mat", os.path.join(INF_TEX, "officer_sash_diff.png"), rough_val=0.58, metallic=0.35),
            "banner": make_pbr_mat("StGeorge_Banner_Mat", os.path.join(INF_TEX, "st_george_banner_diff.png"), None, os.path.join(INF_TEX, "st_george_banner_nor.png"), rough_val=0.86, nor_str=1.1, double_sided=True),
            "imp_hair": make_pbr_mat("Imp_Hair_Mat", os.path.join(hm_tex, "beard_pbr_diff.png"), os.path.join(hm_tex, "beard_pbr_rough.png"), os.path.join(hm_tex, "beard_pbr_nor.png"), rough_val=0.78, nor_str=1.4, base_tint=(1.4, 1.2, 1.0)),
            "officer_face": make_pbr_mat("Imp_OffFace_Mat", os.path.join(ART_TEX, "imp_face_bombardier_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.74),
            "standard_face": make_pbr_mat("Imp_StdFace_Mat", os.path.join(ART_TEX, "imp_face_loader_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.74),
            "rifle_face": make_pbr_mat("Imp_RifFace_Mat", os.path.join(ART_TEX, "imp_face_bombardier_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.74),
        })

    return mats


def build_soldier(faction, role, slot_cfg, mats):
    """Build one complete anatomical 1845 soldier in local coords `(0,0,0)` facing `-Y`, then move to world slot."""
    prefix = f"{faction.capitalize()}_{role.capitalize()}"
    with bpy.data.libraries.load(HUMAN_BLEND, link=False) as (df, dt):
        dt.objects = [
            "GEO-body_male_realistic",
            "GEO-body_male_realistic.eye.L",
            "GEO-body_male_realistic.eye.R",
        ]
    body, eye_l, eye_r = None, None, None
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

    scale_h = 1.035 if role != "officer" else 1.050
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

    # Finger curl for gripping saber, flagpole & musket cleanly
    for v in body.data.vertices:
        lx = v.co.x / scale_h
        lz = (v.co.z - base_offset.z) / scale_h
        if abs(lx) > 0.388 and lz < 0.80:
            t_f = min(1.0, (abs(lx) - 0.388) / 0.115)
            v.co.y = v.co.y * (1.0 - t_f * 0.55) + 0.068 * t_f
            v.co.z += t_f * 0.052
            v.co.x += math.copysign(t_f * 0.052, -v.co.x)

    vg_torso = body.vertex_groups.new(name="TAG_TORSO")
    vg_arms = body.vertex_groups.new(name="TAG_ARMS")
    vg_boots = body.vertex_groups.new(name="TAG_BOOTS")
    vg_trousers = body.vertex_groups.new(name="TAG_TROUSERS")
    vg_hand_r = body.vertex_groups.new(name="TAG_HAND_R")
    vg_hand_l = body.vertex_groups.new(name="TAG_HAND_L")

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
            vg_torso.add([v.index], 1.0, "REPLACE")
        if lx < -0.13:
            t_r = (lpt - sho_r).dot(arm_v_r) / arm_len2_r
            perp_r = (lpt - (sho_r + arm_v_r * t_r)).length
            if -0.08 <= t_r <= 0.97 and perp_r < 0.14:
                vg_arms.add([v.index], 1.0, "REPLACE")
            if t_r > 0.94 and perp_r < 0.14:
                vg_hand_r.add([v.index], 1.0, "REPLACE")
        elif lx > 0.13:
            t_l = (lpt - sho_l).dot(arm_v_l) / arm_len2_l
            perp_l = (lpt - (sho_l + arm_v_l * t_l)).length
            if -0.08 <= t_l <= 0.97 and perp_l < 0.14:
                vg_arms.add([v.index], 1.0, "REPLACE")
            if t_l > 0.94 and perp_l < 0.14:
                vg_hand_l.add([v.index], 1.0, "REPLACE")
        if 0.36 <= lz <= 0.92 and abs(lx) < 0.23:
            vg_trousers.add([v.index], 1.0, "REPLACE")
        if lz <= 0.45 and abs(lx) < 0.28:
            vg_boots.add([v.index], 1.0, "REPLACE")

    p = base_offset
    S = scale_h

    def pt(x, y, z):
        return p + Vector((x, y, z)) * S

    arm_data = bpy.data.armatures.new(f"{prefix}_Rig_Data")
    rig = bpy.data.objects.new(f"{prefix}_Rig", arm_data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(bn, hpt, tpt, par=None, conn=False):
        b = eb.new(bn)
        b.head = hpt
        b.tail = tpt
        if par:
            b.parent = par
            b.use_connect = conn
        return b

    pelvis = add_bone("Pelvis", pt(0, 0.0, 0.84), pt(0, 0.0, 0.99))
    spine = add_bone("Spine", pt(0, 0.0, 0.99), pt(0, 0.0, 1.16), pelvis, True)
    chest = add_bone("Chest", pt(0, 0.0, 1.16), pt(0, 0.0, 1.38), spine, True)
    neck = add_bone("Neck", pt(0, -0.01, 1.38), pt(0, -0.02, 1.48), chest, True)
    add_bone("Head", pt(0, -0.02, 1.48), pt(0, -0.02, 1.67), neck, True)

    for side, sgn in [(".L", 1.0), (".R", -1.0)]:
        hip_j = pt(sgn * 0.098, 0.0, 0.85)
        knee_j = pt(sgn * 0.115, -0.01, 0.45)
        ankle_j = pt(sgn * 0.125, 0.01, 0.075)
        toe_j = pt(sgn * 0.135, -0.12, 0.01)
        th = add_bone(f"Thigh{side}", hip_j, knee_j, pelvis, False)
        sh = add_bone(f"Shin{side}", knee_j, ankle_j, th, True)
        add_bone(f"Foot{side}", ankle_j, toe_j, sh, True)

        sho_j = pt(sgn * 0.155, 0.01, 1.34)
        elb_j = pt(sgn * 0.295, 0.02, 1.10)
        wri_j = pt(sgn * 0.405, -0.02, 0.86)
        hand_j = pt(sgn * 0.445, -0.05, 0.77)
        sh_b = add_bone(f"Shoulder{side}", pt(sgn * 0.04, 0.0, 1.33), sho_j, chest, False)
        ua = add_bone(f"UpperArm{side}", sho_j, elb_j, sh_b, True)
        fa = add_bone(f"Forearm{side}", elb_j, wri_j, ua, True)
        add_bone(f"Hand{side}", wri_j, hand_j, fa, True)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    for eo in (eye_l, eye_r):
        eo.parent = rig
        eo.vertex_groups.new(name="Head").add([v.index for v in eo.data.vertices], 1.0, "REPLACE")
        eo.modifiers.new("Armature", "ARMATURE").object = rig

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")
    pb = rig.pose.bones

    # Heroic planted infantry stance (left foot slightly forward, right braced)
    pb["Thigh.L"].rotation_mode = "XYZ"
    pb["Thigh.L"].rotation_euler = Euler((math.radians(-10), math.radians(4), math.radians(-6)), "XYZ")
    pb["Shin.L"].rotation_mode = "XYZ"
    pb["Shin.L"].rotation_euler = Euler((math.radians(12), 0.0, 0.0), "XYZ")
    pb["Foot.L"].rotation_mode = "XYZ"
    pb["Foot.L"].rotation_euler = Euler((math.radians(-2), 0.0, 0.0), "XYZ")

    pb["Thigh.R"].rotation_mode = "XYZ"
    pb["Thigh.R"].rotation_euler = Euler((math.radians(6), math.radians(-4), math.radians(8)), "XYZ")
    pb["Shin.R"].rotation_mode = "XYZ"
    pb["Shin.R"].rotation_euler = Euler((math.radians(5), 0.0, 0.0), "XYZ")
    pb["Foot.R"].rotation_mode = "XYZ"
    pb["Foot.R"].rotation_euler = Euler((math.radians(-11), 0.0, 0.0), "XYZ")

    pb["Spine"].rotation_mode = "XYZ"
    pb["Spine"].rotation_euler = Euler((math.radians(3), 0.0, 0.0), "XYZ")
    pb["Chest"].rotation_mode = "XYZ"
    pb["Chest"].rotation_euler = Euler((math.radians(1), 0.0, 0.0), "XYZ")
    pb["Head"].rotation_mode = "XYZ"
    pb["Head"].rotation_euler = Euler((math.radians(-2), 0.0, math.radians(-4 if role == "officer" else 3 if role == "standard" else 0)), "XYZ")

    if role == "officer":
        # Officer raises curved saber/shashka forward & up in right hand; left arm lowered naturally beside hip
        arm_pose = {
            "L": ((8, 4, 2), (-10, -4, 4), (0, 8, 0)),
            "R": ((-36, -12, 16), (-68, 12, -16), (-10, -18, 0)),
        }
    elif role == "standard":
        # Standard-Bearer holds vertical flagpole in right hand; left arm lowered cleanly
        arm_pose = {
            "L": ((8, 4, 2), (-10, -4, 4), (0, 8, 0)),
            "R": ((-24, -10, 14), (-78, 10, -14), (-8, -14, 0)),
        }
    else:
        # Rifleman holds 1.38 m musket across/forward with BOTH hands!
        arm_pose = {
            "L": ((-24, 12, -26), (-82, -12, 18), (-8, 18, 0)),
            "R": ((-18, -8, 16), (-64, 10, -18), (-10, -16, 0)),
        }

    for side_key, eulers in arm_pose.items():
        for bpart, degs in zip(["UpperArm", "Forearm", "Hand"], eulers):
            bn = f"{bpart}.{side_key}"
            pb[bn].rotation_mode = "XYZ"
            pb[bn].rotation_euler = Euler(tuple(math.radians(d) for d in degs), "XYZ")

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    for ob_ref, nm in [(body, f"{prefix}_Body"), (eye_l, f"{prefix}_Eye_L"), (eye_r, f"{prefix}_Eye_R")]:
        eval_ob = ob_ref.evaluated_get(dg)
        baked_me = bpy.data.meshes.new_from_object(eval_ob)
        ob_ref.modifiers.clear()
        ob_ref.parent = None
        ob_ref.data = baked_me
        ob_ref.matrix_world = Matrix.Identity(4)
        ob_ref.name = nm
    bpy.data.objects.remove(rig, do_unlink=True)
    bpy.data.armatures.remove(arm_data)

    me_b = body.data
    min_z = min(v.co.z for v in me_b.vertices)
    if abs(min_z) > 1e-4:
        shift_z = -min_z
        for v in me_b.vertices:
            v.co.z += shift_z
        for eo in (eye_l, eye_r):
            for v in eo.data.vertices:
                v.co.z += shift_z

    vset = lambda gname: {
        v.index for v in me_b.vertices
        if any(g.group == body.vertex_groups[gname].index and g.weight > 0.25 for g in v.groups)
    }
    s_torso = vset("TAG_TORSO")
    s_arms = vset("TAG_ARMS")
    s_coat = s_torso | s_arms
    s_boots = vset("TAG_BOOTS")
    s_trousers = vset("TAG_TROUSERS")
    s_hand_r = vset("TAG_HAND_R")
    s_hand_l = vset("TAG_HAND_L")

    hand_r_pos = sum([me_b.vertices[i].co.copy() for i in s_hand_r], Vector()) / max(1, len(s_hand_r))
    hand_l_pos = sum([me_b.vertices[i].co.copy() for i in s_hand_l], Vector()) / max(1, len(s_hand_l))

    eye_l_c = sum((v.co for v in eye_l.data.vertices), Vector()) / len(eye_l.data.vertices)
    eye_r_c = sum((v.co for v in eye_r.data.vertices), Vector()) / len(eye_r.data.vertices)
    eye_center = (eye_l_c + eye_r_c) * 0.5
    head_verts = [
        (v.co.copy(), v.normal.copy())
        for v in me_b.vertices
        if v.co.z > eye_center.z - 0.165 and (v.co - eye_center).length < 0.21
    ]
    nose_tip = min(
        (v.co for v in me_b.vertices if eye_center.z - 0.055 < v.co.z < eye_center.z + 0.015 and abs(v.co.x - eye_center.x) < 0.03),
        key=lambda c: c.y,
    ).copy()

    def snap_head(pt_q, out_off):
        bv, bn = head_verts[0]
        bd2 = (bv - pt_q).length_squared
        for vco, vnor in head_verts[1:]:
            d2 = (vco - pt_q).length_squared
            if d2 < bd2:
                bd2 = d2
                bv, bn = vco, vnor
        return bv + bn * out_off, bn

    for eo, nm in [(eye_l, f"{prefix}_Eye_L"), (eye_r, f"{prefix}_Eye_R")]:
        eo.name = nm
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

    face_mat = mats[f"{role}_face"]
    body.data.materials.clear()
    body.data.materials.append(face_mat)
    body.data.materials.append(mats["skin"])
    if not me_b.uv_layers:
        me_b.uv_layers.new(name="UVMap")
    uv_b = me_b.uv_layers.active.data
    face_z0 = eye_center.z - 0.165
    face_z1 = eye_center.z + 0.165
    face_x_half = 0.095
    for poly in me_b.polygons:
        if poly.center.z > face_z0 and poly.center.y < eye_center.y + 0.068:
            poly.material_index = 0
            for li in poly.loop_indices:
                vco = me_b.vertices[me_b.loops[li].vertex_index].co
                u = 0.5 + (vco.x - eye_center.x) / (2.0 * face_x_half)
                vv = (vco.z - face_z0) / (face_z1 - face_z0)
                uv_b[li].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, vv)))
        else:
            poly.material_index = 1
    smooth_mesh(body)

    def extract_offset_shell(src_vset, name, mat, offset_mm=0.014, solidify_mm=0.007, uv_scale=5.2, close_solid=False):
        bm = bmesh.new()
        vmap = {}
        for vi in src_vset:
            v = me_b.vertices[vi]
            vmap[vi] = bm.verts.new(v.co + v.normal * offset_mm)
        for p in me_b.polygons:
            if all(vi in vmap for vi in p.vertices):
                f = bm.faces.new([vmap[vi] for vi in p.vertices])
                f.smooth = True
        if close_solid:
            b_edges = [e for e in bm.edges if e.is_boundary]
            if b_edges:
                bmesh.ops.holes_fill(bm, edges=b_edges, sides=16)
        me = bpy.data.meshes.new(name + "_Mesh")
        bm.to_mesh(me)
        bm.free()
        obj = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mat)
        if solidify_mm > 0.0:
            sol = obj.modifiers.new("Solidify", "SOLIDIFY")
            sol.thickness = solidify_mm
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=sol.name)
        ensure_box_uv(obj, scale=uv_scale)
        smooth_mesh(obj)
        return obj

    s_objs = [body, eye_l, eye_r]
    trouser_mat = mats["trousers" if faction == "murids" else "imp_trousers"]
    coat_mat = mats[f"{role}_coat"] if faction == "murids" else mats["imp_uniform"]

    trousers = extract_offset_shell(s_trousers, f"{prefix}_Trousers", trouser_mat, offset_mm=0.008, solidify_mm=0.004, uv_scale=5.2)
    boots = extract_offset_shell(s_boots, f"{prefix}_Boots", mats["black_leather"], offset_mm=0.022, solidify_mm=0.008, uv_scale=5.2, close_solid=True)
    bpy.context.view_layer.objects.active = boots
    vg_f = boots.vertex_groups.new(name="FOOT_SM")
    vg_f.add([v.index for v in boots.data.vertices if v.co.z < 0.16], 1.0, "REPLACE")
    sm_bt = boots.modifiers.new("SmoothFoot", "SMOOTH")
    sm_bt.factor = 0.85
    sm_bt.iterations = 24
    sm_bt.vertex_group = "FOOT_SM"
    bpy.ops.object.modifier_apply(modifier=sm_bt.name)
    boots.vertex_groups.clear()

    bm_bc = bmesh.new()
    for sx_foot in (-1.0, 1.0):
        f_verts = [v.co for v in boots.data.vertices if v.co.z < 0.095 and (v.co.x < 0.0 if sx_foot < 0 else v.co.x >= 0.0)]
        if f_verts:
            f_min_y = min(c.y for c in f_verts)
            f_max_y = max(c.y for c in f_verts)
            f_cx = sum(c.x for c in f_verts) / len(f_verts)
            add_cyl(bm_bc, Vector((f_cx, f_max_y - 0.03, 0.057)), Vector((f_cx, f_min_y - 0.006, 0.036)), 0.056, 0.044, segs=16)
            add_box(bm_bc, Vector((f_cx, (f_min_y + f_max_y) * 0.5 - 0.004, 0.012)), (0.104, (f_max_y - f_min_y) + 0.024, 0.024), bevel_amt=0.005)
    s_objs.append(link_new_mesh(f"{prefix}_BootCaps", bm_bc, mats["black_leather"], uv_scale=5.2))

    coat_upper = extract_offset_shell(s_coat, f"{prefix}_CoatUpper", coat_mat, offset_mm=0.017, solidify_mm=0.008, uv_scale=6.4)
    s_objs.extend([trousers, boots, coat_upper])

    bpy.context.view_layer.update()
    coat_bvh = BVHTree.FromObject(coat_upper, bpy.context.evaluated_depsgraph_get())

    def chest_pt(x, z, off=0.010):
        hit, hnor, _, _ = coat_bvh.ray_cast(Vector((x, -0.58, z)), Vector((0.0, 1.0, 0.0)))
        if hit:
            return hit + (hnor if hnor else Vector((0, -1, 0))) * off
        return Vector((x, -0.14, z))

    def back_pt(x, z, off=0.010):
        hit, hnor, _, _ = coat_bvh.ray_cast(Vector((x, 0.45, z)), Vector((0.0, -1.0, 0.0)))
        if hit:
            return hit + (hnor if hnor else Vector((0, 1, 0))) * off
        return Vector((x, 0.12, z))

    arm_pts_r = [me_b.vertices[vi].co.copy() for vi in s_arms if me_b.vertices[vi].co.x < -0.10]
    wrist_r_c = sum(sorted(arm_pts_r, key=lambda c: (c - hand_r_pos).length)[:12], Vector()) / 12.0
    arm_pts_l = [me_b.vertices[vi].co.copy() for vi in s_arms if me_b.vertices[vi].co.x > 0.10]
    wrist_l_c = sum(sorted(arm_pts_l, key=lambda c: (c - hand_l_pos).length)[:12], Vector()) / 12.0

    # Coat Skirt (`полы`)
    bm_sk = bmesh.new()
    uv_sk = bm_sk.loops.layers.uv.new("UVMap")
    nz_sk, na_sk = 10, 26
    z_top_sk = 0.90 * (scale_h / 1.035)
    sk_len = 0.48 if faction == "murids" else 0.24
    sk_grid = []
    for iz in range(nz_sk + 1):
        tz = iz / nz_sk
        z = z_top_sk - tz * sk_len
        row = []
        for ia in range(na_sk + 1):
            ta = ia / na_sk
            ang = math.radians(14.0 + ta * 332.0)
            sx, sy = math.sin(ang), -math.cos(ang)
            rx = 0.194 + tz * (0.155 if faction == "murids" else 0.088)
            ry = 0.152 + tz * (0.135 if faction == "murids" else 0.075)
            fold = 0.014 * (tz ** 0.8) * math.sin(ta * math.pi * 10.0)
            px = sx * (rx + fold)
            py = -0.012 + sy * (ry + fold)
            if faction == "murids" and tz > 0.25 and abs(px) < 0.20:
                px += math.copysign(0.055 * tz, px if abs(px) > 0.01 else (1 if sx >= 0 else -1))
            row.append((bm_sk.verts.new((px, py, z)), ta * 2.8, (1.0 - tz) * 2.6))
        sk_grid.append(row)
    for iz in range(nz_sk):
        for ia in range(na_sk):
            v00, u00, w00 = sk_grid[iz][ia]
            v10, u10, w10 = sk_grid[iz][ia + 1]
            v11, u11, w11 = sk_grid[iz + 1][ia + 1]
            v01, u01, w01 = sk_grid[iz + 1][ia]
            f = bm_sk.faces.new((v00, v10, v11, v01))
            f.smooth = True
            for lp, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                lp[uv_sk].uv = uv
    sk_obj = link_new_mesh(f"{prefix}_CoatSkirt", bm_sk, coat_mat, uv_scale=None)
    sol_sk = sk_obj.modifiers.new("Solidify", "SOLIDIFY")
    sol_sk.thickness = 0.008
    bpy.context.view_layer.objects.active = sk_obj
    bpy.ops.object.modifier_apply(modifier=sol_sk.name)
    smooth_mesh(sk_obj)
    s_objs.append(sk_obj)

    banner_mesh_obj = None

    if faction == "murids":
        besh_mat = mats[f"{role}_beshmet"]
        bm_col = bmesh.new()
        z_sh = (scale_h / 1.035)
        c_rings = []
        for iz, (zz, rr) in enumerate([(1.35 * z_sh, 0.092), (1.39 * z_sh, 0.078), (1.43 * z_sh, 0.070), (1.47 * z_sh, 0.068)]):
            row_v = []
            for k in range(20):
                a_c = (k / 20.0) * math.pi * 2.0
                ry_m = rr * (0.72 if math.sin(a_c) > 0 and iz == 0 else 1.08)
                row_v.append(bm_col.verts.new((math.cos(a_c) * rr, -0.032 + math.sin(a_c) * ry_m, zz)))
            c_rings.append(row_v)
        for ir in range(len(c_rings) - 1):
            for k in range(20):
                kn = (k + 1) % 20
                bm_col.faces.new((c_rings[ir][k], c_rings[ir][kn], c_rings[ir + 1][kn], c_rings[ir + 1][k])).smooth = True
        v_rows = [
            [chest_pt(-0.055, 1.38 * z_sh, 0.011), chest_pt(0.0, 1.38 * z_sh, 0.011), chest_pt(0.055, 1.38 * z_sh, 0.011)],
            [chest_pt(-0.038, 1.28 * z_sh, 0.011), chest_pt(0.0, 1.28 * z_sh, 0.011), chest_pt(0.038, 1.28 * z_sh, 0.011)],
            [chest_pt(-0.014, 1.17 * z_sh, 0.011), chest_pt(0.0, 1.17 * z_sh, 0.011), chest_pt(0.014, 1.17 * z_sh, 0.011)],
        ]
        vr = [[bm_col.verts.new(p_i) for p_i in row] for row in v_rows]
        for r in range(2):
            for c in range(2):
                bm_col.faces.new((vr[r][c], vr[r][c + 1], vr[r + 1][c + 1], vr[r + 1][c])).smooth = True
        # Silk beshmet sleeve cuffs peeking cleanly at wrists
        for wc, hp in [(wrist_r_c, hand_r_pos), (wrist_l_c, hand_l_pos)]:
            wd = (hp - wc).normalized()
            b1 = wd.cross(Vector((0, 0, 1))).normalized()
            b2 = wd.cross(b1).normalized()
            add_tube(bm_col, [wc + wd * 0.008 + (b1 * math.cos((k / 14.0) * math.pi * 2.0) + b2 * math.sin((k / 14.0) * math.pi * 2.0)) * 0.042 for k in range(15)], radius=0.008, n_ring=8)
        col_o = link_new_mesh(f"{prefix}_Beshmet", bm_col, besh_mat, uv_scale=4.5)
        sol_c = col_o.modifiers.new("Solidify", "SOLIDIFY")
        sol_c.thickness = 0.008
        bpy.context.view_layer.objects.active = col_o
        bpy.ops.object.modifier_apply(modifier=sol_c.name)
        s_objs.append(col_o)

        # 14 Kubachi Silver Gazyrs + Pockets
        bm_gz, bm_pk = bmesh.new(), bmesh.new()
        for side_sgn in (-1.0, 1.0):
            for idx in range(7):
                t = idx / 6.0
                pos = chest_pt(side_sgn * (0.058 + t * 0.105), (1.21 + t * 0.036) * z_sh, 0.009)
                rot_m = Matrix.Translation(pos + Vector((0, 0, 0.014))) @ Euler((math.radians(8), math.radians(side_sgn * -12), 0.0)).to_matrix().to_4x4()
                bmesh.ops.create_cone(bm_gz, cap_ends=True, cap_tris=False, segments=10, radius1=0.0052, radius2=0.0056, depth=0.070, matrix=rot_m)
                rot_p = Matrix.Translation(pos + Vector((0, 0.002, 0.002))) @ Euler((math.radians(8), math.radians(side_sgn * -12), 0.0)).to_matrix().to_4x4()
                bmesh.ops.create_cone(bm_pk, cap_ends=True, cap_tris=False, segments=10, radius1=0.0074, radius2=0.0074, depth=0.048, matrix=rot_p)
        s_objs.append(link_new_mesh(f"{prefix}_Gazyrs", bm_gz, mats["kubachi"], uv_scale=10.0))
        s_objs.append(link_new_mesh(f"{prefix}_GazyrPockets", bm_pk, coat_mat, uv_scale=6.2))

        bm_blt = bmesh.new()
        add_tube(bm_blt, [Vector((math.sin((k / 20.0) * math.pi * 2.0) * 0.168, -0.015 - math.cos((k / 20.0) * math.pi * 2.0) * 0.132, 0.96 * z_sh)) for k in range(21)], radius=0.015, n_ring=8, scale_xy=(0.55, 1.5))
        s_objs.append(link_new_mesh(f"{prefix}_Belt", bm_blt, mats["black_leather"], uv_scale=4.0))

        bm_kz = bmesh.new()
        k_top = Vector((0.02, -0.155, 0.99 * z_sh))
        add_cyl(bm_kz, Vector((0.12, -0.175, 0.63 * z_sh)), k_top, 0.012, 0.022, segs=10)
        add_cyl(bm_kz, k_top, k_top + Vector((-0.022, -0.005, 0.11)), 0.016, 0.011, segs=10)
        s_objs.append(link_new_mesh(f"{prefix}_Kinzhal", bm_kz, mats["kubachi"], uv_scale=6.0))

        # Karakul Papakha
        pp_mat = mats[f"{role}_papakha"]
        pp_c = eye_center + Vector((0.0, 0.088, 0.042))
        bm_pp = bmesh.new()
        nz_p, na_p = 10, 28
        pgrid = []
        for iz in range(nz_p + 1):
            tz = iz / nz_p
            dome = -0.022 * max(0.0, (tz - 0.72) / 0.28) ** 2
            r_p = 0.106 + 0.016 * math.sin(tz * math.pi * 0.75) + dome
            z_p = -0.028 + tz * 0.22
            pgrid.append([bm_pp.verts.new(pp_c + Vector((math.cos((ia / na_p) * math.pi * 2.0) * (r_p + 0.010 * math.sin((ia / na_p) * 14.0 * math.pi + tz * 9.0)), math.sin((ia / na_p) * math.pi * 2.0) * (r_p * 1.12 + 0.010 * math.sin((ia / na_p) * 14.0 * math.pi + tz * 9.0)), z_p))) for ia in range(na_p + 1)])
        for iz in range(nz_p):
            for ia in range(na_p):
                bm_pp.faces.new((pgrid[iz][ia], pgrid[iz][ia + 1], pgrid[iz + 1][ia + 1], pgrid[iz + 1][ia])).smooth = True
        t_cap = bm_pp.verts.new(pp_c + Vector((0, 0, 0.194)))
        for ia in range(na_p):
            bm_pp.faces.new((pgrid[-1][ia], pgrid[-1][ia + 1], t_cap)).smooth = True
        s_objs.append(link_new_mesh(f"{prefix}_Papakha", bm_pp, pp_mat, uv_scale=6.0))

        # Full Temple-to-Temple Volumetric Beard + Alpha Fringe Cards
        b_vol_mat = mats[f"{role}_beard_vol"]
        b_card_mat = mats[f"{role}_beard_cards"]
        mouth_z = nose_tip.z - 0.026
        jaw_y = nose_tip.y + 0.036
        d_list = [0.118, 0.112, 0.096, 0.075, 0.050] if role != "standard" else [0.096, 0.092, 0.082, 0.068, 0.048]
        bm_bv = bmesh.new()
        uv_bv = bm_bv.loops.layers.uv.new("UVMap")
        nu_bv, nv_bv = 36, 14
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
        s_objs.append(link_new_mesh(f"{prefix}_BeardVol", bm_bv, b_vol_mat, uv_scale=None))

        bm_cd = bmesh.new()
        uv_cd = bm_cd.loops.layers.uv.new("UVMap")
        for iu in range(18):
            i0 = min(nu_bv - 2, iu * 2)
            i1 = min(nu_bv, i0 + 2)
            f_c = bm_cd.faces.new((bm_cd.verts.new(fg[i0][-3]), bm_cd.verts.new(fg[i1][-3]), bm_cd.verts.new(fg[i1][-1] + Vector((0, -0.002, -0.018))), bm_cd.verts.new(fg[i0][-1] + Vector((0, -0.002, -0.018)))))
            for lp, uvc in zip(f_c.loops, [(0.0, 1.0), (1.0, 1.0), (1.0, 0.0), (0.0, 0.0)]):
                lp[uv_cd].uv = uvc
        s_objs.append(link_new_mesh(f"{prefix}_BeardCards", bm_cd, b_card_mat, uv_scale=None, smooth=False))
    else:
        # IMPERIAL RUSSIAN 1845 CAUCASUS JAEGER / OFFICER UNIFORM!
        z_sh = (scale_h / 1.035)
        bm_yoke = bmesh.new()
        y_rings = [
            [bm_yoke.verts.new((math.cos((k / 22.0) * math.pi * 2.0) * 0.125, -0.030 + math.sin((k / 22.0) * math.pi * 2.0) * (0.095 if math.sin((k / 22.0) * math.pi * 2.0) > 0 else 0.115), 1.33 * z_sh)) for k in range(22)],
            [bm_yoke.verts.new((math.cos((k / 22.0) * math.pi * 2.0) * 0.088, -0.028 + math.sin((k / 22.0) * math.pi * 2.0) * (0.085 if math.sin((k / 22.0) * math.pi * 2.0) > 0 else 0.100), 1.38 * z_sh)) for k in range(22)],
        ]
        for k in range(22):
            kn = (k + 1) % 22
            bm_yoke.faces.new((y_rings[0][k], y_rings[0][kn], y_rings[1][kn], y_rings[1][k])).smooth = True
        y_obj = link_new_mesh(f"{prefix}_CoatYoke", bm_yoke, mats["imp_uniform"], uv_scale=6.4)
        sol_y = y_obj.modifiers.new("Solidify", "SOLIDIFY")
        sol_y.thickness = 0.010
        bpy.context.view_layer.objects.active = y_obj
        bpy.ops.object.modifier_apply(modifier=sol_y.name)
        s_objs.append(y_obj)

        bm_col = bmesh.new()
        c_rings = []
        for zz, rr in [(1.36 * z_sh, 0.088), (1.41 * z_sh, 0.075), (1.46 * z_sh, 0.070)]:
            c_rings.append([bm_col.verts.new((math.cos((k / 22.0) * math.pi * 2.0) * rr, -0.025 + math.sin((k / 22.0) * math.pi * 2.0) * (rr * 1.12), zz)) for k in range(22)])
        for ir in range(len(c_rings) - 1):
            for k in range(22):
                kn = (k + 1) % 22
                bm_col.faces.new((c_rings[ir][k], c_rings[ir][kn], c_rings[ir + 1][kn], c_rings[ir + 1][k])).smooth = True
        col_o = link_new_mesh(f"{prefix}_BlackCollar", bm_col, mats["imp_shako"], uv_scale=5.0)
        sol_c = col_o.modifiers.new("Solidify", "SOLIDIFY")
        sol_c.thickness = 0.014
        bpy.context.view_layer.objects.active = col_o
        bpy.ops.object.modifier_apply(modifier=sol_c.name)
        s_objs.append(col_o)

        bm_red = bmesh.new()
        add_tube(bm_red, [Vector((math.cos((k / 20.0) * math.pi * 2.0) * 0.072, -0.025 + math.sin((k / 20.0) * math.pi * 2.0) * 0.080, 1.462 * z_sh)) for k in range(21)], radius=0.005, n_ring=6)
        for wc, hp in [(wrist_r_c, hand_r_pos), (wrist_l_c, hand_l_pos)]:
            wd = (hp - wc).normalized()
            b1 = wd.cross(Vector((0, 0, 1))).normalized()
            b2 = wd.cross(b1).normalized()
            add_tube(bm_red, [wc + (b1 * math.cos((k / 14.0) * math.pi * 2.0) + b2 * math.sin((k / 14.0) * math.pi * 2.0)) * 0.044 for k in range(15)], radius=0.006, n_ring=6)
        if role != "officer":
            for sx in (-1.0, 1.0):
                add_tube(bm_red, [chest_pt(sx * 0.08, 1.40 * z_sh, 0.010), Vector((sx * 0.145, -0.015, 1.385 * z_sh)), Vector((sx * 0.195, -0.005, 1.35 * z_sh))], radius=0.016, n_ring=8, scale_xy=(1.55, 0.35))
        s_objs.append(link_new_mesh(f"{prefix}_RedPiping", bm_red, mats["imp_red_trim"], uv_scale=6.0))

        bm_btn = bmesh.new()
        for sx in (-0.042, 0.042):
            for ib in range(7):
                bp = chest_pt(sx, (1.35 - ib * 0.056) * z_sh, 0.007)
                res = bmesh.ops.create_icosphere(bm_btn, subdivisions=1, radius=0.0075, matrix=Matrix.Translation(bp))
                for v in res["verts"]:
                    for f in v.link_faces:
                        f.smooth = True
        s_objs.append(link_new_mesh(f"{prefix}_BrassButtons", bm_btn, mats["brass"], uv_scale=10.0))

        if role == "officer":
            # Gold Bullion Officer Epaulettes (BVH-snapped ABOVE shoulder cap) + Silver-Black Waist Sash + Peaked Forage Cap
            def sho_top(x, off=0.014):
                hit, hnor, _, _ = coat_bvh.ray_cast(Vector((x, -0.01, 1.85)), Vector((0.0, 0.0, -1.0)))
                if hit:
                    return hit + Vector((0.0, 0.0, off))
                return Vector((x, -0.01, 1.44 * z_sh + off))

            bm_ep = bmesh.new()
            for sx in (-1.0, 1.0):
                p_in = sho_top(sx * 0.092, 0.010)
                p_mid = sho_top(sx * 0.148, 0.012)
                c_pad = sho_top(sx * 0.212, 0.012)
                add_tube(bm_ep, [p_in, p_mid, c_pad], radius=0.024, n_ring=8, scale_xy=(1.55, 0.34))
                # Crescent pad + 11 twisted bullion fringe droplets on shoulder edge
                add_cyl(bm_ep, c_pad - Vector((0, 0, 0.006)), c_pad + Vector((0, 0, 0.012)), 0.044, 0.042, segs=16)
                for ifg in range(11):
                    af = math.radians(-75 + ifg * 15.0)
                    f_top = c_pad + Vector((sx * 0.038 * math.cos(af), 0.040 * math.sin(af), 0.004))
                    add_cyl(bm_ep, f_top, f_top + Vector((sx * 0.014, 0.0, -0.052)), 0.0065, 0.0048, segs=6)
            s_objs.append(link_new_mesh(f"{prefix}_Epaulettes", bm_ep, mats["gold_bullion"], uv_scale=6.0))

            bm_sh_belt = bmesh.new()
            add_tube(bm_sh_belt, [Vector((math.sin((k / 20.0) * math.pi * 2.0) * 0.180, -0.015 - math.cos((k / 20.0) * math.pi * 2.0) * 0.142, 0.96 * z_sh)) for k in range(21)], radius=0.022, n_ring=8, scale_xy=(0.55, 1.6))
            s_objs.append(link_new_mesh(f"{prefix}_OfficerSash", bm_sh_belt, mats["officer_sash"], uv_scale=5.0))

            hc_c = eye_center + Vector((0.0, 0.088, 0.042))
            bm_fc = bmesh.new()
            fc_prof = [(-0.022, 0.102), (0.025, 0.098), (0.068, 0.128), (0.088, 0.125), (0.096, 0.005)]
            frings = [[bm_fc.verts.new(hc_c + Vector((math.cos((k / 24.0) * math.pi * 2.0) * rf, math.sin((k / 24.0) * math.pi * 2.0) * (rf * 1.12), zf))) for k in range(24)] for zf, rf in fc_prof]
            for i in range(len(frings) - 1):
                for k in range(24):
                    kn = (k + 1) % 24
                    bm_fc.faces.new((frings[i][k], frings[i + 1][k], frings[i + 1][kn], frings[i][kn])).smooth = True
            bm_fc.faces.new(frings[-1]).smooth = True
            s_objs.append(link_new_mesh(f"{prefix}_ForageCap", bm_fc, mats["imp_uniform"], uv_scale=5.0))

            bm_fcr = bmesh.new()
            add_tube(bm_fcr, [hc_c + Vector((math.cos((k / 24.0) * math.pi * 2.0) * 0.127, math.sin((k / 24.0) * math.pi * 2.0) * 0.142, 0.072)) for k in range(25)], radius=0.005, n_ring=6)
            add_tube(bm_fcr, [hc_c + Vector((math.cos((k / 24.0) * math.pi * 2.0) * 0.103, math.sin((k / 24.0) * math.pi * 2.0) * 0.115, 0.004)) for k in range(25)], radius=0.010, n_ring=6)
            s_objs.append(link_new_mesh(f"{prefix}_ForageCapPiping", bm_fcr, mats["imp_red_trim"], uv_scale=8.0))

            bm_vis = bmesh.new()
            v_pts = [hc_c + Vector((math.sin(math.radians(-68 + k * 13.6)) * 0.102, -math.cos(math.radians(-68 + k * 13.6)) * 0.115, -0.020)) for k in range(11)]
            for idx_v in range(len(v_pts) - 1):
                p0, p1 = v_pts[idx_v], v_pts[idx_v + 1]
                bm_vis.faces.new((bm_vis.verts.new(p0), bm_vis.verts.new(p1), bm_vis.verts.new(p1 + Vector((p1.x * 0.25, -0.044, -0.022))), bm_vis.verts.new(p0 + Vector((p0.x * 0.25, -0.044, -0.022))))).smooth = True
            vis_o = link_new_mesh(f"{prefix}_ForageVisor", bm_vis, mats["black_leather"], uv_scale=6.0)
            sol_v = vis_o.modifiers.new("Solidify", "SOLIDIFY")
            sol_v.thickness = 0.005
            bpy.context.view_layer.objects.active = vis_o
            bpy.ops.object.modifier_apply(modifier=sol_v.name)
            s_objs.append(vis_o)

            bm_ms = bmesh.new()
            mouth_z = nose_tip.z - 0.022
            ms_pts = [Vector((eye_center.x + (-1.0 if (-1.0 + 2.0 * (k / 16.0)) < 0 else 1.0) * 0.056 * (abs(-1.0 + 2.0 * (k / 16.0)) ** 0.9), nose_tip.y + 0.008 + abs(-1.0 + 2.0 * (k / 16.0)) * 0.022, mouth_z + 0.012 - 0.018 * (abs(-1.0 + 2.0 * (k / 16.0)) ** 1.6))) for k in range(17)]
            add_tube(bm_ms, ms_pts, radius=0.007, n_ring=8)
            s_objs.append(link_new_mesh(f"{prefix}_Moustache", bm_ms, mats["imp_hair"], uv_scale=6.0))
        else:
            # Standard-Bearer & Jaeger Private: White Cross-Belts, Cartridge Box, Shako 1844 + Rolled Grey Greatcoat / Knapsack!
            bm_xb = bmesh.new()
            for s_lr in (-1.0, 1.0):
                sh_x = s_lr * -0.105
                loop_pts = (
                    [chest_pt(s_lr * (-0.105 + t * 0.245), (1.37 - t * 0.40) * z_sh, 0.015) for t in (1.0, 0.72, 0.45, 0.18, 0.0)]
                    + [Vector((sh_x, -0.10, 1.43 * z_sh)), Vector((sh_x, -0.01, 1.455 * z_sh)), Vector((sh_x, +0.08, 1.43 * z_sh))]
                    + [back_pt(s_lr * (-0.105 + t * 0.245), (1.37 - t * 0.40) * z_sh, 0.017) for t in (0.0, 0.22, 0.50, 0.78, 1.0)]
                )
                add_tube(bm_xb, loop_pts, radius=0.017, n_ring=8, scale_xy=(1.55, 0.30))
            add_tube(bm_xb, [Vector((math.sin((k / 20.0) * math.pi * 2.0) * 0.180, -0.015 - math.cos((k / 20.0) * math.pi * 2.0) * 0.142, 0.96 * z_sh)) for k in range(21)], radius=0.016, n_ring=8, scale_xy=(0.55, 1.6))
            s_objs.append(link_new_mesh(f"{prefix}_CrossBelts", bm_xb, mats["white_leather"], uv_scale=4.5))

            bm_pouch = bmesh.new()
            add_box(bm_pouch, Vector((-0.14, 0.12, 0.89 * z_sh)), (0.14, 0.06, 0.11), (0.0, 0.0, -0.3), bevel_amt=0.008)
            s_objs.append(link_new_mesh(f"{prefix}_CartridgePouch", bm_pouch, mats["black_leather"], uv_scale=4.5))

            # Rolled Grey Wool Greatcoat (`скатка шинели`) & Cowhide Knapsack (`ранец`)
            bm_gc = bmesh.new()
            if role == "standard":
                # Diagonal Rolled Grey Greatcoat seated cleanly OUTSIDE chest & back (`off = 0.046`)
                gc_pts = [
                    chest_pt(+0.115, 1.36 * z_sh, 0.046),
                    Vector((+0.135, -0.01, 1.44 * z_sh)),
                    back_pt(+0.115, 1.35 * z_sh, 0.048),
                    back_pt(0.0, 1.15 * z_sh, 0.048),
                    back_pt(-0.155, 0.94 * z_sh, 0.048),
                    Vector((-0.195, 0.0, 0.92 * z_sh)),
                    chest_pt(-0.145, 0.95 * z_sh, 0.046),
                    chest_pt(-0.01, 1.13 * z_sh, 0.048),
                    chest_pt(+0.115, 1.36 * z_sh, 0.046),
                ]
                add_tube(bm_gc, gc_pts, radius=0.046, n_ring=12, cap_ends=False)
                s_objs.append(link_new_mesh(f"{prefix}_GreatcoatRoll", bm_gc, mats["greatcoat"], uv_scale=4.0))
            else:
                # Cowhide Knapsack (`ранец`) on back + horizontal Rolled Greatcoat strapped on top!
                bm_pk_back = bmesh.new()
                add_box(bm_pk_back, Vector((0.0, 0.195, 1.13 * z_sh)), (0.28, 0.125, 0.30), bevel_amt=0.015)
                s_objs.append(link_new_mesh(f"{prefix}_Knapsack", bm_pk_back, mats["pack_leather"], uv_scale=3.8))
                add_cyl(bm_gc, Vector((-0.19, 0.195, 1.325 * z_sh)), Vector((+0.19, 0.195, 1.325 * z_sh)), 0.048, 0.048, segs=14)
                s_objs.append(link_new_mesh(f"{prefix}_GreatcoatRoll", bm_gc, mats["greatcoat"], uv_scale=4.0))

            # 1844 Black Felt Shako (`кивер`) + Brass Eagle Badge
            hc_c = eye_center + Vector((0.0, 0.088, 0.042))
            bm_sh = bmesh.new()
            sh_prof = [(-0.024, 0.104), (0.02, 0.100), (0.10, 0.092), (0.175, 0.105), (0.185, 0.108), (0.175, 0.088)]
            srings = [[bm_sh.verts.new(hc_c + Vector((math.cos((k / 24.0) * math.pi * 2.0) * rs, math.sin((k / 24.0) * math.pi * 2.0) * (rs * 1.12), zs))) for k in range(24)] for zs, rs in sh_prof]
            for i in range(len(srings) - 1):
                for k in range(24):
                    kn = (k + 1) % 24
                    bm_sh.faces.new((srings[i][k], srings[i + 1][k], srings[i + 1][kn], srings[i][kn])).smooth = True
            bm_sh.faces.new(srings[-1]).smooth = True
            bmesh.ops.create_icosphere(bm_sh, subdivisions=2, radius=0.028, matrix=Matrix.Translation(hc_c + Vector((0.0, -0.095, 0.205))))
            s_objs.append(link_new_mesh(f"{prefix}_Shako", bm_sh, mats["imp_shako"], uv_scale=5.0))

            bm_vis = bmesh.new()
            v_pts = [hc_c + Vector((math.sin(math.radians(-68 + k * 13.6)) * 0.104, -math.cos(math.radians(-68 + k * 13.6)) * 0.118, -0.022)) for k in range(11)]
            for idx_v in range(len(v_pts) - 1):
                p0, p1 = v_pts[idx_v], v_pts[idx_v + 1]
                bm_vis.faces.new((bm_vis.verts.new(p0), bm_vis.verts.new(p1), bm_vis.verts.new(p1 + Vector((p1.x * 0.25, -0.042, -0.024))), bm_vis.verts.new(p0 + Vector((p0.x * 0.25, -0.042, -0.024))))).smooth = True
            vis_o = link_new_mesh(f"{prefix}_ShakoVisor", bm_vis, mats["black_leather"], uv_scale=6.0)
            sol_v = vis_o.modifiers.new("Solidify", "SOLIDIFY")
            sol_v.thickness = 0.005
            bpy.context.view_layer.objects.active = vis_o
            bpy.ops.object.modifier_apply(modifier=sol_v.name)
            s_objs.append(vis_o)

            bm_bg = bmesh.new()
            bg_c = hc_c + Vector((0.0, -0.114, 0.084))
            add_box(bm_bg, bg_c, (0.072, 0.010, 0.052), bevel_amt=0.002)
            bmesh.ops.create_icosphere(bm_bg, subdivisions=1, radius=0.015, matrix=Matrix.Translation(bg_c + Vector((0.0, -0.003, 0.032))))
            s_objs.append(link_new_mesh(f"{prefix}_ShakoEagle", bm_bg, mats["brass"], uv_scale=10.0))

    # Eyebrows & Back-of-Head ShortHair Cap
    eb_mat = mats[f"{role}_beard_vol"] if faction == "murids" else mats["imp_hair"]
    bm_eb = bmesh.new()
    for sx in (-1.0, 1.0):
        pts_eb = [snap_head(eye_center + Vector((sx * xx, yy, zz)), 0.0022)[0] for xx, yy, zz in [(0.011, -0.028, 0.013), (0.025, -0.026, 0.016), (0.042, -0.020, 0.015), (0.054, -0.011, 0.010)]]
        add_tube(bm_eb, pts_eb, radius=0.0036, n_ring=6, scale_xy=(0.7, 1.2))
    s_objs.append(link_new_mesh(f"{prefix}_Eyebrows", bm_eb, eb_mat, uv_scale=8.0))

    bm_hc = bmesh.new()
    hc_map = {v.index: bm_hc.verts.new(v.co + v.normal * 0.007) for v in me_b.vertices if v.co.z > eye_center.z - 0.075 and v.co.y > eye_center.y + 0.012 and (v.co - eye_center).length < 0.22}
    for p in me_b.polygons:
        if all(vi in hc_map for vi in p.vertices):
            bm_hc.faces.new([hc_map[vi] for vi in p.vertices]).smooth = True
    if bm_hc.faces:
        hc_obj = link_new_mesh(f"{prefix}_ShortHair", bm_hc, eb_mat, uv_scale=8.0)
        sol_hc = hc_obj.modifiers.new("Solidify", "SOLIDIFY")
        sol_hc.thickness = 0.005
        bpy.context.view_layer.objects.active = hc_obj
        bpy.ops.object.modifier_apply(modifier=sol_hc.name)
        s_objs.append(hc_obj)
    else:
        bm_hc.free()

    # Role Weapons & Pole/Banner Directly Clamped in Curled Hands!
    if role == "officer":
        # Drawn Curved Saber / Shashka Held High in Right Hand
        g_pos = hand_r_pos + Vector((0.0, -0.015, 0.01))
        grip_dir = Vector((-0.06, -0.45, 0.89)).normalized()
        edge_dir = Vector((0.0, -0.89, -0.45)).normalized()
        side_dir = grip_dir.cross(edge_dir).normalized()

        bm_ht = bmesh.new()
        add_cyl(bm_ht, g_pos - grip_dir * 0.068, g_pos + grip_dir * 0.068, 0.014, 0.015, segs=10)
        if faction == "imperial":
            # Brass D-guard knucklebow on 1826 Russian Officer Saber
            guard_pts = [g_pos + grip_dir * 0.066, g_pos + grip_dir * 0.062 + edge_dir * 0.052, g_pos + edge_dir * 0.058, g_pos - grip_dir * 0.060 + edge_dir * 0.048, g_pos - grip_dir * 0.065]
            add_tube(bm_ht, guard_pts, radius=0.006, n_ring=8)
            s_objs.append(link_new_mesh(f"{prefix}_SaberHilt", bm_ht, mats["brass"], uv_scale=8.0))
        else:
            s_objs.append(link_new_mesh(f"{prefix}_ShashkaHilt", bm_ht, mats["kubachi"], uv_scale=8.0))

        bm_bl = bmesh.new()
        b_base = g_pos + grip_dir * 0.068
        n_seg = 20
        b_rings = []
        for k in range(n_seg + 1):
            t = k / n_seg
            cen = b_base + grip_dir * (t * 0.78) - edge_dir * (0.058 * (t ** 1.85))
            width = 0.030 * (1.0 - 0.16 * (t ** 1.2)) * (max(0.08, 1.0 - ((t - 0.88) / 0.12) ** 1.3) if t > 0.88 else 1.0)
            ht = 0.0032 * (1.0 - 0.55 * t)
            sp = cen - edge_dir * (width * 0.5)
            ed = cen + edge_dir * (width * 0.5)
            b_rings.append([bm_bl.verts.new(sp - side_dir * ht), bm_bl.verts.new(cen - side_dir * ht), bm_bl.verts.new(ed), bm_bl.verts.new(cen + side_dir * ht), bm_bl.verts.new(sp + side_dir * ht)])
        for k in range(n_seg):
            for ic in range(5):
                icn = (ic + 1) % 5
                bm_bl.faces.new((b_rings[k][ic], b_rings[k + 1][ic], b_rings[k + 1][icn], b_rings[k][icn])).smooth = (ic != 2)
        s_objs.append(link_new_mesh(f"{prefix}_Blade", bm_bl, mats["steel"], uv_scale=4.0))

    elif role == "standard":
        # Vertical Oak Flagpole Held in Right Hand (`Z = 0.0..2.46`) + Brass Finial + 16x8 Skinned Cloth Banner!
        pole_xy = Vector((hand_r_pos.x, hand_r_pos.y - 0.025))
        pole_bot = Vector((pole_xy.x, pole_xy.y, 0.02))
        pole_top = Vector((pole_xy.x + 0.015, pole_xy.y + 0.025, 2.46))

        bm_pole = bmesh.new()
        add_cyl(bm_pole, pole_bot, pole_top, 0.016, 0.013, segs=12)
        s_objs.append(link_new_mesh(f"{prefix}_Flagpole", bm_pole, mats["oak"], uv_scale=3.5))

        bm_fin = bmesh.new()
        add_cyl(bm_fin, pole_top, pole_top + Vector((0, 0, 0.045)), 0.018, 0.022, segs=12)
        add_cyl(bm_fin, pole_top + Vector((0, 0, 0.045)), pole_top + Vector((0, 0, 0.16)), 0.022, 0.002, segs=12)
        s_objs.append(link_new_mesh(f"{prefix}_PoleFinial", bm_fin, mats["brass"], uv_scale=8.0))

        # 16x8 Multi-Segment Cloth Banner hanging cleanly rearward (+Y / slight +X) from pole_top!
        bm_bn = bmesh.new()
        uv_bn = bm_bn.loops.layers.uv.new("UVMap")
        nx_b, nz_b = 16, 8
        b_w, b_h = 0.88, 0.62
        b_top_z = 2.42
        b_dir = Vector((0.68, 0.73, 0.0)).normalized()
        b_grid = []
        for ix in range(nx_b + 1):
            tx = ix / nx_b
            row = []
            for iz in range(nz_b + 1):
                tz = iz / nz_b
                wave_s = 0.042 * tx * math.sin(tx * math.pi * 2.4)
                sag_z = -0.055 * (tx ** 1.25)
                b_perp = Vector((-b_dir.y, b_dir.x, 0.0))
                pt_w = pole_top - Vector((0, 0, 0.04 + tz * b_h)) + b_dir * (tx * b_w) + b_perp * wave_s + Vector((0, 0, sag_z))
                row.append((bm_bn.verts.new(pt_w), tx, 1.0 - tz))
            b_grid.append(row)
        for ix in range(nx_b):
            for iz in range(nz_b):
                v00, u00, w00 = b_grid[ix][iz]
                v10, u10, w10 = b_grid[ix + 1][iz]
                v11, u11, w11 = b_grid[ix + 1][iz + 1]
                v01, u01, w01 = b_grid[ix][iz + 1]
                f = bm_bn.faces.new((v00, v10, v11, v01))
                f.smooth = True
                for lp, uvc in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                    lp[uv_bn].uv = uvc
        banner_mesh_obj = link_new_mesh(f"{prefix}_ClothBanner", bm_bn, mats["banner"], uv_scale=None, smooth=True)
        # Note: Banner gets its multi-bone skin weights in world space!

    else:
        # Detailed 1.38 m Musket (`кремнёвка` for Murids or 1845 Russian Percussion + Bayonet for Imperial) Held in BOTH Hands!
        g_r = hand_r_pos + Vector((0.0, -0.025, 0.010))
        g_l = hand_l_pos + Vector((0.0, -0.032, 0.015))
        r_dir = (g_l - g_r).normalized()
        butt_pt = g_r - r_dir * 0.30
        muzzle_pt = g_l + r_dir * 0.64

        bm_st = bmesh.new()
        add_cyl(bm_st, butt_pt, g_l + r_dir * 0.44, 0.020, 0.014, segs=10)
        add_box(bm_st, butt_pt + r_dir * 0.05, (0.032, 0.072, 0.10), (0, 0, 0), bevel_amt=0.008)
        s_objs.append(link_new_mesh(f"{prefix}_MusketStock", bm_st, mats["walnut"], uv_scale=4.0))

        bm_brl = bmesh.new()
        brl_start = g_r - r_dir * 0.04 + Vector((0, 0, 0.018))
        add_cyl(bm_brl, brl_start, muzzle_pt + Vector((0, 0, 0.018)), 0.014, 0.011, segs=12)
        if faction == "imperial":
            # Iconic 0.46 m Triangular Socket Bayonet (`штык`) mounted forward at muzzle!
            bay_base = muzzle_pt + Vector((0.012, 0, 0.028))
            add_cyl(bm_brl, muzzle_pt + Vector((0, 0, 0.018)), bay_base, 0.014, 0.014, segs=8)
            add_cyl(bm_brl, bay_base, bay_base + r_dir * 0.46, 0.0075, 0.0012, segs=4)
        s_objs.append(link_new_mesh(f"{prefix}_MusketBarrel", bm_brl, mats["steel"], uv_scale=6.0))

        # Barrel Bands & Lock Plate (Silver Kubachi on Murid flintlock, Brass on Imperial)
        band_mat = mats["kubachi"] if faction == "murids" else mats["brass"]
        bm_bd = bmesh.new()
        for t_b in (0.35, 0.56, 0.78):
            bp_c = brl_start.lerp(muzzle_pt + Vector((0, 0, 0.012)), t_b)
            add_cyl(bm_bd, bp_c - r_dir * 0.012, bp_c + r_dir * 0.012, 0.019, 0.019, segs=12)
        add_box(bm_bd, g_r + r_dir * 0.06 + Vector((-0.018, 0, 0.010)), (0.012, 0.045, 0.025), bevel_amt=0.003)
        s_objs.append(link_new_mesh(f"{prefix}_MusketBands", bm_bd, band_mat, uv_scale=8.0))

    # Transform entire soldier (+ banner) cleanly to slot world location & facing angle!
    world_xf = Matrix.Translation(slot_cfg["pos"]) @ Euler((0.0, 0.0, slot_cfg["rot_z"]), "XYZ").to_matrix().to_4x4()
    all_transform = list(s_objs) + ([banner_mesh_obj] if banner_mesh_obj else [])
    for obj in all_transform:
        bm_tmp = bmesh.new()
        bm_tmp.from_mesh(obj.data)
        bmesh.ops.transform(bm_tmp, matrix=world_xf, verts=bm_tmp.verts)
        bm_tmp.to_mesh(obj.data)
        bm_tmp.free()
        obj.data.update()

    banner_world_origin = None
    banner_world_dir = None
    if banner_mesh_obj:
        # Also record exact top flagpole attachment origin & fly vector in world space for Banner_0..3 bones!
        loc_top = pole_top - Vector((0, 0, 0.35))
        banner_world_origin = world_xf @ loc_top
        banner_world_dir = (Euler((0.0, 0.0, slot_cfg["rot_z"]), "XYZ").to_matrix() @ b_dir).normalized()

    return s_objs, banner_mesh_obj, banner_world_origin, banner_world_dir


def bind_and_animate_infantry(faction, soldier_part_map, banner_obj, banner_orig, banner_dir):
    arm_data = bpy.data.armatures.new("Infantry_Rig_Data")
    arm = bpy.data.objects.new("Infantry_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def mk_bone(bn, hpt, tpt, par=None, conn=False):
        b = eb.new(bn)
        b.head = hpt
        b.tail = tpt
        b.use_connect = conn
        if par:
            b.parent = par
        return b

    root_b = mk_bone("Root", Vector((0, 0, 0)), Vector((0, 0, 0.35)))
    std_b = None
    for role, scfg in SOLDIER_SLOTS.items():
        pos = scfg["pos"]
        b = mk_bone(scfg["bone"], pos, pos + Vector((0, 0, 1.55)), root_b)
        if role == "standard":
            std_b = b

    # 4-Bone Chain for Cloth Banner Waving attached to Standard-Bearer
    b_seg = 0.22
    b0 = mk_bone("Banner_0", banner_orig, banner_orig + banner_dir * b_seg, std_b, False)
    b1 = mk_bone("Banner_1", banner_orig + banner_dir * b_seg, banner_orig + banner_dir * (2 * b_seg), b0, True)
    b2 = mk_bone("Banner_2", banner_orig + banner_dir * (2 * b_seg), banner_orig + banner_dir * (3 * b_seg), b1, True)
    mk_bone("Banner_3", banner_orig + banner_dir * (3 * b_seg), banner_orig + banner_dir * (4 * b_seg), b2, True)

    bpy.ops.object.mode_set(mode="OBJECT")

    for bone_name, objs in soldier_part_map.items():
        for obj in objs:
            obj.parent = arm
            vg = obj.vertex_groups.new(name=bone_name)
            vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = arm

    if banner_obj:
        banner_obj.parent = arm
        vgs = [banner_obj.vertex_groups.new(name=f"Banner_{k}") for k in range(4)]
        for v in banner_obj.data.vertices:
            # Project displacement along banner_dir onto 0..0.88 m span
            proj = max(0.0, min(1.0, (v.co - banner_orig).dot(banner_dir) / 0.88))
            t_b = proj * 3.0
            i0 = min(2, int(t_b))
            frac = t_b - i0
            vgs[i0].add([v.index], max(0.0, 1.0 - frac), "REPLACE")
            vgs[i0 + 1].add([v.index], frac, "REPLACE")
        mod_b = banner_obj.modifiers.new("Armature", "ARMATURE")
        mod_b.object = arm

    arm.animation_data_create()
    pb = arm.pose.bones

    def make_clip(name, frame_end, fn):
        act = bpy.data.actions.new(name)
        arm.animation_data.action = act
        for f in range(1, frame_end + 1):
            t = (f - 1) / float(frame_end)
            fn(pb, t, f)
        trk = arm.animation_data.nla_tracks.new()
        trk.name = name
        strip = trk.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end

    def key_idle(p_bones, t, f):
        a = t * math.pi * 2.0
        for idx_r, bn in enumerate(["Officer_Bone", "Standard_Bone", "Rifleman_Bone"]):
            p_bones[bn].rotation_mode = "XYZ"
            p_bones[bn].rotation_euler = Euler((0.012 * math.sin(a + idx_r * 1.6), 0.0, 0.014 * math.cos(a + idx_r)), "XYZ")
            p_bones[bn].keyframe_insert("rotation_euler", frame=f)

        # Gentle mountain breeze rippling along Banner_0..3
        for bi in range(4):
            w = 0.075 * math.sin(a - bi * 1.15) if bi > 0 else 0.02 * math.sin(a)
            p_bones[f"Banner_{bi}"].rotation_mode = "XYZ"
            p_bones[f"Banner_{bi}"].rotation_euler = Euler((w * 0.25, w, 0.0), "XYZ")
            p_bones[f"Banner_{bi}"].keyframe_insert("rotation_euler", frame=f)

    def key_march(p_bones, t, f):
        a = t * math.pi * 2.0
        for idx_r, bn in enumerate(["Officer_Bone", "Standard_Bone", "Rifleman_Bone"]):
            ph = a + idx_r * 0.45
            # Double-frequency vertical march bounce along bone Y (world +Z) & left-right step roll
            bounce_y = abs(math.sin(ph)) * 0.032
            p_bones[bn].location = Vector((0.0, bounce_y, 0.0))
            p_bones[bn].keyframe_insert("location", frame=f)
            p_bones[bn].rotation_mode = "XYZ"
            p_bones[bn].rotation_euler = Euler((0.035 * math.sin(ph * 2.0), 0.0, 0.042 * math.cos(ph)), "XYZ")
            p_bones[bn].keyframe_insert("rotation_euler", frame=f)

        # Brisk marching wind wave on banner
        for bi in range(4):
            w = 0.14 * math.sin(a * 2.0 - bi * 1.1) if bi > 0 else 0.035 * math.sin(a * 2.0)
            p_bones[f"Banner_{bi}"].rotation_mode = "XYZ"
            p_bones[f"Banner_{bi}"].rotation_euler = Euler((w * 0.30, w, 0.0), "XYZ")
            p_bones[f"Banner_{bi}"].keyframe_insert("rotation_euler", frame=f)

    make_clip("Idle", 60, key_idle)
    make_clip("March", 32, key_march)
    arm.animation_data.action = None
    return arm


def render_cycles_beauty(out_png_path):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 960
    sc.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("Infantry_Overcast_World")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.38, 0.40, 0.42, 1.0)
    bg.inputs["Strength"].default_value = 1.05

    ld = bpy.data.lights.new("SunKey", type="SUN")
    ld.energy = 2.65
    ld.angle = math.radians(8.0)
    ld.color = (1.0, 0.95, 0.87)
    sun = bpy.data.objects.new("SunKey", ld)
    sc.collection.objects.link(sun)
    sun.rotation_euler = Euler((math.radians(52), math.radians(-18), math.radians(-38)), "XYZ")

    rl = bpy.data.lights.new("RimLight", type="SUN")
    rl.energy = 0.85
    rl.angle = math.radians(16.0)
    rl.color = (0.76, 0.85, 0.96)
    rim = bpy.data.objects.new("RimLight", rl)
    sc.collection.objects.link(rim)
    rim.rotation_euler = Euler((math.radians(125), math.radians(20), math.radians(135)), "XYZ")

    bm_g = bmesh.new()
    bmesh.ops.create_circle(bm_g, cap_ends=True, radius=5.0, segments=48)
    gme = bpy.data.meshes.new("StudioGround")
    bm_g.to_mesh(gme)
    bm_g.free()
    gobj = bpy.data.objects.new("StudioGround", gme)
    sc.collection.objects.link(gobj)
    gmat = bpy.data.materials.new("StudioGroundMat")
    gmat.use_nodes = True
    gb = gmat.node_tree.nodes.get("Principled BSDF")
    gb.inputs["Base Color"].default_value = (0.20, 0.19, 0.17, 1.0)
    gb.inputs["Roughness"].default_value = 0.94
    gobj.data.materials.append(gmat)

    cam_d = bpy.data.cameras.new("StudioCam")
    cam_d.lens = 58.0
    cam = bpy.data.objects.new("StudioCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = Vector((-2.05, -4.65, 1.68))
    direction = (Vector((0.15, 0.05, 1.28)) - cam.location).normalized()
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
        if any(k in img.name for k in ("cherkesska", "coat", "uniform", "banner", "beard", "greatcoat")):
            cap = 1024
        elif any(k in img.name for k in ("papakha", "face", "pack", "walnut")):
            cap = 512
        else:
            cap = 256
        if w > cap or h > cap:
            try:
                img.scale(min(cap, w), min(cap, h))
            except Exception:
                pass


def main():
    faction = parse_faction_arg()
    spec = FACTION_SPECS[faction]
    out_blend = os.path.join(CACHE, spec["blend"])
    out_glb = os.path.join(REPO, "04_UE5_ImamatWargame", "Assets", spec["glb"])
    out_cycles = os.path.join(ART, spec["cycles_png"])

    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = build_infantry_materials(spec["faction"])

    soldier_part_map = {}
    banner_obj, banner_orig, banner_dir = None, None, None
    for role, scfg in SOLDIER_SLOTS.items():
        objs, b_ob, b_orig, b_dir = build_soldier(spec["faction"], role, scfg, mats)
        soldier_part_map[scfg["bone"]] = objs
        if b_ob is not None:
            banner_obj, banner_orig, banner_dir = b_ob, b_orig, b_dir

    bind_and_animate_infantry(spec["faction"], soldier_part_map, banner_obj, banner_orig, banner_dir)
    render_cycles_beauty(out_cycles)

    total_tris = sum(sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"INFANTRY {faction} TOTAL TRIANGLES:", total_tris, "MESHES:", len([o for o in bpy.data.objects if o.type == "MESH"]))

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
    print(f"Exported GLB ({faction}): {out_glb} ({os.path.getsize(out_glb)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
