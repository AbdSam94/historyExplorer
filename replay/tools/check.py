import json,sys,base64,math,numpy as np
from PIL import Image,ImageDraw
b=sys.argv[1];R=float(sys.argv[2]);B=json.load(open(f'battles/{b}.json'));T=json.load(open(f'battles/{b}-terrain.json'))
N=T['size'];S=T['spacing'];H=np.frombuffer(base64.b64decode(T['heights']),'<i2').reshape(N,N)/10
m=lambda s:int(s[:2])*60+int(s[3:]);be=math.radians(B['frame']['bearing'])
def world(r,f):return f*math.sin(be)+r*math.cos(be),f*math.cos(be)-r*math.sin(be)
def at(t,tr):
    i=1
    while i<len(tr)-1 and m(tr[i][0])<t:i+=1
    a,c=tr[i-1],tr[i];k=min(1,max(0,(t-m(a[0]))/(m(c[0])-m(a[0]))));o=[a[j]+(c[j]-a[j])*k for j in range(1,10)]
    o[2]=a[3]+((c[3]-a[3]+540)%360-180)*k;return o
def pt(s,x,y):
    a=math.radians(s[2]);yy=-y*s[4]+(1-x*x)*(s[5]+(s[6]-s[5])*y);xx=x*s[3]/2
    return world(s[0]+xx*math.cos(a)+yy*math.sin(a),s[1]-xx*math.sin(a)+yy*math.cos(a))
def h(e,n):
    i=int(round(e/S+(N-1)/2));j=int(round(-n/S+(N-1)/2));return H[j,i] if 0<=i<N and 0<=j<N else -1
for u in B['units']:
    ts=[m(k[0]) for k in u['track']]
    assert ts==sorted(set(ts)),u['id'];assert ts[0]==m(B['phases'][0]['start']) and ts[-1]==m(B['phases'][-1]['end']),u['id']
    al=[k[8] for k in u['track']];assert al==sorted(al,reverse=True),u['id']
    for t in range(ts[0],ts[-1],5):
        s=at(t,u['track']);s2=at(t+5,u['track']);v=math.hypot(s2[0]-s[0],s2[1]-s[1])/300;lim=6 if u['kind']!='foot' and u['kind']!='light' else 2.6
        if v>lim:print('fast',u['id'],t//60,t%60,round(v,1),'m/s')
        w=sum(h(*pt(s,x,y))<=0 for x in(-1,0,1) for y in(0,.5,1))
        if w:print('water/out',u['id'],f'{t//60}:{t%60:02}',w)
for sd in B['sides']:print(sd,sum(u['men'] for u in B['units'] if u['side']==sd),'dead',round(sum(u['men']*(1-u['track'][-1][8]) for u in B['units'] if u['side']==sd)))
c=(N-1)//2;k=int(R/S);Q=H[c-k:c+k+1,c-k:c+k+1];gy,gx=np.gradient(Q);sh=np.clip(1+(gx+gy)*.05,.5,1.4)
im=np.where((Q>0)[...,None],np.array([190,185,130])*sh[...,None]-Q[...,None]*.15,np.array([110,170,190]));P=520;base=Image.fromarray(np.clip(im,0,255).astype('u1')).resize((P,P))
times=sorted({m(p['start']) for p in B['phases']}|{(m(p['start'])+m(p['end']))//2 for p in B['phases']}|{m(B['phases'][-1]['end'])});C=5
sheet=Image.new('RGB',(P*C,P*math.ceil(len(times)/C)))
for q,t in enumerate(times):
    g=base.copy();D=ImageDraw.Draw(g);px=lambda p:(P/2+p[0]/R*P/2,P/2-p[1]/R*P/2)
    for u in B['units']:
        s=at(t,u['track']);xs=[-1,-.5,0,.5,1];poly=[px(pt(s,x,0)) for x in xs]+[px(pt(s,x,1)) for x in xs[::-1]]
        D.polygon(poly,fill=B['sides'][u['side']]['color'],outline='black');D.line([px(pt(s,x,0)) for x in xs],fill='yellow',width=2);D.text(px(pt(s,0,.5)),u['id'][2:],fill='white')
    D.text((5,5),f'{t//60}:{t%60:02}',fill='black');sheet.paste(g,((q%C)*P,(q//C)*P))
sheet.save(f'{b}-check.png')
# playback speed: metres per second of replay
def clock(t):
    a=0
    for p in B['phases']:
        s,e=m(p['start']),m(p['end']);a+=p['play']*min(1,max(0,(t-s)/(e-s)))
    return a
for u in B['units']:
    lim=100 if u['kind'] in('horse','cattle','elephant') else 72
    for a,c in zip(u['track'],u['track'][1:]):
        d=max(math.hypot(*(p-q for p,q in zip(pt(a[1:],x,y),pt(c[1:],x,y)))) for x in(-1,0,1) for y in(0,1));dt=clock(m(c[0]))-clock(m(a[0]))
        d0=math.hypot(c[1]-a[1],c[2]-a[2])
        if d0/dt>lim or d/dt>lim*1.6:print('PLAY',u['id'],a[0],c[0],'front',round(d0/dt),'corner',round(d/dt))
