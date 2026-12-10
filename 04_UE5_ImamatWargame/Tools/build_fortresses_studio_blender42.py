#!/usr/bin/env python3
"""
Studio-Grade 1845 Caucasus Architecture & Fortifications Builder (Blender 4.2.9 LTS)
Builds historical museum-quality PBR GLBs + Cycles studio hero renders:
  --variant tower     -> Fortress_Vainakh_Tower_Studio_v1.glb
  --variant mosque    -> Fortress_Salty_Mosque_Studio_v1.glb
  --variant imperial  -> Fortress_Imperial_Bastion_Studio_v1.glb
  --variant capital   -> Fortress_Imamat_Capital_Studio_v1.glb
"""
import os
import sys
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

REPO = "/Users/alibegov/Downloads/Кавказская война"
CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
ART = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f"
TEX_DIR = os.path.join(CACHE, "fortress_tex")

VARIANT_SPECS = {
    "tower": {
        "glb": "Fortress_Vainakh_Tower_Studio_v1.glb",
        "blend": "fortress_tower_studio.blend",
        "cycles_png": "iter43_arch_tower_cycles.png",
        "cam_loc": (-10.6, -11.4, 6.2),
        "cam_target": (0.0, 0.0, 4.15),
        "lens": 45.0,
        "ground_r": 11.5,
    },
    "mosque": {
        "glb": "Fortress_Salty_Mosque_Studio_v1.glb",
        "blend": "fortress_mosque_studio.blend",
        "cycles_png": "iter43_arch_mosque_cycles.png",
        "cam_loc": (-12.2, -12.8, 6.6),
        "cam_target": (-0.25, 0.2, 3.85),
        "lens": 44.0,
        "ground_r": 13.0,
    },
    "imperial": {
        "glb": "Fortress_Imperial_Bastion_Studio_v1.glb",
        "blend": "fortress_imperial_studio.blend",
        "cycles_png": "iter43_arch_imperial_cycles.png",
        "cam_loc": (-12.4, -13.2, 8.2),
        "cam_target": (0.0, 0.0, 1.35),
        "lens": 42.0,
        "ground_r": 16.0,
    },
    "capital": {
        "glb": "Fortress_Imamat_Capital_Studio_v1.glb",
        "blend": "fortress_capital_studio.blend",
        "cycles_png": "iter43_arch_capital_cycles.png",
        "cam_loc": (-13.2, -14.2, 8.8),
        "cam_target": (0.0, 0.0, 1.85),
        "lens": 42.0,
        "ground_r": 16.5,
    },
}


def parse_variant_arg():
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        for i, a in enumerate(args):
            if a == "--variant" and i + 1 < len(args):
                v = args[i + 1].strip().lower()
                if v in VARIANT_SPECS:
                    return v
    return "tower"


def load_img(path, colorspace="sRGB"):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = colorspace
    return im


def make_pbr_mat(
    name,
    tex_prefix=None,
    rough_val=0.82,
    metallic=0.0,
    nor_str=1.0,
    base_tint=None,
    specular_val=0.28,
    emit_strength=0.0,
    has_emissive=False,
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

    if tex_prefix:
        diff_p = os.path.join(TEX_DIR, f"{tex_prefix}_Albedo.png")
        rough_p = os.path.join(TEX_DIR, f"{tex_prefix}_Roughness.png")
        nor_p = os.path.join(TEX_DIR, f"{tex_prefix}_Normal.png")
        em_p = os.path.join(TEX_DIR, f"{tex_prefix}_Emissive.png")

        if os.path.exists(diff_p):
            td = nt.nodes.new("ShaderNodeTexImage")
            td.image = load_img(diff_p, "sRGB")
            if base_tint:
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                mix.blend_type = "MULTIPLY"
                mix.inputs["Factor"].default_value = 1.0
                mix.inputs[7].default_value = (base_tint[0], base_tint[1], base_tint[2], 1.0)
                nt.links.new(td.outputs["Color"], mix.inputs[6])
                nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
            else:
                nt.links.new(td.outputs["Color"], bsdf.inputs["Base Color"])

        if os.path.exists(rough_p):
            tr = nt.nodes.new("ShaderNodeTexImage")
            tr.image = load_img(rough_p, "Non-Color")
            nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])

        if os.path.exists(nor_p):
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = load_img(nor_p, "Non-Color")
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = nor_str
            nt.links.new(tn.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

        if has_emissive and os.path.exists(em_p) and "Emission Color" in bsdf.inputs:
            te = nt.nodes.new("ShaderNodeTexImage")
            te.image = load_img(em_p, "sRGB")
            nt.links.new(te.outputs["Color"], bsdf.inputs["Emission Color"])
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emit_strength
    elif base_tint:
        bsdf.inputs["Base Color"].default_value = (base_tint[0], base_tint[1], base_tint[2], 1.0)

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_shared_materials():
    return {
        "ashlar": make_pbr_mat("Ashlar_Limestone", "Ashlar_Limestone", rough_val=0.86, metallic=0.0, nor_str=1.1, specular_val=0.22),
        "ashlar_dark": make_pbr_mat("Ashlar_Dark", "Ashlar_Limestone", rough_val=0.88, metallic=0.0, nor_str=1.15, base_tint=(0.74, 0.72, 0.70), specular_val=0.18),
        "mosque_stone": make_pbr_mat("Warm_MosqueStone", "Warm_MosqueStone", rough_val=0.82, metallic=0.0, nor_str=0.95, specular_val=0.25),
        "slate": make_pbr_mat("Slate_Roof", "Slate_Roof", rough_val=0.68, metallic=0.04, nor_str=1.05, specular_val=0.34),
        "emerald_copper": make_pbr_mat("Emerald_Copper", "Emerald_Copper", rough_val=0.40, metallic=0.24, nor_str=0.9, specular_val=0.48),
        "walnut": make_pbr_mat("Carved_Walnut", "Carved_Walnut", rough_val=0.74, metallic=0.0, nor_str=0.95, specular_val=0.26),
        "oak_pale": make_pbr_mat("Oak_Timber", "Carved_Walnut", rough_val=0.80, metallic=0.0, nor_str=0.85, base_tint=(1.22, 1.12, 0.96), specular_val=0.22),
        "brick": make_pbr_mat("Imperial_RedBrick", "Imperial_RedBrick", rough_val=0.84, metallic=0.0, nor_str=1.0, specular_val=0.22),
        "green_iron": make_pbr_mat("Imperial_GreenIron", "Imperial_GreenIron", rough_val=0.44, metallic=0.35, nor_str=0.85, specular_val=0.48),
        "turf": make_pbr_mat("Rampart_Turf", "Rampart_Turf", rough_val=0.90, metallic=0.0, nor_str=1.0, specular_val=0.14),
        "window": make_pbr_mat("Warm_Window_Lattice", "Warm_Window_Lattice", rough_val=0.28, metallic=0.0, nor_str=0.75, emit_strength=1.45, has_emissive=True, specular_val=0.55),
        "bronze": make_pbr_mat("Aged_Bronze", "Aged_Bronze", rough_val=0.42, metallic=0.84, nor_str=0.75, specular_val=0.55),
        "iron": make_pbr_mat("Forged_Iron", "Aged_Bronze", rough_val=0.52, metallic=0.88, nor_str=0.80, base_tint=(0.35, 0.36, 0.38), specular_val=0.50),
        "brass": make_pbr_mat("Gilded_Brass", "Gilded_Brass", rough_val=0.28, metallic=0.92, nor_str=0.55, specular_val=0.62),
        "finial_white": make_pbr_mat("Limestone_Finial", "Warm_MosqueStone", rough_val=0.72, metallic=0.0, nor_str=0.5, base_tint=(1.15, 1.14, 1.10), specular_val=0.30),
        "dark_recess": make_pbr_mat("Dark_Embrasure", None, rough_val=0.96, metallic=0.0, base_tint=(0.045, 0.042, 0.040), specular_val=0.08),
    }


def apply_box_uv(obj, scale=0.45):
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


def apply_fit_uv(obj):
    """Per-polygon local projection [0..1] for window panes/doors."""
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        if len(poly.loop_indices) < 3:
            continue
        n = poly.normal.normalized()
        up = Vector((0, 0, 1)) if abs(n.z) < 0.92 else Vector((1, 0, 0))
        t = up.cross(n).normalized()
        b = n.cross(t).normalized()
        pts = [(me.vertices[me.loops[li].vertex_index].co.dot(t), me.vertices[me.loops[li].vertex_index].co.dot(b)) for li in poly.loop_indices]
        us = [p[0] for p in pts]
        vs = [p[1] for p in pts]
        du = max(1e-4, max(us) - min(us))
        dv = max(1e-4, max(vs) - min(vs))
        u0, v0 = min(us), min(vs)
        for li, (pu, pv) in zip(poly.loop_indices, pts):
            uv[li].uv = ((pu - u0) / du, (pv - v0) / dv)


def apply_radial_uv(obj, center_xy=(0.0, 0.0), scale_u=1.0, scale_v=0.45):
    """Seamless cylindrical/radial UV projection for copper domes & conical spires."""
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active.data
    cx, cy = center_xy
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            ang = math.atan2(co.y - cy, co.x - cx)
            uv[li].uv = ((ang / (2.0 * math.pi) + 0.5) * scale_u, co.z * scale_v)


def finalize_part(name, bm, mat, uv_scale=0.45, smooth=True, fit_uv=False, radial_center=None, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if fit_uv:
        apply_fit_uv(obj)
    elif radial_center is not None:
        apply_radial_uv(obj, center_xy=radial_center, scale_u=1.0, scale_v=uv_scale)
    elif uv_scale is not None:
        apply_box_uv(obj, uv_scale)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def add_box(bm, center, size_xyz, rot_euler=(0.0, 0.0, 0.0), bevel_amt=0.015):
    mat = (
        Matrix.Translation(center)
        @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((size_xyz[0], size_xyz[1], size_xyz[2], 1.0))
    )
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    if bevel_amt > 0.0:
        verts = res["verts"]
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel_amt, segments=1, affect="EDGES", clamp_overlap=True)


def add_tapered_frustum(bm, z0, z1, r0x, r0y, r1x, r1y, cx=0.0, cy=0.0, bevel_amt=0.025):
    verts_b = [
        bm.verts.new((cx - r0x, cy - r0y, z0)),
        bm.verts.new((cx + r0x, cy - r0y, z0)),
        bm.verts.new((cx + r0x, cy + r0y, z0)),
        bm.verts.new((cx - r0x, cy + r0y, z0)),
    ]
    verts_t = [
        bm.verts.new((cx - r1x, cy - r1y, z1)),
        bm.verts.new((cx + r1x, cy - r1y, z1)),
        bm.verts.new((cx + r1x, cy + r1y, z1)),
        bm.verts.new((cx - r1x, cy + r1y, z1)),
    ]
    bm.faces.new(verts_b[::-1])
    bm.faces.new(verts_t)
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new([verts_b[i], verts_b[ni], verts_t[ni], verts_t[i]])
    if bevel_amt > 0:
        edges = list({e for v in (verts_b + verts_t) for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel_amt, segments=1, affect="EDGES", clamp_overlap=True)


def add_cyl(bm, p0, p1, r0, r1=None, segs=16, cap_ends=True):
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
    mat = Matrix.Translation((p0 + p1) * 0.5) @ rot
    bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segs,
        radius1=r0,
        radius2=r1,
        depth=length,
        matrix=mat,
    )


def add_pointed_post(bm, base_xy, z0, h, radius=0.085, tilt=(0.0, 0.0), segs=7):
    cx, cy = base_xy
    mat = Matrix.Translation((cx, cy, z0 + h * 0.5)) @ Euler((tilt[0], tilt[1], 0.0), "XYZ").to_matrix().to_4x4()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius * 0.88, depth=h * 0.84, matrix=mat
    )
    tip_z = z0 + h * 0.92
    tip_mat = Matrix.Translation((cx + math.sin(tilt[1]) * h * 0.42, cy - math.sin(tilt[0]) * h * 0.42, tip_z)) @ Euler(
        (tilt[0], tilt[1], 0.0), "XYZ"
    ).to_matrix().to_4x4()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius * 0.88, radius2=0.008, depth=h * 0.24, matrix=tip_mat
    )


