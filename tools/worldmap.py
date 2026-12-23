# Draws the relief map the directory uses, from the open Terrain Tiles on AWS (Web Mercator).
# World at 4096 px, plus a 16384 px layer only where battles and events are. Sheets are 2048 px JPEGs, map/<zoom>-<x>-<y>.jpg, so that the app needs few files.
# python3 worldmap.py [out folder]; delete a sheet to redraw it, then run: only missing ones are drawn
import sys,math,urllib.request,io,json,os,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as T
here=os.path.dirname(os.path.abspath(__file__));out=os.path.join(here,'..','map');out=sys.argv[1] if len(sys.argv)>1 else out;os.makedirs(out,exist_ok=True)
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
# land below sea level: box (lat0, lat1, lon0, lon1) and the height above which it is dry; lower ground is drawn as water
low_land=[(36,50.5,44,56,-27.5),(30.9,32.9,35.2,35.8,-428),(28.5,30.7,25.8,29.5,-200),(42,43.5,88,90.5,-200),(32.4,33.9,-116.4,-115,-71),(36,37,-117.2,-116.4,-200),(51.6,53.6,4.2,6.4,-9)]
def dry(A,z,X,Y):
    n=2**z*256;x=(np.arange(1028)-2+X*1024)/n*360-180;y=np.degrees(np.arctan(np.sinh(math.pi*(1-2*(np.arange(1028)-2+Y*1024)/n))))
    for a,b,c,d,h in low_land:
        i=(y>=a)&(y<=b);j=(x>=c)&(x<=d)
        if i.any() and j.any():
            m=np.ix_(i,j);P=A[m];A[m]=np.where(P>h,np.maximum(P,1),np.minimum(P-h,0))
    return A
def big(ex,z,X,Y,relief):
    im=Image.new('RGB',(2048,2048))
    for j in 0,1:
        for i in 0,1:im.paste(part(ex,z,X*2+i,Y*2+j,relief),(i*1024,j*1024))
    im.save(os.path.join(out,f'{z}-{X}-{Y}.jpg'),quality=80)
def part(ex,z,X,Y,relief): # a quarter of a sheet
    jobs=[(X*4+i,Y*4+j) for j in range(-1,5) for i in range(-1,5)]
    A=np.zeros((1536,1536),'f4')
    for k,a in enumerate(ex.map(lambda q:tile(z,*q),jobs)):
        j,i=divmod(k,6);A[j*256:j*256+256,i*256:i*256+256]=a
    A=dry(A[254:1282,254:1282],z,X,Y)
    gy,gx=np.gradient(np.maximum(A,0));sh=np.clip(1+(gx+gy)*relief,.6,1.3);land=A>0.4
    im=np.where(land[...,None],ramp(A,stops)*sh[...,None],ramp(A,sea))
    edge=land^np.roll(land,1,0)|land^np.roll(land,1,1);im[edge]*=.62
    im=np.clip(im,0,255).astype('u1')[2:1026,2:1026]
    return Image.fromarray(im)
def px(lat,lon,n):return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
pts=[(b['lat'],b['lon']) for f in('battles','engagements','events') for b in json.load(open(os.path.join(here,'..','data',f+'.json')))]
near=set()
for la,lo in pts:
    x,y=px(la,lo,8)
    for dx in(-.11,.11):
        for dy in(-.11,.11):near.add((int(x+dx)%8,int(y+dy)))
low=[(x,y) for y in range(2) for x in range(2)]
print(len(low),len(near))
with T(24) as ex:
    fresh=lambda z,q:not os.path.exists(os.path.join(out,f'{z}-{q[0]}-{q[1]}.jpg')) # delete a tile to redraw it
    for q in low:
        if fresh(4,q):big(ex,4,*q,.0009)
    for q in sorted(near):
        if fresh(6,q):print('drew',q);big(ex,6,*q,.0028)
json.dump({'4':sorted(map(list,low)),'6':sorted(map(list,near))},open(os.path.join(out,'tiles.json'),'w'))
