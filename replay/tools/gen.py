"""Writes battles/<id>.json, its terrain and its map images from a short spec in specs/<id>.txt. Facts such as leaders, forces
and losses come from ../data/battles.json. Run it in the replay folder: python3 tools/gen.py <id>

Spec lines (positions are viewer metres; one viewer metre is `scale` real metres):
 at LAT LON | bearing B | scale K | exag E | lake LEVEL (metres above sea; water below it) | sea | cover NAME
 level detailed|outline
 where SHORT :: TEXT :: NOTE
 city NAME LAT LON note
 place KIND R F NAME :: NOTE            (kinds: town, city, camp, opencamp (tents without a bank), fort, bridge, hill, pass, water)
   options follow the kind without spaces, see README: town;landmark=church;count=1   fort;size=200   bridge;length=80;turn=30
 wall HEIGHT R,F R,F ... NAME :: NOTE   (a line of wall or trench)
 trench DEPTH R,F R,F ... NAME :: NOTE (the same, drawn as a ditch with its bank)
 side a|b COLOR
 river WIDTH R,F R,F ... NAME :: NOTE    (WIDTH in viewer metres; two or more points where it matters; it is carried on to the edges and settles into the lowest ground within 200 m)
 flood R,F R,F R,F ...                   (outline that was water then and is land today)
 island R,F R,F R,F ...                  (outline that was land then and is water today; applied after flood)
 calm R,F,RADIUS                         (levels a false spike in the elevation data)
 view PHASE_NUMBER R,F,DIST,TURN,TILT   (optional; the camera otherwise finds the fighting itself; later values may be left out)
 count a|b WORD                        (what the strength bar counts, when it is not men)
 wood R,F R,F R,F ...                   (optional; outline of a wood)
dead A B                               (optional; total losses of both sides; the shares below are stretched to fit)
lossword WORD                          (optional; killed or lost, when the usual choice misleads)
 phase MINUTES CLOCKSTART? TITLE :: TEXT :: kind=claim ; kind=claim
 unit ID SIDE KIND MEN LOOK R,F,H,W,D LABEL :: ABOUT
   then one cell per phase, separated by |, on the next line:
   .            stay            r,f[,h[,w,d]]  be there at the end of the phase
   *0.8         share of the unit still alive at the end   !  fights in this phase   ~  loose, routing (faces the way it runs)
   -            not on the field in this phase (only at the start or the end of a unit's life)
   @0.3-0.6     moves only in this part of the phase
 doubt KIND TITLE :: TEXT
 source TITLE :: USE :: URL
"""
import sys,re,json,math,os
from mk import *
import sky
D=json.load(open('../data/battles.json'));D=D if isinstance(D,list) else D['battles'];D={x['id']:x for x in D}
if os.path.exists('extra.json'):D={**json.load(open('extra.json')),**D} # facts of battles that are not in the directory yet, for trials only
# tree cover: olive, oak, poplar, bush, stone are shares 0 to 1, groves is a count; open (radius) and hills (height) are metres and come from the battle itself
COVER={'steppe':{'olive':.08,'oak':0,'bush':.35,'stone':.3,'groves':0},'mediterranean':{'olive':.6,'oak':.3,'bush':.7,'groves':40},'woods':{'olive':1,'oak':1,'bush':.6,'groves':90},'fields':{'olive':.7,'oak':.9,'bush':.4,'groves':50},'desert':{'olive':0,'oak':0,'poplar':.2,'bush':.12,'stone':.7,'groves':0},'snow':{'olive':.5,'oak':1,'bush':.2,'stone':.3,'groves':30},'tropical':{'olive':1,'oak':1,'bush':1,'groves':160},'sea':{'olive':.4,'oak':.5,'bush':.5,'groves':10}}
SOIL={'steppe':('#b9a56b','#90915a','#a7a562'),'mediterranean':('#bfa266','#83854f','#a3a05c'),'woods':('#8f8a5c','#65744a','#7d9152'),'fields':('#a5985f','#6f7d4c','#8fa05a'),'desert':('#d3b680','#ab9866','#c2ab72'),'snow':('#e4e6e6','#a9aca4','#dfe3e2'),'tropical':('#8d7b50','#4f6f3d','#6f9148'),'sea':('#a5985f','#6f7d4c','#8fa05a')}
MACHINES='cattle cattleBlack cattleWhite siege-tower catapult trebuchet field-gun siege-gun bombard machine-gun cannon howitzer chariot scythed-chariot galley canoe brigantine trireme round-ship carrack junk sail frigate steam ironclad battleship carrier tank tank-grey tank-sand tank-ww1 plane plane-blue plane-pale biplane bomber jet elephant'.split()
KNOWN=set(json.load(open('outfits.json')))|set(MACHINES)|set(re.findall(r"^  ([a-zA-Z]+): k =>",open('figures.js').read(),re.M))
hm=lambda t:f'{int(t)//60%24:02}:{int(t)%60:02}'
def parse(id):
    S=dict(scale=1,exag=1.5,cover='fields',level='outline',cities=[],places=[],phases=[],units=[],doubts=[],sources=[],views={},woods=[],flood=[],island=[],calm=[],river=None,color={'a':'#1668a8','b':'#b8232f'},t0=360,unit='hours')
    L=[l.rstrip() for l in open(f'specs/{id}.txt') if l.strip() and not l.startswith('#')];i=0
    while i<len(L):
        k,_,v=L[i].strip().partition(' ');c=[x.strip() for x in v.split('::')]
        if k=='at':S['at']=[float(x) for x in v.split()]
        elif k in('bearing','scale','exag','lake'):S[k]=float(v)
        elif k in('cover','level','clock'):S[k]=v
        elif k=='sea':S['lake']=0.3
        elif k=='where':S['where']=c
        elif k=='city':
            m=re.match(r'(.+?) (-?[\d.]+) (-?[\d.]+) ?(.*)',v);S['cities'].append([m[1],float(m[2]),float(m[3]),'city',1,m[4]])
        elif k=='place':
            a=c[0].split(None,3);kind,*more=a[0].split(';');more=[x.split('=') for x in more]
            S['places'].append(dict(name=a[3],kind=kind.replace('opencamp','camp'),r=float(a[1]),f=float(a[2]),note=c[1],**({'open':True} if kind=='opencamp' else {}),**{k:json.loads(x) if re.fullmatch(r'-?[\d.]+|null',x) else x for k,x in more}))
        elif k in('wall','trench'):
            m=re.match(r'(\d+) (\S+(?: [-\d.,]+)*) (.+)',c[0]);S['places'].append(dict(name=m[3],kind=k,height=int(m[1]),line=[[float(y) for y in x.split(',')] for x in m[2].split()],r=float(m[2].split()[0].split(',')[0]),f=float(m[2].split()[0].split(',')[1]),note=c[1]))
        elif k=='view':a=v.split();S['views'][int(a[0])-1]=[float(x) for x in a[1].split(',')]
        elif k=='calm':S['calm'].append([float(x) for x in v.split(',')])
        elif k in('flood','island'):S[k].append([[float(y) for y in x.split(',')] for x in v.split()])
        elif k=='river':
            m=re.match(r'(\d+) (\S+(?: [-\d.,]+)*) (.+)',c[0]);S['river']=dict(name=m[3],note=c[1] if len(c)>1 else '',width=int(m[1]),line=[[float(y) for y in x.split(',')] for x in m[2].split()])
        elif k=='count':a=v.split(None,1);S.setdefault('count',{})[a[0]]=a[1]
        elif k=='dead':S['dead']=[float(x) for x in v.split()]
        elif k=='lossword':S['lossword']=v.strip()
        elif k=='wood':S['woods'].append([[float(y) for y in x.split(',')] for x in v.split()])
        elif k=='side':a=v.split();S['color'][a[0]]=a[1]
        elif k=='phase':
            m=re.match(r'(\d+) (?:(\d\d:\d\d) )?(.*)',c[0])
            if m[2] and not S['phases']:S['t0']=int(m[2][:2])*60+int(m[2][3:])
            S['phases'].append(dict(min=int(m[1]),title=m[3],text=c[1],sure=[[y.strip() for y in x.split('=',1)] for x in (c[2].split(' ; ') if len(c)>2 and c[2] else [])]))
        elif k=='unit':
            a=c[0].split(None,6);i+=1
            S['units'].append(dict(id=a[0],side=a[1],kind=a[2],men=int(a[3]),look=[[y.split(':')[0],float((y.split(':')+['1'])[1])] for y in a[4].split(',')],pos=[float(x) for x in a[5].split(',')],label=a[6],about=c[1] if len(c)>1 else '',cells=[x.strip() for x in L[i].split('|')]))
        elif k=='doubt':a=c[0].split(None,1);S['doubts'].append([a[0],a[1],c[1]])
        elif k=='source':S['sources'].append(c)
        else:raise SystemExit(f'{id}: line {L[i]}')
        i+=1
    return S
