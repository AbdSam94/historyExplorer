# Builds data/battles.json and data/wars.json from battles.txt and wars.txt, and checks that every link holds.
import json,os,re,collections
here=os.path.dirname(os.path.abspath(__file__));out=os.path.join(here,'..','data')
rows=lambda f:[l.rstrip('\n').split('|') for l in open(os.path.join(here,f),encoding='utf-8') if l.strip()]
wars=[]
for r in rows('wars.txt'):
    assert len(r)==6,r
    wars.append(dict(id=r[0],name=r[1],start=int(r[2]),end=int(r[3]),group=r[4] or None,about=r[5]))
W={w['id']:w for w in wars};assert len(W)==len(wars)
B=[]
for r in rows('battles.txt'):
    assert len(r)==16,(len(r),r)
    y=int(r[2]);w=W[r[8]];lat,lon=float(r[5]),float(r[6])
    assert -60<lat<75 and -180<lon<180 and re.fullmatch('[a-z0-9-]+',r[0]) and y!=0
    if not w['start']<=y<=w['end']:print('outside war years:',r[0],y,w['name'],w['start'],w['end'])
    c=-((-y-1)//100+1) if y<0 else (y-1)//100+1
    B.append(dict(id=r[0],name=r[1],year=y,century=c,date=r[3],country=r[4],lat=lat,lon=lon,placeNote=r[7] or None,war=r[8],result=r[9],sideA=r[10],sideB=r[11],strength=r[12],what=r[13],why=r[14],source='https://en.wikipedia.org/wiki/'+r[15],core=True,checked=True))
S={r[0]:r for r in rows('sides.txt')};alias=set()
# more_battles.txt: battles beyond the original 100. checked.txt: ids whose numbers for both sides were compared with a source.
# checked_entries.txt: ids from more_battles.txt whose date, place and result were compared too.
def ids(f):return {l.strip() for l in open(os.path.join(here,f)) if l.strip()} if os.path.exists(os.path.join(here,f)) else set()
numbers,entries=ids('checked.txt'),ids('checked_entries.txt')
for r in rows('more_battles.txt'):
    assert len(r)==22,(len(r),r[0]);y=int(r[2]);w=W[r[8]];assert w['start']<=y<=w['end'],r[0]
    if r[21]:alias.add((r[8],r[21]))
    S[r[0]]=[r[0]]+r[15:21]
    B.append(dict(id=r[0],name=r[1],year=y,century=-((-y-1)//100+1) if y<0 else (y-1)//100+1,date=r[3],country=r[4],lat=float(r[5]),lon=float(r[6]),placeNote=r[7] or None,war=r[8],result=r[9],sideA=r[10],sideB=r[11],what=r[12],why=r[13],source='https://en.wikipedia.org/wiki/'+r[14],core=False,checked=r[0] in entries))
for b in B:
    s=S[b['id']];b.pop('strength',None)
    b['a']=dict(name=s[1],led=b.pop('sideA'),force=s[3],losses=s[5]);b['b']=dict(name=s[2],led=b.pop('sideB'),force=s[4],losses=s[6]);b['numbersChecked']=b['id'] in numbers
assert len({b['id'] for b in B})==len(B)
B.sort(key=lambda b:b['year'])
unused=set(W)-{b['war'] for b in B};assert not unused,unused
for n,d in(('battles',B),('wars',wars)):
    open(os.path.join(out,n+'.json'),'w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in d)+'\n]\n')
print(len(B),'battles',len(wars),'wars',sorted(collections.Counter(b['century'] for b in B).items()))

# engagements.txt: every other notable battle and siege of each war. The top 100 are merged in by the page through "war".
MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
FULL=dict(zip(MON,'January February March April May June July August September October November December'.split()))
E=[];cur=None
for l in open(os.path.join(here,'engagements.txt'),encoding='utf-8'):
    l=l.strip()
    if not l:continue
    if l[0]=='#':cur=W[l[1:]];continue
    n,d,la,lo,k=l.split(';')
    if (cur['id'],n) in alias:alias.discard((cur['id'],n));continue
    m=re.fullmatch(r'(?:(\w{3}) )?(\d+)( BC)?',d);assert m,l
    y=int(m[2])*(-1 if m[3] else 1);assert k in 'bsn' and -60<float(la)<75
    if not cur['start']<=y<=cur['end']:print('outside war years:',cur['name'],cur['start'],cur['end'],n,y)
    E.append(dict(war=cur['id'],name=n,year=y,month=MON.index(m[1])+1 if m[1] else None,date=(FULL[m[1]]+' ' if m[1] else '')+m[2]+(m[3] or ''),lat=float(la),lon=float(lo),kind={'b':'battle','s':'siege','n':'naval battle'}[k]))
open(os.path.join(out,'engagements.json'),'w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in E)+'\n]\n')
print(len(E),'more battles and sieges;','wars with only their top-100 battles:',[w for w in W if w not in {e['war'] for e in E}])
assert not alias,alias
