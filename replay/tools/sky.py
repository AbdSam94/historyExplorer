"""Weather and light of a battle from sky.txt. add(battle, date) fills battle['sky'] and battle['month'].
sky.txt: id | PHASE[.fraction] weather/ground[/light] + or ~ note ; ...   (+ recorded in a source, ~ assumed)
         PHASE[.fraction] =light note   sets only the light (night, dawn, day, dusk; =clock lets the sun follow the clock again)"""
import re
MONTHS='January February March April May June July August September October November December'.split()
def table(path='sky.txt'):
    return {l.split('|',1)[0].strip():l.split('|',1)[1].strip() for l in open(path) if l.strip() and l[0]!='#'}
def month(date):
    m=re.search('|'.join(MONTHS),date)
    return MONTHS.index(m[0])+1 if m else 1 if 'Winter' in date else 7 if 'Summer' in date else 10 if 'Autumn' in date else None
def add(B,date,T=None):
    mn=lambda x:int(x[:2])*60+int(x[3:]);hm=lambda t:f'{int(t)//60:02}:{int(t)%60:02}'
    out=[];days=B.get('clock')=='days';lit=None
    for e in (T or table())[B['id']].split(' ; '):
        m=re.match(r'(\d+)(\.\d+)? (?:(clear|cloud|haze|fog|rain|storm|snow|dust)/(dry|wet|mud|snow|ice)(?:/(night|dawn|day|dusk))? ([+~])|=(night|dawn|day|dusk|clock)) ?(.*)$',e.strip());assert m,(B['id'],e)
        p=B['phases'][int(m[1])-1];a=mn(p['start']);x={'at':hm(a+float(m[2] or 0)*(mn(p['end'])-a))}
        light=m[5] or m[7]
        if light and light!=lit:x['light']=lit=light
        if m[3]:x.update(weather=m[3],ground=m[4],sure='attested' if m[6]=='+' else 'assumed')
        if m[8]:x['note']=m[8].strip()
        out.append(x)
    assert all(a['at']<b['at'] for a,b in zip(out,out[1:])),(B['id'],out)
    if days and 'light' not in out[0]:out[0]['light']='day'
    B['sky']=out;k=month(date)
    if k:B['month']=k
    return B