def build(id,ground=True):
    S=parse(id);F=D[id];n=len(S['phases']);ph=S['phases'];t=[S['t0']]
    for p in ph:t.append(t[-1]+p['min'])
    assert t[-1]<24*60,(id,'clock runs past midnight; compress it')
    need=[8+len(p['text'])/17 for p in ph];units=[];act=[[] for _ in ph]
    for u in S['units']:
        assert len(u['cells'])==n,(id,u['id'],len(u['cells']),n)
        bad=[l[0] for l in u['look'] if l[0] not in KNOWN];assert not bad,(id,u['id'],'unknown outfit',bad)
        r,f,h,w,d=u['pos'];al=1;loose=.4 if u['kind']=='light' else .05;base=loose;tr=[[t[0],r,f,h,w,d,0,0,1,loose]];fight=[]
        on=[k for k,c in enumerate(u['cells']) if c!='-']
        for k,cell in enumerate(u['cells']):
            if cell=='-':cell='.'
            m=re.search(r'@([\d.]+)-([\d.]+)',cell);a,b=(float(m[1]),float(m[2])) if m else (.05,.8);cell=re.sub(r'@\S+','',cell)
            rout='~' in cell;hit='!' in cell;m=re.search(r'\*([\d.]+)',cell);end=float(m[1]) if m else al;cell=re.sub(r'[~!]|\*[\d.]+','',cell).strip()
            v=[float(x) for x in cell.split(',')] if cell and cell!='.' else [];nr,nf=(v+[r,f])[:2] if len(v)>1 else (r,f);nh=v[2] if len(v)>2 else h;nw,nd=v[3:5] if len(v)>4 else (w,d)
            dist=math.hypot(nr-r,nf-f)
            if rout and dist>60 and len(v)<3:
                go=math.degrees(math.atan2(nr-r,nf-f))
                # a broad block does not wheel round to run: it keeps its shape and the viewer turns each man the way he moves
                if abs((go-h+540)%360-180)<60 or max(w,d)<160:nh=go
            nl=.85 if rout else .25 if hit else base
            T=t[k+1]-t[k];ta,tb=t[k]+a*T,t[k]+b*T
            if dist>1 or nh!=h or nw!=w or nd!=d:
                lim=230 if u['kind']=='plane' else 95 if u['kind'] in('horse','cattle','chariot','elephant','tank','plane') else 60
                turn=abs((nh-h+540)%360-180)*math.pi/180*max(nw,nd,w,d)/2
                need[k]=max(need[k],min(55,(dist+turn)/(b-a)/lim))
                mid=al+(end-al)*(.3 if hit else .15)
                tr.append([ta,r,f,h,w,d,0,0,al,tr[-1][9]]);
                if abs((nh-h+540)%360-180)>100 and dist>60:tr.append([ta+(tb-ta)*min(.5,turn/(turn+dist)),r,f,nh,min(w,nw),max(d,nd),0,0,al,nl])
                tr.append([tb,nr,nf,nh,nw,nd,0,0,mid,nl])
            old=(r,f);r,f,h,w,d=nr,nf,nh,nw,nd;al=end;tr.append([t[k+1],r,f,h,w,d,0,0,al,nl])
            if hit:fight.append([hm(t[k]+(b if dist>40 else .05)*T*.95),hm(t[k+1]-1),'front']);act[k].append([r,f,w,u['men'],1])
            elif dist>40:act[k].append([r*.75+old[0]*.25,f*.75+old[1]*.25,w,u['men'],0])
        out=[]
        for q in tr:
            q=[round(q[0])]+[round(x,1) for x in q[1:8]]+[round(q[8],4),round(q[9],2)]
            if out and q[0]<=out[-1][0]:
                if q[0]==t[0]:continue
                out[-1]=[out[-1][0]]+q[1:]
            else:out.append(q)
        for q in range(1,len(out)):out[q][8]=min(out[q][8],out[q-1][8])
        e=dict(id=u['id'],side=u['side'],kind=u['kind'],label=u['label'],men=u['men'],led=F[u['side']]['led'],about=u['about'],sure='approximate',source='Unit sizes split a modern total; positions are a reconstruction.',look=u['look'],fight=fight,track=[[hm(q[0])]+q[1:] for q in out])
        if u['kind']=='plane':e['altitude']=130
        if on[0]:e['from']=hm(t[on[0]])
        if on[-1]<n-1:e['until']=hm(t[on[-1]+1])
        units.append(e)
    if S.get('dead'): # stretch or shrink all losses of a side, so that the total comes out right
        for x,want in zip('ab',S['dead']):
            U=[u for u in units if u['side']==x];g=1
            tot=lambda g:sum(u['men']*min(.98,(1-u['track'][-1][8])*g) for u in U)
            if tot(1):
                for _ in range(40):g*=want/tot(g) if tot(g) else 1
            for u in U:
                for q in u['track']:q[8]=round(1-min(.98,(1-q[8])*g),4)
    la,lo=S['at'];K=S['scale'];N=221;SP=50
    span=max(2.5,K*.25)
    if ground:
        mppx=SP*K;z=min(14,max(6,int(round(math.log2(40075016.7*math.cos(math.radians(la))/256/mppx))+1)))
        ter(f'battles/{id}-terrain.json',la,lo,N,SP,K,z,S.get('lake'),S)
        im=[image(id+'-region',max(4,min(8,int(7-math.log2(span/3)))),min(80,la+span),lo-span*1.4,la-span,lo+span*1.4,.006)]
        dd=N*SP*K/2/111132*1.1;zz=min(14,max(6,int(round(math.log2(360/(dd*2/math.cos(math.radians(la)))*1000/256)))));im.append(image(id+'-field',zz,la+dd,lo-dd*1.35/math.cos(math.radians(la)),la-dd,lo+dd*1.35/math.cos(math.radians(la)),.05*min(1,1/K**.5)))
        json.dump(im,open(f'meta/{id}.json','w'))
    phases=[]
    for k,p in enumerate(ph):
        # look at the heaviest fighting of the phase, or at the units that move; the opening shows both armies
        A=[[q[1],q[2],q[4],u['men'],0] for u in units if 'from' not in u for q in [[x for x in u['track'] if x[0]<=hm(t[1])][-1]]] if k==0 or not act[k] else [x for x in act[k] if x[4]] or act[k]
        near=lambda c,d:[x for x in A if math.hypot(x[0]-c[0],x[1]-c[1])<d]
        if k and act[k]:A=near(max(A,key=lambda c:sum(x[3] for x in near(c,650))),650)
        elif max(math.dist(x[:2],y[:2]) for x in A for y in A)>2600:A=near(max(A,key=lambda c:sum(x[3]**.5 for x in near(c,1100))),1100)
        W=sum(x[3]**.5 for x in A);cr=sum(x[0]*x[3]**.5 for x in A)/W;cf=sum(x[1]*x[3]**.5 for x in A)/W;ext=max(max(abs(x[0]-cr)+x[2]/2,abs(x[1]-cf)) for x in A)
        cam=[cr,cf,min(3000,max(900,ext*1.7)) if k==0 else min(1500,max(600 if A[0][4] else 1250,ext*1.35)),[-35,28,-55,40,-20,55][k%6],[24,18,20,23,17,26][k%6]]
        cam[3:]=clear_view(id,S,cam)
        if k in S['views']:v=S['views'][k];cam=v+cam[len(v):]
        phases.append(dict(start=hm(t[k]),end=hm(t[k+1]),play=round(max(need[k],10)),title=p['title'],text=p['text'],sure=p['sure'],camera=dict(zip(('r','f','dist','turn','tilt'),map(round,cam)))))
    im=json.load(open(f'meta/{id}.json'));w=S['where'];s=SOIL[S['cover']]
    lv=S['level'];tot={x:sum(u['men'] for u in units if u['side']==x and u['kind']!='cattle') for x in 'ab'}
    fig=max(1,round(max(tot.values())/2200));land=dict(soil=s[0],scrub=s[1],rock='#a39a80',damp=s[2],grass=s[2],base=0,fields=.3 if S['cover']=='fields' else 0,cover=dict(COVER[S['cover']],**clearing(id,units)))
    if S['woods']:land['woods']=S['woods']
    if S.get('lake') is not None or S['flood']:land.update(water=0,waterColor='#3f7f92')
    d0=[["approximate" if lv=='detailed' else "guess","How exact this replay is",("The main moves follow the written accounts. Unit sizes, distances and times are estimates." if lv=='detailed' else "This is an outline. The main events come from the sources below, but unit sizes, positions, routes and times are reconstructed to show how the battle went, not measured.")],["approximate","The ground","Hills are modern elevation data"+(f", shrunk {K:g} to 1 so the whole area fits" if K>1.5 else "")+f", drawn {S['exag']:g} times taller than life. Rivers, coasts, woods and buildings have changed since. Trees are decoration."+(" The old shoreline is redrawn by hand here and is approximate." if S['flood'] or S['island'] else '')]]
    for x in 'ab':
        if 'Losses of '+F[x]['name'] not in [q[1] for q in S['doubts']] and not re.search(r'\d',F[x]['losses']) and not re.search('light|none',F[x]['losses'],re.I):d0.append(['guess','Losses of '+F[x]['name'],'The sources give no usable figure. The count in the replay is a guess, so that the fighting can be shown.'])
    B=dict(id=id,title=f"{F['name']}, {abs(F['year'])}{' BC' if F['year']<0 else ''}",summary=F['what'],date=F['date'],level=lv,
     locator=dict(title='Where it happened',short=w[0],text=w[1],note=w[2] if len(w)>2 else (F['placeNote'] or ''),at=S['at'],label=F['name'],views=[['Region',la,lo,max(1,round(6/span,1))],['Battlefield',la,lo,round(max(1.5,min(160,55/K)),1)]],images=im,places=S['cities']),
     terrain=f'battles/{id}-terrain.json',exaggeration=S['exag'],scale=K,frame=dict(about='Positions are metres from the middle of the field'+(f', each standing for {K:g} real metres' if K!=1 else '')+'. f = forward along the bearing, r = right of it. h = the way a unit faces, in degrees clockwise from f.',bearing=S.get('bearing',0)),
     figure=dict(men=fig,height=10),sides={x:dict(name=F[x]['name'],short=F[x]['name'],color=S['color'][x],leaders=[[y.strip(),'',''] for y in F[x]['led'].split(',')]) for x in 'ab'},
     numbers=dict(table=[['Strength',F['a']['force'],F['b']['force']],['Losses',F['a']['losses'],F['b']['losses']]],note='Figures are the ones in the battle directory. Units in the replay add up to about '+f"{tot['a']:,} and {tot['b']:,}."+(' Men who drop out include the wounded and captured, not only the dead.' if F['year']>1500 else '')),
     **({'clock':'days'} if S.get('clock')=='days' else {}),lossWord=S['lossword'] if S.get('lossword') else 'lost' if F['year']>1500 or all(u['kind'] in('ship','plane') for u in units) else 'killed',dress='Clothing is a simplified reconstruction for the period.',land=land,clockNote='Clock times are estimates.' if S.get('clock')!='days' else 'The clock is compressed: the real events took far longer than shown.',phases=phases,trackColumns=["time","r","f","h","width","depth","bendFront","bendRear","alive","loose"],units=units,places=S['places'],alternatives=[],doubts=S['doubts']+d0,
     sources=[[F['name']+', Wikipedia','Numbers, commanders and course',F['source']]]+S['sources']+[['Terrain Tiles on AWS','Elevation from SRTM, GMTED2010, ETOPO1, EU-DEM and other public data','https://registry.opendata.aws/terrain-tiles']])
    for x in 'ab':
        if x in S.get('count',{}):B['sides'][x]['countWord']=S['count'][x];continue
        kinds={u['kind'] for u in units if u['side']==x}
        if kinds=={'ship'}:B['sides'][x]['countWord']='ships'
        elif kinds=={'plane'}:B['sides'][x]['countWord']='aircraft'
    if S['river']:B['river']=dict(S['river'],width=max(60,S['river']['width']),line=course(id,S['river'],math.radians(S.get('bearing',0))),note=(S['river']['note']+' Its old course is approximate'+(', and it is drawn wider than life.' if S['river']['width']<60 else '.')).strip())
    if id in sky.table():sky.add(B,F['date'])
    else:print(id,'has no line in sky.txt')
    json.dump(B,open(f'battles/{id}.json','w'),ensure_ascii=False,indent=1);print(id,lv,tot,'seconds',sum(p['play'] for p in phases),'figures',sum(round(u['men']/fig) for u in units))
