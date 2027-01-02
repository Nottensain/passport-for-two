# Hand-traced cut-out for when automatic removal fails (cloth the same tone as the sofa, a hem lost in shadow).
# usage: trace.py traces.json outdir [edge=14]
# traces.json: {"name": {"file": "/abs/photo.jpg", "points": [[x, y], ...]}}, points clockwise on the photo scaled to 2000 px on its longest side
# writes <name>-mask.png (give it to cut.mjs as "mask") and <name>-view.jpg (check the red line follows the cloth)
import sys,json,cv2,numpy as np
from PIL import Image,ImageOps
out=sys.argv[2];edge=float(sys.argv[3]) if len(sys.argv)>3 else 14
for n,d in json.load(open(sys.argv[1])).items():
  a=cv2.cvtColor(np.array(ImageOps.exif_transpose(Image.open(d['file'])).convert('RGB')),cv2.COLOR_RGB2BGR);h,w=a.shape[:2];k=max(w,h)/2000
  p=(np.array(d['points'])*k).astype(np.int32);m=np.zeros((h,w),np.uint8);cv2.fillPoly(m,[p],255)
  r=max(1,int(edge*k));E=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
  g=np.full((h,w),cv2.GC_BGD,np.uint8);g[cv2.dilate(m,E)>0]=cv2.GC_PR_BGD;g[m>0]=cv2.GC_PR_FGD;g[cv2.erode(m,E,borderValue=255)>0]=cv2.GC_FGD
  cv2.grabCut(a,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
  q=np.where((g==1)|(g==3),255,0).astype(np.uint8);_,l,s,_=cv2.connectedComponentsWithStats(q);q=np.where(l==1+np.argmax(s[1:,4]),255,0).astype(np.uint8)
  K=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15));q=cv2.morphologyEx(cv2.morphologyEx(q,cv2.MORPH_CLOSE,K),cv2.MORPH_OPEN,K)
  q=np.clip((cv2.GaussianBlur(q,(0,0),4).astype(float)-140)*4+60,0,255).astype(np.uint8);cv2.imwrite(f'{out}/{n}-mask.png',q)
  cs,_=cv2.findContours((q>128).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);cv2.drawContours(a,cs,-1,(0,0,255),4);cv2.polylines(a,[p],True,(0,255,0),2);cv2.imwrite(f'{out}/{n}-view.jpg',cv2.resize(a,None,fx=.45,fy=.45))
