import {flightPath,lapStart,lapDuration,lapEnd,departEnd} from './flightPath'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {headGeometry} from './raceAthlete'
const pi=Math.PI,V=T.Vector3,sin=Math.sin
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
type Obj=T.Object3D
function group(p:Obj,x=0,y=0,z=0){const a=new T.Group();a.position.set(x,y,z);p.add(a);return a}
const metal=(color:string,metalness=.52,roughness=.32)=>new T.MeshStandardMaterial({color,metalness,roughness})
function mesh(p:Obj,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o
}
function cyl(p:Obj,m:T.Material,y:number,r:number,h:number,top=r,x=0,z=0){
 return mesh(p,new T.CylinderGeometry(top,r,h,48),m,x,y,z)
}
function box(p:Obj,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
 return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)
}
function texture(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
 const a=document.createElement('canvas');a.width=w;a.height=h;paint(a.getContext('2d')!)
 const map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
}
function skin(color:string,id:number){
 const map=texture(768,1536,c=>{
  c.fillStyle='#e6e5df';c.fillRect(0,0,768,1536)
  c.fillStyle=color;c.fillRect(0,48,768,105);c.fillRect(0,1250,768,180)
  c.fillStyle='#152335';c.fillRect(0,330,768,76);c.fillRect(0,1480,768,56)
  for(let i=0;i<16;i++){
   c.fillStyle='rgba(30,37,45,.18)';c.fillRect(0,i*96,768,2)
   for(let j=0;j<96;j++)c.fillRect(j*8,i*96+5,2,2)
   c.fillStyle='#333e4818';c.fillRect(i*48,0,1,1536)
  }
  c.textAlign='center';c.fillStyle='#12233c';c.font='bold 95px Arial'
  for(const [i,l] of [...'MIYO'].entries())c.fillText(l,384,629+i*105)
  c.fillStyle=color;c.font='900 88px Arial';c.fillText('0'+(id+1),384,1070)
  for(let i=0;i<3;i++){c.fillStyle='#ebbb35';c.fillRect(459,480+i*286,27,14)}
 })
 return new T.MeshStandardMaterial({map,metalness:.31,roughness:.34})
}
function vehicle(scene:Obj,id:number,head:T.BufferGeometry,face:T.Texture){
 const color=id?'#e02625':'#095be9',team=metal(color,.28),white=metal('#f3f3ec',.23),black=metal('#142031'),chrome=metal('#bdc9cf',.78)
 const root=group(scene,id?4.48:-4.48,1.04)
 const hull=cyl(root,skin(color,id),4.14,.64,7.06)
 hull.rotation.y=pi
 cyl(root,black,.52,.62,.28)
 for(const x of [-.32,0,.32]){
  cyl(root,black,.235,.155,.42,.09,x)
  for(let j=0;j<5;j++)cyl(root,chrome,.078+j*.055,.157-j*.008,.014,undefined,x)
 }
 for(const j of [-1,1]){
  const side=group(root,j*.867,.12)
  cyl(side,white,2.57,.291,4.53)
  cyl(side,team,4.71,.3,.28)
  cyl(side,white,5.29,.294,.89,.035)
  cyl(side,black,.19,.21,.32,.135)
  for(let k=0;k<10;k++)cyl(side,k===1?team:chrome,.42+k*.454,.295,k===1?.31:.025)
  box(root,chrome,j*.49,4.08,.417,.054,6.73,.048)
  box(root,black,j*.47,1.02,.42,.083,.55,.049)
 }
 cyl(root,black,7.73,.657,.16)
 cyl(root,team,8.27,.655,1.01,.619)
 cyl(root,white,9.11,.621,.72,.42)
 cyl(root,white,9.67,.421,.411,.19)
 cyl(root,team,9.965,.191,.19,.025)
 const port=group(root,0,8.29,.595)
 for(const [r,z,m] of [[.451,0,chrome],[.411,.03,black]] as const)cyl(port,m,0,r,.076,r,0,z).rotation.x=pi/2
 const pilot=mesh(port,head,new T.MeshStandardMaterial({map:face}),0,-.05,.126)
 pilot.scale.setScalar(.327)
 const suit=mesh(port,new T.SphereGeometry(.228,32,18),team,0,-.245,.112)
 suit.scale.set(1,.62,.61)
 const neck=mesh(port,new T.TorusGeometry(.151,.021,8,32),white,0,-.164,.153)
 neck.rotation.x=pi*.4
 const panel=box(port,black,0,-.262,.251,.136,.071,.027)
 for(let i=0;i<3;i++)box(panel,new T.MeshBasicMaterial({color:i===2?'#95ffe5':'#ffb635'}),-.04+i*.04,0,.018,.02,.013,.007)
 for(const s of [-1,1]){
  const ear=mesh(port,new T.SphereGeometry(.069,16,12),team,.27*s,.021,.151)
  ear.scale.set(.77,1.42,1)
  box(port,white,.143*s,-.238,.213,.036,.119,.029).rotation.z=-s*.39
 }
 const ring=mesh(port,new T.TorusGeometry(.374,.026,8,48),chrome,0,0,.16)
 ring.scale.y=1.01
 for(let n=0;n<12;n++)mesh(port,new T.SphereGeometry(.014,6,4),white,.423*sin(n*pi/6),.423*Math.cos(n*pi/6),.046)
 const plume=group(root,0,0)
 const flash=new T.PointLight(0xff7d24,0,17,1.4);plume.add(flash)
 const fire=texture(128,512,c=>{
  for(let y=0;y<512;y++){
   const v=y/512,r=60*(1-v*.9)*(.94+.06*sin(v*39))
   const grad=c.createLinearGradient(64-r,0,64+r,0)
   for(const [q,col] of [[0,'#ff501100'],[.24,'#ff941a99'],[.42,'#ffedbd'],[.5,'white'],[.58,'#ffedbd'],[.76,'#ff941a99'],[1,'#ff501100']] as const)grad.addColorStop(q,col)
   c.fillStyle=grad;c.globalAlpha=1-v**2;c.fillRect(0,y,128,1)
  }
 })
 for(const x of [-.53,0,.53]){
  const s=new T.Sprite(new T.SpriteMaterial({map:fire,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  s.center.set(.5,1);s.position.set(x,.15,0);s.scale.set(x?1.35:2,6.8,1);plume.add(s)
 }
 return {root,pilot,plume,flash}
}
// Batch the lattice, gantries and deck into a few draw calls.
function range(scene:T.Scene){
 const cube=new T.BoxGeometry(),matrices:T.Matrix4[]=[],colors:T.Color[]=[]
 const iron='#45505b',steel='#9e9d92',yellow='#f7a029',dark='#262c34'
 function beam(x:number,y:number,z:number,w:number,h:number,d:number,col=iron,roll=0){
  const a=new T.Matrix4().makeRotationZ(roll).scale(new V(w,h,d)).setPosition(x,y,z)
  matrices.push(a);colors.push(new T.Color(col))
 }
 const ground=metal('#504b4b',.26,.71)
 const asphalt=texture(768,768,c=>{
  c.fillStyle='#89878a';c.fillRect(0,0,768,768)
  for(let i=0;i<95000;i++){
   c.fillStyle=i%2?'#07070738':'#fff6eb4d';c.fillRect(Math.random()*768,Math.random()*768,2,2)
  }
  for(let i=0;i<8;i++){c.fillStyle='#232428';c.fillRect(0,i*96,768,1);c.fillRect(i*96,0,1,768)}
 })
 asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.set(5,2);ground.map=asphalt
 const shade=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#030207fd');g.addColorStop(.48,'#05020ba1');g.addColorStop(1,'#0b091700')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const contact=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false})
 for(const s of [-1,1]){
  mesh(scene,new T.PlaneGeometry(7,6),contact,s*4.48,.009,0).rotation.x=-pi/2
  mesh(scene,new T.PlaneGeometry(3.7,3),contact,s*4.48,1.013,0).rotation.x=-pi/2
  for(let i=0;i<4;i++)beam(s*(1.32+i*.067),.018,2.1,.025,.012,12,i%2?yellow:dark)
  for(let k=0;k<16;k++)beam(s*1.07,.013,k*.63-3,.054,.016,.34,'#888781')
 }
 box(scene,ground,0,-.24,0,44,.45,17)
 for(let i=-20;i<=20;i++)beam(i,0,0,.016,.01,17,dark)
 const arms:T.Group[]=[],lights:T.Mesh[]=[]
 const lamp=new T.MeshBasicMaterial({color:0xffe2a1}),beacon=new T.MeshBasicMaterial({color:0xff3724})
 for(const s of [-1,1]){
  const x=s*6.62
  for(const j of [-1,1])for(const z of [-.55,.55])beam(x+j*.5,5.21,z-.4,.092,10.42,.092,steel)
  for(let k=0;k<10;k++){
   for(const z of [-.55,.55]){
    beam(x,k+.5,z-.4,.061,1.39,.061,iron,k%2?pi/4:-pi/4)
    beam(x,k,z-.4,1.13,.074,.094,steel)
   }
   beam(x,k+.02,-.4,1.22,.081,1.25,dark)
   for(let j=-2;j<=2;j++)beam(x+j*.27,k+.18,.22,.017,.31,.017,yellow)
   beam(x,k+.33,.22,1.1,.017,.017,yellow)
   if(k%2===0)box(scene,lamp,x,k+.04,.25,.78,.046,.023)
  }
  for(let i=0;i<24;i++){
   beam(x-.31*s,i*.405+.18,.37,.35,.027,.027,iron)
   beam(x+.48*s,i*.405+.19,.19,.031,.444,.03,steel)
  }
  for(let i=0;i<2;i++)beam(x-s*(.16+.31*i),4.91,.365,.026,9.82,.026,yellow)
  for(let i=0;i<5;i++){
   beam(s*(2.62+i*.13),.54,1.89,.049,1.08,.079,steel)
   beam(s*(5.87+i*.13),.54,1.89,.049,1.08,.079,steel)
  }
  const arm=group(scene,x,0,0)
  for(const y of [4.9,7.42,8.33]){
   box(arm,metal(steel),-s*.82,y,0,1.64,.136,.34)
   box(arm,metal(yellow),-s*.82,y+.117,.141,1.61,.036,.061)
  }
  arms.push(arm)
  for(let k=0;k<3;k++)cyl(scene,metal(steel),5.15,.054,10.31,undefined,x+.18*k*s,.32)
  for(const p of [x,s*10.8]){
   beam(p,6.11,-.8,.044,12.22,.044,steel)
   lights.push(mesh(scene,new T.SphereGeometry(.065),beacon,p,12.21,-.8))
  }
  beam(4.48*s,.41,0,3.7,.82,3.61,dark)
  beam(4.48*s,.9,0,4.01,.21,3.86,steel)
  for(let k=-8;k<=8;k++)beam(4.48*s+k*.232,.918,1.94,.127,.197,.045,k%2?dark:yellow,.32)
  for(let i=0;i<7;i++){
   const x0=s*(8.8+i*1.54)
   beam(x0,.48,-4.8,1.46,.98,2,steel)
   beam(x0,.67,-3.75,1.35,.22,.05,dark)
   box(scene,lamp,x0,.67,-3.71,.68,.06,.04)
  }
  for(let i=0;i<3;i++){
   const x0=s*(9.57+i*1.57)
   cyl(scene,metal('#c5c5bf'),1.36,.59,2.72,undefined,x0,1)
   mesh(scene,new T.SphereGeometry(.591),metal('#c5c5bf'),x0,2.72,1)
  }
  for(let j=0;j<12;j++)box(scene,lamp,s*(j+1.32),.023,3.42,.134,.047,.11)
 }
 const frame=new T.InstancedMesh(cube,metal('white'),matrices.length)
 matrices.forEach((m,i)=>{frame.setMatrixAt(i,m);frame.setColorAt(i,colors[i])})
 scene.add(frame)
 return {arms,lights}
}
function sunset(scene:T.Scene,map:T.Texture){
 // Poly Haven, Qwantani Sunset (Pure Sky), CC0. Reflected sky and rippled sea.
 const uniforms={photo:{value:map},time:{value:0},horizon:{value:.32},orbit:{value:0},pan:{value:0}}
 const m=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
 fragmentShader:`varying vec2 v;uniform sampler2D photo;uniform float time,horizon,orbit,pan;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
 void main(){
 float h=v.y-horizon;
 vec2 q=vec2(v.x-.5+pan,abs(h));
 float wave=hash(floor(vec2(q.x*495.,q.y*1380.+time*1.3)));
 wave=mix(wave,hash(floor(vec2(q.x*131.+sin(time),q.y*990.))),.32);
 if(h<0.)q.x+=(wave-.5)*.16;
 vec3 sky=texture2D(photo,vec2(.60+q.x*.18,.5+q.y*.21)).rgb;
 sky=pow(sky,vec3(1.64,1.91,1.98))*vec3(1.14,.73,.76);
 sky=mix(sky,sky*vec3(.21,.51,.73),smoothstep(.23,.69,h));
 float halo=length(vec2(q.x*1.8,q.y-.102));
 sky+=vec3(1.,.28,.045)*exp(-halo*7.)+vec3(3.,2.,1.5)*(1.-smoothstep(.032,.037,halo));
 if(h<0.){
  sky=sky*vec3(.09,.15,.28)*(.42+wave*.55)+vec3(.038,.058,.085);
  sky=mix(sky,vec3(.62,.36,.22),exp(h*39.)*.55);
 }
 vec3 space=vec3(.002,.005,.017)+step(.9985,hash(floor(v*vec2(1300.,700.))))*.36;
 float cloud=exp(-16.*(h-1.095)*(h-1.095))*(.54+.26*sin(q.x*15.+time*.2));
 sky+=vec3(1.,.83,.72)*cloud;
 gl_FragColor=vec4(mix(sky,space,orbit),1.);
 #include <colorspace_fragment>
 }`})
 const wall=mesh(scene,new T.PlaneGeometry(2,2),m);wall.frustumCulled=false;wall.renderOrder=-100
 return uniforms
}


function particles(scene:T.Scene){
 const tex=texture(256,256,c=>{
  for(let i=0;i<150;i++){
   const a=i*2.4,r=Math.sqrt(i/150)*86,x=128+r*sin(a),y=128+r*Math.cos(a)
   const grad=c.createRadialGradient(x,y,0,x,y,37)
   grad.addColorStop(0,'#ffffff75');grad.addColorStop(1,'#ffffff00')
   c.fillStyle=grad;c.fillRect(x-37,y-37,74,74)
  }
 })
 const clouds=Array.from({length:80},(_,i)=>{
  const m=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,rotation:i*.748})
  const s=new T.Sprite(m);scene.add(s);return s
 })
 return (t:number,f:number,side:number,height:number)=>{
  clouds.forEach((s,i)=>{
   const dir=i%2?1:-1
   if(i<18){
    const a=(i*.319+t*.54)%1
    s.position.set(dir*(3.9-1.47*a),6.2-.62*a,.54)
    s.scale.setScalar(.28+a*1.12);s.material.opacity=(1-a)*.46*(1-ease(f/3))
    s.visible=f<3
   }else{
    if(i>=58){
     const pass=clamp((f-5.21)/2.12)
     s.visible=side!==0&&pass>0&&pass<1&&height>0
     s.position.set(side*4.48+sin(i*7)*11,21+sin(i*63)*3,6+sin(i*49)*3)
     s.material.color.set('#faebee');s.scale.setScalar(8+sin(i)*2)
     s.material.opacity=.48*sin(pi*pass)
     return
    }
    const a=(i*.368+t*.55)%1
    s.visible=f>2.27&&f<8.4
    const dist=Math.min(1,(f-2.27)*.8)
    s.position.set(side*4.48+dir*a*dist*7,.53+a*(1.65+sin(i*3)),.7+sin(i*5)*1.68)
    s.scale.setScalar((1.6+a*4)*dist)
    s.material.opacity=sin(pi*a)*.82*(1-ease((height-5)/20))
    s.material.color.set(a<.27?'#ffb364':i%3?'#b4a8a4':'#f3d5be')
   }
  })
 }
}
export async function launch(host:HTMLDivElement,signal:AbortSignal,onLoss:()=>void){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,2,.05,700)
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
 const el=renderer.domElement;host.append(el)
 el.addEventListener('webglcontextlost',onLoss,{signal})
 function resize(){
  camera.aspect=host.clientWidth/Math.max(1,host.clientHeight)
  camera.fov=camera.aspect<1.65?38:32
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,2000/Math.max(1,host.clientWidth)))
  renderer.setSize(host.clientWidth,host.clientHeight)
 }
 const ro=new ResizeObserver(resize);ro.observe(host);resize()
 const textures:T.Texture[]=[]
 signal.addEventListener('abort',()=>{
  ro.disconnect();el.remove()
  const resources=new Set<{dispose():void}>(textures)
  scene.traverse(o=>{
   if(o instanceof T.Mesh||o instanceof T.Sprite){
    resources.add(o.geometry);resources.add(o.material)
    if(o.material.map)resources.add(o.material.map)
    if(o instanceof T.InstancedMesh)resources.add(o)
   }
  })
  resources.forEach(a=>a.dispose());renderer.dispose()
 },{once:true})
 const loader=new T.TextureLoader()
 const [sky,earth,face,model]=await Promise.all([
  loader.loadAsync('/launch-sky.jpg'),loader.loadAsync('/launch-earth.jpg'),
  loader.loadAsync('/miyo.png'),new GLTFLoader().loadAsync('/miyo-race.glb')])
 const body=model.scene.children[0] as T.Mesh
 const head=headGeometry(body.geometry);body.geometry.dispose();(body.material as T.Material).dispose()
 textures.push(sky,earth,face)
 if(signal.aborted){head.dispose();textures.forEach(a=>a.dispose());return}
 textures.forEach(a=>a.colorSpace=T.SRGBColorSpace)
 face.flipY=false
 const env=sky.clone();textures.push(env);env.mapping=T.EquirectangularReflectionMapping
 scene.environment=env;scene.environmentIntensity=.72
 const bg=sunset(scene,sky)
 scene.add(new T.HemisphereLight('#c0d8ff','#73574e',.94))
 const sun=new T.DirectionalLight('#ffb666',3.15);sun.position.set(-9,4,-3);scene.add(sun)
 const key=new T.DirectionalLight('#ffecde',1.26);key.position.set(3,6,5);scene.add(key)
 const {arms,lights}=range(scene)
 const rockets=[0,1].map(i=>vehicle(scene,i,head,face))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,far:60})
 sun.position.set(-13,11,-7);sun.shadow.normalBias=.014
 signal.addEventListener('abort',()=>sun.shadow.dispose(),{once:true})
 scene.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){
  o.receiveShadow=true;o.castShadow=true
 }})
 const smoke=particles(scene)
 const planet=mesh(scene,new T.SphereGeometry(51,96,64),new T.MeshStandardMaterial({map:earth,emissiveMap:earth,emissive:0xffffff,emissiveIntensity:.55,color:'#b1c5e2',roughness:1,metalness:0}))
 const glow=mesh(scene,new T.SphereGeometry(51.7,96,64),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:'varying float rim;void main(){vec4 p=modelViewMatrix*vec4(position,1.);rim=1.-abs(dot(normalMatrix*normal,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
 fragmentShader:'varying float rim;void main(){gl_FragColor=vec4(.27,.66,1.,pow(rim,4.));}'}))
 const path=Array.from({length:257},(_,i)=>flightPath(lapStart+lapDuration*i/256).position)
 const orbitLine=new T.Line(new T.BufferGeometry().setFromPoints(path),new T.LineBasicMaterial({color:0xffd696,transparent:true,opacity:.78,depthWrite:false}))
 scene.add(orbitLine)
 const wake=Array.from({length:42},()=>new V())
 const trail=new T.Line(new T.BufferGeometry().setFromPoints(wake),new T.LineBasicMaterial({color:0xffedc7,transparent:true,depthWrite:false}))
 scene.add(trail)
 const starfield=new T.BufferGeometry()
 const points=[]
 for(let i=1;i<=1400;i++)points.push(sin(i*117.24)*434,150+sin(i*17.317)*190,-170-63*sin(i*.91))
 starfield.setAttribute('position',new T.Float32BufferAttribute(points,3))
 const stars=new T.Points(starfield,new T.PointsMaterial({color:0xcbe2ff,size:1.5,sizeAttenuation:false,transparent:true,depthWrite:false}))
 scene.add(stars)
 signal.addEventListener('abort',()=>{for(const obj of [orbitLine,trail,stars]){obj.material.dispose();obj.geometry.dispose()}},{once:true})
 return (time:number,intro:number,f:number,winner:number,quiet:boolean)=>{
  const side=winner===0?-1:1,ignition=winner>=0&&f>=2.3
  const flight=winner<0?0:Math.max(0,f-3)
  const height=quiet?0:Math.min(88,flight*flight*1.99)
  const orbit=quiet?0:ease((flight-3.18)/1.65)
  const close=(start:number)=>ease((intro-start)/.78)*(1-ease((intro-start-1.63)/.71))
  const a=quiet?0:close(.66),b=quiet?0:close(3.08),z=a+b
  const focus=quiet?0:ease((f-.2)/2.22)
  const centre=4.48*(b-a+side*focus)
  const sway=quiet?0:sin(time*.42)*.63*(1-z)
  const shake=quiet?0:.041*sin(time*51)*ease(f-2.3)*(1-ease(f-4.6))
  const scale=Math.max(1,1.33/camera.aspect)
  const y=5.85+height
  const aerial=quiet?0:1-ease(intro/1.14)
  const dist=(26.1-23.08*z-1.5*focus+orbit*9)*scale
  camera.position.set(centre+sway+4.3*aerial+shake+orbit*5.2,y+3.47*z+5.8*aerial-2.64*focus+shake,dist)
  camera.lookAt(centre,y+3.53*z+.25*focus,0)
  bg.time.value=time;bg.horizon.value=.32+.23*aerial-.09*focus-height*.033;bg.orbit.value=orbit;bg.pan.value=sway*.035+centre*.034
  planet.visible=glow.visible=orbit>0
  planet.position.set(centre-13,y-67+(orbit*11),-54)
  const wide=winner<0||quiet?0:ease((f-8)/(lapStart-8))
  planet.rotation.set(.32,1.35+time*.014+wide*1.78,-.26)
  const pathTime=Math.min(departEnd,f)
  const {lap,position,direction,away}=flightPath(pathTime)
  const earthCentre=new V(centre,154,-54)
  planet.position.lerp(earthCentre,wide)
  glow.position.copy(planet.position)
  stars.visible=wide>0;stars.material.opacity=wide*.76
  if(wide>0){
   const distance=95/Math.tan(camera.fov*pi/360)
   camera.position.lerp(earthCentre.clone().add(new V(0,0,distance)),wide)
   camera.lookAt(new V(centre,y+.25,0).lerp(earthCentre,wide))
  }
  orbitLine.position.copy(earthCentre)
  orbitLine.visible=wide===1&&lap>0&&away<2.6
  orbitLine.geometry.setDrawRange(0,1+Math.floor(lap*256))
  orbitLine.material.opacity=.78*(1-ease((f-lapEnd)/2.6))
  trail.visible=wide===1&&away>0&&f<departEnd+.5
  if(trail.visible){
   trail.position.copy(earthCentre)
   const attr=trail.geometry.getAttribute('position')
   for(let i=0;i<wake.length;i++){
    const v=flightPath(pathTime-i*.014).position
    attr.setXYZ(i,v.x,v.y,v.z)
   }
   attr.needsUpdate=true;trail.frustumCulled=false
   trail.material.opacity=1-ease((f-departEnd+.2)/.7)
  }
  rockets.forEach(({root,pilot,plume,flash},i)=>{
   const active=i===winner
   root.position.set(i?4.48:-4.48,1.04+(active?height:0),0)
   root.scale.setScalar(1)
   root.rotation.set(0,0,0)
   root.visible=!active||quiet||f<departEnd
   root.rotation.z=active?-.24*orbit:0
   pilot.rotation.y=.24*sin(time*2);pilot.rotation.z=.08*sin(time*3)
   plume.visible=active&&ignition;flash.intensity=active&&ignition?85+17*sin(time*33):0
   plume.rotation.z=.24*orbit;plume.scale.y=(.92+.08*sin(time*83))*ease((f-2.28)/.71)
   if(active&&wide>0){
    const size=1+wide*(1.32-1.69*ease(away/2.6))
    root.scale.setScalar(size)
    root.position.lerp(earthCentre.clone().add(position).addScaledVector(direction,-size*5),wide)
    const rotation=new T.Quaternion().setFromUnitVectors(new V(0,1,0),direction)
    root.quaternion.slerp(rotation,wide)
    plume.rotation.z*=1-wide
    plume.scale.y*=1+wide*.4+away*.27
   }
   const axis=new V(0,1,0).applyQuaternion(root.quaternion)
   for(const s of plume.children)if(s instanceof T.Sprite)s.material.rotation=Math.atan2(-axis.x,axis.y)
   arms[i].rotation.y=active?(i?-1:1)*1.65*ease(f/1.94):0
  })
  lights.forEach(l=>l.visible=sin(time*4)>.1)
  smoke(time,f,side,height)
  renderer.render(scene,camera)
 }
}
