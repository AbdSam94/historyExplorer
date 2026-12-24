# check.py lang k n seconds : transcribes recorded lines, saves letter error share in asr/<lang>-<hash>.json
import json,sys,os,re,time,unicodedata,librosa
os.environ['HF_HUB_DISABLE_XET']='1'
from rec_key import key
from norm import *
from faster_whisper import WhisperModel
def n(x,l):
  x=re.sub('[\u064b-\u0652\u0640]','',x.replace('I','ı').replace('İ','i')).lower();x=ntr(x.replace(' %','')).lower() if l=='tr' else nar(re.sub(r'%','',x))[0]
  x=unicodedata.normalize('NFKD',x).replace('ı','i') if l=='tr' else re.sub('[أإآ]','ا',x).replace('ى','ي').replace('ة','ه').replace('ئ','ي').replace('ؤ','و')
  x=re.sub(r"[^\w]",'',x);return re.sub('(ون|ين)','ين',x) if l=='ar' else x
def ed(a,b):
  d=list(range(len(b)+1))
  for i,x in enumerate(a,1):
    p,d[0]=d[0],i
    for j,y in enumerate(b,1):p,d[j]=d[j],min(d[j]+1,d[j-1]+1,p+(x!=y))
  return d[-1]
if __name__=='__main__':
  l,k,N,lim=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]);t0=time.time();os.makedirs('asr',exist_ok=True)
  O=json.load(open('spoken.json'));m=WhisperModel(os.environ.get('M','large-v3-turbo'),compute_type='int8',cpu_threads=int(os.environ.get('TH','1')),num_workers=1);c=d=0
  for q,x in enumerate(x for i in O for x in O[i][l]):
    f=key(l,x);o='asr/'+l+'-'+os.path.basename(f)[:-4]+'.json'
    if q%N!=k or not os.path.exists(f) or os.path.exists(o):continue
    if time.time()-t0>lim:break
    w=librosa.load(f,sr=16000)[0];t=' '.join(s.text for s in m.transcribe(w,language=l,beam_size=1,condition_on_previous_text=False)[0]);a,b=n(x,l),n(t,l);json.dump({'e':ed(a,b)/len(a),'text':x,'heard':t,'sec':len(w)/16000},open(o,'w'),ensure_ascii=False);c+=1;d+=len(w)/16000
  print(l,k,c,'lines',round(d),'s audio in',round(time.time()-t0))
