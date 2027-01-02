# exposure so the cloth shows its true colour, smooth outline, trim. usage: develop.py name
import sys,cv2,numpy as np
from PIL import Image
n=sys.argv[1];a=cv2.imread(f'store/{n}-3d.png',-1).astype(np.float32)/65535;z=np.load(f'store/{n}-h.npz');S=int(z['S']);h,w=a.shape[:2]
s=open('tools/press.py').read();i=s.index('C=dict(');exec(s[i:s.index('n=sys.argv[1]')]);rgb=(np.array(z['rgb'],float) if 'rgb' in z else np.array(C[n]['rgb'],float))/255
lin=lambda v:np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4);enc=lambda v:np.where(v<=.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-.055)
L=lin(a[...,2::-1].astype(float));A=a[...,3];mt=cv2.resize(z['mat'],(w,h),interpolation=cv2.INTER_NEAREST);body=(A>.99)&(mt==0);body[:int(h*.09)]=False
q=L[body];med=np.median(q,0);g=float((lin(rgb)@[.21,.72,.07])/(med@[.21,.72,.07]))*{'navy':.80,'olive':.86,'grey':.95,'taupe':.93,'milano':.8,'laurier':.82,'chino':.82,'arket':.84,'uniqlo':.93,'mango':.82,'linen':.86}.get(n,.95);tint=lin(rgb)/med;tint=tint/(tint@[.21,.72,.07]*(med@[.21,.72,.07])/(lin(rgb)@[.21,.72,.07]))*1. if 0 else np.clip(tint/g*1.06,.85,1.18)
if n in('milano','laurier','chino','arket','uniqlo','mango','linen','zip','ribcrew'):Yw=np.array([.21,.72,.07]);tint=np.clip((lin(rgb)/(lin(rgb)@Yw))/(med/(med@Yw)),.8,1.3) # very dark cloth: correct hue and brightness separately
L=L*g*np.where((mt==0)[...,None],tint,1);lb=mt==3
if lb.any():L[lb]*=.80/np.percentile(L[lb]@[.21,.72,.07],70) # a white label stays white beside dark cloth
L=np.where(L>.75,.75+.25*np.tanh((L-.75)/.25),L);o=np.clip(enc(L),0,1)
k=w/z['mask'].shape[1];m=cv2.GaussianBlur((A>.5).astype(np.float32),(0,0),(4.5 if n in('uu','cos','zip','ribcrew','merino','roll') else 1.6)*k);m=np.clip((m-.56)*3.2+.5,0,1)
fill=cv2.inpaint((o*255).astype(np.uint8),(A<.97).astype(np.uint8),3,cv2.INPAINT_TELEA) if 0 else None
er=cv2.erode((A>.98).astype(np.uint8),np.ones((3,3)));b=cv2.GaussianBlur((o*er[...,None]).astype(np.float32),(0,0),2);bw=cv2.GaussianBlur(er.astype(np.float32),(0,0),2);o=np.where(er[...,None]>0,o,b/np.maximum(bw,1e-3)[...,None])
R=np.dstack([np.clip(o,0,1)*m[...,None],m]).astype(np.float32);ys,xs=np.where(m>.02);R=R[ys.min():ys.max()+1,xs.min():xs.max()+1];f=1600/R.shape[0];R=cv2.resize(R,None,fx=f,fy=f,interpolation=cv2.INTER_AREA if f<1 else cv2.INTER_CUBIC);al=np.clip(R[...,3:],0,1);c=np.where(al>.003,R[...,:3]/np.maximum(al,1e-3),0)
Image.fromarray((np.dstack([np.clip(c,0,1),al])*255).round().astype(np.uint8),'RGBA').save(f'store/{n}-v3.png');print(n,'gain',round(g,2),'tint',tint.round(2))
