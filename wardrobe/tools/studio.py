# photographs the surface in a virtual studio. usage: studio.py name samples scale
import bpy,sys,numpy as np,cv2,time
n,spp,sc=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]);z=np.load(f'store/{n}-h.npz');H,alb,mat,M,S=z['H'],z['alb'],z['mat'],z['mask'],int(z['S']);h,w=H.shape
bpy.ops.wm.read_factory_settings(use_empty=True);sn=bpy.context.scene
idx=np.arange(h*w).reshape(h,w);ok=M>.01;f=ok[:-1,:-1]&ok[1:,:-1]&ok[:-1,1:]&ok[1:,1:]
q=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1)[f];use=np.zeros(h*w,bool);use[q.ravel()]=True;re=np.cumsum(use)-1;q=re[q];yy,xx=np.divmod(np.flatnonzero(use),w)
co=np.stack([(xx-w/2)/S,-H.ravel()[use],(h/2-yy)/S],-1).astype(np.float32) # x right, z up, toward camera = -y
me=bpy.data.meshes.new('t');me.vertices.add(len(co));me.vertices.foreach_set('co',co.ravel());me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel().astype(np.int32));me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype=np.int32))
uv=me.uv_layers.new(name='u');vi=q.ravel();uv.data.foreach_set('uv',np.stack([(xx[vi]+.5)/w,1-(yy[vi]+.5)/h],-1).astype(np.float32).ravel());me.polygons.foreach_set('use_smooth',np.ones(len(q),bool))
me.update();me.validate();ob=bpy.data.objects.new('t',me);sn.collection.objects.link(ob)
def img(nm,a,cs):
  i=bpy.data.images.new(nm,w,h,float_buffer=False);a=a[::-1].astype(np.float32)/255;i.colorspace_settings.name=cs;i.pixels.foreach_set(np.dstack([a,np.ones((h,w),np.float32)]).ravel());i.update();return i
m=bpy.data.materials.new('c');
try:m.use_nodes=True
except Exception:pass
nt=m.node_tree;bs=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
tx=nt.nodes.new('ShaderNodeTexImage');tx.image=img('a',alb,'sRGB');nt.links.new(tx.outputs[0],bs.inputs['Base Color'])
rm=np.dstack([np.where(mat==1,70,np.where(mat==2,85,float(z['rough'])*255 if 'rough' in z else 225)),np.where(mat==1,255,0),np.where(mat==0,255,0)]);t2=nt.nodes.new('ShaderNodeTexImage');t2.image=img('r',rm,'Non-Color');sp=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(t2.outputs[0],sp.inputs[0])
nt.links.new(sp.outputs[0],bs.inputs['Roughness']);nt.links.new(sp.outputs[1],bs.inputs['Metallic']);mu=nt.nodes.new('ShaderNodeMath');mu.operation='MULTIPLY';mu.inputs[1].default_value=float(z['sheen']) if 'sheen' in z else {'herring':.35,'grey':.22}.get(n,.14);nt.links.new(sp.outputs[2],mu.inputs[0]);nt.links.new(mu.outputs[0],bs.inputs['Sheen Weight']);bs.inputs['Sheen Roughness'].default_value=.45;bs.inputs['Specular IOR Level'].default_value=.25
me.materials.append(m)
from mathutils import Vector
def area(p,t,sx,sy,e):
  l=bpy.data.lights.new('l','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=e;o=bpy.data.objects.new('l',l);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();sn.collection.objects.link(o)
area((-120,-120,75),(0,0,5),70,120,3.6e5);area((130,-150,20),(0,0,0),120,160,6.5e4);area((0,-60,150),(0,0,20),120,50,6e4)
wd=bpy.data.worlds.new('w');sn.world=wd
try:wd.use_nodes=True
except Exception:pass
bg=next(x for x in wd.node_tree.nodes if x.type=='BACKGROUND');bg.inputs[0].default_value=(1,1,1,1);bg.inputs[1].default_value=.24
ca=bpy.data.cameras.new('c');ca.type='ORTHO';ca.ortho_scale=max(w,h)/S;ca.clip_end=1000;co_=bpy.data.objects.new('c',ca);co_.location=(0,-300,0);co_.rotation_euler=(np.pi/2,0,0);sn.collection.objects.link(co_);sn.camera=co_
r=sn.render;r.engine='CYCLES';r.resolution_x=int(w*sc);r.resolution_y=int(h*sc);r.film_transparent=True;r.threads_mode='FIXED';r.threads=4;sn.cycles.samples=spp;sn.cycles.use_denoising=spp<40;sn.cycles.max_bounces=4;sn.cycles.pixel_filter_type='BLACKMAN_HARRIS'
sn.view_settings.view_transform='Standard';r.image_settings.file_format='PNG';r.image_settings.color_mode='RGBA';r.image_settings.color_depth='16';r.filepath=__import__('os').getcwd()+f'/store/{n}-3d.png';t0=time.time();bpy.ops.render.render(write_still=True);print(n,len(co),round(time.time()-t0,1),'s')
