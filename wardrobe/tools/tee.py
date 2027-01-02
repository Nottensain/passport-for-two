# builds a T-shirt as a surface: height in cm seen from the front, plus its colour. Replaces steps 1 to 4. usage: tee.py name
# x is cm from the centre, y cm down from where collar meets shoulder; all points measured on the owner's own flat photo
import sys,numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from scipy.interpolate import PchipInterpolator as P
from scipy.ndimage import gaussian_filter as G,distance_transform_edt as edt
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
C=dict(
 uu=dict(rgb=(36,35,41),seed=12,sheen=.28,rough=.66,half=48,neck=10.2,drop=6.6,back=-1.7,band=2.3,bband=2.3,rib=1,shoulder=(24.5,3.5),seam=[(24.5,3.5),(23.2,9),(22.9,14.5),(24,20),(27,24.4)],
  cuff=((44.2,16),(36.0,30.2)),roll=0,cuffst=2.6,side=[(24.4,27.0),(36,27.0),(48,27.1),(58,27.3),(67,27.7)],hem=(67,67.5),stitch=(2.6,),label=dict(x=-2.7,y=1.9,w=4.6,h=1.5,text='',art='uniqlo',tab=1,tabx=.1)),
 cos=dict(rgb=(31,33,38),seed=27,sheen=.28,rough=.66,half=46,neck=10.2,drop=7.9,back=-.4,band=1.4,bband=1.3,rib=.6,shoulder=(22.2,3.6),seam=[(22.2,3.6),(21.5,9),(21.5,14),(23,20),(26,26)],
  cuff=((38.4,15.2),(31.6,28.6)),roll=0,cuffst=2.0,side=[(26,26),(36,25.5),(50,25.9),(62,26.7),(70,27.2)],hem=(70,70.5),stitch=(2.0,),label=dict(x=-2.2,y=1.7,w=4.4,h=1.3,text='COS',fs=.72,dark=1,tab=1,tabx=-2.9,taby=1.25,tabh=1.7)),
 topman=dict(rgb=(35,34,36),seed=4,sheen=.30,rough=.62,neck=8.0,drop=8.0,back=1.0,band=1.1,shoulder=(21.3,4.2),seam=[(21.3,4.2),(20.9,9),(20.9,14),(21.7,19),(23.5,23.3)],
  cuff=((32.3,12.4),(28.0,24.2)),roll=2.5,side=[(23.3,23.4),(34,23.0),(42,22.8),(53,23.1),(65,23.7),(74,24.0)],hem=(74,83.5),stitch=(1.6,2.1),label=dict(x=-1.2,y=2.5,w=4.3,h=2.3,text='TOPMAN',tab=1)))
