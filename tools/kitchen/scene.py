"""Smart Cart's kitchen, path traced: python3 scene.py OUTDIR [scale%] [samples]"""
import bpy, math, sys, os, random, json
from mathutils import Vector, Matrix
OUT=sys.argv[1]; PCT=int(sys.argv[2]) if len(sys.argv)>2 else 50; SPP=int(sys.argv[3]) if len(sys.argv)>3 else 32
os.makedirs(OUT,exist_ok=True); random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection
TOOLS=["stove","oven","microwave","airfryer","toaster","blender","paninipress","crockpot","instantpot","ricecooker","grill","foodprocessor","mixer","waffle","kettle"]
CUR=[None]; ALL={}
# ------------------------------------------------------------------ materials
def nodes(m): m.use_nodes=True; return m.node_tree.nodes,m.node_tree.links
MATS={}
def mat(name,col=(.8,.8,.8),rough=.4,metal=0,coat=0,trans=0,ior=1.45,emis=None,es=0,aniso=0,spec=.5,bump=None,sub=0,alpha=1):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); n,l=nodes(m); p=n["Principled BSDF"]
    def s(k,v):
        if k in p.inputs: p.inputs[k].default_value=v
    s("Base Color",(*col,1)); s("Roughness",rough); s("Metallic",metal); s("Coat Weight",coat); s("Coat Roughness",.06); s("Transmission Weight",trans); s("IOR",ior); s("Anisotropic",aniso); s("Specular IOR Level",spec)
    if sub: s("Subsurface Weight",sub); s("Subsurface Radius",(.02,.01,.006))
    if emis: s("Emission Color",(*emis,1)); s("Emission Strength",es)
    if bump:
        sc,st,dist=bump; tc=n.new("ShaderNodeTexCoord"); no=n.new("ShaderNodeTexNoise"); mp=n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=sc; no.inputs["Scale"].default_value=1; no.inputs["Detail"].default_value=6
        b=n.new("ShaderNodeBump"); b.inputs["Strength"].default_value=st; b.inputs["Distance"].default_value=dist
        l.new(tc.outputs["Object"],mp.inputs[0]); l.new(mp.outputs[0],no.inputs["Vector"]); l.new(no.outputs[0],b.inputs["Height"]); l.new(b.outputs[0],p.inputs["Normal"])
        rr=n.new("ShaderNodeMapRange"); rr.inputs[3].default_value=max(.02,rough-.1); rr.inputs[4].default_value=min(1,rough+.12); l.new(no.outputs[0],rr.inputs[0]); l.new(rr.outputs[0],p.inputs["Roughness"])
    MATS[name]=m; return m
steel=mat("steel",(.66,.665,.67),.27,1,bump=((3,3,420),.05,.002)); steelH=mat("steelH",(.66,.665,.67),.25,1,bump=((420,3,3),.05,.002)); chrome=mat("chrome",(.82,.82,.83),.07,1)
black=mat("black",(.018,.018,.02),.32,coat=.25); matte=mat("matte",(.03,.03,.033),.55,bump=((500,500,500),.08,.001)); glossB=mat("glossB",(.008,.008,.01),.05,coat=1); rubber=mat("rubber",(.025,.025,.025),.8)
white=mat("white",(.84,.835,.82),.28,coat=.35); cream=mat("cream",(.80,.755,.66),.25,coat=.6); red=mat("red",(.52,.03,.025),.22,coat=1); blue=mat("blue",(.10,.21,.27),.22,coat=1); green=mat("sage",(.21,.29,.235),.42); brass=mat("brass",(.72,.49,.22),.24,1)
glass=mat("glass",(.97,.99,.98),.0,trans=1,ior=1.45); smoke=mat("smoke",(.35,.36,.37),.02,trans=1,ior=1.3); ceramic=mat("ceramic",(.86,.85,.82),.15,coat=.7); wallp=mat("wall",(.80,.775,.73),.85,bump=((60,60,60),.06,.002)); castI=mat("cast",(.02,.02,.022),.62,.3,bump=((260,260,260),.25,.001))
def wood(name,c1,c2,sc=(1.2,14,14),rough=.42,planks=None):
    m=bpy.data.materials.new(name); n,l=nodes(m); p=n["Principled BSDF"]; tc=n.new("ShaderNodeTexCoord"); mp=n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=sc
    no=n.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=1.6; no.inputs["Detail"].default_value=9; no.inputs["Roughness"].default_value=.62; no.inputs["Distortion"].default_value=.7
    r=n.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72; r.color_ramp.elements[0].color=(*c1,1); r.color_ramp.elements[1].color=(*c2,1)
    l.new(tc.outputs["Object"],mp.inputs[0]); src=mp.outputs[0]
    if planks:
        br=n.new("ShaderNodeTexBrick"); br.inputs["Color1"].default_value=(0,0,0,1); br.inputs["Color2"].default_value=(1,1,1,1); br.inputs["Mortar"].default_value=(.5,.5,.5,1); br.inputs["Scale"].default_value=1; br.inputs["Mortar Size"].default_value=.0016; br.inputs["Brick Width"].default_value=planks[0]; br.inputs["Row Height"].default_value=planks[1]; br.offset=.37
        rot=n.new("ShaderNodeMapping"); rot.inputs["Rotation"].default_value=(0,0,math.pi/2); l.new(tc.outputs["Object"],rot.inputs[0]); l.new(rot.outputs[0],br.inputs["Vector"])
        ad=n.new("ShaderNodeVectorMath"); ad.operation="ADD"; mu=n.new("ShaderNodeVectorMath"); mu.operation="SCALE"; mu.inputs["Scale"].default_value=37; l.new(br.outputs["Color"],mu.inputs[0]); l.new(mp.outputs[0],ad.inputs[0]); l.new(mu.outputs[0],ad.inputs[1]); src=ad.outputs[0]
        hsv=n.new("ShaderNodeHueSaturation"); mr=n.new("ShaderNodeMapRange"); mr.inputs[3].default_value=.72; mr.inputs[4].default_value=1.22; l.new(br.outputs["Color"],mr.inputs[0]); l.new(mr.outputs[0],hsv.inputs["Value"]); l.new(r.outputs[0],hsv.inputs["Color"])
        mx=n.new("ShaderNodeMix"); mx.data_type="RGBA"; mx.inputs[7].default_value=(.05,.03,.018,1); l.new(br.outputs["Fac"],mx.inputs[0]); l.new(hsv.outputs[0],mx.inputs[6]); l.new(mx.outputs[2],p.inputs["Base Color"])
    else: l.new(r.outputs[0],p.inputs["Base Color"])
    l.new(src,no.inputs["Vector"]); l.new(no.outputs[0],r.inputs[0]); b=n.new("ShaderNodeBump"); b.inputs["Strength"].default_value=.12; b.inputs["Distance"].default_value=.002; l.new(no.outputs[0],b.inputs["Height"]); l.new(b.outputs[0],p.inputs["Normal"]); p.inputs["Roughness"].default_value=rough; MATS[name]=m; return m
