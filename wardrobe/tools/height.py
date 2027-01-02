# builds the pressed pair as a surface: height in cm seen from the front, plus its colour. usage: height.py name
import sys;s=open('tools/press.py').read();s=s[:s.index('# ---- light')].replace("S=22;","S=16;").replace("xo_=P([-5,0,4]+kn","f_=lambda v:xw[3]+(xw[6]-xw[3])*(v-kn[3])/(kn[6]-kn[3]);xw[4]=.35*xw[4]+.65*(f_(kn[4])+.15);xw[5]=.35*xw[5]+.65*(f_(kn[5])+.05);xo_=P([-5,0,4]+kn");exec(s)
rng=np.random.default_rng({'taupe':5,'grey':21,'navy':8,'olive':14,'herring':33,'milano':47,'laurier':61,'chino':72,'arket':83,'uniqlo':97,'mango':108,'linen':119}[n]);B=G
def nz(sy,sx,a):
  f=6;z=G(rng.standard_normal((h//f+1,w//f+1)),(sy*S/f,sx*S/f));return cv2.resize((z/z.std()).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)*a
legk=ss(CR-15,CR+5,y);t=np.clip((ax-xi)/(xo-xi),0,1);u=2*t-1;cs=c['crease']
zh=6.5*np.sqrt(np.clip(1-np.clip(ax/xo,0,1)**2.6,0,1))
tb=np.interp(Y,[0,CR,62,L],[5.5,5.6,4.3,3.9])[:,None];zl=tb*np.clip(1-np.abs(u)**2.3,0,1)**.58
d=(ax-xc)*sd;ck=ss(6 if c.get('pleat') else 15,c.get('pend',26)+3,y)*cs
Hh=zh*(1-legk)+zl*legk+ck*(.42*np.maximum(1-np.abs(d)/2.6,0)**1.7)
# drape: long soft folds falling from the hips, a few diagonal pulls at crotch and knee, a slight break at the hem
fold=(nz(14,1.4,1)*.20+nz(24,2.7,1)*.46+nz(6,3.2,1)*.19)*{'taupe':1,'grey':1.1,'navy':1,'olive':.95,'herring':1.15}.get(n,c.get('drape',1.7))
k_=Z['mask'].shape[0]/107.
Hh+=fold*ss(7,24,y)*(1-.5*np.exp(-(d/1.0)**2)*cs)
for s_ in(-1,1):
  X=x*s_;dy=y-(CR-2)
  for a_,am,wd,le in((.35,.16,.9,13),(.75,.14,1.0,12),(1.2,.10,1.1,9)):
    a2=a_+rng.uniform(-.1,.1);uu=X*np.cos(a2)-(-dy)*np.sin(a2);rr=X*np.sin(a2)+(-dy)*np.cos(a2);Hh+=2.3*am*rng.uniform(.7,1.2)*np.exp(-(uu/wd)**2)*ss(.5,4,rr)*(1-ss(le*.45,le,rr))*(X>-.5)
  for q in range(4):
    yc=rng.uniform(CR+6,L-12);a2=rng.uniform(.25,.7)*rng.choice([-1,1]);mx=float(np.interp(yc,Y,((xi+xo)/2)[:,0]));uu=(y-yc)*np.cos(a2)-(X-mx)*np.sin(a2);rr=(y-yc)*np.sin(a2)+(X-mx)*np.cos(a2);Hh+=.30*np.exp(-(uu/1.5)**2)*np.exp(-(rr/5.)**2)*(X>0)
# ---- construction
def pts(p):return np.int32([[round((a+X0)*S*8),round((b+Y0)*S*8)] for a,b in p])
def line(p,wd=2):m=np.zeros((h,w),np.uint8);cv2.polylines(m,[pts(p)],False,255,wd,cv2.LINE_AA,3);return m.astype(np.float32)/255
def groove(p,dep=.10,wd=.07):
  from scipy.ndimage import distance_transform_edt as edt
  D=edt(line(p,1)<.3)/S;return -dep*np.exp(-(D/wd)**2)
def stitch(p,dep=.045):
  global Hh
  p=np.array(p,float);l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];f=lambda q:np.c_[np.interp(q,l,p[:,0]),np.interp(q,l,p[:,1])];m=np.zeros((h,w),np.float32);q=np.arange(0,l[-1],.3)
  for a,b in zip(f(q),f(q+.17)):m=np.maximum(m,line([a,b],1))
  Hh=Hh-dep*G(m,.7)*1.8-.03*np.clip(G(line(p,2),2.5)*3,0,1)
yb=y-ftop;wb=px(WB-y)*px(y-ftop)
FE=c['fly'];Hh+=groove([(0,5.3),(0,FE),(0,CR+.5)],.14,.08)
Hh+=.10*ss(-.02,.05,x)*(1-ss(3.6,4.4,x))*(1-ss(FE-4,FE+1,y))*(y>4)          # fly facing lies on top
J=np.array([(3.7,5.5),(3.7,FE-6),(3.5,FE-3.6),(2.7,FE-1.6),(1.4,FE-.4),(.1,FE)]);tt=np.linspace(0,1,len(J));e=np.linspace(0,1,60);J=np.c_[P(tt,J[:,0])(e),P(tt,J[:,1])(e)];stitch(J,.05)
a,b=c['pocket']
for s_ in(-1,1):
  eo=float(np.interp(b,Y,xo[:,0]))-c.get('inset',.12);top=5.5-1.5*(a/hw)**2;q=np.linspace(0,1,60);po=np.c_[a+(eo-a)*q**1.25,top+(b-top)*q]
  xp=np.interp(y[:,0],po[:,1],po[:,0],left=99,right=99)[:,None];di=(s_*x-xp) # >0: pocket bag, sits lower, under the edge
  lim=(y>top-.3)*(1-ss(b-.5,b+.1,y));Hh-=.30*ss(-.01,.07,di)*lim*(.45+.55*np.exp(-np.maximum(di,0)/2.));Hh+=.07*np.exp(-((di+.12)/.16)**2)*lim;stitch((po-[.65,0])*[s_,1],.04)
  if c.get('pleat'):
    pe=c['pend'];xl=ptop+(np.interp(pe,Y,xc[:,0])-ptop)*np.clip((y-5)/(pe-5),0,1);dq=s_*x-xl;fd=(1-ss(8,pe+2,y))*(y>4);Hh+=(.2 if c.get('pdark') else .42)*fd*(ss(-2.6,-.04,dq)*(1-ss(-.04,.05,dq)))-.10*fd*np.exp(-((dq-.25)/.3)**2)
# waistband, tab, loops, adjusters
Hb=6.0*np.sqrt(np.clip(1-np.clip(ax/(hw+.15),0,1)**2.6,0,1))+.34+nz(1.2,3.5,1)*.035;yt=np.clip(yb/4,0,1)
Hb-=.10*np.exp(-np.maximum(yb,0)/.10)+.09*np.exp(-np.maximum(4-yb,0)/.10);Hh=Hh-.10*np.exp(-np.maximum(yb-4,0)/.5)*(yb>3.9)
E_=c['end'];rad={'round':2.0*(1-np.sqrt(np.clip(1-(2*yt-1)**2,0,1))),'rsoft':1.25*(1-np.sqrt(np.clip(1-np.clip(np.abs(2*yt-1)*2.6-1.6,0,1)**2,0,1))),'point':1.5*np.abs(2*yt-1),'soft':.45*np.clip(np.abs(2*yt-1)*4-3,0,1)**2}[c['tab']]
de=x-(E_+rad);Hb+=.30*ss(-.03,.06,de)*(1-ss(4,11,x))-.05*np.exp(-((de-.3)/.05)**2)*(x<2)*0
if c.get('pleat') is None or 1:pass
mask=np.maximum(mask,0);Hh=np.where(wb>.5,Hb,Hh);mat=np.zeros((h,w),np.float32)
by=lambda q:1.5*(1-(q/hw)**2)+2.0
if c.get('adj'):
  for s_ in(-1,1):
    X=s_*x;v=yb-2.05;tip=12.9-19.6+hw+1.1*np.abs(v)/1.1;dd=np.minimum(X-tip,1.1-np.abs(v));m=(dd>0)&(X<hw-.9);Hh=np.where(m,Hh+.24*ss(0,.07,dd)-.05*np.exp(-((dd-.3)/.05)**2)*((x*3.4+y*3.4)%1<.6),Hh)
    cx=hw-1.35;ox=np.abs(X-cx);ov=np.abs(v);rd=np.maximum(ox/.72,ov/1.42);ring=(rd<1)&(np.maximum(ox/.46,ov/1.14)>1)|((np.abs(X-cx+.05)<.09)&(ov<1.2))
    r0=np.clip(1-np.abs(rd-.88)/.14,0,1);zz=np.maximum(r0,np.clip(1-np.abs(X-cx+.05)/.1,0,1)*(ov<1.2));Hh=np.where(ring,Hb+.38+.14*np.sqrt(zz),Hh);mat=np.where(ring,1,mat)
for lx in[q*e for q in c['loops'] for e in(-1,1)]:
  v=yb;dx=.5-np.abs(x-lx);dv=np.minimum(v+.12,4.32-v);m=(dx>0)&(dv>0);bow=.20*np.sqrt(np.maximum(np.sin(np.pi*np.clip((v-.3)/3.7,0,1)),0))
  zz=Hb[:, :]+.16+bow+.10*np.sqrt(np.clip(1-(1-np.clip(dx/.18,0,1))**2,0,1))-.05*np.exp(-((dx-.13)/.04)**2)-.06*np.exp(-((v-.25)/.05)**2)-.06*np.exp(-((v-4.05)/.05)**2);Hh=np.where(m,zz,Hh);mask=np.maximum(mask,m.astype(np.float32))
lin=np.zeros((h,w),bool);alb=np.array(c['rgb'],np.float32)[None,None]*np.exp(np.clip(T,-1,1)*(.62 if c.get('weave') else .55))[...,None]
if c.get('pleat'):
  for s_ in(-1,1):
    xl=ptop+(np.interp(c['pend'],Y,xc[:,0])-ptop)*np.clip((y-5)/(c['pend']-5),0,1);dq=s_*x-xl;alb*=(1-c.get('pdark',.45)*np.exp(-((dq-.03)/.09)**2)*(1-ss(7,c['pend'],y))*(y>WB))[...,None]
if c.get('btn'):
  bx,bc=c['btn'];r=np.hypot(x-bx,y-by(bx));R=.76;hl=line([(bx,by(bx)),(bx+1.3,by(bx))],3);Hh-=.10*G(hl,1)*1.5;alb*=(1-.35*np.clip(G(hl,1)*1.5,0,1))[...,None]
  base=float(Hh[int((by(bx)+Y0)*S),int((bx+X0)*S)]);zz=base+.24+.07*np.exp(-((r-.6)/.13)**2)-.12*ss(.66,.77,r)
  for a_,b2 in((-1,-1),(1,-1),(-1,1),(1,1)):zz-=.14*np.exp(-((x-bx-a_*.14)**2+(y-by(bx)-b2*.14)**2)/.006)
  m=r<R;Hh=np.where(m,zz,Hh);mat=np.where(m,2,mat);bcol=np.array(bc,np.float32)*(1+(nz(.3,.18,.22) if n=='navy' else nz(.3,.3,.05)))[...,None];alb=np.where(m[...,None],bcol,alb)
elif not c.get('hook'):
  hl=line([(-4.3,3.45),(-2.9,3.48)],3);Hh-=.10*G(hl,1)*1.6;alb*=(1-.3*np.clip(G(hl,1)*1.5,0,1))[...,None]
# inside of the back waistband: lower, behind the front edge
b_=(y<ftop)&(y>btop-.02)&(mat==0)&~((np.abs(np.abs(x)[...,None]-np.array(c['loops'] or (99,)))<.5).any(-1)&(yb>-.12));ex=y-btop
Hi=-5.5*np.sqrt(np.clip(1-np.clip(ax/(hw+.1),0,1)**2.6,0,1))*.55+.12*np.exp(-((ex-.15)/.2)**2);Hi-=.05*np.exp(-((ex-.42)/.06)**2)+.05*np.exp(-(x/.07)**2)*(ex>.35)
la=np.array(c['lin'],np.float32)[None,None]*(1+(.05 if c['stripe'] else .12)*np.sin(2*np.pi*(x*.9+y)/.34))[...,None];sh=(1-.62*np.exp(-np.maximum(ftop-y,0)/.45))*(.80-.45*np.clip(ax/hw,0,1)**4);la=la*sh[...,None];la=np.where((ex<.40)[...,None],np.array(c['rgb'],np.float32)*.78*np.exp(T*.6)[...,None],la)
Hh=np.where(b_,Hi,Hh);alb=np.where(b_[...,None],la,alb)
if c.get('label'): # the brand tab inside the back
  from PIL import ImageDraw,ImageFont
  a_,b2,tx=c['label'];zs=8;im=Image.new('RGB',(int((b2-a_)*S*zs),int(1.7*S*zs)),(232,226,210));dr=ImageDraw.Draw(im);dr.rectangle([10,10,im.width-11,im.height-11],outline=(60,62,75),width=5)
  for q,(s_,z_) in enumerate(zip(tx,(52,30))):dr.text((im.width*.4,60+q*48),s_,fill=(40,42,55),anchor='mm',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',z_))
  im=np.array(im.resize((im.width//zs,im.height//zs),Image.LANCZOS),np.float32);cx_=(a_+b2)/2;ty=btop[0,int((cx_+X0)*S)]+.42;u_=(x-a_)*S;v_=(y-ty-(x-cx_)*.06)*S
  lb_=cv2.remap(im,u_.astype(np.float32),v_.astype(np.float32),cv2.INTER_LINEAR);m=b_&(u_>=0)&(u_<im.shape[1]-1)&(v_>=0)&(v_<im.shape[0]-1);alb=np.where(m[...,None],lb_*(1-.45*np.exp(-np.maximum(ftop-y,0)/.35))[...,None],alb);mat=np.where(m,3,mat);Hh=np.where(m,Hh+.05,Hh)
stitch([(-hw,L-4)]+[(q,L-4) for q in np.linspace(-hw,hw,5)]+[(hw+6,L-4)],.018) if n in('taupe','grey','olive','laurier','chino','arket','uniqlo') else 0
alb=np.where((mat==1)[...,None],np.float32(c.get('metal',(200,198,192))),alb)
ins=np.minimum(hemy-y,9);Hh-=.10*np.exp(-np.maximum(ins,0)/.10)
ao=np.clip(G(np.where(mask>.5,Hh,Hh),.13*S)-Hh,0,.25)*(mask>.5)*(np.minimum(xo-ax,np.where(y>CR,ax-xi,9))>.35)*~b_*(yb>.15);alb*=(1-np.clip(ao*4.2,0,.6))[...,None]
# the weave itself stands out a hair
Hh=Hh+np.where((mat==0)&~b_,np.clip(T,-.8,.8)*.010,0)
np.savez(f'store/{n}-h.npz',H=Hh.astype(np.float32),alb=np.clip(alb,0,255).astype(np.uint8),mat=mat.astype(np.uint8),mask=mask.astype(np.float32),S=S,**{q:c[q] for q in('sheen','rough') if q in c})
