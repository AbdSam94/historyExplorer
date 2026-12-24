"""Writes battles/<id>.json, its terrain and its map images from a short spec in specs/<id>.txt. Facts such as leaders, forces
and losses come from ../data/battles.json. Run it in the replay folder: python3 tools/gen.py <id>

Spec lines (positions are viewer metres; one viewer metre is `scale` real metres):
 at LAT LON | bearing B | scale K | exag E | lake LEVEL (metres above sea; water below it) | sea | cover NAME
 level detailed|outline
 where SHORT :: TEXT :: NOTE
 city NAME LAT LON note
 place KIND R F NAME :: NOTE            (kinds: town, city, camp, opencamp (tents without a bank), fort, bridge, hill, pass, water)
   options follow the kind without spaces, see README: town;landmark=church;count=1   fort;size=200   bridge;length=80;turn=30   any place;from=3.5;until=6 (there from the middle of phase 3 to the start of phase 6)
 wall HEIGHT R,F R,F ... NAME :: NOTE   (a line of wall or trench)
 trench DEPTH R,F R,F ... NAME :: NOTE (the same, drawn as a ditch with its bank)
 chain R,F R,F ... NAME :: NOTE           (a harbour chain on floats)
 logroad R,F R,F ... NAME :: NOTE         (a road of logs)
 open KIND R,F,WIDTH [FROM [UNTIL]] [for=ID,ID]   (a way through the wall named just before, KIND gate, ladders, tower, ramp or over; for= only these units use it, and nothing else in that wall;
                                        through.py leads every unit that would cross the wall to an open one. `nowall ID` leaves a unit alone)
 through 6:ID | lanes 6:ID          (a unit that breaks through the enemy in that phase, because a source says so: his ranks open then; lanes: it passes gaps he left on purpose)
 keep ID ID                               (these units keep their own losses when `dead` stretches the rest; aircraft and ships beside men do so anyway)
 crew stay|run|fall|surrender ID ID          (what the crew of a gun does when the enemy reaches it; without a line the viewer decides)
 quiet 6:ID 5:ID | yield 6:ID        (units that touch the enemy without a fight in that phase; yield: they give up then. All others fight on touch, see meet.py)
 breach R,F,WIDTH FROM OPEN               (in the wall named just before: damaged from phase FROM on, open from phase OPEN on; 4.5 is the middle of phase 4)
 ruin NAME :: PHASE=SHARE PHASE=SHARE ... (share of the houses of this town that are destroyed at that time, even steps in between; the end of the last phase is its number + 1)
 duel K A-B R,F,H :: SIDE ID LOOK NAME dies|lives :: SIDE ID LOOK NAME dies|lives :: ABOUT
   two single fighters in the part A-B (0 to 1) of phase K; the first faces H, the second faces him. LOOK;noface draws him without a face (religious figures; the Prophet Muhammad is never drawn),
   LOOK;horse a rider, LOOK;from=300 where he starts his run. Take the men out of a unit nearby, so that the totals stay right
 led ID,ID,... NAMES                     (who led these units, where the list of all leaders of the side would mislead)
 when PHASE_NUMBER TEXT                  (shown instead of the clock in a phase that happens on another day, such as "The next morning"; give its light in sky.txt)
 play PHASE_NUMBER SECONDS               (shortest playing time of the phase)
 side a|b COLOR
 river WIDTH R,F R,F ... NAME :: NOTE    (WIDTH in viewer metres; two or more points where it matters; it is carried on to the edges and settles into the lowest ground within 200 m)
 flood R,F R,F R,F ...                   (outline that was water then and is land today)
 level_ground R,F R,F R,F ...            (outline of a lake that lies high: flat ground at its own height; draw it with land {"lakes":[...]})
 island R,F R,F R,F ...                  (outline that was land then and is water today; applied after flood)
 calm R,F,RADIUS                         (levels a false spike in the elevation data)
 mound R,F,RADIUS,HEIGHT                 (a small hill that a source names and today's ground does not show; height in drawn metres before exag)
 view PHASE_NUMBER R,F,DIST,TURN,TILT   (optional; the camera otherwise finds the fighting itself; later values may be left out)
 count a|b WORD                        (what the strength bar counts, when it is not men)
 wood R,F R,F R,F ...                   (optional; outline of a wood)
 effect JSON, put JSON, land JSON          (one event, one place, values for land: as README.md describes them, clock times as they are)
 change PLACE NAME :: JSON               (sets values on a place)
 craft UNIT BOAT                         (the boat that carries the unit while it is on the sea)
 tied UNIT FROM [UNTIL]                  (ropes and planks between the ships of the unit, clock times)
 flag UNIT #COLOUR ...                  (flags carried by some of its men)
 shoots ID,ID,... arrow|javelin|sling     (ships and elephants whose men shoot while the unit fights)
 faceless ID,ID,...                     (units of religious figures: drawn without faces)
 extra ID,ID,...                        (units that are left out of the side's total: fled before the fight, came at the end, drawn twice)
 strength a|b TEXT                      (short words beside the side's total)
 trees KIND=SHARE ...                   (overrides the tree cover: olive, oak, poplar, bush, stone 0 to 1; groves a count)
 marsh R,F R,F R,F ...                  (outline of wet ground that a source names)
 road R,F R,F ...                       (a road that a source names)
 stakes[;style=beach|abatis][;from=PHASE][;until=PHASE] R,F R,F   (sharpened stakes, no label; they point to the left of the line's direction)
dead A B                               (optional; total losses of both sides; the shares below are stretched to fit)
lossword WORD                          (optional; killed or lost, when the usual choice misleads)
 phase MINUTES CLOCKSTART? TITLE :: TEXT :: kind=claim ; kind=claim
 unit ID SIDE KIND MEN LOOK R,F,H,W,D LABEL :: ABOUT        (KIND ship;hauled for ships that are dragged over land,
   foot;dry for a unit that must not wait in water, ship;wet for ships that must not lie on land, plane;bombs=RADIUS for aircraft that circle over the place and bomb while they fight: the compiler moves the places where they wait)
   then one cell per phase, separated by |, on the next line:
   .            stay            r,f[,h[,w,d]]  be there at the end of the phase
   *0.8         share of the unit still alive at the end   !  fights in this phase   ~  loose, routing (faces the way it runs)
   -            not on the field in this phase (only at the start or the end of a unit's life)
   @0.3-0.6     moves only in this part of the phase
   A > B > C    several moves in one phase, each with its own @from-to, in the order of time (an attack, a retreat, a second attack)
 doubt KIND TITLE :: TEXT
 source TITLE :: USE :: URL
"""
import sys,re,json,math,os
from mk import *
import sky,through,meet,around
D=json.load(open('../data/battles.json'));D=D if isinstance(D,list) else D['battles'];D={x['id']:x for x in D}
if os.path.exists('extra.json'):D={**json.load(open('extra.json')),**D} # facts of battles that are not in the directory yet, for trials only
# tree cover: olive, oak, poplar, bush, stone are shares 0 to 1, groves is a count; open (radius) and hills (height) are metres and come from the battle itself
COVER={'steppe':{'olive':.08,'oak':0,'bush':.35,'stone':.3,'groves':0},'mediterranean':{'olive':.6,'oak':.3,'bush':.7,'groves':40},'woods':{'olive':1,'oak':1,'bush':.6,'groves':90},'fields':{'olive':.7,'oak':.9,'bush':.4,'groves':50},'desert':{'olive':0,'oak':0,'poplar':.2,'bush':.12,'stone':.7,'groves':0},'snow':{'olive':.5,'oak':1,'bush':.2,'stone':.3,'groves':30},'tropical':{'olive':1,'oak':1,'bush':1,'groves':160},'sea':{'olive':.4,'oak':.5,'bush':.5,'groves':10}}
SOIL={'steppe':('#b9a56b','#90915a','#a7a562'),'mediterranean':('#bfa266','#83854f','#a3a05c'),'woods':('#8f8a5c','#65744a','#7d9152'),'fields':('#a5985f','#6f7d4c','#8fa05a'),'desert':('#d3b680','#ab9866','#c2ab72'),'snow':('#e4e6e6','#a9aca4','#dfe3e2'),'tropical':('#8d7b50','#4f6f3d','#6f9148'),'sea':('#a5985f','#6f7d4c','#8fa05a')}
MACHINES='cattle cattleBlack cattleWhite siege-tower catapult trebuchet field-gun siege-gun bombard machine-gun cannon howitzer chariot scythed-chariot galley canoe brigantine trireme round-ship carrack junk sail frigate steam ironclad battleship carrier tank tank-grey tank-sand tank-ww1 plane plane-blue plane-pale biplane bomber jet elephant'.split()
NAMED=re.findall(r"[a-z0-9][a-z0-9-]*",re.search(r'^## Machines\n(.*?)^Plain names',open('README.md').read(),re.S|re.M)[1]) # the types of tanks, guns, aircraft and ships in machines.js
NAMED+=['bf-110', 'biplane', 'brigantine', 'canoe', 'carrier', 'catapult', 'cattleBlack', 'cattleWhite', 'culverin', 'do-17', 'great-gun', 'gun-platform', 'junk', 'junk-guns', 'lorry-1920', 'machine-gun', 'panzer-iii-sand', 'panzer-iv-sand', 'renault-ft', 'scythed-chariot', 'siege-tower', 'siege-tower-hides', 'steam', 'tankette-94', 'trireme-aegina-2', 'trireme-cilicia-2', 'trireme-greek-2', 'trireme-ionia-2', 'trireme-phoenicia-2', 'volley-gun'] # not in that list
NAMED+=['siege-tower-hides']
KNOWN=set(json.load(open('outfits.json')))|set(MACHINES)|set(NAMED)|set(re.findall(r"^  ([a-zA-Z]+): k =>",open('figures.js').read(),re.M))
hm=lambda t:f'{int(t)//60%24:02}:{int(t)%60:02}'
EST=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'estimated.json'))) # sides whose losses no source gives
def parse(id):
    S=dict(scale=1,exag=1.5,cover='fields',level='outline',cities=[],places=[],phases=[],units=[],doubts=[],sources=[],views={},woods=[],flood=[],island=[],level_ground=[],calm=[],mound=[],river=None,color={'a':'#1668a8','b':'#b8232f'},t0=360,unit='hours')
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
        elif k.split(';')[0] in('wall','trench'):
            sty=re.search(r';style=(\w+)',k);k=re.sub(r';style=\w+','',k)
            m=re.match(r'(\d+) (\S+(?: [-\d.,]+)*) (.+)',c[0]);S['places'].append(dict(name=m[3],kind=k.split(';')[0],**{y.split('=')[0]:float(y.split('=')[1]) for y in k.split(';')[1:]},height=int(m[1]),**({'style':sty[1]} if sty else {}),line=[[float(y) for y in x.split(',')] for x in m[2].split()],r=float(m[2].split()[0].split(',')[0]),f=float(m[2].split()[0].split(',')[1]),note=c[1]))
        elif k.split(';')[0] in('chain','logroad'):
            m=re.match(r'(\S+(?: [-\d.,]+)*) (.+)',c[0]);q=[[float(y) for y in x.split(',')] for x in m[1].split()];S['places'].append(dict(name=m[2],kind=k.split(';')[0],**{y.split('=')[0]:float(y.split('=')[1]) for y in k.split(';')[1:]},line=q,r=q[0][0],f=q[0][1],note=c[1]))
        elif k.split(';')[0]=='stakes':
            q=[[float(y) for y in x.split(',')] for x in v.split()];S['places'].append(dict(kind='stakes',**{a:float(x) if re.fullmatch(r'[\d.]+',x) else x for a,x in(y.split('=') for y in k.split(';')[1:])},line=q,r=q[0][0],f=q[0][1]))
        elif k in('effect','put','land'):S.setdefault(k,[]).append(json.loads(v))
        elif k=='change':S.setdefault('change',[]).append([c[0],json.loads(c[1])])
        elif k=='tied':a=v.split();S.setdefault('tied',{})[a[0]]=a[1:3]
        elif k=='craft':a=v.split();S.setdefault('craft',{})[a[0]]=a[1]
        elif k=='flag':a=v.split();S.setdefault('flag',{})[a[0]]=a[1:] if len(a)>2 else a[1]
        elif k=='extra':S['extra']=set(v.split(','))
        elif k=='shoots':a=v.split();S.setdefault('shoots',{}).update({x:a[1] for x in a[0].split(',')})
        elif k=='faceless':S['faceless']=set(v.split(','))
        elif k=='strength':a=v.split(None,1);S.setdefault('strength',{})[a[0]]=a[1]
        elif k=='trees':S['trees']={a:float(x) for a,x in(y.split('=') for y in v.split())}
        elif k in('marsh','road'):S.setdefault(k,[]).append([[float(y) for y in x.split(',')] for x in v.split()])
        elif k=='breach':a=v.split();q=[float(x) for x in a[0].split(',')];S['places'][-1].setdefault('breaches',[]).append(dict(r=q[0],f=q[1],width=q[2],**{'from':float(a[1]),'open':float(a[2])}))
        elif k in('through','lanes'):S[k]=S.get(k,[])+v.split()
        elif k=='keep':S['keep']=S.get('keep',[])+v.split()
        elif k=='crew':a=v.split();S.setdefault('crew',{}).update({x:a[0] for x in a[1:]})
        elif k in('quiet','yield'):S[k]=S.get(k,[])+v.split()
        elif k=='nowall':S['nowall']=v.split()
        elif k=='open':a=v.split();who=[x[4:].split(',') for x in a if x.startswith('for=')];a=[x for x in a if not x.startswith('for=')];q=[float(x) for x in a[1].split(',')];S['places'][-1].setdefault('crossings',[]).append({'kind':a[0],'r':q[0],'f':q[1],'width':q[2] if len(q)>2 else 40,**({'side':int(q[3])} if len(q)>3 else {}),**({'from':float(a[2])} if len(a)>2 else {}),**({'until':float(a[3])} if len(a)>3 else {}),**({'who':who[0]} if who else {})})
        elif k=='view':a=v.split();S['views'][int(a[0])-1]=[float(x) for x in a[1].split(',')]
        elif k in('calm','mound'):S[k].append([float(x) for x in v.split(',')])
        elif k in('flood','island','level_ground'):S[k].append([[float(y) for y in x.split(',')] for x in v.split()])
        elif k=='river':
            m=re.match(r'(\d+) (\S+(?: [-\d.,]+)*) (.+)',c[0]);S['river']=dict(name=m[3],note=c[1] if len(c)>1 else '',width=int(m[1]),line=[[float(y) for y in x.split(',')] for x in m[2].split()])
        elif k=='ruin':S.setdefault('ruin',[]).append([c[0],[[float(y) for y in x.split('=')] for x in c[1].split()]])
        elif k=='led':a=v.split(None,1);S.setdefault('led',{}).update({x:a[1] for x in a[0].split(',')})
        elif k=='when':a=v.split(None,1);S.setdefault('when',{})[int(a[0])-1]=a[1]
        elif k=='play':a=v.split();S.setdefault('play',{})[int(a[0])-1]=float(a[1])
        elif k=='duel':
            a=c[0].split();q=[]
            for x in c[1:3]:
                m=re.match(r'([ab]) (\S+) (\S+) (.+) (dies|lives)$',x);o=dict((y.split('=')+['1'])[:2] for y in m[3].split(';')[1:]);q.append(dict(side=m[1],id=m[2],look=m[3].split(';')[0],o=o,label=m[4],dies=m[5]=='dies'))
            S.setdefault('duels',[]).append(dict(k=int(a[0])-1,span=[float(x) for x in a[1].split('-')],pos=[float(x) for x in a[2].split(',')],who=q,about=c[3]))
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
            S['units'].append(dict(id=a[0],side=a[1],kind=a[2].split(';')[0],hauled=';hauled' in a[2],bombs=float((re.findall(r';bombs=(\d+)',a[2])+[0])[0]),shore='dry' if ';dry' in a[2] else 'wet' if ';wet' in a[2] else None,men=int(a[3]),look=[[y.split(':')[0],float((y.split(':')+['1'])[1])] for y in a[4].split(',')],pos=[float(x) for x in a[5].split(',')],label=a[6],about=c[1] if len(c)>1 else '',cells=[x.strip() for x in L[i].split('|')]))
        elif k=='doubt':a=c[0].split(None,1);S['doubts'].append([a[0],a[1],c[1]])
        elif k=='source':S['sources'].append(c)
        else:raise SystemExit(f'{id}: line {L[i]}')
        i+=1
    return S
