# snd.py k n seconds : turns the saved speech tokens in at/ into va/<name>.wav; run n of them side by side, one thread each
import sys,os,glob,time,torch,numpy as np,soundfile as sf
k,N,lim=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3]);torch.set_num_threads(int(os.environ.get('T','1')))
from chatterbox.mtl_tts import ChatterboxMultilingualTTS as C
import json;TX={j['name']:len(j['text']) for j in map(json.loads,open(os.environ.get('J','arjobs')))}
A=os.environ.get('A','at');O=os.environ.get('O','va');os.makedirs(O,exist_ok=True)
m=C.from_local('m/cb3','cpu');m.prepare_conditionals('out/ar-vox-0.wav',exaggeration=.4);m.t3=None;import gc;gc.collect();G=m.s3gen;t0=time.time();tot=n=0;AC=os.environ.get('AC','1')=='1'
while time.time()-t0<lim:
    F=[f for f in sorted(glob.glob(A+'/*[0-9a-f].npy')) if int(os.path.basename(f)[:8],16)%N==k and not os.path.exists(f"{O}/{os.path.basename(f)[:-4]}.wav")]
    if not F:
        if os.environ.get('WAIT'):time.sleep(20);continue
        break
    for f in F:
        if time.time()-t0>lim:break
        name=os.path.basename(f)[:-4];z=torch.from_numpy(np.load(f).astype(np.int64));t=time.time()
        with torch.inference_mode():
            with torch.autocast('cpu',torch.bfloat16,enabled=AC):mel=G.flow_inference(z,ref_dict=m.conds.gen,finalize=True,n_cfm_timesteps=10)
            tb=time.time();w,_=G.hift_inference(mel.float(),None);w[:,:len(G.trim_fade)]*=G.trim_fade
        w=w.squeeze(0).float().numpy();a=len(w)/m.sr
        e=np.sqrt(np.convolve(w**2,np.ones(1200)/1200,'same')[::240]);L=np.where(e>0.01)[0]
        if len(L):w=w[max(0,L[0]*240-1200):L[-1]*240+4800];g=np.diff(L).max()/100;r=len(w)/m.sr/TX[name]
        if not len(L) or g>1.3 or not .035<r<.092:print('BAD',name,round(float(g),1),round(r,3),flush=True);os.rename(f,f[:-4]+'.bad');continue
        w=m.watermarker.apply_watermark(w,sample_rate=m.sr);sf.write(f'{O}/{name}.tmp.wav',w,m.sr);os.replace(f'{O}/{name}.tmp.wav',f'{O}/{name}.wav');tot+=a;n+=1
        print(k,n,'flow',round(tb-t,1),'sound',round(time.time()-tb,1),'for',round(a,1),'ratio so far',round((time.time()-t0)/tot,2),flush=True)
