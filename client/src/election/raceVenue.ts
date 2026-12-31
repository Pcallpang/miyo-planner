import * as T from 'three'
import {surface,glow} from './raceArt'

export function venue(scene:T.Scene,kart:boolean,n:number,width:number,quality:boolean){
 let seed=91234
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const boundary=n*width/2
 const map=(ctx:CanvasRenderingContext2D,x=1,y=1)=>{
  const tex=new T.CanvasTexture(ctx.canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(x,y);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
 }
 const flat=(color:string)=>new T.MeshBasicMaterial({color})
 function plane(parent:T.Object3D,m:T.Material,w:number,h:number,x:number,y:number,z:number,angle=0){
  const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.x=angle;parent.add(o);return o
 }
 const group=new T.Group();scene.add(group)
 const sky=surface(1024,512),s=sky.createLinearGradient(0,0,0,512)
 s.addColorStop(0,'#050922');s.addColorStop(.3,kart?'#221558':'#173878');s.addColorStop(.48,kart?'#df4e92':'#fc9c75')
 s.addColorStop(.54,kart?'#182753':'#466596');s.addColorStop(1,'#0c122c')
 sky.fillStyle=s;sky.fillRect(0,0,1024,512)
 for(let j=0;j<18;j++){
  sky.fillStyle=j%2?'#ffeee6':'#8de7ff';sky.fillRect(j*61,162+rand()*64,rand()*41+12,6)
 }
 const env=map(sky);env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.8
 scene.background=new T.Color(kart?'#1e1743':'#355287')
 scene.fog=new T.FogExp2(kart?'#49326d':'#5170a4',.006)
 const road=surface(2048,384)
 road.fillStyle=kart?'#20283c':'#b23c34';road.fillRect(0,0,2048,384)
 for(let j=0;j<46000;j++){
  road.fillStyle=rand()<.5?'#07092336':'#ffe6b92c'
  road.fillRect(rand()*2048,rand()*384,1+rand()*3,1+rand()*2)
 }
 for(const y of [103,270]){
  const g=road.createLinearGradient(0,y-56,0,y+56);g.addColorStop(0,'#03051d00');g.addColorStop(.5,'#03051d38');g.addColorStop(1,'#03051d00')
  road.fillStyle=g;road.fillRect(0,y-56,2048,112)
 }
 for(const y of [0,378]){
  road.fillStyle=kart?'#8decff':'#fff3e6';road.fillRect(0,y,2048,6)
  for(let i=0;i<2048;i+=256){
   road.fillStyle=kart?'#409ccc':'#f5d5a1';road.fillRect(i,y?356:23,kart?126:5,kart?4:12)
  }
 }
 if(kart){
  for(let i=0;i<3;i++){
   road.strokeStyle='#80ddf248';road.lineWidth=22;road.beginPath();road.moveTo(940+i*96,68);road.lineTo(1012+i*96,192);road.lineTo(940+i*96,316);road.stroke()
  }
 }
 const t=map(road,12,n)
 const track=plane(scene,new T.MeshStandardMaterial({map:t,roughness:kart?.32:.83,metalness:kart?.34:.03}),192,boundary*2,0,0,0,-Math.PI/2)
 track.receiveShadow=true
 const verge=plane(scene,new T.MeshStandardMaterial({color:kart?'#121931':'#176c5b'}),220,160,0,-.025,0,-Math.PI/2)
 verge.receiveShadow=true
 const check=surface(128,128);check.fillStyle='#fff';check.fillRect(0,0,128,128);check.fillStyle='#111a31'
 check.fillRect(0,0,64,64);check.fillRect(64,64,64,64)
 const finish=plane(scene,new T.MeshBasicMaterial({map:map(check,1,n*4)}),width/4,boundary*2,0,.013,0,-Math.PI/2)
 const led=surface(2048,112);led.fillStyle=kart?'#090e29':'#132556';led.fillRect(0,0,2048,112)
 led.font='italic 900 67px Arial';led.textBaseline='middle'
 for(let j=0;j<4;j++){
  led.fillStyle=j%2?'#fff':'#55ffe8';led.fillText(kart?'MIYO   GP':'MIYO   SPORT',j*512+23,58,430)
  for(let k=0;k<3;k++)led.fillRect(j*512+469+k*11,20,7,70)
 }
 led.fillStyle='#58e1ff';led.fillRect(0,0,2048,6);led.fillStyle=kart?'#ff4ebd':'#04b79c';led.fillRect(0,105,2048,7)
 const ledTex=map(led,8)
 const back=-boundary-.72
 plane(scene,new T.MeshBasicMaterial({map:ledTex}),160,1.07,0,.49,back)
 const kerb=surface(512,36)
 kerb.fillStyle='#efebef';kerb.fillRect(0,0,512,36);kerb.fillStyle=kart?'#fe4f78':'#e65a4d';kerb.fillRect(0,0,256,36)
 const kt=map(kerb,96)
 for(const side of [-1,1])plane(scene,new T.MeshBasicMaterial({map:kt}),192,.21,0,.016,side*(boundary+.11),-Math.PI/2)
 const shine=surface(128,128);glow(shine,64,64,64,'#87cfff');const flare=map(shine)
 const batches:{x:number;y:number;z:number;w:number;h:number;d:number;color:string}[]=[]
 function box(x:number,y:number,z:number,w:number,h:number,d:number,color:string){batches.push({x,y,z,w,h,d,color})}
 if(!kart){
  const people=surface(2048,256)
  people.fillStyle='#121d3e';people.fillRect(0,0,2048,256)
  const clothes=['#f54b4e','#215fdd','#44cccb','#ffedb8','#944cf3','#bbd0e7','#1b3762']
  for(let j=0;j<7;j++)for(let i=0;i<97;i++){
   if(i%24<2)continue
   const x=i*21+rand()*4,y=12+j*36+rand()*11
   people.fillStyle=clothes[Math.floor(rand()*7)];people.beginPath();people.roundRect(x-9,y+5,18,22,7);people.fill()
   people.fillStyle=rand()<.7?'#c38c76':'#ffcfab';people.beginPath();people.arc(x,y,6,0,7);people.fill()
   people.fillStyle='#1e1632';people.fillRect(x-6,y-6,12,5)
   if(rand()>.92)glow(people,x+8,y,13,'#d6f6ff')
  }
  const audience=map(people,6)
  for(let j=0;j<3;j++){
   const z=back-1.78-j*3.3,y=1.7+j*1.82
   plane(group,new T.MeshBasicMaterial({map:audience,color:j?'#566dac':'#708ab8'}),144,3.71,0,y,z,-1.107)
   box(0,y+.88,z-1.64,145,.13,.39,'#86eaff')
   box(0,y+.79,z-1.7,145,.39,.37,'#24325c')
  }
 }else{
  const windows=surface(256,512);windows.fillStyle='#101636';windows.fillRect(0,0,256,512)
  for(let y=5;y<510;y+=13)for(let x=4;x<255;x+=14){
   windows.fillStyle=rand()<.37?['#6783af','#b4e9ff','#ffe5b3','#5d49ae'][Math.floor(rand()*4)]:'#1e2749'
   windows.fillRect(x,y,8,6)
  }
  const glass=new T.MeshBasicMaterial({map:map(windows)})
  const skyline=Array.from({length:8},()=>[5+rand()*13,back-7-rand()*5])
  for(let j=0;j<40;j++){
   const x=j*5-96,[y,z]=skyline[j%8]
   const building=new T.Mesh(new T.BoxGeometry(4.7,y,4.7),glass)
   building.position.set(x,y/2,z);group.add(building)
   box(x+2.36,y*.5,z+2.4,.11,y,.1,j%2?'#fc53ba':'#21f3ff')
  }
  for(let i=-23;i<=23;i++){
   const x=i*4
   box(x,1.8,back-1,.13,3.6,.14,'#252e49')
   box(x,3.52,back-1,3.5,.1,.15,i%2?'#2eebff':'#f741bb')
   box(x,1.78,back-.99,.17,1.25,.18,'#69ecff')
  }
 }
 for(let j=-10;j<=12;j++){
  const x=j*8,z=back-(kart?3:5)
  const y=kart?4.15:4.55
  box(x,y*.5,z,.15,y,.18,'#162342');box(x,y,z,2.3,1.04,.24,'#223048')
  for(let u=0;u<6;u++)for(let v=0;v<3;v++)box(x+(u-2.5)*.354,y+(v-1)*.29,z+.18,.292,.217,.12,'#f4ffff')
  const sprite=new T.Sprite(new T.SpriteMaterial({map:flare,transparent:true,opacity:.62,depthWrite:false,blending:T.AdditiveBlending}))
  sprite.position.set(x,y,z+.32);sprite.scale.set(6,3.5,1);group.add(sprite)
 }
 const blocks=new T.InstancedMesh(new T.BoxGeometry(),flat('#ffffff'),batches.length)
 const matrix=new T.Matrix4()
 batches.forEach((b,i)=>{
  blocks.setMatrixAt(i,matrix.makeScale(b.w,b.h,b.d).setPosition(b.x,b.y,b.z))
  blocks.setColorAt(i,new T.Color(b.color))
 })
 group.add(blocks)
 const key=new T.DirectionalLight('#fff0d9',2.15)
 key.position.set(-5,10,6);key.castShadow=quality
 key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.022;key.shadow.bias=-.00018
 Object.assign(key.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:55})
 key.shadow.camera.updateProjectionMatrix()
 const rim=new T.DirectionalLight('#87ceff',2.48);rim.position.set(2,4,-6)
 scene.add(key,rim,new T.HemisphereLight('#edf3ff','#ffe2d4',1.12))
 const pools=kart?Array.from({length:6},(_,i)=>{
  const light=new T.PointLight(i%2?'#42ceff':'#fa52cc',34,12)
  light.position.set(i*6,2.85,back+2);scene.add(light);return light
 }):[]
 return {finish,env,move(metres:number){
  t.offset.x=metres/16;kt.offset.x=metres/2;ledTex.offset.x=metres/20
  group.position.x=-(metres%(kart?40:24))
  pools.forEach((light,i)=>light.position.x=((i*6-metres%36+54)%36)-18)
 }}
}