def build(id,ground=True):
    S=parse(id);F=D[id];n=len(S['phases']);ph=S['phases'];t=[S['t0']]
    for p in ph:t.append(t[-1]+p['min'])
    assert t[-1]<24*60,(id,'clock runs past midnight; compress it')
    for p in S['places']:
        for q in p.get('breaches',[]):
            for k in('from','open'):i=int(q[k]);q[k]=hm(t[i-1]+(q[k]-i)*ph[i-1]['min'])
        for q in p.get('crossings',[]):
            for k in('from','until'):
                if k in q:i=int(q[k]);q[k]=hm(t[i-1]+(q[k]-i)*ph[i-1]['min']) if i<=n else hm(t[n])
        for k in('from','until'):
            if k in p:i=int(p[k]);p[k]=hm(t[i-1]+(p[k]-i)*ph[i-1]['min'])
    for x in S.get('land',[]):
        for q in x.get('lakes',[]):
            if 'breaks' in q:i=int(q['breaks']);q['breaks']=hm(t[i-1]+(q['breaks']-i)*ph[i-1]['min'])
    at=lambda x:(lambda i:hm(t[i-1]+(x-i)*ph[i-1]['min']) if i<=n else hm(t[n]))(int(x))
    for name,q in S.get('ruin',[]):
        P_=[p for p in S['places'] if p.get('name')==name and p['kind'] in('town','city')];assert P_,(id,'no town for ruin',name);P_[0]['ruin']=[[at(x),y] for x,y in q]
    need=[8+len(p['text'])/17 for p in ph];units=[];shore=[];act=[[] for _ in ph]
    for u in S['units']:
        assert len(u['cells'])==n,(id,u['id'],len(u['cells']),n)
        bad=[l[0] for l in u['look'] if l[0].split('@')[0] not in KNOWN];assert not bad,(id,u['id'],'unknown outfit',bad)
        r,f,h,w,d=u['pos'];al=1;loose=.4 if u['kind']=='light' else .05;base=loose;tr=[[t[0],r,f,h,w,d,0,0,1,loose]];fight=[]
        on=[k for k,c in enumerate(u['cells']) if c!='-']
        for k,cell in enumerate(u['cells']):
            if cell=='-':cell='.'
            parts=cell.split('>')
            for part,cell in enumerate(parts):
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
                old=(r,f);r,f,h,w,d=nr,nf,nh,nw,nd;al=end;last=part==len(parts)-1;tr.append([t[k+1] if last else tb+1,r,f,h,w,d,0,0,al,nl])
                if hit:fight.append([hm(t[k]+(b if dist>40 else .05)*T*.95),hm(t[k+1]-1 if last else t[k]+float(re.search(r'@([\d.]+)',parts[part+1])[1])*T),'front']);act[k].append([r,f,w,u['men'],1])
                elif dist>40:act[k].append([r*.75+old[0]*.25,f*.75+old[1]*.25,w,u['men'],0])
        out=[]
        for q in tr:
            q=[round(q[0])]+[round(x,1) for x in q[1:8]]+[round(q[8],4),round(q[9],2)]
            if out and q[0]<=out[-1][0]:
                if q[0]==t[0]:continue
                out[-1]=[out[-1][0]]+q[1:]
            else:out.append(q)
        for q in range(1,len(out)):out[q][8]=min(out[q][8],out[q-1][8])
        e=dict(id=u['id'],side=u['side'],kind=u['kind'],label=u['label'],men=u['men'],led=S.get('led',{}).get(u['id'],F[u['side']]['led']),about=u['about'],sure='approximate',source='Unit sizes split a modern total; positions are a reconstruction.',look=u['look'],fight=fight,track=[[hm(q[0])]+q[1:] for q in out])
        if u['kind']=='plane':e['altitude']=130
        if u.get('hauled'):e['hauled']=True
        if u['id'] in S.get('shoots',{}):e['shoots']=S['shoots'][u['id']]
        if u['id'] in S.get('faceless',()):e['faceless']=True
        if u.get('bombs'):e['sortie']={'radius':u['bombs'],'bombs':True}
        if u.get('shore') or u['kind']=='ship' and not u.get('hauled'):shore.append((e,u.get('shore') or 'sea'))
        if on[0]:e['from']=hm(t[on[0]])
        if on[-1]<n-1:e['until']=hm(t[on[-1]+1])
        units.append(e)
    for u in units:
        if u['kind'] not in('plane','ship'):keep_in(u['track'],math.radians(S.get('bearing',0)))
    if S.get('dead'): # stretch or shrink all losses of a side, so that the total comes out right
        for x,want in zip('ab',S['dead']):
            want-=sum(w['side']==x and w['dies'] for d in S.get('duels',[]) for w in d['who'])
            U=[u for u in units if u['side']==x];g=1;K_={u['kind'] for u in U}
            # aircraft beside ships or men, and ships beside men, keep the losses of the spec; so do the units of a `keep` line
            own=[u for u in U if u['id'] in S.get('keep',()) or u['kind']=='plane' and K_!={'plane'} or u['kind']=='ship' and K_-{'plane','ship'}]
            if len(own)<len(U):U=[u for u in U if u not in own];want-=sum(u['men']*(1-u['track'][-1][8]) for u in own)
            tot=lambda g:sum(u['men']*min(.98,(1-u['track'][-1][8])*g) for u in U)
            if tot(1):
                for _ in range(40):g*=want/tot(g) if tot(g) else 1
            for u in U:
                for q in u['track']:q[8]=round(1-min(.98,(1-q[8])*g),4)
    for d in S.get('duels',[]):
        k=d['k'];A,Z=[t[k]+x*ph[k]['min'] for x in d['span']];R_,F_,h=d['pos'];Z=round(Z);A=round(A);M=A+max(1,round((Z-A)*.25));last=t[k+1]
        for i,w in enumerate(d['who']):
            g=(-14,14)[i];go=float(w['o'].get('from',60));hh=(h+180*i)%360;v=lambda x:[round(R_+x*math.sin(math.radians(h)),1),round(F_+x*math.cos(math.radians(h)),1)]
            tr=[[hm(A)]+v(g*(1+go/14))+[hh,4,4,0,0,1,.1],[hm(M)]+v(g)+[hh,4,4,0,0,1,.1],[hm(Z-1)]+v(g)+[hh,4,4,0,0,1,.1],[hm(Z)]+v(g)+[hh,4,4,0,0,0 if w['dies'] else 1,.1]]
            if last-1>Z:tr.append([hm(last-1)]+tr[-1][1:])
            e=dict(id=w['id'],side=w['side'],kind='horse' if 'horse' in w['o'] else 'foot',label=w['label'],men=1,led=F[w['side']]['led'],about=d['about'],sure='approximate',source='The accounts name the fighters. The place on the field is a reconstruction.',look=[[w['look'],1.0]],duel=d['who'][1-i]['id'],fight=[[hm(M),hm(Z),'all']],track=tr)
            if 'noface' in w['o']:e['faceless']=True
            e['from']=hm(A);e['until']=hm(last);units.append(e)
    for k,x in S.get('play',{}).items():need[k]=max(need[k],x)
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
        phases.append(dict(start=hm(t[k]),end=hm(t[k+1]),play=round(max(need[k],10)),title=p['title'],**({'when':S['when'][k]} if k in S.get('when',{}) else {}),text=p['text'],sure=p['sure'],camera=dict(zip(('r','f','dist','turn','tilt'),map(round,cam)))))
    im=json.load(open(f'meta/{id}.json'));w=S['where'];s=SOIL[S['cover']]
    lv=S['level'];tot={x:sum(u['men'] for u in units if u['side']==x and u['kind']!='cattle') for x in 'ab'}
    fig=max(1,round(max(tot.values())/2200));land=dict(soil=s[0],scrub=s[1],rock='#a39a80',damp=s[2],grass=s[2],base=0,fields=.3 if S['cover']=='fields' else 0,cover=dict(COVER[S['cover']],**{**S.get('trees',{}),**clearing(id,units)}))
    if S['woods']:land['woods']=S['woods']
    for x in S.get('land',[]):land.update(x)
    S['places']+=S.get('put',[])
    for name,x in S.get('change',[]):
        q=[p for p in S['places'] if p.get('name')==name];assert q,(id,'no place to change',name)
        for p in q:p.update(x)
    for u in units:
        if u['id'] in S.get('tied',{}):u['tied']=S['tied'][u['id']]
        if u['id'] in S.get('craft',{}):u['craft']=S['craft'][u['id']]
        if u['id'] in S.get('extra',()):u['extra']=True
        if u['id'] in S.get('flag',{}):u['flag']=S['flag'][u['id']]
    if S.get('marsh'):land['marsh']=S['marsh']
    if S.get('road'):land['roads']=S['road']
    if S.get('lake') is not None or S['flood']:land.update(water=0,waterColor='#3f7f92')
    d0=[["approximate" if lv=='detailed' else "guess","How exact this replay is",("The main moves follow the written accounts. Unit sizes, distances and times are estimates." if lv=='detailed' else "This is an outline. The main events come from the sources below, but unit sizes, positions, routes and times are reconstructed to show how the battle went, not measured.")],["approximate","The ground","Hills are modern elevation data"+(f", shrunk {K:g} to 1 so the whole area fits" if K>1.5 else "")+f", drawn {S['exag']:g} times taller than life. Rivers, coasts, woods and buildings have changed since. Trees are decoration."+(" The old shoreline is redrawn by hand here and is approximate." if S['flood'] or S['island'] else '')]]
    if S.get('ruin'):d0.append(['approximate','Damage to the houses','The time of the bombing, shelling or fire follows the accounts. How many houses are destroyed at each moment is an estimate, and which ones is not known.'])
    for x in 'ab':
        if 'Losses of '+F[x]['name'] not in [q[1] for q in S['doubts']] and not re.search(r'\d',F[x]['losses']) and not re.search('light|none',F[x]['losses'],re.I):d0.append(['guess','Losses of '+F[x]['name'],'The sources give no usable figure. The count in the replay is a guess, so that the fighting can be shown.'])
    B=dict(id=id,title=f"{F['name']}, {abs(F['year'])}{' BC' if F['year']<0 else ''}",summary=F['what'],date=F['date'],level=lv,
     locator=dict(title='Where it happened',short=w[0],text=w[1],note=w[2] if len(w)>2 else (F['placeNote'] or ''),at=S['at'],label=F['name'],views=[['Region',la,lo,max(1,round(6/span,1))],['Battlefield',la,lo,round(max(1.5,min(160,55/K)),1)]],images=im,places=S['cities']),
     terrain=f'battles/{id}-terrain.json',exaggeration=S['exag'],scale=K,frame=dict(about='Positions are metres from the middle of the field'+(f', each standing for {K:g} real metres' if K!=1 else '')+'. f = forward along the bearing, r = right of it. h = the way a unit faces, in degrees clockwise from f.',bearing=S.get('bearing',0)),
     figure=dict(men=fig,height=10),sides={x:dict(name=F[x]['name'],short=F[x]['name'],color=S['color'][x],leaders=[[y.strip(),'',''] for y in F[x]['led'].split(',')]) for x in 'ab'},
     numbers=dict(table=[['Strength',F['a']['force'],F['b']['force']],['Losses',F['a']['losses'],F['b']['losses']]],note='Figures are the ones in the battle directory. Units in the replay add up to about '+f"{tot['a']:,} and {tot['b']:,}."+(' Men who drop out include the wounded and captured, not only the dead.' if F['year']>1500 else ''),**({'estimated':EST[id]} if EST.get(id) else {})),
     **({'clock':'days'} if S.get('clock')=='days' else {}),lossWord=S['lossword'] if S.get('lossword') else 'lost' if F['year']>1500 or all(u['kind'] in('ship','plane') for u in units) else 'killed',dress='Clothing is a simplified reconstruction for the period.',land=land,clockNote='Clock times are estimates.' if S.get('clock')!='days' else 'The clock is compressed: the real events took far longer than shown.',phases=phases,trackColumns=["time","r","f","h","width","depth","bendFront","bendRear","alive","loose"],units=units,places=S['places'],alternatives=[],doubts=S['doubts']+d0,
     sources=[[F['name']+', Wikipedia','Numbers, commanders and course',F['source']]]+S['sources']+[['Terrain Tiles on AWS','Elevation from SRTM, GMTED2010, ETOPO1, EU-DEM and other public data','https://registry.opendata.aws/terrain-tiles']])
    for x in 'ab':
        if x in S.get('count',{}):B['sides'][x]['countWord']=S['count'][x];continue
        kinds={u['kind'] for u in units if u['side']==x}
        if kinds=={'ship'}:B['sides'][x]['countWord']='ships'
        elif kinds=={'plane'}:B['sides'][x]['countWord']='aircraft'
    if S.get('effect'):B['effects']=S['effect']
    for x,y in S.get('strength',{}).items():B['sides'][x]['strengthNote']=y
    if S['river']:B['river']=dict(S['river'],width=max(60,S['river']['width']),line=course(id,dict(S['river'],exag=S['exag']),math.radians(S.get('bearing',0))),note=(S['river']['note']+' Its old course is approximate'+(', and it is drawn wider than life.' if S['river']['width']<60 else '.')).strip())
    for e,w in shore:settle(id,B,e,w)
    for e,w in shore:
        if e['kind']=='ship':sail(id,B,e)
    for u in units: # small units keep enough figures to be seen: elephants 6, others 5
        k={'elephant':6,'foot':5,'horse':5,'light':5}.get(u['kind'],0)
        if u['men']>=4 and not u.get('duel') and round(u['men']/fig)<k:u['each']=max(1,math.ceil(u['men']/k))
    if id in sky.table():sky.add(B,F['date'])
    else:print(id,'has no line in sky.txt')
    for u in units:
        if u['id'] in S.get('crew',{}):u['crew']=S['crew'][u['id']]
    through.route(B,wetcells(id,B),S.get('nowall',()));around.around(B,wetcells(id,B),S.get('through',()),S.get('lanes',()));meet.meet(B,S.get('quiet',()),S.get('yield',()))
    if S.get('quiet'):B['quiet']=S['quiet']
    json.dump(B,open(f'battles/{id}.json','w'),ensure_ascii=False,indent=1);print(id,lv,tot,'seconds',sum(p['play'] for p in phases),'figures',sum(round(u['men']/fig) for u in units))
