# step 1: real photo -> legs brought together, real widths and lengths kept. usage: warp.py name
import sys,cv2,numpy as np
from scipy.ndimage import gaussian_filter1d as g1
P={'taupe':('e27aa986',[(0,228),(100,200),(190,160),(290,107),(318,140),(345,190),(400,330),(470,480),(540,660),(605,850),(660,1000),(720,1130),(765,1265),(790,1282),(815,1284),(842,1180),(850,1060),(880,940),(905,850),(960,620),(1000,520),(1040,380),(1080,200),(1115,57),(1200,75),(1330,100),(1452,128),(1440,260),(1400,480),(1355,680),(1310,900),(1295,1100),(1280,1280),(1255,1480),(1230,1650),(1190,1850),(1160,1917),(1060,1895),(930,1895),(800,1895),(650,1915),(505,1947),(470,1900),(430,1880),(460,1850),(385,1600),(310,1300),(280,1150),(220,950),(120,600),(50,390)]),
'herring':('ac83ae52',[(52,405),(125,385),(240,335),(600,255),(1000,190),(1400,120),(1600,80),(1842,30),(1858,100),(1880,220),(1920,290),(1917,340),(1700,425),(1500,495),(1300,565),(1100,635),(900,702),(770,737),(900,790),(1100,850),(1300,905),(1500,955),(1700,1000),(1953,1060),(1935,1200),(1900,1365),(1885,1385),(1600,1340),(1300,1290),(1000,1240),(700,1225),(400,1195),(230,1165),(110,1135),(52,1125),(65,1000),(85,850),(95,700),(85,550)])}
P['grey']=(0,[(12,178),(358,97),(395,200),(470,480),(560,760),(640,1000),(700,1130),(745,1240),(765,1252),(778,1230),(800,1150),(860,960),(930,720),(980,480),(1030,300),(1085,97),(1450,165),(1425,320),(1390,600),(1330,850),(1290,1050),(1260,1290),(1225,1500),(1210,1650),(1170,1800),(1145,1860),(1135,1930),(1100,1935),(960,1905),(760,1895),(560,1905),(480,1912),(415,1940),(380,1880),(330,1690),(310,1600),(280,1400),(255,1270),(225,1080),(160,800),(100,560),(50,330)])
P['navy']=(0,[(37,163),(368,70),(385,180),(430,400),(500,620),(590,870),(650,1050),(690,1200),(720,1320),(740,1300),(760,1220),(800,1050),(880,780),(940,450),(980,250),(1012,45),(1388,112),(1370,230),(1330,500),(1280,780),(1230,1050),(1205,1290),(1180,1500),(1170,1600),(1130,1800),(1105,1870),(1085,1922),(900,1895),(760,1895),(600,1895),(520,1915),(415,1935),(400,1830),(340,1600),(300,1450),(260,1300),(210,1100),(140,750),(90,450),(50,230)])
P['olive']=(0,[(230,67),(508,52),(530,180),(560,300),(600,500),(640,760),(690,1000),(740,1200),(752,1250),(765,1240),(790,1130),(850,950),(900,750),(960,450),(990,250),(1013,40),(1305,65),(1300,250),(1275,560),(1250,850),(1240,1100),(1230,1350),(1220,1550),(1195,1720),(1165,1830),(1158,1940),(1100,1935),(900,1912),(760,1905),(600,1900),(510,1890),(425,1928),(410,1850),(360,1620),(325,1380),(310,1100),(280,800),(255,500),(240,250)])
# newer pairs are traced straight on the upright photo, in its own pixels, outline then corners
UP=dict(milano=([(548,125),(620,140),(700,160),(870,140),(1010,122),(1200,118),(1355,106),(1385,150),(1372,190),(1410,260),(1462,370),(1500,520),(1580,800),(1630,1050),(1650,1215),(1700,1400),(1770,1650),(1812,1800),(1880,1980),(1931,2110),(1931,2345),(1750,2375),(1503,2437),(1440,2200),(1400,2080),(1330,1830),(1250,1550),(1190,1300),(1100,1040),(1030,808),(1005,815),(1000,880),(960,1010),(900,1170),(830,1350),(790,1560),(740,1800),(690,2100),(640,2400),(612,2543),(560,2535),(400,2490),(250,2470),(112,2462),(160,2230),(240,1900),(290,1600),(330,1280),(360,1000),(400,750),(440,560),(468,400),(475,320),(510,270),(535,190)],
 [(547,125),(1355,106),(918,174),(1024,806),(112,2462),(612,2543),(1503,2437),(1931,2345)]),
laurier=([(433,145),(480,140),(540,165),(700,150),(850,140),(1060,140),(1190,145),(1290,107),(1315,185),(1370,300),(1430,470),(1450,600),(1500,820),(1560,1150),(1640,1450),(1700,1660),(1790,1960),(1870,2140),(1930,2330),(1740,2390),(1530,2475),(1400,2130),(1290,1850),(1200,1560),(1100,1280),(1000,1020),(945,900),(930,905),(890,1000),(830,1170),(770,1380),(700,1680),(640,1960),(580,2250),(500,2572),(400,2555),(250,2500),(65,2475),(100,2250),(200,1880),(250,1560),(285,1270),(310,1000),(330,700),(345,540),(390,320),(420,230)],
 [(433,145),(1290,107),(870,212),(935,895),(66,2475),(498,2570),(1530,2475),(1931,2335)]))
