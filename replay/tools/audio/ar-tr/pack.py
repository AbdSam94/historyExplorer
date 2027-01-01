# pack.py [ids] : joins recorded lines into audio/<ar|tr>/<id>.webm (Opus 20 kbit/s) and adds ar and tr blocks to battles/<id>-voice.json
import json,sys,os,subprocess,hashlib,numpy as np
from concurrent.futures import ThreadPoolExecutor
P=os.environ.get('P','../../..');OUT=os.environ.get('OUT',P);SR,GAP=24000,.8;O=json.load(open('spoken.json'))
V={'ar':'صوت حاسوبي (Chatterbox)','tr':'Bilgisayar sesi (VoxCPM2)'}
key=lambda l,x:f"rec/{l}/{hashlib.md5(x.encode()).hexdigest()[:16]}.wav"
def line(f):
  import soundfile as sf                                            # trim silence here: ffmpeg's areverse can hang after loudnorm
  w,sr=sf.read(f,dtype='float32');k=np.where(np.abs(w)>.004)[0];w=w[max(0,k[0]-int(.03*sr)):k[-1]+int(.12*sr)].copy();z=int(.015*sr);w[-z:]*=np.linspace(1,0,z,dtype=np.float32)
  r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','loudnorm=I=-16:TP=-1.5','-ac','1','-ar',str(SR),'-f','s16le','-'],input=w.tobytes(),capture_output=True,check=True,timeout=60);return np.frombuffer(r.stdout,np.int16)
def join(b):
  f=f'{P}/battles/{b}-voice.json';J=json.load(open(f));n=len(json.load(open(f'{P}/battles/{b}.json'))['phases'])
  for l in('ar','tr'):
    L=O[b][l];assert len(L)==n,b
    if not all(os.path.exists(key(l,x)) for x in L):return b,'not recorded',l
    q=np.zeros(int(SR*GAP),np.int16);parts=[q];at=[];pos=len(q)
    for x in L:a=line(key(l,x));at.append([round(pos/SR,2),round(len(a)/SR,2)]);parts+=[a,q];pos+=len(a)+len(q)
    os.makedirs(f'{OUT}/audio/{l}',exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libopus','-b:a','20k','-application','voip',f'{OUT}/audio/{l}/{b}.webm'],input=np.concatenate(parts).tobytes(),check=True)
    J[l]={'voice':V[l],'at':at,'lines':L}
  os.makedirs(f'{OUT}/battles',exist_ok=True);json.dump(J,open(f'{OUT}/battles/{b}-voice.json','w'),indent=1,ensure_ascii=False);return b,'ok'
if __name__=='__main__':
  with ThreadPoolExecutor(4) as e:
    R=list(e.map(join,sys.argv[1:] or list(O)));print(sum(r[1]=='ok' for r in R),'ok',[r for r in R if r[1]!='ok'][:8])
