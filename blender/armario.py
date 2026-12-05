import bpy, bmesh, os, math
from mathutils import Vector
OUT = os.path.expanduser("~/Documents/Magaña y Sánchez web")
sc = bpy.data.scenes.get("Armario") or bpy.data.scenes.new("Armario")
bpy.context.window.scene = sc
for o in list(sc.collection.all_objects): bpy.data.objects.remove(o, do_unlink=True)
ROBLE, NOGAL = bpy.data.materials["Roble"], bpy.data.materials["Nogal"]
HIERRO = bpy.data.materials.get("Hierro")

W, H, D, t, Z = 1.8, 2.4, 0.6, 0.019, 0.08
wi = (W - 3*t)/2                      # hueco de cada módulo
xl, xr = -(W/2 - t - wi/2), (W/2 - t - wi/2)
info = {}

def caja(bm, size, center=(0, 0, 0), mat=0, bevel=0.002):
    r = bmesh.ops.create_cube(bm, size=1.0)
    vs = r["verts"]
    for v in vs:
        v.co = Vector((v.co.x*size[0] + center[0], v.co.y*size[1] + center[1], v.co.z*size[2] + center[2]))
    fs = {f for v in vs for f in v.link_faces}
    for f in fs: f.material_index = mat
    if bevel:
        es = list({e for v in vs for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)

def pieza(name, parts, location, mats=(ROBLE,)):
    """parts: lista de (size, center local, material_index)"""
    bm = bmesh.new()
    for size, c, mi in parts: caja(bm, size, c, mi)
    bm.normal_update()
    uv = bm.loops.layers.uv.verify()
    big = max(range(3), key=lambda i: parts[0][0][i])
    for f in bm.faces:
        n = [abs(f.normal.x), abs(f.normal.y), abs(f.normal.z)]
        ax = max(range(3), key=lambda i: n[i])
        plane = [i for i in range(3) if i != ax]
        a = big if big in plane else plane[0]
        b = plane[1] if a == plane[0] else plane[0]
        for lp in f.loops:
            co = lp.vert.co + Vector(location)
            lp[uv].uv = (co[a]/1.6, co[b]/1.6 + hash(name) % 7 * 0.13)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.location = location
    info[name] = [round(v, 3) for v in location]
    return ob

zc = (Z + t + H - t)/2; hi = H - Z - 2*t
pieza("Lateral_izq", [((t, D, H), (0, 0, 0), 0)], (-W/2 + t/2, 0, H/2))
pieza("Lateral_der", [((t, D, H), (0, 0, 0), 0)], (W/2 - t/2, 0, H/2))
pieza("Techo", [((W - 2*t, D, t), (0, 0, 0), 0)], (0, 0, H - t/2))
pieza("Suelo", [((W - 2*t, D, t), (0, 0, 0), 0)], (0, 0, Z + t/2))
pieza("Zocalo", [((W - 2*t, t, Z), (0, 0, 0), 0)], (0, -D/2 + 0.04, Z/2))
pieza("Trasera", [((W - 2*t, 0.008, hi), (0, 0, 0), 0)], (0, D/2 - 0.012, zc))
pieza("Division", [((t, D - 0.02, hi), (0, 0, 0), 0)], (0, -0.01, zc))
for i, z in enumerate((0.52, 0.97, 1.42, 1.87)):
    pieza(f"Balda_{i+1}", [((wi, D - 0.03, t), (0, 0, 0), 0)], (xl, -0.005, z))
pieza("Maletero", [((wi, D - 0.03, t), (0, 0, 0), 0)], (xr, -0.005, 2.0))
pieza("Barra", [((wi, 0.025, 0.025), (0, 0, 0), 0)], (xr, 0.0, 1.9), mats=(HIERRO,))
# cajones: frente de nogal + cajón de roble + tirador
for i, z in enumerate((0.22, 0.47)):
    pieza(f"Cajon_{i+1}", [((wi - 0.004, t, 0.23), (0, 0, 0), 0),
                          ((wi - 0.03, D - 0.08, 0.16), (0, (D - 0.08)/2 + t/2, -0.01), 1),
                          ((0.22, 0.012, 0.012), (0, -0.035, 0.06), 2),
                          ((0.012, 0.025, 0.012), (-0.1, -0.02, 0.06), 2),
                          ((0.012, 0.025, 0.012), (0.1, -0.02, 0.06), 2)],
          (xr, -D/2 + 0.03 + t/2, Z + t + z/1.0 - 0.1), mats=(NOGAL, ROBLE, HIERRO))
# puertas: el origen está en la bisagra (canto exterior)
dw, dh, yd = W/2 - 0.003, H - Z - 0.004, -D/2 - t/2 - 0.002
for name, s in (("Puerta_izq", 1), ("Puerta_der", -1)):
    pieza(name, [((dw, t, dh), (s*dw/2, 0, 0), 0),
                 ((0.014, 0.014, 0.32), (s*(dw - 0.06), -0.04, 0.05), 1),
                 ((0.012, 0.03, 0.012), (s*(dw - 0.06), -0.022, 0.18), 1),
                 ((0.012, 0.03, 0.012), (s*(dw - 0.06), -0.022, -0.08), 1)],
          (-s*W/2, yd, Z + dh/2 + 0.002), mats=(NOGAL, HIERRO))

# vista previa con las puertas entreabiertas
sc.objects["Puerta_izq"].rotation_euler.z = math.radians(-65)
sc.objects["Puerta_der"].rotation_euler.z = math.radians(50)
cam = bpy.data.objects.new("CamArm", bpy.data.cameras.new("CamArm")); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (3.4, -5.6, 2.3); cam.rotation_euler = (Vector((0, 0, 1.15)) - cam.location).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = 40
ld = bpy.data.lights.new("LuzArm", "AREA"); ld.energy = 900; ld.size = 5; ld.color = (1, 0.92, 0.82)
lo = bpy.data.objects.new("LuzArm", ld); sc.collection.objects.link(lo); lo.location = (-2.5, -5, 4.5)
lo.rotation_euler = (Vector((0, 0, 1)) - lo.location).to_track_quat("-Z", "Y").to_euler()
sc.world = bpy.data.worlds.get("MundoCrema")
sc.render.engine = "BLENDER_EEVEE"; sc.render.resolution_x, sc.render.resolution_y = 1000, 1100
sc.render.filepath = os.path.join(OUT, "armario_previa.png")
bpy.ops.render.render(write_still=True)
sc.objects["Puerta_izq"].rotation_euler.z = 0; sc.objects["Puerta_der"].rotation_euler.z = 0
for o in bpy.data.objects:
    try: o.select_set(False)
    except Exception: pass
for o in sc.objects: o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "armario.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_apply=True, export_yup=True, export_image_format="JPEG", export_image_quality=80, export_cameras=False, export_lights=False, export_animations=False)
info["bytes"] = os.path.getsize(os.path.join(OUT, "armario.glb"))
result = info
