# rec.py part parts seconds : records every line of spoken.json that has no recording yet. One file per text, so a changed line is recorded anew.
import json,sys,os,time,hashlib,re,numpy as np,soundfile as sf
os.environ['OMP_NUM_THREADS']='1'
from supertonic import TTS
k,n,lim=map(int,sys.argv[1:4]);O=json.load(open('spoken.json'));t0=time.time()
key=lambda l,x:f"rec/{l}/{hashlib.md5(x.encode()).hexdigest()[:16]}.wav"
if __name__=='__main__':
    for l in('ar','tr'):os.makedirs('rec/'+l,exist_ok=True)
    jobs=[(l,x) for i in O for l in('tr','ar') for x in O[i][l]];jobs=[j for q,j in enumerate(jobs) if not os.path.exists(key(*j))][k::n]
    t=TTS(model_dir='m',auto_download=False,intra_op_num_threads=1,inter_op_num_threads=1);st=t.get_voice_style('M5');d=c=0
    for l,x in jobs:
        if os.path.exists(key(l,x)):continue
        if time.time()-t0>lim:break
        try:w=np.squeeze(t.synthesize(x,voice_style=st,lang=l,total_steps=8,speed=1.0)[0])
        except Exception as e:print('FAILED',l,x[:60],e,flush=True);continue
        p=key(l,x);sf.write(p+'.part',w,t.sample_rate,format='WAV',subtype='PCM_16');os.rename(p+'.part',p);d+=len(w)/t.sample_rate;c+=1
    print(k,'did',c,'of',len(jobs),'audio s',round(d),'in',round(time.time()-t0),flush=True)
