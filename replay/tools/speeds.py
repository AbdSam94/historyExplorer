# usage: python3 speeds.py battles/<id>.json  Lists moves too fast for the stride to keep up (metres per playback second).
import json,math,sys
B=json.load(open(sys.argv[1]))
m=lambda s:int(s[:2])*60+int(s[3:])
def sec(t):
    a=0
    for p in B['phases']:
        s,e=m(p['start']),m(p['end'])
        if t<=e:return a+(t-s)/(e-s)*p['play']
        a+=p['play']
    return a
for u in B['units']:
    o=[]
    for a,b in zip(u['track'],u['track'][1:]):
        d=math.hypot(a[1]-b[1],a[2]-b[2]);dt=sec(m(b[0]))-sec(m(a[0]))
        if d/dt>(100 if u['kind'] in('horse','elephant') else 70):o.append(f"{a[0]}-{b[0]}:{d/dt:.0f}")
    if o:print(u['id'],' '.join(o))
print('seconds of playback:',sum(p['play'] for p in B['phases']))
