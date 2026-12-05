import bpy, bmesh, os, math
import numpy as np
from mathutils import Vector
OUT = os.path.expanduser("~/Documents/Magaña y Sánchez web")

def wood_image(name, light, dark, seed, K=14):
    Wt = Ht = 1024
    rng = np.random.default_rng(seed)
    x = np.linspace(0, 1, Wt, endpoint=False)[None, :]; y = np.linspace(0, 1, Ht, endpoint=False)[:, None]
    warp = np.zeros((Ht, Wt))
    for _ in range(6):
        fx = rng.integers(1, 4); fy = rng.integers(0, 3); a = rng.uniform(0.0015, 0.005)
        warp += a*np.sin(2*np.pi*(fx*x + fy*y) + rng.uniform(0, 6.28))
    g = (0.5 + 0.5*np.sin(2*np.pi*K*(y + warp)))**3
    g2 = (0.5 + 0.5*np.sin(2*np.pi*(K*2+9)*(y + warp*1.3) + 1.0))**8
    s = rng.random(Ht*3); s = np.convolve(s, np.ones(5)/5, "same")[Ht:2*Ht]; s = (s-s.min())/(s.max()-s.min())
    streak = s[np.clip((((y + warp*0.8) % 1.0)*Ht).astype(int), 0, Ht-1)]
    tone = 0.5 + 0.5*np.sin(2*np.pi*(2*x + 3*y) + 0.7)*np.sin(2*np.pi*(x - y) + 2.0)
    t = np.clip(0.35*g + 0.18*g2 + 0.32*streak + 0.12*tone + rng.random((Ht, Wt))*0.04, 0, 1)
    rgb = np.array(light)*(1-t)[..., None] + np.array(dark)*t[..., None]
    rgba = np.concatenate([rgb, np.ones((Ht, Wt, 1))], axis=2).astype(np.float32)
    img = bpy.data.images.get(name)
    if img: bpy.data.images.remove(img)
    img = bpy.data.images.new(name, Wt, Ht, alpha=False); img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = os.path.join(OUT, name.lower() + ".png"); img.file_format = "PNG"; img.save()
    return img

def mat(name, rough, image=None, color=(0.5, 0.5, 0.5)):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    nt.links.new(p.outputs["BSDF"], out.inputs["Surface"])
    if image:
        tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = image; nt.links.new(tx.outputs["Color"], p.inputs["Base Color"])
    return m

MATS = {
    "roble": bpy.data.materials["Roble"],
    "nogal": bpy.data.materials["Nogal"],
    "pino": mat("Pino", 0.55, wood_image("Pino", (0.95, 0.82, 0.60), (0.80, 0.60, 0.36), 47, 11)),
    "cerezo": mat("Cerezo", 0.45, wood_image("Cerezo", (0.74, 0.42, 0.27), (0.48, 0.22, 0.12), 59, 13)),
    "lacado": mat("Lacado", 0.32, None, (0.86, 0.84, 0.80)),
}

def bloque(name, size, mat_, bevel, segs, grain_vertical, sc):
    bm = bmesh.new()
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r["verts"]: v.co = Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, profile=0.5, affect="EDGES", clamp_overlap=True)
    bm.normal_update()
    uv = bm.loops.layers.uv.verify()
    off = (hash(name) % 97) / 97
    for f in bm.faces:
        n = f.normal
        for lp in f.loops:
            c = lp.vert.co
            if abs(n.y) > 0.6:   a, b = (c.z, c.x) if grain_vertical else (c.x, c.z)
            elif abs(n.z) > 0.6: a, b = (c.y, c.x) if grain_vertical else (c.x, c.y)
            else:                a, b = (c.z, c.y) if grain_vertical else (c.y, c.z)
            lp[uv].uv = (a/1.6 + off, b/1.6 + off*0.7)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.append(mat_)
    for p in me.polygons: p.use_smooth = segs > 1
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    return ob

def escena(nombre):
    sc = bpy.data.scenes.get(nombre) or bpy.data.scenes.new(nombre)
    bpy.context.window.scene = sc
    for o in list(sc.collection.all_objects): bpy.data.objects.remove(o, do_unlink=True)
    return sc

def exportar(sc, archivo):
    for o in bpy.data.objects:
        try: o.select_set(False)
        except Exception: pass
    for o in sc.objects: o.select_set(o.type == "MESH")
    p = os.path.join(OUT, archivo)
    bpy.ops.export_scene.gltf(filepath=p, export_format="GLB", use_selection=True, use_active_scene=True, export_apply=True, export_yup=True, export_image_format="JPEG", export_image_quality=80, export_cameras=False, export_lights=False, export_animations=False)
    return os.path.getsize(p)

def previa(sc, archivo, cam_loc, target, lens, res):
    cam = bpy.data.objects.new("Cam" + sc.name, bpy.data.cameras.new("Cam" + sc.name)); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = cam_loc; cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = lens
    ld = bpy.data.lights.new("Luz" + sc.name, "AREA"); ld.energy = 900; ld.size = 6; ld.color = (1, 0.92, 0.82)
    lo = bpy.data.objects.new("Luz" + sc.name, ld); sc.collection.objects.link(lo); lo.location = (-3, -6, 5)
    lo.rotation_euler = (Vector(target) - lo.location).to_track_quat("-Z", "Y").to_euler()
    sc.world = bpy.data.worlds.get("MundoCrema")
    sc.render.engine = "BLENDER_EEVEE"; sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = os.path.join(OUT, archivo); bpy.ops.render.render(write_still=True)

info = {}
# --- Listones para las transiciones a pantalla completa
sc = escena("Listones")
orden = ["nogal", "roble", "cerezo", "nogal", "pino", "roble", "nogal"]
for i, m in enumerate(orden):
    largo = 7.2 + (i % 3) * 0.6
    ob = bloque(f"Liston_{i}", (largo, 0.12, 0.62), MATS[m], 0.018, 2, False, sc)
    ob.location = (0, 0, 2.2 - i * 0.68)
previa(sc, "listones_previa.png", (2.5, -14, 0.5), (0, 0, 0.1), 50, (1200, 800))
info["listones"] = exportar(sc, "listones.glb")

# --- Muestras de madera
sc = escena("Muestras")
for i, m in enumerate(["roble", "nogal", "pino", "cerezo", "lacado"]):
    ob = bloque(f"Muestra_{m}", (1.0, 0.16, 1.4), MATS[m], 0.04, 4, True, sc)
    ob.location = (-2.6 + i * 1.3, 0, 0)
previa(sc, "muestras_previa.png", (1.5, -9.5, 1.6), (0, 0, 0), 50, (1400, 700))
info["muestras"] = exportar(sc, "muestras.glb")
p = os.path.join(OUT, "web-3d.blend"); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=p, check_existing=False, compress=True)
result = info
