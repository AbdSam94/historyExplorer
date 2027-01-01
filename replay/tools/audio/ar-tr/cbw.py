# cbb.py jobs outdir seconds : records many Arabic lines at once with Chatterbox multilingual v3. job: {"name","text"} (text with full vowel marks). Voice: REF
import sys,os,json,time,math,torch,numpy as np,soundfile as sf,logging
import torch.nn.functional as F
torch.set_num_threads(int(os.environ.get('T','4')));logging.disable(logging.WARNING)
from chatterbox.mtl_tts import ChatterboxMultilingualTTS as C,punc_norm
from chatterbox.models.s3tokenizer import drop_invalid_tokens
from chatterbox.models.t3.inference.alignment_stream_analyzer import AlignmentStreamAnalyzer as An
B=int(os.environ.get('B','16'));DT=torch.float32 if os.environ.get('F32') else torch.bfloat16;HEADS=[(12,15),(13,11),(9,2)];EX=float(os.environ.get('EX','0.4'));CW=0.5
def rot(x,c,s):
    h=x.size(-1)//2;return x*c+torch.cat((-x[...,h:],x[...,:h]),-1)*s
class LM:
    def __init__(s,t3):
        s.t=t3;s.m=t3.tfmr;c=s.m.config;s.H=c.num_attention_heads;s.K=c.num_key_value_heads;s.D=getattr(c,'head_dim',None) or c.hidden_size//s.H
        for l in s.m.layers:l.to(DT)
        s.m.norm.to(DT);s.L=s.m.layers
    def rope(s,pos):
        c,q=s.m.rotary_emb(torch.zeros(1,dtype=DT),pos);return c[:,None],q[:,None]
    def run(s,h,pe,mask,put,row):
        # returns hidden states and the watched attention rows
        w=[None]*3;n,T=h.shape[:2]
        for l,y in enumerate(s.L):
            A=y.self_attn;x=y.input_layernorm(h)
            q=rot(A.q_proj(x).view(n,T,s.H,s.D).transpose(1,2),*pe);k=rot(A.k_proj(x).view(n,T,s.K,s.D).transpose(1,2),*pe);v=A.v_proj(x).view(n,T,s.K,s.D).transpose(1,2)
            q,k,v=q.to(DT),k.to(DT),v.to(DT);k,v=put(l,k,v)
            for b,(a,hd) in enumerate(HEADS):
                if a==l:
                    qq=q[row,hd,-2:].float();kk=k[row,hd*s.K//s.H].float();sc=qq@kk.transpose(1,2)/math.sqrt(s.D);mm=mask[row,0,-2:]
                    w[b]=sc.masked_fill(~mm,-1e9).softmax(-1)
            o=F.scaled_dot_product_attention(q,k,v,attn_mask=mask,enable_gqa=s.K!=s.H)
            h=h+A.o_proj(o.transpose(1,2).reshape(n,T,-1));h=h+y.mlp(y.post_attention_layernorm(h))
        return s.m.norm(h),torch.stack(w).mean(0)
def analyser(S,eos):
    a=An.__new__(An);a.text_tokens_slice=(0,S);a.eos_idx=eos;a.alignment=torch.zeros(0,S);a.curr_frame_pos=0;a.text_position=0;a.started=False;a.started_at=None
    a.complete=False;a.completed_at=None;a.generated_tokens=[];return a
@torch.inference_mode()
def speech(m,lm,texts):
    t3=m.t3;hp=t3.hp;st=[];eos=hp.stop_speech_token
    for t in texts:
        k=m.tokenizer.text_to_tokens(punc_norm(t),language_id='ar');k=torch.cat([k,k]);k=F.pad(F.pad(k,(1,0),value=hp.start_text_token),(0,1),value=hp.stop_text_token).long()
        e,lc=t3.prepare_input_embeds(t3_cond=m.conds.t3,text_tokens=k,speech_tokens=hp.start_speech_token*torch.ones_like(k[:,:1]),cfg_weight=CW)
        b=t3.speech_emb(torch.tensor([[hp.start_speech_token]]))+t3.speech_pos_emb.get_fixed_embedding(0);e=torch.cat([e,torch.cat([b,b])],1);n=e.size(1);ks=[]
        def put(l,a,c):ks.append((a,c));return a,c
        mask=torch.ones(n,n,dtype=torch.bool).tril()[None,None].expand(2,1,n,n)
        h,w=lm.run(e.to(DT),lm.rope(torch.arange(n)[None]),mask,put,torch.tensor([0]));S=k.size(1);st.append((h[:,-1],w[0][:,lc:lc+S],ks,n,lc,S))
    N=len(texts);lim=[int(x[5]*2.2+70) for x in st];room=max(lim)+2;top=max(x[3] for x in st)
    key=[torch.zeros(2,N*2,lm.K,top+room,lm.D,dtype=DT) for _ in lm.L];ok=torch.zeros(N*2,1,1,top+room,dtype=torch.bool);pos=torch.zeros(N*2,1,dtype=torch.long)
    for i,x in enumerate(st):
        o=top-x[3];ok[2*i:2*i+2,...,o:]=True;pos[2*i:2*i+2]=x[3]
        for l,(a,c) in enumerate(x[2]):key[l][0,2*i:2*i+2,:,o:top]=a;key[l][1,2*i:2*i+2,:,o:top]=c
    h=torch.cat([x[0] for x in st]);W=[x[1] for x in st];an=[analyser(x[5],eos) for x in st];ids=[[hp.start_speech_token] for _ in st]
    live=list(range(N));bad=set();V=t3.speech_head
    for step in range(room):
        lo=V(h.float());lo=lo[0::2]+CW*(lo[0::2]-lo[1::2]);keep=[]
        for j,q in enumerate(live):
            a=an[q];x=lo[j:j+1].clone();
            a.last_aligned_attns=[F.pad(W[j],(0,0,a.text_tokens_slice[0],0))];a.text_tokens_slice=(0,a.alignment.size(1))
            if a.curr_frame_pos==0:   # first look: both start rows
                y=W[j];z=An.step
                a.last_aligned_attns=[torch.cat([torch.zeros(y.size(1),y.size(1)),y])]
            last=ids[q][-1];rep=len(ids[q])>5 and len(set(ids[q][-5:]))==1
            x=a.step(x,next_token=None)
            if a.complete and a.curr_frame_pos-a.completed_at>22:rep=True
            if rep:x[:]=-2**15;x[...,eos]=2**15
            u=torch.tensor(sorted(set(ids[q])));z=x[0,u];x[0,u]=torch.where(z<0,z*2.0,z/2.0)
            p=(x[0]/0.8).softmax(-1);p[p<0.05*p.max()]=0;tk=int(torch.multinomial(p/p.sum(),1));ids[q].append(tk)
            if tk==eos:continue
            if step>=lim[q]:bad.add(q);continue
            keep.append(j)
        if not keep:break
        if len(keep)<len(live):
            r=torch.tensor([z for j in keep for z in(2*j,2*j+1)]);
            for l in range(len(key)):key[l]=key[l][:,r]
            ok=ok[r];pos=pos[r];live=[live[j] for j in keep]
        e=t3.speech_emb(torch.tensor([ids[q][-1] for q in live])[:,None])+t3.speech_pos_emb.get_fixed_embedding(step+1);e=e.repeat_interleave(2,0)
        def put(l,a,c):
            key[l][0,:,:,top:top+1]=a;key[l][1,:,:,top:top+1]=c;return key[l][0,:,:,:top+1],key[l][1,:,:,:top+1]
        row=torch.arange(len(live))*2;h,w=lm.run(e.to(DT),lm.rope(pos),ok[...,:top+1],put,row);h=h[:,-1]
        T0=max(x[3] for x in st);W=[w[j][:,T0-st[q][3]+st[q][4]:][:,:st[q][5]] for j,q in enumerate(live)];top+=1;pos=pos+1
    return [drop_invalid_tokens(torch.tensor(i[1:])) for i in ids],bad
if __name__=='__main__':
    t0=time.time();lim=float(sys.argv[3]);J=[json.loads(l) for l in open(sys.argv[1])];O=sys.argv[2];os.makedirs(O,exist_ok=True)
    J=[j for j in J if not os.path.exists(f"{O}/{j['name']}.npy") and not os.path.exists(f"va/{j['name']}.wav")];J.sort(key=lambda j:len(j['text']))
    if os.environ.get('LAST'):J.reverse()
    torch.manual_seed(int(os.environ.get('SEED','1')));m=C.from_local('m/cb3','cpu');m.prepare_conditionals(os.environ.get('REF','out/ar-vox-0.wav'),exaggeration=EX);lm=LM(m.t3);tot=0;print('todo',len(J),flush=True)
    q=0
    while q<len(J):
        n=B
        while n>1 and 2*n*(3.3*len(J[min(q+n,len(J))-1]['text'])+200)>38000:n-=1
        t=time.time();b=J[q:q+n];Z,bad=speech(m,lm,[j['text'] for j in b]);t1=time.time();s=0
        for i,(j,z) in enumerate(zip(b,Z)):
            if i in bad:print('BAD',j['name'],flush=True);continue
            r=len(z)/25/len(j['text']);s+=len(z)/25
            if not .035<r<.092:print('BAD',j['name'],'rate',round(r,3),flush=True);continue
            np.save(f"{O}/{j['name']}.tmp.npy",z.numpy().astype(np.int16));os.replace(f"{O}/{j['name']}.tmp.npy",f"{O}/{j['name']}.npy")
        q+=len(b);d=time.time()-t;print(q,'/',len(J),round(s),'s audio in',round(d),'ratio',round(d/max(s,1),2),'words part',round(t1-t),flush=True)
        if time.time()-t0>lim:break