def add_crescent_finial(bm, cx, cy, z_base, scale=1.0):
    add_cyl(bm, Vector((cx, cy, z_base)), Vector((cx, cy, z_base + 0.52 * scale)), 0.032 * scale, 0.018 * scale, segs=12)
    for zs, rad in ((0.18, 0.072), (0.34, 0.052)):
        bmesh.ops.create_uvsphere(
            bm,
            u_segments=14,
            v_segments=10,
            radius=rad * scale,
            matrix=Matrix.Translation((cx, cy, z_base + zs * scale)),
        )
    # Crescent crescent moon at tip
    cz = z_base + 0.56 * scale
    cr = 0.14 * scale
    segs = 14
    prev = None
    for i in range(segs + 1):
        ang = math.radians(-125 + (250 * i / segs))
        px = cx + math.sin(ang) * cr
        pz = cz + (1.0 - math.cos(ang)) * cr * 0.95
        r_tube = (0.026 * (1.0 - 0.68 * abs(i - segs / 2) / (segs / 2))) * scale
        pt = Vector((px, cy, pz))
        if prev is not None:
            add_cyl(bm, prev, pt, max(0.008 * scale, r_tube), max(0.008 * scale, r_tube), segs=8)
        prev = pt


def add_cannon_piece(bm_bronze, bm_wood, bm_iron, cx, cy, cz, yaw, scale=1.0):
    rot = Euler((0.0, 0.0, yaw), "XYZ").to_matrix()
    fwd = rot @ Vector((0.0, -1.0, 0.0))
    right = rot @ Vector((1.0, 0.0, 0.0))
    up = Vector((0.0, 0.0, 1.0))

    # Oak cheeks + axle
    for side in (-0.11, 0.11):
        p_c = Vector((cx, cy, cz)) + right * (side * scale) - fwd * (0.28 * scale) + up * (0.16 * scale)
        add_box(bm_wood, p_c, (0.065 * scale, 0.72 * scale, 0.14 * scale), (0.14, 0.0, yaw), bevel_amt=0.008 * scale)
    ax_p0 = Vector((cx, cy, cz)) + right * (-0.28 * scale) + up * (0.16 * scale)
    ax_p1 = Vector((cx, cy, cz)) + right * (+0.28 * scale) + up * (0.16 * scale)
    add_cyl(bm_wood, ax_p0, ax_p1, 0.032 * scale, 0.032 * scale, segs=10)

    # Wheels
    for side in (-0.25, 0.25):
        wc = Vector((cx, cy, cz)) + right * (side * scale) + up * (0.17 * scale)
        # Rim segments + spokes
        segs = 10
        r_w = 0.17 * scale
        for si in range(segs):
            a0 = 2.0 * math.pi * si / segs
            a1 = 2.0 * math.pi * (si + 1) / segs
            p0 = wc + fwd * (math.cos(a0) * r_w) + up * (math.sin(a0) * r_w)
            p1 = wc + fwd * (math.cos(a1) * r_w) + up * (math.sin(a1) * r_w)
            add_cyl(bm_wood, p0, p1, 0.020 * scale, 0.020 * scale, segs=6)
            if si % 2 == 0:
                add_cyl(bm_wood, wc, p0, 0.013 * scale, 0.011 * scale, segs=6)
        add_cyl(bm_iron, wc - right * (0.03 * scale), wc + right * (0.03 * scale), 0.042 * scale, 0.042 * scale, segs=10)

    # Bronze barrel
    b0 = Vector((cx, cy, cz)) - fwd * (0.36 * scale) + up * (0.26 * scale)
    b1 = Vector((cx, cy, cz)) + fwd * (0.64 * scale) + up * (0.30 * scale)
    add_cyl(bm_bronze, b0, b1, 0.088 * scale, 0.062 * scale, segs=14)
    # Cascabel knob & muzzle swell
    bmesh.ops.create_uvsphere(bm_bronze, u_segments=10, v_segments=8, radius=0.052 * scale, matrix=Matrix.Translation(b0 - fwd * (0.05 * scale)))
    add_cyl(bm_bronze, b1 - fwd * (0.05 * scale), b1 + fwd * (0.04 * scale), 0.072 * scale, 0.076 * scale, segs=14)
    # Cannonball pyramid behind carriage
    ball_base = Vector((cx, cy, cz)) - fwd * (0.82 * scale) + right * (0.32 * scale) + up * (0.04 * scale)
    for bx, by in ((-0.04, -0.04), (0.04, -0.04), (-0.04, 0.04), (0.04, 0.04)):
        bmesh.ops.create_uvsphere(
            bm_iron, u_segments=8, v_segments=6, radius=0.042 * scale,
            matrix=Matrix.Translation(ball_base + right * (bx * scale) + fwd * (by * scale)),
        )
    bmesh.ops.create_uvsphere(
        bm_iron, u_segments=8, v_segments=6, radius=0.042 * scale,
        matrix=Matrix.Translation(ball_base + up * (0.062 * scale)),
    )