_G={}
def clear_view(id,S,cam):
    # turn or lift the camera until no hill stands between it and what it looks at
    import base64
    if id not in _G:
        T=json.load(open(f'battles/{id}-terrain.json'));n=T['size'];_G[id]=(np.frombuffer(base64.b64decode(T['heights']),'<i2').reshape(n,n)/10*S['exag'],n,T['spacing'])
    H,n,sp=_G[id];b=math.radians(S.get('bearing',0));half=(n-1)/2*sp
    def h(e,o):
        i,j=round((half-o)/sp),round((e+half)/sp);return H[i,j] if 0<=i<n and 0<=j<n else 0
    r,f_,dist,turn,tilt=cam;e0,o0=r*math.cos(b)+f_*math.sin(b),-r*math.sin(b)+f_*math.cos(b);base=h(e0,o0);best=None
    for lift in(0,8,16):
        for add in(0,30,-30,60,-60,100,-100,150,180):
            a=b+math.radians(turn+add);t=math.radians(tilt+lift);D=dist*1.1
            bad=sum(max(0,h(e0-math.sin(a)*math.cos(t)*D*q,o0-math.cos(a)*math.cos(t)*D*q)+15-(base+10+math.sin(t)*D*q)) for q in np.linspace(.12,1,14))
            if bad==0:return [((turn+add+180)%360)-180,tilt+lift]
            if best is None or bad<best[0]:best=(bad,((turn+add+180)%360)-180,tilt+lift)
    return list(best[1:])
