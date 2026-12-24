"""idle.py [ids]: units that stand idle while the enemy is among them. Per unit and phase: seconds of playback in which at least a fifth of its men
have an enemy within NEAR m although the unit is not flagged as fighting ("idle"), and for guns also crews that still stand after the enemy went through them ("overrun")"""
import json,math,sys,glob,re
import numpy as np
from wallx import mn,pose
R='battles/';NEAR=30
g=np.array([(s,d) for s in np.linspace(-.48,.48,13) for d in(.02,.35,.7,.98)])
def men(q):
    h=math.radians(q[2]);c,s=math.cos(h),math.sin(h);return np.stack([q[0]+c*q[3]*g[:,0]-s*q[4]*g[:,1],q[1]-s*q[3]*g[:,0]-c*q[4]*g[:,1]],1)
def alive(T,t):
    if t<=T[0][0]:return T[0][8]
    for a,b in zip(T,T[1:]):
        if a[0]<=t<=b[0]:return a[8]+(b[8]-a[8])*(t-a[0])/max(1e-6,b[0]-a[0])
    return T[-1][8]
def inside(P,q,m):
    """distance of points P to the block q (0 inside)"""
    h=math.radians(q[2]);c,s=math.cos(h),math.sin(h);x=P[:,0]-q[0];y=P[:,1]-q[1];u=x*c-y*s;v=-(x*s+y*c)
    return np.hypot(np.maximum(0,abs(u)-q[3]/2),np.maximum(0,np.maximum(-v,v-q[4])))
def run(id):
    B=json.load(open(R+id+'.json'));U=[]
    for u in B['units']:
        if u['kind'] in('plane','ship','cattle') or u.get('duel'):continue
        T=[[mn(k[0])]+k[1:] for k in u['track']];U.append((u,T,mn(u['from']) if u.get('from') else -1,mn(u['until']) if u.get('until') else 9999,[(mn(a[0]),mn(a[1])) for a in u.get('fight',[])]))
    out={}
    for k,p in enumerate(B['phases']):
        a,b=mn(p['start']),mn(p['end']);n=24
        for j in range(n):
            t=a+(b-a)*(j+.5)/n;P=[(u,pose(T,t),alive(T,t),f) for u,T,x,y,f in U if x<=t<y]
            for u,q,al,f in P:
                if al<.12:continue
                M=None
                for e,qe,ae,fe in P:
                    if e['side']==u['side'] or ae<.12 or math.dist(q[:2],qe[:2])>(q[3]+qe[3])/2+q[4]+qe[4]+NEAR:continue
                    if M is None:M=men(q)
                    s=(inside(M,qe,0)<NEAR).mean()
                    if s<.2:continue
                    fi=any(x-1<=t<=y+1 for x,y in f);z=out.setdefault((k+1,u['id'],e['id']),[0,0,0,1,u['kind'],u['label'],e['label'],0]);sec=p['play']/n
                    if not fi:
                        z[0]+=sec
                        if any(x-1<=t<=y+1 for x,y in fe):z[7]+=sec
                    if s>.5 and (inside(M,qe,0)<1).mean()>.4:z[1]+=sec
                    z[2]=max(z[2],s);z[3]=min(z[3],al)
    r=[]
    for (k,u,e),z in out.items():
        if z[0]>=1.5 or z[4]=='gun' and z[1]>1.5 and z[3]>.25:r.append((id,k,u,e,z[4],'idle %.0fs'%z[0],'among %.0fs'%z[1],'share %.2f'%z[2],'left %.2f'%z[3],'foe %.0fs'%z[7],z[5][:26],'|',z[6][:26]))
    return r
if __name__=='__main__':
    ids=sys.argv[1:] or sorted(re.sub('.*/|.json','',f) for f in glob.glob(R+'*.json') if 'terrain' not in f and 'index' not in f)
    from multiprocessing import Pool
    N=0;m=set()
    for r in Pool(4).imap(run,ids):
        for x in r:print(*x);N+=1;m.add(x[0])
    print(N,'cases',len(m),'battles')
