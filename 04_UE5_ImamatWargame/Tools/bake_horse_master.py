#!/usr/bin/env python3
"""
Stage A: Build optimized, glTF/WebGL2-ready Anatomical Arabo-Kabardian Horse Master (.blend)
from BlenderKit Horse (Beige) PL (keeps 51-bone rig, swaps 4.8M strand clutter for crisp
alpha-card mane/forelock/tail, generates white/silver-grey matte horsehair PBR textures,
and preserves UVs cleanly at ~18k tris for Apple M2 8GB / Three.js r187 WebGL2).
"""
import os
import math
import numpy as np

CACHE = "/Users/alibegov/.gemini/antigravity/brain/3d42cc95-faca-463f-8896-c788dca88d3f/scratch/blender_assets"
TEX_DIR = os.path.join(CACHE, "horse_tex")
OUT_BLEND = os.path.join(CACHE, "horse_master_rigged.blend")
SRC_BLEND = os.path.join(CACHE, "blenderkit", "horse_beige_pl.blend")


def generate_studio_horse_textures():
    """Convert raw Beige coat maps into matte White/Silver-Grey stallion PBR + hair card atlas."""
    from PIL import Image, ImageDraw
    os.makedirs(TEX_DIR, exist_ok=True)
    base_img = Image.open(os.path.join(TEX_DIR, "Default_OBJ_Base_color.jpg")).convert("RGB")
    rough_img = Image.open(os.path.join(TEX_DIR, "Default_OBJ_Roughness.jpg")).convert("L")
    norm_dx = Image.open(os.path.join(TEX_DIR, "Default_OBJ_Normal_DirectX.jpg")).convert("RGB")

    # 1. OpenGL Normal + micro horsehair grain
    norm_arr = np.array(norm_dx, dtype=np.float32)
    norm_arr[..., 1] = 255.0 - norm_arr[..., 1]  # DirectX -> OpenGL
    rng = np.random.default_rng(1845)
    h, w = norm_arr.shape[:2]
    # Directional fine hair micro-normal variation (subtle, crisp at close-up)
    hair_noise = rng.normal(0.0, 4.5, (h // 2, w)).repeat(2, axis=0)
    norm_arr[..., 0] = np.clip(norm_arr[..., 0] + hair_noise * 0.7, 0, 255)
    norm_arr[..., 1] = np.clip(norm_arr[..., 1] + hair_noise * 0.4, 0, 255)
    Image.fromarray(norm_arr.astype(np.uint8)).save(os.path.join(TEX_DIR, "Horse_White_Normal.png"))

    # 2. Matte Horsehair Roughness (push coat into natural 0.78-0.93 matte range; hooves ~0.72)
    r_arr = np.array(rough_img, dtype=np.float32) / 255.0
    yy = np.linspace(0.0, 1.0, h)[:, None]
    # Smooth feathered hoof mask ONLY on top 19% where hoof soles/rings live (zero hard seam!)
    hoof_mask = np.clip((0.195 - yy) / 0.03, 0.0, 1.0).astype(np.float32)
    hair_grain = rng.normal(0.0, 0.035, (h, w))
    coat_rough = np.clip(0.80 + (r_arr - 0.5) * 0.22 + hair_grain, 0.75, 0.94)
    hoof_rough = np.clip(0.68 + (r_arr - 0.5) * 0.22 + hair_grain * 0.6, 0.58, 0.84)
    final_rough = (coat_rough * (1.0 - hoof_mask) + hoof_rough * hoof_mask) * 255.0
    Image.fromarray(final_rough.astype(np.uint8)).save(os.path.join(TEX_DIR, "Horse_White_Rough.png"))

    # 3. White / Silver-Grey Arabo-Kabardian Albedo (100% seamless — NO rectangular cuts!)
    b_arr = np.array(base_img, dtype=np.float32) / 255.0
    lum = 0.299 * b_arr[..., 0] + 0.587 * b_arr[..., 1] + 0.114 * b_arr[..., 2]
    # Soft pinkish inner-ear detection purely by redness vs blue (works across entire UV smoothly)
    pink_mask = np.clip((b_arr[..., 0] - b_arr[..., 2] - 0.09) * 5.0, 0.0, 1.0)
    fine_strand = rng.normal(0.0, 0.016, (h // 2, w)).repeat(2, axis=0)

    # Smooth muzzle/nostril slate darkness purely from low original luminance (no hard x/y boxes!)
    # Very dark original areas (nostrils/muzzle/coronet rim) stay soft slate-grey instead of stark black
    dark_skin = np.clip((0.18 - lum) / 0.14, 0.0, 1.0)

    # Silver-white stallion coat preserving all muscle shading, dapples and subtle variation
    coat_val = np.clip(0.84 + (lum - 0.38) * 0.22 + fine_strand, 0.72, 0.95)
    white_rgb = np.stack([
        coat_val * 0.99,
        coat_val * 0.98,
        coat_val * 0.95,
    ], axis=-1)

    # Gentle soft slate-grey around nostrils/eyes/lower pasterns (smoothly blended, zero sharp cutoffs)
    slate_rgb = np.array([0.36, 0.35, 0.37], dtype=np.float32)
    white_rgb = white_rgb * (1.0 - dark_skin[..., None] * 0.52) + slate_rgb * (dark_skin[..., None] * 0.52)

    # Inner ear warm dusty pink-grey
    ear_rgb = np.array([0.65, 0.52, 0.50], dtype=np.float32)
    white_rgb = white_rgb * (1.0 - pink_mask[..., None] * 0.45) + ear_rgb * (pink_mask[..., None] * 0.45)

    # Hooves from top strip
    hoof_rgb = np.stack([
        np.clip(lum * 0.92 + 0.09, 0.20, 0.62),
        np.clip(lum * 0.90 + 0.08, 0.19, 0.59),
        np.clip(lum * 0.84 + 0.07, 0.17, 0.54),
    ], axis=-1)

    final_rgb = white_rgb * (1.0 - hoof_mask[..., None]) + hoof_rgb * hoof_mask[..., None]
    Image.fromarray(np.clip(final_rgb * 255.0, 0, 255).astype(np.uint8)).save(
        os.path.join(TEX_DIR, "Horse_White_Albedo.png")
    )

    # 4. Crisp 1024x1024 Alpha Hair-Card Atlas (top V=1 -> bottom V=0 roots-to-tips)
    W_h, H_h = 1024, 1024
    col = Image.new("RGBA", (W_h, H_h), (236, 232, 222, 0))
    draw = ImageDraw.Draw(col)
    hrng = np.random.default_rng(77)
    for i in range(950):
        x0 = hrng.uniform(0.03 * W_h, 0.97 * W_h)
        y0 = hrng.uniform(0.0, 0.12 * H_h)
        length = hrng.uniform(0.55 * H_h, 0.96 * H_h)
        amp = hrng.uniform(-18.0, 18.0)
        freq = hrng.uniform(0.8, 2.2)
        phase = hrng.uniform(0, 6.28)
        tone = int(hrng.uniform(208, 248))
        alpha_root = int(hrng.uniform(195, 255))
        pts = []
        segs = 18
        for s in range(segs + 1):
            t = s / segs
            px = x0 + math.sin(t * math.pi * freq + phase) * amp * t
            py = y0 + t * length
            pts.append((px, py))
        for s in range(segs):
            t = s / segs
            # Root dense, tip tapered
            a = int(alpha_root * math.sin(min(1.0, (1.0 - t) * 1.15) * math.pi * 0.5))
            c_shade = int(tone * (0.86 + 0.14 * (1.0 - t * 0.5)))
            w_px = max(1, int(round(3.6 * (1.0 - t * 0.68))))
            draw.line([pts[s], pts[s + 1]], fill=(c_shade, int(c_shade * 0.98), int(c_shade * 0.93), a), width=w_px)
    col.save(os.path.join(TEX_DIR, "Horsehair_White_Cards.png"))
    print("Generated studio horse coat + hair-card textures in", TEX_DIR)


def build_clean_horse_blend():
    import bpy
    import bmesh
    from mathutils import Vector

    bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)

    # Remove massive 4.8M hair strand meshes immediately to free RAM
    for name in ["Mesh", "Mesh.001", "Mesh.002"]:
        obj = bpy.data.objects.get(name)
        if obj:
            bpy.data.objects.remove(obj, do_unlink=True)

    horse = bpy.data.objects["low poly horse"]
    arm = bpy.data.objects["Horse (Beige) PL"]

    # Strip hair particle systems & collision modifiers
    for ps in list(horse.particle_systems):
        bpy.context.view_layer.objects.active = horse
        bpy.ops.object.particle_system_remove()
    for m in list(horse.modifiers):
        if m.type in ("PARTICLE_SYSTEM", "COLLISION"):
            horse.modifiers.remove(m)

    # Separate MAT_SLOT 4 (eyeballs) cleanly into a separate Eye object before decimation!
    bpy.context.view_layer.objects.active = horse
    horse.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    horse.active_material_index = 4
    bpy.ops.object.material_slot_select()
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")

    eyes_obj = None
    for o in bpy.data.objects:
        if o != horse and o.type == "MESH" and o.name.startswith("low poly horse"):
            eyes_obj = o
            eyes_obj.name = "Horse_Eyes"
            break

    # Gently decimate body mesh from ~35.8k polys -> ~18k polys preserving UVs and bone weights
    bpy.context.view_layer.objects.active = horse
    dec = horse.modifiers.new("DecimateStudio", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = 0.52
    bpy.ops.object.modifier_apply(modifier=dec.name)
    horse.name = "Horse_Body"

    # Build clean single-image PBR material for Horse_Body (white Arabo-Kabardian coat)
    horse.data.materials.clear()
    coat_mat = bpy.data.materials.new("Horse_White_Coat_Mat")
    coat_mat.use_nodes = True
    nt = coat_mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["IOR"].default_value = 1.45
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.28
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.0

    tex_col = nt.nodes.new("ShaderNodeTexImage")
    tex_col.image = bpy.data.images.load(os.path.join(TEX_DIR, "Horse_White_Albedo.png"))
    tex_rgh = nt.nodes.new("ShaderNodeTexImage")
    tex_rgh.image = bpy.data.images.load(os.path.join(TEX_DIR, "Horse_White_Rough.png"))
    tex_rgh.image.colorspace_settings.name = "Non-Color"
    tex_nor = nt.nodes.new("ShaderNodeTexImage")
    tex_nor.image = bpy.data.images.load(os.path.join(TEX_DIR, "Horse_White_Normal.png"))
    tex_nor.image.colorspace_settings.name = "Non-Color"
    nor_map = nt.nodes.new("ShaderNodeNormalMap")
    nor_map.inputs["Strength"].default_value = 0.85

    nt.links.new(tex_col.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_rgh.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(tex_nor.outputs["Color"], nor_map.inputs["Color"])
    nt.links.new(nor_map.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    horse.data.materials.append(coat_mat)

    # Clean glossy dark horse eyeballs
    if eyes_obj:
        eyes_obj.data.materials.clear()
        eye_mat = bpy.data.materials.new("Horse_Eye_Dark")
        eye_mat.use_nodes = True
        eb = eye_mat.node_tree.nodes["Principled BSDF"]
        eb.inputs["Base Color"].default_value = (0.018, 0.012, 0.008, 1.0)
        eb.inputs["Roughness"].default_value = 0.06
        eyes_obj.data.materials.append(eye_mat)

    # Ensure smooth shading on body and eyes
    for o in [horse, eyes_obj]:
        if o:
            for p in o.data.polygons:
                p.use_smooth = True

    # Build Alpha-Card Mane, Forelock, and Flowing Tail parented to Armature
    hair_mat = bpy.data.materials.new("Horse_White_HairCards_Mat")
    hair_mat.use_nodes = True
    hair_mat.blend_method = "CLIP"
    hair_mat.alpha_threshold = 0.38
    hair_mat.use_backface_culling = False
    hnt = hair_mat.node_tree
    hnt.nodes.clear()
    hout = hnt.nodes.new("ShaderNodeOutputMaterial")
    hbsdf = hnt.nodes.new("ShaderNodeBsdfPrincipled")
    hbsdf.inputs["Roughness"].default_value = 0.72
    if "Specular IOR Level" in hbsdf.inputs:
        hbsdf.inputs["Specular IOR Level"].default_value = 0.35
    htex = hnt.nodes.new("ShaderNodeTexImage")
    htex.image = bpy.data.images.load(os.path.join(TEX_DIR, "Horsehair_White_Cards.png"))
    hnt.links.new(htex.outputs["Color"], hbsdf.inputs["Base Color"])
    hnt.links.new(htex.outputs["Alpha"], hbsdf.inputs["Alpha"])
    hnt.links.new(hbsdf.outputs["BSDF"], hout.inputs["Surface"])

    # Create Mane & Forelock strips along left side of neck crest
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    def add_hair_ribbon(pts, widths, droop_vec, layers=2, bone_name="neck.002"):
        n_segs = len(pts) - 1
        for l_idx in range(layers):
            lat_off = Vector((0.014 * l_idx, 0.0, 0.004 * l_idx))
            rows = []
            for i, p in enumerate(pts):
                t = i / n_segs
                root = p + lat_off
                tip = p + lat_off + droop_vec * widths[i]
                mid = (root + tip) * 0.5 + Vector((0.025, 0.0, 0.01))
                v0 = bm.verts.new(root)
                v1 = bm.verts.new(mid)
                v2 = bm.verts.new(tip)
                rows.append((v0, v1, v2, t))
            for i in range(n_segs):
                a0, a1, a2, u0 = rows[i]
                b0, b1, b2, u1 = rows[i + 1]
                for quad, v_a, v_b in [((a0, b0, b1, a1), 1.0, 0.5), ((a1, b1, b2, a2), 0.5, 0.0)]:
                    f = bm.faces.new(quad)
                    f.smooth = True
                    uvs = [(u0, v_a), (u1, v_a), (u1, v_b), (u0, v_b)]
                    for loop, uv in zip(f.loops, uvs):
                        loop[uv_layer].uv = uv

    # Neck mane sweeping gracefully to left side (+X)
    mane_pts = [
        Vector((0.018, -1.27, 1.93)),
        Vector((0.022, -1.18, 1.91)),
        Vector((0.025, -1.07, 1.85)),
        Vector((0.028, -0.95, 1.76)),
        Vector((0.030, -0.83, 1.66)),
        Vector((0.028, -0.71, 1.59)),
        Vector((0.024, -0.60, 1.56)),
    ]
    mane_w = [0.22, 0.28, 0.34, 0.36, 0.32, 0.26, 0.16]
    add_hair_ribbon(mane_pts, mane_w, Vector((0.17, 0.05, -0.86)), layers=3)

    # Forelock sweeping naturally between ears over forehead
    fore_pts = [
        Vector((-0.028, -1.29, 1.94)),
        Vector((0.0, -1.30, 1.95)),
        Vector((0.028, -1.29, 1.94)),
    ]
    add_hair_ribbon(fore_pts, [0.22, 0.26, 0.21], Vector((0.03, -0.14, -0.92)), layers=2)

    mane_me = bpy.data.meshes.new("Horse_Mane_Mesh")
    bm.to_mesh(mane_me)
    bm.free()
    mane_obj = bpy.data.objects.new("Horse_Mane", mane_me)
    bpy.context.collection.objects.link(mane_obj)
    mane_obj.data.materials.append(hair_mat)
    mane_obj.parent = arm
    # Weight mane vertices to nearest neck/head bone
    vg_names = ["neck.001", "neck.002", "neck.003", "neck.004", "head"]
    for vn in vg_names:
        mane_obj.vertex_groups.new(name=vn)
    for v in mane_obj.data.vertices:
        y = v.co.y
        if y < -1.20:
            mane_obj.vertex_groups["head"].add([v.index], 0.5, "REPLACE")
            mane_obj.vertex_groups["neck.004"].add([v.index], 0.5, "REPLACE")
        elif y < -1.02:
            mane_obj.vertex_groups["neck.003"].add([v.index], 0.65, "REPLACE")
            mane_obj.vertex_groups["neck.004"].add([v.index], 0.35, "REPLACE")
        elif y < -0.86:
            mane_obj.vertex_groups["neck.002"].add([v.index], 0.7, "REPLACE")
            mane_obj.vertex_groups["neck.003"].add([v.index], 0.3, "REPLACE")
        else:
            mane_obj.vertex_groups["neck.001"].add([v.index], 0.85, "REPLACE")
            mane_obj.vertex_groups["spine.006"] if "spine.006" in mane_obj.vertex_groups else mane_obj.vertex_groups.new(name="spine.006")
            mane_obj.vertex_groups["spine.006"].add([v.index], 0.15, "REPLACE")
    am_m = mane_obj.modifiers.new("Armature", "ARMATURE")
    am_m.object = arm

    # Multi-layered Flowing Tail bound cleanly to hip
    bm_t = bmesh.new()
    uv_t = bm_t.loops.layers.uv.new("UVMap")
    tail_root = Vector((0.0, 0.785, 1.485))
    for k in range(6):
        ang = (k / 6.0) * math.pi * 2.0
        dx = math.cos(ang)
        dy = math.sin(ang)
        ring_r = 0.045
        p_mid = tail_root + Vector((dx * 0.07, 0.18 + dy * 0.05, -0.45))
        p_end = tail_root + Vector((dx * 0.09, 0.25 + dy * 0.06, -1.05))
        perp = Vector((-dy, dx, 0.0)) * 0.09
        v00 = bm_t.verts.new(tail_root - perp * 0.45 + Vector((dx, dy, 0)) * ring_r * 0.5)
        v01 = bm_t.verts.new(tail_root + perp * 0.45 + Vector((dx, dy, 0)) * ring_r * 0.5)
        v10 = bm_t.verts.new(p_mid - perp)
        v11 = bm_t.verts.new(p_mid + perp)
        v20 = bm_t.verts.new(p_end - perp * 1.15)
        v21 = bm_t.verts.new(p_end + perp * 1.15)
        for quad, va, vb in [((v00, v01, v11, v10), 1.0, 0.5), ((v10, v11, v21, v20), 0.5, 0.0)]:
            f = bm_t.faces.new(quad)
            f.smooth = True
            for loop, uv in zip(f.loops, [(0.0, va), (1.0, va), (1.0, vb), (0.0, vb)]):
                loop[uv_t].uv = uv
    tail_me = bpy.data.meshes.new("Horse_Tail_Mesh")
    bm_t.to_mesh(tail_me)
    bm_t.free()
    tail_obj = bpy.data.objects.new("Horse_Tail", tail_me)
    bpy.context.collection.objects.link(tail_obj)
    tail_obj.data.materials.append(hair_mat)
    tail_obj.parent = arm
    vg_hip = tail_obj.vertex_groups.new(name="hip")
    vg_hip.add([v.index for v in tail_obj.data.vertices], 1.0, "REPLACE")
    am_t = tail_obj.modifiers.new("Armature", "ARMATURE")
    am_t.object = arm

    # Purge unused data blocks and save compact master horse .blend
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"Saved clean master horse blend: {OUT_BLEND}, body_polys={len(horse.data.polygons)}")


if __name__ == "__main__":
    import sys
    if "--in-blender" in sys.argv:
        build_clean_horse_blend()
    else:
        generate_studio_horse_textures()