oakF=wood("oakF",(.30,.185,.10),(.52,.36,.215),(14,1.1,1),.4,planks=(1.5,.135)); oak=wood("oak",(.36,.22,.12),(.60,.42,.25)); walnut=wood("walnut",(.12,.06,.03),(.27,.15,.08),(2,18,18),.38)
def tiles():
    m=bpy.data.materials.new("tile"); n,l=nodes(m); p=n["Principled BSDF"]; tc=n.new("ShaderNodeTexCoord"); mp=n.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value=(math.pi/2,0,0)
    br=n.new("ShaderNodeTexBrick"); br.inputs["Color1"].default_value=(.74,.735,.71,1); br.inputs["Color2"].default_value=(.86,.85,.82,1); br.inputs["Mortar"].default_value=(.55,.53,.50,1); br.inputs["Scale"].default_value=1; br.inputs["Mortar Size"].default_value=.0022; br.inputs["Mortar Smooth"].default_value=.4; br.inputs["Brick Width"].default_value=.2; br.inputs["Row Height"].default_value=.07
    l.new(tc.outputs["Object"],mp.inputs[0]); l.new(mp.outputs[0],br.inputs["Vector"]); l.new(br.outputs["Color"],p.inputs["Base Color"])
    no=n.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=9; l.new(tc.outputs["Object"],no.inputs["Vector"]); b=n.new("ShaderNodeBump"); b.inputs["Strength"].default_value=.55; b.inputs["Distance"].default_value=.004; b.invert=True; b2=n.new("ShaderNodeBump"); b2.inputs["Strength"].default_value=.10; b2.inputs["Distance"].default_value=.01
    l.new(br.outputs["Fac"],b.inputs["Height"]); l.new(no.outputs[0],b2.inputs["Height"]); l.new(b2.outputs[0],b.inputs["Normal"]); l.new(b.outputs[0],p.inputs["Normal"]); p.inputs["Roughness"].default_value=.12; p.inputs["Coat Weight"].default_value=.6; return m
tile=tiles()
def marble():
    m=bpy.data.materials.new("marble"); n,l=nodes(m); p=n["Principled BSDF"]; tc=n.new("ShaderNodeTexCoord"); a=n.new("ShaderNodeTexNoise"); a.inputs["Scale"].default_value=1.7; a.inputs["Detail"].default_value=12; a.inputs["Distortion"].default_value=1.9
    r=n.new("ShaderNodeValToRGB"); e=r.color_ramp.elements; e[0].position=.46; e[0].color=(.83,.82,.795,1); e[1].position=.56; e[1].color=(.84,.83,.81,1); q=e.new(.505); q.color=(.56,.54,.51,1)
    l.new(tc.outputs["Object"],a.inputs["Vector"]); l.new(a.outputs[0],r.inputs[0]); l.new(r.outputs[0],p.inputs["Base Color"]); p.inputs["Roughness"].default_value=.13; p.inputs["Coat Weight"].default_value=.3; return m
stone=marble()
# ------------------------------------------------------------------ shapes
def put(o,m,bev=0,seg=4,smooth=True):
    C.objects.link(o); 
    if m: o.data.materials.append(m)
    if bev: b=o.modifiers.new("b","BEVEL"); b.width=bev; b.segments=seg; b.limit_method="ANGLE"; b.harden_normals=False
    if smooth:
        for f in o.data.polygons: f.use_smooth=True
        if bev or len(o.data.polygons)<40: w=o.modifiers.new("w","WEIGHTED_NORMAL"); w.keep_sharp=True
    if CUR[0]: o.pass_index=TOOLS.index(CUR[0])+1; ALL.setdefault(CUR[0],[]).append(o)
    if ORG[0] is not None: o.matrix_world=ORG[0]@o.matrix_world
    return o
ORG=[None]
def box(sx,sy,sz,x,y,z,m,bev=.004,rot=None,seg=4):
    v=[(a*sx/2,b*sy/2,c*sz/2) for a in(-1,1) for b in(-1,1) for c in(-1,1)]; f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new("b"); me.from_pydata(v,[],f); o=bpy.data.objects.new("b",me); o.location=(x,y,z)
    if rot: o.rotation_euler=rot
    bpy.context.view_layer.update() if False else None; o.matrix_world=Matrix.LocRotScale(Vector((x,y,z)),o.rotation_euler,None); return put(o,m,min(bev,min(sx,sy,sz)*.45),seg)
def lathe(prof,x,y,z,m,n=72,rot=None,caps=True,sub=0):
    v=[];f=[]
    for r,h in prof:
        for k in range(n): a=2*math.pi*k/n; v.append((r*math.cos(a),r*math.sin(a),h))
    for i in range(len(prof)-1):
        for k in range(n): f.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    if caps:
        if prof[0][0]>1e-4: f.append(tuple(range(n))[::-1])
        if prof[-1][0]>1e-4: f.append(tuple((len(prof)-1)*n+k for k in range(n)))
    me=bpy.data.meshes.new("l"); me.from_pydata(v,[],f); me.validate(); o=bpy.data.objects.new("l",me); o.matrix_world=Matrix.LocRotScale(Vector((x,y,z)),(rot and __import__("mathutils").Euler(rot)) or None,None)
    put(o,m,0); e=o.modifiers.new("e","EDGE_SPLIT"); e.split_angle=math.radians(38); return o
def cyl(r,h,x,y,z,m,bev=.003,rot=None,n=64,r2=None):
    r2=r if r2 is None else r2; b=min(bev,h*.45,r*.45,max(r2,.001)*.45); q=[(r-b,-h/2)]+[(r-b+b*math.sin(t),-h/2+b-b*math.cos(t)) for t in(.4,.8,1.2,1.571)]+[(r2-b+b*math.cos(t),h/2-b+b*math.sin(t)) for t in(0,.4,.8,1.2,1.571)]
    v=lathe(q,x,y,z,m,n,rot); return v
