import bpy, bmesh, os, json, math
import numpy as np
from mathutils import Vector
OUT = os.path.join(os.path.expanduser("~"), "Documents", "Magaña y Sánchez web")
DATA = json.loads(r'''{"W":460,"H":380,"S":[[[199.06,161.43],[196.05,158.81],[180.8,144.32],[173.18,136.2],[167.88,130.01],[164.95,126.18],[158.59,117.06],[155.57,111.83],[152.26,105.16],[150.64,101.02],[149.24,96.69],[148.14,91.31],[147.48,84.73],[147.48,81.27],[148.37,71.92],[149.27,66.84],[151.64,58.73],[153.99,53.07],[156.53,48.13],[158.82,44.42],[161.18,41.05],[164.68,36.8],[169.55,31.94],[173.71,28.6],[179.88,24.53],[185.5,21.66],[192.19,19.12],[197.85,17.53],[204.92,16.37],[209.02,15.98],[218.23,15.98],[226.54,16.9],[232.39,18.04],[238.1,19.58],[243.29,21.62],[249.16,24.49],[253.31,27.09],[258.2,30.93],[263.57,36.3],[266.9,40.47],[269.49,44.36],[272.26,49.32],[274.65,54.69],[276.65,59.92],[278.76,67.56],[279.82,72.48],[280.86,78.94],[282.0,92.02],[282.26,97.52],[282.14,101.58],[280.65,104.12],[279.46,104.5],[255.52,104.51],[254.0,104.32],[253.24,103.89],[252.89,103.29],[252.72,102.23],[252.47,92.75],[251.55,83.15],[249.96,74.23],[247.81,67.37],[246.91,65.25],[244.35,60.04],[241.15,55.77],[240.46,53.68],[239.82,53.04],[237.67,52.4],[234.99,50.61],[231.5,48.84],[227.13,47.19],[220.88,45.91],[216.75,45.54],[210.75,45.53],[208.65,45.7],[202.96,46.77],[198.0,48.59],[195.0,50.11],[192.37,51.73],[188.2,55.07],[185.01,58.64],[182.09,63.24],[179.9,67.83],[178.02,73.96],[176.98,81.19],[176.93,84.12],[177.82,88.75],[179.25,92.84],[181.43,97.38],[181.28,99.22],[182.82,99.82],[185.21,103.65],[189.76,109.86],[196.32,117.54],[205.7,126.93],[213.03,133.57],[213.28,135.22],[215.01,135.41],[217.28,137.35],[217.72,138.02],[217.5,138.24],[216.31,137.83],[215.58,137.96],[215.36,138.58],[215.72,140.07],[215.66,140.83],[215.19,141.82],[214.21,142.83],[211.59,144.46],[208.8,147.17],[206.74,148.35],[204.42,150.04],[203.08,151.96],[199.82,155.19],[197.64,155.98],[197.19,156.32],[197.02,157.11],[197.78,159.27]],[[232.29,362.44],[225.52,362.5],[219.71,362.09],[214.46,361.35],[207.31,359.77],[200.75,357.59],[194.42,354.68],[188.84,351.28],[183.8,347.32],[177.92,341.22],[173.33,335.06],[169.82,328.83],[167.14,322.77],[164.48,314.69],[162.27,305.42],[161.14,297.81],[159.99,282.23],[160.03,277.58],[160.48,276.6],[162.27,275.69],[162.62,274.3],[163.32,274.03],[166.48,274.0],[169.5,274.21],[185.92,274.06],[186.81,274.2],[187.31,274.57],[188.13,275.74],[189.05,276.56],[189.48,277.57],[189.78,285.75],[190.68,296.12],[191.83,302.48],[192.56,305.5],[194.4,310.92],[197.02,316.82],[199.78,321.09],[202.32,324.05],[204.01,325.62],[208.54,328.6],[212.35,330.33],[218.04,331.9],[221.65,332.55],[228.25,332.97],[234.6,332.55],[237.37,332.08],[239.59,331.95],[246.53,328.7],[248.94,327.33],[251.11,325.74],[255.78,321.39],[258.33,318.19],[260.65,314.24],[262.56,309.88],[264.17,304.98],[264.87,300.9],[265.23,296.75],[265.05,292.89],[263.83,288.1],[261.16,282.0],[258.49,277.41],[255.78,273.37],[251.24,267.39],[246.43,261.7],[239.05,254.07],[232.93,248.45],[232.55,247.73],[232.88,247.39],[233.48,247.46],[234.77,248.35],[235.3,248.4],[235.27,247.66],[234.21,245.47],[234.27,244.6],[236.16,243.29],[237.17,242.29],[238.67,239.79],[247.17,231.29],[248.6,229.23],[250.81,228.17],[251.43,228.45],[251.5,229.46],[252.91,229.14],[254.42,229.54],[255.51,228.78],[255.85,228.74],[256.49,229.14],[261.06,233.55],[273.91,247.95],[281.67,258.69],[284.99,263.86],[288.03,269.55],[290.63,275.21],[292.13,279.44],[293.73,285.34],[294.09,287.46],[294.77,294.02],[294.78,296.5],[294.42,302.38],[293.9,306.6],[292.73,312.41],[290.8,318.96],[288.67,324.33],[286.19,329.33],[283.2,334.35],[280.36,338.24],[276.57,342.7],[274.45,344.82],[270.74,348.1],[264.81,352.42],[262.83,353.49],[261.18,353.26],[260.7,353.37],[260.3,353.84],[259.93,354.93],[259.51,355.36],[254.77,357.61],[250.04,359.36],[243.89,360.96],[237.29,362.09]]],"M":[[[49.32,363.49],[21.28,363.53],[19.97,362.47],[19.97,18.5],[20.24,16.85],[21.53,16.23],[48.71,16.23],[49.8,16.81],[50.26,18.54],[50.27,361.75]],[[438.82,363.49],[411.03,363.53],[409.73,362.22],[409.24,58.12],[407.76,58.37],[404.59,60.95],[391.08,72.94],[390.02,74.75],[390.04,361.75],[389.54,363.37],[361.28,363.53],[359.97,362.47],[359.46,101.94],[357.33,102.44],[245.32,200.62],[238.18,195.43],[212.17,172.69],[200.45,161.94],[197.12,156.9],[199.92,155.56],[204.57,150.2],[214.06,143.42],[216.08,141.17],[215.93,138.1],[243.72,159.66],[245.7,159.84],[410.29,16.22],[438.47,16.22],[439.76,18.04],[439.77,362.0]],[[98.82,363.49],[70.78,363.53],[69.47,362.47],[69.47,68.5],[70.29,66.78],[150.59,137.8],[241.32,215.57],[254.44,228.85],[250.79,227.61],[247.94,229.05],[247.18,230.83],[237.94,240.07],[237.18,241.82],[233.8,244.19],[234.37,247.36],[230.56,245.3],[225.16,240.2],[180.93,204.93],[119.16,149.95],[101.92,135.19],[100.47,134.83],[99.79,136.5],[99.79,362.0]]]}''')

