# Builds data/events.json from events.txt and event_routes.txt, and checks them.
# events.txt: id|layer|name|year|date|lat|lon|place|who|what|why|Wikipedia page|note on the pin
# Everything before 4000 BC shares century -99, shown as one bar.
# events_checked.txt: ids whose date was compared with a source. The rest say so on the page.
# event_refs.txt: id|book, text or video|title|author or site|address, where B:<n> is a goodreads.com book page and Y:<id> a youtube.com video.
# Add a line there only after a search result or a catalogue has shown that address with that title.
import collections,json,os,re,urllib.parse
here=os.path.dirname(os.path.abspath(__file__));at=lambda f:os.path.join(here,f)
LAYERS=('explore','invent','science','build','art','turn','harm')
lines=lambda f:[l.rstrip('\n') for l in open(at(f),encoding='utf-8') if l.strip()]
routes={};cur=None
for l in lines('event_routes.txt'):
    if l.startswith('# '):continue
    if l[0]=='#':cur=routes[l[1:]]=[];continue
    p=l.split(';');cur.append([float(p[0]),float(p[1])]+p[2:3])
refs=collections.defaultdict(list)
for l in lines('event_refs.txt'):
    if l[0]=='#':continue
    i,kind,title,by,u=l.split('|')
    u=u.replace('B:','https://www.goodreads.com/book/show/',1) if u[:2]=='B:' else u.replace('Y:','https://www.youtube.com/watch?v=',1) if u[:2]=='Y:' else u
    assert kind in('book','text','video') and title and by and re.fullmatch(r'https://[^\s|]+',u) and u not in [r['url'] for r in refs[i]],l
    refs[i].append(dict(kind=kind,title=title,by=by,url=u))
# Wikipedia pages in English, Arabic and Turkish, by the page name used in events.txt.
# EXTRA holds pages that file lacks, found in the same dataset.
wiki=json.load(open(at('wiki_pages.json'),encoding='utf-8'))
EXTRA={'Lucy (hominid)':dict(ar='لوسي (مستحاثة)',tr='Lucy (fosil)'),'Nucleic acid double helix':dict(ar='لولب الحمض النووي المزدوج')}
wikiat=lambda lang,name:f'https://{lang}.wikipedia.org/wiki/'+urllib.parse.quote(name.replace(' ','_'),safe='/:(),')
for t,o in EXTRA.items():wiki.setdefault(t,{k:wikiat(k,v) for k,v in dict(en=t,**o).items()})
checked=set(lines('events_checked.txt'));E=[]
for l in lines('events.txt'):
    r=l.split('|');assert len(r)==13,(len(r),l)
    y,lat,lon=int(r[3]),float(r[5]),float(r[6])
    assert re.fullmatch('[a-z0-9-]+',r[0]) and r[1] in LAYERS and y and -57<lat<76 and -180<lon<180,l
    e=dict(id=r[0],layer=r[1],name=r[2],year=y,century=-99 if y<-4000 else -((-y-1)//100+1) if y<0 else (y-1)//100+1,date=r[4],lat=lat,lon=lon,place=r[7],who=r[8],what=r[9],why=r[10],source=wiki[r[11].replace('_',' ')]['en'],note=r[12] or None,checked=r[0] in checked)
    if r[0] in routes:
        e['route']=routes.pop(r[0])
        for a,b in zip(e['route'],e['route'][1:]):assert abs(a[1]-b[1])<90,(r[0],a,b)
    e['wiki']=wiki[r[11].replace('_',' ')]
    if r[0] in refs:e['refs']=refs[r[0]]
    E.append(e)
ids={e['id'] for e in E};taken={b['id'] for b in json.load(open(at('../data/battles.json'),encoding='utf-8'))}
assert len(ids)==len(E) and not routes and checked<=ids and refs.keys()<=ids and not ids&taken,(routes.keys(),checked-ids,refs.keys()-ids,ids&taken)
E.sort(key=lambda e:e['year'])
open(at('../data/events.json'),'w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(e,ensure_ascii=False) for e in E)+'\n]\n')
print(len(E),'events',dict(collections.Counter(e['layer'] for e in E)),len(checked),'dates checked',sum('refs' in e for e in E),'with references')
