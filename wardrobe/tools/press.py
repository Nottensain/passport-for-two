# draws one pair of trousers as a pressed, front-on shop photo. usage: press.py name
import sys,numpy as np,cv2
from PIL import Image
from scipy.interpolate import PchipInterpolator as P
from scipy.ndimage import gaussian_filter as G
C=dict( # measured in cm from each pair's own photos; colours read against the white labels and linings
 taupe=dict(rgb=(171,156,140),mac=(.70,.80),pxcm=120,cr=32.3,crease=1,pleat=1,ptop=9.7,pend=16,fly=22,tab='round',end=-5.3,btn=None,adj=1,pocket=(16.6,18.8),loops=(),lin=(236,232,222),stripe=1),
 grey=dict(rgb=(118,117,112),weave='tick',cr=34.4,crease=.25,fly=21.3,tab='rsoft',end=-4.9,btn=(-3.6,(74,66,60)),pocket=(19.2,16),loops=(8.4,19.6),lin=(236,234,228),stripe=1),
 navy=dict(rgb=(63,69,92),mac=(.42,.06),pxcm=115,cr=30.8,crease=.6,fly=20,tab='point',end=-4.9,btn=(-3.3,(58,40,30)),pocket=(18.4,20.5),inset=.75,loops=(8.8,),lin=(232,225,208),stripe=1),
 olive=dict(rgb=(98,91,72),mac=(.55,.62),pxcm=100,cr=34.6,crease=.75,fly=18.6,tab='soft',end=-.8,btn=(.9,(36,34,31)),pocket=(17.7,17.2),loops=(8.9,),lin=(38,38,40),stripe=0),
 milano=dict(rgb=(35,36,44),sc=(21,26.5),weave='twill',cr=28.6,crease=.7,sheen=.28,rough=.62,fly=17.5,tab='soft',end=-6.2,btn=None,hook=1,adj=1,metal=(165,160,155),pocket=(15.4,17.2),inset=.5,loops=(),lin=(30,30,35),stripe=0),
 chino=dict(rgb=(41,41,46),sc=(20,25.5),weave='twill',tw=.3,sheen=.22,rough=.68,drape=1.6,cr=29,crease=.35,fly=19.5,tab='rsoft',end=-5.1,btn=(-3.7,(36,37,42)),pocket=(17,17),loops=(7.2,),lin=(28,29,33),stripe=0),
 arket=dict(rgb=(45,46,64),sc=(20.5,23.5),weave='twill',tw=.10,sheen=.2,rough=.7,drape=1.35,cr=30.5,crease=.05,fly=20,tab='soft',end=-.7,btn=(.6,(34,35,44)),pocket=(17.9,18),loops=(6.8,19),lin=(232,230,224),stripe=0),
 mango=dict(rgb=(42,44,58),sc=(20.5,23.5),weave='twill',tw=.12,nap=.7,sheen=.24,rough=.62,drape=1.5,cr=30,crease=.75,fly=20,tab='soft',end=-5.5,btn=(-3.9,(66,68,74)),pocket=(18.2,17.5),loops=(8.2,),lin=(44,46,58),stripe=0),
 linen=dict(rgb=(222,220,213),sc=(19.5,22.5),weave='linen',drape=1.9,pdark=.12,cr=33,crease=.12,pleat=1,ptop=11.3,pend=15,fly=24,tab='point',end=-6.9,btn=(-5.1,(226,221,210)),pocket=(17.9,17),loops=(10.2,19),lin=(160,146,128),stripe=0),
 uniqlo=dict(nap=.5,rgb=(153,143,128),sc=(22.8,23.5),weave='twill',tw=.08,drape=1.05,cr=29.5,crease=.05,fly=19.5,tab='soft',end=-.7,btn=(.6,(62,44,34)),pocket=(18.3,18),loops=(9.3,19.2),lin=(158,146,126),stripe=0),
 laurier=dict(rgb=(52,54,66),sc=(22,25.5),mac=(.06,.42),pxcm=178,grain=.16,fleck=.17,sheen=.24,rough=.66,cr=30,crease=.08,fly=17.5,tab='soft',end=-.9,btn=(.5,(33,34,38)),pocket=(16.1,17.4),loops=(7.9,),lin=(46,45,48),stripe=0,label=(9.4,14.6,('FRANK & OAK','RUE ST-VIATEUR'))),
 herring=dict(rgb=(62,62,62),weave='her',cr=35.3,crease=.35,fly=19.4,tab='soft',end=-.8,btn=(.6,(34,33,33)),pocket=(18.4,17.4),loops=(8.2,),lin=(44,40,41),stripe=0))
