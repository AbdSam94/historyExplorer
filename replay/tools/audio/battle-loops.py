# Builds the looping battle beds in audio/battle/. Every loop is periodic over L seconds and written with 1 s extra,
# so the player can loop from 0.3 to L + 0.3 whatever padding the MP3 adds.
import numpy as np,subprocess,sys,os
import onnxruntime as ort
from kokoro_onnx import Kokoro
SR=24000;L=12;N=SR*L;rng=np.random.default_rng(216)
S='npm/x/brew/package/samples/';OUT=sys.argv[1]
def load(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',S+f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
def band(x,lo,hi):
  X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);X*=1/(1+(f/hi)**4)*(1-1/(1+(f/max(lo,1))**4));return np.fft.irfft(X,len(x))
def hits(x,gap=.12,n=.35):                 # cut a multi-take file into single hits
  e=np.abs(x);out=[];i=0;th=.12*e.max()
  while i<len(x):
    j=np.argmax(e[i:]>th)
    if e[i+j]<=th:break
    a=max(0,i+j-60);h=x[a:a+int(n*SR)].copy();h[-600:]*=np.linspace(1,0,len(h[-600:]));out.append(h);i=a+int((n+gap)*SR)
  return out
def pitch(h,r):return np.interp(np.arange(0,len(h)-1,r),np.arange(len(h)),h)
def put(buf,h,t,g):np.add.at(buf,(int(t*SR)+np.arange(len(h)))%N,h*g)
def room(x,t=1.1,wet=.5):                  # circular open-air tail, keeps the loop seamless
  ir=np.zeros(N);n=int(t*SR);ir[:n]=rng.normal(size=n)*np.exp(-np.arange(n)/n*6);ir=band(ir,150,3000);ir/=np.sqrt((ir**2).sum())
  return x+wet*np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(ir),N)
def save(name,x,lufs):
  x=x/np.abs(x).max()*.9;y=np.concatenate([x,x[:SR]]).astype(np.float32)
  subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af',f'acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=0dB','-b:a','80k',f'{OUT}/{name}.mp3'],input=y.tobytes(),check=True)
# men shouting: many synthetic voices, each calling out, spread over the loop
k=Kokoro.from_session(ort.InferenceSession('kok/m.onnx'),'kok/v.bin')
men=['am_adam','am_echo','am_eric','am_fenrir','am_michael','am_onyx','am_puck','bm_daniel','bm_george','bm_lewis','em_alex','im_nicola','pm_alex','hm_omega']
calls=[]
for i,v in enumerate(men):
  for ph in (['ˈɑːː!','hˈeɪ!'] if i%2 else ['hˈɑːː!','ˈəʊːː!']):
    a,_=k.create(ph,voice=v,speed=.8,lang='en-gb',is_phonemes=True);a=a[np.argmax(np.abs(a)>.02):];calls.append(a/np.abs(a).max())
c=np.zeros(N)
sw_=lambda t:.55+.3*np.sin(2*np.pi*t*2/L)+.15*np.sin(2*np.pi*t*5/L+1)   # shouting rises and falls
for _ in range(420):t=rng.uniform(0,L);put(c,pitch(calls[rng.integers(len(calls))],rng.uniform(.8,1.35)),t,rng.lognormal(-1.6,.95)*sw_(t))
save('crowd',room(band(c,140,2600),1.6,1.0),-20)
sw,sh=hits(load('sword-clash.mp3'),.05,.6),hits(load('shield-block.mp3'),.05,.45)
m=np.zeros(N)
for _ in range(95):h=sw[rng.integers(len(sw))];put(m,pitch(h,rng.uniform(.75,1.2)),rng.uniform(0,L),rng.lognormal(-2,1.1))
for _ in range(80):h=sh[rng.integers(len(sh))];put(m,pitch(h,rng.uniform(.65,1.1)),rng.uniform(0,L),rng.lognormal(-1.7,1))
save('clash',room(band(m,90,5000),.8,.4),-20)
st=hits(load('footstep-grass.mp3'),.02,.3);w=np.zeros(N)
for man in range(60):                      # a column roughly in step: 22 paces per loop, each man a little early or late
  late=rng.normal(0,.045);g=rng.lognormal(-1.8,.6)
  for q in range(22):put(w,pitch(st[rng.integers(len(st))],rng.uniform(.7,1)),q*L/22+late+rng.normal(0,.02),g*(1 if q%2 else .8))
save('march',room(band(w,60,3500),.4,.2),-24)
ld=hits(load('land.mp3'),.02,.28)+[pitch(x,.7) for x in st[:4]];h=np.zeros(N)
for horse in range(9):                    # canter: three beats and a pause
  st_n=int(rng.integers(23,28));o=rng.uniform(0,L);g=rng.lognormal(-1.6,.7)
  for s in range(st_n):
    for b,gg in((0,.8),(.14,1),(.27,.9)):put(h,pitch(ld[rng.integers(len(ld))],rng.uniform(.8,1.15)),o+(s+b*1.6)*L/st_n+rng.normal(0,.008),g*gg)
save('hooves',room(band(h,45,2400),.4,.2),-22)
X=np.fft.rfft(rng.normal(size=N));f=np.fft.rfftfreq(N,1/SR);X*=1/np.maximum(f,60)**.9*(f<1400);wi=np.fft.irfft(X,N)
t=np.arange(N)/SR;wi*=.6+.25*np.sin(2*np.pi*t*2/L)+.15*np.sin(2*np.pi*t*5/L+1);save('wind',wi,-30)
