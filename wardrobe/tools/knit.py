# builds a fine-knit half-zip jumper as a surface: height in cm seen from the front, plus its colour. usage: knit.py name
# x is cm from the centre, y cm down from where the collar meets the shoulder; measured on the owner's flat photo, sleeves re-hung at the sides
import sys,numpy as np,cv2
from scipy.interpolate import PchipInterpolator as P
from scipy.ndimage import gaussian_filter as G,distance_transform_edt as edt
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
C=dict(
 zip=dict(rgb=(45,35,30),seed=8,sheen=.34,rough=.72,half=48,top=9,tall=83,neck=7.6,drop=4.2,collar=(-6.4,5.7,-3.2),shoulder=(19.6,3.7),seam=[(19.6,3.7),(18.7,9),(18.9,15),(20.3,21),(22.6,25)],
  side=[(25,22.6),(32,24.3),(44,25),(55,24.9),(59.4,23.6),(60,23.0),(65,22.3),(70,22.2)],rib=60,hem=70,
  outer=[(19.6,3.7),(27,10.3),(34.4,21.5),(39.9,34.5),(43.2,46),(43.9,53),(42.6,57.3)],inner=[(22.6,25),(25.9,34),(28.9,44),(31.2,52.5),(33.2,58.6)],cuff=((43.9,65.9),(34.6,67.2)),zipto=30.2))
n=sys.argv[1];c=C[n];rng=np.random.default_rng(c['seed']);S=18;X0,Y0=c['half'],c['top'];w,h=2*X0*S,c['tall']*S
yy,xx=np.mgrid[0:h,0:w].astype(np.float32);x=xx/S-X0;y=yy/S-Y0;ax=np.abs(x)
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
both=lambda p:np.maximum(fill(p),fill(mir(p)))
def curve(p,k=90):
  p=np.array(p,float);l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];q=np.linspace(0,l[-1],k);return np.c_[P(l,p[:,0])(q),P(l,p[:,1])(q)]
