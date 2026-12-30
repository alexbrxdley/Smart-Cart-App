"""Join the renders into what the app loads: python3 comp.py IN OUT  (base.webp, map.png, lights.webp, kitchen.json)"""
import OpenEXR, numpy as np, sys, json, cv2, os
from PIL import Image
I,O=sys.argv[1:3]; os.makedirs(O,exist_ok=True)
def rd(p):
    P={q.name():list(q.channels.values()) for q in OpenEXR.File(p).parts}
    return lambda n:P["ViewLayer."+n][0].pixels.astype(np.float32)
T=["stove","oven","microwave","airfryer","toaster","blender","paninipress","crockpot","instantpot","ricecooker","grill","foodprocessor","mixer","waffle","kettle"]
an=json.load(open(I+"/anchors.json")); bx=json.load(open(I+"/boxes.json"))
b=rd(I+"/base.exr"); col=b("Combined")[...,:3]; H,W=col.shape[:2]
enc=lambda x,m:(np.power(np.clip(x/m,0,1),1/2.2)*255+.5).astype(np.uint8)
BM,LM=1.6,5.0
Image.fromarray(enc(col,BM)).save(O+"/base.webp",quality=88,method=6)
idx=np.rint(b("Object Index")).astype(np.uint8); 
for k in range(1,16):   # one clean shape per tool: small gaps filled; the stove's burners and grates become one top
    m=(idx==k).astype(np.uint8)
    if k==1: hull=cv2.convexHull(cv2.findNonZero(m)); f=cv2.fillConvexPoly(np.zeros_like(m),hull,1)
    else: r=max(3,W//200)|1; f=cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(r,r)))
    idx[(f>0)&((idx==0)|((k==1)&(idx==2)))]=k
P={q.name():list(q.channels.values()) for q in OpenEXR.File(I+"/base.exr").parts}; z=P["ViewLayer.Depth"][0].pixels.astype(np.float32)
z=np.clip(z,5.5,10.5); d=((1/z-1/10.5)/(1/5.5-1/10.5)*255).astype(np.uint8); d=cv2.GaussianBlur(cv2.dilate(d,np.ones((5,5))),(0,0),4*W/1200)
Image.fromarray(np.dstack([cv2.medianBlur(idx,3)*16,d,np.zeros_like(d)])).save(O+"/map.png",optimize=True)
# the lights, packed on one sheet
ims={}
for t in T:
    a=rd(I+"/l_%s.exr"%t)("Combined")[...,:3]; h,w=a.shape[:2]
    yy,xx=np.mgrid[0:h,0:w]; e=np.minimum(np.minimum(xx,w-1-xx)/(w*.16),np.minimum(yy,h-1-yy)/(h*.16)); e=np.clip(e,0,1); e=e*e*(3-2*e); ims[t]=enc(a*e[...,None],LM)
SW=max(1024,W); order=sorted(T,key=lambda t:-ims[t].shape[0]); x=y=rh=0; pos={}
for t in order:
    h,w=ims[t].shape[:2]
    if x+w+2>SW: x=0; y+=rh+2; rh=0
    pos[t]=(x,y,w,h); x+=w+2; rh=max(rh,h)
SH=y+rh; sh=np.zeros((SH,SW,3),np.uint8)
for t,(x,y,w,h) in pos.items(): sh[y:y+h,x:x+w]=ims[t]
Image.fromarray(sh).save(O+"/lights.webp",quality=84,method=6)
json.dump({"w":W,"h":H,"bm":BM,"lm":LM,"tools":T,"at":an,"box":bx,"uv":{t:[round(pos[t][0]/SW,5),round(pos[t][1]/SH,5),round(pos[t][2]/SW,5),round(pos[t][3]/SH,5)] for t in T}},open(O+"/kitchen.json","w"),separators=(",",":"))
dec=lambda a,m:np.power(a/255.,2.2)*m
full=dec(enc(col,BM),BM).copy()
for t in T:
    x0,y0,x1,y1=bx[t]; X,Y=round(x0*W),round(y0*H); h,w=ims[t].shape[:2]; full[Y:Y+h,X:X+w]+=dec(ims[t],LM)[:H-Y,:W-X]
def tm(x): y=np.where(x<.6,x,.6+.4*(1-np.exp(-(x-.6)/.4))); return (np.power(np.clip(y,0,1),1/2.2)*255).astype(np.uint8)
cv2.imwrite(O+"/preview.png",np.hstack([tm(col),tm(full)])[...,::-1]); print([(f,os.path.getsize(O+"/"+f)) for f in os.listdir(O)])