def clearing(id,units):
    # keep trees off the ground where men stand and fight
    import base64
    P=sorted(math.hypot(q[1],q[2]) for u in units for q in u['track'][:-2]);R=min(3500,P[int(len(P)*.85)]+300)
    T=json.load(open(f'battles/{id}-terrain.json'));n=T['size'];H=np.frombuffer(base64.b64decode(T['heights']),'<i2').reshape(n,n)/10;g=(np.arange(n)-(n-1)/2)*T['spacing'];m=np.hypot(*np.meshgrid(g,g))<R
    return dict(open=round(R),hills=round(float(np.percentile(H[m],97))+4))
def inside(E,N_,poly,b):
    # points of the grid inside an outline given in the battle frame
    c,s=math.cos(b),math.sin(b);P=[(r*c+f_*s,-r*s+f_*c) for r,f_ in poly];M=np.zeros(E.shape,bool)
    for (x1,y1),(x2,y2) in zip(P,P[1:]+P[:1]):
        if y1!=y2:M^=((y1>N_)!=(y2>N_))&(E<(x2-x1)*(N_-y1)/(y2-y1)+x1)
    return M
def ponds(H,least=160):
    # small low spots are not sea: lift every patch of water below `least` cells
    w=H<=0;seen=np.zeros(w.shape,bool);n=w.shape[0]
    for i,j in zip(*np.nonzero(w)):
        if seen[i,j]:continue
        q=[(i,j)];seen[i,j]=True;k=0
        while k<len(q):
            a,b=q[k];k+=1
            for c,d in((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
                if 0<=c<n and 0<=d<n and w[c,d] and not seen[c,d]:seen[c,d]=True;q.append((c,d))
        if len(q)<least:
            for a,b in q:H[a,b]=.8
def course(id,R,b):
    # carry the river on to the edges of the ground and let it settle into the lowest ground near its line
    import base64
    T=json.load(open(f'battles/{id}-terrain.json'));n=T['size'];H=np.frombuffer(base64.b64decode(T['heights']),'<i2').reshape(n,n)/10;half=(n-1)/2*T['spacing'];c,s=math.cos(b),math.sin(b)
    def h(r,f_):
        e,o=r*c+f_*s,-r*s+f_*c
        return H[int(np.clip(round((half-o)/T['spacing']),0,n-1)),int(np.clip(round((e+half)/T['spacing']),0,n-1))]
    L=R['line'];go=lambda a,b_:(lambda d:[b_[0]+(b_[0]-a[0])/d*9000,b_[1]+(b_[1]-a[1])/d*9000])(math.dist(a,b_));L=[go(L[1],L[0])]+L+[go(L[-2],L[-1])];pts=[]
    for p,q in zip(L,L[1:]):
        d=math.dist(p,q);m=max(1,round(d/300))
        pts+=[[p[0]+(q[0]-p[0])*i/m,p[1]+(q[1]-p[1])*i/m,(q[1]-p[1])/d,-(q[0]-p[0])/d] for i in range(m)]
    pts=[p for p in pts if max(abs(p[0]*c+p[1]*s),abs(-p[0]*s+p[1]*c))<half*1.02];off=np.arange(-200,201,25);cost=None;back=[]
    for p in pts:
        x=np.array([h(p[0]+o*p[2],p[1]+o*p[3]) for o in off])+abs(off)/250
        if cost is None:cost=x;continue
        t=cost[:,None]+np.abs(off[:,None]-off[None])/60;back.append(t.argmin(0));cost=t.min(0)+x
    i=int(cost.argmin());o=[i]
    for g in reversed(back):i=int(g[i]);o.append(i)
    o=off[o[::-1]].astype(float);o=np.convolve(np.pad(o,2,'edge'),[.1,.2,.4,.2,.1],'valid')+np.array([25*math.sin(k*1.1)+18*math.sin(k*.47+1) for k in range(len(pts))])
    line=[[round(p[0]+q*p[2]),round(p[1]+q*p[3])] for p,q in zip(pts,o)]
    # a shallow valley floor along it, so that the water is not hidden by the coarse ground
    v=np.array([h(*p) for p in line]);v=np.convolve(np.pad(v,2,'edge'),[.2]*5,'valid')
    g=(np.arange(n)-(n-1)/2)*T['spacing'];E,O=np.meshgrid(g,-g);G=H.copy();wide=R['width']/2+75
    for (p,a),(q,z) in zip(zip(line,v),zip(line[1:],v[1:])):
        for t in np.linspace(0,1,7):
            r,f_=p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t;d=np.hypot(E-(r*c+f_*s),O-(-r*s+f_*c));m=d<wide;G[m]=np.where(G[m]>0,np.maximum(np.minimum(G[m],a+(z-a)*t),.5),G[m])
    T['heights']=base64.b64encode(np.round(G*10).astype('<i2').tobytes()).decode();json.dump(T,open(f'battles/{id}-terrain.json','w'),indent=0)
    return line
def ter(out,lat,lon,N,S,K,z,lake,spec):
    d=(N-1)/2*S*K*1.04;dl=d/111132;do=d/(111320*math.cos(math.radians(lat)))
    A,x0,y0,n,_=grab(z,min(84,lat+dl),lon-do,lat-dl,lon+do);A=smooth(A.astype(float),2)
    mpp=40075016.7/n/256*math.cos(math.radians(lat));cx,cy=f(lat,lon,n);cx=(cx-x0)*256;cy=(cy-y0)*256
    g=np.arange(N)-(N-1)/2;X=np.clip(cx+g*S*K/mpp,0,A.shape[1]-2);Y=np.clip(cy+g*S*K/mpp,0,A.shape[0]-2)[:,None];a=X.astype(int);b=Y.astype(int);u=X-a;v=Y-b
    H=(A[b,a]*(1-u)+A[b,a+1]*u)*(1-v)+(A[b+1,a]*(1-u)+A[b+1,a+1]*u)*v
    if lake is not None:H=H-lake;w=H<=.3;H=np.where(w,0,np.maximum(H/K**.5,.8));base=lake
    else:base=float(np.percentile(H,2))-1;H=np.maximum((H-base)/K**.5,.5)
    if lake is not None:ponds(H)
    for r,f_,R in spec['calm']: # a false spike in the elevation data takes the height of the ground round it
        b_=math.radians(spec.get('bearing',0));E,O=np.meshgrid(g*S,-g*S);d=np.hypot(E-(r*math.cos(b_)+f_*math.sin(b_)),O-(-r*math.sin(b_)+f_*math.cos(b_)));H=np.where(d<R,np.median(H[(d>=R)&(d<R+90)]),H)
    if spec['flood'] or spec['island']:
        E,O=np.meshgrid(g*S,-g*S);b_=math.radians(spec.get('bearing',0))
        for p in spec['flood']:H=np.where(inside(E,O,p,b_),0,np.maximum(H,.0))
        for p in spec['island']:M=inside(E,O,p,b_);H=np.where(M,np.maximum(H,2.2),H)
    H=np.minimum(H,3200);q=np.round(H*10).astype('<i2')
    json.dump({"about":"Heights in decimetres above the base, divided by the square root of the scale, little-endian int16, base64. Rows run north to south, columns west to east.","origin":[lat,lon],"base":round(base,1),"scale":K,"size":N,"spacing":S,"heights":base64.b64encode(q.tobytes()).decode()},open(out,'w'),indent=0)
if __name__=='__main__':
    os.makedirs('meta',exist_ok=True)
    for id in [a for a in sys.argv[1:] if a[0]!='-']:build(id,'--noground' not in sys.argv)
