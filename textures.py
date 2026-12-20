"""Bake seamless stone relief, clouds, and weathering for the renderer."""
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt
from PIL import Image, ImageDraw
from pathlib import Path
Path('assets').mkdir(exist_ok=True)
rng=np.random.default_rng(468)
def field(w,h,n,m=None,order=3):
    m=m or n
    g=rng.normal(size=(m,n))
    return map_coordinates(g,np.mgrid[0:m:h*1j,0:n:w*1j],order=order,mode="grid-wrap",output=np.float32)
def fbm(w,h,n,steps=7,p=.58):
    return sum(field(w,h,n*2**i,int(n*h/w*2**i))*p**i for i in range(steps))
def save(name,im,q=92):
    Image.fromarray(np.clip(im,0,255).astype("uint8")).save('assets/'+name+'.jpg',quality=q,subsampling=0,optimize=True)

# A cloud bank with wind shear, darker cloud undersides and feathered edges
W,H=3072,768
y,x=np.indices((H,W),dtype=np.float32)
warp=fbm(W,H,16,6,.53)
curl=fbm(W,H,24,6,.51)
cloud=fbm(W,H,20,8,.63)
cloud=map_coordinates(cloud,[y+10*curl+8*warp,x+23*warp],order=1,mode='grid-wrap')
cloud+=.5*fbm(W,H,44,6,.62)
ch=gaussian_filter(cloud,4)-np.roll(gaussian_filter(cloud,6),-11,axis=0)
save('sky',np.stack([128+cloud*40,127+40*ch,127+curl*46],2),93)
N=512
save('weather',np.stack([124+fbm(N,N,i)*39 for i in (5,13,29)],2),90)
N=1024
grain=fbm(N,N,24,6,.68)
noise=fbm(N,N,8,8,.64)
fine=rng.normal(size=(N,N))
Y,X=np.indices((N,N),dtype=np.float32)
def stone(name,rows,c):
    # Variable coursing with broken edges and worn corners
    h=N//rows
    idmap=np.zeros((N,N))
    for i in range(rows):
        w=np.round(rng.uniform(.72,1.28,c)*N/c)
        w=(w*N/w.sum()).astype(int)
        w[-1]+=N-w.sum()
        start=rng.integers(N)
        idmap[h*i:h*(i+1)]=np.roll(np.repeat(np.arange(c)+c*i,w),start)
    offx=fbm(N,N,32,6,.73)
    offy=fbm(N,N,32,6,.73)
    ids=map_coordinates(idmap,[Y+1.25*offy,X+1.25*offx],order=0,mode='grid-wrap').astype(int)
    cracks=(ids!=np.roll(ids,1,axis=0))|(ids!=np.roll(ids,1,axis=1))
    d=distance_transform_edt(~np.pad(cracks,128,mode='wrap'))[128:-128,128:-128]
    d=gaussian_filter(d,1.45,mode='wrap')
    d=d+np.minimum(0,noise-1.1)*np.exp(-d*.08)*2.2+.7*grain
    base=np.clip(d/11,0,1)**.55
    surface=np.clip(grain*.24+noise*.38,-1,1)
    flakes=np.round(surface*4)/4
    height=base*5.2+.75*surface+flakes*.8+fine*.12+noise*.37+grain*.16
    height+=rng.normal(size=c*rows)[ids]*.62
    # Thin field fractures
    faults=np.abs(fbm(N,N,9,7,.54))
    fault=np.maximum(.0,(.045-faults)*20)*np.clip(noise+.1,0,1)
    height-=fault*1.8
    dy,dx=np.gradient(gaussian_filter(height,.8,mode="wrap"))
    lum=93+base*55+noise*7+grain*6+fine*7+11*rng.normal(size=c*rows)[ids]-fault*39
    lum*=.61+.39*np.clip((d+3)*.19,0,1)
    lum+=np.clip(12*(height-gaussian_filter(height,3,mode='wrap')),-27,17)
    save(name,np.stack([lum,128+dx*72,128+dy*72],2),95)
stone('paving',8,6)
stone('brick',16,9)