# ==============================================================================
# 1. VAINAKH / AVAR BATTLE TOWER (БОЕВАЯ КАВКАЗСКАЯ БАШНЯ С МАШИКУЛЯМИ)
# ==============================================================================
def build_tower_studio(mats):
    root = bpy.data.objects.new("Fortress_Vainakh_Tower_Root", None)
    bpy.context.collection.objects.link(root)

    bm_stone = bmesh.new()
    bm_stone_dark = bmesh.new()
    bm_slate = bmesh.new()
    bm_wood = bmesh.new()
    bm_dark = bmesh.new()
    bm_finial = bmesh.new()

    # Underground slope skirt & stepped stone terrace base
    add_tapered_frustum(bm_stone_dark, -0.92, 0.02, 1.88, 1.88, 1.56, 1.56, bevel_amt=0.045)
    add_tapered_frustum(bm_stone, 0.0, 0.38, 1.56, 1.56, 1.38, 1.38, bevel_amt=0.03)

    # 5-tier tapering battered shaft (Z = 0.35..5.65) with recessed belt stringcourses
    tiers = [
        (0.35, 1.55, 1.34, 1.24),
        (1.55, 2.85, 1.24, 1.14),
        (2.85, 4.15, 1.14, 1.04),
        (4.15, 5.55, 1.04, 0.94),
    ]
    for z0, z1, r0, r1 in tiers:
        add_tapered_frustum(bm_stone, z0, z1, r0, r0, r1, r1, bevel_amt=0.026)
        # Subtle stone belt stringcourse molding
        add_box(bm_stone_dark, (0.0, 0.0, z1 - 0.03), (r1 * 2.08, r1 * 2.08, 0.09), bevel_amt=0.015)

        # Alternating dressed corner quoins flush with battered masonry corners
        for q_i in range(3):
            zq = z0 + 0.22 + q_i * ((z1 - z0 - 0.28) / 2.2)
            rq = r0 + (r1 - r0) * ((zq - z0) / (z1 - z0))
            q_w = 0.22 if (q_i % 2 == 0) else 0.16
            for sx in (-1, 1):
                for sy in (-1, 1):
                    add_box(bm_stone_dark, (sx * (rq - q_w * 0.42), sy * (rq - q_w * 0.42), zq), (q_w, q_w, 0.20), bevel_amt=0.012)

    # Recessed arched upper doorway (2nd tier, front -Y face) + stone threshold & timber door + ladder
    door_z = 2.05
    door_y = -1.21
    # Door reveal jambs & stone arch ring (voussoirs)
    for sx in (-0.29, 0.29):
        add_box(bm_stone_dark, (sx, door_y - 0.03, door_z - 0.04), (0.14, 0.20, 0.78), bevel_amt=0.014)
    for ai in range(7):
        ang = math.radians(-75 + ai * 25)
        vx = math.sin(ang) * 0.30
        vz = door_z + 0.36 + math.cos(ang) * 0.28
        add_box(bm_stone_dark, (vx, door_y - 0.03, vz), (0.13, 0.22, 0.14), (0.0, -ang, 0.0), bevel_amt=0.01)
    # Threshold step & dark recessed oak door + timber ladder resting below
    add_box(bm_stone_dark, (0.0, door_y - 0.14, door_z - 0.44), (0.64, 0.30, 0.11), bevel_amt=0.012)
    add_box(bm_wood, (0.0, door_y + 0.02, door_z + 0.04), (0.44, 0.08, 0.72), bevel_amt=0.008)
    # Notched traditional mountain timber ladder leading from ground up to 2nd floor door
    for lx in (-0.17, 0.17):
        add_cyl(bm_wood, Vector((lx, -1.68, 0.28)), Vector((lx, door_y - 0.18, door_z - 0.40)), 0.032, 0.026, segs=8)
    for ri in range(6):
        t = (ri + 0.5) / 6.2
        ry = -1.68 + t * (door_y - 0.18 + 1.68)
        rz = 0.28 + t * (door_z - 0.40 - 0.28)
        add_cyl(bm_wood, Vector((-0.18, ry, rz)), Vector((0.18, ry, rz)), 0.018, 0.018, segs=6)

    # Slit loopholes (бойницы) framed cleanly on all 4 walls
    for z_slit, r_slit in ((2.25, 1.20), (3.48, 1.10), (4.82, 0.99)):
        offsets = (-0.34, 0.34) if z_slit > 3.0 else (0.0,)
        for face_ang in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
            if abs(z_slit - 2.25) < 0.1 and abs(face_ang) < 0.01:
                continue  # doorway is here
            rot = Euler((0.0, 0.0, face_ang), "XYZ").to_matrix()
            out_dir = rot @ Vector((0.0, -1.0, 0.0))
            lat_dir = rot @ Vector((1.0, 0.0, 0.0))
            for off in offsets:
                sc = out_dir * (r_slit - 0.01) + lat_dir * off + Vector((0, 0, z_slit))
                add_box(bm_dark, sc, (0.085, 0.08, 0.36), (0.0, 0.0, face_ang), bevel_amt=0.004)
                add_box(bm_stone_dark, sc + out_dir * 0.02 + Vector((0, 0, 0.21)), (0.22, 0.11, 0.075), (0.0, 0.0, face_ang), bevel_amt=0.008)

    # Top defensive gallery & 4 overhanging machicolations (машикули) Z = 5.45..6.35
    add_box(bm_stone, (0.0, 0.0, 5.75), (1.92, 1.92, 0.44), bevel_amt=0.02)
    add_box(bm_stone_dark, (0.0, 0.0, 6.10), (1.76, 1.76, 0.34), bevel_amt=0.015)
    for face_ang in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
        rot = Euler((0.0, 0.0, face_ang), "XYZ").to_matrix()
        out_dir = rot @ Vector((0.0, -1.0, 0.0))
        lat_dir = rot @ Vector((1.0, 0.0, 0.0))
        # Triple stepped stone corbels supporting machicolation
        for c_off in (-0.34, 0.0, 0.34):
            for step_i in range(3):
                c_pos = (
                    out_dir * (0.98 + step_i * 0.09)
                    + lat_dir * c_off
                    + Vector((0, 0, 5.26 + step_i * 0.13))
                )
                add_box(bm_stone_dark, c_pos, (0.14, 0.24 + step_i * 0.06, 0.12), (0.0, 0.0, face_ang), bevel_amt=0.01)
        # Machicolation hooded stone box + murder-hole shadow & parapet arch
        hood_c = out_dir * 1.15 + Vector((0, 0, 5.88))
        add_box(bm_stone, hood_c, (0.92, 0.36, 0.56), (0.0, 0.0, face_ang), bevel_amt=0.016)
        add_box(bm_dark, out_dir * 1.16 + Vector((0, 0, 5.58)), (0.68, 0.22, 0.09), (0.0, 0.0, face_ang), bevel_amt=0.0)
        add_box(bm_wood, out_dir * 1.24 + Vector((0, 0, 5.95)), (0.28, 0.18, 0.24), (0.0, 0.0, face_ang), bevel_amt=0.008)
        # Small embrasure in machicolation shield
        add_box(bm_dark, out_dir * 1.32 + Vector((0, 0, 5.92)), (0.12, 0.08, 0.24), (0.0, 0.0, face_ang), bevel_amt=0.004)
        # Corner parapet merlons
        for m_off in (-0.86, 0.86):
            add_box(bm_stone_dark, out_dir * 0.92 + lat_dir * m_off + Vector((0, 0, 6.18)), (0.28, 0.26, 0.32), (0.0, 0.0, face_ang), bevel_amt=0.014)

    # Stepped Pyramidal Mountain Slate Roof (6 overlapping stone/slate corbel tiers Z = 6.12..7.88)
    for tier_i in range(7):
        t_z0 = 6.12 + tier_i * 0.255
        t_r0 = 1.06 - tier_i * 0.128
        t_r1 = 1.02 - tier_i * 0.128
        add_tapered_frustum(bm_slate, t_z0, t_z0 + 0.23, t_r0, t_r0, max(0.16, t_r1), max(0.16, t_r1), bevel_amt=0.016)
        # Subtle stone cap lip at corner joints
        if tier_i % 2 == 0 and tier_i < 6:
            add_box(bm_stone_dark, (0, 0, t_z0 + 0.04), (t_r0 * 1.98, t_r0 * 1.98, 0.05), bevel_amt=0.008)

    # White Limestone Finial Crown (цIурку) Z = 7.90..8.56
    add_box(bm_finial, (0, 0, 7.94), (0.34, 0.34, 0.16), bevel_amt=0.025)
    add_cyl(bm_finial, Vector((0, 0, 8.00)), Vector((0, 0, 8.54)), 0.15, 0.025, segs=12)
    bmesh.ops.create_uvsphere(bm_finial, u_segments=12, v_segments=8, radius=0.09, matrix=Matrix.Translation((0, 0, 8.56)))

    finalize_part("Tower_Ashlar_Masonry", bm_stone, mats["ashlar"], uv_scale=0.45, parent=root)
    finalize_part("Tower_Stone_Trim", bm_stone_dark, mats["ashlar_dark"], uv_scale=0.50, parent=root)
    finalize_part("Tower_Slate_Roof", bm_slate, mats["slate"], uv_scale=0.72, parent=root)
    finalize_part("Tower_Timber", bm_wood, mats["walnut"], uv_scale=0.90, parent=root)
    finalize_part("Tower_Embrasures", bm_dark, mats["dark_recess"], uv_scale=1.0, smooth=False, parent=root)
    finalize_part("Tower_Finial", bm_finial, mats["finial_white"], uv_scale=0.8, parent=root)
    return root