def wood_image(name, light, dark, seed, K=16):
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

def mat(name, rough, image=None, color=(0.5, 0.5, 0.5), metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    nt.links.new(p.outputs["BSDF"], out.inputs["Surface"])
    if image:
        tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = image; nt.links.new(tx.outputs["Color"], p.inputs["Base Color"])
    return m

# escena nueva
sc = bpy.data.scenes.get("Monograma") or bpy.data.scenes.new("Monograma")
bpy.context.window.scene = sc
for o in list(sc.collection.all_objects): bpy.data.objects.remove(o, do_unlink=True)

NOGAL = mat("Nogal", 0.6, wood_image("Nogal", (0.47, 0.30, 0.16), (0.24, 0.14, 0.07), 21, 14))
ROBLE = mat("Roble", 0.5, wood_image("Roble", (0.86, 0.60, 0.36), (0.62, 0.38, 0.19), 33, 12))

S = 0.01; W, H = DATA["W"], DATA["H"]
names = {"M": ["M_izq", "M_der", "M_centro"], "S": ["S_arriba", "S_abajo"]}
info = {}
for key, depth, y0, material in (("M", 0.30, -0.15, NOGAL), ("S", 0.24, -0.10, ROBLE)):
    for idx, poly in enumerate(DATA[key]):
        pts = [Vector(((px - W/2)*S, y0, (H/2 - py)*S)) for px, py in poly]
        c = sum(pts, Vector()) / len(pts)
        bb = (Vector((min(p.x for p in pts), 0, min(p.z for p in pts))) + Vector((max(p.x for p in pts), 0, max(p.z for p in pts))))/2
        bb.y = 0
        bm = bmesh.new()
        vs = [bm.verts.new(p - bb) for p in pts]
        f = bm.faces.new(vs); bm.normal_update()
        if f.normal.y > 0: bmesh.ops.reverse_faces(bm, faces=[f]); bm.normal_update()
        ext = bmesh.ops.extrude_face_region(bm, geom=[f])
        nv = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, verts=nv, vec=(0, depth, 0))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        front_back = [e for e in bm.edges if any(abs(fc.normal.y) > 0.99 for fc in e.link_faces)]
        bmesh.ops.bevel(bm, geom=front_back, offset=0.01, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
        uv = bm.loops.layers.uv.verify()
        for fc in bm.faces:
            n = fc.normal
            for lp in fc.loops:
                p = lp.vert.co + bb
                if abs(n.y) > 0.7:
                    lp[uv].uv = ((p.z/1.6, p.x/1.6) if key == "M" else (p.x/1.6 + 0.3, p.z/1.6))
                else:
                    lp[uv].uv = ((p.z/1.6, (p.x + p.y)/1.6) if key == "M" else ((p.x + p.z)/1.6, p.y/1.6))
        me = bpy.data.meshes.new(names[key][idx]); bm.to_mesh(me); bm.free()
        me.materials.append(material)
        for pg in me.polygons: pg.use_smooth = False
        ob = bpy.data.objects.new(names[key][idx], me); sc.collection.objects.link(ob); ob.location = bb
        info[ob.name] = [round(v, 3) for v in bb] + [len(me.polygons)]

# cámara y luces para la vista previa
cam = bpy.data.objects.new("CamMono", bpy.data.cameras.new("CamMono")); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (1.6, -9.0, 0.7); cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = 55
ld = bpy.data.lights.new("LuzMono", "AREA"); ld.energy = 700; ld.size = 5; ld.color = (1, 0.9, 0.8)
lo = bpy.data.objects.new("LuzMono", ld); sc.collection.objects.link(lo); lo.location = (-3, -6, 5)
lo.rotation_euler = (Vector((0, 0, 0)) - lo.location).to_track_quat("-Z", "Y").to_euler()
w = bpy.data.worlds.get("MundoCrema") or bpy.data.worlds.new("MundoCrema"); sc.world = w
try: w.use_nodes = True
except Exception: pass
bg = w.node_tree.nodes.get("Background")
if not bg:
    bg = w.node_tree.nodes.new("ShaderNodeBackground"); wo = w.node_tree.nodes.get("World Output") or w.node_tree.nodes.new("ShaderNodeOutputWorld"); w.node_tree.links.new(bg.outputs[0], wo.inputs[0])
bg.inputs[0].default_value = (0.95, 0.85, 0.74, 1); bg.inputs[1].default_value = 0.9
sc.render.engine = "BLENDER_EEVEE"; sc.render.resolution_x, sc.render.resolution_y = 1200, 1000
sc.render.filepath = os.path.join(OUT, "monograma_previa.png")
bpy.ops.render.render(write_still=True)
result = {"pieces": info}
