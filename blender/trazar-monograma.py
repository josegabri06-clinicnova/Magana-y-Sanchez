import numpy as np, json
from PIL import Image
from skimage import measure, morphology
im=np.array(Image.open('/home/claude/magana-y-sanchez/public/monograma-limpio.png').convert('RGBA')).astype(float)
a=im[...,3]>110
R=im[...,0]
cop=a&(R>128); brn=a&(R<=128)
cop=morphology.remove_small_objects(cop,max_size=40); brn=morphology.remove_small_objects(brn,max_size=40)
out={}
H,W=a.shape
for name,m in (('S',cop),('M',brn)):
    lab=measure.label(m,connectivity=1)
    polys=[]
    for r in measure.regionprops(lab):
        mm=np.pad(lab==r.label,1)
        cs=measure.find_contours(mm.astype(float),0.5)
        cs=sorted(cs,key=len,reverse=True)
        c=measure.approximate_polygon(cs[0],0.45)
        polys.append({'area':int(r.area),'bbox':r.bbox,'pts':[[float(p[1]-1),float(p[0]-1)] for p in c[:-1]],'holes':len(cs)-1})
    out[name]=polys
print({k:[(p['area'],p['bbox'],len(p['pts']),p['holes']) for p in v] for k,v in out.items()})
json.dump({'W':W,'H':H,**out},open('mono.json','w'))
vis=np.zeros((H,W,3),np.uint8);vis[brn]=(100,60,30);vis[cop]=(230,160,90)
Image.fromarray(vis).save('mask.png')
