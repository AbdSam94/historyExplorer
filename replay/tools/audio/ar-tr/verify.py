import json,subprocess
from concurrent.futures import ThreadPoolExecutor
P='../../../';O=json.load(open('spoken.json'))
def v(i):
    J=json.load(open(P+f'battles/{i}-voice.json'));n=len(json.load(open(P+f'battles/{i}.json'))['phases']);S=json.load(open(P+f'audio/scripts/{i}-voice.json'))['lines'];r=[]
    if J['lines']!=S or len(S)!=n:r.append('en lines')
    for l,a in(('en',J['at']),('ar',J.get('ar',{}).get('at',[])),('tr',J.get('tr',{}).get('at',[]))):
        if len(a)!=n:r.append(l+' count');continue
        if l!='en' and J[l]['lines']!=O[i][l]:r.append(l+' old text')
        d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',P+(f'audio/{i}.mp3' if l=='en' else f'audio/{l}/{i}.webm')],capture_output=True,text=True).stdout or 0)
        if abs(d-(a[-1][0]+a[-1][1]+.8))>.15:r.append(f'{l} length {d} {a[-1]}')
    return i,r
with ThreadPoolExecutor(8) as e:R=list(e.map(v,O))
print(len(R),'bad',[r for r in R if r[1]])
