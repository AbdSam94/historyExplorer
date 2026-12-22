# Terrain grid + locator relief images for a battle. Heights are stored relative to `base` metres above sea level.
import math,json,base64,io,urllib.request,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as T
def f(lat,lon,n):return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def grab(z,N,W,S,E):
    n=2**z;x0,y0=f(N,W,n);x1,y1=f(S,E,n);X=range(math.floor(x0),math.floor(x1)+1);Y=range(int(y0),int(y1)+1);jobs=[(x,y) for x in X for y in Y]
    def g(p):return np.array(Image.open(io.BytesIO(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{p[0]%2**z}/{p[1]}.png",timeout=40).read())).convert('RGB')).astype('f4')
    A=np.zeros((256*len(Y),256*len(X)),'f4')
    with T(12) as ex:
        for (x,y),a in zip(jobs,ex.map(g,jobs)):A[(y-Y[0])*256:(y-Y[0]+1)*256,(x-X[0])*256:(x-X[0]+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return A,X[0],Y[0],n,(x0,y0,x1,y1)
def smooth(A,k):
    for _ in range(k):P=np.pad(A,1,mode='edge');A=(P[:-2,1:-1]+P[2:,1:-1]+P[1:-1,:-2]+P[1:-1,2:]+4*P[1:-1,1:-1])/8
    return A
def flood(low,seed):
    s=np.zeros_like(low);todo=[seed]
    while todo:
        j,i=todo.pop()
        if 0<=j<low.shape[0] and 0<=i<low.shape[1] and low[j,i] and not s[j,i]:s[j,i]=True;todo+=[(j+1,i),(j-1,i),(j,i+1),(j,i-1)]
    return s
def terrain(out,lat,lon,base,N=281,S=50,lake=None,k=2):
    d=(N-1)/2*S*1.03;dl=d/111132;do=d/(111320*math.cos(math.radians(lat)))
    A,x0,y0,n,_=grab(13,lat+dl,lon-do,lat-dl,lon+do);A=smooth(A.astype(float),k)
    mpp=40075016.7/n/256*math.cos(math.radians(lat));cx,cy=f(lat,lon,n);cx=(cx-x0)*256;cy=(cy-y0)*256
    g=np.arange(N)-(N-1)/2;X=cx+g*S/mpp;Y=(cy+g*S/mpp)[:,None];a=X.astype(int);b=Y.astype(int);u=X-a;v=Y-b
    H=(A[b,a]*(1-u)+A[b,a+1]*u)*(1-v)+(A[b+1,a]*(1-u)+A[b+1,a+1]*u)*v-base
    if lake is not None:
        w=flood(H<lake,(N-1,N//2));H[~w]=np.maximum(H[~w],.8);H[w]=0
        print('water share',w.mean())
    else:H=np.maximum(H,.5)
    q=np.round(H*10).astype('<i2')
    json.dump({"about":f"Heights in decimetres above a base of {base} m, little-endian int16, base64. Rows run north to south, columns west to east.","origin":[lat,lon],"base":base,"size":N,"spacing":S,"heights":base64.b64encode(q.tobytes()).decode()},open(out,'w'),indent=0);print(out,H.min(),H.max());return H
def image(name,z,N,W,S,E,relief,lake=None,stops=None):
    A,X,Y,n,(x0,y0,x1,y1)=grab(z,N,W,S,E);px,py=int((x0-X)*256),int((y0-Y)*256);w,h=int((x1-x0)*256),int((y1-y0)*256);A=A[py:py+h,px:px+w]
    if z>11:A=smooth(A,3)
    gy,gx=np.gradient(np.maximum(A,0));sh=np.clip(1+(gx+gy)*relief,.55,1.35)
    st=stops or [(0,'c9cf9f'),(60,'d8d2a0'),(250,'e0c98f'),(700,'cfab72'),(1400,'b28c5e'),(2300,'cbbba6'),(3500,'ffffff')];sea=[(-3500,'2f7f97'),(-1000,'4a9bb0'),(-150,'7dbcc6'),(0,'a3d3d6')]
    def ramp(v,s):xs=[q[0] for q in s];return np.stack([np.interp(v,xs,[int(q[1][i:i+2],16) for q in s]) for i in (0,2,4)],-1)
    land=A>.4
    if lake:land&=~flood(A<lake[0],(int((f(*lake[1:],n)[1]-Y)*256)-py,int((f(*lake[1:],n)[0]-X)*256)-px))
    im=np.where(land[...,None],ramp(A,st)*sh[...,None],np.array([0x83,0xc0,0xc9]) if lake else ramp(A,sea))
    edge=land^np.roll(land,1,0)|land^np.roll(land,1,1);im[edge]*=.6
    Image.fromarray(np.clip(im,0,255).astype('u1')).save(f'maps/{name}.jpg',quality=84)
    return {"file":f"maps/{name}.jpg","x":(X+px/256)/n,"y":(Y+py/256)/n,"w":w/256/n,"h":h/256/n}
