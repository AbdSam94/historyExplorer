"""around.py: nobody passes through an enemy who still stands. Called by gen.py after through.py, before meet.py.
pass.py finds the cases; for each of them, in this order:
  break   the enemy is beaten in this or the next phase anyway (runs, or loses many men): his ranks break when the first men reach him (loose .8)
  round   the faster of the two takes a way round, in a narrow column (60 m grid, the blocks where they are at that moment, walls and water as well)
  hold    the unit stops in front of the enemy instead of behind him
`through PHASE:ID ...` in the spec keeps a breakthrough that a source tells of: there the enemy's line opens visibly instead (loose .8 while they pass).
What is left it prints: THROUGH"""
import json,math,heapq,sys,importlib
from wallx import mn,X
hm=lambda t:'%02d:%02d'%(t//60,t%60)
P_=importlib.import_module('pass')
STEP=60;N=95
FOOT,HORSE=72,108
def rect(q,x,y,m):
    h=math.radians(q[2]);c,s=math.cos(h),math.sin(h);a=x-q[0];b=y-q[1];u=a*c-b*s;v=a*s+b*c
    return abs(u)<q[3]/2+m and -q[4]-m<v<m
class S:
    def __init__(s,B,wet=None):
        s.B=B;s.wet=wet or set();s.ph=[(mn(p['start']),mn(p['end'])) for p in B['phases']];s.end=s.ph[-1][1];s.log=[]
        s.W=[([(x+.31,y+.17) for x,y in p['line']],mn(p['from']) if p.get('from') else -1,mn(p['until']) if p.get('until') else 9999) for p in B['places'] if p['kind'] in('wall','palisade') and p.get('line') and p.get('height',9)>1]
        s.O=[(o['r'],o['f']) for p in B['places'] for o in p.get('breaches',[])+p.get('crossings',[])]
        s.U={u['id']:u for u in B['units']};s.T={i:[[mn(k[0])]+list(k[1:]) for k in u['track']] for i,u in s.U.items()}
        s.first={i:min(z[8] for z in T) for i,T in s.T.items()}
    def save(s,i):s.U[i]['track']=[[hm(k[0])]+[round(x,4) if j==7 else round(x,1) if j<5 else x for j,x in enumerate(k[1:])] for k in s.T[i]]
    def fast(s,i):return HORSE if s.U[i]['kind'] in('horse','chariot','tank','camel') else FOOT
    def rate(s,k):a,b=s.ph[k];return s.B['phases'][k]['play']/(b-a)
    def wall(s,p,q,t):
        return any(a<=t<b and any(X(p,q,x,y) for x,y in zip(L,L[1:])) for L,a,b in s.W)
    def alive(s,i,t):return P_.alive(s.T[i],t)
    def foes(s,i,t0,t1):
        u=s.U[i];r=[]
        for j,e in s.U.items():
            if e['side']==u['side'] or e['kind'] in('plane','ship','cattle','gun') or e.get('duel'):continue
            a=mn(e['from']) if e.get('from') else -1;b=min(mn(e['until']) if e.get('until') else 9999,mn(e['yields']) if e.get('yields') else 9999)
            if a<t1 and b>t0:r.append((j,P_.plain(s.T[j]),a,b))
        return r
    def way(s,i,A,Z,t0,t1,m,v):
        F=s.foes(i,t0,t1);cache={}
        def at(t):
            t=min(t1,max(t0,round(t)))
            if t not in cache:cache[t]=[P_.pose(T,t) for j,T,a,b in F if a<=t<b and P_.alive(s.T[j],t)>.15 and P_.loose(s.T[j],t)<.75]
            return cache[t]
        near=lambda p:min(math.dist(p,A),math.dist(p,Z))
        def bad(p,t):
            k=m if near(p)>m*2.2 else m*.25 if near(p)>m*.8 else -6
            return any(rect(q,p[0],p[1],k) for q in at(t))
        pos=lambda c:A if c=='A' else Z if c=='Z' else (c[0]*STEP,c[1]*STEP)
        best={'A':0};came={};h=[(0,0,'A')];n=0;done=set();zc=(round(Z[0]/STEP),round(Z[1]/STEP));ac=(round(A[0]/STEP),round(A[1]/STEP))
        while h and n<30000:
            _,_,x=heapq.heappop(h)
            if x=='Z':break
            if x in done:continue
            done.add(x);p=pos(x);d=best[x];t=t0+d/v;nb=[]
            if x=='A':nb=[(ac[0]+a,ac[1]+b) for a in range(-2,3) for b in range(-2,3)]
            else:
                nb=[(x[0]+a,x[1]+b) for a in(-1,0,1) for b in(-1,0,1) if a or b]
                if abs(x[0]-zc[0])<=2 and abs(x[1]-zc[1])<=2:nb.append('Z')
            if x=='A' and math.dist(A,Z)<150:nb.append('Z')
            for y in nb:
                if y!='Z' and (abs(y[0])>=N-4 or abs(y[1])>=N-4):continue
                q=pos(y);c=math.dist(p,q);ty=t+c/v
                if y!='Z' and bad(q,ty) or bad(((p[0]+q[0])/2,(p[1]+q[1])/2),t+c/v/2) or s.W and s.wall(p,q,ty):continue
                if y in s.wet:c*=5
                if d+c<best.get(y,1e18):best[y]=d+c;came[y]=x;n+=1;heapq.heappush(h,(d+c+math.dist(q,Z),n,y))
        else:return None
        if 'Z' not in came:return None
        P=['Z']
        while P[-1] in came:P.append(came[P[-1]])
        P=[(pos(c),best[c],c in s.wet) for c in P[::-1]]
        def clear(a,b):
            L=math.dist(a[0],b[0]);k=max(2,int(L/35))
            return not any(bad((a[0][0]+(b[0][0]-a[0][0])*x/k,a[0][1]+(b[0][1]-a[0][1])*x/k),t0+(a[1]+(b[1]-a[1])*x/k)/v) for x in range(1,k)) and not(s.W and s.wall(a[0],b[0],t0+a[1]/v)) and not any(w for _,_,w in P if 0) 
        out=[P[0]];x=0
        while x<len(P)-1:
            y=len(P)-1
            while y>x+1 and (not clear(P[x],P[y]) or any(w for _,_,w in P[x:y])!=any(w for _,_,w in(P[x],P[y]))):y-=1
            out.append(P[y]);x=y
        return [p[0] for p in out]
    def score(s,i,j,k):
        return sum(c[4] for c in s.now(only={i,j}) if {c[2],c[3]}=={i,j} and c[1]==k+1)
    def now(s,only=None):
        if only is None:
            for i in s.U:s.save(i)
            return P_.cases(s.B,cut=CUT)
        for i in only:s.save(i)
        return P_.cases(dict(s.B,units=[s.U[i] for i in only]),cut=CUT)
    def total(s,i,k):
        """what the unit i still passes through, all enemies, from phase k on"""
        s.save(i);return sum(c[4] for c in P_.cases(dict(s.B,units=[s.U[i]]+[e for e in s.B['units'] if e['side']!=s.U[i]['side']]),cut=CUT) if c[1]>=k+1)
    def segs(s,i,k):
        a,b=s.ph[k];T=s.T[i];return [x for x in range(len(T)-1) if T[x][0]<b and T[x+1][0]>a and math.dist(T[x][1:3],T[x+1][1:3])>25]
    def travel(s,i,k):T=s.T[i];return sum(math.dist(T[x][1:3],T[x+1][1:3]) for x in s.segs(i,k))
    # --- the three ways out
    def brk(s,e,k,t,force=False):
        T=s.T[e];a,b=s.ph[k];nx=s.ph[min(k+1,len(s.ph)-1)][1]
        al=s.alive(e,a);runs=any(q[9]>=.75 for q in T if a<q[0]<=nx);weak=s.alive(e,b)<al*.62 or s.alive(e,nx)<al*.5
        gone=mn(s.U[e]['until'])<=nx+1 if s.U[e].get('until') else False
        if not(force or runs or weak or gone):return False
        t=max(a,min(b-1,int(t)));n=[x for x in range(len(T)) if T[x][0]<=t]
        x=n[-1];q=[t]+P_.pose(T,t)+T[x][6:8]+[s.alive(e,t),.8]
        if T[x][0]==t:T[x][9]=max(T[x][9],.8)
        else:T.insert(x+1,q);x+=1
        back=runs and next((q[0] for q in T[x+1:] if q[9]>=.75),None)
        for q in T[x+1:]:
            if q[0]<(back or b):q[9]=max(q[9],.8)
        return True
    def round_(s,i,k,foe):
        T=s.T[i];old=[list(q) for q in T];did=False;w0=s.total(i,k)
        for x in reversed(s.segs(i,k)):
            p,q=T[x],T[x+1]
            if q[0]-p[0]<3:continue
            kk=next((n for n,(a,b) in enumerate(s.ph) if a<=p[0]<b),k);sec=(q[0]-p[0])*s.rate(kk);L0=math.dist(p[1:3],q[1:3])
            cw=min(p[4],q[4],150 if s.fast(i)==HORSE else 120)
            W=None
            for m in(cw/2+35,cw/2+5,30):
                v=L0*1.3/(q[0]-p[0])
                for _ in range(2):
                    W=s.way(i,tuple(p[1:3]),tuple(q[1:3]),p[0],q[0],m,v)
                    if not W:break
                    L=sum(math.dist(a,b) for a,b in zip(W,W[1:]));v=L/(q[0]-p[0])
                if W:break
            if not W or len(W)<3:continue
            f=s.fast(i)
            if L/sec>f:
                # room in the standing time after the move, then a longer phase
                need=L/f/s.rate(kk);nx=T[x+2] if x+2<len(T) else None
                if nx and nx[1:4]==q[1:4]:q[0]=min(int(p[0]+need)+1,max(q[0],nx[0]-2))
                sec=(q[0]-p[0])*s.rate(kk)
                if L/sec>f:
                    g=L/sec/f
                    if g>1.7:q[0]=old[x+1][0];continue
                    s.B['phases'][kk]['play']=math.ceil(s.B['phases'][kk]['play']*g)
            if L>max(3.2*L0,L0+1500):continue
            D=q[0]-p[0];K=[];g=0
            for a,b in zip(W,W[1:]):
                g+=math.dist(a,b)
                if b is W[-1]:break
                h=math.degrees(math.atan2(b[0]-a[0],b[1]-a[1]))%360;t=p[0]+D*g/L;dp=min(260,max(q[5],p[4]*p[5]/cw))
                K.append([round(t),b[0],b[1],h,cw,dp,0,0,p[8]+(q[8]-p[8])*g/L,max(p[9],q[9]) if p[9]==q[9] else p[9]])
            K=[z for n,z in enumerate(K) if z[0]>(K[n-1][0] if n else p[0]) and z[0]<q[0]]
            if K:T[x+1:x+1]=K;did=True
        if did and s.total(i,k)<w0*.6:return True
        s.T[i]=old;return False
    def hold(s,i,k,foe):
        """stop in front of the enemy: the end of the move is drawn back until the front stands 15 m before him"""
        T=s.T[i];old=[list(q) for q in T];w0=s.total(i,k)
        for x in s.segs(i,k):
            p,q=T[x],T[x+1];key=q[1:6];E=P_.plain(s.T[foe])
            for f in range(39,3,-1):
                g=f/40;z=[p[1]+(q[1]-p[1])*g,p[2]+(q[2]-p[2])*g];t=p[0]+(q[0]-p[0])*g;e=P_.pose(E,q[0])
                if min(P_.inside(P_.men(z+list(q[3:6])),e,0))>12 and min(P_.inside(P_.men(z+list(q[3:6])),P_.pose(E,t),0))>4:break
            else:continue
            for y in range(x+1,len(T)):
                if T[y][1:6]!=key:break
                T[y][1:3]=z
        if s.total(i,k)<w0*.6:return True
        s.T[i]=old;return False
CUT=.35
LANES={'zama':['3:c_ele','4:c_ele']} # battles without a spec
def about(s):
    """a unit that turns about in front of the enemy does so on the spot: its new front is where its rear was, not one depth inside the enemy"""
    n=0
    for i,T in s.T.items():
        if s.U[i]['kind'] in('plane','ship','cattle','gun') or s.U[i].get('duel'):continue
        x=1
        while x<len(T):
            p,q=T[x-1],T[x]
            if math.dist(p[1:3],q[1:3])<2 and abs((q[3]-p[3]+180)%360-180)>120 and any(a<=q[0]<b and min(P_.inside(P_.men(q[1:6]),P_.pose(E,q[0]),0))<60 for j,E,a,b in s.foes(i,p[0],q[0]+1)):
                h=math.radians(q[3]);d=[math.sin(h)*p[5],math.cos(h)*p[5]];key=q[1:3]
                if s.wall(key,[key[0]+d[0]*1.3,key[1]+d[1]*1.3],q[0]):x+=1;continue
                while x<len(T) and T[x][1:3]==key and abs((T[x][3]-q[3]+180)%360-180)<60:T[x][1:3]=[key[0]+d[0],key[1]+d[1]];x+=1
                n+=1
            else:x+=1
    return n
def around(B,wet=None,ok=(),lanes=(),say=True):
    if lanes or LANES.get(B['id']):B['lanes']=sorted(lanes or LANES[B['id']]) # pass.py leaves these out
    s=S(B,wet);ok=set(ok);tried=set();n=dict(brk=0,round=0,hold=0,open=0)
    if len({u['side'] for u in B['units']})<2:return n
    n['about']=about(s)
    for step in range(60):
        C=[c for c in s.now() if (c[1],c[2],c[3]) not in tried]
        if not C:break
        c=max(C,key=lambda c:(-c[1],c[4]));k=c[1]-1;i,e=c[2],c[3];tried.add((c[1],i,e));t=c[10]
        if f'{k+1}:{i}' in ok or f'{k+1}:{e}' in ok:s.brk(e if f'{k+1}:{i}' in ok else i,k,t-2,True);n['open']+=1;continue
        if any(math.dist(P_.pose(s.T[i],t)[:2],o)<220 for o in s.O): # in a breach or a gate the defenders' ranks break
            d=max((i,e),key=lambda x:s.travel(x,k)<s.travel(i if x==e else e,k));s.brk(d,k,t-2,True);n['brk']+=1;continue
        if s.brk(e,k,t-2) :n['brk']+=1;continue
        a,b=sorted((i,e),key=lambda x:-s.travel(x,k)*(1.6 if s.fast(x)==HORSE else 1))
        if s.round_(a,k,b) or s.travel(b,k)>60 and s.round_(b,k,a):n['round']+=1;continue
        if s.hold(a,k,b) or s.travel(b,k)>60 and s.hold(b,k,a):n['hold']+=1;continue
        if s.brk(i,k,t-2):n['brk']+=1;continue
    L=s.now()
    if say:
        for c in L:print('   THROUGH',*c[:10])
    if any(n.values()) and say:print('   around',B['id'],n)
    return n
if __name__=='__main__':
    for i in [x for x in sys.argv[1:] if x!='-w']:
        f=f'battles/{i}.json';B=json.load(open(f));around(B)
        if '-w' in sys.argv:json.dump(B,open(f,'w'),ensure_ascii=False,indent=1)
