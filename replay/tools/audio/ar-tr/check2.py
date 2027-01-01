# check2.py lang k n : like check.py, but puts two short lines in one 30 s window (twice as fast)
import sys,json,os,glob,librosa,numpy as np,soundfile as sf
from check import *
l,k,N=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);O=json.load(open('spoken.json'));X=sorted({x for i in O for x in O[i][l]})
o=lambda x:'asr/'+l+'-'+os.path.basename(key(l,x))[:-4]+'.json'
X=[x for x in X if not os.path.exists(o(x))];X=X[k::N];D={x:sf.info(key(l,x)).duration for x in X};X.sort(key=D.get);P=[]
while X:
  a=X.pop();c=[x for x in X if D[x]+D[a]<28.2];P.append([a]+([X.pop(X.index(c[-1]))] if c else []))
m=WhisperModel('large-v3-turbo',compute_type='int8',cpu_threads=int(os.environ.get('TH','2')));print(l,len(P),flush=True)
for g in P:
  w=np.concatenate([np.concatenate([librosa.load(key(l,x),sr=16000)[0],np.zeros(11000,np.float32)]) for x in g])
  t=' '.join(s.text for s in m.transcribe(w,language=l,beam_size=1,condition_on_previous_text=False)[0]);x=' '.join(g);a,b=n(x,l),n(t,l);e=ed(a,b)/len(a)
  for y in g:json.dump({'e':e,'text':x,'heard':t,'sec':len(w)/16000,'pair':len(g)},open(o(y),'w'),ensure_ascii=False)
print('end',l,k)