def wetcells(id,B):
    # cells of 60 m (r,f) that lie in water, for through.py
    import base64
    T=json.load(open(f'battles/{id}-terrain.json'));n=T['size'];H=np.frombuffer(base64.b64decode(T['heights']),'<i2').reshape(n,n)/10;b=math.radians(B['frame']['bearing']);wl=B['land'].get('water')
    if wl is None:return set()
    out=set()
    for u in range(-88,89):
        for v in range(-88,89):
            r,f_=u*60,v*60;e=r*math.cos(b)+f_*math.sin(b);o=-r*math.sin(b)+f_*math.cos(b);i=round((n-1)/2-o/50);j=round((n-1)/2+e/50)
            if 0<=i<n and 0<=j<n and H[i,j]<=wl:out.add((u,v))
    return out
def keep_in(track,b,edge=5330):
    # nobody stands past the edge of the measured ground: a block that would is pushed straight back in
    c,s=math.cos(b),math.sin(b)
    for q in track:
        r,f_,h,w,d,b0,b1=q[1:8];a=math.radians(h);P=[]
        for x in(-1,-.5,0,.5,1):
            for y in(0,1):
                yy=-y*d+(1-x*x)*(b0+(b1-b0)*y);R=r+x*w/2*math.cos(a)+yy*math.sin(a);F=f_-x*w/2*math.sin(a)+yy*math.cos(a);P.append((R*c+F*s,-R*s+F*c))
        go=[max(0,-edge-min(p[k] for p in P))-max(0,max(p[k] for p in P)-edge) for k in(0,1)]
        if go[0] or go[1]:q[1]=round(r+go[0]*c-go[1]*s,1);q[2]=round(f_+go[0]*s+go[1]*c,1)