n=sys.argv[1];c=C[n];rng=np.random.default_rng(7)
S=22;L=104; # sc: photo pixels per cm at waist and at hem, for a photo taken from the foot end, where hems look too wide
W,H=60,111;X0,Y0=30,3.2;w,h=W*S,H*S
yy,xx=np.mgrid[0:h,0:w].astype(np.float32);x=xx/S-X0;y=yy/S-Y0;ax=np.abs(x);sd=np.sign(x)+(x==0)
CR=c['cr'];Z=np.load(f'store/{n}-w.npz');Wq=Z['W']/(np.linspace(*c['sc'],len(Z['W'])) if c.get('sc') else Z['mask'].shape[0]/107.);hw=float(Wq[0])
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
xi_=P([-5,CR,CR+1.5,CR+5,62,L+5],[0,0,.22,.55,1.4,2.4])
from scipy.ndimage import gaussian_filter1d as g1
Wq=g1(Wq,70,mode='nearest');wf=lambda v:np.interp(np.clip(v,0,L)/L*(len(Wq)-1),np.arange(len(Wq)),Wq)
hv=.955;kn=[0,10,CR*.72,CR+6,62,84,L];xw=[hw,0,0,0,0,0,0]
for q_ in range(1,7):xw[q_]=float(wf(kn[q_]))*hv+float(xi_(kn[q_]))
xw[2]=max(xw[2],xw[1]+.7);xw[3]=min(xw[3],xw[2]+.1);xw[4]=min(xw[4],xw[3]-.5)
xo_=P([-5,0,4]+kn[1:]+[L+5],[hw,hw,hw+.45]+xw[1:]+[xw[-1]])
Y=y[:,0];xo=g1(xo_(Y),2.2*S,mode='nearest')[:,None].astype(np.float32);xi=xi_(Y)[:,None].astype(np.float32)
mid=(xi+xo)/2;ptop=c.get('ptop',9.2);k=ss(4,40,y[:,:1]);xc=ptop*(1-k)+mid*k
dip=1-np.clip(ax/hw,0,1)**2;ftop=1.5*dip;btop=-1.15*dip;WB=ftop+4.0
hemy=L+.55*np.sin(np.clip((ax-xi)/(xo-xi),0,1)*np.pi)
px=lambda d:np.clip(d*S+.5,0,1) # distance in cm -> coverage
mask=px(xo-ax)*px(hemy-y)*px(y-btop)*np.where(y>CR,px(ax-xi),1)
# ---- cloth
def tex():
  u=x-np.where(y>CR,sd*(mid-mid[int((CR+Y0)*S)]),0)*ss(CR,CR+20,y);v=y
  if c.get('weave')=='her':
    col=.56;q=u/col;i=np.floor(q);f=q-i;up=np.where(i%2==0,f,1-f)
    t=np.sin(2*np.pi*(v/.30+up*col/.30*.95));t=np.tanh(1.6*t)*.62*(1-.5*np.exp(-np.minimum(f,1-f)/.07))
    return t+G(rng.standard_normal((h,w)),.7)*.42+G(rng.standard_normal((h,w)),(3,1))*.35
  if c.get('weave')=='tick': # light yarn floats on a dark ground, every other row offset
    P_=.19;R_=np.floor(v/(P_*.8));f=(u/P_+.5*(R_%2))%1-.5;e=(v/(P_*.8))%1-.5;t=np.exp(-(f/.24)**2-(e/.34)**2);t=t-t.mean();amp=1+.35*G(rng.standard_normal((h,w)),3)*8
    return t*1.5*amp+G(rng.standard_normal((h,w)),.8)*.30+G(rng.standard_normal((h,w)),(.8,6))*.22+G(rng.standard_normal((h,w)),(6,.8))*.2
  if c.get('weave')=='twill': # fine brushed cotton: hardly any weave, a faint diagonal
    return c.get('tw',.03)*np.sin(2*np.pi*(u/.30+v/.25))+c.get('nap',1)*(G(rng.standard_normal((h,w)),.8)*.16+G(rng.standard_normal((h,w)),(5,.8))*.12+G(rng.standard_normal((h,w)),(.8,4))*.10)
  if c.get('weave')=='linen': # plain weave with uneven, thicker threads both ways
    N=lambda a,b:(lambda z:z/z.std())(G(rng.standard_normal((h,w)),(a,b)))
    sl=lambda z:np.maximum(z-1.1,0);return .018*N(.8,14)+.018*N(14,.8)+.022*(sl(N(1.1,26))+sl(N(26,1.1)))+.016*N(.7,.7)
  im=Image.open(f're/{n}-label.png').convert('L');a,b=c['mac'];q=S/c['pxcm'];a=int(a*im.width);b=int(b*im.height)
  p=im.crop((a,b,a+430,b+430));p=np.array(p.resize((int(430*q),int(430*q)),Image.LANCZOS)).astype(float);p=p/G(p,1.6)-1;m=p.shape[0];z=np.zeros((h,w));z[:m,:m]=(p-p.mean())*np.outer(np.hanning(m),np.hanning(m))
  r=np.fft.irfft2(np.fft.rfft2(z)*np.fft.rfft2(rng.standard_normal((h,w))),(h,w));r-=G(r,3);r*=(.022 if n=='navy' else c.get('grain',.065))/r.std()
  return r+G(rng.standard_normal((h,w)),(.7,6))*.12+G(rng.standard_normal((h,w)),(6,.7))*.10+G(rng.standard_normal((h,w)),1.3)*.10
