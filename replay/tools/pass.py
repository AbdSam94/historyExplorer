"""pass.py [ids]: units that walk right through an enemy block that is still standing. For every pair and phase: the share of the men (a grid of 52 points)
that enter the enemy block on one side and leave it on another at least 40 m of travel later, measured in the enemy's own frame. Not counted: planes, ships, guns, duels,
units in flight or almost destroyed, units that gave up. units of a `lanes PHASE:ID` line (they pass through gaps the enemy left)"""
import json,math,sys,glob,re
import numpy as np
from wallx import mn,pose
from idle import men,alive,inside
R='battles/'
def loose(T,t):
    for a,b in zip(T,T[1:]):
        if a[0]<=t<=b[0]:return max(a[9],b[9])
    return T[-1][9]
def local(P,q):
    h=math.radians(q[2]);c,s=math.cos(h),math.sin(h);x=P[:,0]-q[0];y=P[:,1]-q[1];return np.stack([x*c-y*s,x*s+y*c],1)
def plain(T):
    """men turn about one by one, the block does not wheel: write a turn of more than 90 degrees as the same rectangle seen from behind"""
    out=[list(T[0])];turned=False
    for k in T[1:]:
        k=list(k);h=k[3]
        if abs((h-out[-1][3]+180)%360-180)>90:a=math.radians(h);k[1]-=math.sin(a)*k[5];k[2]-=math.cos(a)*k[5];k[3]=(h+180)%360
        out.append(k)
    return out
def gone_(A,E,j):
    """a unit in flight that the enemy runs over (he moves more than it does)"""
    i=max(0,j-1);f=lambda Z:math.dist(Z[i][0][:2],Z[j][0][:2]) if Z[i] and Z[j] else 0
    return f(E)>=f(A)
def cases(B,ok=(),cut=.35):
    ok=set(ok)|set(B.get('lanes',()));U=[]
    for u in B['units']:
        if u['kind'] in('plane','ship','cattle','gun') or u.get('duel'):continue
        T=plain([[mn(k[0])]+list(k[1:]) for k in u['track']]);U.append((u,T,mn(u['from']) if u.get('from') else -1,mn(u['until']) if u.get('until') else 9999,mn(u['yields']) if u.get('yields') else 9999))
    side=[[x for x in U if x[0]['side']==s] for s in sorted({u['side'] for u in B['units']})];out=[]
    ph=[(mn(p['start']),mn(p['end'])) for p in B['phases']];ts=[]
    for k,(a,b) in enumerate(ph):
        n=max(16,min(72,int(B['phases'][k]['play']*3)));ts+=[(k,a+(b-a)*j/n) for j in range(n)]
    PZ={}
    for u,T,x,y,g in U:PZ[u['id']]=[(pose(T,t),alive(T,t),loose(T,t)) if x<=t<min(y,g) else None for k,t in ts]
    M={i:[men(z[0]) if z else None for z in v] for i,v in PZ.items()}
    for u,*_ in U:
        for e,*_ in U:
            if e['side']==u['side']:continue
            A,E_=PZ[u['id']],PZ[e['id']];
            if not any(a and z and math.dist(a[0][:2],z[0][:2])<(a[0][3]+z[0][3])/2+a[0][4]+z[0][4] for a,z in zip(A,E_)):continue
            st=np.zeros(52,int);ent=np.zeros((52,2));n0=[0]*52;L0=None;t1=0
            for j,(k,t) in enumerate(ts):
                a,z=A[j],E_[j]
                if not a or not z or a[1]<.12 or z[1]<.2 or z[2]>=.75 or a[2]>=.75 and gone_(A,E_,j):st[:]=0;L0=None;continue
                if math.dist(a[0][:2],z[0][:2])>(a[0][3]+z[0][3])/2+a[0][4]+z[0][4]+400:st[:]=0;L0=None;continue
                L=local(M[u['id']][j],z[0]);w,d=z[0][3]/2,z[0][4]
                if L0 is not None:
                    mv=np.hypot(*(L-L0).T)
                    # sub-steps, so that a fast rider does not jump over a thin line
                    for s in np.linspace(1/6,1,6):
                        P=L0+(L-L0)*s;ins=(abs(P[:,0])<w)&(P[:,1]<0)&(P[:,1]>-d)
                        new=ins&(st==0);ent[new]=P[new];st[new]=1
                        gone=~ins&(st==1)
                        for i in np.where(gone)[0]:
                            en,ex=ent[i],P[i];sd=lambda q:'F' if q[1]>-d*.5 and abs(q[0])<w*.93 else 'B' if abs(q[0])<w*.93 else 'L' if q[0]<0 else 'R'
                            st[i]=0;t1=t1 or t
                            if sd(en)!=sd(ex) and {sd(en),sd(ex)}&{'F','B'} and (math.dist(en,ex)>max(18,d*.7)):n0[i]=1;key=(k,t)
                            elif {sd(en),sd(ex)}=={'L','R'}:n0[i]=1;key=(k,t)
                L0=L
                if j+1==len(ts) or ts[j+1][0]!=k:
                    f=sum(n0)/52
                    if f>=cut and f"{k+1}:{u['id']}" not in ok and f"{k+1}:{e['id']}" not in ok:out.append((B['id'],k+1,u['id'],e['id'],round(f,2),u['kind'],e['kind'],u['label'][:26],'|',e['label'][:26],int(t1)))
                    n0=[0]*52;t1=0
    return out
def run(i):return cases(json.load(open(R+i+'.json')))
if __name__=='__main__':
    ids=sys.argv[1:] or sorted(re.sub('.*/|.json','',f) for f in glob.glob(R+'*.json') if 'terrain' not in f and 'index' not in f)
    from multiprocessing import Pool
    N=0;m=set()
    for r in Pool(4).imap(run,ids):
        for x in r:print(*x);N+=1;m.add(x[0])
    print(N,'cases',len(m),'battles')