def sail(id,B,u):
    # a ship whose straight way would cross land goes round it by water
    import base64,heapq
    T=json.load(open(f'battles/{id}-terrain.json'));n=T['size'];H=np.frombuffer(base64.b64decode(T['heights']),'<i2').reshape(n,n)/10;b=math.radians(B['frame']['bearing']);wl=B['land'].get('water');R=B.get('river')
    W=np.zeros((n,n),bool) if wl is None else H<=wl
    g=(np.arange(n)-(n-1)/2)*50;E,O=np.meshgrid(g,-g)
    if R:
        c,s_=math.cos(b),math.sin(b);P=[(r*c+f_*s_,-r*s_+f_*c) for r,f_ in R['line']]
        for p,q in zip(P,P[1:]):
            vx,vy=q[0]-p[0],q[1]-p[1];t=np.clip(((E-p[0])*vx+(O-p[1])*vy)/(vx*vx+vy*vy or 1),0,1);W|=np.hypot(E-p[0]-vx*t,O-p[1]-vy*t)<max(R['width']/2,40)
    if not W.any():return
    near=np.zeros((n,n))
    M=~W
    for d in(1,2,3):
        Q=M.copy()
        for i in range(-d,d+1):
            for j in range(-d,d+1):Q|=np.roll(np.roll(M,i,0),j,1)
        near+=Q
    ij=lambda r,f_:(int(np.clip(round((n-1)/2-(f_*math.cos(b)-r*math.sin(b))/50),0,n-1)),int(np.clip(round((n-1)/2+(f_*math.sin(b)+r*math.cos(b))/50),0,n-1)))
    def rf(i,j):e=(j-(n-1)/2)*50;o=((n-1)/2-i)*50;return e*math.cos(b)-o*math.sin(b),e*math.sin(b)+o*math.cos(b)
    dry=lambda p,q:any(M[ij(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t)] for t in np.linspace(0,1,max(2,int(math.dist(p,q)/25))))
    mn=lambda s:int(s[:2])*60+int(s[3:]);K=u['track'];out=[K[0]]
    for p,q in zip(K,K[1:]):
        A,Z=p[1:3],q[1:3]
        if math.dist(A,Z)>60 and not M[ij(*A)] and not M[ij(*Z)] and dry(A,Z) and mn(q[0])-mn(p[0])>3:
            a,z=ij(*A),ij(*Z);best={a:0};came={};h=[(0,a)]
            while h:
                d,x=heapq.heappop(h)
                if x==z:break
                if d>best[x]:continue
                for di in(-1,0,1):
                    for dj in(-1,0,1):
                        y=(x[0]+di,x[1]+dj)
                        if (di or dj) and 0<=y[0]<n and 0<=y[1]<n and W[y]:
                            c=d+math.hypot(di,dj)*(1+.6*near[y])
                            if c<best.get(y,1e9):best[y]=c;came[y]=x;heapq.heappush(h,(c,y))
            if z in came:
                w=[z]
                while w[-1]!=a:w.append(came[w[-1]])
                w=[tuple(A)]+[rf(*x) for x in w[::-1][1:-1]]+[tuple(Z)];k=[w[0]];i=0
                while i<len(w)-1:
                    j=len(w)-1
                    while j>i+1 and dry(w[i],w[j]):j-=1
                    k.append(w[j]);i=j
                L=sum(math.dist(x,y) for x,y in zip(k,k[1:]));t0,t1=mn(p[0]),mn(q[0]);l=0;last=t0
                for x,y in zip(k,k[1:-1]):
                    l+=math.dist(x,y);v=l/L;t=round(t0+(t1-t0)*v)
                    if t<=last or t>=t1:continue
                    last=t;dh=(q[3]-p[3]+540)%360-180;out.append([hm(t),round(y[0],1),round(y[1],1),round(p[3]+dh*v,1)]+[round(p[m]+(q[m]-p[m])*v,4) for m in range(4,10)])
                print('sail',id,u['id'],p[0],len(k)-2,'turns')
        out.append(q)
    u['track']=out