T=tex()
if c.get('fleck'):q_=G(np.maximum(rng.standard_normal((h,w))-1.1,0),(.55,.8));T=T+c['fleck']*(q_-q_.mean())/q_.std()*.35 # light fibres in a melange cloth
# ---- light: from upper left, flat pressed panels either side of the crease
def soft(sy,sx,amp):
  z=G(rng.standard_normal((h//8,w//8)),(sy*S/8,sx*S/8));z=cv2.resize((z/z.std()).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC);return z*amp
d=(ax-xc)*sd                     # + is to the right of the crease
legk=ss(12,42,y);cs=c['crease']
panel=-np.tanh(d/1.1)*(.055+.03*cs)*legk*np.exp(-np.abs(d)/16)
leg=1+panel-.05*(sd>0)*legk
t=np.clip((ax-xi)/(xo-xi),0,1);edge=np.minimum(ax-xi*(y>CR)+(y<=CR)*99*0,xo-ax)
leg-=.16*legk*np.abs(2*t-1)**4
body=1.02-.13*(x/26)**2-.045*x/26
lt=body*(1-legk)+leg*legk
ed=xo-ax;lt-=(.13*np.exp(-ed/.5)+.13*np.exp(-ed/2.6))*(1+.25*(sd>0))
inn=np.where(y>CR,ax-xi,9);lt-=(.24*np.exp(-np.maximum(inn,0)/.6)+.12*np.exp(-np.maximum(inn,0)/2.5))*ss(CR,CR+2,y)
lt-=.20*np.exp(-((x/3.2)**2+((y-CR-1)/5)**2)) # shade where the legs meet
# crease line: thin bright ridge, thin shade beside it
cf=ss(5 if c.get('pleat') else 16,26 if not c.get('pleat') else 12,y)*cs
lt+=cf*(.085*np.exp(-((d+.07)/.10)**2)-.10*np.exp(-((d-.16)/.16)**2))
# soft drape, no creases
lt+=(soft(13,1.3,.024)+soft(20,2.6,.022)+soft(4,3.5,.011))*ss(6,30,y)
for s_ in(-1,1): # two faint pulls from the crotch
  for a_,am in((.55,.03),(1.1,.02)):
    X=x*s_;u_=(X*np.cos(a_)-(CR-1-y)*np.sin(a_));r_=X*np.sin(a_)+(CR-1-y)*np.cos(a_);lt-=am*np.exp(-(u_/.7)**2)*ss(0,3,r_)*(1-ss(7,13,r_))*ss(-.5,1.5,X)
lt-=.10*np.exp(-np.maximum(hemy-y,0)/.35);lt+=.035*np.exp(-((y-(L-4))/.12)**2)-.035*np.exp(-((y-(L-3.75))/.14)**2)
zl=cv2.cvtColor(Z['img'],cv2.COLOR_BGR2GRAY).astype(np.float32);zm=(Z['mask']>0).astype(np.float32);f=8;d_=lambda q:cv2.resize(q,(q.shape[1]//f,q.shape[0]//f),interpolation=cv2.INTER_AREA)
zw=d_(zm);zz=G(d_(np.log(zl+4)*zm),(9,3.2))/np.maximum(G(zw,(9,3.2)),.02);zb=G(d_(np.log(zl+4)*zm),(40,22))/np.maximum(G(zw,(40,22)),.02);zz=cv2.resize((zz-zb).astype(np.float32),(zl.shape[1],zl.shape[0]))
k_=zl.shape[0]/107.;own=cv2.remap(zz,(x*k_+zl.shape[1]/2).astype(np.float32),((y+.5)*k_).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
lt+=.24*np.tanh(own/.3)*.3*ss(8,26,y)*(mask>0)
# ---- seams
def pts(p):return np.int32([[round((a+X0)*S*8),round((b+Y0)*S*8)] for a,b in p])
def line(p,wd=2,closed=False):
  m=np.zeros((h,w),np.uint8);cv2.polylines(m,[pts(p)],closed,255,wd,cv2.LINE_AA,3);return m.astype(np.float32)/255
def seam(p,dark=.24,hl=.08,off=(-.14,-.05),sh=.12):
  global lt
  m=line(p);lt=lt-dark*G(m,.7)*1.3-sh*G(m,7)*7;lt=lt+hl*G(line([(a+off[0],b+off[1]) for a,b in p],3),1)
def stitch(p,g=.16,st=.1):
  global lt
  p=np.array(p,float);l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];q=np.arange(0,l[-1],.28);f=lambda q:np.c_[np.interp(q,l,p[:,0]),np.interp(q,l,p[:,1])]
  m=np.zeros((h,w),np.float32)
  for a,b in zip(f(q),f(q+g)):m+=line([a,b],1)
  lt=lt-st*G(m,.6)*1.7
arc=lambda a,b,e:[(u,1.5*(1-min(abs(u)/hw,1)**2)+e) for u in np.linspace(a,b,60)]
FE=c['fly']
seam([(0,5.3),(0,FE),(0,CR)],.24,.08,(.14,0),.09)
J=[(3.7,5.5),(3.7,FE-6),(3.5,FE-3.6),(2.7,FE-1.6),(1.4,FE-.4),(.1,FE)];J=np.array(J);tt=np.linspace(0,1,len(J));J=np.c_[P(tt,J[:,0])(np.linspace(0,1,50)),P(tt,J[:,1])(np.linspace(0,1,50))]
stitch(J,st=.15);lt-=.05*G(line(J,6),5)*3
a,b=c['pocket']
for s_ in(-1,1):
  e=float(xo_(b))-c.get('inset',.12);top=5.5-1.5*(a/hw)**2
  q=np.linspace(0,1,30);po=np.c_[a+(e-a)*q**1.25,top+(b-top)*q]*[s_,1]
  seam(po,.30,.10,(-s_*.15,0),.12);stitch(po-[s_*.65,0],st=.12)
  if c.get('pleat'):
    q=np.linspace(0,1,30);pl=np.c_[s_*(ptop+.1*q),5.4+(c['pend']-5.4)*q]
    m=line(pl,3)*(1-ss(7,c['pend']+1,y));lt-=.30*G(m,.9)*1.4+.17*G(m,(3,13))*9*(np.where(s_*x>ptop,1,.35));lt+=.10*G(line(pl-[s_*.25,0],5),2)*(1-ss(6,16,y))
# ---- waistband
wb=px(WB-y)*px(y-ftop);lw=1.03-.15*(x/20)**2-.05*x/20-.10*np.exp(-np.maximum(y-ftop,0)/.15)+.05*np.exp(-((y-ftop-.35)/.18)**2)-.12*np.exp(-np.maximum(WB-y,0)/.18)-.25*np.exp(-np.maximum(hw+.3-ax,0)/.6)
lt-=.34*np.exp(-np.maximum(y-WB,0)/.28)*(y>WB-.1)+.10*np.exp(-np.maximum(y-WB,0)/1.3)*(y>WB-.1)
lt=lt*(1-wb)+lw*wb
E_=c['end'];z0,z1=1.1*(1-(E_/hw)**2),0
t0=ftop;yt=(y-ftop)/4. # 0 top, 1 bottom of band
rad={'round':2.0*(1-np.sqrt(np.clip(1-(2*yt-1)**2,0,1))),'point':1.5*np.abs(2*yt-1),'rsoft':1.25*(1-np.sqrt(np.clip(1-np.clip(np.abs(2*yt-1)*2.6-1.6,0,1)**2,0,1))),'soft':.5*np.clip(np.abs(2*yt-1)*4-3,0,1)**2}[c['tab']]
de=x-(E_+rad);lt+=wb*(-.48*np.exp(-np.maximum(-de,0)/.22)*(de<0)*px(-de)-.14*np.exp(-np.maximum(-de,0)/1.)*(de<0)+.08*np.exp(-((de-.15)/.1)**2))
if E_<-1: lt-=wb*0
# loops / adjusters
over=np.zeros((h,w),np.float32);ovl=np.zeros((h,w),np.float32)
col=np.array(c['rgb'],np.float32)
def box(x0,x1,e0,e1):
  f=ftop;return px(x-x0)*px(x1-x)*px(y-f-e0)*px(f+e1-y)
metal=np.zeros((h,w),np.float32);mlt=np.zeros((h,w),np.float32)
if c.get('adj'):
  for s_ in(-1,1):
    X=s_*x;v=(y-ftop-2.0);tip=12.9-19.6+hw+1.1*np.abs(v)/1.15
    m=px(X-tip)*px(1.15-np.abs(v))*px(hw+.6-X);lt-=.34*(G(m,3)*(1-m))
    dd=np.minimum(X-tip,1.15-np.abs(v));L_=1.03-.15*(x/20)**2-.05*x/20-.22*np.exp(-np.maximum(dd,0)/.1)+.05*np.exp(-((dd-.22)/.1)**2)
    lt=lt*(1-m)+L_*m;md=np.zeros((h,w),np.float32);md=np.exp(-((dd-.38)/.045)**2)*m*((x*3.6+y*3.6)%1<.6);lt-=.13*md
    o=px(X-hw+2.)*px(hw-.4-X)*px(1.45-np.abs(v));i_=px(X-hw+1.65)*px(hw-.75-X)*px(1.1-np.abs(v));r=np.clip(o-i_,0,1)+px(X-hw+1.28)*px(hw-1.12-X)*px(1.1-np.abs(v));r=np.clip(r,0,1)
    lt-=.3*G(np.roll(r,3,0),2.5)*(1-r);metal=np.maximum(metal,r);mlt+=r*(.78+.22*np.sin(v*3+X*5))
else:
  for lx in[q*e for q in c['loops'] for e in(-1,1)]:
    m=box(lx-.5,lx+.5,-.15,4.35);lt-=.42*G(np.roll(m,(5,4),(0,1)),3.2)*(1-m);dx=np.minimum(x-lx+.5,lx+.5-x);yl=y-ftop
    L_=1.07-.15*(lx/20)**2-.05*lx/20-.28*np.exp(-np.maximum(dx,0)/.07)-.3*np.exp(-np.maximum(4.35-yl,0)/.12)-.15*np.exp(-np.maximum(yl+.15,0)/.1)-.08*np.exp(-((yl-.45)/.06)**2)-.08*np.exp(-((yl-3.95)/.06)**2)
    lt=lt*(1-m)+L_*m;mask=np.maximum(mask,m)
# buttonhole & button
by=lambda u:1.5*(1-(u/hw)**2)+2.0
if c.get('btn'):
  bx,bc=c['btn'];hole=line([(bx,by(bx)),(bx+1.25,by(bx)+.02)],4);lt-=.30*G(hole,1.2)*1.3
elif not c.get('hook'): lt-=.22*G(line([(-4.3,3.4),(-2.7,3.43)],5),1.1)*1.2;lt-=.25*G(line([(-4.2,3.41),(-2.8,3.43)],1),.6)*1.5
lt=np.clip(lt,.08,1.35)
img=col[None,None]*(lt[...,None]**1.12)*np.exp(T*(.62 if c.get('weave') else .8))[...,None]
# lining behind
if 1:
  b_=px(ftop-y)*px(y-btop);e=y-btop;lin=np.array(c['lin'],np.float32);l_=.80-.30*np.clip(ax/hw,0,1)**6-.22*np.exp(-np.maximum(ftop-y,0)/.3)+.0*x
  st=1+(.05*np.sin(2*np.pi*(x*.9+y*1.0)/.34) if c['stripe'] else .10*np.sin(2*np.pi*(x+y)/.34));ln=lin*(l_*st)[...,None]
  rim=px(.38-e);ln=ln*(1-rim[...,None])+(col*(.66-.2*(ax/hw)[...,None]**4))*rim[...,None]*np.exp(T*.6)[...,None];ln*=(1-.25*np.exp(-((e-.42)/.07)**2)-.35*np.exp(-(x/.07)**2)*(e>.3))[...,None]
  b_=b_[...,None]*(1-sum([box(q*e-.5,q*e+.5,-.15,4.35) for q in c['loops'] for e in(-1,1)],np.zeros((h,w))))[...,None]
  img=img*(1-b_)+ln*b_
img=img*(1-metal[...,None])+np.array(c.get('metal',(205,203,198)))*mlt[...,None]*metal[...,None]
if c.get('btn'):
  r=np.hypot(x-bx,y-by(bx));R=.78;m=px(R-r);sh=G(np.roll(m,(6,4),(0,1)),4)*(1-m);img*=(1-.5*sh*mask)[...,None]
  nx,ny=(x-bx)/R,(y-by(bx))/R;l_=1.05-.35*(nx+ny)*.7*np.where(r>.58,1,-.5)-.35*np.exp(-((r-.56)/.05)**2)+1.1*np.exp(-((nx+.55)**2+(ny+.55)**2)/.02)
  for a_,b2 in((-1,-1),(1,-1),(-1,1),(1,1)):l_-=.6*np.exp(-((x-bx-a_*.15)**2+(y-by(bx)-b2*.15)**2)/.0045)
  mar=1+(.35*soft(.5,.3,1) if n=='navy' else 0);img=img*(1-m[...,None])+np.array(bc,np.float32)*(np.clip(l_*mar,.15,3))[...,None]*m[...,None]
a=np.dstack([np.clip(img,0,255),mask*255]).astype(np.float32)
pm=a.copy();pm[...,:3]*=a[...,3:]/255;ys,xs=np.where(mask>.02);pm=pm[ys.min():ys.max()+1,xs.min():xs.max()+1]
k=1600/pm.shape[0];pm=cv2.resize(pm,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);A=pm[...,3:];rgb=np.where(A>0,pm[...,:3]*255/np.maximum(A,1),0)
Image.fromarray(np.dstack([np.clip(rgb,0,255),A]).round().astype(np.uint8),'RGBA').save(f'store/{n}-v2.png')
