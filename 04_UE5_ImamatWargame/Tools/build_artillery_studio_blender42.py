#!/usr/bin/env python3
"""
Studio-Grade 1838 Mountain 1/2-Pood Bronze Unicorn Artillery & 2-Man Crew Builder (Blender 4.2.9 LTS)
Builds historical museum-quality animated GLBs:
  --variant imamat   -> Artillery_Unicorn_Imamat_Studio_v1.glb (Talgik's Murids)
  --variant imperial -> Artillery_Unicorn_Imperial_Studio_v1.glb (Separate Caucasus Corps 1845)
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

VARIANT_SPECS = {
    "imamat": {
        "glb": "Artillery_Unicorn_Imamat_Studio_v1.glb",
        "blend": "artillery_imamat_studio.blend",
        "cycles_png": "iter31_artillery_imamat_cycles.png",
        "faction": "imamat",
    },
    "imperial": {
        "glb": "Artillery_Unicorn_Imperial_Studio_v1.glb",
        "blend": "artillery_imperial_studio.blend",
        "cycles_png": "iter31_artillery_imperial_cycles.png",
        "faction": "imperial",
    },
}

R_WHEEL = 0.470
AXLE_HALF_X = 0.540
TRUNNION_POS = Vector((0.0, -0.060, 0.680))


def parse_variant_arg():
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        for i, a in enumerate(args):
            if a == "--variant" and i + 1 < len(args):
                v = args[i + 1].strip().lower()
                if v in VARIANT_SPECS:
                    return v
    return "imamat"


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
    specular_val=0.25,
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


def link_new_mesh(name, bm, mat, uv_scale=3.2, smooth=True):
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


def build_artillery_materials(faction):
    imamat_flag = (faction == "imamat")
    wood_prefix = "oak" if imamat_flag else "imp_green_wood"

    mats = {
        "bronze": make_pbr_mat(
            "Artillery_Bronze_Mat",
            os.path.join(ART_TEX, "bronze_diff.png"),
            os.path.join(ART_TEX, "bronze_rough.png"),
            os.path.join(ART_TEX, "bronze_nor.png"),
            os.path.join(ART_TEX, "bronze_metal.png"),
            rough_val=0.34, metallic=0.90, nor_str=1.25,
        ),
        "brass": make_pbr_mat(
            "Artillery_Brass_Mat",
            os.path.join(ART_TEX, "brass_diff.png"),
            rough_val=0.28, metallic=0.90,
        ),
        "iron": make_pbr_mat(
            "Artillery_ForgedIron_Mat",
            os.path.join(ART_TEX, "iron_diff.png"),
            os.path.join(ART_TEX, "iron_rough.png"),
            os.path.join(ART_TEX, "iron_nor.png"),
            rough_val=0.46, metallic=0.86, nor_str=1.35,
        ),
        "bore": make_pbr_mat(
            "Artillery_Bore_Mat",
            None, rough_val=0.92, metallic=0.10, base_tint=(0.025, 0.025, 0.026), specular_val=0.08,
        ),
        "carriage_wood": make_pbr_mat(
            "Artillery_CarriageWood_Mat",
            os.path.join(ART_TEX, f"{wood_prefix}_diff.png"),
            os.path.join(ART_TEX, f"{wood_prefix}_rough.png"),
            os.path.join(ART_TEX, f"{wood_prefix}_nor.png"),
            rough_val=0.78, nor_str=1.35,
        ),
        "oak_plain": make_pbr_mat(
            "Artillery_OakPlain_Mat",
            os.path.join(ART_TEX, "oak_diff.png"),
            os.path.join(ART_TEX, "oak_rough.png"),
            os.path.join(ART_TEX, "oak_nor.png"),
            rough_val=0.84, nor_str=1.35,
        ),
        "rammer_wool": make_pbr_mat(
            "Artillery_RammerWool_Mat",
            os.path.join(ART_TEX, "rammer_wool_diff.png"),
            rough_val=0.94, specular_val=0.20,
        ),
        "rope": make_pbr_mat(
            "Artillery_SlowMatchRope_Mat",
            os.path.join(ART_TEX, "rope_diff.png"),
            rough_val=0.90, specular_val=0.20,
        ),
        "black_leather": make_pbr_mat(
            "Crew_BlackLeather_Mat",
            os.path.join(SHAMIL_TEX, "black_leather_diff.png"),
            os.path.join(SHAMIL_TEX, "black_leather_rough.png"),
            os.path.join(SHAMIL_TEX, "black_leather_nor.png"),
            rough_val=0.64, nor_str=1.0,
        ),
        "white_leather": make_pbr_mat(
            "Crew_WhiteBuffLeather_Mat",
            os.path.join(SHAMIL_TEX, "turban_linen_diff.png"),
            os.path.join(SHAMIL_TEX, "turban_linen_rough.png"),
            os.path.join(SHAMIL_TEX, "turban_linen_nor.png"),
            rough_val=0.78, nor_str=0.85, base_tint=(0.95, 0.93, 0.87),
        ),
        "kubachi": make_pbr_mat(
            "Crew_KubachiSilver_Mat",
            os.path.join(SHAMIL_TEX, "kubachi_niello_diff.png"),
            rough_val=0.36, metallic=0.88,
        ),
        "blade_steel": make_pbr_mat(
            "Crew_Steel_Mat",
            None, rough_val=0.34, metallic=0.90, base_tint=(0.56, 0.58, 0.60),
        ),
        "skin_murid": make_pbr_mat(
            "Crew_MuridSkin_Mat",
            os.path.join(SHAMIL_TEX, "shamil_skin_diff.png"),
            os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"),
            rough_val=0.76,
        ),
        "skin_imp": make_pbr_mat(
            "Crew_ImpSkin_Mat",
            os.path.join(ART_TEX, "imp_face_loader_diff.png"),
            os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"),
            rough_val=0.74, base_tint=(1.0, 0.96, 0.94),
        ),
        "eye": make_pbr_mat(
            "Crew_Eye_Mat",
            os.path.join(SHAMIL_TEX, "shamil_eye_diff.png"),
            rough_val=0.06,
        ),
        "ember": make_pbr_mat(
            "SlowMatch_Ember_Mat",
            None, rough_val=0.65, base_tint=(1.0, 0.34, 0.04),
        ),
    }

    # Add subtle emission to slow-match ember tip
    e_bsdf = mats["ember"].node_tree.nodes.get("Principled BSDF")
    if e_bsdf and "Emission Color" in e_bsdf.inputs:
        e_bsdf.inputs["Emission Color"].default_value = (1.0, 0.32, 0.03, 1.0)
        e_bsdf.inputs["Emission Strength"].default_value = 3.2

    if imamat_flag:
        # Gunner 1 (Loader): Charcoal wool cherkesska + Crimson silk beshmet + Charcoal beard
        # Gunner 2 (Aiming): Olive-brown wool cherkesska + Navy silk beshmet + Chestnut beard
        g1_tex = os.path.join(HEROES_TEX, "murtazek")
        g2_tex = os.path.join(ART_TEX, "murid_gunner2")
        hm_tex = os.path.join(HEROES_TEX, "hadji_murat")
        mats.update({
            "g1_coat": make_pbr_mat("Murid1_Cherkesska_Mat", os.path.join(g1_tex, "cherkesska_diff.png"), os.path.join(g1_tex, "cherkesska_rough.png"), os.path.join(g1_tex, "cherkesska_nor.png"), rough_val=0.92, nor_str=1.4),
            "g1_beshmet": make_pbr_mat("Murid1_Beshmet_Mat", os.path.join(g1_tex, "beshmet_diff.png"), os.path.join(g1_tex, "beshmet_rough.png"), os.path.join(g1_tex, "beshmet_nor.png"), rough_val=0.62, nor_str=0.65),
            "g1_trousers": make_pbr_mat("Murid_Trousers_Mat", os.path.join(SHAMIL_TEX, "burka_felt_diff.png"), os.path.join(SHAMIL_TEX, "burka_felt_rough.png"), os.path.join(SHAMIL_TEX, "burka_felt_nor.png"), rough_val=0.95, nor_str=1.4),
            "g1_papakha": make_pbr_mat("Murid1_Papakha_Mat", os.path.join(SHAMIL_TEX, "papakha_fur_diff.png"), os.path.join(SHAMIL_TEX, "papakha_fur_rough.png"), os.path.join(SHAMIL_TEX, "papakha_fur_nor.png"), rough_val=0.95, nor_str=1.6),
            "g1_face": make_pbr_mat("Murid1_Face_Mat", os.path.join(g1_tex, "face_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.76),
            "g1_beard_vol": make_pbr_mat("Murid1_BeardVol_Mat", os.path.join(g1_tex, "beard_pbr_diff.png"), os.path.join(g1_tex, "beard_pbr_rough.png"), os.path.join(g1_tex, "beard_pbr_nor.png"), rough_val=0.76, nor_str=1.6),
            "g1_beard_cards": make_alpha_card_mat("Murid1_BeardCards_Mat", os.path.join(g1_tex, "beard_cards.png"), rough_val=0.76),

            "g2_coat": make_pbr_mat("Murid2_Cherkesska_Mat", os.path.join(g2_tex, "cherkesska_diff.png"), os.path.join(g2_tex, "cherkesska_rough.png"), os.path.join(g2_tex, "cherkesska_nor.png"), rough_val=0.92, nor_str=1.4),
            "g2_beshmet": make_pbr_mat("Murid2_Beshmet_Mat", os.path.join(g2_tex, "beshmet_diff.png"), os.path.join(g2_tex, "beshmet_rough.png"), os.path.join(g2_tex, "beshmet_nor.png"), rough_val=0.64, nor_str=0.65),
            "g2_papakha": make_pbr_mat("Murid2_Papakha_Mat", os.path.join(SHAMIL_TEX, "papakha_fur_diff.png"), os.path.join(SHAMIL_TEX, "papakha_fur_rough.png"), os.path.join(SHAMIL_TEX, "papakha_fur_nor.png"), rough_val=0.95, nor_str=1.6, base_tint=(0.45, 0.34, 0.24)),
            "g2_face": make_pbr_mat("Murid2_Face_Mat", os.path.join(hm_tex, "face_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.76),
            "g2_beard_vol": make_pbr_mat("Murid2_BeardVol_Mat", os.path.join(hm_tex, "beard_pbr_diff.png"), os.path.join(hm_tex, "beard_pbr_rough.png"), os.path.join(hm_tex, "beard_pbr_nor.png"), rough_val=0.76, nor_str=1.6),
            "g2_beard_cards": make_alpha_card_mat("Murid2_BeardCards_Mat", os.path.join(hm_tex, "beard_cards.png"), rough_val=0.76),
        })
    else:
        hm_tex = os.path.join(HEROES_TEX, "hadji_murat")
        mats.update({
            "imp_uniform": make_pbr_mat("Imp_UniformGreen_Mat", os.path.join(ART_TEX, "imp_uniform_diff.png"), os.path.join(ART_TEX, "imp_uniform_rough.png"), os.path.join(ART_TEX, "imp_uniform_nor.png"), rough_val=0.89, nor_str=1.35),
            "imp_red_trim": make_pbr_mat("Imp_RedTrim_Mat", os.path.join(ART_TEX, "imp_red_trim_diff.png"), os.path.join(ART_TEX, "imp_red_trim_rough.png"), os.path.join(ART_TEX, "imp_red_trim_nor.png"), rough_val=0.86, nor_str=1.1),
            "imp_shako": make_pbr_mat("Imp_ShakoFelt_Mat", os.path.join(ART_TEX, "shako_felt_diff.png"), rough_val=0.94),
            "imp_trousers": make_pbr_mat("Imp_TrousersDarkGreen_Mat", os.path.join(ART_TEX, "imp_uniform_diff.png"), os.path.join(ART_TEX, "imp_uniform_rough.png"), os.path.join(ART_TEX, "imp_uniform_nor.png"), rough_val=0.91, nor_str=1.3, base_tint=(0.76, 0.78, 0.78)),
            "g1_face": make_pbr_mat("Imp1_Face_Mat", os.path.join(ART_TEX, "imp_face_loader_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.74),
            "g2_face": make_pbr_mat("Imp2_Face_Mat", os.path.join(ART_TEX, "imp_face_bombardier_diff.png"), os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"), rough_val=0.74),
            "imp_hair": make_pbr_mat("Imp_HairBrown_Mat", os.path.join(hm_tex, "beard_pbr_diff.png"), os.path.join(hm_tex, "beard_pbr_rough.png"), os.path.join(hm_tex, "beard_pbr_nor.png"), rough_val=0.78, nor_str=1.4, base_tint=(1.4, 1.2, 1.0)),
        })

    return mats


def build_wheel_object(name, x_center, mats):
    """Build true 12-spoke wooden artillery wheel centered at `(x_center, 0, R_WHEEL)` so bottom tire sits at Z=0."""
    bm_wood = bmesh.new()
    bm_iron = bmesh.new()
    hub_pos = Vector((x_center, 0.0, R_WHEEL))
    out_sgn = -1.0 if x_center < 0 else 1.0

    # 1. Turned wooden hub (`ступица`) along X
    n_seg_hub = 24
    hub_prof = [
        (-0.125, 0.064), (-0.105, 0.066), (-0.095, 0.072), (-0.055, 0.088),
        (0.0, 0.092), (0.055, 0.088), (0.095, 0.072), (0.105, 0.066), (0.125, 0.064),
    ]
    h_rings = []
    for hx, hr in hub_prof:
        ring = []
        for k in range(n_seg_hub):
            a = (k / n_seg_hub) * math.pi * 2.0
            ring.append(bm_wood.verts.new(hub_pos + Vector((hx, math.cos(a) * hr, math.sin(a) * hr))))
        h_rings.append(ring)
    for i in range(len(h_rings) - 1):
        for k in range(n_seg_hub):
            kn = (k + 1) % n_seg_hub
            f = bm_wood.faces.new((h_rings[i][k], h_rings[i + 1][k], h_rings[i + 1][kn], h_rings[i][kn]))
            f.smooth = True
    bm_wood.faces.new(list(reversed(h_rings[0]))).smooth = True
    bm_wood.faces.new(h_rings[-1]).smooth = True

    # 4 Forged iron hub bands (`ступичные обручи`)
    for bx, bw, br in [(-0.112, 0.018, 0.069), (-0.052, 0.016, 0.093), (0.052, 0.016, 0.093), (0.112, 0.018, 0.069)]:
        add_cyl(bm_iron, hub_pos + Vector((bx - bw * 0.5, 0, 0)), hub_pos + Vector((bx + bw * 0.5, 0, 0)), br, br, segs=24)

    # 2. 12 Tapered oak spokes (`спицы`) radiating from hub to felloe inner radius (0.392 m)
    for i in range(12):
        ang = (i / 12.0) * math.pi * 2.0
        dir_yz = Vector((0.0, math.cos(ang), math.sin(ang)))
        dish_x = out_sgn * 0.018  # slight artillery wheel dishing
        p_in = hub_pos + dir_yz * 0.080 + Vector((dish_x * 0.15, 0, 0))
        p_out = hub_pos + dir_yz * 0.398 + Vector((dish_x, 0, 0))
        add_cyl(bm_wood, p_in, p_out, 0.021, 0.017, segs=10)

    # 3. 6-segment curved wooden felloe rim (`косяки обода`, r_in=0.390, r_out=0.448)
    n_rim = 48
    w_half = 0.032
    dish_rim = out_sgn * 0.020
    r_in, r_out = 0.390, 0.448
    rim_rings = []
    for k in range(n_rim):
        a = (k / n_rim) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        v_in_l = bm_wood.verts.new(hub_pos + Vector((dish_rim - w_half, ca * r_in, sa * r_in)))
        v_in_r = bm_wood.verts.new(hub_pos + Vector((dish_rim + w_half, ca * r_in, sa * r_in)))
        v_out_r = bm_wood.verts.new(hub_pos + Vector((dish_rim + w_half, ca * r_out, sa * r_out)))
        v_out_l = bm_wood.verts.new(hub_pos + Vector((dish_rim - w_half, ca * r_out, sa * r_out)))
        rim_rings.append((v_in_l, v_in_r, v_out_r, v_out_l))
    for k in range(n_rim):
        kn = (k + 1) % n_rim
        for c in range(4):
            cn = (c + 1) % 4
            f = bm_wood.faces.new((rim_rings[k][c], rim_rings[kn][c], rim_rings[kn][cn], rim_rings[k][cn]))
            f.smooth = True

    # 4. Continuous forged iron outer tire (`шина`, r=0.448..0.470 -> bottom touches exact Z=0.0!)
    t_half = 0.035
    r_ti, r_to = 0.447, R_WHEEL
    tire_rings = []
    for k in range(n_rim):
        a = (k / n_rim) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        tire_rings.append((
            bm_iron.verts.new(hub_pos + Vector((dish_rim - t_half, ca * r_ti, sa * r_ti))),
            bm_iron.verts.new(hub_pos + Vector((dish_rim + t_half, ca * r_ti, sa * r_ti))),
            bm_iron.verts.new(hub_pos + Vector((dish_rim + t_half, ca * r_to, sa * r_to))),
            bm_iron.verts.new(hub_pos + Vector((dish_rim - t_half, ca * r_to, sa * r_to))),
        ))
    for k in range(n_rim):
        kn = (k + 1) % n_rim
        for c in range(4):
            cn = (c + 1) % 4
            f = bm_iron.faces.new((tire_rings[k][c], tire_rings[kn][c], tire_rings[kn][cn], tire_rings[k][cn]))
            f.smooth = (c == 0 or c == 2)

    # 12 Raised iron tire bolt heads + 6 iron felloe splice plates
    for i in range(12):
        a = ((i + 0.5) / 12.0) * math.pi * 2.0
        dir_yz = Vector((0.0, math.cos(a), math.sin(a)))
        p_b = hub_pos + dir_yz * (R_WHEEL - 0.002) + Vector((dish_rim, 0, 0))
        add_box(bm_iron, p_b, (0.012, 0.012, 0.012), (a, 0, 0), bevel_amt=0.002)
        if i % 2 == 0:
            p_sp = hub_pos + dir_yz * 0.420 + Vector((dish_rim + out_sgn * 0.033, 0, 0))
            add_box(bm_iron, p_sp, (0.006, 0.048, 0.048), (a, 0, 0), bevel_amt=0.001)

    w_wood = link_new_mesh(f"{name}_Wood", bm_wood, mats["carriage_wood"], uv_scale=3.8)
    w_iron = link_new_mesh(f"{name}_Iron", bm_iron, mats["iron"], uv_scale=4.5)
    return [w_wood, w_iron]


def build_barrel_assembly(mats):
    """Build 1838 1/2-pood Mountain Bronze Unicorn barrel angled +5.5 deg pitch at TRUNNION_POS, firing -Y."""
    bm_br = bmesh.new()
    bm_brass = bmesh.new()
    bm_bore = bmesh.new()

    pitch = Euler((math.radians(5.5), 0.0, 0.0), "XYZ").to_matrix()

    def to_world(lx, ly, lz):
        return TRUNNION_POS + pitch @ Vector((lx, ly, lz))

    # Longitudinal profile along local Y from cascabel knob (+0.58) to flared tulip muzzle (-0.74)
    profile = [
        (+0.585, 0.018), (+0.570, 0.048), (+0.550, 0.056), (+0.528, 0.046),  # cascabel knob
        (+0.506, 0.030), (+0.488, 0.034),                                     # cascabel neck
        (+0.472, 0.095), (+0.452, 0.128), (+0.436, 0.132), (+0.424, 0.124),  # breech ogee & base ring
        (+0.410, 0.133), (+0.398, 0.124),                                     # base astragal
        (+0.220, 0.119), (+0.208, 0.124), (+0.196, 0.113),                    # 1st reinforce + ring
        (+0.020, 0.109), (+0.008, 0.115), (-0.004, 0.103),                    # 2nd reinforce + ring
        (-0.560, 0.088), (-0.576, 0.095), (-0.588, 0.086),                    # chase + neck astragal
        (-0.655, 0.108), (-0.695, 0.118), (-0.722, 0.113), (-0.740, 0.094),  # tulip muzzle bell
        (-0.740, 0.062), (-0.420, 0.060),                                     # inner lip -> bore throat
    ]
    n_seg = 48
    rings = []
    for ly, lr in profile:
        ring = []
        for k in range(n_seg):
            a = (k / n_seg) * math.pi * 2.0
            ring.append(bm_br.verts.new(to_world(math.cos(a) * lr, ly, math.sin(a) * lr)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            f = bm_br.faces.new((rings[i][k], rings[i + 1][k], rings[i + 1][kn], rings[i][kn]))
            f.smooth = True
    bm_br.faces.new(rings[0]).smooth = True
    bm_br.faces.new(list(reversed(rings[-1]))).smooth = True

    # Left & Right Cast Trunnions (`цапфы`) + Rimbases (`заплечики`) at Y=0
    for sgn in (-1.0, 1.0):
        add_cyl(bm_br, to_world(sgn * 0.095, 0.0, 0.0), to_world(sgn * 0.130, 0.0, 0.0), 0.062, 0.056, segs=20)
        add_cyl(bm_br, to_world(sgn * 0.125, 0.0, 0.0), to_world(sgn * 0.215, 0.0, 0.0), 0.046, 0.046, segs=20)
        # End bevel flange
        add_cyl(bm_br, to_world(sgn * 0.212, 0.0, 0.0), to_world(sgn * 0.220, 0.0, 0.0), 0.048, 0.042, segs=20)

    # Twin Cast-Bronze Dolphin Handles (`дельфины`) arched on top of 2nd reinforce
    for sx in (-0.036, 0.036):
        d_pts = [
            to_world(sx, +0.088, 0.096),
            to_world(sx, +0.072, 0.148),
            to_world(sx, +0.015, 0.168),
            to_world(sx, -0.055, 0.165),
            to_world(sx, -0.105, 0.140),
            to_world(sx, -0.118, 0.088),
        ]
        add_tube(bm_br, d_pts, radius=0.016, n_ring=12, scale_xy=(0.95, 1.12))

    # Breech Vent Pan (`запальное гнездо`) & Brass Sight (`мушка`)
    add_cyl(bm_br, to_world(0.0, +0.36, 0.116), to_world(0.0, +0.36, 0.132), 0.022, 0.017, segs=12)
    add_cyl(bm_brass, to_world(0.0, -0.695, 0.112), to_world(0.0, -0.695, 0.136), 0.008, 0.004, segs=10)
    add_box(bm_brass, to_world(0.0, +0.432, 0.136), (0.016, 0.016, 0.016), bevel_amt=0.002)

    # Recessed Dark Cast-Iron Bore Sleeve inside muzzle
    add_cyl(bm_bore, to_world(0.0, -0.735, 0.0), to_world(0.0, -0.340, 0.0), 0.0605, 0.058, segs=28)

    o_br = link_new_mesh("Cannon_Barrel_Bronze", bm_br, mats["bronze"], uv_scale=2.2)
    o_sight = link_new_mesh("Cannon_Sights_Brass", bm_brass, mats["brass"], uv_scale=6.0)
    o_bore = link_new_mesh("Cannon_Bore_Matte", bm_bore, mats["bore"], uv_scale=2.0)
    return [o_br, o_sight, o_bore]


def build_carriage_assembly(mats):
    """Build beveled oak/olive-green trail carriage with iron fittings, brass elevating screw, handspike & bucket."""
    bm_wood = bmesh.new()
    bm_iron = bmesh.new()
    bm_brass = bmesh.new()
    bm_oak_plain = bmesh.new()

    # 1. Twin sculpted/tapered carriage cheeks (`лафетные станины`) landing cleanly at Z=0.0 at trail rear (Y=+1.35)
    # Side view profile along Y (0..7): bottom Z and top Z from front to rear trail
    cheek_profile = [
        (-0.24, 0.45, 0.72),
        (-0.06, 0.43, 0.71),
        (+0.18, 0.40, 0.67),
        (+0.48, 0.30, 0.52),
        (+0.84, 0.18, 0.35),
        (+1.18, 0.05, 0.21),
        (+1.32, 0.00, 0.16),
        (+1.43, 0.00, 0.13),
        (+1.47, 0.03, 0.12),
    ]
    for sgn in (-1.0, 1.0):
        # Cheeks converge gracefully toward trail rear: X_center = +/- 0.145 -> +/- 0.072, thickness 0.084 -> 0.068
        c_rings = []
        for idx, (py, pz0, pz1) in enumerate(cheek_profile):
            t = idx / (len(cheek_profile) - 1)
            xc = sgn * (0.148 * (1.0 - t) + 0.074 * t)
            hw = 0.042 * (1.0 - 0.18 * t)
            ring = [
                bm_wood.verts.new((xc - hw, py, pz0)),
                bm_wood.verts.new((xc + hw, py, pz0)),
                bm_wood.verts.new((xc + hw, py, pz1)),
                bm_wood.verts.new((xc - hw, py, pz1)),
            ]
            c_rings.append(ring)
        for i in range(len(c_rings) - 1):
            for c in range(4):
                cn = (c + 1) % 4
                f = bm_wood.faces.new((c_rings[i][c], c_rings[i + 1][c], c_rings[i + 1][cn], c_rings[i][cn]))
                f.smooth = False
        bm_wood.faces.new(list(reversed(c_rings[0])))
        bm_wood.faces.new(c_rings[-1])

        # Iron cheek strap + raised bolts along upper cheek & trunnion bed (`намётка`)
        for i in range(len(cheek_profile) - 1):
            t0 = i / (len(cheek_profile) - 1)
            t1 = (i + 1) / (len(cheek_profile) - 1)
            py0, _, pz0_t = cheek_profile[i]
            py1, _, pz1_t = cheek_profile[i + 1]
            xc0 = sgn * (0.148 * (1.0 - t0) + 0.074 * t0)
            xc1 = sgn * (0.148 * (1.0 - t1) + 0.074 * t1)
            p_mid = Vector(((xc0 + xc1) * 0.5, (py0 + py1) * 0.5, (pz0_t + pz1_t) * 0.5 + 0.006))
            dy, dz = py1 - py0, pz1_t - pz0_t
            ang_x = math.atan2(dz, dy)
            seg_len = math.hypot(dy, dz) + 0.01
            add_box(bm_iron, p_mid, (0.088, seg_len, 0.013), (ang_x, 0.0, 0.0), bevel_amt=0.002)
            # Bolt head on side cheek
            add_box(bm_iron, Vector((xc0 + sgn * 0.044, py0 + 0.02, (cheek_profile[i][1] + pz0_t) * 0.5)), (0.012, 0.020, 0.020), (0, 0, 0), bevel_amt=0.002)

        # Trunnion bed iron cap-square (`намётка`) over Y = -0.06, Z = 0.68
        cap_pts = []
        for k in range(9):
            a = (k / 8.0) * math.pi
            cap_pts.append(Vector((sgn * 0.148, -0.060 - math.cos(a) * 0.056, 0.680 + math.sin(a) * 0.056)))
        add_tube(bm_iron, cap_pts, radius=0.016, n_ring=8, scale_xy=(2.2, 0.55))
        add_cyl(bm_iron, Vector((sgn * 0.148, -0.118, 0.62)), Vector((sgn * 0.148, -0.118, 0.71)), 0.009, 0.009, segs=8)
        add_cyl(bm_iron, Vector((sgn * 0.148, 0.000, 0.62)), Vector((sgn * 0.148, 0.000, 0.71)), 0.009, 0.009, segs=8)

        # Trail sole iron plate resting flat on ground (Z=0.0..0.015 at Y=1.28..1.47)
        add_box(bm_iron, Vector((sgn * 0.078, 1.375, 0.008)), (0.076, 0.19, 0.016), bevel_amt=0.002)

    # 2. 3 Cross-transoms uniting left & right cheeks + trail lunette ring (`шкворневое кольцо`)
    add_box(bm_wood, Vector((0.0, -0.14, 0.56)), (0.24, 0.16, 0.14), bevel_amt=0.005)
    add_box(bm_wood, Vector((0.0, +0.48, 0.39)), (0.22, 0.16, 0.12), bevel_amt=0.005)
    add_box(bm_wood, Vector((0.0, +1.34, 0.085)), (0.14, 0.22, 0.15), bevel_amt=0.005)

    # Iron lunette towing ring protruding rearward at Y=1.48..1.58, Z=0.065
    ring_pts = [Vector((math.cos((k / 16.0) * math.pi * 2.0) * 0.052, 1.525 + math.sin((k / 16.0) * math.pi * 2.0) * 0.052, 0.065)) for k in range(17)]
    add_tube(bm_iron, ring_pts, radius=0.012, n_ring=8)

    # 3. Heavy Square Axle Tree (`ось`) + Iron Axle Arms + Forged Linchpins (`чеки`)
    add_box(bm_wood, Vector((0.0, 0.0, R_WHEEL)), (0.88, 0.125, 0.125), bevel_amt=0.006)
    add_box(bm_iron, Vector((0.0, 0.0, R_WHEEL - 0.066)), (0.86, 0.09, 0.014), bevel_amt=0.002)
    for sgn in (-1.0, 1.0):
        add_cyl(bm_iron, Vector((sgn * 0.42, 0.0, R_WHEEL)), Vector((sgn * 0.68, 0.0, R_WHEEL)), 0.044, 0.036, segs=16)
        add_box(bm_iron, Vector((sgn * 0.665, 0.0, R_WHEEL)), (0.012, 0.018, 0.115), bevel_amt=0.002)

    # 4. Brass Elevating Screw (`подъёмный винт`) + Cross Nut + 4-Spoke Handwheel (`Y=+0.48`)
    screw_x, screw_y = 0.0, 0.48
    add_cyl(bm_brass, Vector((screw_x, screw_y, 0.28)), Vector((screw_x, screw_y, 0.56)), 0.024, 0.024, segs=16)
    # Screw threads ribs
    for iz in range(9):
        zz = 0.34 + iz * 0.022
        add_cyl(bm_brass, Vector((screw_x, screw_y, zz)), Vector((screw_x, screw_y, zz + 0.010)), 0.030, 0.030, segs=16)
    # Top bolster cup under cascabel
    add_box(bm_iron, Vector((screw_x, screw_y, 0.565)), (0.11, 0.09, 0.028), bevel_amt=0.003)
    # 4-spoke brass elevating handwheel at Z = 0.30
    hw_pts = [Vector((screw_x + math.cos((k / 20.0) * math.pi * 2.0) * 0.115, screw_y + math.sin((k / 20.0) * math.pi * 2.0) * 0.115, 0.30)) for k in range(21)]
    add_tube(bm_brass, hw_pts, radius=0.011, n_ring=8)
    for spk in range(4):
        sa = (spk / 4.0) * math.pi * 2.0
        add_cyl(bm_brass, Vector((screw_x, screw_y, 0.30)), Vector((screw_x + math.cos(sa) * 0.115, screw_y + math.sin(sa) * 0.115, 0.30)), 0.009, 0.008, segs=8)

    # 5. Aiming Handspike (`правило`) angled cleanly rearward from trail socket
    add_cyl(bm_oak_plain, Vector((0.0, 1.32, 0.13)), Vector((0.0, 1.92, 0.34)), 0.024, 0.019, segs=12)
    add_cyl(bm_iron, Vector((0.0, 1.32, 0.13)), Vector((0.0, 1.44, 0.17)), 0.029, 0.028, segs=12)

    # 6. Iron-hooped Oak Water Bucket hanging beneath axle (+0.22, +0.16, 0.11..0.33)
    b_pos = Vector((0.22, 0.16, 0.12))
    add_cyl(bm_oak_plain, b_pos, b_pos + Vector((0, 0, 0.21)), 0.078, 0.095, segs=16)
    add_cyl(bm_iron, b_pos + Vector((0, 0, 0.03)), b_pos + Vector((0, 0, 0.05)), 0.083, 0.084, segs=16)
    add_cyl(bm_iron, b_pos + Vector((0, 0, 0.16)), b_pos + Vector((0, 0, 0.18)), 0.094, 0.095, segs=16)
    add_cyl(bm_iron, b_pos + Vector((0, 0, 0.21)), Vector((0.22, 0.06, 0.44)), 0.006, 0.006, segs=6)

    o_w = link_new_mesh("Cannon_Carriage_Wood", bm_wood, mats["carriage_wood"], uv_scale=3.0)
    o_i = link_new_mesh("Cannon_Carriage_Iron", bm_iron, mats["iron"], uv_scale=4.5)
    o_b = link_new_mesh("Cannon_ElevScrew_Brass", bm_brass, mats["brass"], uv_scale=6.0)
    o_oak = link_new_mesh("Cannon_Handspike_Bucket_Oak", bm_oak_plain, mats["oak_plain"], uv_scale=3.5)
    return [o_w, o_i, o_b, o_oak]


def build_ammo_chest(mats):
    """Build beveled wooden artillery ammo chest with open lid & 9 cast-iron cannonballs at (-0.56, +1.34, 0)."""
    bm_wood = bmesh.new()
    bm_iron = bmesh.new()
    bm_balls = bmesh.new()

    chest_loc = Vector((-0.56, 1.34, 0.0))
    chest_rot = Euler((0.0, 0.0, 0.24), "XYZ").to_matrix()

    def wpt(v):
        return chest_loc + chest_rot @ v

    W, D, H = 0.42, 0.28, 0.23
    wt = 0.022
    # Bottom slab & 4 bevelled side planks resting flush on Z=0
    add_box(bm_wood, Vector((0.0, 0.0, wt * 0.5)), (W, D, wt), bevel_amt=0.003)
    add_box(bm_wood, Vector((0.0, -D * 0.5 + wt * 0.5, H * 0.5)), (W, wt, H), bevel_amt=0.003)
    add_box(bm_wood, Vector((0.0, +D * 0.5 - wt * 0.5, H * 0.5)), (W, wt, H), bevel_amt=0.003)
    add_box(bm_wood, Vector((-W * 0.5 + wt * 0.5, 0.0, H * 0.5)), (wt, D - 2 * wt, H), bevel_amt=0.003)
    add_box(bm_wood, Vector((+W * 0.5 - wt * 0.5, 0.0, H * 0.5)), (wt, D - 2 * wt, H), bevel_amt=0.003)
    # Interior shelf at Z=0.14 for cannonballs
    add_box(bm_wood, Vector((0.0, 0.0, 0.125)), (W - 2 * wt, D - 2 * wt, 0.018), bevel_amt=0.002)

    # Open hinged lid angled 76 deg backward
    lid_piv = Vector((0.0, D * 0.5, H))
    lid_rot = Euler((math.radians(76), 0.0, 0.0), "XYZ").to_matrix()
    lid_center = lid_piv + lid_rot @ Vector((0.0, -D * 0.5, 0.014))
    add_box(bm_wood, lid_center, (W + 0.012, D + 0.012, 0.026), (math.radians(76), 0.0, 0.0), bevel_amt=0.004)

    # Iron corner straps, hinges & side carrying handles
    for sx in (-W * 0.5, W * 0.5):
        for sy in (-D * 0.5, D * 0.5):
            add_box(bm_iron, Vector((sx * 0.99, sy * 0.99, H * 0.5)), (0.028, 0.028, H + 0.004), bevel_amt=0.002)
        h_pts = [Vector((sx * 1.02, -0.05, H * 0.55)), Vector((sx * 1.09, -0.04, H * 0.48)), Vector((sx * 1.09, 0.04, H * 0.48)), Vector((sx * 1.02, 0.05, H * 0.55))]
        add_tube(bm_iron, h_pts, radius=0.007, n_ring=8)
    # Front iron lock hasp
    add_box(bm_iron, Vector((0.0, -D * 0.5 - 0.004, H * 0.72)), (0.042, 0.014, 0.068), bevel_amt=0.002)

    # 9 Cast-iron spherical 1/2-pood cannonballs inside chest (`r = 0.044`)
    for ix in (-1, 0, 1):
        for iy in (-1, 0, 1):
            res = bmesh.ops.create_icosphere(bm_balls, subdivisions=2, radius=0.044, matrix=Matrix.Translation((ix * 0.105, iy * 0.072, 0.175)))
            for v in res["verts"]:
                for f in v.link_faces:
                    f.smooth = True

    for bm_cur in (bm_wood, bm_iron, bm_balls):
        bmesh.ops.transform(bm_cur, matrix=Matrix.Translation(chest_loc) @ chest_rot.to_4x4(), verts=bm_cur.verts)

    o_cw = link_new_mesh("AmmoChest_Wood", bm_wood, mats["carriage_wood"], uv_scale=3.4)
    o_ci = link_new_mesh("AmmoChest_Iron", bm_iron, mats["iron"], uv_scale=4.5)
    o_cb = link_new_mesh("AmmoChest_Cannonballs", bm_balls, mats["iron"], uv_scale=4.0)
    return [o_cw, o_ci, o_cb]


def build_standing_crewman(prefix, faction, role_idx, world_pos, rot_z_rad, mats):
    """
    Build anatomically realistic standing gunner from CC0 `Realistic_Male_Base` (`Z = 0..1.73`).
    `role_idx == 1`: Loader (holding wooden rammer/sponge `банник`)
    `role_idx == 2`: Aiming Bombardier (holding linstock `пальник` + reaching toward trail)
    """
    with bpy.data.libraries.load(HUMAN_BLEND, link=False) as (data_from, data_to):
        data_to.objects = [
            "GEO-body_male_realistic",
            "GEO-body_male_realistic.eye.L",
            "GEO-body_male_realistic.eye.R",
        ]
    body, eye_l, eye_r = None, None, None
    for ob in data_to.objects:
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

    # Tight anatomical fist/finger curl + inward finger gather so fingers grip rammer & linstock naturally
    for v in body.data.vertices:
        lx = v.co.x / scale_h
        lz = (v.co.z - base_offset.z) / scale_h
        if abs(lx) > 0.388 and lz < 0.80:
            t_f = min(1.0, (abs(lx) - 0.388) / 0.115)
            v.co.y = v.co.y * (1.0 - t_f * 0.55) + 0.068 * t_f
            v.co.z += t_f * 0.052
            v.co.x += math.copysign(t_f * 0.052, -v.co.x)

    # Vertex tags for garment shell extraction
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

    arm_data = bpy.data.armatures.new(f"{prefix}_PoseRig_Data")
    rig = bpy.data.objects.new(f"{prefix}_PoseRig", arm_data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(bname, head_pt, tail_pt, parent=None, connect=False):
        b = eb.new(bname)
        b.head = head_pt
        b.tail = tail_pt
        if parent:
            b.parent = parent
            b.use_connect = connect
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

    if role_idx == 1:
        # Gunner #1 (Loader): Braced athletic wide stance, holding long rammer diagonally across chest/body!
        # Left leg slight step forward, Right leg braced back
        pb["Thigh.L"].rotation_mode = "XYZ"
        pb["Thigh.L"].rotation_euler = Euler((math.radians(-14), math.radians(4), math.radians(-8)), "XYZ")
        pb["Shin.L"].rotation_mode = "XYZ"
        pb["Shin.L"].rotation_euler = Euler((math.radians(16), 0.0, 0.0), "XYZ")
        pb["Foot.L"].rotation_mode = "XYZ"
        pb["Foot.L"].rotation_euler = Euler((math.radians(-2), 0.0, 0.0), "XYZ")

        pb["Thigh.R"].rotation_mode = "XYZ"
        pb["Thigh.R"].rotation_euler = Euler((math.radians(8), math.radians(-5), math.radians(10)), "XYZ")
        pb["Shin.R"].rotation_mode = "XYZ"
        pb["Shin.R"].rotation_euler = Euler((math.radians(6), 0.0, 0.0), "XYZ")
        pb["Foot.R"].rotation_mode = "XYZ"
        pb["Foot.R"].rotation_euler = Euler((math.radians(-14), 0.0, 0.0), "XYZ")

        pb["Spine"].rotation_mode = "XYZ"
        pb["Spine"].rotation_euler = Euler((math.radians(4), 0.0, math.radians(-4)), "XYZ")
        pb["Chest"].rotation_mode = "XYZ"
        pb["Chest"].rotation_euler = Euler((math.radians(2), 0.0, math.radians(-5)), "XYZ")
        pb["Head"].rotation_mode = "XYZ"
        pb["Head"].rotation_euler = Euler((math.radians(-2), 0.0, math.radians(14)), "XYZ")

        # Left hand holds upper rammer comfortably across torso; Right hand grips lower shaft cleanly
        arm_pose = {
            "L": ((-14, 10, -24), (-74, -10, 14), (-6, 18, 0)),
            "R": ((-8, -8, 18), (-56, 12, -22), (-10, -18, 0)),
        }
    else:
        # Gunner #2 (Aiming Bombardier): Braced stance beside trail, Left arm relaxed by side/hip, Right holds linstock!
        pb["Thigh.L"].rotation_mode = "XYZ"
        pb["Thigh.L"].rotation_euler = Euler((math.radians(-10), math.radians(5), math.radians(-7)), "XYZ")
        pb["Shin.L"].rotation_mode = "XYZ"
        pb["Shin.L"].rotation_euler = Euler((math.radians(12), 0.0, 0.0), "XYZ")
        pb["Foot.L"].rotation_mode = "XYZ"
        pb["Foot.L"].rotation_euler = Euler((math.radians(-2), 0.0, 0.0), "XYZ")

        pb["Thigh.R"].rotation_mode = "XYZ"
        pb["Thigh.R"].rotation_euler = Euler((math.radians(6), math.radians(-4), math.radians(9)), "XYZ")
        pb["Shin.R"].rotation_mode = "XYZ"
        pb["Shin.R"].rotation_euler = Euler((math.radians(6), 0.0, 0.0), "XYZ")
        pb["Foot.R"].rotation_mode = "XYZ"
        pb["Foot.R"].rotation_euler = Euler((math.radians(-12), 0.0, 0.0), "XYZ")

        pb["Spine"].rotation_mode = "XYZ"
        pb["Spine"].rotation_euler = Euler((math.radians(5), 0.0, math.radians(4)), "XYZ")
        pb["Chest"].rotation_mode = "XYZ"
        pb["Chest"].rotation_euler = Euler((math.radians(3), 0.0, math.radians(5)), "XYZ")
        pb["Head"].rotation_mode = "XYZ"
        pb["Head"].rotation_euler = Euler((math.radians(-3), 0.0, math.radians(-16)), "XYZ")

        arm_pose = {
            "L": ((4, 4, -8), (-22, -4, 6), (0, 6, 0)),
            "R": ((-24, -10, 14), (-66, 8, -16), (-12, -16, 0)),
        }

    for side_key, eulers in arm_pose.items():
        for bpart, degs in zip(["UpperArm", "Forearm", "Hand"], eulers):
            bn = f"{bpart}.{side_key}"
            pb[bn].rotation_mode = "XYZ"
            pb[bn].rotation_euler = Euler(tuple(math.radians(d) for d in degs), "XYZ")

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    for ob_ref, name in [(body, f"{prefix}_Body"), (eye_l, f"{prefix}_Eye_L"), (eye_r, f"{prefix}_Eye_R")]:
        eval_ob = ob_ref.evaluated_get(dg)
        baked_me = bpy.data.meshes.new_from_object(eval_ob)
        ob_ref.modifiers.clear()
        ob_ref.parent = None
        ob_ref.data = baked_me
        ob_ref.matrix_world = Matrix.Identity(4)
        ob_ref.name = name
    bpy.data.objects.remove(rig, do_unlink=True)
    bpy.data.armatures.remove(arm_data)

    # Plant lowest boot sole at exact Z = 0.0 in local space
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

    hand_r_pts = [me_b.vertices[i].co.copy() for i in s_hand_r]
    hand_l_pts = [me_b.vertices[i].co.copy() for i in s_hand_l]
    hand_r_pos = sum(hand_r_pts, Vector()) / max(1, len(hand_r_pts))
    hand_l_pos = sum(hand_l_pts, Vector()) / max(1, len(hand_l_pts))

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

    # Eyeballs UV + Mat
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

    # Face UV + Skin Material
    face_mat = mats["g1_face" if role_idx == 1 else "g2_face"]
    skin_mat = mats["skin_murid"] if faction == "imamat" else mats["skin_imp"]
    body.data.materials.clear()
    body.data.materials.append(face_mat)
    body.data.materials.append(skin_mat)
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

    def extract_offset_shell(src_vset, name, mat, offset_mm=0.012, solidify_mm=0.0, uv_scale=5.0, close_solid=False):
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

    crew_objs = [body, eye_l, eye_r]
    trouser_mat = mats["g1_trousers"] if faction == "imamat" else mats["imp_trousers"]
    coat_mat = (mats["g1_coat"] if role_idx == 1 else mats["g2_coat"]) if faction == "imamat" else mats["imp_uniform"]

    trousers = extract_offset_shell(s_trousers, f"{prefix}_Trousers", trouser_mat, offset_mm=0.008, solidify_mm=0.004, uv_scale=5.2)
    boots = extract_offset_shell(s_boots, f"{prefix}_Boots", mats["black_leather"], offset_mm=0.022, solidify_mm=0.008, uv_scale=5.2, close_solid=True)
    # Smooth toe clefts & sculpt proper thick rounded leather boot toe-caps + heels on both feet
    bpy.context.view_layer.objects.active = boots
    vg_f = boots.vertex_groups.new(name="FOOT_SM")
    vg_f.add([v.index for v in boots.data.vertices if v.co.z < 0.16], 1.0, "REPLACE")
    sm_bt = boots.modifiers.new("SmoothFoot", "SMOOTH")
    sm_bt.factor = 0.85
    sm_bt.iterations = 24
    sm_bt.vertex_group = "FOOT_SM"
    bpy.ops.object.modifier_apply(modifier=sm_bt.name)
    boots.vertex_groups.clear()

    # Add sculpted solid leather toe-boxes + heels cleanly around both feet so toes never poke through
    bm_bc = bmesh.new()
    for sx_foot in (-1.0, 1.0):
        f_verts = [v.co for v in boots.data.vertices if v.co.z < 0.095 and (v.co.x < 0.0 if sx_foot < 0 else v.co.x >= 0.0)]
        if f_verts:
            f_min_y = min(c.y for c in f_verts)
            f_max_y = max(c.y for c in f_verts)
            f_cx = sum(c.x for c in f_verts) / len(f_verts)
            f_cz = 0.042
            # Smooth rounded leather vamp + flat boot sole
            add_cyl(bm_bc, Vector((f_cx, f_max_y - 0.03, f_cz + 0.015)), Vector((f_cx, f_min_y - 0.006, f_cz - 0.006)), 0.056, 0.044, segs=16)
            add_box(bm_bc, Vector((f_cx, (f_min_y + f_max_y) * 0.5 - 0.004, 0.012)), (0.104, (f_max_y - f_min_y) + 0.024, 0.024), bevel_amt=0.005)
    crew_objs.append(link_new_mesh(f"{prefix}_BootCaps", bm_bc, mats["black_leather"], uv_scale=5.2))

    coat_upper = extract_offset_shell(s_coat, f"{prefix}_CoatUpper", coat_mat, offset_mm=0.017, solidify_mm=0.008, uv_scale=6.4)
    crew_objs.extend([trousers, boots, coat_upper])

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

    # Wrist cuffs on both arms
    arm_pts_r = [me_b.vertices[vi].co.copy() for vi in s_arms if me_b.vertices[vi].co.x < -0.10]
    wrist_r_c = sum(sorted(arm_pts_r, key=lambda c: (c - hand_r_pos).length)[:12], Vector()) / 12.0
    arm_pts_l = [me_b.vertices[vi].co.copy() for vi in s_arms if me_b.vertices[vi].co.x > 0.10]
    wrist_l_c = sum(sorted(arm_pts_l, key=lambda c: (c - hand_l_pos).length)[:12], Vector()) / 12.0

    # Coat Skirt (`полы черкески` for Murids, `мундирные полы/фалды` for Imperial)
    bm_sk = bmesh.new()
    uv_sk = bm_sk.loops.layers.uv.new("UVMap")
    nz_sk, na_sk = 10, 26
    z_top_sk = 0.90
    sk_len = 0.48 if faction == "imamat" else 0.24
    sk_grid = []
    for iz in range(nz_sk + 1):
        tz = iz / nz_sk
        z = z_top_sk - tz * sk_len
        row = []
        for ia in range(na_sk + 1):
            ta = ia / na_sk
            ang = math.radians(14.0 + ta * 332.0)
            sx, sy = math.sin(ang), -math.cos(ang)
            rx = 0.194 + tz * (0.155 if faction == "imamat" else 0.088)
            ry = 0.152 + tz * (0.135 if faction == "imamat" else 0.075)
            fold = 0.014 * (tz ** 0.8) * math.sin(ta * math.pi * 10.0)
            px = sx * (rx + fold)
            py = -0.012 + sy * (ry + fold)
            if faction == "imamat" and tz > 0.25 and abs(px) < 0.20:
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
    crew_objs.append(sk_obj)

    if faction == "imamat":
        # A. Beshmet Standing Collar + Front Shoulder Yoke + V-Neck (tucked cleanly inside coat on back!)
        besh_mat = mats["g1_beshmet" if role_idx == 1 else "g2_beshmet"]
        bm_col = bmesh.new()
        c_rings = []
        for iz, (zz, rr) in enumerate([(1.35, 0.092), (1.39, 0.078), (1.43, 0.070), (1.47, 0.068)]):
            row_v = []
            for k in range(20):
                a_c = (k / 20.0) * math.pi * 2.0
                # Clamp back side (+Y) tighter so collar never pokes through back of cherkesska
                ry_m = rr * (0.72 if math.sin(a_c) > 0 and iz == 0 else 1.08)
                row_v.append(bm_col.verts.new((math.cos(a_c) * rr, -0.032 + math.sin(a_c) * ry_m, zz)))
            c_rings.append(row_v)
        for ir in range(len(c_rings) - 1):
            for k in range(20):
                kn = (k + 1) % 20
                bm_col.faces.new((c_rings[ir][k], c_rings[ir][kn], c_rings[ir + 1][kn], c_rings[ir + 1][k])).smooth = True
        v_rows = [
            [chest_pt(-0.055, 1.38, 0.005), chest_pt(0.0, 1.38, 0.005), chest_pt(0.055, 1.38, 0.005)],
            [chest_pt(-0.038, 1.28, 0.005), chest_pt(0.0, 1.28, 0.005), chest_pt(0.038, 1.28, 0.005)],
            [chest_pt(-0.014, 1.17, 0.005), chest_pt(0.0, 1.17, 0.005), chest_pt(0.014, 1.17, 0.005)],
        ]
        vr = [[bm_col.verts.new(p_i) for p_i in row] for row in v_rows]
        for r in range(2):
            for c in range(2):
                bm_col.faces.new((vr[r][c], vr[r][c + 1], vr[r + 1][c + 1], vr[r + 1][c])).smooth = True
        col_o = link_new_mesh(f"{prefix}_Beshmet", bm_col, besh_mat, uv_scale=4.5)
        sol_c = col_o.modifiers.new("Solidify", "SOLIDIFY")
        sol_c.thickness = 0.009
        bpy.context.view_layer.objects.active = col_o
        bpy.ops.object.modifier_apply(modifier=sol_c.name)
        crew_objs.append(col_o)

        # B. 14 Kubachi Silver Gazyrs (7 per side) + Cloth Pockets
        bm_gz = bmesh.new()
        bm_pk = bmesh.new()
        for side_sgn in (-1.0, 1.0):
            for idx in range(7):
                t = idx / 6.0
                gx = side_sgn * (0.058 + t * 0.105)
                gz = 1.21 + t * 0.036
                pos = chest_pt(gx, gz, 0.009)
                rot_m = Matrix.Translation(pos + Vector((0, 0, 0.014))) @ Euler((math.radians(8), math.radians(side_sgn * -12), 0.0)).to_matrix().to_4x4()
                bmesh.ops.create_cone(bm_gz, cap_ends=True, cap_tris=False, segments=10, radius1=0.0052, radius2=0.0056, depth=0.070, matrix=rot_m)
                rot_p = Matrix.Translation(pos + Vector((0, 0.002, 0.002))) @ Euler((math.radians(8), math.radians(side_sgn * -12), 0.0)).to_matrix().to_4x4()
                bmesh.ops.create_cone(bm_pk, cap_ends=True, cap_tris=False, segments=10, radius1=0.0074, radius2=0.0074, depth=0.048, matrix=rot_p)
        crew_objs.append(link_new_mesh(f"{prefix}_Gazyrs", bm_gz, mats["kubachi"], uv_scale=10.0))
        crew_objs.append(link_new_mesh(f"{prefix}_GazyrPockets", bm_pk, coat_mat, uv_scale=6.2))

        # C. Waist Belt + Caucasus Kinzhal Dagger at front-left waist
        bm_blt = bmesh.new()
        b_pts = [Vector((math.sin((k / 20.0) * math.pi * 2.0) * 0.168, -0.015 - math.cos((k / 20.0) * math.pi * 2.0) * 0.132, 0.96)) for k in range(21)]
        add_tube(bm_blt, b_pts, radius=0.015, n_ring=8, scale_xy=(0.55, 1.5))
        crew_objs.append(link_new_mesh(f"{prefix}_Belt", bm_blt, mats["black_leather"], uv_scale=4.0))

        bm_kz = bmesh.new()
        k_top = Vector((0.02, -0.155, 0.99))
        k_bot = Vector((0.12, -0.175, 0.63))
        add_cyl(bm_kz, k_bot, k_top, 0.012, 0.022, segs=10)
        add_cyl(bm_kz, k_top, k_top + Vector((-0.022, -0.005, 0.11)), 0.016, 0.011, segs=10)
        crew_objs.append(link_new_mesh(f"{prefix}_Kinzhal", bm_kz, mats["kubachi"], uv_scale=6.0))

        # D. Tall Domed Shaggy Karakul Papakha
        pp_mat = mats["g1_papakha" if role_idx == 1 else "g2_papakha"]
        pp_c = eye_center + Vector((0.0, 0.088, 0.042))
        bm_pp = bmesh.new()
        nz_p, na_p = 10, 28
        pgrid = []
        for iz in range(nz_p + 1):
            tz = iz / nz_p
            dome = -0.022 * max(0.0, (tz - 0.72) / 0.28) ** 2
            r_p = 0.106 + 0.016 * math.sin(tz * math.pi * 0.75) + dome
            z_p = -0.028 + tz * 0.22
            row = []
            for ia in range(na_p + 1):
                a = (ia / na_p) * math.pi * 2.0
                tuft = 0.010 * math.sin(a * 7.0 + tz * 9.0) + 0.006 * math.cos(a * 13.0 - tz * 6.0)
                row.append(bm_pp.verts.new(pp_c + Vector((math.cos(a) * (r_p + tuft), math.sin(a) * (r_p * 1.12 + tuft), z_p))))
            pgrid.append(row)
        for iz in range(nz_p):
            for ia in range(na_p):
                bm_pp.faces.new((pgrid[iz][ia], pgrid[iz][ia + 1], pgrid[iz + 1][ia + 1], pgrid[iz + 1][ia])).smooth = True
        t_cap = bm_pp.verts.new(pp_c + Vector((0, 0, 0.194)))
        for ia in range(na_p):
            bm_pp.faces.new((pgrid[-1][ia], pgrid[-1][ia + 1], t_cap)).smooth = True
        crew_objs.append(link_new_mesh(f"{prefix}_Papakha", bm_pp, pp_mat, uv_scale=6.0))

        # E. Volumetric Wavy-Curly Temple-to-Temple Beard + Mustache + Eyebrows + Alpha Cards
        b_vol_mat = mats["g1_beard_vol" if role_idx == 1 else "g2_beard_vol"]
        b_card_mat = mats["g1_beard_cards" if role_idx == 1 else "g2_beard_cards"]
        mouth_z = nose_tip.z - 0.026
        jaw_y = nose_tip.y + 0.036
        d_list = [0.120, 0.114, 0.098, 0.076, 0.050] if role_idx == 1 else [0.098, 0.094, 0.084, 0.068, 0.048]
        bulge_base = 0.020 if role_idx == 1 else 0.016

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
                n_sn = Vector((0, -1, 0))
                hw = 0.0
                if v < 0.60:
                    psn, n_sn = snap_head(p_raw, 0.0)
                    hw = 1.0 - (v / 0.60) ** 1.5
                    p_sp = p_raw.lerp(psn, hw)
                else:
                    p_sp = p_raw
                rd = Vector((p_sp.x - eye_center.x, min(-0.004, p_sp.y - pivot_y), 0.0))
                rd = rd.normalized() if rd.length > 1e-4 else Vector((0, -1, 0))
                od = rd.lerp(Vector((n_sn.x, n_sn.y, n_sn.z * 0.25)), 0.55 * hw).normalized()
                bulge = (bulge_base * (1.0 - 0.35 * sa) + 0.004) * math.sin(min(1.0, v * 1.15) * math.pi * 0.72 + 0.06)
                if v == 0.0:
                    bulge = -0.001
                curl = math.sin(min(1.0, v * 1.05) * math.pi) * (0.003 * math.sin(s * 14.0 + v * 9.0) + 0.0025 * math.cos(v * 20.0 + s * 11.0))
                pf = p_sp + od * (bulge + curl)
                pb_v = pf - od * max(0.004, max(0.003, bulge) * 0.85 + 0.005 * math.sin(v * math.pi))
                col_f.append(pf)
                col_b.append(pb_v)
            fg.append(col_f)
            bg_l.append(col_b)
        vf = [[bm_bv.verts.new(p_v) for p_v in col] for col in fg]
        vb = [[bm_bv.verts.new(p_v) for p_v in col] for col in bg_l]
        for iu in range(nu_bv):
            u0, u1 = (iu / nu_bv) * 1.45, ((iu + 1) / nu_bv) * 1.45
            for iv in range(nv_bv):
                v0, v1 = 1.0 - (iv / nv_bv) * 1.15, 1.0 - ((iv + 1) / nv_bv) * 1.15
                f1 = bm_bv.faces.new((vf[iu][iv], vf[iu + 1][iv], vf[iu + 1][iv + 1], vf[iu][iv + 1]))
                f2 = bm_bv.faces.new((vb[iu + 1][iv], vb[iu][iv], vb[iu][iv + 1], vb[iu + 1][iv + 1]))
                for f_q, coords in [(f1, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]), (f2, [(u1, v0), (u0, v0), (u0, v1), (u1, v1)])]:
                    f_q.smooth = True
                    for lp, uv_c in zip(f_q.loops, coords):
                        lp[uv_bv].uv = uv_c
        crew_objs.append(link_new_mesh(f"{prefix}_BeardVol", bm_bv, b_vol_mat, uv_scale=None))

        # Beard lower alpha fringe cards
        bm_cd = bmesh.new()
        uv_cd = bm_cd.loops.layers.uv.new("UVMap")
        for iu in range(18):
            idx0 = min(nu_bv - 2, iu * 2)
            idx1 = min(nu_bv, idx0 + 2)
            a0 = fg[idx0][-3]
            a1 = fg[idx1][-3]
            b0 = fg[idx0][-1] + Vector((0, -0.002, -0.018))
            b1 = fg[idx1][-1] + Vector((0, -0.002, -0.018))
            f_c = bm_cd.faces.new((bm_cd.verts.new(a0), bm_cd.verts.new(a1), bm_cd.verts.new(b1), bm_cd.verts.new(b0)))
            for lp, uv_c in zip(f_c.loops, [(0.0, 1.0), (1.0, 1.0), (1.0, 0.0), (0.0, 0.0)]):
                lp[uv_cd].uv = uv_c
        crew_objs.append(link_new_mesh(f"{prefix}_BeardCards", bm_cd, b_card_mat, uv_scale=None, smooth=False))

    else:
        # 1845 RUSSIAN SEPARATE CAUCASUS CORPS ARTILLERY UNIFORM!
        # A. Smooth Shoulder Yoke + Black Standing Collar with Scarlet Piping + Shoulder Straps (`погоны`) + Brass Buttons
        bm_yoke = bmesh.new()
        y_rings = [
            [bm_yoke.verts.new((math.cos((k / 22.0) * math.pi * 2.0) * 0.125, -0.030 + math.sin((k / 22.0) * math.pi * 2.0) * (0.095 if math.sin((k / 22.0) * math.pi * 2.0) > 0 else 0.115), 1.33)) for k in range(22)],
            [bm_yoke.verts.new((math.cos((k / 22.0) * math.pi * 2.0) * 0.088, -0.028 + math.sin((k / 22.0) * math.pi * 2.0) * (0.085 if math.sin((k / 22.0) * math.pi * 2.0) > 0 else 0.100), 1.38)) for k in range(22)],
        ]
        for k in range(22):
            kn = (k + 1) % 22
            bm_yoke.faces.new((y_rings[0][k], y_rings[0][kn], y_rings[1][kn], y_rings[1][k])).smooth = True
        y_obj = link_new_mesh(f"{prefix}_CoatYoke", bm_yoke, mats["imp_uniform"], uv_scale=6.4)
        sol_y = y_obj.modifiers.new("Solidify", "SOLIDIFY")
        sol_y.thickness = 0.010
        bpy.context.view_layer.objects.active = y_obj
        bpy.ops.object.modifier_apply(modifier=sol_y.name)
        crew_objs.append(y_obj)

        bm_col = bmesh.new()
        c_rings = []
        for zz, rr in [(1.36, 0.088), (1.41, 0.075), (1.46, 0.070)]:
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
        crew_objs.append(col_o)

        bm_red = bmesh.new()
        # Collar top red piping ring + wrist cuffs red rings + shoulder straps (`погоны`)
        add_tube(bm_red, [Vector((math.cos((k / 20.0) * math.pi * 2.0) * 0.072, -0.025 + math.sin((k / 20.0) * math.pi * 2.0) * 0.080, 1.462)) for k in range(21)], radius=0.005, n_ring=6)
        for wc, hp in [(wrist_r_c, hand_r_pos), (wrist_l_c, hand_l_pos)]:
            wd = (hp - wc).normalized()
            b1 = wd.cross(Vector((0, 0, 1))).normalized()
            b2 = wd.cross(b1).normalized()
            add_tube(bm_red, [wc + (b1 * math.cos((k / 14.0) * math.pi * 2.0) + b2 * math.sin((k / 14.0) * math.pi * 2.0)) * 0.044 for k in range(15)], radius=0.006, n_ring=6)
        for sx in (-1.0, 1.0):
            add_tube(bm_red, [chest_pt(sx * 0.08, 1.40, 0.010), Vector((sx * 0.145, -0.015, 1.385)), Vector((sx * 0.195, -0.005, 1.35))], radius=0.016, n_ring=8, scale_xy=(1.55, 0.35))
        crew_objs.append(link_new_mesh(f"{prefix}_RedPiping", bm_red, mats["imp_red_trim"], uv_scale=6.0))

        # 2x7 Brass Uniform Buttons
        bm_btn = bmesh.new()
        for sx in (-0.042, 0.042):
            for ib in range(7):
                bp = chest_pt(sx, 1.35 - ib * 0.056, 0.007)
                res = bmesh.ops.create_icosphere(bm_btn, subdivisions=1, radius=0.0075, matrix=Matrix.Translation(bp))
                for v in res["verts"]:
                    for f in v.link_faces:
                        f.smooth = True
        crew_objs.append(link_new_mesh(f"{prefix}_BrassButtons", bm_btn, mats["brass"], uv_scale=10.0))

        # B. Seamless Over-Shoulder Crossed Chest Belts (`перевязи`) + Waist Belt + Brass Belt Plate + Cartridge Pouch + Hanger (`тесак`)
        belt_mat = mats["white_leather"] if role_idx == 1 else mats["black_leather"]
        bm_xb = bmesh.new()
        for s_lr in (-1.0, 1.0):
            sh_x = s_lr * -0.105
            loop_pts = (
                [chest_pt(s_lr * (-0.105 + t * 0.245), 1.37 - t * 0.40, 0.015) for t in (1.0, 0.72, 0.45, 0.18, 0.0)]
                + [Vector((sh_x, -0.10, 1.43)), Vector((sh_x, -0.01, 1.455)), Vector((sh_x, +0.08, 1.43))]
                + [back_pt(s_lr * (-0.105 + t * 0.245), 1.37 - t * 0.40, 0.017) for t in (0.0, 0.22, 0.50, 0.78, 1.0)]
            )
            add_tube(bm_xb, loop_pts, radius=0.017, n_ring=8, scale_xy=(1.55, 0.30))
        add_tube(bm_xb, [Vector((math.sin((k / 20.0) * math.pi * 2.0) * 0.180, -0.015 - math.cos((k / 20.0) * math.pi * 2.0) * 0.142, 0.96)) for k in range(21)], radius=0.016, n_ring=8, scale_xy=(0.55, 1.6))
        crew_objs.append(link_new_mesh(f"{prefix}_CrossBelts", bm_xb, belt_mat, uv_scale=4.5))

        bm_pouch = bmesh.new()
        add_box(bm_pouch, Vector((-0.14, 0.12, 0.89)), (0.14, 0.06, 0.11), (0.0, 0.0, -0.3), bevel_amt=0.008)
        crew_objs.append(link_new_mesh(f"{prefix}_CartridgePouch", bm_pouch, mats["black_leather"], uv_scale=4.5))

        bm_bpl = bmesh.new()
        add_box(bm_bpl, chest_pt(0.0, 1.18, 0.015), (0.048, 0.014, 0.056), bevel_amt=0.003)
        add_cyl(bm_bpl, Vector((0.16, 0.02, 0.94)), Vector((0.18, 0.12, 0.44)), 0.018, 0.012, segs=8)  # brass hanger scabbard tip
        crew_objs.append(link_new_mesh(f"{prefix}_BeltPlate_Tesak", bm_bpl, mats["brass"], uv_scale=8.0))

        # C. Headgear + Imperial Hair & Bombardier Moustache!
        hc_center = eye_center + Vector((0.0, 0.088, 0.042))
        if role_idx == 1:
            # 1844 Artillery Shako (`кивер`) on Loader
            bm_sh = bmesh.new()
            sh_prof = [(-0.024, 0.104), (0.02, 0.100), (0.10, 0.092), (0.175, 0.105), (0.185, 0.108), (0.175, 0.088)]
            srings = []
            for zs, rs in sh_prof:
                srings.append([bm_sh.verts.new(hc_center + Vector((math.cos((k / 24.0) * math.pi * 2.0) * rs, math.sin((k / 24.0) * math.pi * 2.0) * (rs * 1.12), zs))) for k in range(24)])
            for i in range(len(srings) - 1):
                for k in range(24):
                    kn = (k + 1) % 24
                    bm_sh.faces.new((srings[i][k], srings[i + 1][k], srings[i + 1][kn], srings[i][kn])).smooth = True
            bm_sh.faces.new(srings[-1]).smooth = True
            # Pompom sphere on top front + black leather visor over eyes
            res_p = bmesh.ops.create_icosphere(bm_sh, subdivisions=2, radius=0.028, matrix=Matrix.Translation(hc_center + Vector((0.0, -0.095, 0.205))))
            for v in res_p["verts"]:
                for f in v.link_faces:
                    f.smooth = True
            crew_objs.append(link_new_mesh(f"{prefix}_Shako", bm_sh, mats["imp_shako"], uv_scale=5.0))

            bm_vis = bmesh.new()
            v_pts = []
            for k in range(11):
                a = math.radians(-68 + k * 13.6)
                v_pts.append(hc_center + Vector((math.sin(a) * 0.104, -math.cos(a) * 0.118, -0.022)))
            for idx_v in range(len(v_pts) - 1):
                p0, p1 = v_pts[idx_v], v_pts[idx_v + 1]
                o0 = p0 + Vector((p0.x * 0.25, -0.042, -0.024))
                o1 = p1 + Vector((p1.x * 0.25, -0.042, -0.024))
                bm_vis.faces.new((bm_vis.verts.new(p0), bm_vis.verts.new(p1), bm_vis.verts.new(o1), bm_vis.verts.new(o0))).smooth = True
            vis_o = link_new_mesh(f"{prefix}_ShakoVisor", bm_vis, mats["black_leather"], uv_scale=6.0)
            sol_v = vis_o.modifiers.new("Solidify", "SOLIDIFY")
            sol_v.thickness = 0.005
            bpy.context.view_layer.objects.active = vis_o
            bpy.ops.object.modifier_apply(modifier=sol_v.name)
            crew_objs.append(vis_o)

            # Brass Shako Badge (crossed cannons + grenade) + Chinscales
            bm_bg = bmesh.new()
            bg_c = hc_center + Vector((0.0, -0.114, 0.082))
            add_cyl(bm_bg, bg_c + Vector((-0.045, 0.006, -0.022)), bg_c + Vector((0.045, 0.006, 0.022)), 0.006, 0.006, segs=8)
            add_cyl(bm_bg, bg_c + Vector((0.045, 0.006, -0.022)), bg_c + Vector((-0.045, 0.006, 0.022)), 0.006, 0.006, segs=8)
            bmesh.ops.create_icosphere(bm_bg, subdivisions=1, radius=0.016, matrix=Matrix.Translation(bg_c + Vector((0.0, -0.003, 0.028))))
            crew_objs.append(link_new_mesh(f"{prefix}_ShakoBadge", bm_bg, mats["brass"], uv_scale=10.0))
        else:
            # 1845 Peaked Forage Cap (`фуражка`) on Bombardier
            bm_fc = bmesh.new()
            fc_prof = [(-0.022, 0.102), (0.025, 0.098), (0.068, 0.128), (0.088, 0.125), (0.096, 0.005)]
            frings = []
            for zf, rf in fc_prof:
                frings.append([bm_fc.verts.new(hc_center + Vector((math.cos((k / 24.0) * math.pi * 2.0) * rf, math.sin((k / 24.0) * math.pi * 2.0) * (rf * 1.12), zf))) for k in range(24)])
            for i in range(len(frings) - 1):
                for k in range(24):
                    kn = (k + 1) % 24
                    bm_fc.faces.new((frings[i][k], frings[i + 1][k], frings[i + 1][kn], frings[i][kn])).smooth = True
            bm_fc.faces.new(frings[-1]).smooth = True
            crew_objs.append(link_new_mesh(f"{prefix}_ForageCap", bm_fc, mats["imp_uniform"], uv_scale=5.0))

            bm_fcr = bmesh.new()
            add_tube(bm_fcr, [hc_center + Vector((math.cos((k / 24.0) * math.pi * 2.0) * 0.127, math.sin((k / 24.0) * math.pi * 2.0) * 0.142, 0.072)) for k in range(25)], radius=0.005, n_ring=6)
            crew_objs.append(link_new_mesh(f"{prefix}_ForageCapPiping", bm_fcr, mats["imp_red_trim"], uv_scale=8.0))

            bm_vis = bmesh.new()
            v_pts = [hc_center + Vector((math.sin(math.radians(-68 + k * 13.6)) * 0.102, -math.cos(math.radians(-68 + k * 13.6)) * 0.115, -0.020)) for k in range(11)]
            for idx_v in range(len(v_pts) - 1):
                p0, p1 = v_pts[idx_v], v_pts[idx_v + 1]
                o0 = p0 + Vector((p0.x * 0.25, -0.044, -0.022))
                o1 = p1 + Vector((p1.x * 0.25, -0.044, -0.022))
                bm_vis.faces.new((bm_vis.verts.new(p0), bm_vis.verts.new(p1), bm_vis.verts.new(o1), bm_vis.verts.new(o0))).smooth = True
            vis_o = link_new_mesh(f"{prefix}_ForageVisor", bm_vis, mats["black_leather"], uv_scale=6.0)
            sol_v = vis_o.modifiers.new("Solidify", "SOLIDIFY")
            sol_v.thickness = 0.005
            bpy.context.view_layer.objects.active = vis_o
            bpy.ops.object.modifier_apply(modifier=sol_v.name)
            crew_objs.append(vis_o)

            # Thick Sculpted 3D Chestnut Bombardier Moustache
            bm_ms = bmesh.new()
            mouth_z = nose_tip.z - 0.022
            ms_pts = []
            for k in range(17):
                s = -1.0 + 2.0 * (k / 16.0)
                sa = abs(s)
                sx = -1.0 if s < 0 else 1.0
                ms_pts.append(Vector((eye_center.x + sx * 0.056 * (sa ** 0.9), nose_tip.y + 0.008 + sa * 0.022, mouth_z + 0.012 - 0.018 * (sa ** 1.6))))
            add_tube(bm_ms, ms_pts, radius=0.007, n_ring=8)
            crew_objs.append(link_new_mesh(f"{prefix}_ImpMoustache", bm_ms, mats["imp_hair"], uv_scale=6.0))

    # Eyebrows + Sculpted Back/Nape Short Hair Cap under Hat (zero bald nape!)
    eb_mat = (mats["g1_beard_vol"] if role_idx == 1 else mats["g2_beard_vol"]) if faction == "imamat" else mats["imp_hair"]
    bm_eb = bmesh.new()
    for sx in (-1.0, 1.0):
        pts_eb = [snap_head(eye_center + Vector((sx * xx, yy, zz)), 0.0022)[0] for xx, yy, zz in [(0.011, -0.028, 0.013), (0.025, -0.026, 0.016), (0.042, -0.020, 0.015), (0.054, -0.011, 0.010)]]
        add_tube(bm_eb, pts_eb, radius=0.0036, n_ring=6, scale_xy=(0.7, 1.2))
    crew_objs.append(link_new_mesh(f"{prefix}_Eyebrows", bm_eb, eb_mat, uv_scale=8.0))

    bm_hc = bmesh.new()
    hc_verts = [v.co for v in me_b.vertices if v.co.z > eye_center.z - 0.075 and v.co.y > eye_center.y + 0.012 and (v.co - eye_center).length < 0.22]
    hc_map = {}
    for v in me_b.vertices:
        if v.co.z > eye_center.z - 0.075 and v.co.y > eye_center.y + 0.012 and (v.co - eye_center).length < 0.22:
            hc_map[v.index] = bm_hc.verts.new(v.co + v.normal * 0.007)
    for p in me_b.polygons:
        if all(vi in hc_map for vi in p.vertices):
            bm_hc.faces.new([hc_map[vi] for vi in p.vertices]).smooth = True
    if bm_hc.faces:
        hc_obj = link_new_mesh(f"{prefix}_ShortHair", bm_hc, eb_mat, uv_scale=8.0)
        sol_hc = hc_obj.modifiers.new("Solidify", "SOLIDIFY")
        sol_hc.thickness = 0.005
        bpy.context.view_layer.objects.active = hc_obj
        bpy.ops.object.modifier_apply(modifier=sol_hc.name)
        crew_objs.append(hc_obj)
    else:
        bm_hc.free()

    # Prop Tool Directly Gripped in Hands!
    if role_idx == 1:
        # Rammer / Sponge (`банник`) clamped directly inside Loader Left & Right curled palms!
        g_r = hand_r_pos + Vector((0.01, -0.025, 0.015))
        g_l = hand_l_pos + Vector((-0.01, -0.032, 0.010))
        ram_dir = (g_l - g_r).normalized()
        ram_start = g_r - ram_dir * 0.44  # Wooden ramming head below right hand
        ram_end = g_l + ram_dir * 0.50    # Sheepskin sponge mop above left hand
        bm_shaft = bmesh.new()
        add_cyl(bm_shaft, ram_start, ram_end, 0.016, 0.016, segs=12)
        add_cyl(bm_shaft, ram_start - ram_dir * 0.14, ram_start, 0.044, 0.042, segs=16)  # turned hardwood rammer head
        crew_objs.append(link_new_mesh(f"{prefix}_RammerShaft", bm_shaft, mats["oak_plain"], uv_scale=3.5))

        bm_sponge = bmesh.new()
        add_cyl(bm_sponge, ram_end, ram_end + ram_dir * 0.21, 0.046, 0.050, segs=16)
        bmesh.ops.create_icosphere(bm_sponge, subdivisions=1, radius=0.048, matrix=Matrix.Translation(ram_end + ram_dir * 0.21))
        crew_objs.append(link_new_mesh(f"{prefix}_RammerSponge", bm_sponge, mats["rammer_wool"], uv_scale=4.0))
    else:
        # Linstock (`пальник`) with braided hemp slow-match & glowing ember in Bombardier Right Hand!
        l_dir = Vector((-0.24, -0.82, 0.52)).normalized()
        l_base = hand_r_pos - l_dir * 0.20
        l_tip = hand_r_pos + l_dir * 0.54
        bm_ls = bmesh.new()
        add_cyl(bm_ls, l_base, l_tip, 0.012, 0.013, segs=10)
        crew_objs.append(link_new_mesh(f"{prefix}_LinstockWood", bm_ls, mats["oak_plain"], uv_scale=4.0))

        bm_fork = bmesh.new()
        b_o = l_tip.cross(Vector((0, 0, 1))).normalized()
        add_cyl(bm_fork, l_tip, l_tip + l_dir * 0.075 + b_o * 0.025, 0.005, 0.003, segs=8)
        add_cyl(bm_fork, l_tip, l_tip + l_dir * 0.075 - b_o * 0.025, 0.005, 0.003, segs=8)
        crew_objs.append(link_new_mesh(f"{prefix}_LinstockFork", bm_fork, mats["brass"], uv_scale=8.0))

        bm_rp = bmesh.new()
        rp_pts = []
        for k in range(18):
            t = k / 17.0
            ang_rp = t * math.pi * 5.0
            axis_p = l_tip - l_dir * (t * 0.36)
            off_rp = (b_o * math.cos(ang_rp) + l_dir.cross(b_o).normalized() * math.sin(ang_rp)) * 0.018
            rp_pts.append(axis_p + off_rp)
        rp_pts.extend([l_base + Vector((0.02, 0.04, -0.10)), l_base + Vector((0.04, 0.06, -0.24))])
        add_tube(bm_rp, rp_pts, radius=0.0065, n_ring=8)
        crew_objs.append(link_new_mesh(f"{prefix}_SlowMatchRope", bm_rp, mats["rope"], uv_scale=6.0))

        bm_em = bmesh.new()
        ember_pt = l_tip + l_dir * 0.088 + b_o * 0.028
        bmesh.ops.create_icosphere(bm_em, subdivisions=1, radius=0.011, matrix=Matrix.Translation(ember_pt))
        crew_objs.append(link_new_mesh(f"{prefix}_SlowMatchEmber", bm_em, mats["ember"], uv_scale=4.0))

    # Transform entire local crewman cleanly to world location & facing angle around the cannon!
    world_xf = Matrix.Translation(world_pos) @ Euler((0.0, 0.0, rot_z_rad), "XYZ").to_matrix().to_4x4()
    for obj in crew_objs:
        bmesh_tmp = bmesh.new()
        bmesh_tmp.from_mesh(obj.data)
        bmesh.ops.transform(bmesh_tmp, matrix=world_xf, verts=bmesh_tmp.verts)
        bmesh_tmp.to_mesh(obj.data)
        bmesh_tmp.free()
        obj.data.update()

    return crew_objs


def bind_and_animate_rig(part_groups):
    """Create unified Armature `Artillery_Rig` with rigid vertex-group binding and Idle + FireRecoil NLA clips."""
    arm_data = bpy.data.armatures.new("Artillery_Rig_Data")
    arm = bpy.data.objects.new("Artillery_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def mk_bone(bname, head_pt, tail_pt, parent=None):
        b = eb.new(bname)
        b.head = head_pt
        b.tail = tail_pt
        b.use_connect = False
        if parent:
            b.parent = parent
        return b

    root_b = mk_bone("Root", Vector((0, 0, 0)), Vector((0, 0, 0.35)))
    car_b = mk_bone("Carriage_Bone", Vector((0, 0, 0)), Vector((0, -0.35, 0)), root_b)
    mk_bone("Barrel_Bone", TRUNNION_POS, TRUNNION_POS + Vector((0, -0.40, 0)), car_b)
    mk_bone("Wheel_L_Bone", Vector((-AXLE_HALF_X, 0.0, R_WHEEL)), Vector((-AXLE_HALF_X - 0.25, 0.0, R_WHEEL)), car_b)
    mk_bone("Wheel_R_Bone", Vector((+AXLE_HALF_X, 0.0, R_WHEEL)), Vector((+AXLE_HALF_X + 0.25, 0.0, R_WHEEL)), car_b)
    mk_bone("Loader_Bone", Vector((-0.96, 0.04, 0.0)), Vector((-0.96, 0.04, 1.55)), root_b)
    mk_bone("Aiming_Bone", Vector((+0.64, +0.92, 0.0)), Vector((+0.64, +0.92, 1.55)), root_b)

    bpy.ops.object.mode_set(mode="OBJECT")

    for bone_name, objs in part_groups.items():
        for obj in objs:
            obj.parent = arm
            vg = obj.vertex_groups.new(name=bone_name)
            vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = arm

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
        # Subtle loader & bombardier breathing / ready readiness
        p_bones["Loader_Bone"].rotation_mode = "XYZ"
        p_bones["Loader_Bone"].rotation_euler = Euler((0.015 * math.sin(a), 0.0, 0.018 * math.sin(a * 0.5)), "XYZ")
        p_bones["Loader_Bone"].keyframe_insert("rotation_euler", frame=f)

        p_bones["Aiming_Bone"].rotation_mode = "XYZ"
        p_bones["Aiming_Bone"].rotation_euler = Euler((-0.012 * math.cos(a), 0.0, -0.022 * math.sin(a * 0.5)), "XYZ")
        p_bones["Aiming_Bone"].keyframe_insert("rotation_euler", frame=f)

        p_bones["Barrel_Bone"].rotation_mode = "XYZ"
        p_bones["Barrel_Bone"].rotation_euler = Euler((0.008 * math.sin(a), 0.0, 0.0), "XYZ")
        p_bones["Barrel_Bone"].keyframe_insert("rotation_euler", frame=f)

    def key_fire_recoil(p_bones, t, f):
        # Fast recoil kickback peaking at t=0.22 (+0.26 m along +Y rear), smooth battery recovery
        if t < 0.22:
            k = math.sin((t / 0.22) * math.pi * 0.5)
        else:
            k = max(0.0, math.cos(((t - 0.22) / 0.78) * math.pi * 0.5) ** 1.4)
        recoil_y = 0.26 * k  # Carriage bone local X/Y/Z (remember Carriage_Bone head->tail is -Y, so bone +Y is Z_up, -Y is -Y_fwd -> let's use exact bone local vectors!)
        # Actually easier: Carriage_Bone points along -Y (world), +Z up -> bone.y_axis = (0,0,1), bone.z_axis = (-1,0,0), bone.x_axis? Let's just use explicit world->bone delta!
        # Let's avoid bone axis confusion: convert world offset `(0, recoil_y, 0)` cleanly using bone.matrix!
        car_loc = p_bones["Carriage_Bone"].bone.matrix_local.inverted().to_3x3() @ Vector((0.0, recoil_y, 0.0))
        p_bones["Carriage_Bone"].location = car_loc
        p_bones["Carriage_Bone"].keyframe_insert("location", frame=f)

        # Wheels spin backward in exact sync (`angle = recoil_y / R_WHEEL`)
        w_ang = recoil_y / R_WHEEL
        for wb_name in ("Wheel_L_Bone", "Wheel_R_Bone"):
            rot_world = Euler((-w_ang, 0.0, 0.0), "XYZ").to_matrix()
            bm_3 = p_bones[wb_name].bone.matrix_local.to_3x3()
            rot_local = (bm_3.inverted() @ rot_world @ bm_3).to_euler("XYZ")
            p_bones[wb_name].rotation_mode = "XYZ"
            p_bones[wb_name].rotation_euler = rot_local
            p_bones[wb_name].keyframe_insert("rotation_euler", frame=f)

        # Barrel muzzle kicks up slightly on discharge
        b_kick = 0.055 * k
        bm_b3 = p_bones["Barrel_Bone"].bone.matrix_local.to_3x3()
        b_rot_w = Euler((b_kick, 0.0, 0.0), "XYZ").to_matrix()
        p_bones["Barrel_Bone"].rotation_mode = "XYZ"
        p_bones["Barrel_Bone"].rotation_euler = (bm_b3.inverted() @ b_rot_w @ bm_b3).to_euler("XYZ")
        p_bones["Barrel_Bone"].keyframe_insert("rotation_euler", frame=f)

        # Crew step-brace reaction on firing shockwave
        for cb_name, sgn_r in [("Loader_Bone", 1.0), ("Aiming_Bone", -1.0)]:
            p_bones[cb_name].rotation_mode = "XYZ"
            p_bones[cb_name].rotation_euler = Euler((-0.045 * k, 0.0, sgn_r * 0.03 * k), "XYZ")
            p_bones[cb_name].keyframe_insert("rotation_euler", frame=f)

    make_clip("Idle", 60, key_idle)
    make_clip("FireRecoil", 40, key_fire_recoil)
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

    world = bpy.data.worlds.new("Artillery_Overcast_World")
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
    cam.location = Vector((-2.45, -3.55, 1.48))
    direction = (Vector((-0.05, 0.25, 0.82)) - cam.location).normalized()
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
        if any(k in img.name for k in ("bronze", "oak", "green_wood", "cherkesska", "uniform", "beard", "shabrack")):
            cap = 1024
        elif any(k in img.name for k in ("iron", "papakha", "face", "rammer", "rope")):
            cap = 512
        else:
            cap = 256
        if w > cap or h > cap:
            try:
                img.scale(min(cap, w), min(cap, h))
            except Exception:
                pass


def main():
    variant = parse_variant_arg()
    spec = VARIANT_SPECS[variant]
    out_blend = os.path.join(CACHE, spec["blend"])
    out_glb = os.path.join(REPO, "04_UE5_ImamatWargame", "Assets", spec["glb"])
    out_cycles = os.path.join(ART, spec["cycles_png"])

    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = build_artillery_materials(spec["faction"])

    carriage_objs = build_carriage_assembly(mats)
    barrel_objs = build_barrel_assembly(mats)
    wheel_l_objs = build_wheel_object("Wheel_L", -AXLE_HALF_X, mats)
    wheel_r_objs = build_wheel_object("Wheel_R", +AXLE_HALF_X, mats)
    ammo_objs = build_ammo_chest(mats)

    loader_objs = build_standing_crewman("Crew_Loader", spec["faction"], 1, Vector((-0.96, +0.04, 0.0)), -0.68, mats)
    aiming_objs = build_standing_crewman("Crew_Aiming", spec["faction"], 2, Vector((+0.64, +0.92, 0.0)), +0.64, mats)

    rig = bind_and_animate_rig({
        "Carriage_Bone": carriage_objs,
        "Barrel_Bone": barrel_objs,
        "Wheel_L_Bone": wheel_l_objs,
        "Wheel_R_Bone": wheel_r_objs,
        "Loader_Bone": loader_objs,
        "Aiming_Bone": aiming_objs,
    })

    render_cycles_beauty(out_cycles)

    total_tris = sum(sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"ARTILLERY {variant} TOTAL TRIANGLES:", total_tris, "MESHES:", len([o for o in bpy.data.objects if o.type == "MESH"]))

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
