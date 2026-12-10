#!/usr/bin/env python3
"""
Multi-Hero Studio Cavalry Builder (Blender 4.2.9 LTS)
Builds Master Heroes #2, #3, #4 on the approved Imam Shamil Studio v2 pipeline:
  --hero hadji_murat | baysungur | murtazek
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
HUMAN_BLEND = os.path.join(CACHE, "human_base_meshes", "human-base-meshes-bundle-v1.4.1", "human_base_meshes_bundle.blend")
FLINT_BLEND = os.path.join(CACHE, "blenderkit", "flintlock.blend")
SABER_BLEND = os.path.join(CACHE, "blenderkit", "saber.blend")
SHAMIL_TEX = os.path.join(CACHE, "shamil_tex")
HEROES_TEX = os.path.join(CACHE, "heroes_tex")
HORSE_TEX = os.path.join(CACHE, "horse_tex")

HERO_SPECS = {
    "hadji_murat": {
        "glb": "Hero_Hadji_Murat_Studio_v2.glb",
        "blend": "hero_hadji_murat_studio.blend",
        "cycles_png": "iter29_hadji_cycles_beauty.png",
        "horse_albedo": "Horse_DappleGrey_Albedo.png",
        "horse_hair": "Horsehair_Grey_Cards.png",
        "has_burka": False,
        "has_turban": True,
        "has_flintlock": True,
        "drawn_shashka": False,
        "has_eyepatch": False,
        "amputate_left_arm": False,
        "amputate_left_leg": False,
        "has_combat_straps": False,
        "reins_mode": "right_hand",
        "beard_drop": [0.095, 0.092, 0.082, 0.068, 0.048],
        "beard_bulge": 0.017,
        "beard_belly": 0.005,
        "right_arm": ((-8, -6, 16), (-40, 12, -16), (-10, -30, 0)),
        "left_arm": ((-8, 6, -16), (-46, -12, 18), (-10, 24, 0)),
    },
    "baysungur": {
        "glb": "Hero_Baysungur_Studio_v2.glb",
        "blend": "hero_baysungur_studio.blend",
        "cycles_png": "iter29_baysungur_cycles_beauty.png",
        "horse_albedo": "Horse_DarkBay_Albedo.png",
        "horse_hair": "Horsehair_Black_Cards.png",
        "has_burka": False,
        "has_turban": False,
        "has_flintlock": False,
        "drawn_shashka": True,
        "has_eyepatch": True,
        "amputate_left_arm": True,
        "amputate_left_leg": True,
        "has_combat_straps": True,
        "reins_mode": "pommel",
        "beard_drop": [0.115, 0.110, 0.096, 0.076, 0.052],
        "beard_bulge": 0.021,
        "beard_belly": 0.007,
        "right_arm": ((-24, -14, -18), (-64, 10, 6), (-12, -12, -10)),
        "left_arm": ((4, 4, -8), (0, 0, 0), (0, 0, 0)),
    },
    "murtazek": {
        "glb": "Hero_Murtazek_Studio_v2.glb",
        "blend": "hero_murtazek_studio.blend",
        "cycles_png": "iter29_murtazek_cycles_beauty.png",
        "horse_albedo": "Horse_RavenBlack_Albedo.png",
        "horse_hair": "Horsehair_Black_Cards.png",
        "has_burka": False,
        "has_turban": False,
        "has_flintlock": True,
        "drawn_shashka": True,
        "has_eyepatch": False,
        "amputate_left_arm": False,
        "amputate_left_leg": False,
        "has_combat_straps": False,
        "reins_mode": "left_hand",
        "beard_drop": [0.125, 0.118, 0.102, 0.080, 0.054],
        "beard_bulge": 0.023,
        "beard_belly": 0.009,
        "right_arm": ((-22, -16, -20), (-60, 12, 8), (-10, -12, -8)),
        "left_arm": ((-12, 6, -16), (-50, -12, 18), (-10, 24, 0)),
    },
}


def parse_hero_arg():
    if "--hero" in sys.argv:
        idx = sys.argv.index("--hero")
        if idx + 1 < len(sys.argv):
            return sys.argv[idx + 1]
    return "hadji_murat"


def make_pbr_mat(name, diff_path, rough_path=None, nor_path=None, rough_val=0.88, metallic=0.0, nor_str=1.0, base_tint=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough_val
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.24 if metallic == 0 else 0.55
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.0

    if diff_path and os.path.exists(diff_path):
        td = nt.nodes.new("ShaderNodeTexImage")
        td.image = bpy.data.images.load(diff_path)
        nt.links.new(td.outputs["Color"], bsdf.inputs["Base Color"])
    elif base_tint is not None:
        bsdf.inputs["Base Color"].default_value = (*base_tint, 1.0)

    if rough_path and os.path.exists(rough_path):
        tr = nt.nodes.new("ShaderNodeTexImage")
        tr.image = bpy.data.images.load(rough_path)
        tr.image.colorspace_settings.name = "Non-Color"
        nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])

    if nor_path and os.path.exists(nor_path):
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = bpy.data.images.load(nor_path)
        tn.image.colorspace_settings.name = "Non-Color"
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = nor_str
        nt.links.new(tn.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_alpha_card_mat(name, png_path, rough_val=0.84):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.blend_method = "CLIP"
    mat.alpha_threshold = 0.34
    mat.use_backface_culling = False
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough_val
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.22
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(png_path)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def ensure_box_uv(obj, scale=1.0):
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active.data
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            uv_layer[li].uv = (u, v)


def smooth_mesh(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def weight_to_single_bone(obj, arm, bone_name):
    obj.parent = arm
    vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
    vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
    obj.modifiers.new("Armature", "ARMATURE").object = arm


def add_tube(bm_target, points, radius=0.01, n_ring=8, scale_xy=None):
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
            ring.append(bm_target.verts.new(pt + (b1 * (math.cos(a) * s1) + b2 * (math.sin(a) * s2)) * radius))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(n_ring):
            kn = (k + 1) % n_ring
            f = bm_target.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
            f.smooth = True


def apply_horse_coat(horse_body, arm, coat_albedo_path, hair_cards_path):
    coat_img = bpy.data.images.load(coat_albedo_path)
    for mat in horse_body.data.materials:
        if not mat or not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image and "Albedo" in node.image.name:
                node.image = coat_img
    hair_mat = make_alpha_card_mat("Hero_Horse_HairCards_Mat", hair_cards_path, rough_val=0.74)
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.name in ("Horse_Mane", "Horse_Tail"):
            obj.data.materials.clear()
            obj.data.materials.append(hair_mat)
    return hair_mat


def enhance_horse_mane_both_sides(arm, hair_mat):
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new("UVMap")
    mane_pts = [
        Vector((0.0, -1.27, 1.94)),
        Vector((0.0, -1.16, 1.92)),
        Vector((0.0, -1.04, 1.85)),
        Vector((0.0, -0.91, 1.76)),
        Vector((0.0, -0.77, 1.67)),
        Vector((0.0, -0.63, 1.60)),
    ]
    mane_w = [0.24, 0.30, 0.34, 0.33, 0.28, 0.19]
    for side_x, droop_vec, layers in [
        (0.020, Vector((0.18, 0.04, -0.88)), 2),
        (-0.018, Vector((-0.19, 0.03, -0.86)), 3),
    ]:
        n_segs = len(mane_pts) - 1
        for l_idx in range(layers):
            lat = Vector((math.copysign(0.016 * l_idx, side_x), 0.0, 0.005 * l_idx))
            rows = []
            for i, p in enumerate(mane_pts):
                t = i / n_segs
                root = p + Vector((side_x, 0, 0)) + lat
                tip = root + droop_vec * mane_w[i]
                mid = (root + tip) * 0.5 + Vector((math.copysign(0.038, side_x), 0.0, 0.015))
                rows.append((bm.verts.new(root), bm.verts.new(mid), bm.verts.new(tip), t))
            for i in range(n_segs):
                a0, a1, a2, u0 = rows[i]
                b0, b1, b2, u1 = rows[i + 1]
                for quad, va, vb in [((a0, b0, b1, a1), 1.0, 0.5), ((a1, b1, b2, a2), 0.5, 0.0)]:
                    f = bm.faces.new(quad)
                    f.smooth = True
                    for loop, uv in zip(f.loops, [(u0, va), (u1, va), (u1, vb), (u0, vb)]):
                        loop[uv_l].uv = uv
    me = bpy.data.meshes.new("Horse_Mane_Full_Mesh")
    bm.to_mesh(me)
    bm.free()
    mane = bpy.data.objects.new("Horse_Mane_Full", me)
    bpy.context.collection.objects.link(mane)
    mane.data.materials.append(hair_mat)
    mane.parent = arm
    for bn in ["neck.001", "neck.002", "neck.003", "neck.004", "head", "spine.006"]:
        mane.vertex_groups.new(name=bn)
    for v in mane.data.vertices:
        y = v.co.y
        if y < -1.20:
            mane.vertex_groups["head"].add([v.index], 0.4, "REPLACE")
            mane.vertex_groups["neck.004"].add([v.index], 0.6, "REPLACE")
        elif y < -1.02:
            mane.vertex_groups["neck.003"].add([v.index], 0.7, "REPLACE")
            mane.vertex_groups["neck.004"].add([v.index], 0.3, "REPLACE")
        elif y < -0.84:
            mane.vertex_groups["neck.002"].add([v.index], 0.7, "REPLACE")
            mane.vertex_groups["neck.003"].add([v.index], 0.3, "REPLACE")
        else:
            mane.vertex_groups["neck.001"].add([v.index], 0.8, "REPLACE")
            mane.vertex_groups["spine.006"].add([v.index], 0.2, "REPLACE")
    mane.modifiers.new("Armature", "ARMATURE").object = arm


def build_horse_tack(arm, horse_body, mats, reins_target, spec):
    dg = bpy.context.evaluated_depsgraph_get()
    horse_bvh = BVHTree.FromObject(horse_body, dg)

    # 1. Velvet/Felt Caucasian Shabrack
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new("UVMap")
    nx, ny = 28, 28
    grid = []
    for iy in range(ny + 1):
        v_coord = iy / ny
        y = -0.52 + v_coord * 0.98
        spine_z = 1.565 + 0.085 * ((y + 0.12) ** 2) * 3.8
        row = []
        for ix in range(nx + 1):
            u_coord = ix / nx
            ang = (u_coord - 0.5) * math.pi * 0.90
            rad_x = 0.326 + 0.025 * math.sin(v_coord * math.pi)
            x = math.sin(ang) * rad_x
            z = spine_z - (1.0 - math.cos(ang)) * 0.34 - abs(math.sin(ang)) * 0.11
            p_cand = Vector((x, y, z))
            loc, _, _, dist = horse_bvh.find_nearest(p_cand)
            if loc is not None and dist < 0.045:
                out_dir = (p_cand - Vector((0.0, y, 1.24))).normalized()
                if (p_cand - loc).dot(out_dir) < 0.016:
                    p_cand = loc + out_dir * 0.016
            row.append((bm.verts.new(p_cand), u_coord, v_coord))
        grid.append(row)
    for iy in range(ny):
        for ix in range(nx):
            v00, u00, w00 = grid[iy][ix]
            v10, u10, w10 = grid[iy][ix + 1]
            v11, u11, w11 = grid[iy + 1][ix + 1]
            v01, u01, w01 = grid[iy + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            for loop, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                loop[uv_l].uv = uv
    sh_me = bpy.data.meshes.new("Horse_Shabrack_Mesh")
    bm.to_mesh(sh_me)
    bm.free()
    shabrack = bpy.data.objects.new("Horse_Shabrack", sh_me)
    bpy.context.collection.objects.link(shabrack)
    shabrack.data.materials.append(mats["shabrack"])
    sol = shabrack.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.012
    sol.offset = 1.0
    bpy.context.view_layer.objects.active = shabrack
    bpy.ops.object.modifier_apply(modifier=sol.name)
    smooth_mesh(shabrack)
    weight_to_single_bone(shabrack, arm, "spine.004")

    # 2. High-Pommel Caucasian Saddle + Girth + Stirrup Leathers (omit left stirrup if amputated!)
    bm_s = bmesh.new()
    ny_s, nx_s = 16, 16
    sgrid = []
    for iy in range(ny_s + 1):
        ty = iy / ny_s
        y = -0.35 + ty * 0.50
        pom = 0.140 * math.exp(-((ty - 0.06) / 0.10) ** 2)
        can = 0.110 * math.exp(-((ty - 0.94) / 0.12) ** 2)
        seat_dip = -0.020 * math.sin(ty * math.pi)
        base_z = 1.560 + pom + can + seat_dip
        row = []
        for ix in range(nx_s + 1):
            tx = ix / nx_s
            ang = (tx - 0.5) * math.pi * 0.76
            w_rad = 0.305 - 0.12 * (pom + can) * 3.0
            x = math.sin(ang) * max(0.10, w_rad)
            z = base_z - (1.0 - math.cos(ang)) * 0.25
            row.append(bm_s.verts.new((x, y, z)))
        sgrid.append(row)
    for iy in range(ny_s):
        for ix in range(nx_s):
            f = bm_s.faces.new((sgrid[iy][ix], sgrid[iy][ix + 1], sgrid[iy + 1][ix + 1], sgrid[iy + 1][ix]))
            f.smooth = True

    g_pts = [Vector((math.sin((k / 28.0) * math.pi * 2.0) * 0.312, -0.17, 1.24 + math.cos((k / 28.0) * math.pi * 2.0) * 0.315)) for k in range(28)]
    for k in range(28):
        p0, p1 = g_pts[k], g_pts[(k + 1) % 28]
        d = Vector((0, 0.028, 0))
        f = bm_s.faces.new((bm_s.verts.new(p0 - d), bm_s.verts.new(p0 + d), bm_s.verts.new(p1 + d), bm_s.verts.new(p1 - d)))
        f.smooth = True

    stirrup_sides = (-1.0,) if spec["amputate_left_leg"] else (-1.0, 1.0)
    for sx in stirrup_sides:
        st_path = [
            Vector((sx * 0.26, -0.20, 1.52)),
            Vector((sx * 0.34, -0.21, 1.32)),
            Vector((sx * 0.355, -0.22, 1.12)),
            Vector((sx * 0.355, -0.22, 0.94)),
        ]
        for i in range(len(st_path) - 1):
            a, b = st_path[i], st_path[i + 1]
            off = Vector((0, 0.015, 0))
            f = bm_s.faces.new((bm_s.verts.new(a - off), bm_s.verts.new(a + off), bm_s.verts.new(b + off), bm_s.verts.new(b - off)))
            f.smooth = True

    sad_me = bpy.data.meshes.new("Horse_Saddle_Mesh")
    bm_s.to_mesh(sad_me)
    bm_s.free()
    saddle = bpy.data.objects.new("Horse_Saddle", sad_me)
    bpy.context.collection.objects.link(saddle)
    saddle.data.materials.append(mats["saddle_leather"])
    sol_s = saddle.modifiers.new("Solidify", "SOLIDIFY")
    sol_s.thickness = 0.018
    sol_s.offset = 1.0
    bpy.context.view_layer.objects.active = saddle
    bpy.ops.object.modifier_apply(modifier=sol_s.name)
    ensure_box_uv(saddle, scale=2.6)
    smooth_mesh(saddle)
    weight_to_single_bone(saddle, arm, "spine.004")

    # 3. Stirrups
    bm_ir = bmesh.new()
    for sx in stirrup_sides:
        cx, cy, top_z, bot_z = sx * 0.355, -0.22, 0.945, 0.832
        arch = [
            Vector((cx, cy, top_z)),
            Vector((cx, cy - 0.064, top_z - 0.035)),
            Vector((cx, cy - 0.070, bot_z + 0.008)),
            Vector((cx, cy + 0.070, bot_z + 0.008)),
            Vector((cx, cy + 0.064, top_z - 0.035)),
            Vector((cx, cy, top_z)),
        ]
        for i in range(len(arch) - 1):
            p0, p1 = arch[i], arch[i + 1]
            dx = Vector((0.014 if i != 2 else 0.030, 0, 0))
            f = bm_ir.faces.new((bm_ir.verts.new(p0 - dx), bm_ir.verts.new(p0 + dx), bm_ir.verts.new(p1 + dx), bm_ir.verts.new(p1 - dx)))
            f.smooth = True
    ir_me = bpy.data.meshes.new("Horse_Stirrups_Mesh")
    bm_ir.to_mesh(ir_me)
    bm_ir.free()
    stirrups = bpy.data.objects.new("Horse_Stirrups", ir_me)
    bpy.context.collection.objects.link(stirrups)
    stirrups.data.materials.append(mats["steel"])
    sol_i = stirrups.modifiers.new("Solidify", "SOLIDIFY")
    sol_i.thickness = 0.009
    bpy.context.view_layer.objects.active = stirrups
    bpy.ops.object.modifier_apply(modifier=sol_i.name)
    smooth_mesh(stirrups)
    weight_to_single_bone(stirrups, arm, "spine.004")

    # 4. Bridle + Bit Rings + Chest Breastplate + Studs + Raised Reins
    bm_br = bmesh.new()
    nose_pts = [Vector((math.sin((k / 16.0) * math.pi * 2.0) * 0.095, -1.44 + math.cos((k / 16.0) * math.pi * 2.0) * 0.025, 1.56 + math.cos((k / 16.0) * math.pi * 2.0) * 0.105)) for k in range(17)]
    add_tube(bm_br, nose_pts, radius=0.008)
    for sx in (-1.0, 1.0):
        add_tube(bm_br, [
            Vector((sx * 0.088, -1.48, 1.49)),
            Vector((sx * 0.115, -1.39, 1.66)),
            Vector((sx * 0.120, -1.27, 1.87)),
            Vector((sx * 0.065, -1.21, 1.94)),
            Vector((0.0, -1.20, 1.96)),
        ], radius=0.008)
    add_tube(bm_br, [
        Vector((-0.115, -1.26, 1.87)),
        Vector((-0.06, -1.32, 1.88)),
        Vector((0.0, -1.34, 1.88)),
        Vector((0.06, -1.32, 1.88)),
        Vector((0.115, -1.26, 1.87)),
    ], radius=0.008)
    br_me = bpy.data.meshes.new("Horse_Bridle_Mesh")
    bm_br.to_mesh(br_me)
    bm_br.free()
    bridle = bpy.data.objects.new("Horse_Bridle", br_me)
    bpy.context.collection.objects.link(bridle)
    bridle.data.materials.append(mats["saddle_leather"])
    ensure_box_uv(bridle, scale=4.0)
    weight_to_single_bone(bridle, arm, "head")

    bm_bit = bmesh.new()
    for sx in (-1.0, 1.0):
        rpts = [Vector((sx * 0.095, -1.485 + math.cos((k / 12.0) * math.pi * 2.0) * 0.022, 1.49 + math.sin((k / 12.0) * math.pi * 2.0) * 0.022)) for k in range(13)]
        add_tube(bm_bit, rpts, radius=0.0055, n_ring=6)
    bit_me = bpy.data.meshes.new("Horse_Bit_Mesh")
    bm_bit.to_mesh(bit_me)
    bm_bit.free()
    bit_obj = bpy.data.objects.new("Horse_Bit_Rings", bit_me)
    bpy.context.collection.objects.link(bit_obj)
    bit_obj.data.materials.append(mats["steel"])
    weight_to_single_bone(bit_obj, arm, "head")

    bm_bp = bmesh.new()
    add_tube(bm_bp, [
        Vector((-0.265, -0.44, 1.49)),
        Vector((-0.22, -0.74, 1.39)),
        Vector((-0.11, -0.92, 1.33)),
        Vector((0.0, -0.96, 1.31)),
        Vector((0.11, -0.92, 1.33)),
        Vector((0.22, -0.74, 1.39)),
        Vector((0.265, -0.44, 1.49)),
    ], radius=0.011)
    add_tube(bm_bp, [
        Vector((0.0, -0.96, 1.31)),
        Vector((0.0, -0.84, 1.12)),
        Vector((0.0, -0.60, 0.98)),
        Vector((0.0, -0.22, 0.96)),
    ], radius=0.0095)
    bp_me = bpy.data.meshes.new("Horse_Breastplate_Mesh")
    bm_bp.to_mesh(bp_me)
    bm_bp.free()
    breastplate = bpy.data.objects.new("Horse_Breastplate", bp_me)
    bpy.context.collection.objects.link(breastplate)
    breastplate.data.materials.append(mats["saddle_leather"])
    ensure_box_uv(breastplate, scale=3.0)
    weight_to_single_bone(breastplate, arm, "spine.006")

    bm_st = bmesh.new()
    for sp in [
        Vector((0.0, -0.97, 1.31)),
        Vector((-0.11, -0.93, 1.33)),
        Vector((0.11, -0.93, 1.33)),
        Vector((-0.21, -0.75, 1.395)),
        Vector((0.21, -0.75, 1.395)),
    ]:
        bmesh.ops.create_icosphere(bm_st, subdivisions=2, radius=0.022 if abs(sp.x) < 0.02 else 0.012, matrix=Matrix.Translation(sp))
    st_me = bpy.data.meshes.new("Horse_Breastplate_Silver_Mesh")
    bm_st.to_mesh(st_me)
    bm_st.free()
    studs = bpy.data.objects.new("Horse_Breastplate_Silver", st_me)
    bpy.context.collection.objects.link(studs)
    studs.data.materials.append(mats["kubachi"])
    smooth_mesh(studs)
    weight_to_single_bone(studs, arm, "spine.006")

    bm_rn = bmesh.new()
    add_tube(bm_rn, [
        Vector((-0.095, -1.485, 1.485)),
        Vector((-0.16, -1.10, 1.56)),
        Vector((-0.21, -0.72, 1.72)),
        Vector((-0.14, -0.48, 1.76)),
        reins_target,
    ], radius=0.0065)
    add_tube(bm_rn, [
        Vector((0.095, -1.485, 1.485)),
        Vector((0.15, -1.08, 1.55)),
        Vector((0.14, -0.70, 1.72)),
        Vector((0.08, -0.47, 1.77)),
        reins_target,
    ], radius=0.0065)
    rn_me = bpy.data.meshes.new("Horse_Reins_Mesh")
    bm_rn.to_mesh(rn_me)
    bm_rn.free()
    reins = bpy.data.objects.new("Horse_Reins", rn_me)
    bpy.context.collection.objects.link(reins)
    reins.data.materials.append(mats["saddle_leather"])
    ensure_box_uv(reins, scale=4.0)
    reins.parent = arm
    vg_h = reins.vertex_groups.new(name="head")
    vg_s = reins.vertex_groups.new(name="spine.004")
    for v in reins.data.vertices:
        t = max(0.0, min(1.0, (-v.co.y - 0.34) / 1.14))
        vg_h.add([v.index], t, "REPLACE")
        vg_s.add([v.index], 1.0 - t, "REPLACE")
    reins.modifiers.new("Armature", "ARMATURE").object = arm


def build_drawn_shashka(hand_r_pos, wrist_r_c, mats):
    """Build an authentic guardless curved Caucasian Gurda shashka gripped in Right Hand."""
    objs = []
    grip_dir = Vector((-0.16, -0.32, 0.93)).normalized()
    edge_dir = Vector((-0.24, -0.94, -0.24)).normalized()
    side_dir = grip_dir.cross(edge_dir).normalized()
    edge_dir = side_dir.cross(grip_dir).normalized()

    # Hilt centered right inside curled palm of hand_r_pos + split-ear Kubachi pommel
    hilt_mid = hand_r_pos + Vector((0.008, -0.006, 0.0))
    bm_ht = bmesh.new()
    ht_rings = []
    for k in range(9):
        th = k / 8.0
        pt = hilt_mid + grip_dir * (-0.068 + th * 0.136) - edge_dir * (0.006 * max(0.0, (0.35 - th) * 2.5))
        rx = 0.011 + 0.003 * (1.0 - th)
        ry = 0.015 + 0.005 * max(0.0, 0.30 - th) * 2.0
        ring = []
        for ic in range(10):
            ac = (ic / 10.0) * math.pi * 2.0
            ring.append(bm_ht.verts.new(pt + side_dir * (math.cos(ac) * rx) + edge_dir * (math.sin(ac) * ry)))
        ht_rings.append(ring)
    for k in range(8):
        for ic in range(10):
            icn = (ic + 1) % 10
            f = bm_ht.faces.new((ht_rings[k][ic], ht_rings[k + 1][ic], ht_rings[k + 1][icn], ht_rings[k][icn]))
            f.smooth = True
    bm_ht.faces.new(list(reversed(ht_rings[0]))).smooth = True
    bm_ht.faces.new(ht_rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm_ht, faces=bm_ht.faces)
    ht_me = bpy.data.meshes.new("Hero_Drawn_Shashka_Hilt_Mesh")
    bm_ht.to_mesh(ht_me)
    bm_ht.free()
    hilt_obj = bpy.data.objects.new("Hero_Drawn_Shashka_Hilt", ht_me)
    bpy.context.collection.objects.link(hilt_obj)
    hilt_obj.data.materials.append(mats["kubachi"])
    ensure_box_uv(hilt_obj, scale=8.0)
    smooth_mesh(hilt_obj)
    objs.append(hilt_obj)

    # Gracefully curved single-edged forged steel Gurda blade (0.80 m)
    bm_bl = bmesh.new()
    blade_base = hilt_mid + grip_dir * 0.068
    n_seg = 24
    b_rings = []
    for k in range(n_seg + 1):
        t = k / n_seg
        s_len = t * 0.80
        # Gentle traditional backward-sweeping curve toward spine (-edge_dir)
        curve_back = -0.058 * (t ** 1.85)
        cen = blade_base + grip_dir * s_len + edge_dir * curve_back
        width = 0.031 * (1.0 - 0.16 * (t ** 1.2))
        if t > 0.88:
            width *= max(0.08, 1.0 - ((t - 0.88) / 0.12) ** 1.3)
        half_t = 0.0032 * (1.0 - 0.55 * t)
        spine = cen - edge_dir * (width * 0.50)
        edge = cen + edge_dir * (width * 0.50)
        mid_l = cen - side_dir * half_t
        mid_r = cen + side_dir * half_t
        sp_l = spine - side_dir * (half_t * 0.85)
        sp_r = spine + side_dir * (half_t * 0.85)
        b_rings.append([
            bm_bl.verts.new(sp_l),
            bm_bl.verts.new(mid_l),
            bm_bl.verts.new(edge),
            bm_bl.verts.new(mid_r),
            bm_bl.verts.new(sp_r),
        ])
    for k in range(n_seg):
        for ic in range(5):
            icn = (ic + 1) % 5
            f = bm_bl.faces.new((b_rings[k][ic], b_rings[k + 1][ic], b_rings[k + 1][icn], b_rings[k][icn]))
            f.smooth = (ic != 2)
    bm_bl.faces.new(list(reversed(b_rings[0]))).smooth = False
    bm_bl.faces.new(b_rings[-1]).smooth = False
    bmesh.ops.recalc_face_normals(bm_bl, faces=bm_bl.faces)
    bl_me = bpy.data.meshes.new("Hero_Drawn_Shashka_Blade_Mesh")
    bm_bl.to_mesh(bl_me)
    bm_bl.free()
    blade_obj = bpy.data.objects.new("Hero_Drawn_Shashka_Blade", bl_me)
    bpy.context.collection.objects.link(blade_obj)
    blade_obj.data.materials.append(mats["blade_steel"])
    ensure_box_uv(blade_obj, scale=4.0)
    objs.append(blade_obj)
    return objs


def pose_and_build_hero(arm, mats, spec):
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

    scale_h = 1.07
    base_offset = Vector((0.0, -0.09, 0.719))
    eye_l_rel = eye_l.location.copy() - body.location.copy() if eye_l.parent == body else Vector((0.0329, -0.1218, 1.5737))
    eye_r_rel = eye_r.location.copy() - body.location.copy() if eye_r.parent == body else Vector((-0.0329, -0.1218, 1.5737))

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

    # Aquiline mountain nose + stern lowered upper brow/eyelid
    nose_z = base_offset.z + 1.552 * scale_h
    nose_y = base_offset.y - 0.145 * scale_h
    brow_z = base_offset.z + 1.588 * scale_h
    for v in body.data.vertices:
        dx = abs(v.co.x)
        dz = v.co.z - nose_z
        if dx < 0.017 and v.co.y < nose_y + 0.015 and abs(dz) < 0.030:
            w = math.exp(-(dx / 0.011) ** 2 - (dz / 0.020) ** 2)
            v.co.y -= 0.009 * w
            v.co.z += 0.003 * w
        if 0.012 < dx < 0.058 and v.co.y < nose_y + 0.028 and -0.014 < (v.co.z - brow_z) < 0.022:
            wb = math.exp(-((dx - 0.033) / 0.018) ** 2 - ((v.co.z - brow_z) / 0.014) ** 2)
            v.co.z -= 0.0045 * wb
            v.co.y -= 0.0025 * wb

    # Anatomical finger curl (tight closed saber fist grip on right hand when drawn_shashka=True)
    for v in body.data.vertices:
        lx = v.co.x / scale_h
        lz = (v.co.z - base_offset.z) / scale_h
        if abs(lx) > 0.405 and lz < 0.78:
            t_f = min(1.0, (abs(lx) - 0.405) / 0.12)
            if lx < 0 and spec["drawn_shashka"]:
                v.co.y += t_f * 0.036
                v.co.z += t_f * 0.028
                v.co.x += t_f * 0.026
            else:
                v.co.y += t_f * 0.018
                v.co.z += t_f * 0.012
                v.co.x -= math.copysign(t_f * 0.012, v.co.x)

    # Canonical tags (including pose-invariant hand & amputation tags)
    vg_cherk_body = body.vertex_groups.new(name="TAG_CHERK_TORSO")
    vg_cherk_arms = body.vertex_groups.new(name="TAG_CHERK_ARMS")
    vg_boots = body.vertex_groups.new(name="TAG_BOOTS")
    vg_trousers = body.vertex_groups.new(name="TAG_TROUSERS")
    vg_hand_r = body.vertex_groups.new(name="TAG_HAND_R")
    vg_hand_l = body.vertex_groups.new(name="TAG_HAND_L")
    vg_amp_l_arm = body.vertex_groups.new(name="TAG_AMP_L_ARM")
    vg_amp_l_leg = body.vertex_groups.new(name="TAG_AMP_L_LEG")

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
        if 0.85 <= lz <= 1.415 and abs(lx) < 0.22:
            vg_cherk_body.add([v.index], 1.0, "REPLACE")
        if lx < -0.13:
            t_r = (lpt - sho_r).dot(arm_v_r) / arm_len2_r
            perp_r = (lpt - (sho_r + arm_v_r * t_r)).length
            if -0.08 <= t_r <= 0.97 and perp_r < 0.14:
                vg_cherk_arms.add([v.index], 1.0, "REPLACE")
            if t_r > 0.94 and perp_r < 0.14:
                vg_hand_r.add([v.index], 1.0, "REPLACE")
        elif lx > 0.13:
            t_l = (lpt - sho_l).dot(arm_v_l) / arm_len2_l
            perp_l = (lpt - (sho_l + arm_v_l * t_l)).length
            max_arm_t = 0.36 if spec["amputate_left_arm"] else 0.97
            if -0.08 <= t_l <= max_arm_t and perp_l < 0.14:
                vg_cherk_arms.add([v.index], 1.0, "REPLACE")
            if t_l > 0.94 and perp_l < 0.14:
                vg_hand_l.add([v.index], 1.0, "REPLACE")
            if t_l > 0.42 and perp_l < 0.16:
                vg_amp_l_arm.add([v.index], 1.0, "REPLACE")

        if 0.20 <= lz <= 0.92 and abs(lx) < 0.23:
            if not (spec["amputate_left_leg"] and lx > 0.02 and lz < 0.46):
                vg_trousers.add([v.index], 1.0, "REPLACE")
        if lz <= 0.56 and abs(lx) < 0.30:
            if not (spec["amputate_left_leg"] and lx > -0.02):
                vg_boots.add([v.index], 1.0, "REPLACE")
        if lx > 0.02 and lz < 0.46:
            vg_amp_l_leg.add([v.index], 1.0, "REPLACE")

    p = base_offset
    S = scale_h

    def pt(x, y, z):
        return p + Vector((x, y, z)) * S

    arm_data = bpy.data.armatures.new("Hero_Pose_Rig_Data")
    rig = bpy.data.objects.new("Hero_Pose_Rig", arm_data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head_pt, tail_pt, parent=None, connect=False):
        b = eb.new(name)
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
        knee_j = pt(sgn * 0.145, -0.015, 0.45)
        ankle_j = pt(sgn * 0.185, 0.015, 0.075)
        toe_j = pt(sgn * 0.215, -0.13, 0.01)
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

    for side, sgn in [(".L", 1.0), (".R", -1.0)]:
        pb[f"Thigh{side}"].rotation_mode = "XYZ"
        pb[f"Thigh{side}"].rotation_euler = Euler((math.radians(-40), math.radians(sgn * 13), math.radians(sgn * -16)), "XYZ")
        pb[f"Shin{side}"].rotation_mode = "XYZ"
        pb[f"Shin{side}"].rotation_euler = Euler((math.radians(48), math.radians(sgn * -4), 0.0), "XYZ")
        pb[f"Foot{side}"].rotation_mode = "XYZ"
        pb[f"Foot{side}"].rotation_euler = Euler((math.radians(-6), 0.0, 0.0), "XYZ")

    pb["Spine"].rotation_mode = "XYZ"
    pb["Spine"].rotation_euler = Euler((math.radians(2), 0.0, 0.0), "XYZ")
    pb["Chest"].rotation_mode = "XYZ"
    pb["Chest"].rotation_euler = Euler((math.radians(-1), 0.0, math.radians(3)), "XYZ")
    pb["Head"].rotation_mode = "XYZ"
    pb["Head"].rotation_euler = Euler((math.radians(-1), 0.0, math.radians(-8)), "XYZ")

    for prefix, eulers in [("R", spec["right_arm"]), ("L", spec["left_arm"])]:
        for bpart, degs in zip(["UpperArm", "Forearm", "Hand"], eulers):
            bn = f"{bpart}.{prefix}"
            pb[bn].rotation_mode = "XYZ"
            pb[bn].rotation_euler = Euler(tuple(math.radians(d) for d in degs), "XYZ")

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    for ob_ref, name in [(body, "Hero_Body"), (eye_l, "Hero_Eye_L"), (eye_r, "Hero_Eye_R")]:
        eval_ob = ob_ref.evaluated_get(dg)
        new_me = bpy.data.meshes.new_from_object(eval_ob)
        ob_ref.modifiers.clear()
        ob_ref.parent = None
        old_me = ob_ref.data
        ob_ref.data = new_me
        bpy.data.meshes.remove(old_me)
        ob_ref.name = name
        for vg in list(ob_ref.vertex_groups):
            if not vg.name.startswith("TAG_"):
                ob_ref.vertex_groups.remove(vg)

    bpy.data.objects.remove(rig, do_unlink=True)
    me_b = body.data

    def tagged_set(gname):
        idx = body.vertex_groups[gname].index
        return {v.index for v in me_b.vertices if any(g.group == idx for g in v.groups)}

    s_cherk_body = tagged_set("TAG_CHERK_TORSO")
    s_cherk_arms = tagged_set("TAG_CHERK_ARMS")
    s_cherk = s_cherk_body | s_cherk_arms
    s_boots = tagged_set("TAG_BOOTS")
    s_trousers = tagged_set("TAG_TROUSERS")
    s_hand_r = tagged_set("TAG_HAND_R")
    s_hand_l = tagged_set("TAG_HAND_L")
    s_amp_arm = tagged_set("TAG_AMP_L_ARM") if spec["amputate_left_arm"] else set()
    s_amp_leg = tagged_set("TAG_AMP_L_LEG") if spec["amputate_left_leg"] else set()
    s_amp_all = s_amp_arm | s_amp_leg

    hand_r_pos = sum((me_b.vertices[vi].co for vi in s_hand_r), Vector()) / max(1, len(s_hand_r))
    hand_l_pos = sum((me_b.vertices[vi].co for vi in s_hand_l), Vector()) / max(1, len(s_hand_l))

    eye_center = (
        sum((v.co for v in eye_l.data.vertices), Vector()) / len(eye_l.data.vertices)
        + sum((v.co for v in eye_r.data.vertices), Vector()) / len(eye_r.data.vertices)
    ) * 0.5
    eye_l_center = sum((v.co for v in eye_l.data.vertices), Vector()) / len(eye_l.data.vertices)
    nose_tip = min(
        (v.co for v in me_b.vertices if eye_center.z - 0.055 < v.co.z < eye_center.z + 0.015 and abs(v.co.x - eye_center.x) < 0.03),
        key=lambda c: c.y,
    ).copy()

    # Eyeballs
    for eo, nm in [(eye_l, "Hero_Eye_L"), (eye_r, "Hero_Eye_R")]:
        eo.name = nm
        eme = eo.data
        center = sum((v.co for v in eme.vertices), Vector()) / len(eme.vertices)
        r_e = max(0.012, max((v.co - center).length for v in eme.vertices))
        if not eme.uv_layers:
            eme.uv_layers.new(name="UVMap")
        uv_d = eme.uv_layers.active.data
        for poly in eme.polygons:
            for li in poly.loop_indices:
                rel = eme.vertices[eme.loops[li].vertex_index].co - center
                uv_d[li].uv = (0.05, 0.05) if rel.y > 0.0 else (0.5 + rel.x / (r_e * 2.05), 0.5 + rel.z / (r_e * 2.05))
        eo.data.materials.clear()
        eo.data.materials.append(mats["eye"])
        smooth_mesh(eo)

    # Face UV + Skin BEFORE amputating vertices so vertex indices on s_* stay exact for extract_offset_shell!
    body.data.materials.clear()
    body.data.materials.append(mats["face"])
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

    def extract_offset_shell(src_vset, name, mat, offset_mm=0.012, solidify_mm=0.0, uv_scale=4.5, close_solid=False):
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

    # Extract garments BEFORE pruning amputated vertices from Hero_Body
    trousers = extract_offset_shell(s_trousers - s_amp_leg, "Hero_Trousers", mats["burka"], offset_mm=0.011, solidify_mm=0.005, uv_scale=5.0, close_solid=spec["amputate_left_leg"])
    boots = extract_offset_shell(s_boots - s_amp_leg, "Hero_Safyan_Boots", mats["black_leather"], offset_mm=0.017, solidify_mm=0.007, uv_scale=5.2, close_solid=True)
    bpy.context.view_layer.objects.active = boots
    vg_foot = boots.vertex_groups.new(name="FOOT_SMOOTH")
    vg_foot.add([v.index for v in boots.data.vertices if v.co.z < 0.97], 1.0, "REPLACE")
    sm_bt = boots.modifiers.new("SmoothFoot", "SMOOTH")
    sm_bt.factor = 0.72
    sm_bt.iterations = 10
    sm_bt.vertex_group = "FOOT_SMOOTH"
    bpy.ops.object.modifier_apply(modifier=sm_bt.name)
    boots.vertex_groups.clear()

    cherk_top = extract_offset_shell(s_cherk - s_amp_arm, "Hero_Cherkesska_Upper", mats["cherkesska"], offset_mm=0.014, solidify_mm=0.007, uv_scale=6.4, close_solid=spec["amputate_left_arm"])
    for v in cherk_top.data.vertices:
        if 1.80 <= v.co.z <= 1.92 and abs(v.co.x) < 0.21:
            v.co += v.normal * (0.0050 * math.sin(v.co.z * 115.0 + v.co.x * 22.0))
        elif 1.74 <= v.co.z <= 2.02 and abs(v.co.x) > 0.17:
            v.co += v.normal * (0.0045 * math.sin(v.co.y * 85.0 + v.co.z * 40.0))

    # Wrist centers on intact arm(s)
    arm_pts_r = [me_b.vertices[vi].co.copy() for vi in s_cherk_arms if me_b.vertices[vi].co.x < -0.10]
    wrist_r_loop = sorted(arm_pts_r, key=lambda c: (c - hand_r_pos).length)[:12]
    wrist_r_c = sum(wrist_r_loop, Vector()) / max(1, len(wrist_r_loop))
    wrist_l_c = None
    if not spec["amputate_left_arm"]:
        arm_pts_l = [me_b.vertices[vi].co.copy() for vi in s_cherk_arms if me_b.vertices[vi].co.x > 0.10]
        wrist_l_loop = sorted(arm_pts_l, key=lambda c: (c - hand_l_pos).length)[:12]
        wrist_l_c = sum(wrist_l_loop, Vector()) / max(1, len(wrist_l_loop))

    # Snapshot head verts BEFORE deleting amputated limbs
    head_verts = [
        (v.co.copy(), v.normal.copy())
        for v in me_b.vertices
        if v.co.z > nose_tip.z - 0.111 and v.co.y < eye_center.y + 0.112
    ]

    # Prune amputated limb vertices from Hero_Body cleanly (and hide left eye under eye patch)
    if s_amp_all:
        bm_del = bmesh.new()
        bm_del.from_mesh(me_b)
        bm_del.verts.ensure_lookup_table()
        del_vs = [bm_del.verts[vi] for vi in s_amp_all if vi < len(bm_del.verts)]
        bmesh.ops.delete(bm_del, geom=del_vs, context="VERTS")
        b_edges = [e for e in bm_del.edges if e.is_boundary]
        if b_edges:
            bmesh.ops.holes_fill(bm_del, edges=b_edges, sides=16)
        bm_del.to_mesh(me_b)
        bm_del.free()
        smooth_mesh(body)

    rider_objs = [body, eye_l, eye_r, trousers, boots, cherk_top]

    # Optional Baysungur Amputated Left Knee Cap & Pinned Left Sleeve Stump
    if spec["amputate_left_arm"]:
        arm_pts_l = [v.co.copy() for v in cherk_top.data.vertices if v.co.x > 0.20 and 1.75 < v.co.z < 2.20]
        if arm_pts_l:
            stump_end = max(arm_pts_l, key=lambda c: c.x)
            bm_st = bmesh.new()
            bmesh.ops.create_icosphere(
                bm_st, subdivisions=2, radius=0.042,
                matrix=Matrix.Translation(stump_end + Vector((-0.028, -0.015, -0.028))) @ Matrix.Diagonal((0.78, 0.85, 1.12, 1.0)),
            )
            st_me = bpy.data.meshes.new("Hero_Left_Sleeve_Fold_Mesh")
            bm_st.to_mesh(st_me)
            bm_st.free()
            st_obj = bpy.data.objects.new("Hero_Left_Sleeve_Fold", st_me)
            bpy.context.collection.objects.link(st_obj)
            st_obj.data.materials.append(mats["cherkesska"])
            ensure_box_uv(st_obj, scale=6.0)
            smooth_mesh(st_obj)
            rider_objs.append(st_obj)

    if spec["amputate_left_leg"]:
        knee_pts = [v.co.copy() for v in trousers.data.vertices if v.co.x > 0.14 and v.co.z < 1.38]
        knee_cen = min(knee_pts, key=lambda c: c.z) + Vector((0.0, 0.0, 0.012)) if knee_pts else Vector((0.28, -0.26, 1.24))
        bm_kn = bmesh.new()
        bmesh.ops.create_icosphere(
            bm_kn, subdivisions=2, radius=0.056,
            matrix=Matrix.Translation(knee_cen) @ Matrix.Diagonal((0.95, 1.10, 0.82, 1.0)),
        )
        kn_me = bpy.data.meshes.new("Hero_Left_Knee_Stump_Mesh")
        bm_kn.to_mesh(kn_me)
        bm_kn.free()
        kn_obj = bpy.data.objects.new("Hero_Left_Knee_Stump", kn_me)
        bpy.context.collection.objects.link(kn_obj)
        kn_obj.data.materials.append(mats["black_leather"])
        ensure_box_uv(kn_obj, scale=5.0)
        smooth_mesh(kn_obj)
        rider_objs.append(kn_obj)

    # B. Forest-Green / Burgundy / Chestnut Silk Stand-Up Collar & V-Plastron
    bm_col = bmesh.new()
    neck_c = Vector((eye_center.x + 0.004, eye_center.y + 0.095, eye_center.z - 0.21))
    c_rings = []
    for zc, rc in [(neck_c.z - 0.065, 0.088), (neck_c.z - 0.01, 0.072), (neck_c.z + 0.045, 0.066)]:
        ring = [bm_col.verts.new((neck_c.x + math.sin((k / 22.0) * math.pi * 2.0) * rc, neck_c.y - math.cos((k / 22.0) * math.pi * 2.0) * rc * 0.92, zc)) for k in range(22)]
        c_rings.append(ring)
    for ir in range(len(c_rings) - 1):
        for k in range(22):
            kn = (k + 1) % 22
            f = bm_col.faces.new((c_rings[ir][k], c_rings[ir][kn], c_rings[ir + 1][kn], c_rings[ir + 1][k]))
            f.smooth = True
    v_rows = [
        [Vector((-0.056, -0.175, 2.20)), Vector((0.0, -0.195, 2.20)), Vector((0.056, -0.175, 2.20))],
        [Vector((-0.042, -0.206, 2.12)), Vector((0.0, -0.222, 2.12)), Vector((0.042, -0.206, 2.12))],
        [Vector((-0.022, -0.228, 2.04)), Vector((0.0, -0.238, 2.04)), Vector((0.022, -0.228, 2.04))],
        [Vector((-0.005, -0.238, 1.96)), Vector((0.0, -0.242, 1.96)), Vector((0.005, -0.238, 1.96))],
    ]
    vr_bm = [[bm_col.verts.new(pt) for pt in row] for row in v_rows]
    for r in range(len(vr_bm) - 1):
        for c in range(2):
            f = bm_col.faces.new((vr_bm[r][c], vr_bm[r][c + 1], vr_bm[r + 1][c + 1], vr_bm[r + 1][c]))
            f.smooth = True
    col_me = bpy.data.meshes.new("Hero_Beshmet_Collar_Mesh")
    bm_col.to_mesh(col_me)
    bm_col.free()
    collar = bpy.data.objects.new("Hero_Beshmet_Collar", col_me)
    bpy.context.collection.objects.link(collar)
    collar.data.materials.append(mats["beshmet"])
    sol_col = collar.modifiers.new("Solidify", "SOLIDIFY")
    sol_col.thickness = 0.010
    bpy.context.view_layer.objects.active = collar
    bpy.ops.object.modifier_apply(modifier=sol_col.name)
    ensure_box_uv(collar, scale=4.5)
    smooth_mesh(collar)
    rider_objs.append(collar)

    # C. Cherkesska Trim + Rolled Wrist Cuffs + Pleated Skirt
    bm_lap = bmesh.new()
    vneck_pts = [
        Vector((-0.070, -0.11, 2.22)), Vector((-0.062, -0.17, 2.20)), Vector((-0.048, -0.208, 2.12)),
        Vector((-0.025, -0.232, 2.04)), Vector((0.0, -0.244, 1.95)), Vector((0.025, -0.232, 2.04)),
        Vector((0.048, -0.208, 2.12)), Vector((0.062, -0.17, 2.20)), Vector((0.070, -0.11, 2.22)),
    ]
    add_tube(bm_lap, vneck_pts, radius=0.015, n_ring=8)
    neck_ring = [
        Vector((math.sin(math.radians(34.0 + (k / 16.0) * 292.0)) * 0.106, -0.095 - math.cos(math.radians(34.0 + (k / 16.0) * 292.0)) * 0.094, 2.202))
        for k in range(17)
    ]
    add_tube(bm_lap, neck_ring, radius=0.017, n_ring=8)
    cuff_pairs = [(wrist_r_c, hand_r_pos)]
    if wrist_l_c is not None:
        cuff_pairs.append((wrist_l_c, hand_l_pos))
    for wc, hp in cuff_pairs:
        w_dir = (hp - wc).normalized()
        b1 = w_dir.cross(Vector((0, 0, 1))).normalized()
        b2 = w_dir.cross(b1).normalized()
        cuff_pts = [wc + (b1 * math.cos((k / 16.0) * math.pi * 2.0) + b2 * math.sin((k / 16.0) * math.pi * 2.0)) * 0.044 for k in range(17)]
        add_tube(bm_lap, cuff_pts, radius=0.014, n_ring=8)
    lap_me = bpy.data.meshes.new("Hero_Cherkesska_Trim_Mesh")
    bm_lap.to_mesh(lap_me)
    bm_lap.free()
    lapel = bpy.data.objects.new("Hero_Cherkesska_Trim", lap_me)
    bpy.context.collection.objects.link(lapel)
    lapel.data.materials.append(mats["cherkesska"])
    ensure_box_uv(lapel, scale=6.4)
    smooth_mesh(lapel)
    rider_objs.append(lapel)

    bm_sk = bmesh.new()
    uv_sk = bm_sk.loops.layers.uv.new("UVMap")
    nz_sk, na_sk = 12, 28
    sk_grid = []
    for iz in range(nz_sk + 1):
        tz = iz / nz_sk
        z = 1.81 - tz * 0.58
        row = []
        for ia in range(na_sk + 1):
            ta = ia / na_sk
            ang = math.radians(15.0 + ta * 330.0)
            sx, sy = math.sin(ang), -math.cos(ang)
            rx = 0.168 + tz * 0.225
            ry = 0.135 + tz * 0.275
            fold = 0.017 * (tz ** 0.75) * math.sin(ta * math.pi * 12.0 + tz * 1.4)
            px = sx * (rx + fold)
            py = -0.095 + sy * (ry + fold)
            if tz > 0.25 and abs(px) < 0.285:
                px += math.copysign(0.095 * tz, px if abs(px) > 0.01 else (1 if sx >= 0 else -1))
            pz = z - 0.02 * math.sin(ang) * tz
            row.append((bm_sk.verts.new((px, py, pz)), ta * 3.0, (1.0 - tz) * 3.0))
        sk_grid.append(row)
    for iz in range(nz_sk):
        for ia in range(na_sk):
            v00, u00, w00 = sk_grid[iz][ia]
            v10, u10, w10 = sk_grid[iz][ia + 1]
            v11, u11, w11 = sk_grid[iz + 1][ia + 1]
            v01, u01, w01 = sk_grid[iz + 1][ia]
            f = bm_sk.faces.new((v00, v10, v11, v01))
            f.smooth = True
            for loop, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                loop[uv_sk].uv = uv
    sk_me = bpy.data.meshes.new("Hero_Cherkesska_Skirt_Mesh")
    bm_sk.to_mesh(sk_me)
    bm_sk.free()
    cherk_skirt = bpy.data.objects.new("Hero_Cherkesska_Skirt", sk_me)
    bpy.context.collection.objects.link(cherk_skirt)
    cherk_skirt.data.materials.append(mats["cherkesska"])
    sol_sk = cherk_skirt.modifiers.new("Solidify", "SOLIDIFY")
    sol_sk.thickness = 0.009
    bpy.context.view_layer.objects.active = cherk_skirt
    bpy.ops.object.modifier_apply(modifier=sol_sk.name)
    smooth_mesh(cherk_skirt)
    rider_objs.append(cherk_skirt)

    # D. 18 Kubachi Silver Gazyrs Raycasted Flush onto Chest
    bpy.context.view_layer.update()
    cherk_bvh = BVHTree.FromObject(cherk_top, bpy.context.evaluated_depsgraph_get())
    bm_gz = bmesh.new()
    bm_pk = bmesh.new()
    for side_sgn in (-1.0, 1.0):
        for idx in range(9):
            t = idx / 8.0
            gx = side_sgn * (0.064 + t * 0.115)
            gz = 2.025 + t * 0.042
            hit, hnor, _, _ = cherk_bvh.ray_cast(Vector((gx, -0.55, gz)), Vector((0.0, 1.0, 0.0)))
            pos = hit + (hnor if hnor else Vector((0, -1, 0))) * 0.010 if hit else Vector((gx, -0.23, gz))
            rot_m = Matrix.Translation(pos + Vector((0, 0, 0.015))) @ Euler((math.radians(10), math.radians(side_sgn * -14), 0.0)).to_matrix().to_4x4()
            bmesh.ops.create_cone(bm_gz, cap_ends=True, cap_tris=False, segments=12, radius1=0.0052, radius2=0.0058, depth=0.074, matrix=rot_m)
            rot_p = Matrix.Translation(pos + Vector((0, 0.002, 0.002))) @ Euler((math.radians(10), math.radians(side_sgn * -14), 0.0)).to_matrix().to_4x4()
            bmesh.ops.create_cone(bm_pk, cap_ends=True, cap_tris=False, segments=10, radius1=0.0074, radius2=0.0074, depth=0.052, matrix=rot_p)
    gz_me = bpy.data.meshes.new("Hero_Gazyrs_Mesh")
    bm_gz.to_mesh(gz_me)
    bm_gz.free()
    gazyrs = bpy.data.objects.new("Hero_Gazyrs", gz_me)
    bpy.context.collection.objects.link(gazyrs)
    gazyrs.data.materials.append(mats["kubachi"])
    ensure_box_uv(gazyrs, scale=10.0)
    smooth_mesh(gazyrs)
    pk_me = bpy.data.meshes.new("Hero_Gazyr_Pockets_Mesh")
    bm_pk.to_mesh(pk_me)
    bm_pk.free()
    g_pockets = bpy.data.objects.new("Hero_Gazyr_Pockets", pk_me)
    bpy.context.collection.objects.link(g_pockets)
    g_pockets.data.materials.append(mats["cherkesska"])
    ensure_box_uv(g_pockets, scale=6.2)
    smooth_mesh(g_pockets)
    rider_objs.extend([gazyrs, g_pockets])

    # Baysungur Leather Combat Cross-Straps & Saddle Lashings
    if spec["has_combat_straps"]:
        bm_cs = bmesh.new()

        def surf_pt(x, z, off=0.011):
            hit, hnor, _, _ = cherk_bvh.ray_cast(Vector((x, -0.58, z)), Vector((0.0, 1.0, 0.0)))
            if hit:
                return hit + (hnor if hnor else Vector((0, -1, 0))) * off
            return Vector((x, -0.23, z))

        def back_pt(x, z, off=0.011):
            hit, hnor, _, _ = cherk_bvh.ray_cast(Vector((x, 0.36, z)), Vector((0.0, -1.0, 0.0)))
            if hit:
                return hit + (hnor if hnor else Vector((0, 1, 0))) * off
            return Vector((x, 0.05, z))

        # Diagonal chest cross-straps
        for s_lr in (-1.0, 1.0):
            pts_f = [surf_pt(s_lr * (-0.11 + t * 0.25), 2.22 - t * 0.41, 0.014) for t in (0.0, 0.2, 0.45, 0.72, 1.0)]
            pts_b = [back_pt(s_lr * (-0.11 + t * 0.25), 2.22 - t * 0.41, 0.014) for t in (0.0, 0.25, 0.5, 0.75, 1.0)]
            add_tube(bm_cs, pts_f, radius=0.011, n_ring=8, scale_xy=(1.2, 0.42))
            add_tube(bm_cs, pts_b, radius=0.011, n_ring=8, scale_xy=(1.2, 0.42))
        # Smoothly curved saddle lashings anchoring waist/thigh/stump flush against skirt & saddle
        for l_pts in [
            [Vector((-0.14, -0.22, 1.80)), Vector((-0.12, -0.26, 1.75)), Vector((-0.09, -0.30, 1.71)), Vector((-0.04, -0.32, 1.68))],
            [Vector((0.14, -0.20, 1.80)), Vector((0.12, -0.25, 1.75)), Vector((0.09, -0.29, 1.71)), Vector((0.04, -0.32, 1.68))],
            [Vector((-0.18, -0.05, 1.80)), Vector((-0.20, 0.00, 1.74)), Vector((-0.19, 0.05, 1.69)), Vector((-0.16, 0.09, 1.65))],
            [Vector((0.18, -0.05, 1.80)), Vector((0.20, 0.00, 1.74)), Vector((0.19, 0.05, 1.68)), Vector((0.17, 0.08, 1.64))],
            [Vector((0.22, -0.18, 1.48)), Vector((0.23, -0.22, 1.40)), Vector((0.24, -0.25, 1.32))],
        ]:
            add_tube(bm_cs, l_pts, radius=0.009, n_ring=8, scale_xy=(1.2, 0.45))

        cs_me = bpy.data.meshes.new("Hero_Combat_Straps_Mesh")
        bm_cs.to_mesh(cs_me)
        bm_cs.free()
        c_straps = bpy.data.objects.new("Hero_Combat_Straps", cs_me)
        bpy.context.collection.objects.link(c_straps)
        c_straps.data.materials.append(mats["saddle_leather"])
        ensure_box_uv(c_straps, scale=3.5)
        smooth_mesh(c_straps)
        rider_objs.append(c_straps)

    # F. Domed Shaggy Dark Papakha (+ Optional Turban for Hadji Murad)
    pp_center = Vector((eye_center.x + 0.008, eye_center.y + 0.105, eye_center.z + 0.036))
    bm_pp = bmesh.new()
    nz_p, na_p = 10, 28
    pgrid = []
    for iz in range(nz_p + 1):
        tz = iz / nz_p
        dome = -0.022 * max(0.0, (tz - 0.72) / 0.28) ** 2
        r_p = 0.112 + 0.018 * math.sin(tz * math.pi * 0.75) + dome
        z_p = -0.03 + tz * 0.23
        row = []
        for ia in range(na_p + 1):
            a = (ia / na_p) * math.pi * 2.0
            tuft = 0.011 * math.sin(a * 7.0 + tz * 9.0) + 0.006 * math.cos(a * 13.0 - tz * 6.0)
            row.append(bm_pp.verts.new((math.cos(a) * (r_p + tuft), math.sin(a) * (r_p * 1.12 + tuft), z_p)))
        pgrid.append(row)
    for iz in range(nz_p):
        for ia in range(na_p):
            f = bm_pp.faces.new((pgrid[iz][ia], pgrid[iz][ia + 1], pgrid[iz + 1][ia + 1], pgrid[iz + 1][ia]))
            f.smooth = True
    top_cap = bm_pp.verts.new((0, 0, 0.202))
    for ia in range(na_p):
        f = bm_pp.faces.new((pgrid[-1][ia], pgrid[-1][ia + 1], top_cap))
        f.smooth = True
    pp_me = bpy.data.meshes.new("Hero_Papakha_Mesh")
    bm_pp.to_mesh(pp_me)
    bm_pp.free()
    papakha = bpy.data.objects.new("Hero_Papakha", pp_me)
    bpy.context.collection.objects.link(papakha)
    papakha.location = pp_center
    papakha.rotation_euler = Euler((math.radians(-16), 0.0, math.radians(-8)), "XYZ")
    bpy.context.view_layer.objects.active = papakha
    bpy.ops.object.select_all(action="DESELECT")
    papakha.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    papakha.data.materials.append(mats["papakha"])
    ensure_box_uv(papakha, scale=6.2)
    smooth_mesh(papakha)
    rider_objs.append(papakha)

    bm_pf = bmesh.new()
    uv_pf = bm_pf.loops.layers.uv.new("UVMap")
    for k in range(20):
        a = (k / 20.0) * math.pi * 2.0
        a2 = ((k + 1.25) / 20.0) * math.pi * 2.0
        for layer_z, r_off in [(0.11, 0.128), (0.175, 0.140)]:
            p0 = pp_center + Vector((math.cos(a) * r_off, math.sin(a) * r_off * 1.12, layer_z))
            p1 = pp_center + Vector((math.cos(a2) * r_off, math.sin(a2) * r_off * 1.12, layer_z))
            p2 = p1 + Vector((math.cos(a2) * 0.018, math.sin(a2) * 0.018, 0.052))
            p3 = p0 + Vector((math.cos(a) * 0.018, math.sin(a) * 0.018, 0.052))
            f = bm_pf.faces.new((bm_pf.verts.new(p0), bm_pf.verts.new(p1), bm_pf.verts.new(p2), bm_pf.verts.new(p3)))
            f.smooth = True
            for loop, uv in zip(f.loops, [(0, 1), (1, 1), (1, 0), (0, 0)]):
                loop[uv_pf].uv = uv
    pf_me = bpy.data.meshes.new("Hero_Papakha_FurFringe_Mesh")
    bm_pf.to_mesh(pf_me)
    bm_pf.free()
    pp_fringe = bpy.data.objects.new("Hero_Papakha_FurFringe", pf_me)
    bpy.context.collection.objects.link(pp_fringe)
    pp_fringe.data.materials.append(mats["fur_cards"])
    rider_objs.append(pp_fringe)

    if spec["has_turban"]:
        bm_tb = bmesh.new()
        for rz, tilt_x, tilt_y, rad_xy in [
            (-0.008, 0.10, -0.05, 0.132),
            (0.012, -0.06, 0.05, 0.136),
            (0.032, 0.06, 0.04, 0.138),
            (0.050, -0.05, -0.04, 0.134),
        ]:
            tgrid = []
            n_c, n_a = 10, 28
            rot_r = Euler((math.radians(-16) + tilt_x, tilt_y, math.radians(-8)), "XYZ").to_matrix()
            for ia in range(n_a + 1):
                a = (ia / n_a) * math.pi * 2.0
                row = []
                for ic in range(n_c):
                    ac = (ic / n_c) * math.pi * 2.0
                    cr_r = 0.012 + 0.002 * math.sin(a * 5.0)
                    cr_z = 0.018
                    lx = math.cos(a) * (rad_xy + math.cos(ac) * cr_r)
                    ly = math.sin(a) * (rad_xy * 1.13 + math.cos(ac) * cr_r)
                    lz = rz + math.sin(ac) * cr_z
                    row.append(bm_tb.verts.new(pp_center + rot_r @ Vector((lx, ly, lz))))
                tgrid.append(row)
            for ia in range(n_a):
                for ic in range(n_c):
                    icn = (ic + 1) % n_c
                    f = bm_tb.faces.new((tgrid[ia][ic], tgrid[ia + 1][ic], tgrid[ia + 1][icn], tgrid[ia][icn]))
                    f.smooth = True
        tail_pts = [
            pp_center + Vector((0.105, 0.055, -0.01)),
            pp_center + Vector((0.140, 0.082, -0.10)),
            pp_center + Vector((0.165, 0.105, -0.18)),
            pp_center + Vector((0.185, 0.125, -0.25)),
        ]
        for i in range(len(tail_pts) - 1):
            a, b = tail_pts[i], tail_pts[i + 1]
            wv = Vector((0.02, -0.042 * (1.0 + i * 0.15), 0.0))
            f = bm_tb.faces.new((bm_tb.verts.new(a - wv), bm_tb.verts.new(a + wv), bm_tb.verts.new(b + wv * 1.1), bm_tb.verts.new(b - wv * 1.1)))
            f.smooth = True
        tb_me = bpy.data.meshes.new("Hero_Turban_Mesh")
        bm_tb.to_mesh(tb_me)
        bm_tb.free()
        turban = bpy.data.objects.new("Hero_Turban", tb_me)
        bpy.context.collection.objects.link(turban)
        turban.data.materials.append(mats["turban"])
        sol_tb = turban.modifiers.new("Solidify", "SOLIDIFY")
        sol_tb.thickness = 0.007
        bpy.context.view_layer.objects.active = turban
        bpy.ops.object.modifier_apply(modifier=sol_tb.name)
        ensure_box_uv(turban, scale=5.5)
        smooth_mesh(turban)
        rider_objs.append(turban)

    # Helper snapping smoothly to pre-pruned head surface
    mouth_z = nose_tip.z - 0.026
    jaw_y = nose_tip.y + 0.036

    def snap_head(pt, out_off):
        best_v, best_n = head_verts[0]
        best_d2 = (best_v - pt).length_squared
        for vco, vnor in head_verts[1:]:
            d2 = (vco - pt).length_squared
            if d2 < best_d2:
                best_d2 = d2
                best_v, best_n = vco, vnor
        return best_v + best_n * out_off, best_n

    # Optional Baysungur Left Eye Patch + Diagonal Strap
    if spec["has_eyepatch"]:
        bm_ep = bmesh.new()
        el_c = eye_l_center
        # Dome cup covering left eye socket cleanly
        nu_p, nv_p = 10, 14
        p_verts = []
        for iv in range(nv_p):
            a = (iv / nv_p) * math.pi * 2.0
            ca, sa_a = math.cos(a), math.sin(a)
            ring = []
            for ir in range(1, 5):
                tr = ir / 4.0
                px = el_c.x + ca * 0.021 * tr
                pz = el_c.z + sa_a * 0.017 * tr
                py = el_c.y - 0.0165 - 0.005 * (1.0 - tr * tr)
                ring.append(bm_ep.verts.new((px, py, pz)))
            p_verts.append(ring)
        c_v = bm_ep.verts.new((el_c.x, el_c.y - 0.022, el_c.z))
        for iv in range(nv_p):
            ivn = (iv + 1) % nv_p
            bm_ep.faces.new((c_v, p_verts[iv][0], p_verts[ivn][0])).smooth = True
            for ir in range(3):
                f = bm_ep.faces.new((p_verts[iv][ir], p_verts[iv][ir + 1], p_verts[ivn][ir + 1], p_verts[ivn][ir]))
                f.smooth = True
        bmesh.ops.recalc_face_normals(bm_ep, faces=bm_ep.faces)
        ep_me = bpy.data.meshes.new("Hero_EyePatch_Mesh")
        bm_ep.to_mesh(ep_me)
        bm_ep.free()
        ep_obj = bpy.data.objects.new("Hero_EyePatch", ep_me)
        bpy.context.collection.objects.link(ep_obj)
        ep_obj.data.materials.append(mats["black_leather"])
        sol_ep = ep_obj.modifiers.new("Solidify", "SOLIDIFY")
        sol_ep.thickness = 0.003
        bpy.context.view_layer.objects.active = ep_obj
        bpy.ops.object.modifier_apply(modifier=sol_ep.name)
        ensure_box_uv(ep_obj, scale=8.0)
        smooth_mesh(ep_obj)
        rider_objs.append(ep_obj)

        bm_es = bmesh.new()
        strap_r_guides = [
            Vector((el_c.x - 0.010, el_c.y - 0.018, el_c.z + 0.012)),
            Vector((eye_center.x - 0.002, eye_center.y - 0.032, eye_center.z + 0.024)),
            Vector((eye_center.x - 0.036, eye_center.y - 0.024, eye_center.z + 0.034)),
            Vector((eye_center.x - 0.068, eye_center.y + 0.018, eye_center.z + 0.042)),
            Vector((eye_center.x - 0.074, eye_center.y + 0.060, eye_center.z + 0.044)),
        ]
        strap_l_guides = [
            Vector((el_c.x + 0.014, el_c.y - 0.014, el_c.z + 0.006)),
            Vector((eye_center.x + 0.062, eye_center.y + 0.004, eye_center.z + 0.022)),
            Vector((eye_center.x + 0.075, eye_center.y + 0.044, eye_center.z + 0.036)),
        ]
        add_tube(bm_es, [snap_head(pt, 0.0018)[0] for pt in strap_r_guides], radius=0.0030, n_ring=6, scale_xy=(1.4, 0.5))
        add_tube(bm_es, [snap_head(pt, 0.0018)[0] for pt in strap_l_guides], radius=0.0030, n_ring=6, scale_xy=(1.4, 0.5))
        es_me = bpy.data.meshes.new("Hero_EyePatch_Strap_Mesh")
        bm_es.to_mesh(es_me)
        bm_es.free()
        es_obj = bpy.data.objects.new("Hero_EyePatch_Strap", es_me)
        bpy.context.collection.objects.link(es_obj)
        es_obj.data.materials.append(mats["black_leather"])
        ensure_box_uv(es_obj, scale=8.0)
        smooth_mesh(es_obj)
        rider_objs.append(es_obj)

    # G. Unified 3D Sculpted Beard, Mustache, Eyebrows & Soft Bottom Wisps
    def interp_curve(x, pts):
        if x <= pts[0][0]:
            return pts[0][1]
        for idx in range(len(pts) - 1):
            x0, y0 = pts[idx]
            x1, y1 = pts[idx + 1]
            if x <= x1:
                t = (x - x0) / max(1e-6, x1 - x0)
                t_s = t * t * (3.0 - 2.0 * t)
                return y0 * (1.0 - t_s) + y1 * t_s
        return pts[-1][1]

    d0, d1, d2, d3, d4 = spec["beard_drop"]
    nu_bv, nv_bv = 38, 16
    pivot_y = eye_center.y + 0.095
    front_grid = []
    back_grid = []

    for iu in range(nu_bv + 1):
        s = -1.0 + 2.0 * (iu / nu_bv)
        sa = abs(s)
        ang = s * math.radians(114.0)

        z_top = interp_curve(sa, [
            (0.00, mouth_z - 0.018),
            (0.16, mouth_z - 0.015),
            (0.32, mouth_z - 0.002),
            (0.56, mouth_z + 0.012),
            (0.76, mouth_z + 0.025),
            (0.88, eye_center.z + 0.016),
            (1.00, eye_center.z + 0.044),
        ])
        top_guide = Vector((
            eye_center.x + math.sin(ang) * 0.078,
            jaw_y + 0.010 - math.cos(ang) * 0.056 + (sa ** 1.85) * 0.058,
            z_top,
        ))
        p_top, _ = snap_head(top_guide, -0.002)

        z_bot = interp_curve(sa, [
            (0.00, mouth_z - d0),
            (0.38, mouth_z - d1),
            (0.66, mouth_z - d2),
            (0.85, mouth_z - d3),
            (1.00, mouth_z - d4),
        ])
        z_bot = min(z_bot, p_top.z - 0.045)

        x_bot = eye_center.x + (p_top.x - eye_center.x) * (1.0 - 0.14 * (sa ** 1.6))
        if sa < 0.60:
            y_bot = p_top.y * 0.45 + (-0.256) * 0.55 + 0.005 * (1.0 - sa)
        else:
            y_bot = p_top.y * 0.88 + (-0.236) * 0.12
        if sa < 0.72 and z_bot < mouth_z - 0.075:
            y_bot = min(y_bot, -0.254)

        col_f, col_b = [], []
        for iv in range(nv_bv + 1):
            v = iv / nv_bv
            z_cur = p_top.z * (1.0 - v) + z_bot * v
            x_lin = p_top.x + (x_bot - p_top.x) * (v ** 1.75) + math.sin(s * math.pi * 0.5) * spec["beard_belly"] * math.sin(v * math.pi * 0.85)
            belly = -0.012 * math.sin(v * math.pi * 0.85) * (1.0 - 0.55 * (sa ** 2))
            y_lin = p_top.y * (1.0 - v) + y_bot * v + belly
            p_raw = Vector((x_lin, y_lin, z_cur))

            n_snap = Vector((0.0, -1.0, 0.0))
            hug_w = 0.0
            if v < 0.60:
                p_snapped, n_snap = snap_head(p_raw, 0.0)
                hug_w = 1.0 - ((v / 0.60) ** 1.5)
                p_spine = p_raw.lerp(p_snapped, hug_w)
            else:
                p_spine = p_raw

            if sa < 0.72 and p_spine.z < mouth_z - 0.065:
                p_spine.y = min(p_spine.y, -0.254)

            rad_dir = Vector((p_spine.x - eye_center.x, min(-0.004, p_spine.y - pivot_y), 0.0))
            rad_dir = rad_dir.normalized() if rad_dir.length >= 1e-4 else Vector((0.0, -1.0, 0.0))
            out_dir = rad_dir.lerp(Vector((n_snap.x, n_snap.y, n_snap.z * 0.25)), 0.55 * hug_w)
            out_dir = out_dir.normalized() if out_dir.length >= 1e-4 else rad_dir

            bulge_center = spec["beard_bulge"] * (1.0 - 0.38 * (sa ** 1.4)) + 0.005 * (1.0 - sa)
            v_bulge = math.sin(min(1.0, v * 1.15) * math.pi * 0.72 + 0.06)
            bulge = (-0.001 * (1.0 - v) + bulge_center * v_bulge) * (0.55 + 0.45 * (1.0 - 0.40 * (sa ** 2)))
            if sa < 0.18 and v < 0.18:
                bulge *= 0.35 + 0.65 * max(sa / 0.18, v / 0.18)
            if v == 0.0:
                bulge = -0.001

            w_env = math.sin(min(1.0, v * 1.05) * math.pi) * (0.45 + 0.55 * (1.0 - 0.45 * (sa ** 2)))
            disp_curl = w_env * (
                0.0032 * math.sin(s * 14.0 + math.sin(v * 9.0) * 1.4)
                + 0.0028 * math.cos(v * 20.0 + s * 11.0)
                + 0.0018 * math.sin(s * 26.0 - v * 15.0)
            )
            p_f = p_spine + out_dir * (bulge + disp_curl)
            thick = max(0.004, max(0.003, bulge) * 0.85 + 0.006 * math.sin(v * math.pi))
            p_b = p_f - out_dir * thick
            col_f.append(p_f)
            col_b.append(p_b)
        front_grid.append(col_f)
        back_grid.append(col_b)

    bm_bv = bmesh.new()
    uv_bv = bm_bv.loops.layers.uv.new("UVMap")
    v_f = [[bm_bv.verts.new(p) for p in col] for col in front_grid]
    v_b = [[bm_bv.verts.new(p) for p in col] for col in back_grid]

    def set_bv_uv(face, coords):
        face.smooth = True
        for lp, uv in zip(face.loops, coords):
            lp[uv_bv].uv = uv

    for iu in range(nu_bv):
        u0, u1 = (iu / nu_bv) * 1.45, ((iu + 1) / nu_bv) * 1.45
        for iv in range(nv_bv):
            v0, v1 = 1.0 - (iv / nv_bv) * 1.15, 1.0 - ((iv + 1) / nv_bv) * 1.15
            set_bv_uv(bm_bv.faces.new((v_f[iu][iv], v_f[iu + 1][iv], v_f[iu + 1][iv + 1], v_f[iu][iv + 1])), [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            set_bv_uv(bm_bv.faces.new((v_b[iu + 1][iv], v_b[iu][iv], v_b[iu][iv + 1], v_b[iu + 1][iv + 1])), [(u1, v0), (u0, v0), (u0, v1), (u1, v1)])
    for iu in range(nu_bv):
        u0, u1 = (iu / nu_bv) * 1.45, ((iu + 1) / nu_bv) * 1.45
        set_bv_uv(bm_bv.faces.new((v_b[iu][0], v_b[iu + 1][0], v_f[iu + 1][0], v_f[iu][0])), [(u0, 1.0), (u1, 1.0), (u1, 0.96), (u0, 0.96)])
        set_bv_uv(bm_bv.faces.new((v_f[iu][nv_bv], v_f[iu + 1][nv_bv], v_b[iu + 1][nv_bv], v_b[iu][nv_bv])), [(u0, 0.04), (u1, 0.04), (u1, 0.0), (u0, 0.0)])
    for iv in range(nv_bv):
        v0, v1 = 1.0 - (iv / nv_bv) * 1.15, 1.0 - ((iv + 1) / nv_bv) * 1.15
        set_bv_uv(bm_bv.faces.new((v_b[0][iv], v_f[0][iv], v_f[0][iv + 1], v_b[0][iv + 1])), [(0.0, v0), (0.04, v0), (0.04, v1), (0.0, v1)])
        set_bv_uv(bm_bv.faces.new((v_f[nu_bv][iv], v_b[nu_bv][iv], v_b[nu_bv][iv + 1], v_f[nu_bv][iv + 1])), [(0.96, v0), (1.0, v0), (1.0, v1), (0.96, v1)])
    bmesh.ops.recalc_face_normals(bm_bv, faces=bm_bv.faces)
    bv_me = bpy.data.meshes.new("Hero_Beard_Volume_Mesh")
    bm_bv.to_mesh(bv_me)
    bm_bv.free()
    beard_vol = bpy.data.objects.new("Hero_Beard_Volume", bv_me)
    bpy.context.collection.objects.link(beard_vol)
    beard_vol.data.materials.append(mats["beard_volume"])
    sub_bv = beard_vol.modifiers.new("Subsurf", "SUBSURF")
    sub_bv.levels = 1
    sub_bv.render_levels = 1
    bpy.context.view_layer.objects.active = beard_vol
    bpy.ops.object.modifier_apply(modifier=sub_bv.name)
    smooth_mesh(beard_vol)
    rider_objs.append(beard_vol)

    # Mustache
    bm_ms = bmesh.new()
    uv_ms = bm_ms.loops.layers.uv.new("UVMap")
    nu_ms, nc_ms = 24, 10
    ms_rings = []
    for iu in range(nu_ms + 1):
        s = -1.0 + 2.0 * (iu / nu_ms)
        sa = abs(s)
        sx = -1.0 if s < 0 else 1.0
        mx = eye_center.x + sx * (0.056 * (sa ** 0.90))
        my = (nose_tip.y + 0.007) * (1.0 - sa ** 1.35) + (jaw_y - 0.006) * (sa ** 1.35)
        mz = (mouth_z + 0.014) - 0.017 * (sa ** 1.65)
        cen = Vector((mx, my, mz))
        rz = 0.0062 + 0.0026 * math.sin(sa * math.pi * 0.85) - 0.0034 * (sa ** 3.0)
        ry = 0.0065 + 0.0024 * math.sin(sa * math.pi * 0.85) - 0.0030 * (sa ** 3.0)
        ring = [bm_ms.verts.new(cen + Vector((0.0, math.cos((ic / nc_ms) * math.pi * 2.0) * ry * (1.0 + 0.05 * math.sin(s * 16.0 + ic)), math.sin((ic / nc_ms) * math.pi * 2.0) * rz * (1.0 + 0.05 * math.sin(s * 16.0 + ic))))) for ic in range(nc_ms)]
        ms_rings.append(ring)
    for iu in range(nu_ms):
        u0, u1 = (iu / nu_ms) * 1.2, ((iu + 1) / nu_ms) * 1.2
        for ic in range(nc_ms):
            icn = (ic + 1) % nc_ms
            v0, v1 = ic / nc_ms, (ic + 1) / nc_ms
            f = bm_ms.faces.new((ms_rings[iu][ic], ms_rings[iu + 1][ic], ms_rings[iu + 1][icn], ms_rings[iu][icn]))
            f.smooth = True
            for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_ms].uv = uv
    bm_ms.faces.new(list(reversed(ms_rings[0]))).smooth = True
    bm_ms.faces.new(ms_rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm_ms, faces=bm_ms.faces)
    ms_me = bpy.data.meshes.new("Hero_Mustache_Mesh")
    bm_ms.to_mesh(ms_me)
    bm_ms.free()
    mustache = bpy.data.objects.new("Hero_Mustache", ms_me)
    bpy.context.collection.objects.link(mustache)
    mustache.data.materials.append(mats["beard_volume"])
    sub_ms = mustache.modifiers.new("Subsurf", "SUBSURF")
    sub_ms.levels = 1
    sub_ms.render_levels = 1
    bpy.context.view_layer.objects.active = mustache
    bpy.ops.object.modifier_apply(modifier=sub_ms.name)
    smooth_mesh(mustache)
    rider_objs.append(mustache)

    # Eyebrows (right only if eyepatch covers left brow, or both!)
    bm_eb = bmesh.new()
    uv_eb = bm_eb.loops.layers.uv.new("UVMap")
    brow_sides = (-1.0,) if spec["has_eyepatch"] else (-1.0, 1.0)
    for sx in brow_sides:
        brow_guides = [
            Vector((eye_center.x + sx * 0.011, eye_center.y - 0.028, eye_center.z + 0.012)),
            Vector((eye_center.x + sx * 0.022, eye_center.y - 0.027, eye_center.z + 0.015)),
            Vector((eye_center.x + sx * 0.034, eye_center.y - 0.024, eye_center.z + 0.017)),
            Vector((eye_center.x + sx * 0.045, eye_center.y - 0.018, eye_center.z + 0.014)),
            Vector((eye_center.x + sx * 0.055, eye_center.y - 0.010, eye_center.z + 0.010)),
        ]
        eb_rings = []
        nb = len(brow_guides)
        for bi, bg in enumerate(brow_guides):
            tb = bi / (nb - 1)
            bp, bn = snap_head(bg, 0.0020)
            hz = 0.0042 * (0.45 + 0.55 * math.sin(tb * math.pi))
            hy = 0.0022 * (0.50 + 0.50 * math.sin(tb * math.pi))
            eb_rings.append([bm_eb.verts.new(bp + bn * (math.cos((ic / 6.0) * math.pi * 2.0) * hy) + Vector((0.0, 0.0, math.sin((ic / 6.0) * math.pi * 2.0) * hz))) for ic in range(6)])
        for bi in range(nb - 1):
            for ic in range(6):
                icn = (ic + 1) % 6
                f = bm_eb.faces.new((eb_rings[bi][ic], eb_rings[bi + 1][ic], eb_rings[bi + 1][icn], eb_rings[bi][icn]))
                f.smooth = True
                for lp, uv in zip(f.loops, [(bi * 0.25, ic / 6.0), ((bi + 1) * 0.25, ic / 6.0), ((bi + 1) * 0.25, (ic + 1) / 6.0), (bi * 0.25, (ic + 1) / 6.0)]):
                    lp[uv_eb].uv = uv
        bm_eb.faces.new(list(reversed(eb_rings[0]))).smooth = True
        bm_eb.faces.new(eb_rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm_eb, faces=bm_eb.faces)
    eb_me = bpy.data.meshes.new("Hero_Eyebrows_Mesh")
    bm_eb.to_mesh(eb_me)
    bm_eb.free()
    eyebrows = bpy.data.objects.new("Hero_Eyebrows", eb_me)
    bpy.context.collection.objects.link(eyebrows)
    eyebrows.data.materials.append(mats["beard_volume"])
    sub_eb = eyebrows.modifiers.new("Subsurf", "SUBSURF")
    sub_eb.levels = 1
    sub_eb.render_levels = 1
    bpy.context.view_layer.objects.active = eyebrows
    bpy.ops.object.modifier_apply(modifier=sub_eb.name)
    smooth_mesh(eyebrows)
    rider_objs.append(eyebrows)

    # Bottom wispy fringe locks
    bm_bw = bmesh.new()
    uv_bw = bm_bw.loops.layers.uv.new("UVMap")
    for k in range(20):
        iu_f = 2 + int(round((k / 19.0) * (nu_bv - 4)))
        s = -1.0 + 2.0 * (iu_f / nu_bv)
        p_edge = front_grid[iu_f][nv_bv - 2].lerp(back_grid[iu_f][nv_bv - 2], 0.35)
        wisp_len = 0.024 + 0.008 * math.cos(s * math.pi * 0.5)
        pts_c = [
            p_edge + Vector((0.0, -0.001, 0.012)),
            p_edge + Vector((0.0, -0.003, -wisp_len * 0.32)),
            p_edge + Vector((-s * 0.002, -0.001, -wisp_len * 0.68)),
            p_edge + Vector((-s * 0.004, 0.002, -wisp_len)),
        ]
        rows = []
        for idx, pt in enumerate(pts_c):
            rad = Vector((pt.x - eye_center.x, min(-0.004, pt.y - pivot_y), 0.0))
            tang = rad.cross(Vector((0.0, 0.0, 1.0)))
            tang = tang.normalized() if tang.length > 1e-4 else Vector((1.0, 0.0, 0.0))
            hw = 0.5 * [0.024, 0.023, 0.018, 0.011][idx]
            rows.append((pt - tang * hw, pt + tang * hw))
        v_cs = [1.0, 0.66, 0.33, 0.0]
        for idx in range(3):
            f = bm_bw.faces.new([bm_bw.verts.new(q) for q in (rows[idx][0], rows[idx][1], rows[idx + 1][1], rows[idx + 1][0])])
            f.smooth = True
            for lp, uv in zip(f.loops, [(0.0, v_cs[idx]), (1.0, v_cs[idx]), (1.0, v_cs[idx + 1]), (0.0, v_cs[idx + 1])]):
                lp[uv_bw].uv = uv
    bw_me = bpy.data.meshes.new("Hero_Beard_Wisps_Mesh")
    bm_bw.to_mesh(bw_me)
    bm_bw.free()
    beard_wisps = bpy.data.objects.new("Hero_Beard_Wisps", bw_me)
    bpy.context.collection.objects.link(beard_wisps)
    beard_wisps.data.materials.append(mats["beard_cards"])
    rider_objs.append(beard_wisps)

    # H. Narrow Kubachi Black Belt + Silver Kinzhal
    bm_bl = bmesh.new()
    b_rings = []
    for k in range(28):
        a = (k / 28.0) * math.pi * 2.0
        bx = math.sin(a) * 0.186
        by = -0.095 - math.cos(a) * 0.150
        b_rings.append((Vector((bx, by, 1.795)), Vector((bx, by, 1.825))))
    for k in range(28):
        kn = (k + 1) % 28
        f = bm_bl.faces.new((bm_bl.verts.new(b_rings[k][0]), bm_bl.verts.new(b_rings[kn][0]), bm_bl.verts.new(b_rings[kn][1]), bm_bl.verts.new(b_rings[k][1])))
        f.smooth = True
    bl_me = bpy.data.meshes.new("Hero_Belt_Mesh")
    bm_bl.to_mesh(bl_me)
    bm_bl.free()
    belt = bpy.data.objects.new("Hero_Belt", bl_me)
    bpy.context.collection.objects.link(belt)
    belt.data.materials.append(mats["black_leather"])
    sol_bl = belt.modifiers.new("Solidify", "SOLIDIFY")
    sol_bl.thickness = 0.009
    bpy.context.view_layer.objects.active = belt
    bpy.ops.object.modifier_apply(modifier=sol_bl.name)
    ensure_box_uv(belt, scale=5.0)
    smooth_mesh(belt)
    rider_objs.append(belt)

    bm_kz = bmesh.new()
    kz_pos = Matrix.Translation((-0.01, -0.252, 1.790)) @ Euler((math.radians(8), math.radians(-42), math.radians(10))).to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_kz, cap_ends=True, segments=8, radius1=0.005, radius2=0.021, depth=0.36, matrix=kz_pos @ Matrix.Diagonal((0.55, 1.0, 1.0, 1.0)))
    kz_me = bpy.data.meshes.new("Hero_Kinzhal_Sheath_Mesh")
    bm_kz.to_mesh(kz_me)
    bm_kz.free()
    kinzhal_sh = bpy.data.objects.new("Hero_Kinzhal_Sheath", kz_me)
    bpy.context.collection.objects.link(kinzhal_sh)
    kinzhal_sh.data.materials.append(mats["black_leather"])
    ensure_box_uv(kinzhal_sh, scale=4.0)
    smooth_mesh(kinzhal_sh)
    bm_kh = bmesh.new()
    bmesh.ops.create_cone(bm_kh, cap_ends=True, segments=10, radius1=0.016, radius2=0.020, depth=0.13, matrix=kz_pos @ Matrix.Translation((0, 0, 0.24)) @ Matrix.Diagonal((0.65, 1.0, 1.0, 1.0)))
    bmesh.ops.create_cone(bm_kh, cap_ends=True, segments=10, radius1=0.023, radius2=0.022, depth=0.036, matrix=kz_pos @ Matrix.Translation((0, 0, 0.16)) @ Matrix.Diagonal((0.65, 1.0, 1.0, 1.0)))
    bmesh.ops.create_cone(bm_kh, cap_ends=True, segments=8, radius1=0.005, radius2=0.012, depth=0.072, matrix=kz_pos @ Matrix.Translation((0, 0, -0.165)) @ Matrix.Diagonal((0.55, 1.0, 1.0, 1.0)))
    kh_me = bpy.data.meshes.new("Hero_Kinzhal_Silver_Mesh")
    bm_kh.to_mesh(kh_me)
    bm_kh.free()
    kinzhal_hilt = bpy.data.objects.new("Hero_Kinzhal_Silver", kh_me)
    bpy.context.collection.objects.link(kinzhal_hilt)
    kinzhal_hilt.data.materials.append(mats["kubachi"])
    ensure_box_uv(kinzhal_hilt, scale=8.0)
    smooth_mesh(kinzhal_hilt)
    rider_objs.extend([kinzhal_sh, kinzhal_hilt])

    # I. Guardless Shashka (drawn in Right Hand OR sheathed at Left Hip!)
    want_parts = ("scabbard",) if spec["drawn_shashka"] else ("scabbard", "Handle")
    with bpy.data.libraries.load(SABER_BLEND, link=False) as (df, dt):
        dt.objects = [n for n in df.objects if n in want_parts]
    saber_parts = [o for o in dt.objects if o is not None]
    for o in saber_parts:
        bpy.context.collection.objects.link(o)
        for m in list(o.modifiers):
            bpy.context.view_layer.objects.active = o
            try:
                bpy.ops.object.modifier_apply(modifier=m.name)
            except Exception:
                o.modifiers.remove(m)
    bpy.ops.object.select_all(action="DESELECT")
    for o in saber_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = saber_parts[0]
    bpy.ops.object.join()
    shashka = bpy.context.view_layer.objects.active
    shashka.name = "Hero_Shashka_Scabbard" if spec["drawn_shashka"] else "Hero_Shashka"
    dec_sh = shashka.modifiers.new("Decimate", "DECIMATE")
    dec_sh.ratio = 0.22
    bpy.ops.object.modifier_apply(modifier=dec_sh.name)
    shashka.scale = Vector((0.88, 0.88, 0.88))
    if spec["drawn_shashka"]:
        shashka.rotation_euler = Euler((math.radians(78), math.radians(48), math.radians(-10)), "XYZ")
    else:
        shashka.rotation_euler = Euler((math.radians(76), math.radians(52), math.radians(16)), "XYZ")
    bpy.context.view_layer.objects.active = shashka
    bpy.ops.object.select_all(action="DESELECT")
    shashka.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    max_z_pt = max((v.co for v in shashka.data.vertices), key=lambda pt: pt.z)
    if spec["drawn_shashka"]:
        shashka.location = Vector((0.20, -0.05, 1.77)) - max_z_pt
    else:
        shashka.location = hand_l_pos - max_z_pt + Vector((0.02, -0.02, 0.035))
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    smooth_mesh(shashka)
    rider_objs.append(shashka)

    if spec["drawn_shashka"]:
        rider_objs.extend(build_drawn_shashka(hand_r_pos, wrist_r_c, mats))

    # J. Optional Flintlock Muzzleloader Behind Left Shoulder
    if spec["has_flintlock"]:
        with bpy.data.libraries.load(FLINT_BLEND, link=False) as (df, dt):
            dt.objects = [n for n in df.objects if n not in ("stand back", "stand front") and "Arrow" not in n]
        flint_parts = [o for o in dt.objects if o is not None]
        for o in flint_parts:
            bpy.context.collection.objects.link(o)
            for m in list(o.modifiers):
                bpy.context.view_layer.objects.active = o
                try:
                    bpy.ops.object.modifier_apply(modifier=m.name)
                except Exception:
                    o.modifiers.remove(m)
        bpy.ops.object.select_all(action="DESELECT")
        for o in flint_parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = flint_parts[0]
        bpy.ops.object.join()
        flint = bpy.context.view_layer.objects.active
        flint.name = "Hero_Flintlock_Rifle"
        dec_fl = flint.modifiers.new("Decimate", "DECIMATE")
        dec_fl.ratio = 0.22
        bpy.ops.object.modifier_apply(modifier=dec_fl.name)
        bpy.context.view_layer.objects.active = flint
        bpy.ops.object.select_all(action="DESELECT")
        flint.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        f_center = sum((v.co for v in flint.data.vertices), Vector()) / len(flint.data.vertices)
        for v in flint.data.vertices:
            v.co -= f_center
        z_neg = max(v.co.z for v in flint.data.vertices if v.co.y < -0.3) - min(v.co.z for v in flint.data.vertices if v.co.y < -0.3)
        z_pos = max(v.co.z for v in flint.data.vertices if v.co.y > 0.3) - min(v.co.z for v in flint.data.vertices if v.co.y > 0.3)
        muzzle_local = Vector((0.0, -1.0, 0.0)) if z_neg < z_pos else Vector((0.0, 1.0, 0.0))
        target_muzzle_dir = Vector((0.64, 0.14, 0.75)).normalized()
        q_aim = muzzle_local.rotation_difference(target_muzzle_dir)
        flint.matrix_world = Matrix.Translation((0.16, 0.24, 2.02)) @ q_aim.to_matrix().to_4x4() @ Matrix.Diagonal((1.02, 1.02, 1.02, 1.0))
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        smooth_mesh(flint)
        rider_objs.append(flint)

        bm_sl = bmesh.new()
        add_tube(bm_sl, [
            Vector((0.17, -0.02, 2.23)),
            Vector((0.11, -0.18, 2.15)),
            Vector((-0.02, -0.24, 2.00)),
            Vector((-0.14, -0.18, 1.84)),
            Vector((-0.02, 0.10, 1.79)),
        ], radius=0.011, n_ring=8)
        sl_me = bpy.data.meshes.new("Hero_Rifle_Sling_Mesh")
        bm_sl.to_mesh(sl_me)
        bm_sl.free()
        sling = bpy.data.objects.new("Hero_Rifle_Sling", sl_me)
        bpy.context.collection.objects.link(sling)
        sling.data.materials.append(mats["saddle_leather"])
        ensure_box_uv(sling, scale=3.0)
        smooth_mesh(sling)
        rider_objs.append(sling)

    for ob in rider_objs:
        weight_to_single_bone(ob, arm, "spine.004")

    if spec["reins_mode"] == "right_hand":
        return hand_r_pos + Vector((0.02, -0.01, -0.02))
    elif spec["reins_mode"] == "left_hand":
        return hand_l_pos + Vector((-0.01, -0.01, -0.02))
    return Vector((0.0, -0.31, 1.71))


def create_equine_animations(arm):
    arm.animation_data_create()

    def make_action(name, frame_end, key_fn):
        act = bpy.data.actions.new(name)
        arm.animation_data.action = act
        bpy.context.scene.frame_start = 1
        bpy.context.scene.frame_end = frame_end
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="POSE")
        for pb in arm.pose.bones:
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = Euler((0, 0, 0), "XYZ")
            pb.location = Vector((0, 0, 0))
        for f in range(1, frame_end + 2):
            key_fn(arm.pose.bones, (f - 1) / float(frame_end), f)
        bpy.ops.object.mode_set(mode="OBJECT")
        trk = arm.animation_data.nla_tracks.new()
        trk.name = name
        strip = trk.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end

    def key_idle(pb, t, f):
        ang = t * math.pi * 2.0
        for bname, rx, ry, rz in [
            ("neck.001", 0.025 * math.sin(ang), 0.0, 0.02 * math.sin(ang * 0.5)),
            ("head", -0.035 * math.sin(ang), 0.025 * math.sin(ang), 0.03 * math.cos(ang)),
            ("spine.004", 0.010 * math.sin(ang), 0.0, 0.0),
            ("ear.L", 0.06 * math.sin(ang * 2.0), 0.0, 0.0),
            ("ear.R", 0.05 * math.cos(ang * 2.0), 0.0, 0.0),
        ]:
            if bname in pb:
                pb[bname].rotation_euler = Euler((rx, ry, rz), "XYZ")
                pb[bname].keyframe_insert("rotation_euler", frame=f)

    def key_gallop(pb, t, f):
        a = t * math.pi * 2.0
        if "spine.003" in pb:
            pb["spine.003"].rotation_euler = Euler((0.08 * math.sin(a), 0, 0), "XYZ")
            pb["spine.003"].keyframe_insert("rotation_euler", frame=f)
        if "spine.004" in pb:
            pb["spine.004"].rotation_euler = Euler((0.055 * math.cos(a), 0, 0), "XYZ")
            pb["spine.004"].keyframe_insert("rotation_euler", frame=f)
        if "neck.002" in pb:
            pb["neck.002"].rotation_euler = Euler((0.14 * math.sin(a + 0.4), 0, 0), "XYZ")
            pb["neck.002"].keyframe_insert("rotation_euler", frame=f)
        if "head" in pb:
            pb["head"].rotation_euler = Euler((-0.11 * math.sin(a + 0.4), 0, 0), "XYZ")
            pb["head"].keyframe_insert("rotation_euler", frame=f)
        for (b_up, b_mid, b_low), ph in {
            ("upper_arm.L", "forearm.L", "forefoot.L"): a,
            ("upper_arm.R", "forearm.R", "forefoot.R"): a + 0.85,
            ("thigh.L", "lower_leg.L", "hind_foot.L"): a + math.pi,
            ("thigh.R", "lower_leg.R", "hind_foot.R"): a + math.pi + 0.85,
        }.items():
            s, c = math.sin(ph), math.cos(ph)
            if b_up in pb:
                pb[b_up].rotation_euler = Euler((0.46 * s, 0, 0), "XYZ")
                pb[b_up].keyframe_insert("rotation_euler", frame=f)
            if b_mid in pb:
                pb[b_mid].rotation_euler = Euler((max(-0.15, -0.58 * max(0.0, c + 0.25)), 0, 0), "XYZ")
                pb[b_mid].keyframe_insert("rotation_euler", frame=f)
            if b_low in pb:
                pb[b_low].rotation_euler = Euler((0.28 * s, 0, 0), "XYZ")
                pb[b_low].keyframe_insert("rotation_euler", frame=f)

    make_action("Idle", 48, key_idle)
    make_action("Gallop", 24, key_gallop)
    arm.animation_data.action = None


def render_cycles_beauty(out_png_path):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 1000
    sc.render.resolution_y = 1250
    sc.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("Studio_Overcast_World")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.38, 0.40, 0.41, 1.0)
    bg.inputs["Strength"].default_value = 1.05

    ld = bpy.data.lights.new("SunKey", type="SUN")
    ld.energy = 2.6
    ld.angle = math.radians(14.0)
    sun = bpy.data.objects.new("SunKey", ld)
    sc.collection.objects.link(sun)
    sun.rotation_euler = Euler((math.radians(48), math.radians(18), math.radians(-42)), "XYZ")

    rim_d = bpy.data.lights.new("RimFill", type="AREA")
    rim_d.energy = 45.0
    rim_d.size = 3.5
    rim = bpy.data.objects.new("RimFill", rim_d)
    sc.collection.objects.link(rim)
    rim.location = Vector((2.6, 2.2, 2.7))
    rim.rotation_euler = Euler((math.radians(-62), 0, math.radians(130)), "XYZ")

    bm_g = bmesh.new()
    bmesh.ops.create_circle(bm_g, cap_ends=True, radius=2.8, segments=32)
    gme = bpy.data.meshes.new("GroundPad_Mesh")
    bm_g.to_mesh(gme)
    bm_g.free()
    gobj = bpy.data.objects.new("Studio_Ground", gme)
    sc.collection.objects.link(gobj)
    gmat = bpy.data.materials.new("Ground_Mat")
    gmat.use_nodes = True
    gb = gmat.node_tree.nodes["Principled BSDF"]
    gb.inputs["Base Color"].default_value = (0.21, 0.20, 0.18, 1.0)
    gb.inputs["Roughness"].default_value = 0.94
    gobj.data.materials.append(gmat)

    cam_d = bpy.data.cameras.new("StudioCam")
    cam_d.lens = 85.0
    cam = bpy.data.objects.new("StudioCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = Vector((-2.95, -5.05, 1.85))
    direction = (Vector((0.0, -0.25, 1.48)) - cam.location).normalized()
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"

    sc.render.filepath = out_png_path
    bpy.ops.render.render(write_still=True)
    print("Cycles beauty render saved:", out_png_path)

    for tmp in (sun, rim, gobj, cam):
        bpy.data.objects.remove(tmp, do_unlink=True)


def downscale_images_for_web():
    for img in bpy.data.images:
        w, h = img.size[0], img.size[1]
        if w == 0 or h == 0:
            continue
        if any(k in img.name for k in ("cherkesska", "Horse_", "Horsehair", "shabrack", "beard")):
            cap = 1024
        elif any(k in img.name for k in ("papakha", "burka", "face", "saddle_leather")):
            cap = 512
        else:
            cap = 256
        if w > cap or h > cap:
            try:
                img.scale(min(cap, w), min(cap, h))
            except Exception:
                pass


def main():
    hero_key = parse_hero_arg()
    spec = HERO_SPECS[hero_key]
    h_tex = os.path.join(HEROES_TEX, hero_key)
    out_blend = os.path.join(CACHE, spec["blend"])
    out_glb = os.path.join(REPO, "04_UE5_ImamatWargame", "Assets", spec["glb"])
    out_cycles = os.path.join(ART, spec["cycles_png"])

    bpy.ops.wm.open_mainfile(filepath=HORSE_BLEND)
    arm = bpy.data.objects["Horse (Beige) PL"]
    horse_body = bpy.data.objects["low poly horse" if "low poly horse" in bpy.data.objects else "Horse_Body"]

    eye_h_mat = bpy.data.materials.get("Horse_Eye_Dark")
    if eye_h_mat and eye_h_mat.use_nodes:
        eb = eye_h_mat.node_tree.nodes.get("Principled BSDF")
        if eb:
            eb.inputs["Base Color"].default_value = (0.045, 0.025, 0.015, 1.0)
            eb.inputs["Roughness"].default_value = 0.05

    horse_hair_mat = apply_horse_coat(
        horse_body, arm,
        os.path.join(HORSE_TEX, spec["horse_albedo"]),
        os.path.join(HORSE_TEX, spec["horse_hair"]),
    )

    mats = {
        "cherkesska": make_pbr_mat(
            f"{hero_key}_Cherkesska_Mat",
            os.path.join(h_tex, "cherkesska_diff.png"),
            os.path.join(h_tex, "cherkesska_rough.png"),
            os.path.join(h_tex, "cherkesska_nor.png"),
            rough_val=0.92, nor_str=1.45,
        ),
        "turban": make_pbr_mat(
            f"{hero_key}_Turban_Mat",
            os.path.join(SHAMIL_TEX, "turban_linen_diff.png"),
            os.path.join(SHAMIL_TEX, "turban_linen_rough.png"),
            os.path.join(SHAMIL_TEX, "turban_linen_nor.png"),
            rough_val=0.93, nor_str=1.15,
        ),
        "papakha": make_pbr_mat(
            f"{hero_key}_Papakha_Mat",
            os.path.join(SHAMIL_TEX, "papakha_fur_diff.png"),
            os.path.join(SHAMIL_TEX, "papakha_fur_rough.png"),
            os.path.join(SHAMIL_TEX, "papakha_fur_nor.png"),
            rough_val=0.95, nor_str=1.60,
        ),
        "burka": make_pbr_mat(
            f"{hero_key}_Trousers_Felt_Mat",
            os.path.join(SHAMIL_TEX, "burka_felt_diff.png"),
            os.path.join(SHAMIL_TEX, "burka_felt_rough.png"),
            os.path.join(SHAMIL_TEX, "burka_felt_nor.png"),
            rough_val=0.96, nor_str=1.60,
        ),
        "beshmet": make_pbr_mat(
            f"{hero_key}_Beshmet_Mat",
            os.path.join(h_tex, "beshmet_diff.png"),
            os.path.join(h_tex, "beshmet_rough.png"),
            os.path.join(h_tex, "beshmet_nor.png"),
            rough_val=0.62, nor_str=0.65,
        ),
        "shabrack": make_pbr_mat(
            f"{hero_key}_Shabrack_Mat",
            os.path.join(h_tex, "shabrack_diff.png"),
            os.path.join(h_tex, "shabrack_rough.png"),
            os.path.join(h_tex, "shabrack_nor.png"),
            rough_val=0.88, nor_str=1.0,
        ),
        "saddle_leather": make_pbr_mat(
            f"{hero_key}_Saddle_Leather_Mat",
            os.path.join(SHAMIL_TEX, "saddle_leather_diff.png"),
            os.path.join(SHAMIL_TEX, "saddle_leather_rough.png"),
            os.path.join(SHAMIL_TEX, "saddle_leather_nor.png"),
            rough_val=0.62, nor_str=1.1,
        ),
        "black_leather": make_pbr_mat(
            f"{hero_key}_Black_Leather_Mat",
            os.path.join(SHAMIL_TEX, "black_leather_diff.png"),
            os.path.join(SHAMIL_TEX, "black_leather_rough.png"),
            os.path.join(SHAMIL_TEX, "black_leather_nor.png"),
            rough_val=0.68, nor_str=1.0,
        ),
        "kubachi": make_pbr_mat(
            f"{hero_key}_Kubachi_Silver_Mat",
            os.path.join(SHAMIL_TEX, "kubachi_niello_diff.png"),
            rough_val=0.38, metallic=0.86,
        ),
        "steel": make_pbr_mat(
            f"{hero_key}_Forged_Steel_Mat",
            None, rough_val=0.46, metallic=0.88, base_tint=(0.18, 0.18, 0.19),
        ),
        "blade_steel": make_pbr_mat(
            f"{hero_key}_Blade_Steel_Mat",
            None, rough_val=0.28, metallic=0.92, base_tint=(0.64, 0.66, 0.68),
        ),
        "face": make_pbr_mat(
            f"{hero_key}_Face_Mat",
            os.path.join(h_tex, "face_diff.png"),
            os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"),
            rough_val=0.76,
        ),
        "skin": make_pbr_mat(
            f"{hero_key}_Skin_Mat",
            os.path.join(SHAMIL_TEX, "shamil_skin_diff.png"),
            os.path.join(SHAMIL_TEX, "shamil_skin_rough.png"),
            rough_val=0.76,
        ),
        "eye": make_pbr_mat(
            f"{hero_key}_Eye_Mat",
            os.path.join(SHAMIL_TEX, "shamil_eye_diff.png"),
            rough_val=0.06,
        ),
        "beard_volume": make_pbr_mat(
            f"{hero_key}_Beard_Volume_Mat",
            os.path.join(h_tex, "beard_pbr_diff.png"),
            os.path.join(h_tex, "beard_pbr_rough.png"),
            os.path.join(h_tex, "beard_pbr_nor.png"),
            rough_val=0.76, nor_str=1.65,
        ),
        "beard_cards": make_alpha_card_mat(
            f"{hero_key}_Beard_Cards_Mat",
            os.path.join(h_tex, "beard_cards.png"),
            rough_val=0.76,
        ),
        "fur_cards": make_alpha_card_mat(
            f"{hero_key}_Fur_Cards_Mat",
            os.path.join(SHAMIL_TEX, "dark_fur_cards.png"),
            rough_val=0.94,
        ),
    }

    enhance_horse_mane_both_sides(arm, horse_hair_mat)
    reins_target = pose_and_build_hero(arm, mats, spec)
    build_horse_tack(arm, horse_body, mats, reins_target, spec)
    create_equine_animations(arm)

    render_cycles_beauty(out_cycles)

    total_tris = sum(sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"HERO {hero_key} TOTAL TRIANGLES:", total_tris)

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
    print(f"Exported GLB ({hero_key}): {out_glb} ({os.path.getsize(out_glb)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