def tube(pts,r,m,n=16,cyc=False,res=12):
    cu=bpy.data.curves.new("t","CURVE"); cu.dimensions="3D"; cu.bevel_depth=r; cu.bevel_resolution=6; cu.use_fill_caps=True; sp=cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts)-1); cu.resolution_u=res
    for b,p in zip(sp.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type="AUTO"
    sp.use_cyclic_u=cyc; o=bpy.data.objects.new("t",cu); C.objects.link(o); cu.materials.append(m)
    if CUR[0]: o.pass_index=TOOLS.index(CUR[0])+1; ALL.setdefault(CUR[0],[]).append(o)
    if ORG[0] is not None: o.matrix_world=ORG[0]
    return o
def glow(o,col,s):
    k=CUR[0]; m=mat("g_%s_%s"%(k,len(MATS)),(.012,.012,.014),.25,emis=col,es=s); o.data.materials.clear(); o.data.materials.append(m); o.lightgroup=k; return o
def lamp(col,e,x,y,z,r=.03):
    d=bpy.data.lights.new("p","POINT"); d.energy=e; d.color=col; d.shadow_soft_size=r; o=bpy.data.objects.new("p",d); C.objects.link(o); o.location=(x,y,z)
    if ORG[0] is not None: o.location=ORG[0]@Vector((x,y,z))
    o.lightgroup=CUR[0]; o.visible_camera=False; o.visible_glossy=False; return o
SC=dict(airfryer=1.22,instantpot=1.22,crockpot=1.2,ricecooker=1.24,waffle=1.26,paninipress=1.24,grill=1.14,foodprocessor=1.24,toaster=1.32,kettle=1.36,blender=1.34,mixer=1.34)
def tool(id,x,y,z,rz=0,s=1.0):
    s*=SC.get(id,1); CUR[0]=id; ORG[0]=Matrix.LocRotScale(Vector((x,y,z)),__import__("mathutils").Euler((0,0,rz)),Vector((s,s,s)))
def end(): CUR[0]=None; ORG[0]=None
# ------------------------------------------------------------------ the room (x right, y away from us, z up; the back wall at y=1.9)
W=4.6; BW=1.95
box(W+2,7,.05,0,-.6,-.025,oakF,0); box(W+2,.1,3.4,0,BW+.05,1.7,wallp,0); 
# left wall with a tall window (the daylight), right wall
box(.12,1.0,3.4,-W/2-.06,1.45,1.7,wallp,0); box(.12,3.4,.95,-W/2-.06,-.75,.475,wallp,0); box(.12,3.4,.65,-W/2-.06,-.75,3.08,wallp,0); box(.12,1.6,3.4,-W/2-.06,-3.25,1.7,wallp,0); box(.12,7,3.4,W/2+.06,-.6,1.7,wallp,0)
for y in(-2.42,-1.6,-.75,.1,.92): box(.05,.045,1.86,-W/2-.03,y,1.86,white,.006)
for z in(.97,1.86,2.74): box(.05,3.36,.045,-W/2-.03,-.75,z,white,.006)
box(.2,3.5,.035,-W/2+.04,-.75,.945,white,.006)
# back run: cabinets, worktop, tiles
CT=.92; D=.64; yF=BW-D
def door(x,z,w,h,y,m=green,handle="v"):
    box(w-.006,.02,h-.006,x,y-.01,z,m,.002); t=.058
    for dx in(-1,1): box(t,.012,h-.006,x+dx*(w/2-t/2-.003),y-.026,z,m,.003)
    for dz in(-1,1): box(w-.006-2*t,.012,t,x,y-.026,z+dz*(h/2-t/2-.003),m,.003)
    if handle=="h":
        for dx in(-.055,.055): cyl(.0045,.03,x+dx,y-.045,z,brass,.001,(math.pi/2,0,0),20)
        cyl(.0062,.15,x,y-.06,z,brass,.002,(0,math.pi/2,0),24)
    else:
        for dz in(-.055,.055): cyl(.0045,.03,x+handle*(w/2-.03),y-.045,z+dz,brass,.001,(math.pi/2,0,0),20)
        cyl(.0062,.15,x+handle*(w/2-.03),y-.06,z,brass,.002,None,24)
for sx in(-1,1):
    x0=sx*(.40+(W/2-.40)/2); w=W/2-.40; box(w,D-.03,.78,x0,BW-D/2+.015,.49,green,.002); box(w,D-.1,.1,x0,BW-D/2+.05,.05,matte,0)
    n=3
    for k in range(n):
        cx=sx*(.40+(k+.5)*w/n); door(cx,.78,w/n,.185,yF,handle="h"); door(cx,.385,w/n,.565,yF,handle=(-1)**k)
    box(w+.0,D+.03,.035,x0,BW-D/2-.012,CT-.0175,stone,.004)
box(W,.012,.62,0,BW-.006,CT+.31,tile,0)
box(W,.014,.03,0,BW-.007,CT+.635,oak,.003)
# open oak shelves either side, with the things a kitchen has
for sx in(-1,1):
    box(1.42,.24,.036,sx*1.36,BW-.12,1.92,oak,.004)
    for dx in(-.5,.5): box(.022,.2,.02,sx*1.36+dx,BW-.10,1.892,brass,.003)
def plate_stack(x,y,z,n,r):
    for k in range(n): lathe([(.0,.0),(r*.6,.0),(r*.66,.004),(r,.018),(r*.99,.021),(r*.64,.008),(0,.006)],x,y,z+k*.0085,ceramic,64,None,False)
def bowl(x,y,z,r,m,h=None):
    h=h or r*.55; lathe([(r*.35,0),(r*.4,0),(r*.42,.006),(r*.72,h*.42),(r*.95,h*.85),(r,h),(r*.965,h),(r*.7,h*.46),(r*.38,.016),(0,.014)],x,y,z,m,72,None,False)
plate_stack(-1.86,BW-.13,1.938,7,.105); bowl(-1.60,BW-.13,1.938,.085,ceramic); bowl(-1.60,BW-.13,1.966,.083,green); 
for k,(x,m) in enumerate([(-1.36,glass),(-1.25,glass),(-1.14,glass)]): lathe([(0,0),(.030,0),(.034,.004),(.036,.10),(.034,.10),(.032,.006),(0,.005)],x,BW-.12,1.938,m,48,None,False)
lathe([(.045,0),(.052,.01),(.05,.07),(.04,.095),(.041,.1),(.036,.1),(.034,.09),(.045,.06),(0,.055)],-.86,BW-.12,1.938,mat("terra",(.52,.24,.14),.8),48,None,False)
leaf=mat("leaf",(.08,.20,.05),.42,sub=.1)
def plant(x,y,z,n,r,droop):
    for k in range(n):
        a=random.uniform(0,6.283); L=random.uniform(.6,1)*r; up=random.uniform(.25,1); c=math.cos(a); s_=math.sin(a); P=[(x,y,z),(x+c*L*.45,y+s_*L*.45*.7,z+up*r*.8),(x+c*L,y+s_*L*.6,z+up*r*.8-droop*L)]
        tube(P,.0012,leaf,res=6)
        for t in(.5,.75,1):
            p=Vector(P[1]).lerp(Vector(P[2]),(t-.5)*2); lw=random.uniform(.014,.024); me=bpy.data.meshes.new("lf"); me.from_pydata([(0,0,0),(lw,.7*lw,.004),(2.4*lw,0,-.004),(lw,-.7*lw,.004)],[],[(0,1,2,3)]); o=bpy.data.objects.new("lf",me); o.matrix_world=Matrix.LocRotScale(p,__import__("mathutils").Euler((random.uniform(-.7,.7),random.uniform(-.3,.9),a+random.uniform(-.9,.9))),None); C.objects.link(o); me.materials.append(leaf); sb=o.modifiers.new("s","SUBSURF"); sb.levels=sb.render_levels=2
            for f in me.polygons: f.use_smooth=True
plant(-.86,BW-.12,2.03,34,.17,.55)
cols=[(.45,.12,.08),(.75,.62,.42),(.13,.2,.24),(.55,.42,.2),(.78,.74,.66)]
for k in range(5): h=random.uniform(.19,.235); box(.026+.007*(k%3),.16,h,.80+k*.036,BW-.11,1.938+h/2,mat("bk%d"%k,cols[k],.6),.002,(0,.0 if k<4 else .16,0))
jars=[(.05,(.72,.62,.42)),(.05,(.28,.14,.07)),(.05,(.62,.22,.1)),(.05,(.86,.82,.72))]
for k,(r,c) in enumerate(jars):
    x=1.20+k*.135; lathe([(0,0),(r-.004,0),(r,.006),(r,.13),(r-.004,.135),(r-.005,.133),(r-.004,.008),(0,.006)],x,BW-.12,1.938,glass,48,None,False); cyl(r-.0065,.09,x,BW-.12,1.99,mat("jar%d"%k,c,.9,bump=((190,190,190),.9,.006)),.004); cyl(r+.002,.018,x,BW-.12,2.082,oak,.004)
bowl(1.88,BW-.13,1.938,.10,cream); bowl(1.88,BW-.13,1.968,.096,ceramic)
# pendant lights over the island
warm=(1,.72,.42)
for x in(-.72,.72):
    tube([(x,-.62,3.4),(x,-.62,2.9),(x,-.62,2.62)],.004,matte); lathe([(.022,.20),(.03,.17),(.075,.13),(.145,.03),(.16,0),(.156,0),(.14,.03),(.07,.125),(.0,.16)],x,-.62,2.40,brass,72,None,False)
    b=bpy.data.meshes.new("bulb"); o=lathe([(0,0),(.022,.006),(.032,.028),(.024,.055),(.0,.07)],x,-.62,2.43,mat("bulb",(1,1,1),.3,emis=warm,es=22),40,None,False)
    d=bpy.data.lights.new("pd","SPOT"); d.energy=26; d.color=warm; d.spot_size=2.2; d.spot_blend=.8; d.shadow_soft_size=.05; q=bpy.data.objects.new("pd",d); C.objects.link(q); q.location=(x,-.62,2.41)
# the island
IX,IY,IZ=1.42,.74,.93; iy=-.80
box(2*IX-.16,2*IY-.22,.79,0,iy,.495,mat("navy",(.055,.085,.10),.45),.003); box(2*IX,2*IY,.045,0,iy,IZ-.0225,walnut,.006)
for k in range(4):
    w=(2*IX-.16)/4; cx=-IX+.08+(k+.5)*w; door(cx,.49,w,.72,iy-IY+.11,MATS["navy"],(-1)**k)
# ------------------------------------------------------------------ the appliances
door_gl=mat("doorglass",(.42,.42,.43),.0,trans=1,ior=1.02,spec=.8,coat=1); enamel=mat("enamel",(.10,.11,.13),.35,coat=.4); cavW=mat("cavw",(.62,.62,.60),.4)
def shell(w,d,h,x,y,z,t,m,inn):   # an open-fronted box: x,z centre, y front
    box(w,t,h,x,y+d-t/2,z,m,.002)
    for q in(-1,1): box(t,d,h,x+q*(w/2-t/2),y+d/2,z,m,.002); box(w,d,t,x,y+d/2,z+q*(h/2-t/2),m,.002)
    a,b=w-2*t,h-2*t; box(a,.004,b,x,y+d-t-.003,z,inn,0)
    for q in(-1,1): box(.004,d-t,b,x+q*(a/2-.002),y+(d-t)/2,z,inn,0); box(a,d-t,.004,x,y+(d-t)/2,z+q*(b/2-.002),inn,0)
P2=math.pi/2
# --- range: oven below, stove on top
tool("oven",0,yF,0); shell(.79,.58,.80,0,.03,.50,.09,steelH,enamel); box(.79,.5,.09,0,.32,.055,matte,0)
for q in(-1,1): box(.0875,.035,.55,q*.34375,.004,.44,steelH,.004); box(.60,.035,.09,0,.004,.44+q*.23,steelH,.004)
box(.612,.008,.382,0,-.008,.44,door_gl,.002); box(.775,.03,.10,0,.002,.13,steelH,.005)
for z in(.33,.50):
    for k in range(13): cyl(.0022,.42,-.264+k*.044,.27,z,chrome,.0005,(P2,0,0),10)
    for y in(.07,.27,.46): cyl(.003,.60,0,y,z,chrome,.0005,(0,P2,0),10)
lathe([(0,0),(.10,0),(.125,.01),(.135,.05),(.141,.052),(.137,.058),(.128,.052),(.0,.05)],0,.20,.335,mat("dish",(.10,.17,.25),.2,coat=.8),64,None,False).scale=(1.35,1,1); 
crust=mat("crust",(.72,.40,.13),.55,sub=.1,bump=((45,45,45),1,.012)); lathe([(.132,.050),(.10,.075),(.05,.086),(0,.088)],0,.20,.335,crust,64,None,False).scale=(1.33,1,1)
g=box(.50,.006,.006,0,.40,.60,black,.001); glow(g,(1,.42,.12),30); lamp((1,.60,.27),13,0,.12,.585,.03)
for dx in(-.31,.31): cyl(.010,.05,dx,-.04,.675,chrome,.002,(P2,0,0),24)
cyl(.0125,.70,0,-.066,.675,chrome,.004,(0,P2,0),32); box(.79,.05,.105,0,.012,.815,steelH,.006)
for k in range(5): cyl(.021,.032,-.30+.15*k,-.028,.815,black if k!=2 else black,.004,(P2,0,0),40); cyl(.024,.006,-.30+.15*k,-.013,.815,chrome,.001,(P2,0,0),40)
end()
tool("stove",0,yF,0); box(.79,.62,.022,0,.31,.888,glossB,.005)
for x,y in((-.23,.16),(.23,.16),(-.23,.45),(.23,.45)):
    r=.042 if y<.3 else .034; cyl(r,.012,x,y,.906,castI,.003); cyl(r*.72,.012,x,y,.917,matte,.004)
    o=lathe([(r*.98,.0),(r*1.30,.006),(r*1.34,.013),(r*1.08,.009),(r*.98,.004)],x,y,.908,black,56,None,False); glow(o,(.10,.26,1),26); lamp((.2,.4,1),.7,x,y,.955,.03)
for x in(-.195,.195):
    for y in(.045,.305,.575): box(.36,.012,.014,x,y,.934,castI,.004)
    for dx in(-.175,.175): box(.012,.54,.014,x+dx,.31,.934,castI,.004)
    for y in(.16,.45): box(.35,.010,.012,x,y,.936,castI,.003); box(.010,.21,.012,x+(-.035 if x<0 else .035),y,.936,castI,.003)
end()
# a pot on the stove, so it's a kitchen someone uses
ORG[0]=None; lathe([(0,0),(.095,0),(.103,.006),(.106,.10),(.109,.103),(.103,.104),(.1,.01),(0,.008)],-.235,yF+.45,.943,steel,72,None,False); lathe([(.105,0),(.107,.004),(.08,.022),(.02,.032),(0,.033)],-.235,yF+.45,1.046,steel,72,None,False); cyl(.013,.02,-.235,yF+.45,1.087,black,.005)
for dx in(-1,1): tube([(-.235+dx*.103,yF+.42,1.015),(-.235+dx*.14,yF+.43,1.02),(-.235+dx*.14,yF+.47,1.02),(-.235+dx*.103,yF+.48,1.015)],.006,steel)
# --- microwave over the range
tool("microwave",0,BW-.4,1.56); shell(.62,.40,.42,-.085,0,.21,.035,steelH,cavW); box(.17,.40,.42,.31,.2,.21,steelH,.003)
for q in(-1,1): box(.04,.02,.36,-.095+q*.2675,-.008,.215,glossB,.004); box(.50,.02,.045,-.095,-.008,.215+q*.1575,glossB,.004)
box(.50,.006,.27,-.095,-.006,.215,door_gl,.001); lathe([(0,0),(.14,0),(.15,.006),(.147,.008),(0,.006)],-.095,.18,.055,ceramic,64,None,False); bowl(-.095,.18,.064,.085,cream,.06); lathe([(0,.052),(.04,.05),(.078,.046)],-.095,.18,.064,mat("soup",(.75,.22,.05),.25,coat=.6,bump=((60,60,60),.6,.004)),48,None,False)
g=box(.05,.004,.02,.12,.20,.375,black,.001); glow(g,(1,.8,.5),12); lamp((1,.78,.48),6.5,-.095,.07,.36,.03)
box(.165,.02,.36,.292,-.008,.215,glossB,.004); g=box(.11,.003,.034,.292,-.0195,.345,glossB,.002); glow(g,(.25,1,.62),7)
for r in range(4):
    for c in range(3): box(.027,.003,.020,.257+c*.035,-.019,.285-r*.036,mat("key",(.10,.10,.11),.5),.003)
cyl(.010,.33,.186,-.05,.215,chrome,.003,None,32)
for dz in(.07,.36): cyl(.007,.05,.186,-.03,dz,chrome,.002,(P2,0,0),20)
for k in range(16): box(.036,.003,.005,-.33+k*.044,-.001,.405,matte,.001)
end()
# --- toaster (left of the range)
tool("toaster",-.76,yF+.27,CT,.10,1.08); o=box(.30,.17,.185,0,0,.108,cream,.045,seg=8); 
for y in(-.034,.034): box(.225,.026,.004,0,y,.2005,steelH,.002); g=box(.205,.015,.006,0,y,.2005,matte,.002); glow(g,(1,.22,.04),34)
lamp((1,.33,.08),2.2,0,0,.26,.05); box(.29,.16,.018,0,0,.012,matte,.006); box(.014,.05,.10,.151,0,.11,chrome,.003); box(.045,.034,.016,.168,0,.145,black,.006); cyl(.018,.016,.157,-.048,.075,chrome,.004,(0,P2,0),40)
for y in(-.034,.034): box(.11,.012,.10,-.02,y,.185,mat("bread",(.62,.36,.14),.9,bump=((90,90,90),.8,.004)),.018,seg=6)
end()
# --- kettle
tool("kettle",-1.27,yF+.29,CT,-.5,1.1); cyl(.092,.022,0,0,.011,black,.005); g=lathe([(.083,.0),(.0865,.0),(.0865,.007),(.083,.007)],0,0,.0225,black,72,None,False); glow(g,(.10,.42,1),14); lamp((.2,.5,1),.45,0,-.13,.04,.03)
lathe([(0,.032),(.078,.032),(.086,.04),(.088,.06),(.080,.13),(.064,.19),(.054,.215),(.052,.222)],0,0,0,cream,96); lathe([(.052,.222),(.050,.232),(.034,.245),(.0,.249)],0,0,0,cream,72,None,False); cyl(.010,.022,0,0,.258,brass,.005)
tube([(.052,0,.215),(.105,0,.222),(.128,0,.17),(.112,0,.09),(.086,0,.062)],.0095,oak); tube([(-.07,0,.085),(-.105,0,.105),(-.118,0,.165),(-.150,0,.198)],.0075,cream); end()
# utensils in a crock
ORG[0]=None; lathe([(.05,0),(.056,.005),(.058,.13),(.06,.136),(.053,.136),(.05,.01),(0,.008)],-1.72,yF+.40,CT,ceramic,64,None,False)
for k,(a,l_) in enumerate([(.2,.29),(1.4,.31),(2.7,.27),(4.0,.30),(5.2,.28)]):
    p=Vector((-1.72,yF+.40,CT+.02)); q=p+Vector((math.cos(a)*.075,math.sin(a)*.05,l_)); tube([p,(p+q)/2,q],.0055,oak if k%2 else steel)
    if k%2: o=box(.052,.012,.08,q.x,q.y,q.z+.02,oak,.02,(0,.15*math.cos(a),a*.3),seg=6)
    else: o=lathe([(0,-.045),(.018,-.03),(.026,0),(.018,.03),(0,.045)],q.x,q.y,q.z+.02,steel,40,None,False); o.scale.y=.35
# --- blender
tool("blender",.72,yF+.27,CT,-.15,1.08); lathe([(.088,0),(.093,.008),(.09,.05),(.070,.115),(.062,.128),(.060,.134)],0,0,0,black,96); cyl(.022,.012,0,-.0855,.055,chrome,.003,(P2+.28,0,0),48); g=lathe([(.022,0),(.026,0),(.026,.004),(.022,.004)],0,-.0835,.055,black,48,(P2+.28,0,0),False); glow(g,(.3,1,.5),16); lamp((.4,1,.55),.7,0,-.17,.06,.02)
lathe([(.050,.136),(.052,.15),(.070,.34),(.074,.352),(.070,.352),(.066,.342),(.047,.152),(0,.150)],0,0,0,glass,96,None,False)
smoothie=mat("berry",(.36,.045,.13),.5,sub=.35,bump=((60,60,60),.5,.01)); lathe([(0,.1515),(.0462,.1535),(.0585,.262),(.050,.266),(0,.2625)],0,0,0,smoothie,96,None,False)
cyl(.075,.022,0,0,.362,black,.006); cyl(.03,.022,0,0,.383,black,.006); tube([(.066,0,.33),(.115,0,.325),(.12,0,.25),(.088,0,.185),(.054,0,.18)],.0088,black); end()
# --- stand mixer
tool("mixer",1.24,yF+.30,CT,-.42,1.02); box(.22,.34,.036,0,.0,.02,blue,.018,seg=8); o=box(.105,.11,.24,0,.12,.145,blue,.04,seg=8)
hd=lathe([(0,-.19),(.03,-.187),(.055,-.165),(.066,-.11),(.070,0),(.066,.10),(.05,.145),(.02,.163),(0,.165)],0,.0,.315,blue,96,(P2,0,0),False); hd.scale=Vector((s_*1 for s_ in(1,1,1)))
lathe([(.050,0),(.053,0),(.053,.012),(.050,.012)],0,-.165,.315,chrome,64,(P2,0,0),False); cyl(.030,.02,0,-.190,.315,chrome,.005,(P2,0,0),48); box(.012,.20,.012,.066,-.02,.312,chrome,.003); cyl(.017,.035,0,-.085,.245,chrome,.004)
lathe([(.045,.04),(.052,.042),(.056,.05),(.090,.10),(.103,.17),(.106,.185),(.102,.186),(.098,.17),(.085,.102),(.05,.055),(0,.052)],0,-.085,0,steel,96,None,False); tube([(.10,-.085,.165),(.15,-.085,.16),(.15,-.085,.105),(.092,-.085,.10)],.0065,steel)
for k in range(6): a=k*math.pi/6; tube([(0,-.085,.235),(.040*math.cos(a),-.085+.040*math.sin(a),.165),(0,-.085,.092),(-.040*math.cos(a),-.085-.040*math.sin(a),.165)],.0016,chrome,cyc=True)
g=cyl(.0075,.006,.0705,.085,.315,black,.002,(0,P2,0),24); glow(g,(.4,1,.55),60); lamp((1,.86,.62),2.4,0,-.12,.27,.02); end()
# a bowl of fruit at the far right
ORG[0]=None; bowl(1.86,yF+.34,CT,.15,walnut,.075)
for x,y,z,r,c in((1.80,.27,.06,.040,(.55,.05,.03)),(1.90,.25,.06,.041,(.80,.30,.03)),(1.87,.36,.06,.040,(.33,.45,.07)),(1.85,.30,.115,.039,(.82,.33,.03)),(1.94,.33,.075,.038,(.60,.07,.04))): o=lathe([(0,.86*r),(.25*r,.93*r),(.62*r,.80*r),(.93*r,.32*r),(r,-.05*r),(.9*r,-.5*r),(.6*r,-.84*r),(.2*r,-.92*r),(0,-.86*r)],x,yF+y,CT+z,mat("fr%.2f"%c[0],c,.32,sub=.15,bump=((220,220,220),.12,.002)),48,(random.uniform(-.4,.4),random.uniform(-.4,.4),0),False)
# --- the island, back row: air fryer, instant pot, slow cooker, rice cooker
r1=iy+.40; r2=iy-.34
tool("airfryer",-1.06,r1,IZ,.16,1.0); lathe([(.118,0),(.134,.012),(.145,.10),(.142,.20),(.125,.27),(.09,.305),(.0,.315)],0,0,0,matte,128); box(.205,.03,.125,0,-.132,.085,matte,.014,seg=6); box(.036,.075,.05,0,-.176,.10,black,.012,seg=6); box(.03,.004,.044,0,-.2145,.10,chrome,.003)
box(.125,.02,.062,0,-.134,.222,glossB,.012,(-.16,0,0),seg=6); g=box(.062,.003,.022,0,-.1455,.226,black,.002,(-.16,0,0)); glow(g,(.12,.62,1),6); lamp((.25,.65,1),1.5,0,-.24,.24,.04); lathe([(.128,0),(.131,0),(.131,.004),(.128,.004)],0,0,.262,chrome,128,None,False); end()
tool("instantpot",-.37,r1,IZ,.05,1.02); cyl(.145,.03,0,0,.018,black,.008); lathe([(.142,.03),(.146,.036),(.146,.205),(.150,.212)],0,0,0,steel,128); lathe([(.156,.212),(.160,.218),(.158,.236),(.140,.258),(.085,.272),(.0,.274)],0,0,0,black,128); box(.12,.035,.04,0,0,.285,black,.014,seg=6); cyl(.013,.025,.07,.05,.278,black,.004); 
for dx in(-1,1): box(.035,.07,.026,dx*.166,0,.198,black,.01,seg=6)
box(.155,.02,.135,0,-.142,.112,glossB,.012,seg=6); g=box(.085,.004,.034,0,-.1535,.145,glossB,.004); glow(g,(1,.10,.05),14); lamp((1,.2,.1),1.4,0,-.24,.15,.03)
for r in range(2):
    for c in range(4): box(.024,.003,.014,-.05+c*.0335,-.1528,.104-r*.026,MATS["key"],.003)
end()
tool("crockpot",.37,r1,IZ,-.05,1.0); o=lathe([(.125,0),(.143,.012),(.152,.06),(.154,.145),(.150,.158)],0,0,0,steel,128); o.scale=(1.22,.92,1); o=lathe([(.150,.158),(.160,.163),(.160,.172),(.150,.174)],0,0,0,glossB,128,None,False); o.scale=(1.22,.92,1); o=lathe([(.150,.172),(.146,.186),(.10,.214),(.04,.224),(0,.225)],0,0,0,smoke,128,None,False); o.scale=(1.22,.92,1); stew=lathe([(.147,.152),(.09,.157),(0,.155)],0,0,0,mat("stew",(.36,.09,.02),.3,coat=.5,bump=((38,38,38),1,.02)),96,None,False); stew.scale=(1.2,.9,1)
cyl(.018,.026,0,0,.238,black,.008)
for dx in(-1,1): box(.05,.075,.024,dx*.205,0,.125,black,.01,seg=6)
box(.10,.012,.05,0,-.136,.062,glossB,.008); cyl(.017,.02,0,-.146,.062,chrome,.004,(P2,0,0),48); g=cyl(.0055,.004,.036,-.143,.062,black,.001,(P2,0,0),24); glow(g,(1,.35,.05),120); lamp((1,.45,.12),1.8,0,-.23,.08,.03); end()
tool("ricecooker",1.06,r1,IZ,-.18,1.0); lathe([(.108,0),(.122,.01),(.136,.06),(.140,.12),(.137,.165)],0,0,0,white,128); lathe([(.139,.166),(.139,.176),(.125,.205),(.08,.226),(0,.232)],0,0,0,white,128,None,False); lathe([(.1385,.163),(.1405,.165),(.1405,.169),(.1385,.170)],0,0,0,chrome,128,None,False); tube([(-.125,.02,.185),(-.10,.03,.262),(0,.035,.285),(.10,.03,.262),(.125,.02,.185)],.0085,mat("grey",(.45,.45,.44),.4)); cyl(.016,.012,.03,.05,.232,MATS["grey"],.004)
box(.10,.02,.072,0,-.131,.082,MATS["grey"],.02,(-.07,0,0),seg=6); g=box(.05,.004,.017,0,-.1435,.10,glossB,.002,(-.07,0,0)); glow(g,(1,.55,.10),13); box(.034,.012,.018,0,-.144,.067,white,.005); lamp((1,.6,.2),1.3,0,-.22,.10,.03); end()
# --- front row: waffle maker, panini press, grill, food processor
tool("waffle",-1.06,r2,IZ,.25,1.0); cyl(.128,.05,0,0,.032,black,.018); g=cyl(.105,.006,0,0,.059,castI,.002); glow(g,(1,.40,.09),1.5); waf=mat("waf",(.66,.37,.12),.7,sub=.1); cyl(.100,.013,0,0,.066,waf,.005)
for k in range(-4,5):
    L=math.sqrt(max(0,.095**2-(k*.021)**2))*2
    if L>.03: box(L,.006,.008,0,k*.021,.0755,waf,.002); box(.006,L,.008,k*.021,0,.0755,waf,.002)
box(.05,.075,.02,0,-.15,.036,black,.008,seg=6); ORG[0]=ORG[0]@Matrix.Translation((0,.115,.066))@Matrix.Rotation(-1.12,4,"X")@Matrix.Translation((0,-.115,0)); cyl(.128,.04,0,0,.03,steel,.016); cyl(.112,.006,0,0,.008,castI,.002)
for k in range(-4,5):
    L=math.sqrt(max(0,.10**2-(k*.021)**2))*2
    if L>.03: box(L,.008,.010,0,k*.021,.002,castI,.002); box(.008,L,.010,k*.021,0,.002,castI,.002)
box(.05,.075,.02,0,-.15,.026,black,.008,seg=6); end(); tool("waffle",-1.06,r2,IZ,.25,1); lamp((1,.5,.16),2.6,0,-.02,.16,.05); g=cyl(.005,.004,.07,-.112,.04,black,.001,(P2,0,.55),20); glow(g,(.4,1,.4),80); end()
tool("paninipress",-.37,r2,IZ,.06,1.0); box(.30,.25,.045,0,0,.034,black,.014,seg=6); g=box(.262,.215,.006,0,0,.059,castI,.002); glow(g,(1,.24,.05),1.6)
for k in range(11): box(.262,.007,.008,0,-.10+k*.02,.063,castI,.0025)
brd=mat("panini",(.70,.44,.19),.85,bump=((120,120,120),.7,.003)); box(.155,.115,.022,0,-.01,.079,brd,.010,(0,0,.08),seg=6); box(.150,.112,.008,0,-.012,.094,mat("cheese",(.90,.55,.10),.35,sub=.2),.003,(0,0,.08)); box(.158,.118,.024,0,-.01,.110,brd,.011,(0,0,.08),seg=6)
for k in range(5): box(.004,.112,.002,-.055+k*.028,-.01,.1225,mat("char",(.14,.06,.02),.8),.0009,(0,0,.08))
ORG[0]=ORG[0]@Matrix.Translation((0,.115,.075))@Matrix.Rotation(-.92,4,"X")@Matrix.Translation((0,-.115,0)); box(.30,.25,.05,0,0,.03,steelH,.016,seg=6)
for k in range(11): box(.262,.007,.008,0,-.10+k*.02,.004,castI,.0025)
for dx in(-.10,.10): box(.018,.05,.018,dx,-.14,.034,black,.005)
cyl(.012,.22,0,-.165,.034,black,.004,(0,P2,0),32); end(); tool("paninipress",-.37,r2,IZ,.06,1); lamp((1,.42,.12),2.6,0,-.02,.17,.05); g=cyl(.005,.004,.11,-.1265,.034,black,.001,(P2,0,0),20); glow(g,(1,.2,.1),80); end()
tool("grill",.38,r2,IZ,-.05,1.0); box(.42,.27,.04,0,0,.032,matte,.016,seg=6); g=box(.36,.21,.004,0,0,.053,castI,.002); glow(g,(1,.20,.03),2.4)
for k in range(15): box(.008,.215,.012,-.168+k*.024,0,.060,castI,.003)
for dx in(-1,1): box(.05,.10,.018,dx*.225,0,.045,black,.008,seg=6)
def patty(x,y,a,m,s): o=lathe([(0,0),(.9*s,.002),(s,.010),(.95*s,.019),(.6*s,.024),(0,.023)],x,y,.066,m,48,(0,0,a),False); o.scale=(1.15,.85,1); return o
salmon=mat("chicken",(.62,.33,.13),.55,sub=.1,bump=((70,70,70),.6,.005)); patty(-.085,.02,.5,salmon,.052); patty(.02,-.03,-.4,salmon,.05)
for x,y,a in((.115,.05,.2),(.135,0,.05),(.11,-.055,-.1)): lathe([(0,-.06),(.006,-.057),(.007,.02),(.010,.05),(0,.065)],x,y,.073,mat("asp",(.13,.30,.05),.45),24,(0,P2,a),False)
g=cyl(.012,.016,.17,-.142,.034,chrome,.003,(P2,0,0),40); g2=cyl(.004,.004,.135,-.1365,.034,black,.001,(P2,0,0),20); glow(g2,(1,.15,.05),80); lamp((1,.36,.08),3.2,0,0,.14,.08); end()
tool("foodprocessor",1.06,r2,IZ,-.22,1.0); box(.215,.20,.105,0,0,.055,white,.03,seg=8); box(.10,.006,.045,0,-.1005,.055,MATS["grey"],.008); 
for k in range(3): cyl(.0095,.007,-.03+k*.03,-.105,.055,chrome,.002,(P2,0,0),32)
g=box(.05,.003,.006,0,-.1042,.077,black,.001); glow(g,(.3,1,.5),30); lamp((.45,1,.55),.7,0,-.2,.08,.02)
lathe([(.086,.110),(.09,.113),(.099,.225),(.096,.226),(.0875,.117),(0,.115)],0,0,0,glass,96,None,False); pesto=mat("pesto",(.14,.27,.045),.6,bump=((90,90,90),1,.01)); lathe([(0,.1165),(.086,.118),(.0905,.158),(.06,.166),(0,.158)],0,0,0,pesto,96,None,False); lathe([(.101,.226),(.102,.236),(.085,.246),(0,.249)],0,0,0,glass,96,None,False); lathe([(.030,.246),(.031,.31),(.028,.31),(.027,.25)],-.03,.01,0,glass,48,None,False); cyl(.0255,.05,-.03,.01,.305,white,.006); tube([(.098,0,.215),(.145,0,.21),(.145,0,.15),(.092,0,.135)],.009,white); end()
# a little life on the island: a board with a lemon and herbs, a folded cloth
ORG[0]=None; o=box(.012+.20,.30,.018,0,iy+.02,IZ+.009,oak,.012,(0,0,P2),seg=6)
lem=mat("lemon",(.86,.62,.05),.4,sub=.2,bump=((260,260,260),.3,.002))
lathe([(0,.040),(.006,.034),(.018,.027),(.0265,.008),(.0265,-.008),(.018,-.027),(.006,-.034),(0,-.038)],-.07,iy+.03,IZ+.045,lem,40,(P2,0,.7),False); lathe([(0,.040),(.006,.034),(.018,.027),(.0265,.008),(.0265,-.008),(.018,-.027),(.006,-.034),(0,-.038)],-.02,iy-.01,IZ+.045,lem,40,(P2,0,-.4),False)
plant(.08,iy+.02,IZ+.018,16,.075,.8)
# ------------------------------------------------------------------ daylight
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; n=w.node_tree.nodes; n["Background"].inputs[0].default_value=(.62,.74,.95,1); n["Background"].inputs[1].default_value=.42
sun=bpy.data.lights.new("sun","SUN"); sun.energy=2.5; sun.angle=.018; sun.color=(1,.86,.68); so=bpy.data.objects.new("sun",sun); C.objects.link(so); so.rotation_euler=Vector((1,.42,-.62)).to_track_quat("-Z","Y").to_euler()
a=bpy.data.lights.new("win","AREA"); a.shape="RECTANGLE"; a.size=3.4; a.size_y=1.8; a.energy=60; a.color=(.86,.93,1); ao=bpy.data.objects.new("win",a); C.objects.link(ao); ao.location=(-W/2-.25,-.75,1.86); ao.rotation_euler=(0,-P2,0); ao.visible_camera=False
f=bpy.data.lights.new("fill","AREA"); f.size=3.6; f.energy=34; f.color=(1,.95,.88); fo=bpy.data.objects.new("fill",f); C.objects.link(fo); fo.location=(.6,-3.7,3.2); fo.rotation_euler=(Vector((0,.4,.9))-fo.location).to_track_quat("-Z","Y").to_euler(); fo.visible_camera=False
# ------------------------------------------------------------------ camera and passes
MODE=sys.argv[4] if len(sys.argv)>4 else "both"
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); C.objects.link(co); S.camera=co; co.location=(0,-4.75,3.62); tgt=Vector((0,.12,1.12)); co.rotation_euler=(tgt-co.location).to_track_quat("-Z","Y").to_euler()
R=S.render; R.engine="CYCLES"; R.resolution_x=1200; R.resolution_y=950; cam.shift_y=-.012; R.resolution_percentage=PCT; cam.sensor_fit="HORIZONTAL"; cam.lens=52; cam.clip_end=50
cam.dof.use_dof=True; cam.dof.focus_distance=5.2; cam.dof.aperture_fstop=11
cy=S.cycles; cy.samples=SPP; cy.use_adaptive_sampling=False; cy.max_bounces=8; cy.transmission_bounces=8; cy.transparent_max_bounces=6; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=4; cy.use_denoising=True; cy.device="CPU"
vl=S.view_layers[0]; R.image_settings.media_type="MULTI_LAYER_IMAGE"; R.image_settings.file_format="OPEN_EXR_MULTILAYER"; R.image_settings.color_depth="16"
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view as wc
an={}
for t in TOOLS:
    ps=[wc(S,co,o.matrix_world@Vector(c)) for o in ALL[t] for c in o.bound_box]
    an[t]=[round(min(p.x for p in ps),4),round(1-max(p.y for p in ps),4),round(max(p.x for p in ps),4),round(1-min(p.y for p in ps),4)]
