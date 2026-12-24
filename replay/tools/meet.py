"""meet.py: nobody stands idle among the enemy. meet(B) (called at the end of gen.py; `python3 meet.py ids` for battles without a spec) makes both
units fight from the moment their blocks touch, when at least one of them fights in that phase. Units in flight (loose .8 and more) keep running.
`quiet PHASE:ID ...` lines name units that touch the enemy without a fight (truce, prisoners); `yield PHASE:ID ...` units that give up at the first touch in that phase
(field "yields", the clock time)."""
import json,math,sys
import idle
from wallx import mn,pose
hm=lambda t:'%02d:%02d'%(t//60,t%60)
def loose(T,t):
    for a,b in zip(T,T[1:]):
        if a[0]<=t<b[0]:return max(a[9],b[9]) if math.dist(a[1:3],b[1:3])>30 else 0
    return 0
def meet(B,calm=(),yields=(),say=True):
    calm=set(calm)|set(yields);first={}
    U=[]
    for u in B['units']:
        if u['kind'] in('plane','ship','cattle','gun') or u.get('duel'):continue
        T=[[mn(k[0])]+list(k[1:]) for k in u['track']];U.append((u,T,mn(u['from']) if u.get('from') else -1,mn(u['until']) if u.get('until') else 9999,[(mn(a[0]),mn(a[1])) for a in u.get('fight',[])]))
    add={};quiet={}
    for k,p in enumerate(B['phases']):
        a,b=mn(p['start']),mn(p['end']);n=max(12,min(60,b-a));on=lambda f:any(x<b and y>a for x,y in f)
        for j in range(n):
            t=a+(b-a)*j/n;P=[(u,pose(T,t),idle.alive(T,t),f,loose(T,t)) for u,T,x,y,f in U if x<=t<y]
            for i,(u,q,al,f,lo) in enumerate(P):
                for e,qe,ae,fe,le in P[i+1:]:
                    if e['side']==u['side'] or min(al,ae)<.06 or math.dist(q[:2],qe[:2])>(q[3]+qe[3])/2+q[4]+qe[4]+30:continue
                    s=max((idle.inside(idle.men(q),qe,0)<30).mean(),(idle.inside(idle.men(qe),q,0)<30).mean())
                    if s<.12:continue
                    for x in(u['id'],e['id']):
                        if f'{k+1}:{x}' in yields:first.setdefault(x,int(t))
                    q0=f"{k+1}:{u['id']}" in calm or f"{k+1}:{e['id']}" in calm
                    if on(f) or on(fe) or not q0:
                        if lo<.8:add.setdefault(u['id'],set()).add(t)
                        if le<.8:add.setdefault(e['id'],set()).add(t)
                        if lo>=.8 or le>=.8:continue
                    elif 0:z=quiet.setdefault((k+1,u['id'],e['id']),[0,0,u['label'],e['label']]);z[0]+=p['play']/n;z[1]=max(z[1],s)
    for u,T,x,y,f in U:
        if u['id'] not in add:continue
        S=sorted(add[u['id']]);I=[[int(v[0]),int(v[1]),w[2] if len(w)>2 else 'front'] for v,w in zip(f,u.get('fight',[]))]
        for t in S:
            t=int(t)
            for w in I:
                if w[0]-4<=t<=w[1]+4:w[0]=min(w[0],t);w[1]=max(w[1],t+1);break
            else:I.append([t,t+2,'front'])
        I.sort();M=[]
        for w in I:
            if M and w[0]<=M[-1][1]+2:M[-1][1]=max(M[-1][1],w[1])
            else:M.append(w)
        u['fight']=[[hm(w[0]),hm(w[1]),w[2]] for w in M if w[1]>w[0]]
    for u,*_ in U:
        if u['id'] in first:u['yields']=hm(first[u['id']])
    if say:
        for (k,u,e),z in quiet.items():
            if z[0]>=2:print('   QUIET',B['id'],'phase',k,u,e,'%.0fs'%z[0],'share %.2f'%z[1],z[2][:28],'|',z[3][:28])
if __name__=='__main__':
    for i in sys.argv[1:]:
        f=f'battles/{i}.json';B=json.load(open(f));meet(B);json.dump(B,open(f,'w'),ensure_ascii=False,indent=1)
