# Builds audio/battle/rifle.mp3 (single cracks, few volleys) and arrows.mp3 (bowstrings, whistling flight, thuds). Same loop rules as gun-loops.py.
# Usage: weapon-loops.py <audio/battle folder>
import numpy as np,sys,subprocess
SR=24000;L=12;N=SR*L;rng=np.random.default_rng(1876)
def band(x,lo,hi):
  X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(X/(1+(f/hi)**4)*(1-1/(1+(f/lo)**4)),len(x))
def put(b,h,t,g):np.add.at(b,(int(t*SR)+np.arange(len(h)))%N,h*g)
def room(x,t,wet):
  n=int(t*SR);ir=np.zeros(N);ir[:n]=rng.normal(size=n)*np.exp(-np.arange(n)/n*6);ir=band(ir,60,1800);ir/=np.sqrt((ir**2).sum());return x+wet*np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(ir),N)
def burst(d,lo,hi,rise=.0005):n=int(d*5*SR);t=np.arange(n)/SR;return band(rng.normal(size=n)*np.exp(-t/d)*np.minimum(1,t/rise),lo,hi)
def save(n,x):
  x=x/np.abs(x).max()*.9;y=np.concatenate([x,x[:SR]]).astype(np.float32)
  subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af','acompressor=threshold=-22dB:ratio=4:attack=2:release=150,volume=3dB,alimiter=limit=.85','-b:a','80k',f'{sys.argv[1]}/{n}.mp3'],input=y.tobytes(),check=True)
r=np.zeros(N)
def crack(t,g,near):                       # a short sharp crack, then the lower report of the rifle itself
  put(r,burst(.007,900,3500+6500*near),t,g);put(r,burst(.03,130,700+1500*near),t+.004+.05*(1-near),g*1.3)
for t in rng.uniform(0,L,75):crack(t,rng.lognormal(-1.6,.8),rng.uniform(.1,1))
for v in rng.uniform(0,L,7):               # one man firing several times, a second or two apart
  near=rng.uniform(.4,1)
  for i in range(4):crack(v+i*rng.uniform(1.1,1.7),.45*near,near)
save('rifle',room(r,1.3,.55))
a=np.zeros(N)
def arrow(t,g,near):
  n=int(.06*SR);s=np.arange(n)/SR;put(a,np.sin(2*np.pi*rng.uniform(110,190)*s)*np.exp(-s*70),t,.5*g)              # string
  d=rng.uniform(.35,.8);n=int(d*SR);s=np.arange(n)/SR;f=np.linspace(1,.72,n)                                     # flight, falling in pitch
  w=band(rng.normal(size=n),1200,2600+2500*near)*np.sin(np.pi*s/d)**2;put(a,np.interp(np.cumsum(f),np.arange(n),w),t+.05,.55*g)
  put(a,burst(.018,90,500+700*near),t+.05+d,1.1*g)                                                               # thud
for t in rng.uniform(0,L,90):arrow(t,rng.lognormal(-1.5,.7),rng.uniform(.1,1))
for v in(.8,3.9,7.2,10.0):                 # flights shot together
  for t in v+rng.gamma(2,.12,32):arrow(t,.3*rng.uniform(.4,1),rng.uniform(.2,.8))
save('arrows',room(a,.7,.3))