n=sys.argv[1];c=C[n];rng=np.random.default_rng(c['seed']);S=18;X0,Y0=c.get('half',35),3;w,h=2*X0*S,(90 if c['hem'][1]>75 else 77)*S
yy,xx=np.mgrid[0:h,0:w].astype(np.float32);x=xx/S-X0;y=yy/S-Y0;ax=np.abs(x);sg=np.sign(x)+(x==0)
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def nz(sy,sx,a):
  f=6;z=G(rng.standard_normal((h//f+1,w//f+1)),(sy*S/f,sx*S/f));return cv2.resize((z/z.std()).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)*a
px8=lambda p:np.int32([[round((a+X0)*S*8),round((b+Y0)*S*8)] for a,b in p])
def fill(p):
  m=np.zeros((h,w),np.uint8);cv2.fillPoly(m,[px8(p)],255,cv2.LINE_AA,3);return m.astype(np.float32)/255
def line(p,t=1):
  m=np.zeros((h,w),np.uint8);cv2.polylines(m,[px8(p)],False,255,t,cv2.LINE_AA,3);return m.astype(np.float32)/255
dist=lambda p:edt(line(p)<.3)/S
mir=lambda p:[(-a,b) for a,b in p]
def curve(p,k=80):
  p=np.array(p,float);l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];q=np.linspace(0,l[-1],k);return np.c_[P(l,p[:,0])(q),P(l,p[:,1])(q)]
# ---- outline
nk,dr=c['neck'],c['drop'];sh=np.array(c['shoulder']);ct,cb=map(np.array,c['cuff']);seam=curve(c['seam']);sd=c['side'];ys=[a for a,_ in sd];side=np.c_[P(ys,[b for _,b in sd])(np.linspace(ys[0],ys[-1],60)),np.linspace(ys[0],ys[-1],60)]
t=np.linspace(0,1,40)[:,None];should=np.array([nk,0])*(1-t)+sh*t;should[:,1]-=.15*np.sin(np.pi*t[:,0])
hc,hb=c['hem'];hx=np.linspace(1,0,60);hw=sd[-1][1];hemr=np.c_[hx*hw,hc+(hb-hc)*(1-hx**2.3)]
bodyR=np.vstack([should,seam[1:],side[1:],hemr[1:]]);body=fill(np.vstack([bodyR,np.array(mir(bodyR))[::-1]]))
top=sh*(1-t)+ct*t+np.c_[np.sin(np.pi*t)*.5,-np.sin(np.pi*t)*.5];arm=np.array(c['seam'][-1],float);und=cb*(1-t)+arm*t+np.c_[0*t,-np.sin(np.pi*t)*.5]
slv=np.vstack([top,und,seam[::-1]]);ext=np.vstack([[[10,2]],top,und,[[14,30]]]) # ext runs on under the body so the sleeve keeps its roundness at the seam
sl=np.maximum(fill(slv),fill(mir(slv)));mask=np.maximum(body,sl);rd=np.clip((G((mask>.5).astype(float),.42*S)-.44)*14+.5,0,1);mask=np.where(y>6,np.minimum(mask,rd),mask) # no knife-sharp corners
# ---- volume: inflate each part like a soft cushion
def puff(m,hgt,pw):
  f=5;q=cv2.resize(m,(w//f,h//f),interpolation=cv2.INTER_AREA)>.5;i=-np.ones(q.shape,int);i[q]=np.arange(q.sum());r,cc=np.where(q);N=len(r);R,Q,V=[np.arange(N)],[np.arange(N)],[np.full(N,4.)]
  for a,b in((0,1),(0,-1),(1,0),(-1,0)):
    o=i[np.clip(r+a,0,q.shape[0]-1),np.clip(cc+b,0,q.shape[1]-1)];k=o>=0;R.append(np.arange(N)[k]);Q.append(o[k]);V.append(np.full(k.sum(),-1.))
  u=np.zeros(q.shape);u[q]=spsolve(coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(Q)))).tocsc(),np.ones(N));u/=u.max()
  return hgt*np.clip(G(cv2.resize(u.astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC),S*.25),0,1)**pw
Hb=puff(body,8.2,.5);Hs=np.maximum(puff(fill(ext),6.0,.5),puff(fill(mir(ext)),6.0,.5))
wb=G(body,.5*S)*(np.minimum(edt(body>.5),99)>0);ds=np.minimum(dist(seam),dist(mir(seam)));inb=body>.5
H=np.where(inb,Hb,Hs);ln_=(np.maximum(line(seam),line(mir(seam)))>.3) # the two parts meet at one height, and ease into each other
ix=edt(~ln_,return_distances=False,return_indices=True);off=G((Hb-Hs)[ix[0],ix[1]],1.8*S);e_=np.exp(-(ds/2.6)**1.3);H=np.where(inb,H-.5*off*e_,H+.5*off*e_)
# ---- drape: soft falls from the chest, pulls from the underarm, wrinkles in the sleeve
H+=(nz(13,1.7,1)*.52+nz(24,3.2,1)*.85+nz(6,4.2,1)*.34)*ss(12,40,y)*np.where(inb,1,0)*(.5+.5*ss(18,60,y))
for s_ in(-1,1):
  X=x*s_;ox,oy=arm-np.array([.6,0])
  for a0,am,wd,le in((.25,.34,1.0,15),(.62,.30,1.1,13),(-.5,.26,1.2,17),(-.95,.24,1.3,20)):
    a1=a0+rng.uniform(-.12,.12);u=-(X-ox);v=-(y-oy);r=u*np.cos(a1)+v*np.sin(a1);q=-u*np.sin(a1)+v*np.cos(a1)+.03*r*r*rng.uniform(-.5,.5)
    H+=2.5*am*rng.uniform(.7,1.2)*np.exp(-(q/(wd*(.6+.05*np.maximum(r,0))))**2)*ss(.3,4,r)*(1-ss(le*.4,le,r))*inb
  d0=(ct+cb)/2-(sh+arm)/2;d0=d0/np.hypot(*d0);r=(X-sh[0])*d0[0]+(y-sh[1])*d0[1];q=-(X-sh[0])*d0[1]+(y-sh[1])*d0[0]
  for k in range(4):
    r0=rng.uniform(1,8);q0=rng.uniform(4,15);a1=rng.uniform(-.5,.5);H+=.42*np.exp(-(((r-r0)*np.cos(a1)+(q-q0)*np.sin(a1))/.8)**2-((-(r-r0)*np.sin(a1)+(q-q0)*np.cos(a1))/3.5)**2)*(~inb)*(X>0)
# ---- construction
H-=.09*np.exp(-(ds/.07)**2);H+=.06*np.exp(-((ds-.35)/.3)**2)*inb
thr=np.zeros((h,w),np.float32)
def stitch(p,dep=.05,step=.3):
  global H,thr
  p=np.array(p,float);l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];f=lambda q:np.c_[np.interp(q,l,p[:,0]),np.interp(q,l,p[:,1])];m=np.zeros((h,w),np.float32);q=np.arange(0,l[-1],step)
  for a,b in zip(f(q),f(q+step*.6)):m=np.maximum(m,line([a,b]))
  thr=np.maximum(thr,G(m,.6));H=H-dep*2.6*G(m,.7)-.07*np.clip(G(line(p,2),2.5)*3,0,1)
