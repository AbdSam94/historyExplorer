# Draws the relief map the directory uses, from the open Terrain Tiles on AWS (Web Mercator).
# World at 4096 px, plus a 16384 px layer only where battles and events are. Tiles are 1024 px JPEGs: map/<zoom>-<x>-<y>.jpg
import math,urllib.request,io,json,os,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as T
here=os.path.dirname(os.path.abspath(__file__));out=os.path.join(here,'..','map');os.makedirs(out,exist_ok=True)
def tile(z,x,y):
    n=2**z
    if not 0<=y<n:return np.zeros((256,256),'f4')
    for k in range(4):
        try:
            a=np.array(Image.open(io.BytesIO(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x%n}/{y}.png",timeout=40).read())).convert('RGB')).astype('f4')
            return a[...,0]*256+a[...,1]+a[...,2]/256-32768
        except Exception as e:err=e
    raise err
stops=[(0,'c9cf9f'),(60,'d8d2a0'),(250,'e0c98f'),(700,'cfab72'),(1400,'b28c5e'),(2300,'cbbba6'),(3500,'ffffff')]
sea=[(-5000,'2f7f97'),(-2500,'4a9bb0'),(-200,'7dbcc6'),(0,'a3d3d6')]
def ramp(v,st):
    xs=[s[0] for s in st];return np.stack([np.interp(v,xs,[int(s[1][i:i+2],16) for s in st]) for i in (0,2,4)],-1)
def big(ex,z,X,Y,relief):
    jobs=[(X*4+i,Y*4+j) for j in range(-1,5) for i in range(-1,5)]
    A=np.zeros((1536,1536),'f4')
    for k,a in enumerate(ex.map(lambda q:tile(z,*q),jobs)):
        j,i=divmod(k,6);A[j*256:j*256+256,i*256:i*256+256]=a
    A=A[254:1282,254:1282]
    gy,gx=np.gradient(np.maximum(A,0));sh=np.clip(1+(gx+gy)*relief,.6,1.3);land=A>0.4
    im=np.where(land[...,None],ramp(A,stops)*sh[...,None],ramp(A,sea))
    edge=land^np.roll(land,1,0)|land^np.roll(land,1,1);im[edge]*=.62
    im=np.clip(im,0,255).astype('u1')[2:1026,2:1026]
    Image.fromarray(im).save(os.path.join(out,f'{z}-{X}-{Y}.jpg'),quality=80)
def px(lat,lon,n):return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
pts=[(b['lat'],b['lon']) for f in('battles','engagements','events') for b in json.load(open(os.path.join(here,'..','data',f+'.json')))]
near=set()
for la,lo in pts:
    x,y=px(la,lo,16)
    for dx in(-.22,.22):
        for dy in(-.22,.22):near.add((int(x+dx)%16,int(y+dy)))
low=[(x,y) for y in range(4) for x in range(4)]
print(len(low),len(near))
with T(24) as ex:
    fresh=lambda z,q:not os.path.exists(os.path.join(out,f'{z}-{q[0]}-{q[1]}.jpg')) # delete a tile to redraw it
    for q in low:
        if fresh(4,q):big(ex,4,*q,.0009)
    for q in sorted(near):
        if fresh(6,q):print('drew',q);big(ex,6,*q,.0028)
json.dump({'4':sorted(map(list,low)),'6':sorted(map(list,near))},open(os.path.join(out,'tiles.json'),'w'))
