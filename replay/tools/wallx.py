"""wallx.py [ids]: which units pass through a standing wall. Per unit and phase: share of its men that cross, the wall, where, from which time"""
import json,math,glob,sys,re
mn=lambda s:int(s[:2])*60+int(s[3:])
R='battles/'
def pose(T,t):
    if t<=T[0][0]:return T[0][1:6]
    for a,b in zip(T,T[1:]):
        if a[0]<=t<=b[0]:
            k=(t-a[0])/max(1e-6,b[0]-a[0]);d=(b[3]-a[3]+180)%360-180
            v=[x+(y-x)*k for x,y in zip(a[1:6],b[1:6])];v[2]=a[3]+d*k;return v
    return T[-1][1:6]
G=[(s,d) for s in(-.45,-.3,-.15,0,.15,.3,.45) for d in(.05,.5,.95)]
def men(q):
    h=math.radians(q[2]);c,s=math.cos(h),math.sin(h)
    return [(q[0]+c*q[3]*a-s*q[4]*d,q[1]-s*q[3]*a-c*q[4]*d) for a,d in G]
def X(p,q,a,b):
    o=lambda u,v,w:(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0])
    A,B,C,D=o(a,b,p),o(a,b,q),o(p,q,a),o(p,q,b)
    if A*B<0 and C*D<0:k=A/(A-B);return (p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k)
def walls(B):
    W=[]
    for i,p in enumerate(B['places']):
        if p['kind'] in('wall','palisade') and p.get('line') and p.get('height',9)>1:
            W.append((p.get('name') or f'wall {i}',p['line'],p.get('breaches',[]),p.get('crossings',[]),mn(p['from']) if p.get('from') else -1,mn(p['until']) if p.get('until') else 9999))
    return W
def run(id,full=False):
    B=json.load(open(R+id+'.json'));W=walls(B);out={}
    if not W:return out
    P=[(mn(p['start']),mn(p['end'])) for p in B['phases']]
    for u in B['units']:
        if u.get('kind') in('plane','ship'):continue
        T=[[mn(k[0])]+k[1:] for k in u['track']];t0=mn(u['from']) if u.get('from') else P[0][0];t1=mn(u['until']) if u.get('until') else P[-1][1]
        for i,(a,b) in enumerate(P):
            n=60;prev=None
            for j in range(n+1):
                t=a+(b-a)*j/n
                if t<t0 or t>t1:prev=None;continue
                M=men(pose(T,t))
                if prev:
                    for g,(p,q) in enumerate(zip(prev,M)):
                        if math.dist(p,q)<.5:continue
                        for w in W:
                            if not w[4]<=t<w[5]:continue
                            for c,d in zip(w[1],w[1][1:]):
                                x=X(p,q,c,d)
                                if not x:continue
                                ok=any(math.dist(x,(o['r'],o['f']))<=o.get('width',120)/2+15 and t>=mn(o.get('open') or o['from']) for o in w[2])
                                ok=ok or any(math.dist(x,(o['r'],o['f']))<=o.get('width',60)/2+15 and t>=mn(o.get('from','00:00')) and t<=mn(o.get('until','23:59')) for o in w[3])
                                if not ok:
                                    e=out.setdefault((i+1,u['id'],w[0][:26]),[set(),t,[]]);e[0].add(g);e[2].append(x)
                prev=M
    r=[]
    for k,(s,t,x) in out.items():
        if len(s)>=(1 if full else 2):r.append((*k,round(len(s)/len(G),2),'%02d:%02d'%(t//60,t%60),(round(sum(p[0] for p in x)/len(x)),round(sum(p[1] for p in x)/len(x))),u['kind'] if 0 else ''))
    return r
if __name__=='__main__':
    ids=sys.argv[1:] or sorted(re.sub('.*/|.json','',f) for f in glob.glob(R+'*.json') if 'terrain' not in f and 'index' not in f)
    N=0
    for i in ids:
        r=run(i)
        if r:
            N+=1;print('==',i)
            for x in sorted(r):print('  ',*x[:-1])
    print(N,'battles')