# ---- outline
nk,dr=c['neck'],c['drop'];sh=np.array(c['shoulder']);t=np.linspace(0,1,40)[:,None];should=np.array([nk,0])*(1-t)+sh*t;should[:,1]-=.2*np.sin(np.pi*t[:,0])
ys=[a for a,_ in c['side']];yq=np.linspace(ys[0],ys[-1],140);side=np.c_[P(ys,[b for _,b in c['side']])(yq),yq];seam=curve(c['seam']);hw=side[-1,0];hx=np.linspace(1,0,40);hem=np.c_[hx*hw,c['hem']+.5*(1-hx**2)]
R=np.vstack([should,seam[1:],side[1:],hem[1:]]);body=fill(np.vstack([R,np.array(mir(R))[::-1]]))
ou,inn=curve(c['outer']),curve(c['inner']);co,ci=map(np.array,c['cuff']);slv=np.vstack([ou,inn[::-1],seam[::-1]]);cf=np.vstack([ou[-1],co,(co+ci)/2+[0.05,.15],ci,inn[-1]]);ext=np.vstack([[[9,2]],ou,inn[::-1],[[13,30]]])
ct_,cw,cd_=c['collar'] # side top, half width at the top, front centre top
k_=np.linspace(0,1,40);csid=np.c_[nk+(cw-nk)*k_**.75,ct_*k_];bt=np.linspace(cw,-cw,60);back=np.c_[bt,ct_+.35*(1-(bt/cw)**2)];yc=dr*np.sqrt(np.clip(1-(np.linspace(-nk,nk,200)/nk)**2,0,1));cb_=np.c_[np.linspace(-nk,nk,200),yc]
col=fill(np.vstack([csid,back[1:],np.array(mir(csid))[::-1],cb_]));sl,cu=both(slv),both(cf);mask=np.maximum.reduce([body,sl,cu,col])
rd=np.clip((G((mask>.5).astype(float),.3*S)-.44)*12+.5,0,1);mask=np.where(y>6,np.minimum(mask,rd),mask)
# ---- volume
def puff(m,hgt,pw):
  f=5;q=cv2.resize(m,(w//f,h//f),interpolation=cv2.INTER_AREA)>.5;i=-np.ones(q.shape,int);i[q]=np.arange(q.sum());r,cc=np.where(q);N=len(r);A,Q,V=[np.arange(N)],[np.arange(N)],[np.full(N,4.)]
  for a,b in((0,1),(0,-1),(1,0),(-1,0)):
    o=i[np.clip(r+a,0,q.shape[0]-1),np.clip(cc+b,0,q.shape[1]-1)];k=o>=0;A.append(np.arange(N)[k]);Q.append(o[k]);V.append(np.full(k.sum(),-1.))
  u=np.zeros(q.shape);u[q]=spsolve(coo_matrix((np.concatenate(V),(np.concatenate(A),np.concatenate(Q)))).tocsc(),np.ones(N));u/=u.max()
  return hgt*np.clip(G(cv2.resize(u.astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC),S*.25),0,1)**pw
Hb=puff(body,8.0,.5);Hs=puff(both(np.vstack([ext[:91],[co,ci],ext[91:]])),5.6,.5)
inb=body>.5;ds=np.minimum(dist(seam),dist(mir(seam)));ln_=np.maximum(line(seam),line(mir(seam)))>.3;H=np.where(inb,Hb,Hs)
ix=edt(~ln_,return_distances=False,return_indices=True);off=G((Hb-Hs)[ix[0],ix[1]],1.8*S);e_=np.exp(-(ds/2.6)**1.3);H=np.where(inb,H-.5*off*e_,H+.5*off*e_)
incol=(col>.5);cuf=(cu>.5)&~inb;rib=inb&(y>c['rib'])
# ---- drape: blouson fullness gathered into the ribs, soft falls, pulls at the underarm, bends in the sleeve
def gather(u,d,reach,a,lam): # u runs along the rib, d is the distance above it
  z=np.zeros_like(u)
  for _ in range(9):
    u0=rng.uniform(u[np.abs(d)<2].min() if (np.abs(d)<2).any() else -20,u[np.abs(d)<2].max() if (np.abs(d)<2).any() else 20);L=reach*rng.uniform(.5,1.2);z+=a*rng.uniform(.5,1.1)*np.exp(-((u-u0-d*rng.uniform(-.06,.06))/(lam*(1+.05*np.maximum(d,0))))**2)*np.exp(-np.maximum(d,0)/L)
  return z
up=c['rib']-y;plain=inb&~rib&~incol;H+=(gather(x,up,13,.62,.9)+gather(x,up,24,.78,1.5)+gather(x,up,7,.30,.5))*plain*np.clip(ss(-.1,1.1,up),0,1)
H+=(nz(14,2.0,1)*.34+nz(24,3.6,1)*.55)*ss(12,38,y)*plain*ss(0,5,up)
H+=1.1*ss(0,5,up)*(1-ss(5,22,up))*plain*.5
arm=np.array(c['seam'][-1]);ax_=(co+ci)/2-(ou[-1]+inn[-1])/2;L_=np.hypot(*ax_);ax_/=L_;m0=(ou[-1]+inn[-1])/2
for s_ in(-1,1):
  X=x*s_;ox,oy=arm-np.array([.5,0])
  for a0,am,wd,le in((.2,.30,1.0,15),(.55,.28,1.2,13),(-.5,.24,1.2,17),(-.95,.22,1.4,20)):
    a1=a0+rng.uniform(-.12,.12);u=-(X-ox);v=-(y-oy);r=u*np.cos(a1)+v*np.sin(a1);q=-u*np.sin(a1)+v*np.cos(a1)+.03*r*r*rng.uniform(-.5,.5)
    H+=2.0*am*rng.uniform(.7,1.2)*np.exp(-(q/(wd*(.6+.05*np.maximum(r,0))))**2)*ss(.3,4,r)*(1-ss(le*.4,le,r))*inb*~incol
  slm=(~inb)&(X>0)&~cuf;d=-((X-m0[0])*ax_[0]+(y-m0[1])*ax_[1]);u=(X-m0[0])*ax_[1]-(y-m0[1])*ax_[0]
  for lam,a,re in((.55,.30,6),(1.0,.48,12)):
    g=np.zeros_like(x)
    for _ in range(6):g+=a*rng.uniform(.5,1.1)*np.exp(-((u-rng.uniform(-4.5,4.5)-d*rng.uniform(-.1,.1))/(lam*(1+.06*np.maximum(d,0))))**2)*np.exp(-np.maximum(d,0)/(re*rng.uniform(.6,1.2)))
    H+=g*slm*ss(-.1,1,d)
  for yk,aa in((31,.5),(36,-.35),(27,.4),(43,.35),(17,.35)): # bends across the sleeve
    xk=float(np.interp(yk,inn[:,1],inn[:,0])) if yk>25 else 24;a1=rng.uniform(.25,.75);r=(X-xk)*np.cos(a1)+(y-yk)*np.sin(a1)*-1;q=(X-xk)*np.sin(a1)+(y-yk)*np.cos(a1);H+=.9*aa*np.exp(-(q/1.15)**2)*np.exp(-((r-4)/5.)**2)*slm
# ---- construction: linked armhole seam, ribs
H-=.10*np.exp(-(ds/.08)**2)*(y>3);H+=.07*np.exp(-((ds-.4)/.28)**2)*inb
P_=.24;ribs=np.zeros((h,w),np.float32)
ribs=np.where(rib,np.sin(2*np.pi*x*np.interp(y,ys,[b for _,b in c['side']])**0/P_),ribs)
for s_ in(-1,1):
  X=x*s_;u=(X-m0[0])*ax_[1]-(y-m0[1])*ax_[0];ribs=np.where(cuf&(X>0),np.sin(2*np.pi*u/P_),ribs)
for m,d in((rib,c['rib']-y),):H+=-.10*np.exp(-(d/.10)**2)*inb-.16*ss(-.05,.15,-d)*m
Xa=ax;dc=-((Xa-m0[0])*ax_[0]+(y-m0[1])*ax_[1]);H+=(-.10*np.exp(-(dc/.10)**2)*(~inb)-.14*cuf)*(Xa>28)
H-=.12*np.exp(-np.minimum(edt(mask>.5)/S,9)/.13)
# ---- stand collar: a soft cone around the neck, its opening dipping at the front
wd=np.interp(y,[ct_,ct_*.45,0,dr],[cw,cw+(nk-cw)*.37,nk,nk*1.0]);base=G(np.where(incol,0,H),.9*S)/np.maximum(G(((mask>.5)&~incol).astype(float),.9*S),2e-2)
mid=float(H[int((dr+1+Y0)*S),w//2]);Hc=mid-3.6+3.9*np.sqrt(np.clip(1-(x/(wd+.25))**2,0,1))+.06*np.maximum(-y,0)+nz(2.5,1.6,1)*.05
yf=ct_+(cd_-ct_)*np.sqrt(np.clip(1-(x/(cw-.15))**2,0,1))**1.0;hole=incol&(ax<cw-.15)&(y<yf);cf_=incol&~hole
dcs=dist(cb_);H=np.where(cf_,Hc,H);H-=.13*np.exp(-(dcs/.09)**2)*(ax<nk+.1)*(y>-1.5)
H=np.where(cf_,H+.14*np.exp(-((y-yf-.18)/.16)**2)*(ax<cw),H) # rolled top edge
Hi=mid-3.6-1.5-1.6*np.sqrt(np.clip(1-(x/cw)**2,0,1));H=np.where(hole,Hi,H)
# curved ribs on the collar follow its cone
ribs=np.where(incol,np.sin(2*np.pi*np.arcsin(np.clip(x/(wd+.25),-1,1))*wd/P_)*ss(1.,.72,ax/(wd+.25)),ribs)
# ---- zip hidden between two plain bands
zt,zb=cd_,c['zipto'];inz=(y>yf)&(y<zb);ba=.95;lo=ss(zb+.25,zb-.1,y)*(y>yf-.05)
H+=(.13*ss(ba+.05,ba-.1,ax)*lo-.08*np.exp(-((ax-ba-.08)/.08)**2)*lo*(y<zb+.1)-.34*np.exp(-(ax/.11)**2)*inz*(y<zb-.9)+.09*np.exp(-((ax-.3)/.13)**2)*lo)
H-=.10*np.exp(-((y-zb-.1)/.09)**2)*(ax<ba+.1)
bandm=(ax<ba)&inz;H+=.012*np.sin(2*np.pi*y/.2)*bandm*(ax>.5);ribs=np.where(bandm,0,ribs);H+=ribs*.030*np.where(hole,.5,1)
# ---- colour: heathered wool, fine stitch columns
tex=G(rng.standard_normal((h,w)),.7)*.45+G(rng.standard_normal((h,w)),(2.0,.6))*.35;tex/=tex.std();wal=np.sin(2*np.pi*(x+.03*nz(3,3,1))/.165)*(ribs==0)
alb=np.array(c['rgb'],np.float32)[None,None]*np.exp(.075*tex+.012*nz(.6,.6,1)+.028*wal+.13*ribs*(ribs!=0))[...,None]
alb*=np.where(hole,.62-.15*ss(-5.6,-3.5,y),1)[...,None];teeth=(ax<.07)&inz&(y<zb-.9);alb=np.where(teeth[...,None],alb*.45,alb)
ao=np.clip(G(H,.14*S)-H,0,.25)*(mask>.5)*(edt(mask>.5)/S>.4)*~hole;alb=alb*(1-np.clip(ao*2.2,0,.5))[...,None];H+=np.where(~hole,np.clip(tex,-2,2)*.004,0)
# ---- silver slider and its slim pull, hanging a little to the side
mat=np.zeros((h,w),np.uint8)
def metal(m,d,lift,tone):
  global H,alb,mat
  H=np.where(m,Ht+lift+d,H);alb=np.where(m[...,None],np.array(tone,np.float32),alb);mat=np.where(m,1,mat).astype(np.uint8)
Ht=float(G(H,.3*S)[int((cd_+1.2+Y0)*S),w//2]);sy=cd_+.55;e=np.maximum(ax/.24,np.abs(y-sy)/.42);metal(e<1,.14*np.sqrt(np.clip(1-e**2,0,1)),.28,(196,192,184))
an=.16;u=x*np.cos(an)+(y-sy-.15)*np.sin(an);v=-x*np.sin(an)*-1*-1+(y-sy-.15)*np.cos(an);hwz=.085+.07*ss(1.1,1.75,v);m=(np.abs(u)<hwz)&(v>0)&(v<1.8);shd=G(np.roll(m.astype(np.float32),(3,2),(0,1)),2.2);alb=alb*(1-.45*shd*(mat==0))[...,None];metal(m,.10*np.sqrt(np.clip(1-(u/hwz)**2,0,1)),.46,(206,203,197))
np.savez(f'store/{n}-h.npz',H=H.astype(np.float32),alb=np.clip(alb+rng.random((h,w,1)),0,255).astype(np.uint8),mat=mat,mask=mask.astype(np.float32),S=S,rgb=np.array(c['rgb']),sheen=c['sheen'],rough=c['rough'])
