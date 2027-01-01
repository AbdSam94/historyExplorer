# joinfix.py srcdir dstdir olddir : joins <name>a.wav and <name>b.wav (two halves of one line) into <name>.wav, keeps the replaced file in olddir
import sys,glob,os,shutil,numpy as np,soundfile as sf
s,d,o=sys.argv[1:4];os.makedirs(o,exist_ok=True);n=0
J={os.path.basename(f)[:-5] for f in glob.glob(s+'/*[ab].wav') if len(os.path.basename(f))==21}
def trim(w,sr):
    k=np.where(np.abs(w)>.004)[0];w=w[max(0,k[0]-int(.03*sr)):k[-1]+int(.08*sr)].copy();q=int(.02*sr);w[-q:]*=np.linspace(1,0,q);return w
for h in sorted(J):
    P=[]
    for p in 'ab':
        f=f'{s}/{h}{p}.wav'
        if os.path.exists(f):w,sr=sf.read(f);P.append(trim(w,sr));P.append(np.zeros(int(.38*sr)))
    if not os.path.exists(f'{o}/{h}.wav') and os.path.exists(f'{d}/{h}.wav'):shutil.copy(f'{d}/{h}.wav',o)
    sf.write(f'{d}/{h}.wav',np.concatenate(P[:-1]),sr);n+=1
print('joined',n)