# ==============================================================================
# 2. SALTY FRIDAY MOSQUE (СОБОРНАЯ МЕЧЕТЬ САЛТЫ 1847: ИЗУМРУДНЫЙ КУПОЛ + МИНАРЕТ)
# ==============================================================================
def build_mosque_studio(mats):
    root = bpy.data.objects.new("Fortress_Salty_Mosque_Root", None)
    bpy.context.collection.objects.link(root)

    bm_mosque_stone = bmesh.new()
    bm_ashlar = bmesh.new()
    bm_copper = bmesh.new()
    bm_walnut = bmesh.new()
    bm_slate = bmesh.new()
    bm_win = bmesh.new()
    bm_brass = bmesh.new()
    bm_dark = bmesh.new()

    # Mountain terrace stone foundation plinth (extends to Z=-0.95m for steep slopes) + courtyard steps
    add_tapered_frustum(bm_ashlar, -0.95, 0.08, 3.85, 3.65, 3.55, 3.35, bevel_amt=0.04)
    add_box(bm_ashlar, (0.0, 0.0, 0.24), (6.80, 6.20, 0.36), bevel_amt=0.025)
    # Stone stairs at front (-Y) entrance
    for s_i in range(4):
        add_box(bm_ashlar, (0.0, -3.22 - s_i * 0.24, 0.34 - s_i * 0.11), (2.25, 0.28, 0.12), bevel_amt=0.012)
    # Low stone courtyard parapet around front veranda wings
    for sx in (-2.55, 2.55):
        add_box(bm_ashlar, (sx, -2.92, 0.56), (1.35, 0.24, 0.38), bevel_amt=0.015)

    # Main prayer hall (5.2m x 4.0m, Z = 0.42..3.35)
    add_box(bm_mosque_stone, (0.0, 0.45, 1.88), (5.10, 4.05, 2.92), bevel_amt=0.03)
    # Molded cornice frieze & corner pilasters
    add_box(bm_ashlar, (0.0, 0.45, 3.38), (5.34, 4.28, 0.20), bevel_amt=0.018)
    for sx in (-2.52, 2.52):
        for sy in (-1.52, 2.44):
            add_box(bm_ashlar, (sx, sy, 1.88), (0.28, 0.28, 2.96), bevel_amt=0.016)

    # Recessed arched stone windows along East, West, North walls + illuminated lattice
    for w_x in (-1.45, 0.0, 1.45):
        add_box(bm_dark, (w_x, 2.46, 1.85), (0.64, 0.06, 1.02), bevel_amt=0.005)
        add_box(bm_win, (w_x, 2.49, 1.85), (0.56, 0.06, 0.94), bevel_amt=0.004)
        add_box(bm_ashlar, (w_x, 2.52, 2.40), (0.82, 0.12, 0.14), bevel_amt=0.01)
    for w_y in (-0.45, 0.55, 1.55):
        for sx in (-2.55, 2.55):
            out_s = 1.0 if sx > 0 else -1.0
            add_box(bm_dark, (sx - out_s * 0.02, w_y, 1.85), (0.06, 0.64, 1.04), bevel_amt=0.004)
            add_box(bm_win, (sx + out_s * 0.02, w_y, 1.85), (0.06, 0.54, 0.94), bevel_amt=0.004)
            add_box(bm_ashlar, (sx + out_s * 0.03, w_y, 2.40), (0.12, 0.80, 0.14), bevel_amt=0.01)
            add_box(bm_ashlar, (sx + out_s * 0.03, w_y, 1.32), (0.12, 0.76, 0.10), bevel_amt=0.008)

    # Carved Walnut Front Veranda (Айван) along -Y (Z = 0.42..3.05, Y = -2.65..-1.55)
    add_box(bm_ashlar, (0.0, -2.12, 0.45), (5.06, 1.15, 0.12), bevel_amt=0.012)
    # Double carved entrance door under veranda
    add_box(bm_walnut, (0.0, -1.56, 1.42), (1.05, 0.12, 1.82), bevel_amt=0.01)
    for dx in (-0.82, 0.82):
        add_box(bm_win, (dx, -1.57, 1.72), (0.48, 0.08, 0.88), bevel_amt=0.004)
    # 5 Chamfered walnut columns + carved bracket capitals + balustrade + veranda lean-to slate roof
    col_xs = [-2.25, -1.12, 0.0, 1.12, 2.25]
    for ci, cx in enumerate(col_xs):
        # Stone plinth block
        add_box(bm_ashlar, (cx, -2.55, 0.56), (0.24, 0.24, 0.20), bevel_amt=0.01)
        add_cyl(bm_walnut, Vector((cx, -2.55, 0.64)), Vector((cx, -2.55, 2.58)), 0.085, 0.072, segs=8)
        # Carved Dagestani capital bolster
        add_box(bm_walnut, (cx, -2.55, 2.66), (0.44, 0.24, 0.14), bevel_amt=0.012)
        if ci < len(col_xs) - 1:
            mx = 0.5 * (cx + col_xs[ci + 1])
            if abs(mx) > 0.65:  # leave center stairs open!
                add_box(bm_walnut, (mx, -2.55, 1.16), (0.98, 0.07, 0.07), bevel_amt=0.006)
                for b_off in (-0.34, -0.17, 0.0, 0.17, 0.34):
                    add_box(bm_walnut, (mx + b_off, -2.55, 0.86), (0.055, 0.055, 0.54), bevel_amt=0.005)
    # Veranda beam & slanted slate canopy roof
    add_box(bm_walnut, (0.0, -2.55, 2.78), (5.05, 0.22, 0.16), bevel_amt=0.01)
    add_box(bm_slate, (0.0, -2.14, 3.04), (5.26, 1.48, 0.14), (-0.24, 0.0, 0.0), bevel_amt=0.015)

    # Low hipped slate skirt on prayer hall roof
    add_tapered_frustum(bm_slate, 3.45, 3.85, 2.68, 2.15, 1.95, 1.65, cx=0.0, cy=0.45, bevel_amt=0.02)

    # Octagonal Drum (Барабан, Z = 3.72..4.42) + 8 arched drum windows
    add_cyl(bm_mosque_stone, Vector((0.0, 0.45, 3.68)), Vector((0.0, 0.45, 4.44)), 1.68, 1.62, segs=8)
    add_cyl(bm_ashlar, Vector((0.0, 0.45, 4.42)), Vector((0.0, 0.45, 4.54)), 1.72, 1.72, segs=16)
    for di in range(8):
        ang = di * (math.pi / 4.0)
        wx = math.cos(ang) * 1.56
        wy = 0.45 + math.sin(ang) * 1.56
        add_box(bm_win, (wx, wy, 4.08), (0.30, 0.12, 0.42), (0.0, 0.0, ang + math.pi * 0.5), bevel_amt=0.004)

    # Ribbed Emerald Patinated Copper Dome (Z = 4.50..6.28)
    dome_segs = 24
    dome_rings = 10
    dome_center = Vector((0.0, 0.45, 4.48))
    ring_verts = []
    for ri in range(dome_rings + 1):
        t = ri / dome_rings
        phi = t * (math.pi * 0.52)
        # Graceful subtle onion-cupola contour
        rad = 1.64 * math.cos(phi) * (1.0 + 0.08 * math.sin(t * math.pi))
        zz = 1.78 * math.sin(phi) ** 0.88
        if ri == dome_rings:
            rad = 0.06
        row = []
        for si in range(dome_segs):
            ang = 2.0 * math.pi * si / dome_segs
            row.append(bm_copper.verts.new(dome_center + Vector((math.cos(ang) * rad, math.sin(ang) * rad, zz))))
        ring_verts.append(row)
    for ri in range(dome_rings):
        r0 = ring_verts[ri]
        r1 = ring_verts[ri + 1]
        for si in range(dome_segs):
            ns = (si + 1) % dome_segs
            bm_copper.faces.new([r0[si], r0[ns], r1[ns], r1[si]])
    # 12 Physical standing copper ribs on the dome
    for rib_i in range(12):
        ang = 2.0 * math.pi * rib_i / 12.0
        prev_pt = None
        for ri in range(1, 9):
            t = ri / 9.0
            phi = t * (math.pi * 0.5)
            rad = 1.655 * math.cos(phi) * (1.0 + 0.08 * math.sin(t * math.pi))
            zz = 1.78 * math.sin(phi) ** 0.88
            pt = dome_center + Vector((math.cos(ang) * rad, math.sin(ang) * rad, zz))
            if prev_pt is not None:
                add_cyl(bm_copper, prev_pt, pt, 0.028, 0.022, segs=6)
            prev_pt = pt
    add_crescent_finial(bm_brass, 0.0, 0.45, 6.22, scale=1.25)

    # Slender Cylindrical Stone Minaret (NW corner, X = -2.28, Y = 2.08, Z = 0.42..8.25)
    mx, my = -2.35, 1.98
    add_box(bm_ashlar, (mx, my, 1.30), (1.18, 1.18, 1.78), bevel_amt=0.025)  # Square base pedestal
    add_cyl(bm_mosque_stone, Vector((mx, my, 2.12)), Vector((mx, my, 6.08)), 0.54, 0.43, segs=18)
    # Slit vertical light vents on shaft
    for vz in (3.25, 4.65):
        add_box(bm_dark, (mx, my - 0.47, vz), (0.09, 0.08, 0.34), bevel_amt=0.003)
    # Corbelled stone Sherefe (balcony) Z = 5.95..6.45
    add_cyl(bm_ashlar, Vector((mx, my, 5.92)), Vector((mx, my, 6.18)), 0.44, 0.72, segs=16)
    add_cyl(bm_mosque_stone, Vector((mx, my, 6.18)), Vector((mx, my, 6.48)), 0.72, 0.72, segs=16)
    # Upper minaret lantern + emerald conical spire + gilded crescent
    add_cyl(bm_mosque_stone, Vector((mx, my, 6.45)), Vector((mx, my, 7.28)), 0.36, 0.34, segs=14)
    for bi in range(6):
        ang = bi * math.pi / 3.0
        add_box(bm_win, (mx + math.cos(ang) * 0.33, my + math.sin(ang) * 0.33, 6.90), (0.16, 0.08, 0.34), (0, 0, ang + math.pi * 0.5), bevel_amt=0.003)
    add_cyl(bm_copper, Vector((mx, my, 7.26)), Vector((mx, my, 8.32)), 0.42, 0.03, segs=16)
    add_crescent_finial(bm_brass, mx, my, 8.30, scale=0.95)

    finalize_part("Mosque_Warm_Stone", bm_mosque_stone, mats["mosque_stone"], uv_scale=0.46, parent=root)
    finalize_part("Mosque_Ashlar_Base", bm_ashlar, mats["ashlar"], uv_scale=0.42, parent=root)
    finalize_part("Mosque_Emerald_Copper", bm_copper, mats["emerald_copper"], uv_scale=0.55, radial_center=(0.0, 0.45), parent=root)
    finalize_part("Mosque_Carved_Walnut", bm_walnut, mats["walnut"], uv_scale=0.95, parent=root)
    finalize_part("Mosque_Slate_Roofs", bm_slate, mats["slate"], uv_scale=0.68, parent=root)
    finalize_part("Mosque_Illuminated_Windows", bm_win, mats["window"], fit_uv=True, smooth=False, parent=root)
    finalize_part("Mosque_Gilded_Brass", bm_brass, mats["brass"], uv_scale=1.0, parent=root)
    finalize_part("Mosque_Recesses", bm_dark, mats["dark_recess"], uv_scale=1.0, smooth=False, parent=root)
    return root


