# Builds data/events.json from events.txt and event_routes.txt, and checks them.
# events.txt: id|layer|name|year|date|lat|lon|place|who|what|why|Wikipedia page|note on the pin
# Everything before 4000 BC shares century -99, shown as one bar.
# events_checked.txt: ids whose date was compared with a source. The rest say so on the page.
import collections,json,os,re
here=os.path.dirname(os.path.abspath(__file__));at=lambda f:os.path.join(here,f)
LAYERS=('explore','invent','science','build','art','turn','harm')
lines=lambda f:[l.rstrip('\n') for l in open(at(f),encoding='utf-8') if l.strip()]
routes={};cur=None
for l in lines('event_routes.txt'):
    if l.startswith('# '):continue
    if l[0]=='#':cur=routes[l[1:]]=[];continue
    p=l.split(';');cur.append([float(p[0]),float(p[1])]+p[2:3])
checked=set(lines('events_checked.txt'));E=[]
for l in lines('events.txt'):
    r=l.split('|');assert len(r)==13,(len(r),l)
    y,lat,lon=int(r[3]),float(r[5]),float(r[6])
    assert re.fullmatch('[a-z0-9-]+',r[0]) and r[1] in LAYERS and y and -57<lat<76 and -180<lon<180,l
    e=dict(id=r[0],layer=r[1],name=r[2],year=y,century=-99 if y<-4000 else -((-y-1)//100+1) if y<0 else (y-1)//100+1,date=r[4],lat=lat,lon=lon,place=r[7],who=r[8],what=r[9],why=r[10],source='https://en.wikipedia.org/wiki/'+r[11].replace("'",'%27'),note=r[12] or None,checked=r[0] in checked)
    if r[0] in routes:
        e['route']=routes.pop(r[0])
        for a,b in zip(e['route'],e['route'][1:]):assert abs(a[1]-b[1])<90,(r[0],a,b)
    E.append(e)
ids={e['id'] for e in E};taken={b['id'] for b in json.load(open(at('../data/battles.json'),encoding='utf-8'))}
assert len(ids)==len(E) and not routes and checked<=ids and not ids&taken,(routes.keys(),checked-ids,ids&taken)
E.sort(key=lambda e:e['year'])
open(at('../data/events.json'),'w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(e,ensure_ascii=False) for e in E)+'\n]\n')
print(len(E),'events',dict(collections.Counter(e['layer'] for e in E)),len(checked),'dates checked')