json.dump(an,open(OUT+"/anchors.json","w"))
# every lit thing belongs to a tool: switch them on and off by name
LIT={t:[] for t in TOOLS}
for m in bpy.data.materials:
    if m.name.startswith("g_"): p=m.node_tree.nodes["Principled BSDF"]; LIT[m.name.split("_")[1]].append((p.inputs["Emission Strength"],p.inputs["Emission Strength"].default_value))
for o in bpy.data.objects:
    if o.type=="LIGHT" and o.lightgroup: LIT[o.lightgroup].append((o.data,o.data.energy))
def light(on):
    for t in TOOLS:
        for a,v in LIT[t]:
            v=v if t in on else 0
            if hasattr(a,"energy"): a.energy=v
            else: a.default_value=v
if MODE in("base","both"):
    light([]); vl.use_pass_object_index=True; vl.use_pass_z=True; R.filepath=OUT+"/base.exr"; bpy.ops.render.render(write_still=True); print("base",flush=True); vl.use_pass_object_index=False; vl.use_pass_z=False
if MODE!="base":
    rooms=[(o.data,o.data.energy) for o in bpy.data.objects if o.type=="LIGHT" and not o.lightgroup]
    for d,_ in rooms: d.energy=0
    n["Background"].inputs[1].default_value=0; MATS["bulb"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value=0
    R.use_border=True; R.use_crop_to_border=True; boxes={}
    for t in (TOOLS if MODE in("both","lights") else MODE.split(",")):
        x0,y0,x1,y1=an[t]; mx=max(.10,(x1-x0)*.55); my=.075; g=lambda v,N,f:f(v*N)/N
        b=[max(0,g(x0-mx,75,math.floor)),max(0,g(y0-my,75,math.floor)),min(1,g(x1+mx,75,math.ceil)),min(1,g(y1+my,75,math.ceil))]; boxes[t]=b
        R.border_min_x,R.border_max_x,R.border_min_y,R.border_max_y=b[0],b[2],1-b[3],1-b[1]
        light([t]); R.filepath=OUT+"/l_%s.exr"%t; bpy.ops.render.render(write_still=True); print(t,flush=True)
        json.dump(boxes,open(OUT+"/boxes.json","w"))
print("done",flush=True)
