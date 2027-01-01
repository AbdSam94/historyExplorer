# re.py lang limit : hears doubtful lines again, each on its own, and compares the end of the line separately
import sys,json,glob,os,librosa
from check import *
from concurrent.futures import ThreadPoolExecutor
l,lim=sys.argv[1],float(sys.argv[2]);O=json.load(open('spoken.json'));X={os.path.basename(key(l,x))[:-4]:x for i in O for x in O[i][l]}
def tail(a,b):return min(ed(a[-14:],b[-k:]) for k in range(9,20))
C=[]
for h,x in X.items():
  r=json.load(open(f'asr/{l}-{h}.json'));a,b=n(x,l),n(r['heard'],l)
  inside=min(ed(a[-14:],b[i:i+14]) for i in range(max(1,len(b)-13)))
  if not r.get('single') and (r['e']>lim or inside>5):C.append(h)
if l=='ar':C+=[h for h in open('slow.txt').read().split() if h not in C and not json.load(open(f'asr/ar-{h}.json')).get('single')]
print(l,'again',len(C),flush=True);m=WhisperModel('large-v3-turbo',compute_type='int8',cpu_threads=2,num_workers=2)
def one(h):
  x=X[h];w=librosa.load(key(l,x),sr=16000)[0];S=[s for s in m.transcribe(w,language=l,beam_size=5,condition_on_previous_text=False,word_timestamps=True)[0]];t=' '.join(s.text for s in S);a,b=n(x,l),n(t,l)
  W=[q for s in S for q in s.words];g=max([q.start-p.end for p,q in zip(W,W[1:])] or [0])
  r={'e':ed(a,b)/len(a),'text':x,'heard':t,'sec':len(w)/16000,'single':1,'tail':tail(a,b),'gap':round(float(g),2)};json.dump(r,open(f'asr/{l}-{h}.json','w'),ensure_ascii=False);return h,r
with ThreadPoolExecutor(2) as E:
  for h,r in E.map(one,C):
    if r['e']>.08 or r['tail']>4:print(h,round(r['e'],2),r['tail'],r['gap'],'\n ',r['text'],'\n >',r['heard'],flush=True)
print('end again')