for o in c['stitch']:
  e=hemr-np.c_[0*hx,o+0*hx];e[:,0]-=.0;stitch(np.vstack([e,np.array(mir(e))[::-1]]))
H-=.10*np.exp(-np.minimum(edt(mask>.5)/S,9)/.12)
cd=(cb-ct)/np.hypot(*(cb-ct));nrm=np.array([cd[1],-cd[0]]);nrm=nrm if nrm@(sh-ct)>0 else -nrm
for s_ in(-1,1): # flat cuff, stitched
  if c.get('cuffst'):stitch((np.array([ct,cb])+nrm*c['cuffst'])*[s_,1])
for s_ in(-1,1) if c['roll'] else (): # rolled cuff: a doubled band standing off the sleeve
  X=x*s_;r=(X-ct[0])*nrm[0]+(y-ct[1])*nrm[1];al=(X-ct[0])*cd[0]+(y-ct[1])*cd[1];ed=c['roll']+.22*np.sin(al*.42+s_)-r;m=(~inb)&(X>0);H+=m*(.42*ss(-.03,.16,ed)-.16*np.exp(-np.maximum(-ed,0)/.28)*(ed<0)+.10*np.exp(-((ed-.25)/.25)**2)-.12*np.exp(-np.maximum(r,0)/.18))
# ---- collar
def ell(a,b,y0,k=2.15):return ax/a,(y-y0)/b,k
yo=dr*np.clip(1-np.clip(ax/nk,0,1)**2.25,0,1)**.62;yb=c['back']*(1-np.clip(ax/nk,0,1)**2);bb=c.get('bband',1.);op=(ax<nk)&(y<yo)
edge=np.c_[np.linspace(-nk,nk,300),dr*np.clip(1-np.abs(np.linspace(-1,1,300))**2.25,0,1)**.62];dc=dist(edge);bw=c['band']
front=op&(dc<bw);hole=op&(dc>=bw)&(y>yb)
tex=G(rng.standard_normal((h,w)),.75)*.45+G(rng.standard_normal((h,w)),(2.4,.6))*.35;tex=tex/tex.std()
alb=np.array(c['rgb'],np.float32)[None,None]*np.exp(.085*tex+.03*nz(.5,.5,1))[...,None]
alb=alb*(1+.55*np.clip(thr*1.6,0,1))[...,None]
nb=.6*max(1,bw/1.1);near=G(np.where(op,0,H),nb*S)/np.maximum(G((~op&(mask>.5)).astype(float),nb*S),1e-3) # reach grows with the collar's width
H=np.where(front,near+.30*np.sqrt(np.clip(1-(2*dc/bw-1)**4,0,1))+.02*np.sin(ax*0+2*np.pi*np.arctan2(y+2,x)*26)*0,H);H-=.16*np.exp(-(dc/.07)**2)*~hole
if c.get('rib'): # fine ribs across the collar, front and inside back
  lc=np.r_[0,np.cumsum(np.hypot(*np.diff(edge,axis=0).T))];iy,jx=edt(line(edge)<.3,return_distances=False,return_indices=True);arcl=np.interp(jx/S-X0,edge[:,0],lc);rb=np.sin(2*np.pi*G(arcl,1)/.24);H+=front*rb*.012*c['rib'];alb=alb*(1+.07*c['rib']*rb*front)[...,None]