# ==============================================================================
# 3. 5-BASTION IMPERIAL STAR FORTRESS (1845 КРЕПОСТЬ ГРОЗНАЯ / ВНЕЗАПНАЯ)
# ==============================================================================
def build_imperial_fortress_studio(mats):
    root = bpy.data.objects.new("Fortress_Imperial_Bastion_Root", None)
    bpy.context.collection.objects.link(root)

    bm_brick = bmesh.new()
    bm_stone = bmesh.new()
    bm_turf = bmesh.new()
    bm_green_iron = bmesh.new()
    bm_wood = bmesh.new()
    bm_win = bmesh.new()
    bm_bronze = bmesh.new()
    bm_iron = bmesh.new()
    bm_brass = bmesh.new()
    bm_dark = bmesh.new()

    # Sloped outer star-shaped earthen turf glacis + courtyard ground apron + underground skirt (to Z=-0.85m)
    outer_pts = []
    inner_pts = []
    glacis_pts = []
    N_BAST = 5
    for i in range(N_BAST):
        a_tip = -math.pi * 0.5 + (2.0 * math.pi * i / N_BAST)
        a_curt = a_tip + math.pi / N_BAST
        # Pentagonal bastion salient + curtain mid-point
        r_tip = 5.45
        r_shoulder = 4.15
        r_curtain = 3.25
        for ang, rad in ((a_tip - 0.24, r_shoulder), (a_tip, r_tip), (a_tip + 0.24, r_shoulder), (a_curt, r_curtain)):
            outer_pts.append((math.cos(ang) * rad, math.sin(ang) * rad))
            inner_pts.append((math.cos(ang) * (rad - 0.65), math.sin(ang) * (rad - 0.65)))
            glacis_pts.append((math.cos(ang) * (rad + 1.35), math.sin(ang) * (rad + 1.35)))

    # Turf glacis slope from (rad+1.35, Z=-0.85) up to (rad+0.15, Z=0.72) & courtyard floor Z=0.14
    n_p = len(outer_pts)
    g_bot = [bm_turf.verts.new((px, py, -0.85)) for (px, py) in glacis_pts]
    g_top = [bm_turf.verts.new((px * 1.03, py * 1.03, 0.72)) for (px, py) in outer_pts]
    c_floor = [bm_turf.verts.new((px * 0.96, py * 0.96, 0.14)) for (px, py) in inner_pts]
    bm_turf.faces.new(c_floor)
    for i in range(n_p):
        ni = (i + 1) % n_p
        bm_turf.faces.new([g_bot[i], g_bot[ni], g_top[ni], g_top[i]])
        bm_turf.faces.new([g_top[i], g_top[ni], c_floor[ni], c_floor[i]])

    # Red-Brick Bastion & Curtain Revetment Walls + Limestone Coping Parapet (Z = -0.30..1.42)
    b_bot = [bm_brick.verts.new((px * 0.98, py * 0.98, -0.35)) for (px, py) in outer_pts]
    b_top = [bm_brick.verts.new((px * 0.95, py * 0.95, 1.34)) for (px, py) in outer_pts]
    i_top = [bm_brick.verts.new((px, py, 1.34)) for (px, py) in inner_pts]
    i_bot = [bm_brick.verts.new((px, py, 0.12)) for (px, py) in inner_pts]
    for i in range(n_p):
        ni = (i + 1) % n_p
        bm_brick.faces.new([b_bot[i], b_bot[ni], b_top[ni], b_top[i]])
        bm_brick.faces.new([b_top[i], b_top[ni], i_top[ni], i_top[i]])
        bm_brick.faces.new([i_top[i], i_top[ni], i_bot[ni], i_bot[i]])

    # Limestone cap coping + corner stone bartizans (watch turrets) + bronze cannon pieces at all 5 bastions
    for i in range(N_BAST):
        a_tip = -math.pi * 0.5 + (2.0 * math.pi * i / N_BAST)
        # Salient sentry bartizan turret + interior raised stone/turf gun banquette + flanking bronze cannons
        tx = math.cos(a_tip) * 4.88
        ty = math.sin(a_tip) * 4.88
        add_cyl(bm_stone, Vector((tx, ty, 0.82)), Vector((tx, ty, 2.08)), 0.34, 0.38, segs=10)
        add_cyl(bm_green_iron, Vector((tx, ty, 2.08)), Vector((tx, ty, 2.66)), 0.43, 0.03, segs=10)
        # Interior gun banquette terrace inside each bastion face (tucked behind brick revetment)
        bx = math.cos(a_tip) * 3.40
        by = math.sin(a_tip) * 3.40
        add_cyl(bm_stone, Vector((bx, by, 0.10)), Vector((bx, by, 0.90)), 0.72, 0.68, segs=8)
        for fl in (-0.21, 0.21):
            c_ang = a_tip + fl
            cx = math.cos(c_ang) * 3.55
            cy = math.sin(c_ang) * 3.55
            add_cannon_piece(bm_bronze, bm_wood, bm_iron, cx, cy, 0.90, c_ang + math.pi * 0.5, scale=0.80)

    # Triumphal Arched Stone Gatehouse at curtain 0 (SE front curtain, angle ~ -54 deg)
    gate_ang = -math.pi * 0.5 + math.pi / N_BAST
    gx = math.cos(gate_ang) * 3.12
    gy = math.sin(gate_ang) * 3.12
    add_box(bm_stone, (gx, gy, 1.16), (1.85, 1.18, 2.12), (0, 0, gate_ang + math.pi * 0.5), bevel_amt=0.025)
    add_box(bm_stone, (gx, gy, 2.26), (1.98, 1.28, 0.16), (0, 0, gate_ang + math.pi * 0.5), bevel_amt=0.015)
    add_box(bm_green_iron, (gx, gy, 2.48), (1.86, 1.18, 0.28), (0, 0, gate_ang + math.pi * 0.5), bevel_amt=0.02)
    out_g = Vector((math.cos(gate_ang), math.sin(gate_ang), 0.0))
    add_box(bm_dark, (gx + out_g.x * 0.57, gy + out_g.y * 0.57, 0.84), (0.98, 0.10, 1.38), (0, 0, gate_ang + math.pi * 0.5), bevel_amt=0.006)
    add_box(bm_wood, (gx + out_g.x * 0.59, gy + out_g.y * 0.59, 0.80), (0.86, 0.10, 1.28), (0, 0, gate_ang + math.pi * 0.5), bevel_amt=0.008)
    # Stone bridge apron leading out of gatehouse
    add_box(bm_stone, (gx + out_g.x * 1.15, gy + out_g.y * 1.15, 0.12), (1.28, 1.35, 0.22), (0, 0, gate_ang + math.pi * 0.5), bevel_amt=0.014)

    # Central Garrison Compound inside Star Courtyard:
    # A. Main Two-Story Brick & Stone Officer Quarters / Command Building with Green Standing-Seam Hip Roof
    add_box(bm_stone, (0.0, 0.42, 0.36), (3.10, 1.85, 0.46), bevel_amt=0.02)
    add_box(bm_brick, (0.0, 0.42, 1.36), (2.92, 1.68, 1.62), bevel_amt=0.022)
    add_box(bm_stone, (0.0, 0.42, 2.18), (3.08, 1.82, 0.14), bevel_amt=0.015)
    add_tapered_frustum(bm_green_iron, 2.22, 3.12, 1.66, 1.02, 0.92, 0.24, cx=0.0, cy=0.42, bevel_amt=0.02)
    # Brick chimneys
    for ch_x in (-0.85, 0.85):
        add_box(bm_brick, (ch_x, 0.42, 3.22), (0.24, 0.24, 0.56), bevel_amt=0.01)
    # Illuminated arched windows on front/back of command barracks
    for wx in (-0.98, -0.33, 0.33, 0.98):
        for wy in (-0.43, 1.27):
            add_box(bm_win, (wx, wy, 1.05), (0.34, 0.08, 0.48), bevel_amt=0.004)
            add_box(bm_win, (wx, wy, 1.72), (0.34, 0.08, 0.46), bevel_amt=0.004)
            add_box(bm_stone, (wx, wy, 1.98), (0.42, 0.10, 0.08), bevel_amt=0.008)

    # B. Arsenal & Powder Magazine Wing (South-West inside courtyard)
    add_box(bm_stone, (-1.18, -1.25, 0.82), (1.72, 1.18, 1.32), (0, 0, 0.18), bevel_amt=0.02)
    add_tapered_frustum(bm_green_iron, 1.46, 2.18, 0.98, 0.68, 0.52, 0.16, cx=-1.18, cy=-1.25, bevel_amt=0.018)
    add_box(bm_win, (-1.18, -1.85, 0.96), (0.42, 0.08, 0.46), (0, 0, 0.18), bevel_amt=0.004)

    # C. Timber Flagstaff + Anchor Empty at Finial Tip (Z = 5.45m)
    fx, fy = 1.42, -0.95
    add_box(bm_stone, (fx, fy, 0.35), (0.56, 0.56, 0.44), bevel_amt=0.02)
    add_cyl(bm_wood, Vector((fx, fy, 0.54)), Vector((fx, fy, 5.42)), 0.072, 0.036, segs=10)
    bmesh.ops.create_uvsphere(bm_brass, u_segments=10, v_segments=8, radius=0.075, matrix=Matrix.Translation((fx, fy, 5.46)))

    flag_anchor = bpy.data.objects.new("FlagAnchor", None)
    bpy.context.collection.objects.link(flag_anchor)
    flag_anchor.location = (fx, fy, 5.20)
    flag_anchor.parent = root

    finalize_part("Imperial_RedBrick", bm_brick, mats["brick"], uv_scale=0.62, parent=root)
    finalize_part("Imperial_Stone", bm_stone, mats["ashlar"], uv_scale=0.45, parent=root)
    finalize_part("Imperial_Turf", bm_turf, mats["turf"], uv_scale=0.35, parent=root)
    finalize_part("Imperial_GreenIron", bm_green_iron, mats["green_iron"], uv_scale=0.65, parent=root)
    finalize_part("Imperial_Timber", bm_wood, mats["walnut"], uv_scale=0.90, parent=root)
    finalize_part("Imperial_Windows", bm_win, mats["window"], fit_uv=True, smooth=False, parent=root)
    finalize_part("Imperial_Bronze", bm_bronze, mats["bronze"], uv_scale=1.0, parent=root)
    finalize_part("Imperial_Iron", bm_iron, mats["iron"], uv_scale=1.0, parent=root)
    finalize_part("Imperial_Brass", bm_brass, mats["brass"], uv_scale=1.0, parent=root)
    return root


