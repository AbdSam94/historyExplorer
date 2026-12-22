# Builds audio/battle/musket.mp3 and cannon.mp3 from shaped noise. Same loop rules as battle-loops.py.
import numpy as np,sys,subprocess
SR=24000;L=12;N=SR*L;rng=np.random.default_rng(1815)
def band(x,lo,hi):
  X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(X/(1+(f/hi)**4)*(1-1/(1+(f/lo)**4)),len(x))
def put(b,h,t,g):np.add.at(b,(int(t*SR)+np.arange(len(h)))%N,h*g)
def room(x,t,wet):
  n=int(t*SR);ir=np.zeros(N);ir[:n]=rng.normal(size=n)*np.exp(-np.arange(n)/n*6);ir=band(ir,60,1500);ir/=np.sqrt((ir**2).sum());return x+wet*np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(ir),N)
def shot(d,lo,hi):n=int(d*4*SR);t=np.arange(n)/SR;return band(rng.normal(size=n)*np.exp(-t/d)*np.minimum(1,t/.0008),lo,hi)
def save(n,x):
  x=x/np.abs(x).max()*.9;y=np.concatenate([x,x[:SR]]).astype(np.float32)
  subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af','acompressor=threshold=-22dB:ratio=4:attack=2:release=150,volume=3dB,alimiter=limit=.85','-b:a','80k',f'{sys.argv[1]}/{n}.mp3'],input=y.tobytes(),check=True)
m=np.zeros(N)
for t in rng.uniform(0,L,110):f=rng.uniform(.3,1);put(m,shot(rng.uniform(.018,.05),180,900+4500*f),t,rng.lognormal(-1.7,.9)*f)
for v in(1.1,4.6,6.2,9.7):                 # ragged volleys
  far=rng.uniform(.25,.8)
  for t in v+rng.gamma(2,.09,45):put(m,shot(.035,150,1200+3500*far),t,.35*far*rng.uniform(.4,1))
save('musket',room(m,.9,.5))
c=np.zeros(N)
for v in(.6,1.9,3.1,3.5,5.2,6.6,7.3,8.9,10.1,10.9):
  near=rng.uniform(.25,1);n=int(1.6*SR);t=np.arange(n)/SR
  b=np.sin(2*np.pi*(42*t+4.5*(1-np.exp(-t*14))))*np.exp(-t*5);r=shot(.2,35,250+1100*near);b[:min(n,len(r))]+=1.4*r[:n]/np.abs(r).max();b[-4000:]*=np.linspace(1,0,4000);put(c,b,v,near)
save('cannon',room(c,2.2,.8))
