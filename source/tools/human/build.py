# Turns MakeHuman's CC0 base mesh into the pilot: four faces, posed onto the suit's joints, packed small.
# usage: build.py <folder with base.obj, default.mhskel, default_weights.mhw, t/*.target> <out folder>
import sys, json, zlib, numpy as np
src, out = sys.argv[1:3]; V=[]; UV=[]; G={}; g=None
for l in open(src+'/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt': UV.append([float(x) for x in p[1:3]])
    elif p[0]=='g': g=p[1]
    elif p[0]=='f': G.setdefault(g,[]).append([[int(y) if y else 0 for y in x.split('/')][:2] for x in p[1:]])
V=np.array(V); UV=np.array(UV); N=len(V)
def target(n):
    d=np.zeros((N,3))
    for l in open(f'{src}/t/{n}.target'):
        p=l.split()
        if len(p)==4 and p[0][0]!='#': d[int(p[0])]=[float(x) for x in p[1:]]
    return d
def person(sex, races, muscle, thin=0):
    v=V.copy()
    for r,w in races.items(): v+=w*target(f'{r}-{sex}-young')
    v+=(1-muscle-thin)*target(f'universal-{sex}-young-averagemuscle-averageweight')+muscle*target(f'universal-{sex}-young-maxmuscle-averageweight')
    if thin: v+=thin*target(f'universal-{sex}-young-averagemuscle-minweight')
    return v
people=[person('female',dict(african=.25,caucasian=.5,asian=.25),.3,.2), person('male',dict(caucasian=.75,asian=.25),.45), person('female',dict(asian=.8,caucasian=.2),.25,.25), person('male',dict(african=.8,caucasian=.2),.45)]
sk=json.load(open(src+'/default.mhskel')); wj=json.load(open(src+'/default_weights.mhw'))['weights']
J=['hips','spine','neck','head','shoulderL','elbowL','wristL','hipL','kneeL','ankleL','shoulderR','elbowR','wristR','hipR','kneeR','ankleR']
def owner(b):
    s=b[-1] if b[-2:] in('.L','.R') else ''; n=b.split('.')[0]
    if n in('root','pelvis','spine05'): return 'hips'
    if n.startswith(('spine','breast','clavicle','shoulder')): return 'spine'
    if n.startswith('neck'): return 'neck'
    if n.startswith('upperarm'): return 'shoulder'+s
    if n.startswith('lowerarm'): return 'elbow'+s
    if n.startswith(('wrist','metacarpal','finger')): return 'wrist'+s
    if n.startswith('upperleg'): return 'hip'+s
    if n.startswith('lowerleg'): return 'knee'+s
    if n.startswith(('foot','toe')): return 'ankle'+s
    return 'head'
W=np.zeros((N,16))
for b,l in wj.items():
    k=J.index(owner(b))
    for i,w in l: W[i,k]+=w
nb=13380; miss=np.where(W.sum(1)<1e-6)[0]; have=np.where(W[:nb].sum(1)>1e-6)[0]; print('unweighted',len(miss))
from scipy.spatial import cKDTree
t=cKDTree(V[have]); d,ix=t.query(V[miss],k=4); W[miss]=W[have[ix]].mean(1); W/=W.sum(1,keepdims=True)
def joint(v,b,end='head'): return v[sk['joints'][sk['bones'][b][end]]].mean(0)
# where each joint sits in the suit, in meters
T=dict(hips=(0,0,0),spine=(0,.12,0),neck=(0,.64,0),head=(0,.81,.012)); 
for s,k in(('L',1),('R',-1)): T.update({'shoulder'+s:(k*.215,.55,0),'elbow'+s:(k*.215,.26,0),'wrist'+s:(k*.215,-.005,0),'hip'+s:(k*.1,-.05,0),'knee'+s:(k*.1,-.48,0),'ankle'+s:(k*.1,-.91,0)})
def align(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); w=a@b; K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+K+K@K/(1+w)
def pose(v):
    S=.1; X=[]; H=joint(v,'head'); pel=(joint(v,'upperleg01.L')+joint(v,'upperleg01.R'))/2; nk=joint(v,'neck01'); 
    top=v[:nb][:,1].max(); eye=v[[i for q in G['helper-l-eye'] for i,_ in[(a-1,b) for a,b in q]]].mean(0)
    A={}
    # trunk: straight up, stretched to the suit's spine
    ys=[pel[1],nk[1]]; yt=[-.05,.64]; k=(yt[1]-yt[0])/(ys[1]-ys[0])
    def trunk(q): r=(q-[0,0,nk[2]*0])*S*.98; r[:,1]=yt[0]+(q[:,1]-ys[0])*k; r[:,2]=(q[:,2]-(pel[2]+(nk[2]-pel[2])*np.clip((q[:,1]-ys[0])/(ys[1]-ys[0]),0,1)))*S*.95; return r
    o=np.zeros_like(v)
    def limb(a,b,ta,tb,w): 
        R=align(b-a,np.array(tb)-np.array(ta)); L=np.linalg.norm(np.array(tb)-np.array(ta))/np.linalg.norm(b-a)
        def f(q): r=(q-a)@R.T; r[:,1]*=L; r[:,[0,2]]*=w; return r+np.array(ta)
        return f
    F={'hips':trunk,'spine':trunk}; hs=.0985
    F['head']=lambda q:(q-eye*[0,1,1])*hs+np.array([0,.825,.085]); hj=F['head'](H[None])[0]
    def neck(q): u=np.clip((q[:,1]-nk[1])/(H[1]-nk[1]),0,1)[:,None]; return trunk(q)*(1-u)+F['head'](q)*u
    F['neck']=neck
    for s in 'LR':
        a,b,c=joint(v,'upperarm01.'+s),joint(v,'lowerarm01.'+s),joint(v,'wrist.'+s); f=joint(v,'finger3-1.'+s)
        F['shoulder'+s]=limb(a,b,T['shoulder'+s],T['elbow'+s],S*.95); F['elbow'+s]=limb(b,c,T['elbow'+s],T['wrist'+s],S*.95)
        h=limb(c,f,T['wrist'+s],np.array(T['wrist'+s])-[0,np.linalg.norm(f-c)*S,0],S); F['wrist'+s]=h
        a,b,c=joint(v,'upperleg01.'+s),joint(v,'lowerleg01.'+s),joint(v,'foot.'+s)
        F['hip'+s]=limb(a,b,T['hip'+s],T['knee'+s],S*.95); F['knee'+s]=limb(b,c,T['knee'+s],T['ankle'+s],S*.95); ta=np.array(T['ankle'+s]); F['ankle'+s]=(lambda c,ta:lambda q:(q-c)*S+ta)(c,ta)
    for i,n in enumerate(J): o+=W[:,i:i+1]*F[n](v)
    return o
P=[pose(v) for v in people]
# pieces: 0 face and neck, 1 hands, 2 flight suit, 3 eyes, 4 lashes, 5 scalp shell
hd=W[:,3]+W[:,2]; ws=W[:,6]+W[:,12]; F0,F1=[],[]
base=P[0]
for q in G['body']:
    i=[a-1 for a,_ in q]
    if min(hd[i])>.35 and base[i][:,1].min()>.62: F0.append(q)
    elif min(ws[i])>.25: F1.append(q)
print('face',len(F0),'hands',len(F1))
parts=[F0,F1,G['helper-tights'],G['helper-l-eye']+G['helper-r-eye'],G['helper-l-eyelashes-1']+G['helper-l-eyelashes-2']+G['helper-r-eyelashes-1']+G['helper-r-eyelashes-2']]
lip=np.linalg.norm(target('mouth-lowerlip-volume-incr'),axis=1)+np.linalg.norm(target('mouth-upperlip-volume-incr'),axis=1); lip/=lip.max()
# drop the inside of the mouth: faces far behind the lips and near the middle
m=base[np.where(lip>.5)[0]].mean(0); print('mouth',m)
vm={}; vid=[]; uvi=[]; I=[]; R=[]
for k,fs in enumerate(parts):
    a=len(I)
    for q in fs:
        c=base[[x-1 for x,_ in q]].mean(0)
        if k==0 and abs(c[0])<.027 and abs(c[1]-m[1])<.024 and c[2]<m[2]-.022 and c[2]>m[2]-.09 and c[1]>m[1]-.016: continue
        t=[]
        for x,u in q:
            key=(k,x-1)
            if key not in vm: vm[key]=len(vid); vid.append(x-1); uvi.append(0)
            t.append(vm[key])
        I+= [t[0],t[1],t[2],t[0],t[2],t[3]] if len(t)==4 else t
    R+=[a,len(I)-a]
vid=np.array(vid); n=len(vid); print('verts',n,'tris',len(I)//3,'ranges',R)
q=np.round(np.stack([p[vid] for p in P])*20000).astype(np.int16); de=[q[0]]+[(q[i].astype(int)-q[0]).astype(np.int16) for i in(1,2,3)]
top=np.argsort(-W[vid],1)[:,:3]; tw=np.take_along_axis(W[vid],top,1); tw/=tw.sum(1,keepdims=True); tw=np.round(tw*255).astype(np.uint8)
split=lambda a:np.frombuffer(a.tobytes(),np.uint8).reshape(-1,2).T.tobytes()  # high and low bytes apart: packs smaller
ii=np.diff(np.array(I),prepend=0).astype(np.int16)
raw=np.array([n,len(I)]+R,np.uint32).tobytes()+b''.join(split(d.T.copy()) for d in de)+split(ii)+top.astype(np.uint8).T.tobytes()+tw.T.tobytes()+np.round(np.clip(lip[vid]*1.6,0,1)*255).astype(np.uint8).tobytes()
z=zlib.compress(raw,9)[2:-4]; import base64; json.dump({'b':base64.b64encode(z).decode()},open(out+'/human.json','w')); print('raw',len(raw),'packed',len(z))
np.savez(src+'/dbg.npz',P=q/20000.,I=np.array(I),R=np.array(R),lip=lip[vid])

