# Studio retouch for shoes, from one sharp side photo: one shoe only, loose laces removed and what they hid rebuilt, sole cleaned, light neutral.
# The materials stay the photo's own. usage: shoe.py vans|puma photo.jpg   writes store/<name>-v3.png
# all points are traced on the full-size photo, in pixels
import sys,numpy as np,cv2
from PIL import Image,ImageOps
from scipy.interpolate import PchipInterpolator as P
from scipy.ndimage import gaussian_filter as G
n=sys.argv[1];I=np.array(ImageOps.exif_transpose(Image.open(sys.argv[2])).convert('RGB')).astype(np.float32);h,w=I.shape[:2];yy,xx=np.mgrid[0:h,0:w].astype(np.float32);rng=np.random.default_rng(3)
def spline(p,closed=False,k=12): # soft curve through the traced points
  p=np.array(p,float);q=np.vstack([p[-2:],p,p[:3]]) if closed else np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]);o=[]
  for i in range(1,len(q)-2):
    a,b,c,d=q[i-1:i+3]
    for t in np.linspace(0,1,k,endpoint=False):o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
  return np.array(o)
def poly(p,soft=True,closed=True):
  m=np.zeros((h,w),np.uint8);q=spline(p,True) if soft else np.array(p,float);cv2.fillPoly(m,[np.round(q*16).astype(np.int32)],255,cv2.LINE_AA,4);return m.astype(np.float32)/255
def grow(m,r):return cv2.dilate(m,cv2.getStructuringElement(2,(2*r+1,)*2))
def put(m,v):
  global I
  I=I*(1-m[...,None])+v*m[...,None]