# ==============================================================================
# 4. IMAMAT CAPITAL DARGO-VEDENO (ДИВАН-ХАНА, МЕЧЕТЬ, САКЛИ, ОСТРОГ)
# ==============================================================================
def add_saklya_cluster_piece(bm_stone, bm_stone_dark, bm_walnut, bm_turf, bm_win, cx, cy, z_base, w, d, h, rot_z=0.0, two_story=False):
    rot = Euler((0.0, 0.0, rot_z), "XYZ").to_matrix()
    fwd = rot @ Vector((0.0, -1.0, 0.0))
    right = rot @ Vector((1.0, 0.0, 0.0))
    up = Vector((0.0, 0.0, 1.0))

    # Ground terrace foundation
    add_box(bm_stone_dark, (cx, cy, z_base - 0.18), (w + 0.34, d + 0.34, 0.56), (0, 0, rot_z), bevel_amt=0.02)
    # Stone body
    add_box(bm_stone, (cx, cy, z_base + h * 0.5), (w, d, h), (0, 0, rot_z), bevel_amt=0.025)
    # Flat earthen parapet roof + timber beam ends
    add_box(bm_turf, (cx, cy, z_base + h + 0.06), (w * 0.94, d * 0.94, 0.10), (0, 0, rot_z), bevel_amt=0.01)
    add_box(bm_stone_dark, (cx, cy, z_base + h + 0.04), (w + 0.08, d + 0.08, 0.12), (0, 0, rot_z), bevel_amt=0.012)
    # Chimney
    add_box(bm_stone_dark, (cx + right.x * w * 0.28, cy + right.y * w * 0.28, z_base + h + 0.34), (0.24, 0.24, 0.48), (0, 0, rot_z), bevel_amt=0.01)

    # Carved Walnut Overhanging Ayvan Veranda along front (-Y local)
    ver_d = 0.56
    ver_c = Vector((cx, cy, z_base)) + fwd * (d * 0.5 + ver_d * 0.45)
    add_box(bm_walnut, ver_c + up * (0.12 if not two_story else h * 0.48), (w * 0.96, ver_d, 0.10), (0, 0, rot_z), bevel_amt=0.008)
    add_box(bm_walnut, ver_c + up * (h - 0.05), (w * 1.02, ver_d + 0.12, 0.12), (0, 0, rot_z), bevel_amt=0.01)
    n_posts = max(3, int(round(w / 0.65)))
    for pi in range(n_posts):
        px = -w * 0.42 + pi * ((w * 0.84) / max(1, n_posts - 1))
        p_bot = Vector((cx, cy, z_base + (0.14 if not two_story else h * 0.48))) + fwd * (d * 0.5 + ver_d * 0.82) + right * px
        p_top = Vector((cx, cy, z_base + h - 0.05)) + fwd * (d * 0.5 + ver_d * 0.82) + right * px
        add_cyl(bm_walnut, p_bot, p_top, 0.042, 0.036, segs=8)
    # Balcony railing & glowing windows behind veranda
    add_box(bm_walnut, ver_c + up * ((0.52 if not two_story else h * 0.48 + 0.34)), (w * 0.90, 0.06, 0.06), (0, 0, rot_z), bevel_amt=0.005)
    for wi in range(2 if two_story else 1):
        wz = z_base + h * (0.35 + wi * 0.36 if two_story else 0.55)
        for wx_off in (-w * 0.24, w * 0.24):
            w_p = Vector((cx, cy, wz)) + fwd * (d * 0.51) + right * wx_off
            add_box(bm_win, w_p, (0.28, 0.08, 0.34), (0, 0, rot_z), bevel_amt=0.004)


