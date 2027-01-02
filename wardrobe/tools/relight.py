# step 2: presses the creases out of the warped photo and evens the light; cloth, seams and buttons stay the photo's own
import sys,cv2,numpy as np
from PIL import Image
n=sys.argv[1];KEEP=float(sys.argv[2]) if len(sys.argv)>2 else .3
z=np.load(f'store/{n}-w.npz');im=z['img'].copy()
if 0: # its left leg is badly creased: below the crotch, show the smoother right leg mirrored
  f_=np.clip((np.arange(im.shape[0])-620)/130,0,1)[:,None,None];h_=int(z['hw']);L_=im[:,:h_].astype(float);R_=im[:,h_:][:,::-1].astype(float);im[:,:h_]=(L_*(1-f_)+R_*f_).round().astype(np.uint8)
M=(z['mask']>0).astype(np.float32);t=z['t'];hw=int(z['hw']);ris=int(z['ris']);H,Wd=M.shape
D_=dict(
taupe=dict(band=[(0,128),(150,138),(300,150),(460,175),(560,168),(760,142),(1000,125),(1142,120)],L=[[(312,150),(310,200),(305,400)],[(760,140),(775,220),(800,330)],[(545,170),(560,420),(572,620)],[(630,160),(632,420),(585,510)],[(150,140),(95,250),(45,360)],[(940,190),(1010,310),(1090,490)]],cr=.9),
grey=dict(band=[(0,95),(130,95),(400,172),(600,155),(800,172),(1090,100),(1206,95)],L=[[(600,140),(600,480),(600,640)],[(680,160),(685,410),(625,480)],[(150,100),(100,200),(45,330)],[(1060,100),(1110,200),(1165,340)]],cr=.25),
navy=dict(band=[(0,80),(110,85),(345,110),(365,168),(560,140),(770,140),(1000,92),(1120,85)],L=[[(570,140),(575,300),(580,460),(580,580)],[(635,140),(640,400),(590,460)],[(130,140),(90,300),(65,490)],[(1000,90),(1035,250),(1070,420)]],cr=.5),
olive=dict(band=[(0,100),(100,105),(360,140),(560,140),(780,145),(1060,85),(1158,80)],L=[[(562,60),(565,400),(562,600)],[(660,120),(660,330),(570,420)],[(195,110),(110,270),(45,400)],[(1000,110),(1050,250),(1110,380)]],cr=.5),
herring=dict(band=[(0,112),(110,115),(380,160),(580,155),(750,165),(1090,110),(1188,105)],L=[[(575,50),(590,440),(590,640)],[(670,130),(680,370),(610,440)],[(150,130),(95,230),(45,330)],[(1010,140),(1060,300),(1120,480)]],cr=.35)).get(n) or dict(band=[(0,105),(hw,160),(2*hw,105)],L=[[(hw,160),(hw,ris)]],cr=.3)
yy,xx=np.mgrid[0:H,0:Wd].astype(np.float32);B=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s)
def mb(a,s,w=M): # blur that ignores what is outside the cloth; big ones at reduced size
  f=max(1,int(s/5));sz=(Wd//f,H//f);d=lambda q:cv2.resize(q.astype(np.float32),sz,interpolation=cv2.INTER_AREA);u=lambda q:cv2.resize(q,(Wd,H),interpolation=cv2.INTER_CUBIC)
  return u(B(d(a*w),s/f)/np.maximum(B(d(w),s/f),1e-3))
lab=cv2.cvtColor((im/255.).astype(np.float32),cv2.COLOR_BGR2LAB);lin=np.maximum(lab[...,0],1.5);l=np.log(lin)
band=1/(1+np.exp(np.clip((yy-np.interp(xx[0],*np.array(D_['band']).T)[None]-4)/3,-30,30)))
ln=np.zeros((H,Wd),np.uint8)
for p in D_['L']:cv2.polylines(ln,[np.int32(p)],False,255,9,cv2.LINE_AA)
ln=B(ln/255.,5);ln=np.clip(ln*1.3,0,1)*(1-.0*band);D=np.maximum(band,ln)
body=(M>0)&(D<.05);q=l[body];lo,hi=np.percentile(q,[52,80]);tgt=np.median(q[(q>lo)&(q<hi)]);l=l-(.2 if n=='navy' else 0);tgt=tgt-(.2 if n=='navy' else 0);lo=lo-(.2 if n=='navy' else 0)
s0={'grey':3.2,'herring':4}.get(n,2);mid=mb(l,s0);big=mb(l,26);glob=mb(l,90);tex=l-mid
# fine cloth texture; sharp crease lines that survive the blur are limited, and its strength is evened between lit and shaded parts
sd=np.sqrt(np.maximum(mb(tex**2,40),1e-7));ref=np.median(sd[body]);tx=tex*np.clip(ref/sd,.6,1.4);tx=np.tanh(tx/(2.3*ref))*2.3*ref


# all shading is turned down by one factor, so nothing glows or goes flat; the cloth's own light stays
q=l[(M>0)&(D<.05)];big0=mb(l,110);sh_=mid-tgt
cmp=KEEP*np.tanh((sh_-.45*(big0-tgt))/.5)*.5
tx=tex*np.clip((.75*ref+.25*sd)/sd,.7,1.3);tx=np.tanh(tx/(1.9*ref))*1.9*ref
plain=tgt+tx+cmp
det=tgt+tex*.9+max(KEEP,.6)*np.tanh((sh_-.45*(big0-tgt))/.6)*.6
bc=(band>.9)&(M>0);bl=np.median(l[bc&(yy>np.interp(xx[0],*np.array(D_['band']).T)[None]-55)]);isc=np.exp(-((mb(l,4)-bl)/.38)**4)*(band>.5)
bsh=mb(l,45,np.maximum(isc*bc,1e-4).astype(np.float32))-tgt;bnd=isc*(tgt+tex+.62*np.tanh((mid-tgt-.5*np.clip(bsh,-.4,.4))/.5)*.5)+(1-isc)*np.minimum(l,np.log(86.)+.25*(l-np.log(86.)))
o=plain*(1-ln)+det*ln;o=o*(1-band)+bnd*band
# even studio light, following the real outline
d=np.minimum(cv2.distanceTransform(cv2.copyMakeBorder((M>0).astype(np.uint8),1,1,1,1,cv2.BORDER_CONSTANT,value=0),cv2.DIST_L2,5)[1:-1,1:-1],400)
x=(xx-hw);s=np.sign(x+.5);ss=lambda a,b,v:(lambda k:k*k*(3-2*k))(np.clip((v-a)/(b-a),0,1));leg=ss(ris*.55,ris*1.35,yy)
tc=.5;u=(t-tc)*s;pan=-np.tanh(u/.09)*.035*D_['cr']-.055*u;pan+=D_['cr']*(.05*np.exp(-((u+.006)/.007)**2)-.05*np.exp(-((u-.010)/.011)**2))
if n=='taupe':leg=ss(330,520,yy)
sh=.6*leg*pan-.16*np.exp(-d/8)-.07*np.exp(-d/34)-.05*(1-leg)*(x/hw)-.03*leg*(x>0)-.11*(1-leg)*(x/hw)**2-.13*np.exp(-((x/60)**2+((yy-ris)/95)**2))
o+=sh*(1-.6*band);o-=.16*np.exp(-np.maximum(yy-np.interp(xx[0],*np.array(D_['band']).T)[None]-6,0)/9)*(1-band)*.6
TC={'taupe':(172,161,149),'navy':(59,65,84)}.get(n);TC=None if TC is None else cv2.cvtColor(np.float32([[TC]])/255,cv2.COLOR_RGB2LAB)[0,0]
# colour: one light instead of warm on one side and cool on the other
out=np.zeros_like(lab);out[...,0]=np.clip(np.exp(o),0,100);lit=body&(l>lo)
for c in(1,2):
  a=lab[...,c];m=TC[c] if TC is not None else np.median(a[body]);r=a-mb(a,8);out[...,c]=(m+.3*np.clip(r,-2,2))*(1-band)+(a*(1-isc)*(.45 if c==2 else .7)+isc*(.05*a+.95*m))*band
bgr=np.clip(cv2.cvtColor(out.astype(np.float32),cv2.COLOR_LAB2BGR),0,1)*255
A=B((cv2.erode((M>0).astype(np.uint8),np.ones((3,3)))).astype(np.float32)*255,3.2);A=np.clip((A-127)*3+110,0,255) # smooth cloth edge
rgba=np.dstack([bgr[...,::-1],A]);ys,xs=np.where(A>4);rgba=rgba[ys.min():ys.max()+1,xs.min():xs.max()+1]
k=1400/rgba.shape[0];pm=rgba.astype(np.float32);pm[...,:3]*=pm[...,3:]/255;pm=cv2.resize(pm,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);a=pm[...,3:];c=np.where(a>0,pm[...,:3]*255/np.maximum(a,1),0)
Image.fromarray(np.dstack([np.clip(c,0,255),a]).round().astype(np.uint8),'RGBA').save(f'store/{n}-real.png')