H=np.where(~op,H-.05*np.exp(-np.maximum(dc-.0,0)/.25),H)
ex=y-yb;Hi=near.mean()*0+Hb[int((dr+Y0)*S),w//2]-7.5+1.2*ss(0,6,ex)-2*(ax/nk)**2;Hi+=.25*np.exp(-((ex-bb/2)/(.42*bb))**4)+.12*np.exp(-((ex-bb-.5)/.42)**4)
H=np.where(hole,Hi-.1*np.exp(-(x/.06)**2)*(ex>2),H);al2=alb*(.92-.35*np.exp(-(dc-bw)/.5)-.12*(ax/nk)**2)[...,None];al2=np.where(((ex>bb+.05)&(ex<bb+.95))[...,None],al2*1.18,al2);alb=np.where(hole[...,None],al2,alb)
mask=np.where((ax<nk)&(y<yo),np.clip(ex*S+.5,0,1),mask).astype(np.float32);mat=np.zeros((h,w),np.uint8)
ao=np.clip(G(H,.14*S)-H,0,.25)*(mask>.5)*(edt(mask>.5)/S>.4)*~hole;alb=alb*(1-np.clip(ao*2.6,0,.5))[...,None]
L=c.get('label')
if L: # woven label with the brand name, and the small size tab behind it
  def tag(a,b,wi,he,txt,ang,lift,tone,art=None):
    global H,alb,mat
    q=12;im=Image.new('L',(int(wi*S*q/3),int(he*S*q/3)),0);d=ImageDraw.Draw(im);k=S*q/3
    if txt:
      fs=int(L.get('fs',.40)*k);ft=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',fs) if __import__('os').path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf') else ImageFont.load_default(fs);st=wi*.70/max(len(txt)-1,1)
      for i,ch in enumerate(txt):d.text(((wi*.15+i*st)*k,he*.5*k),ch,255,font=ft,anchor='mm')
    if art=='uniqlo': # two dark squares on a white tape
      f_=lambda z:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',int(z*k));z=.86;yy0=he*.5-z/2
      for bx in(wi/2-z-.09,wi/2+.09):d.rectangle([bx*k,yy0*k,(bx+z)*k,(yy0+z)*k],fill=255)
      a0=wi/2-z/2-.09
      for s1,dy in(('UNI',.27),('QLO',.60)):d.text((a0*k,(yy0+dy)*k),s1,0,font=f_(.30),anchor='mm')
      d.text(((wi/2+z/2+.09)*k,he*.5*k),'U',0,font=f_(.70),anchor='mm')
    im=np.array(im).astype(np.float32)/255;u=(x-a)*np.cos(ang)+(y-b)*np.sin(ang);v=-(x-a)*np.sin(ang)+(y-b)*np.cos(ang)-.10*(1-(2*u/wi-1)**2)*-1
    cutc=.45*np.clip(v,0,9) if art else 0;m=(u>cutc)&(u<wi-cutc)&(v>0)&(v<he)&hole;s_=cv2.remap(G(im,1.2),(u*k).astype(np.float32),(v*k).astype(np.float32),cv2.INTER_LINEAR);H=np.where(m,Hi+lift+.06*np.sin(u*1.3),H);mat=np.where(m,4 if L.get('dark') else 3,mat).astype(np.uint8)
    col=np.array([232,231,228],np.float32)*tone*(1+.02*np.sin(2*np.pi*v/.11))[...,None]*(1-.82*s_)[...,None]
    if L.get('dark'):col=np.array([62,63,69],np.float32)*(1-s_)[...,None]+np.array([255,250,240],np.float32)*s_[...,None]
    alb=np.where(m[...,None],col,alb)
    sh_=np.clip(G(m.astype(np.float32),.25*S)-m,0,1)*hole*(mat==0);alb=alb*(1-.5*sh_)[...,None]
  if L.get('tab'):tag(L['x']+L['w']+L.get('tabx',-.1),L['y']+L.get('taby',.5 if not L.get('art') else .1),1.1,L.get('tabh',1.5 if not L.get('art') else 1.1),'',.10,.25,.92)
  tag(L['x'],L['y'],L['w'],L['h'],L['text'],.03,.42,1,L.get('art'))
H=H+np.where((mat==0)&~hole,np.clip(tex,-2,2)*.0035,0)
np.savez(f'store/{n}-h.npz',H=H.astype(np.float32),alb=np.clip(alb,0,255).astype(np.uint8),mat=mat,mask=mask,S=S,rgb=np.array(c['rgb']),sheen=c.get('sheen',.14),rough=c.get('rough',.88))