def synth(rect,hp=14,a=1.): # endless cloth with the same grain as a clean patch of it
  x0,y0,x1,y1=rect;p=I[y0:y1,x0:x1].mean(2);p=p-G(p,hp);win=np.outer(np.hanning(p.shape[0]),np.hanning(p.shape[1]));z=np.zeros((h,w),np.float32);z[:p.shape[0],:p.shape[1]]=p*win
  r=np.fft.irfft2(np.fft.rfft2(z)*np.exp(2j*np.pi*rng.random((h,w//2+1))),(h,w));return (r/r.std()*p.std()*a)[...,None]
def under(reg,bad,rect,s=45,a=1.,lo=0,hi=70): # lo..hi: brightness that counts as this material. paint a hidden part of one material: grain from a clean patch, light from its visible surroundings
  l=G(I.mean(2),1);ok=((reg>.9)&(grow(bad,7)<.05)&(l>=lo)&(l<hi)).astype(np.float32);f=4;d=lambda q:cv2.resize(q,(w//f,h//f),interpolation=cv2.INTER_AREA);o=np.zeros_like(I);W=G(d(ok),s/f)+1e-5*G(d(ok),4*s/f)+1e-12
  for c in range(3):o[...,c]=cv2.resize(((G(d(ok*I[...,c]),s/f)+1e-5*G(d(ok*I[...,c]),4*s/f))/W).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
  put(G(bad,1.2)*reg,np.clip(o+synth(rect,a=a),0,255))
def along(bad,curve,box): # rebuild bands that run along a curve, by carrying them in from both sides
  x0,y0,x1,y1=box;c=P(*np.array(curve,float).T)(np.arange(w),extrapolate=True);X=np.arange(x0,x1);v=np.arange(y0,y1);mx,mv=np.meshgrid(X,v);my=(mv+c[mx]).astype(np.float32);mx=mx.astype(np.float32)
  s=cv2.remap(I,mx,my,cv2.INTER_CUBIC);b=cv2.remap(bad,mx,my,cv2.INTER_LINEAR)>.02;o=s.copy()
  for r in range(len(v)):
    j=np.flatnonzero(b[r])
    if not len(j):continue
    for g in np.split(j,np.flatnonzero(np.diff(j)>1)+1):
      a,z=g[0],g[-1];t=((g-a+1)/(z-a+2))[:,None];L=np.clip(2*a-1-g,0,len(X)-1);R=np.clip(2*z+1-g,0,len(X)-1);L=np.where(b[r][L],max(a-1,0),L);R=np.where(b[r][R],min(z+1,len(X)-1),R);k=t*t*(3-2*t);o[r,g]=s[r,L]*(1-k)+s[r,R]*k
  ux=(xx-x0).astype(np.float32);uy=(yy-c[None]-y0).astype(np.float32);back=cv2.remap(o,ux,uy,cv2.INTER_CUBIC);ins=(ux>=0)&(ux<x1-x0-1)&(uy>=0)&(uy<y1-y0-1);put(G(bad,1.)*ins,back)
def stitch(p,m,col=(205,203,198),L=17,gap=8,t=3.4):
  q=spline(p);l=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];f=lambda s:np.array([np.interp(s,l,q[:,0]),np.interp(s,l,q[:,1])]);z=np.zeros((h,w),np.uint8)
  for s in np.arange(0,l[-1],L+gap):cv2.line(z,tuple(np.int32(f(s)*16)),tuple(np.int32(f(min(s+L,l[-1]))*16)),255,round(t),cv2.LINE_AA,4)
  z=G(z.astype(np.float32)/255,.7)*(m>.5);put(np.clip(G(np.roll(z,3,0),1.5),0,1)*.7,I*.35);put(np.clip(z*1.1,0,1),np.array(col,np.float32)*(.9+.1*np.sin(xx*.9+yy*.9))[...,None])
def neutral(rect,to): # white balance and exposure from a part that is white in real life
  global I
  x0,y0,x1,y1=rect;I=I*(np.array(to,np.float32)/np.median(I[y0:y1,x0:x1].reshape(-1,3),0))
def whiten(reg,L=89,keep=.6,lo=30,hi=55): # clean rubber: even tone, its moulded texture kept
  global I
  lab=cv2.cvtColor(np.clip(I/255,0,1).astype(np.float32),cv2.COLOR_RGB2LAB);l=lab[...,0];wt=reg*np.clip((l-lo)/(hi-lo),0,1);f=4;d=lambda q:cv2.resize(q,(w//f,h//f),interpolation=cv2.INTER_AREA)
  b=cv2.resize((G(d(l*wt),9)/np.maximum(G(d(wt),9),1e-3)).astype(np.float32),(w,h));new=L+keep*np.clip(l-b,-22,9)+.22*np.clip(b-np.average(b,weights=wt+1e-9),-25,12);o=lab.copy();o[...,0]=np.clip(new,0,97);o[...,1]*=.15;o[...,2]=o[...,2]*.12+1.2
  put(wt,np.clip(cv2.cvtColor(o.astype(np.float32),cv2.COLOR_LAB2RGB),0,1)*255)
def lift(g=.86):
  global I
  I=255*np.clip(I/255,0,1)**g
def save(al,turn=0):
  global I
  d=cv2.distanceTransform((al>.5).astype(np.uint8),cv2.DIST_L2,5);I=I*(1-.24*np.exp(-d/13)*np.clip((I.mean(2)-110)/60,0,1))[...,None] # white parts turn away at the edge
  if turn:M=cv2.getRotationMatrix2D((w/2,h/2),turn,1);I=cv2.warpAffine(I.astype(np.float32),M,(w,h),flags=cv2.INTER_CUBIC,borderMode=1);al=cv2.warpAffine(al.astype(np.float32),M,(w,h))
  al=np.clip((G(al,1.6)-.5)*2.2+.42,0,1);ys,xs=np.where(al>.02);R=np.dstack([np.clip(I,0,255)*al[...,None],al*255])[ys.min():ys.max()+1,xs.min():xs.max()+1].astype(np.float32);k=1500/R.shape[1];R=cv2.resize(R,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);a=R[...,3:]/255
  c=np.where(a>.004,R[...,:3]/np.maximum(a,.004),0);s=c-cv2.GaussianBlur(c,(0,0),1.1);c=np.where(a>.98,c+.35*s,c);Image.fromarray(np.dstack([np.clip(c,0,255),a*255]).round().astype(np.uint8),'RGBA').save(f'store/{n}-v3.png');print(n,R.shape)
def lacecut(): # the loose lace of the photo, laid out flat: the new laces are made of it
  q=spline([(1277,668),(1273,700),(1291,755),(1311,800),(1338,850),(1371,900)]);l=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];S=np.arange(0,l[-1]);X=np.interp(S,l,q[:,0]);Y=np.interp(S,l,q[:,1]);d=np.hypot(np.gradient(X),np.gradient(Y));nx,ny=-np.gradient(Y)/d,np.gradient(X)/d;v=np.linspace(-24,24,49)[:,None]
  return cv2.remap(I,(X+v*nx).astype(np.float32),(Y+v*ny).astype(np.float32),cv2.INTER_CUBIC)
def lace(a,b,W,k): # one flat lace from its eyelet, over the edge
  a,b=np.array(a,float),np.array(b,float);D=np.hypot(*(b-a));u=(b-a)/D;s=(xx-a[0])*u[0]+(yy-a[1])*u[1];q=-(xx-a[0])*u[1]+(yy-a[1])*u[0]+5*np.sin(np.pi*np.clip(s/D,0,1));H=W/2*np.clip(.72+s/60,.72,1);m=np.clip(H-np.abs(q)+.5,0,1)*np.clip(s+1,0,1)*np.clip(D-s+1,0,1)
  for x0 in(0,D): # rounded ends
    e=np.clip(np.abs(s-x0)/12,0,1);m=m*np.clip((H-12*(1-np.sqrt(1-(1-e)**2)))-np.abs(q)+.5,0,1)
  put(np.clip(G(np.roll(m,(9,4),(0,1)),6),0,1)*.8*(1-m)*sil,I*.2);t=cv2.remap(LC,np.clip(s+8+k*9,0,LC.shape[1]-1).astype(np.float32),np.clip(q/H*22+24,0,48).astype(np.float32),cv2.INTER_CUBIC)
  t=(.25*t+.75*t.mean(2,keepdims=True))/np.median(LC)*218;sh=1-.55*np.exp(-np.maximum(s,0)/10)-.10*(np.abs(q)/H)**4-.38*np.clip((s-D+26)/26,0,1)**2;put(m,np.clip(t*sh[...,None],0,246));return m
if n=='vans':
  neutral((1180,905,1260,965),(214,214,213));LC=lacecut()
  A=[(298,631),(325,602),(386,594),(430,612),(480,632),(563,649),(671,657),(778,650),(878,631),(971,594),(1020,566),(1048,525),(1072,478),(1094,446),(1118,417),(1182,436),(1273,500),(1314,548),(1400,600),(1500,662),(1600,735),(1680,790),(1740,804),(1850,820),(1955,842),(2080,863),(2210,895),(2309,921),(2395,985),(2432,1040),(2455,1090),(2468,1130),(2458,1190),(2420,1255),(2350,1320),(2270,1375),(2190,1412),(2100,1443),(1950,1478),(1820,1497),(1720,1501),(1600,1497),(1450,1480),(1300,1457),(1150,1433),(1009,1422),(778,1417),(625,1408),(532,1392),(455,1365),(394,1327),(345,1275),(322,1258),(308,1220),(290,1172),(283,1125),(287,1100),(281,1070),(273,1020),(266,960),(263,880),(265,800),(270,755),(281,730),(288,685)]
  sil=poly(A)
  bad=np.zeros((h,w),np.float32)
  for p in([(1238,672),(1255,655),(1290,655),(1308,665),(1308,700),(1320,740),(1360,820),(1400,900),(1440,965),(1480,1020),(1530,1065),(1600,1110),(1680,1135),(1760,1135),(1800,1120),(1825,1095),(1850,1060),(1872,1085),(1862,1130),(1832,1166),(1780,1184),(1710,1183),(1640,1164),(1560,1128),(1470,1064),(1400,984),(1340,894),(1290,824),(1255,764),(1238,715)],
   [(1352,735),(1370,718),(1408,730),(1428,770),(1448,815),(1490,860),(1550,895),(1620,912),(1670,902),(1705,900),(1692,938),(1640,962),(1580,962),(1500,938),(1438,898),(1406,840),(1386,790),(1362,755)],
   [(1448,798),(1460,768),(1500,722),(1560,715),(1575,750),(1530,798),(1480,815)],[(1532,848),(1560,802),(1610,790),(1645,830),(1630,853),(1570,872),(1543,865)],[(1615,908),(1630,872),(1660,850),(1705,880),(1692,918),(1650,930)],
   [(1262,600),(1310,550),(1340,535),(1400,505),(1460,500),(1515,525),(1550,590),(1570,620),(1640,690),(1710,735),(1765,805),(1805,822),(1835,880),(1852,960),(1860,1000),(1874,1040),(1925,1078),(1965,1126),(2016,1176),(2066,1236),(2116,1296),(2156,1356),(2202,1420),(2190,1452),(2126,1458),(2094,1420),(2054,1352),(2004,1284),(1954,1214),(1894,1154),(1844,1104),(1794,1044),(1734,979),(1674,904),(1614,834),(1554,764),(1494,718),(1420,672),(1360,625),(1330,628),(1290,628)]):bad=np.maximum(bad,poly(p,0))
  bad=grow(bad,7)
  est=poly([(1135,530),(1190,545),(1270,590),(1330,625),(1400,668),(1470,705),(1500,725),(1560,762),(1620,792),(1700,805),(1822,815),(1836,880),(1846,940),(1850,1000),(1868,1040),(1838,1085),(1800,1062),(1760,1040),(1700,1007),(1620,975),(1540,937),(1460,896),(1400,862),(1330,822),(1255,780),(1200,745),(1120,705),(1050,672),(1015,660)],0)
  vmp=poly([(1822,815),(1836,880),(1846,940),(1850,1000),(1882,1052),(1920,1100),(1955,1150),(1985,1200),(2005,1262),(2100,1236),(2300,1148),(2400,1040),(2300,925),(2100,868)],0)
  stp=poly([(980,990),(1050,950),(1100,915),(1140,895),(1190,888),(1240,900),(1300,925),(1360,955),(1430,985),(1500,1015),(1560,1040),(1620,1065),(1680,1080),(1720,1080),(1750,1065),(1765,1045),(1800,1063),(1838,1085),(1825,1115),(1800,1138),(1760,1152),(1700,1153),(1640,1145),(1580,1130),(1500,1104),(1430,1075),(1360,1040),(1290,1005),(1220,983),(1170,978),(1120,992),(1050,1030),(980,1065)],0)
  fx=spline([(290,1115),(317,1158),(394,1196),(494,1223),(648,1235),(778,1236),(1009,1250),(1240,1273),(1300,1280),(1500,1295),(1700,1297),(1900,1285),(2000,1266),(2100,1236),(2200,1200),(2300,1148),(2360,1103),(2402,1050),(2400,1012),(2370,965),(2309,918)]);fox=poly(np.vstack([fx,[(2600,900),(2600,1700),(200,1700),(200,1115)]]),0)
  thr=poly([(1270,590),(1330,625),(1400,668),(1500,725),(1560,762),(1620,792),(1710,806),(1710,780),(1600,700),(1500,630),(1400,570),(1320,530),(1290,560)],0)
  can=np.clip(1-est-vmp-stp-fox-thr,0,1)
  along(grow(bad,24)*fox*(xx>1900),[(1700,1341),(1800,1338),(1900,1327),(2000,1309),(2110,1280),(2200,1252),(2300,1204)],(1760,-60,2330,190))
  hair=poly([(630,990),(720,970),(800,1000),(790,1050),(700,1050),(630,1030)]);under(can*(G(I.mean(2),3)<85),hair,(900,1135,1150,1235),30);under(can,bad,(900,1135,1150,1235));under(stp,bad,(1190,912,1250,950),35,.45,lo=185,hi=999);under(est,bad,(2050,950,2250,1120),60);under(vmp,bad,(2050,950,2250,1120),60)
  put(G(np.maximum(bad,thr)*thr,1),np.array([10,10,11],np.float32)+synth((900,1135,1150,1235),a=.35))
  for m,r in((est,2.2),(vmp,2.2),(stp,1.6)): # a raised edge where one layer lies on the next
    e=np.clip(G(m,r)*2,0,1)*(m<.5);put(e*bad*.75,I*.3)
  put(G(np.clip(cv2.Canny((est*255).astype(np.uint8),50,150)/255.+cv2.Canny((vmp*255).astype(np.uint8),50,150)/255.,0,1).astype(np.float32),1.5)*bad*.9,np.array([44,43,44],np.float32))
  stitch([(1060,672),(1120,690),(1200,730),(1265,765),(1335,803),(1405,843),(1470,876),(1545,917),(1625,956),(1705,988),(1765,1020),(1830,1055)],bad)
  stitch([(1150,552),(1200,567),(1275,608),(1335,643),(1405,686),(1475,723),(1550,775),(1610,808),(1690,822),(1740,822),(1810,830)],bad)
  for p in([(1840,850),(1848,900),(1850,950),(1860,1000),(1888,1035),(1918,1072),(1940,1108),(1957,1142),(1976,1185),(1990,1235)],[(1858,850),(1866,900),(1868,950),(1880,990),(1908,1020),(1938,1055),(1958,1095),(1975,1130),(1994,1172),(2010,1225)]):stitch(p,bad*vmp)
  stitch([(1200,1268),(1300,1218),(1400,1186),(1500,1171),(1620,1176),(1710,1194),(1782,1220),(1840,1180),(1900,1150),(1945,1115)],bad*can);stitch([(1255,1270),(1330,1231),(1430,1206),(1540,1200),(1640,1204),(1720,1222),(1790,1250),(1850,1208),(1910,1175),(1965,1150)],bad*can)
  for p in([(1100,930),(1140,910),(1190,902),(1240,914),(1300,940),(1360,970),(1430,1000),(1500,1030),(1560,1055),(1620,1080),(1680,1094),(1728,1092),(1758,1076),(1772,1060)],[(1772,1060),(1800,1075),(1822,1088),(1812,1108),(1792,1126),(1758,1139),(1700,1140),(1640,1132),(1580,1116),(1500,1090),(1430,1061),(1360,1026),(1290,991),(1220,969)]):stitch(p,bad*stp,(178,178,178),15,8,1.6)
  whiten(fox*sil,88,.55);low=poly(np.vstack([fx[fx[:,0]<2405][:-30]+[0,80],[(2600,1100),(2600,1700),(200,1700),(200,1190)]]),0);whiten(low*sil,88,.4,8,26)
  for x,y in((1285,674),(1380,737),(1466,796),(1550,848),(1640,897)):put(np.exp(-(((xx-x)/16)**2+((yy-y)/14)**2)**2),np.array([6,6,6],np.float32))
  lift(.84)
  a=cv2.cvtColor(np.clip(I/255,0,1).astype(np.float32),cv2.COLOR_RGB2LAB);a[...,1:]*=np.where((xx<335)&(yy>1165),1,.4)[...,None];I=cv2.cvtColor(a,cv2.COLOR_LAB2RGB)*255 # floor colour out, red heel tab kept
  L=cv2.erode(sil,np.ones((7,7)))
  for k,(a,b) in enumerate((((1640,893),(1720,801)),((1550,845),(1639,749)),((1466,794),(1564,689)),((1381,735),(1486,626)),((1286,672),(1396,564)))):L=np.maximum(L,lace(a,b,58,k))
  save(L)
if n=='puma':
  neutral((720,1030,840,1060),(240,240,240))
  A=[(402,400),(408,382),(425,366),(450,352),(490,342),(530,345),(570,362),(598,388),(620,420),(650,470),(690,520),(740,545),(790,553),(850,548),(920,520),(990,488),(1050,450),(1100,420),(1150,411),(1185,418),(1215,410),(1250,397),(1290,412),(1322,440),(1342,480),(1350,512),(1375,520),(1405,532),(1425,552),(1440,530),(1465,522),(1488,534),(1484,580),(1492,622),(1530,648),(1570,652),(1592,622),(1606,602),(1630,604),(1640,624),(1634,655),(1648,674),(1668,664),(1686,674),(1692,700),(1720,714),(1770,733),(1850,749),(1950,760),(2050,771),(2120,785),(2190,815),(2250,850),(2284,895),(2294,945),(2284,1006),(2252,1100),(2200,1165),(2122,1229),(2026,1289),(1913,1334),(1783,1360),(1652,1358),(1522,1336),(1391,1313),(1261,1293),(1130,1281),(994,1271),(878,1278),(771,1282),(648,1262),(555,1231),(471,1188),(412,1142),(380,1094),(367,1043),(378,989),(404,951),(414,889),(402,828),(407,789),(422,772),(440,735),(459,712),(467,628),(465,551),(448,497),(425,443),(413,416)]
  sil=poly(A)
  st=poly([(1028,760),(1022,800),(1030,900),(1036,1000),(1038,1060),(1038,1120),(1038,1205),(1066,1205),(1068,1120),(1076,1000),(1084,900),(1072,800),(1076,740),(1050,720)],0);up=poly([(1222,598),(1150,608),(1090,632),(1048,668),(1022,716),(1018,765),(1078,765),(1084,712),(1130,682),(1222,656)],0)
  st=grow(st,4);up=grow(up,4)*(1-st);cur=[(900,0),(1000,31),(1100,62),(1200,91)]
  along(st,cur,(930,640,1180,1260))
  foam=poly([(985,1040),(1120,1062),(1120,1172),(985,1140)],0);under(foam*np.maximum(G(I.mean(2),2)>185,st),grow(st,7),(720,1030,840,1060),11,.4,lo=200,hi=999)
  msh=poly([(960,600),(1230,560),(1230,700),(1090,745),(950,745)],0);under(msh,up,(1100,700,1185,735),40,.9)
  ln=poly([(1000,815),(1100,835),(1100,970),(1000,945)],0);under(ln,st,(1100,1000,1180,1045),30,.7)
  for q in([(1012,838.9),(1031,842.7),(1092,854.9),(1092,866.1),(1031,853),(1012,848.9)],[(1012,901.6),(1035,909),(1092,927.4),(1092,941.5),(1035,920.7),(1012,912.3)]):put(poly(q,0)*G(grow(st,9),2),np.array([236,236,237],np.float32))
  m=st*0;c,s=np.cos(.22),np.sin(.22);u=(xx-1054)*c+(yy-1135)*s+.18*(yy-1135);v=-(xx-1054)*s+(yy-1135)*c;r=(np.abs(u/20)**2.3+np.abs(v/16.5)**2.3)**(1/2.3);ri=(np.abs(u/7)**2.3+np.abs(v/6)**2.3)**(1/2.3);put(np.clip((1-r)*18+.5,0,1)*np.clip((ri-1)*7+.5,0,1),np.array([16,16,17],np.float32))
  dk=poly([(1490,560),(1660,560),(1640,720),(1560,790),(1470,700)],0) # second shoe seen between the laces
  lum=G(I.mean(2),2);put(dk*np.clip((lum-70)/30,0,1),np.array([16,16,18],np.float32))
  sole=poly([(360,930),(420,950),(520,1020),(600,1020),(640,985),(840,985),(1000,1020),(1300,1100),(1600,1180),(1900,1180),(2150,1100),(2292,985),(2310,1400),(300,1400)],0);whiten(sole*sil,92,.8,40,62)
  d=cv2.distanceTransform((sil>.5).astype(np.uint8),cv2.DIST_L2,5);lab=I.max(2)-I.min(2);edge=(d<20)*(yy>1180)*np.clip((xx-470)/200,0,1);l=I.mean(2);put(G((edge*(l>42)*((l<165)|(d<9))).astype(np.float32),1.5),np.array([22,22,23],np.float32)+rng.standard_normal((h,w,1))*2.5)
  a=cv2.cvtColor(np.clip(I/255,0,1).astype(np.float32),cv2.COLOR_RGB2LAB);a[...,1:]*=.35;I=cv2.cvtColor(a,cv2.COLOR_LAB2RGB)*255 # black and white shoe: take the floor's colour out
  lift(.80);save(cv2.erode(sil,np.ones((7,7))),3.5)
