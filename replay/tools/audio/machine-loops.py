# Builds the ship, catapult and engine loops in audio/battle/: sea, oars, timber, catapult, engine, plane, mg.
# Same loop rules as battle-loops.py. Needs the CC0 samples of the sfxbrew npm package in npm/x/brew/package/samples/.
import numpy as np,sys,subprocess
SR=24000;L=12;N=SR*L;rng=np.random.default_rng(480);T=np.arange(N)/SR;S='npm/x/brew/package/samples/'
def load(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',S+f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
def band(x,lo,hi):
  X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(X/(1+(f/hi)**4)*(1-1/(1+(f/lo)**4)),len(x))
def hits(x,n=.45):
  e=np.abs(x);out=[];i=0;th=.12*e.max()
  while i<len(x):
    j=np.argmax(e[i:]>th)
    if e[i+j]<=th:break
    a=max(0,i+j-60);h=x[a:a+int(n*SR)].copy();q=min(600,len(h));h[-q:]*=np.linspace(1,0,q);out.append(h);i=a+int((n+.05)*SR)
  return out
def pitch(h,r):return np.interp(np.arange(0,len(h)-1,r),np.arange(len(h)),h)
def put(b,h,t,g):np.add.at(b,(int(t*SR)+np.arange(len(h)))%N,h*g)
def room(x,t,wet,hi=2000):
  n=int(t*SR);ir=np.zeros(N);ir[:n]=rng.normal(size=n)*np.exp(-np.arange(n)/n*6);ir=band(ir,80,hi);ir/=np.sqrt((ir**2).sum());return x+wet*np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(ir),N)
def noise(lo,hi):return band(rng.normal(size=N),lo,hi)
def save(n,x):
  x=x/np.abs(x).max()*.9;y=np.concatenate([x,x[:SR]]).astype(np.float32)
  subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af','acompressor=threshold=-22dB:ratio=3:attack=4:release=150,volume=2dB,alimiter=limit=.85','-b:a','80k',f'{sys.argv[1]}/{n}.mp3'],input=y.tobytes(),check=True)
swell=lambda k,p:.5+.5*np.sin(2*np.pi*(k*T/L+p))
block,land=hits(load('shield-block.mp3')),hits(load('land.mp3'))
save('sea',noise(60,500)*(.35+swell(3,0)*.8)+.5*noise(500,3500)*(.1+swell(3,.12)**3+.6*swell(5,.5)**4))
o=np.zeros(N)
for ship in range(7):                      # each crew keeps its own stroke: a splash, then the oars knock in their ports
  n=int(rng.integers(8,11));p=rng.uniform(0,L);g=rng.lognormal(-.4,.6)
  for s in range(n):
    m=int(.75*SR);e=np.sin(np.pi*np.linspace(0,1,m))**2;put(o,band(rng.normal(size=m)*e,350,3200)*.5,p+s*L/n,g)
    for _ in range(4):put(o,pitch(block[rng.integers(len(block))],rng.uniform(.4,.6)),p+s*L/n+.62+rng.uniform(0,.09),g*.22)
save('oars',room(o,.5,.3))
w=np.zeros(N)
for t in(.4,1.7,2.9,4.1,5.6,6.3,7.9,9.2,10.6):   # hulls meeting: a deep thud, then splintering
  g=rng.uniform(.4,1);put(w,pitch(land[rng.integers(len(land))],.35),t,1.6*g)
  for q in np.sort(rng.exponential(.18,16)):put(w,pitch(block[rng.integers(len(block))],rng.uniform(.35,.8)),t+q,g*.6*np.exp(-q*3)*rng.uniform(.4,1))
save('timber',room(w,1.2,.6))
c=np.zeros(N)
for t in(.5,2.6,4.2,6.9,8.3,10.4):         # arm against its stop, then the stone in the air
  g=rng.uniform(.5,1);put(c,pitch(block[rng.integers(len(block))],.42),t,g);put(c,pitch(land[rng.integers(len(land))],.5),t+.01,g);m=int(1.1*SR);u=np.linspace(0,1,m);put(c,band(rng.normal(size=m)*u*(1-u)**2*4,500,2200)*.35,t+.08,g)
save('catapult',room(c,1,.4))
def pulses(f,k,sharp):                     # a motor: pulse train with a whole number of cycles per loop and slightly uneven firing
  ph=2*np.pi*round(f*L)*T/L+.25*np.sin(2*np.pi*k*T/L);return np.exp(sharp*(np.cos(ph)-1))
e=np.zeros(N)
for f,k,g in((26,3,1),(31,5,.7),(23,4,.6),(37,7,.35)):e+=g*(pulses(f,k,9)-.2)*(.8+.4*rng.normal(size=N))*(.6+.4*swell(k-2,rng.uniform()))
for f in(9,11):e+=.5*band(pulses(f,2,60)*rng.normal(size=N),700,3000)     # track links
save('engine',room(band(e,35,1800),.6,.3))
a=np.zeros(N)
for f,k,p,g in((92,2,.1,1),(104,1,.55,.9),(83,3,.8,.7),(118,2,.4,.5),(97,1,.2,.8)):
  ph=2*np.pi*round(f*L)*T/L-9*np.sin(2*np.pi*(k*T/L+p));a+=g*(np.exp(5*(np.cos(ph)-1))-.18)*(.15+swell(k,p)**3)*(.85+.3*rng.normal(size=N))
save('plane',room(band(a,60,2600),.8,.4))
m=np.zeros(N)
for _ in range(17):
  t=rng.uniform(0,L);rate=rng.uniform(8,11);far=rng.uniform(.15,1);n=int(.12*SR);h=band(rng.normal(size=n)*np.exp(-np.arange(n)/SR/.018),150,800+4200*far)
  for s in range(int(rng.integers(5,16))):put(m,h*rng.uniform(.85,1.1),t+s/rate,far)
save('mg',room(m,1,.45,1500))
