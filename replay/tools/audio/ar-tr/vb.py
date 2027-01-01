# vb.py jobs.jsonl outdir seconds : records many lines at once with VoxCPM2. job: {"name","text"}. Voice: REF (wav) with its words REFTEXT.
import sys,os,json,time,math,torch,numpy as np,soundfile as sf
import torch.nn.functional as F
from voxcpm import VoxCPM
from voxcpm.modules.minicpm4.model import apply_rotary_pos_emb as rot
torch.set_num_threads(4);torch.manual_seed(int(os.environ.get('SEED','1')))
B=int(os.environ.get('B','16'));STEPS=int(os.environ.get('STEPS','10'));DT=torch.float32 if os.environ.get('F32') else torch.bfloat16
class Cache:
    def __init__(s,lm,ks,room):
        n=len(ks);L=[k[0][0].size(2) for k in ks];s.top=max(L);s.pos=torch.tensor(L);s.lm=lm
        k0=ks[0][0][0];s.k=[torch.zeros(2,n,k0.size(1),s.top+room,k0.size(3),dtype=k0.dtype) for _ in lm.layers]
        s.ok=torch.zeros(n,1,1,s.top+room,dtype=torch.bool)
        for i,q in enumerate(ks):
            s.ok[i,...,s.top-L[i]:]=True
            for l,(a,b) in enumerate(q):s.k[l][0,i,:,s.top-L[i]:s.top]=a[0];s.k[l][1,i,:,s.top-L[i]:s.top]=b[0]
    def keep(s,w):
        for l in range(len(s.k)):s.k[l]=s.k[l][:,w]
        s.ok=s.ok[w];s.pos=s.pos[w]
    def step(s,h):
        lm=s.lm;pe=None;p=s.top;n=h.size(0)
        if lm.rope_emb is not None:c,q=lm.rope_emb(s.pos[:,None]);pe=(c[:,None],q[:,None])
        m=s.ok[...,:p+1]
        for l,y in enumerate(lm.layers):
            A=y.self_attn;x=y.input_layernorm(h)
            f=lambda j,k:j(x).view(n,1,k,A.head_dim).transpose(1,2)
            Q,K,V=f(A.q_proj,A.num_heads),f(A.k_proj,A.num_key_value_heads),f(A.v_proj,A.num_key_value_heads)
            if pe:
                R=lambda z:(z.float()*pe[0]+torch.cat((-z[...,z.size(-1)//2:],z[...,:z.size(-1)//2]),-1).float()*pe[1]).to(z.dtype)
                Q,K=R(Q),R(K)
            s.k[l][0,:,:,p:p+1]=K;s.k[l][1,:,:,p:p+1]=V
            o=F.scaled_dot_product_attention(Q,s.k[l][0,:,:,:p+1],s.k[l][1,:,:,:p+1],attn_mask=m,enable_gqa=True)
            o=A.o_proj(o.transpose(1,2).reshape(n,-1));g=y.scale_depth/math.sqrt(y.num_hidden_layers) if y.use_mup else 1
            h=h+o*g;h=h+y.mlp(y.post_attention_layernorm(h))*g
        s.top+=1;s.pos=s.pos+1;return lm.norm(h)
@torch.inference_mode()
def batch(M,cache,texts):
    P=M.patch_size;D=M.audio_vae.latent_dim;st=[]
    ref=cache['ref_audio_feat'];pa=cache['audio_feat'];rt,rf,rm,ra=M._make_ref_prefix(ref,torch.device('cpu'))
    for t in texts:
        k=torch.LongTensor(M.text_tokenizer(cache['prompt_text']+t)+[M.audio_start_token]);n=len(k);a=pa.size(0)
        tok=torch.cat([rt,k,torch.zeros(a,dtype=torch.long)])[None];fe=torch.cat([rf,torch.zeros(n,P,D),pa])[None].to(DT)
        tm=torch.cat([rm,torch.ones(n),torch.zeros(a)])[None,:,None].to(DT);am=1-tm
        emb=M.enc_to_lm_proj(getattr(M,'_feat_encoder_raw',M.feat_encoder)(fe));sc=M.config.lm_config.scale_emb if M.config.lm_config.use_mup else 1.
        o,k1=M.base_lm(inputs_embeds=tm*(M.base_lm.embed_tokens(tok)*sc)+am*emb,is_causal=True)
        o=M.fsq_layer(o)*am+o*tm;r,k2=M.residual_lm(inputs_embeds=M.fusion_concat_proj(torch.cat((o,am*emb),-1)),is_causal=True)
        st.append((o[:,-1],r[:,-1],fe[:,-1],k1,k2))
    lim=[int(len(M.text_tokenizer(t))*6+10) for t in texts];room=max(lim)+1
    c1=Cache(M.base_lm,[s[3] for s in st],room);c2=Cache(M.residual_lm,[s[4] for s in st],room)
    h,r,cond=(torch.cat([s[i] for s in st]) for i in range(3));out=[[] for _ in texts];live=list(range(len(texts)));bad=set()
    for i in range(room):
        f=M.feat_decoder(mu=torch.cat((M.lm_to_dit_proj(h),M.res_to_dit_proj(r)),-1),patch_size=P,cond=cond.transpose(1,2).contiguous(),n_timesteps=STEPS,cfg_value=2.0).transpose(1,2)
        stop=M.stop_head(M.stop_actn(M.stop_proj(h))).argmax(-1).tolist();w=[]
        for j,q in enumerate(live):
            out[q].append(f[j])
            if i>=lim[q]:bad.add(q)
            elif not(i>2 and stop[j]==1):w.append(j)
        if not w:break
        e=M.enc_to_lm_proj(M.feat_encoder(f[:,None]))[:,0]
        if len(w)<len(live):live=[live[j] for j in w];f=f[w];e=e[w];c1.keep(w);c2.keep(w)
        cond=f;h=M.fsq_layer(c1.step(e));r=c2.step(M.fusion_concat_proj(torch.cat((h,e),-1)))
    del c1,c2,st,h,r;W=[]
    ctx=pa[-3:].float();hop=P*M._decode_chunk_size
    for o in out:
        z=torch.cat([ctx,torch.stack(o).float()]);z=z.reshape(-1,D).T[None]
        W.append(M.audio_vae.decode(z)[...,hop*3:].flatten().numpy())
    return W,bad
if __name__=='__main__':
    t0=time.time();lim=float(sys.argv[3]);J=[json.loads(l) for l in open(sys.argv[1])];O=sys.argv[2];os.makedirs(O,exist_ok=True)
    J=[j for j in J if not os.path.exists(f"{O}/{j['name']}.wav")];J.sort(key=lambda j:len(j['text']))
    if os.environ.get('LAST'):J.reverse()
    M=VoxCPM.from_pretrained('m/vox',load_denoiser=False,optimize=False).tts_model
    if os.environ.get('F32'):M.base_lm.float();M.residual_lm.float();M.float()
    C=M.build_prompt_cache(prompt_text=os.environ['REFTEXT'],prompt_wav_path=os.environ['REF'],reference_wav_path=os.environ['REF'])
    sr=M.sample_rate;print('todo',len(J),flush=True);tot=0
    for q in range(0,len(J),B):
        t=time.time();b=J[q:q+B];W,bad=batch(M,C,[j['text'] for j in b]);s=0
        for i,(j,w) in enumerate(zip(b,W)):
            s+=len(w)/sr
            if i in bad:print('BAD',j['name'],flush=True);continue
            f=f"{O}/{j['name']}";sf.write(f+'.tmp.wav',w,sr);os.replace(f+'.tmp.wav',f+'.wav')
        d=time.time()-t;tot+=s;print(q+len(b),'/',len(J),round(s),'s audio in',round(d),'ratio',round(d/s,2),flush=True)
        import gc,ctypes;gc.collect();ctypes.CDLL('libc.so.6').malloc_trim(0)
        if time.time()-t0>lim:break