def build_capital_studio(mats):
    rng = random.Random(184509)
    root = bpy.data.objects.new("Fortress_Imamat_Capital_Root", None)
    bpy.context.collection.objects.link(root)

    bm_stone = bmesh.new()
    bm_stone_dark = bmesh.new()
    bm_mosque_stone = bmesh.new()
    bm_walnut = bmesh.new()
    bm_oak = bmesh.new()
    bm_turf = bmesh.new()
    bm_slate = bmesh.new()
    bm_copper = bmesh.new()
    bm_win = bmesh.new()
    bm_brass = bmesh.new()

    # Sloped/terraced highland citadel ground & underground rocky apron down to Z=-0.95m
    add_tapered_frustum(bm_turf, -0.95, 0.14, 6.45, 5.75, 5.55, 4.95, bevel_amt=0.06)
    add_tapered_frustum(bm_stone_dark, 0.02, 0.42, 4.85, 4.25, 4.55, 3.95, cy=0.35, bevel_amt=0.04)

    # Perimeter Bastion Watchtowers + Dry-Stone Retaining Walls & Sharpened Oak-Log Palisades (Острог)
    perim = [
        (-4.65, -3.55), (0.0, -3.95), (4.55, -3.55),
        (5.05, 0.35), (4.35, 3.95), (0.0, 4.45),
        (-4.35, 3.95), (-5.05, 0.35),
    ]
    n_per = len(perim)
    # Stone bastion towers at alternate corners + gatehouse at south (idx 1)
    for i, (px, py) in enumerate(perim):
        if i in (0, 2, 4, 6):
            add_tapered_frustum(bm_stone, -0.20, 2.35, 0.68, 0.68, 0.56, 0.56, cx=px, cy=py, bevel_amt=0.022)
            # Crenellated merlons
            for mx_s in (-0.42, 0.42):
                for my_s in (-0.42, 0.42):
                    add_box(bm_stone_dark, (px + mx_s, py + my_s, 2.48), (0.24, 0.24, 0.28), bevel_amt=0.012)
        elif i == 1:
            # Front fortified oak & stone arched gatehouse
            for gx in (-0.72, 0.72):
                add_box(bm_stone_dark, (px + gx, py, 0.92), (0.48, 0.56, 1.78), bevel_amt=0.02)
            add_box(bm_stone_dark, (px, py, 1.78), (1.92, 0.56, 0.42), bevel_amt=0.02)
            add_box(bm_walnut, (px, py + 0.05, 0.85), (0.94, 0.14, 1.38), bevel_amt=0.01)

    for i in range(n_per):
        p0 = Vector((perim[i][0], perim[i][1], 0.12))
        p1 = Vector((perim[(i + 1) % n_per][0], perim[(i + 1) % n_per][1], 0.12))
        if i == 0 or i == 1:
            # Leave gap strictly at gatehouse center
            mid = (p0 + p1) * 0.5
            if (p0 - Vector((0.0, -3.95, 0.12))).length < 0.5:
                p0 = Vector((0.88, -3.95, 0.12))
            if (p1 - Vector((0.0, -3.95, 0.12))).length < 0.5:
                p1 = Vector((-0.88, -3.95, 0.12))
        seg_v = p1 - p0
        seg_len = seg_v.length
        if seg_len < 0.4:
            continue
        ang_z = math.atan2(seg_v.y, seg_v.x)
        # Dry-stone dwarf foundation curb + cross timber wales
        mid_pt = (p0 + p1) * 0.5
        add_box(bm_stone_dark, (mid_pt.x, mid_pt.y, 0.28), (seg_len * 0.92, 0.34, 0.52), (0, 0, ang_z), bevel_amt=0.015)
        for wz in (0.72, 1.18):
            add_cyl(bm_oak, p0 + Vector((0, 0, wz)), p1 + Vector((0, 0, wz)), 0.045, 0.045, segs=6)
        # Individual sharpened irregular oak palisade logs!
        steps = max(4, int(seg_len / 0.19))
        for si in range(1, steps):
            frac = si / steps
            lx = p0.x + seg_v.x * frac + rng.uniform(-0.02, 0.02)
            ly = p0.y + seg_v.y * frac + rng.uniform(-0.02, 0.02)
            h_log = rng.uniform(1.38, 1.66)
            add_pointed_post(
                bm_oak,
                (lx, ly),
                0.22,
                h_log,
                radius=rng.uniform(0.062, 0.082),
                tilt=(rng.uniform(-0.035, 0.035), rng.uniform(-0.035, 0.035)),
                segs=7,
            )

    # Central Two-Story U-Shaped DIVAN-KHANA Council Residence (inspired directly by reference!)
    # Main rear hall + left/right forward wings + front walled courtyard
    add_saklya_cluster_piece(bm_stone, bm_stone_dark, bm_walnut, bm_turf, bm_win, 0.0, 0.25, 0.40, 3.45, 1.72, 1.88, rot_z=0.0, two_story=True)
    add_saklya_cluster_piece(bm_stone, bm_stone_dark, bm_walnut, bm_turf, bm_win, -1.28, -0.95, 0.40, 0.98, 1.55, 1.65, rot_z=0.0, two_story=True)
    add_saklya_cluster_piece(bm_stone, bm_stone_dark, bm_walnut, bm_turf, bm_win, 1.28, -0.95, 0.40, 0.98, 1.55, 1.65, rot_z=0.0, two_story=True)
    # Courtyard low wall & central arched gate
    for cx_w in (-0.68, 0.68):
        add_box(bm_stone_dark, (cx_w, -1.72, 0.85), (0.64, 0.24, 0.92), bevel_amt=0.015)
    add_box(bm_stone_dark, (0.0, -1.72, 1.28), (0.96, 0.30, 0.34), bevel_amt=0.015)
    add_box(bm_walnut, (0.0, -1.70, 0.78), (0.58, 0.12, 0.84), bevel_amt=0.008)

    # Upper Terrace Friday Mosque & Minaret behind Divan-Khana (NE side)
    mx, my, mz = 2.05, 2.35, 0.42
    add_box(bm_mosque_stone, (mx, my, mz + 0.92), (2.05, 1.75, 1.84), bevel_amt=0.025)
    add_cyl(bm_mosque_stone, Vector((mx, my, mz + 1.84)), Vector((mx, my, mz + 2.28)), 0.78, 0.76, segs=16)
    add_cyl(bm_stone_dark, Vector((mx, my, mz + 2.24)), Vector((mx, my, mz + 2.34)), 0.82, 0.82, segs=16)
    bmesh.ops.create_uvsphere(bm_copper, u_segments=18, v_segments=12, radius=0.76, matrix=Matrix.Translation((mx, my, mz + 2.26)))
    add_crescent_finial(bm_brass, mx, my, mz + 2.98, scale=0.85)
    # Slender Minaret next to mosque (continuous base -> shaft -> sherefe -> lantern -> spire!)
    minx, miny = 0.78, 2.65
    add_box(bm_stone_dark, (minx, miny, mz + 0.56), (0.68, 0.68, 1.12), bevel_amt=0.015)
    add_cyl(bm_mosque_stone, Vector((minx, miny, mz + 1.10)), Vector((minx, miny, mz + 3.68)), 0.30, 0.24, segs=14)
    add_cyl(bm_stone_dark, Vector((minx, miny, mz + 3.62)), Vector((minx, miny, mz + 3.92)), 0.24, 0.42, segs=14)
    add_cyl(bm_mosque_stone, Vector((minx, miny, mz + 3.88)), Vector((minx, miny, mz + 4.24)), 0.24, 0.22, segs=14)
    add_cyl(bm_copper, Vector((minx, miny, mz + 4.20)), Vector((minx, miny, mz + 4.86)), 0.26, 0.02, segs=14)
    add_crescent_finial(bm_brass, minx, miny, mz + 4.84, scale=0.68)

    # Terraced Surrounding Caucasian Saklyas cascading around the capital slope
    saklya_defs = [
        (-2.95, 1.95, 0.44, 1.75, 1.32, 1.25, 0.18, True),
        (-3.25, -0.55, 0.36, 1.65, 1.25, 1.18, -0.14, False),
        (-2.45, -2.55, 0.32, 1.52, 1.18, 1.10, 0.12, False),
        (2.85, -2.35, 0.32, 1.58, 1.20, 1.14, -0.20, False),
        (3.35, -0.15, 0.38, 1.72, 1.28, 1.22, -0.10, True),
        (-0.85, 2.85, 0.48, 1.62, 1.22, 1.16, 0.06, False),
    ]
    for (sx, sy, sz, sw, sd, sh, srot, ts) in saklya_defs:
        add_saklya_cluster_piece(bm_stone, bm_stone_dark, bm_walnut, bm_turf, bm_win, sx, sy, sz, sw, sd, sh, rot_z=srot, two_story=ts)

    # Oak Standard Pole in front of Divan-Khana + FlagAnchor Empty at finial
    flx, fly = -0.78, -2.28
    add_box(bm_stone_dark, (flx, fly, 0.46), (0.42, 0.42, 0.32), bevel_amt=0.015)
    add_cyl(bm_oak, Vector((flx, fly, 0.56)), Vector((flx, fly, 4.92)), 0.062, 0.032, segs=10)
    add_crescent_finial(bm_brass, flx, fly, 4.88, scale=0.72)

    flag_anchor = bpy.data.objects.new("FlagAnchor", None)
    bpy.context.collection.objects.link(flag_anchor)
    flag_anchor.location = (flx, fly, 4.65)
    flag_anchor.parent = root

    finalize_part("Capital_Ashlar", bm_stone, mats["ashlar"], uv_scale=0.45, parent=root)
    finalize_part("Capital_Stone_Dark", bm_stone_dark, mats["ashlar_dark"], uv_scale=0.48, parent=root)
    finalize_part("Capital_Mosque_Stone", bm_mosque_stone, mats["mosque_stone"], uv_scale=0.48, parent=root)
    finalize_part("Capital_Carved_Walnut", bm_walnut, mats["walnut"], uv_scale=0.90, parent=root)
    finalize_part("Capital_Palisade_Oak", bm_oak, mats["oak_pale"], uv_scale=0.80, parent=root)
    finalize_part("Capital_Earth_Turf", bm_turf, mats["turf"], uv_scale=0.38, parent=root)
    finalize_part("Capital_Slate", bm_slate, mats["slate"], uv_scale=0.65, parent=root)
    finalize_part("Capital_Emerald_Copper", bm_copper, mats["emerald_copper"], uv_scale=0.55, radial_center=(2.05, 2.35), parent=root)
    finalize_part("Capital_Windows", bm_win, mats["window"], fit_uv=True, smooth=False, parent=root)
    finalize_part("Capital_Gilded_Brass", bm_brass, mats["brass"], uv_scale=1.0, parent=root)
    return root


