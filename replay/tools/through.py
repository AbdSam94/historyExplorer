"""through.py: nobody walks through a standing wall. Called by gen.py at the end of build().
For every move that would take men through a wall or palisade it looks for a way (on a 60 m grid) that uses only openings which are open
at that time: breaches, and the `crossings` of the wall (gate, ladders, tower, ramp, over). The unit forms a column, goes to the opening, waits until it
is open, passes, and forms up again behind it. A block that stands across a wall is first pushed or narrowed to one side of it.
Units listed in `nowall ID` lines are left alone. What it cannot solve it prints: NO WAY (no opening), LATE (the opening is open too late)."""
import math,heapq
from wallx import mn,pose,men,X,G
hm=lambda t:'%02d:%02d'%(t//60,t%60)
STEP=60;N=88
def side_of(W,c,m,t):
    return any(w['a']<=t<w['b'] and X(c,m,p,q) for w in W for p,q in zip(w['line'],w['line'][1:]))
class Field:
    def __init__(s,B):
        s.W=[];s.O=[]
        for p in B['places']:
            if p['kind'] in('wall','palisade') and p.get('line') and p.get('height',9)>1:
                w=dict(line=[(x+.31,y+.17) for x,y in p['line']],a=mn(p['from']) if p.get('from') else -1,b=mn(p['until']) if p.get('until') else 9999,name=p.get('name'));s.W.append(w)
                for o in p.get('breaches',[])+p.get('crossings',[]):
                    best=None
                    for a,b in zip(p['line'],p['line'][1:]):
                        vx,vy=b[0]-a[0],b[1]-a[1];L=vx*vx+vy*vy or 1;k=min(1,max(0,((o['r']-a[0])*vx+(o['f']-a[1])*vy)/L));q=(a[0]+vx*k,a[1]+vy*k);d=math.dist(q,(o['r'],o['f']))
                        if not best or d<best[0]:best=(d,q,(-vy/L**.5,vx/L**.5))
                    if best[0]>1:o['r'],o['f']=round(best[1][0],1),round(best[1][1],1)
                    if best[0]>150:print('   opening moved',round(best[0]),'m to the wall',p.get('name'),o)
                    s.O.append(dict(p=best[1],n=best[2],w=o.get('width',60),a=mn(o.get('open') or o.get('from','00:00')),b=mn(o.get('until','23:59')),wall=w,who=o.pop('who',None)))
        # an opening that another wall closes again (a repaired breach) ends when that wall is built
        for o in s.O:
            p,n=o['p'],o['n'];e=((p[0]-n[0]*14,p[1]-n[1]*14),(p[0]+n[0]*14,p[1]+n[1]*14))
            for w in s.W:
                if w is not o['wall'] and w['a']>o['a'] and any(X(*e,a,b) for a,b in zip(w['line'],w['line'][1:])):o['b']=min(o['b'],w['a'])
        s.block={}
        for i,w in enumerate(s.W):
            for a,b in zip(w['line'],w['line'][1:]):
                n=max(1,int(math.dist(a,b)/40))
                for k in range(n+1):
                    x=a[0]+(b[0]-a[0])*k/n;y=a[1]+(b[1]-a[1])*k/n;ci,cj=round(x/STEP),round(y/STEP)
                    for u in range(ci-1,ci+2):
                        for v in range(cj-1,cj+2):s.block.setdefault((u,v),set()).add((i,tuple(a),tuple(b)))
        s.near=set() # grid points too close to a wall to stand on
        for c,b in s.block.items():
            for i,a,z in b:
                vx,vy=z[0]-a[0],z[1]-a[1];k=min(1,max(0,((c[0]*STEP-a[0])*vx+(c[1]*STEP-a[1])*vy)/(vx*vx+vy*vy or 1)))
                if math.dist((c[0]*STEP,c[1]*STEP),(a[0]+vx*k,a[1]+vy*k))<12:s.near.add((c,i))
        s.wet=set()
    def hit(s,p,q,t,free=()):
        for i,w in enumerate(s.W):
            if not w['a']<=t<w['b']:continue
            for a,b in zip(w['line'],w['line'][1:]):
                x=X(p,q,a,b)
                if x and not any(o['wall'] is w and math.dist(x,o['p'])<=o['w']/2+15 for o in free):return True
        return False
    def way(s,A,Z,t0,t1,id=None):
        """way from A to Z; returns [(point, opening or None)] or None"""
        W=[w['a']<=t1 and t0<w['b'] for w in s.W];own=[o['wall'] for o in s.O if o['who'] and id in o['who'] and o['a']<t1 and o['b']>t0];O=[o for o in s.O if (id in o['who'] if o['who'] else not any(o['wall'] is x for x in own)) and o['a']<t1-1 and o['b']>t0 and o['wall']['a']<=t1 and t0<o['wall']['b']]
        pos=lambda c:(c[0]*STEP,c[1]*STEP) if c[0] not in('o','A','Z') else A if c[0]=='A' else Z if c[0]=='Z' else (O[c[1]]['p'][0]+O[c[1]]['n'][0]*14*c[2],O[c[1]]['p'][1]+O[c[1]]['n'][1]*14*c[2])
        def free(p,q):
            for i,w in enumerate(s.W):
                if W[i]:
                    for a,b in zip(w['line'],w['line'][1:]):
                        if min(p[0],q[0])<=max(a[0],b[0]) and max(p[0],q[0])>=min(a[0],b[0]) and min(p[1],q[1])<=max(a[1],b[1]) and max(p[1],q[1])>=min(a[1],b[1]) and X(p,q,a,b):return False
            return True
        bar=lambda c:c in s.block and any(W[i] and (c,i) in s.near for i in range(len(W)))
        near={}
        def link(c):
            p=pos(c);ci,cj=round(p[0]/STEP),round(p[1]/STEP)
            for u in range(ci-2,ci+3):
                for v in range(cj-2,cj+3):
                    if bar((u,v)):continue
                    if free(p,(u*STEP,v*STEP)):near.setdefault(c,[]).append((u,v));near.setdefault((u,v),[]).append(c)
        sp=[('A',),('Z',)]+[('o',i,x) for i in range(len(O)) for x in(-1,1)]
        for c in sp:link(c)
        for i in range(len(sp)):
            for j in range(i):
                if free(pos(sp[i]),pos(sp[j])) and math.dist(pos(sp[i]),pos(sp[j]))<400:near.setdefault(sp[i],[]).append(sp[j]);near.setdefault(sp[j],[]).append(sp[i])
        for i in range(len(O)):near.setdefault(('o',i,-1),[]).append(('o',i,1));near.setdefault(('o',i,1),[]).append(('o',i,-1))
        best={('A',):0};came={};h=[(0,0,('A',))];n=0
        while h:
            _,_,x=heapq.heappop(h)
            if x==('Z',):break
            d=best[x];px=pos(x);nb=list(near.get(x,[]))
            if x[0] not in('o','A','Z'):
                b=s.block.get(x)
                for du in(-1,0,1):
                    for dv in(-1,0,1):
                        y=(x[0]+du,x[1]+dv)
                        if (du or dv) and abs(y[0])<N and abs(y[1])<N and not bar(y) and (not b or not any(W[i] and X(px,(y[0]*STEP,y[1]*STEP),a,z) for i,a,z in b)):nb.append(y)
            for y in nb:
                py=pos(y);c=math.dist(px,py)*(1.35 if y in s.block else 1)*(6 if y in s.wet else 1)+(150 if x[0]=='o' and y[0]=='o' and x[1]==y[1] else 0)
                if d+c<best.get(y,1e18):best[y]=d+c;came[y]=x;n+=1;heapq.heappush(h,(d+c+math.dist(py,Z),n,y))
        else:return None
        P=[('Z',)]
        while P[-1] in came:P.append(came[P[-1]])
        P=P[::-1];out=[];i=0
        # keep the openings, pull the string tight between them
        seq=[(pos(c),O[c[1]] if c[0]=='o' and j and P[j-1][0]=='o' and P[j-1][1]==c[1] else None,c[0]=='o' and j+1<len(P) and P[j+1][0]=='o' and P[j+1][1]==c[1]) for j,c in enumerate(P)]
        def clear(p,q):
            L=math.dist(p,q) or 1;nx,ny=(q[1]-p[1])/L*22,-(q[0]-p[0])/L*22
            wet=sum((round((p[0]+(q[0]-p[0])*k/8)/STEP),round((p[1]+(q[1]-p[1])*k/8)/STEP)) in s.wet for k in range(9))
            return free(p,q) and not wet and (L<150 or free((p[0]+nx,p[1]+ny),(q[0]+nx,q[1]+ny)) and free((p[0]-nx,p[1]-ny),(q[0]-nx,q[1]-ny)))
        out=[(seq[0][0],None)]
        while i<len(seq)-1:
            if seq[i][2]:out.append((seq[i+1][0],seq[i+1][1]));i+=1;continue
            stop=next((j for j in range(i+1,len(seq)) if seq[j][2]),len(seq)-1);j=stop
            while j>i+1 and not clear(seq[i][0],seq[j][0]):j-=1
            out.append((seq[j][0],None));i=j
        return out
def cross(F,T,t0,t1,n=70,first=False):
    """how many men (of 21) go through a standing wall between t0 and t1 on the track T"""
    bad=set();prev=None;when=None;seen={}
    for j in range(n+1):
        t=t0+(t1-t0)*j/n;M=men(pose(T,t))
        if prev:
            free=[o for o in F.O if o['a']<=t<=o['b']]
            for g,(p,q) in enumerate(zip(prev,M)):
                if math.dist(p,q)>.5 and F.hit(p,q,t,free):bad.add(g)
        prev=M
    return len(bad)
def straddle(F,q,t):
    h=math.radians(q[2]);c=(q[0]-math.sin(h)*4,q[1]-math.cos(h)*4)
    return sum(side_of(F.W,c,m,t) for m in men(q))
def settle(F,q,t):
    """push or narrow a block that stands across a wall until all its men are on one side of it"""
    n=straddle(F,q,t)
    if not n:return None
    best=None
    for wf in(1,.75,.55,.4,.25):
        for df in(1,.6):
            for s in(0,20,40,70,100,140,190,250):
                for k in range(8 if s else 1):
                    a=math.radians(q[2]+k*45);p=[q[0]+math.sin(a)*s,q[1]+math.cos(a)*s,q[2],q[3]*wf,q[4]*df]
                    if side_of(F.W,(q[0]-math.sin(math.radians(q[2]))*4,q[1]-math.cos(math.radians(q[2]))*4),p[:2],t):continue
                    c=s/60+(1-wf)*2.2+(1-df)*1
                    if best and c>=best[0]:continue
                    if not straddle(F,p,t):best=(c,p)
    return best and best[1]
def route(B,wet=None,skip=()):
    F=Field(B)
    if not F.W:return
    F.wet=wet or set();need={};P=[(mn(p['start']),mn(p['end'])) for p in B['phases']]
    for u in B['units']:
        if u['kind'] in('plane','ship') or u['id'] in skip or u.get('duel'):continue
        T=[[mn(k[0])]+list(k[1:]) for k in u['track']]
        a0=mn(u['from']) if u.get('from') else T[0][0];first=T[0][1:6]
        if not cross(F,T,max(a0,T[0][0]),T[-1][0],n=60*len(P)):continue
        done={}
        for i,k in enumerate(T):
            key=tuple(k[1:6])
            if key in done:
                if done[key]:T[i]=[k[0]]+done[key]+k[6:]
                continue
            done[key]=None
            if i==0 and straddle(F,k[1:6],k[0]+1)>10:continue
            s=settle(F,k[1:6],max(k[0],T[0][0]+1))
            if s:done[key]=[round(x,1) for x in s];T[i]=[k[0]]+done[key]+k[6:];done[tuple(done[key])]=None
        out=[T[0]]
        for i,(p,q) in enumerate(zip(T,T[1:])):
            # the opening may come after the unit has reached the wall: it may use the standing time that follows
            if q[0]<=a0 or p[1:6]==q[1:6] or q[0]-p[0]<2 or not cross(F,[p,q],p[0],q[0]):out.append(q);continue
            A,Z=tuple(p[1:3]),tuple(q[1:3]);ph=next((x for x in P if x[0]<=p[0]<x[1]),P[-1]);tq=q[0]
            nx=T[i+2] if i+2<len(T) else None
            lim=max(tq,nx[0]-2 if nx and nx[1:6]==q[1:6] else tq)
            w=F.way(A,Z,p[0],tq,u['id']) or (F.way(A,Z,p[0],lim,u['id']) if lim>tq else None)
            if not w:
                print('   NO WAY',u['id'],'phase',P.index(ph)+1,hm(p[0]),hm(q[0]),tuple(map(round,A)),tuple(map(round,Z)));out.append(q);continue
            ops=[o for _,o in w if o]
            if any(o['a']>tq-4 for o in ops):tq=lim
            best=None
            for deep,soft in((170,0),(170,1),(110,0),(110,1),(70,0),(70,1),(40,1),(20,1)):
                g=min([o['w'] for o in ops]+[90]);cw=min(p[4],max(24,g*.8));cd=min(deep,max(p[5],p[4]*p[5]/cw))
                K=[];pt=A;h=None
                for j,(z,o) in enumerate(w[1:],1):
                    L=math.dist(pt,z)
                    if L<1:continue
                    h=math.degrees(math.atan2(z[0]-pt[0],z[1]-pt[1]))%360
                    if o:e=(o['p'][0]+math.sin(math.radians(h))*(cd+12),o['p'][1]+math.cos(math.radians(h))*(cd+12));K.append([e,h,cd+30,o]);pt=e
                    else:
                        if j+1<len(w) and w[j+1][1]:
                            z2=w[j+1][0];h2=math.degrees(math.atan2(z2[0]-z[0],z2[1]-z[1]))%360;K.append([z,h2,L,None]);pt=z
                        elif j==len(w)-1 and L<cd:pt=z;continue
                        else:K.append([z,h,L,None]);pt=z
                if not K:K=[[Z,h or p[3],1,None]]
                turn=max(30,p[4]/2);end=max(30,q[4]/2)+math.dist(K[-1][0],Z);legs=[turn*.6]+[max(20,k[2]) for k in K]+[end*.6]
                tot=sum(legs);D=tq-p[0];tt=[];t=p[0]
                for x in legs:t+=x/tot*D;tt.append(t)
                # wait for the opening: what lies before it ends when it opens, the rest is fitted into the time left
                for j,k in enumerate(K):
                    if k[3] and tt[j]<k[3]['a']:
                        s0=tt[j];s1=k[3]['a']+.0
                        if s1>=tq-1:break
                        for m in range(j,len(tt)):tt[m]=s1+(tt[m]-s0)*(tq-s1)/(tq-s0)
                R=[p];al=lambda t:round(p[8]+(q[8]-p[8])*min(1,(t-p[0])/max(1,q[0]-p[0])),4)
                # soft: first close up on the spot, then turn; at the end turn first, then spread out
                if soft:x=p[0]+(tt[0]-p[0])*.5;R.append([x,A[0],A[1],p[3],cw*.7,15,0,0,al(x),q[9]])
                R.append([tt[0],A[0],A[1],K[0][1],cw*(.7 if soft else 1),15 if soft else cd,0,0,al(tt[0]),q[9]])
                held=[]
                for j,k in enumerate(K):R.append([tt[j+1],k[0][0],k[0][1],k[1],cw,cd,0,0,al(tt[j+1]),q[9]])
                if soft:
                    a,b=tt[-2],tq;e=K[-1][0]
                    for x,P_,H_ in((a+(b-a)*.3,e,K[-1][1]),(a+(b-a)*.7,Z,q[3])):R.append([x,P_[0],P_[1],H_,cw*.7,15,0,0,al(x),q[9]])
                R.append([tq]+list(q[1:]))
                Q=[]
                for k in R:
                    k=[round(k[0])]+[round(x,1) for x in k[1:8]]+k[8:]
                    if Q and k[0]<=Q[-1][0]:
                        if Q[-1] is R[0] or len(Q)==1:continue
                        if k[0]<tq:k[0]=Q[-1][0]+1
                        if k[0]>=tq and k[1:6]!=list(q[1:6]):continue
                    Q.append(k)
                if Q[-1][1:6]!=[round(x,1) for x in q[1:6]] or Q[-1][0]!=tq:Q[-1]=[tq]+list(q[1:])
                c=cross(F,Q,p[0],tq)
                if best is None or c<best[0]:best=(c,Q)
                if not c:break
            c,Q=best
            if any(o['a']>=tq-1 for o in ops):print('   LATE',u['id'],'phase',P.index(ph)+1,'opens',hm(min(o['a'] for o in ops if o['a']>=tq-1)),'arrives',hm(tq))
            if c>3:print('   REST',u['id'],'phase',P.index(ph)+1,c,'of 21')
            out+=Q[1:]
        # equal times: the later one wins
        E=[]
        for k in out:
            if E and k[0]<=E[-1][0]:
                if k[0]==E[-1][0]:E[-1]=k
                continue
            E.append(k)
        for x,y in zip(E,E[1:]):y[8]=min(y[8],x[8])
        u['track']=[[hm(k[0])]+k[1:] for k in E]
        lm=95 if u['kind'] in('horse','cattle','chariot','elephant','tank') else 60
        for x,y in zip(E,E[1:]):
            for j,(a,b) in enumerate(P):
                if a<=x[0]<b:
                    v=math.dist(x[1:3],y[1:3])/((y[0]-x[0])/(b-a))/lm
                    if v>need.get(j,(0,))[0]:need[j]=(v,u['id'],hm(x[0]),hm(y[0]))
    for j,(s,*who) in need.items():
        if s>B['phases'][j]['play']:B['phases'][j]['play']=round(min(75,s))
        if s>95:print('   FAST phase',j+1,'needs',round(s),'seconds',*who)