def settle(id,B,u,want,far=1000):
    least=.04
    if want=='sea':want='wet';least=.15
    # the places where a unit waits go to the nearest spot that is dry (or, for ships, all water)
    import base64
    T=json.load(open(f'battles/{id}-terrain.json'));n=T['size'];H=np.frombuffer(base64.b64decode(T['heights']),'<i2').reshape(n,n)/10;b=math.radians(B['frame']['bearing']);wl=B['land'].get('water');R=B.get('river');X,Y=np.meshgrid(np.linspace(-1,1,9),np.linspace(0,1,5));X=X.ravel();Y=Y.ravel()
    def bad(r0,f0,h,w,d):
        a=math.radians(h);x=X*w/2;y=-Y*d;r=r0+x*math.cos(a)+y*math.sin(a);f_=f0-x*math.sin(a)+y*math.cos(a);e=f_*math.sin(b)+r*math.cos(b);o=f_*math.cos(b)-r*math.sin(b);I=np.round((5500-o)/50).astype(int);J=np.round((e+5500)/50).astype(int)
        if want=='dry' and (min(I.min(),J.min())<2 or max(I.max(),J.max())>218):return 1
        z=np.zeros(len(r),bool) if wl is None else H[np.clip(I,0,220),np.clip(J,0,220)]<=wl
        if R:
            for p,q in zip(R['line'],R['line'][1:]):
                vx,vy=q[0]-p[0],q[1]-p[1];t=np.clip(((r-p[0])*vx+(f_-p[1])*vy)/(vx*vx+vy*vy or 1),0,1);z=z|(np.hypot(r-p[0]-vx*t,f_-p[1]-vy*t)<R['width']/2+5)
        return z.mean() if want=='dry' else 1-z.mean()
    K=u['track'];done={}
    for i,q in enumerate(K):
        still=any(math.hypot(K[j][1]-q[1],K[j][2]-q[2])<30 for j in(i-1,i+1) if 0<=j<len(K))
        k=tuple(q[1:6])
        if k not in done:
            done[k]=None
            if still and bad(*k)>least:
                best=None
                for z in(1,.7,.5,.35):
                    for dr in range(-far,far+1,25):
                        for df in range(-far,far+1,25):
                            m=math.hypot(dr,df)
                            if m<=far and (best is None or m<best[0]) and bad(k[0]+dr,k[1]+df,k[2],k[3]*z,k[4]*z)<=.03:best=(m,round(k[0]+dr,1),round(k[1]+df,1),k[2],round(k[3]*z,1),round(k[4]*z,1))
                    if best and best[0]<=(240 if z==1 else 420):break
                print('settle',id,u['id'],q[0],k,'->',best);done[k]=best and best[1:]
        if done[k]:q[1:6]=done[k]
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
def edge(E,N_,poly,b):
    # distance of every grid point from the outline
    c,s=math.cos(b),math.sin(b);P=[(r*c+f_*s,-r*s+f_*c) for r,f_ in poly];d=np.full(E.shape,1e9)
    for (x1,y1),(x2,y2) in zip(P,P[1:]+P[:1]):
        vx,vy=x2-x1,y2-y1;t=np.clip(((E-x1)*vx+(N_-y1)*vy)/(vx*vx+vy*vy or 1),0,1);d=np.minimum(d,np.hypot(E-x1-vx*t,N_-y1-vy*t))
    return d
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
    g=(np.arange(n)-(n-1)/2)*T['spacing'];E,O=np.meshgrid(g,-g);G=H.copy();wide=R['width']/2+75;D=np.full(G.shape,1e9)
    for (p,a),(q,z) in zip(zip(line,v),zip(line[1:],v[1:])):
        for t in np.linspace(0,1,7):
            r,f_=p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t;d=np.hypot(E-(r*c+f_*s),O-(-r*s+f_*c));m=d<wide;D=np.minimum(D,(a+(z-a)*t)+(np.maximum(d-wide,0)+20)*BANK/(R.get('exag') or 1));G[m]=np.where(G[m]>0,np.maximum(np.minimum(G[m],a+(z-a)*t),.5),G[m])
    G=np.minimum(G,np.maximum(D,.5))
    T['heights']=base64.b64encode(np.round(G*10).astype('<i2').tobytes()).decode();json.dump(T,open(f'battles/{id}-terrain.json','w'),indent=0)
    return line