LEFT=('milano','laurier') # the photo cuts off the right hem: take widths from the left leg alone
n=sys.argv[1];a=cv2.imread(f'store/{n}-up.png');h,w=a.shape[:2];k=2576/2000
p=np.array(UP[n][0] if n in UP else P[n][1],float)
p=p/k if n in UP else np.c_[1500-p[:,1],p[:,0]] if n=='herring' else np.c_[1500-p[:,0],2000-p[:,1]]
p*=k
# corners (upright, 1500x2000 space): waist L, waist R, waist centre, crotch, hem L outer/inner, hem R inner/outer
K=[tuple(np.array(q)/k) for q in UP[n][1]] if n in UP else dict(taupe=[(335,62),(1018,62),(690,104),(688,715),(48,1872),(385,1943),(1202,1890),(1497,1775)],
grey=[(368,72),(1082,62),(740,104),(735,746),(52,1835),(415,1903),(1142,1903),(1486,1824)],
navy=[(412,80),(1082,68),(740,104),(778,682),(114,1888),(488,1955),(1132,1930),(1462,1838)],
olive=[(345,64),(1072,74),(740,98),(748,752),(196,1935),(487,1960),(992,1948),(1268,1932)],
herring=[(375,55),(1094,53),(745,97),(735,772),(118,1886),(438,1950),(1160,1917),(1469,1843)])[n]
WL,WR,WC,CR,HLo,HLi,HRi,HRo=[np.array(q,float)*k for q in K]
# refine the traced outline to the cloth's true edge
m=np.zeros((h,w),np.uint8);cv2.fillPoly(m,[p.astype(np.int32)],255);r=9;E=cv2.getStructuringElement(2,(2*r+1,)*2)
g=np.full((h,w),cv2.GC_BGD,np.uint8);g[cv2.dilate(m,E)>0]=2;g[m>0]=3;g[cv2.erode(m,E,borderValue=255)>0]=1
cv2.grabCut(a,g,None,np.zeros((1,65)),np.zeros((1,65)),3,cv2.GC_INIT_WITH_MASK)
q=np.where((g==1)|(g==3),255,0).astype(np.uint8);D=cv2.getStructuringElement(2,(17,17));q=cv2.morphologyEx(cv2.morphologyEx(q,3,D),2,D)
def side(A,B,out,inset=11): # cloth edge between two corners, evenly spaced; out = +1 if cloth is to the left of it
  ys=np.linspace(A[1],B[1],400);xs=A[0]+(B[0]-A[0])*np.linspace(0,1,400);e=[]
  poly=p;rows=[]
  for y_,x_ in zip(ys,xs):
    run=q[int(np.clip(y_,0,h-1))]>0;ed=np.flatnonzero(np.diff(run.astype(np.int8))==(-1 if out>0 else 1))
    c=ed[np.abs(ed-x_)<170*k] if len(ed) else ed
    e.append(c[np.argmin(np.abs(c-x_))] if len(c) else np.nan)
  e=np.array(e,float);ok=~np.isnan(e);e=np.interp(ys,ys[ok],e[ok]) if ok.any() else xs
  med=np.array([np.median(e[max(0,i-12):i+13]) for i in range(400)]);e=g1(med,7,mode='nearest')
  return np.c_[e-out*inset,ys]