# ==============================================================================
# CYCLES BEAUTY RENDERER & GLB EXPORT
# ==============================================================================
def render_cycles_beauty(spec, out_png_path):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 64
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 900
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("Studio_Arch_World")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.36, 0.42, 0.50, 1.0)
    bg.inputs["Strength"].default_value = 0.95

    ld = bpy.data.lights.new("SunKey", type="SUN")
    ld.energy = 3.2
    ld.angle = math.radians(10.0)
    ld.color = (1.0, 0.94, 0.84)
    sun = bpy.data.objects.new("SunKey", ld)
    sc.collection.objects.link(sun)
    sun.rotation_euler = Euler((math.radians(46), math.radians(-16), math.radians(-48)), "XYZ")

    rl = bpy.data.lights.new("SkyFill", type="SUN")
    rl.energy = 0.85
    rl.angle = math.radians(24.0)
    rl.color = (0.74, 0.85, 1.0)
    rim = bpy.data.objects.new("SkyFill", rl)
    sc.collection.objects.link(rim)
    rim.rotation_euler = Euler((math.radians(118), math.radians(22), math.radians(138)), "XYZ")

    bm_g = bmesh.new()
    bmesh.ops.create_circle(bm_g, cap_ends=True, radius=spec["ground_r"], segments=48)
    gme = bpy.data.meshes.new("StudioGround")
    bm_g.to_mesh(gme)
    bm_g.free()
    gobj = bpy.data.objects.new("StudioGround", gme)
    sc.collection.objects.link(gobj)
    gmat = bpy.data.materials.new("StudioGroundMat")
    gmat.use_nodes = True
    gb = gmat.node_tree.nodes.get("Principled BSDF")
    gb.inputs["Base Color"].default_value = (0.20, 0.21, 0.19, 1.0)
    gb.inputs["Roughness"].default_value = 0.95
    gobj.data.materials.append(gmat)

    cam_d = bpy.data.cameras.new("StudioCam")
    cam_d.lens = spec["lens"]
    cam = bpy.data.objects.new("StudioCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = Vector(spec["cam_loc"])
    direction = (Vector(spec["cam_target"]) - cam.location).normalized()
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
        cap = 1024 if "albedo" in img.name.lower() else 512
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
    mats = build_shared_materials()

    if variant == "tower":
        build_tower_studio(mats)
    elif variant == "mosque":
        build_mosque_studio(mats)
    elif variant == "imperial":
        build_imperial_fortress_studio(mats)
    else:
        build_capital_studio(mats)

    render_cycles_beauty(spec, out_cycles)

    total_tris = sum(
        sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
        for o in bpy.data.objects
        if o.type == "MESH"
    )
    print(f"ARCH {variant} TOTAL TRIANGLES:", total_tris, "MESHES:", len([o for o in bpy.data.objects if o.type == "MESH"]))

    bpy.ops.outliner.orphans_purge(do_recursive=True)
    downscale_images_for_web()
    os.makedirs(CACHE, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)

    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=82,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"Exported GLB ({variant}): {out_glb} ({os.path.getsize(out_glb)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