BANK=.9 # steepest bank beside water, as drawn
def filled(A):
    # holes in the elevation data (zero in the middle of high ground) take the heights from their left and right
    m=float(np.median(A));bad=A<m*.2
    if m<300 or not bad.any() or bad.mean()>.2:return A
    x=np.arange(A.shape[1])
    for i in np.nonzero(bad.any(1))[0]:
        k=~bad[i]
        if k.sum()>1:A[i]=np.interp(x,x[k],A[i][k])
    return A
def ter(out,lat,lon,N,S,K,z,lake,spec):
    d=(N-1)/2*S*K*1.04;dl=d/111132;do=d/(111320*math.cos(math.radians(lat)))
    A,x0,y0,n,_=grab(z,min(84,lat+dl),lon-do,lat-dl,lon+do);A=smooth(filled(A.astype(float)),2)
    mpp=40075016.7/n/256*math.cos(math.radians(lat));cx,cy=f(lat,lon,n);cx=(cx-x0)*256;cy=(cy-y0)*256
    g=np.arange(N)-(N-1)/2;X=np.clip(cx+g*S*K/mpp,0,A.shape[1]-2);Y=np.clip(cy+g*S*K/mpp,0,A.shape[0]-2)[:,None];a=X.astype(int);b=Y.astype(int);u=X-a;v=Y-b
    H=(A[b,a]*(1-u)+A[b,a+1]*u)*(1-v)+(A[b+1,a]*(1-u)+A[b+1,a+1]*u)*v
    if lake is not None:H=H-lake;w=H<=.3;H=np.where(w,0,np.maximum(H/K**.5,.8));base=lake
    else:base=float(np.percentile(H,2))-1;H=np.maximum((H-base)/K**.5,.5)
    if lake is not None:ponds(H)
    for r,f_,R in spec['calm']: # a false spike in the elevation data takes the height of the ground round it
        b_=math.radians(spec.get('bearing',0));E,O=np.meshgrid(g*S,-g*S);d=np.hypot(E-(r*math.cos(b_)+f_*math.sin(b_)),O-(-r*math.sin(b_)+f_*math.cos(b_)));H=np.where(d<R,np.median(H[(d>=R)&(d<R+90)]),H)
    for r,f_,R,h in spec['mound']:
        b_=math.radians(spec.get('bearing',0));E,O=np.meshgrid(g*S,-g*S);d=np.hypot(E-(r*math.cos(b_)+f_*math.sin(b_)),O-(-r*math.sin(b_)+f_*math.cos(b_)));H=H+np.where(d<R,h*(1+np.cos(math.pi*np.minimum(d/R,1)))/2,0)
    if spec['flood'] or spec['island'] or spec['level_ground']:
        E,O=np.meshgrid(g*S,-g*S);b_=math.radians(spec.get('bearing',0))
        for p in spec['flood']:
            # the shore slopes gently for 100 m on both sides of the outline; a sharp step would follow the 50 m grid like a staircase
            M=inside(E,O,p,b_);d=edge(E,O,p,b_);H=np.where(M,-np.minimum(d*.03,3),np.where(d<100,np.minimum(np.maximum(H,0),.2+d*.06),np.minimum(np.maximum(H,0),6.2+(d-100)*BANK/spec['exag'])))
        for p in spec['level_ground']: # a lake on high ground lies flat at its own height
            M=inside(E,O,p,b_);d=edge(E,O,p,b_);v=float(np.median(H[M]));H=np.where(M,v,np.where(d<100,np.clip(H,v-2,v+1+d*.12),np.minimum(H,v+13+(d-100)*BANK/spec['exag'])))
        for p in spec['island']:M=inside(E,O,p,b_);H=np.where(M,np.maximum(H,2.2),H)
    H=np.minimum(H,3200);q=np.round(H*10).astype('<i2')
    json.dump({"about":"Heights in decimetres above the base, divided by the square root of the scale, little-endian int16, base64. Rows run north to south, columns west to east.","origin":[lat,lon],"base":round(base,1),"scale":K,"size":N,"spacing":S,"heights":base64.b64encode(q.tobytes()).decode()},open(out,'w'),indent=0)
if __name__=='__main__':
    os.makedirs('meta',exist_ok=True)
    for id in [a for a in sys.argv[1:] if a[0]!='-']:build(id,'--noground' not in sys.argv)