def length(l):return np.r_[0,np.cumsum(np.hypot(*np.diff(l,axis=0).T))]
def at(l,s):L=length(l);return np.c_[np.interp(s,L,l[:,0]),np.interp(s,L,l[:,1])]
oL=side(WL,HLo,-1);oR=side(WR,HRo,1);iL=side(CR+[0,30],HLi,1);iR=side(CR+[0,30],HRi,-1);iL[0]=iR[0]=CR;
iL[:20]=np.linspace(CR,iL[20],20,endpoint=False);iR[:20]=np.linspace(CR,iR[20],20,endpoint=False)
ins=(length(iL)[-1]+length(iR)[-1])/2;ris=np.hypot(*(CR-WC));tot=int(ris+ins);rows=np.arange(tot+1)
maps={}
for s_,o,inn in((-1,oL,iL),(1,oR,iR)):
  li=length(inn)[-1];lo=length(o)[-1];v=np.clip((rows-ris)/ins,0,1)
  I=at(inn,v*li);up=rows<ris;I[up]=WC+(CR-WC)*(rows[up]/ris)[:,None]
  oc=lo-li;so=np.where(up,rows/ris*oc,oc+v*li);O=at(o,so)
  maps[s_]=(I,O)
wd={s_:np.hypot(*(O-I).T) for s_,(I,O) in maps.items()}
W=wd[-1].copy() if n in LEFT else (wd[-1]+wd[1])/2;W0=W.copy();i=int(ris);b=int(ris*.55);e=int(ris+ins*.38);pv=rows.astype(float);from_=np.r_[np.arange(0,b),np.arange(e,len(W))];from scipy.interpolate import PchipInterpolator as PI;ks=np.r_[np.arange(0,b,60),np.arange(e,len(W),60)];W=PI(ks,g1(W0,15,mode='nearest')[ks])(np.minimum(rows,ks[-1]));W=g1(W,40,mode='nearest')   # the pair's real width, both legs averaged
gap=np.where(rows<ris,0,np.clip(rows-ris,0,None)/ins)**.8*.5*.16*W[-1]*1.1
xo=gap+W;hw=int(xo.max()+30);H=tot+1
mx=np.zeros((H,2*hw),np.float32);my=mx.copy();M=np.zeros((H,2*hw),np.uint8);TT=np.zeros((H,2*hw),np.float32)
for s_,(I,O) in maps.items():
  X=np.arange(hw);t=(X[None]-gap[:,None])/W[:,None];ok=(t>=0)&(t<=1);tc=np.clip(t,0,1)
  bx=I[:,:1]+(O[:,:1]-I[:,:1])*tc;by=I[:,1:]+(O[:,1:]-I[:,1:])*tc
  if s_>0:mx[:,hw:],my[:,hw:],M[:,hw:],TT[:,hw:]=bx,by,ok*255,tc
  else:mx[:,hw-1::-1],my[:,hw-1::-1],M[:,hw-1::-1],TT[:,hw-1::-1]=bx,by,ok*255,tc
o=cv2.remap(a,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
qm=cv2.remap(cv2.GaussianBlur(cv2.erode(q,cv2.getStructuringElement(2,(17,17))),(0,0),2),mx,my,cv2.INTER_LINEAR);qm[300:]=255;M=np.minimum(M,np.where(qm>128,255,0).astype(np.uint8));M[H-24:]=0
np.savez(f'store/{n}-w.npz',img=o,mask=M,t=TT,gap=gap,W=W,ris=ris,ins=ins,hw=hw)
v=o.copy();v[M==0]=(238,244,247);cv2.imwrite(f'store/{n}-w.png',v)
d=a.copy()
for s_,(I,O) in maps.items():
  for l in(I,O):cv2.polylines(d,[l.astype(np.int32)],False,(0,0,255),5)
cv2.imwrite(f'store/{n}-d.png',d)
