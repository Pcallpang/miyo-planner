import * as T from 'three'
import {cinema} from './raceCinema'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import type {RaceData} from './RaceArena'
import {makeRacer} from './raceModels'
import {surface,lane,scenery,glow} from './raceArt'

const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v))
const tau=Math.PI*2
const palette=['#39e3ff','#ffac33','#c39aff','#46ef9c','#ff649e','#fbde49','#6d9cff','#ff7155','#00decc','#df74ff','#a9df59','#ffadd5']
function texture(canvas:HTMLCanvasElement){
 const t=new T.CanvasTexture(canvas)
 t.colorSpace=T.SRGBColorSpace
 return t
}
function release(s:T.Object3D){
 const resources=new Set<{dispose():void}>()
 s.traverse(o=>{
  if(o instanceof T.Mesh){
   resources.add(o.geometry)
   for(const m of [o.material].flat()){
    resources.add(m)
    if(m.map)resources.add(m.map)
   }
  }
 })
 resources.forEach(r=>r.dispose())
}
export async function startRace(host:HTMLElement,get:()=>RaceData,signal:AbortSignal,error:()=>void,
 assets={model:'/miyo-race.glb',face:'/miyo.png'}){
 const first=get(),kart=first.theme==='kart',podium=first.champions
 if(!podium)return cinema(host,get,signal,error,assets)
 const ids=first.options.map((_,i)=>i).filter(i=>!podium||podium.includes(first.options[i]))
 if(podium)ids.sort((a,b)=>podium.indexOf(first.options[a])-podium.indexOf(first.options[b]))
 const num=ids.length
 if(!num)throw Error('empty stage')
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,250)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 const canvas=renderer.domElement,ui=surface(1,1),media=matchMedia('(prefers-reduced-motion: reduce)')
 let raf=0
 const observer=new ResizeObserver(resize)
 signal.addEventListener('abort',()=>{
  observer.disconnect();cancelAnimationFrame(raf)
  release(scene);renderer.dispose()
  canvas.remove();ui.canvas.remove()
 },{once:true})
 canvas.addEventListener('webglcontextlost',error,{signal})
 const [asset,face]=await Promise.all([new GLTFLoader().loadAsync(assets.model),new T.TextureLoader().loadAsync(assets.face)])
 if(signal.aborted){release(asset.scene);face.dispose();return}
 const geo=(asset.scene.children[0] as T.Mesh).geometry
 // The source is one continuous surface. Lift its own left paw for the wave.
 const pos=geo.getAttribute('position'),waveShape=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 for(let i=0;i<pos.count;i++){
  const amount=ease((-pos.getX(i)-.49)/.22)*ease((-.31-pos.getY(i))/.23)
  waveShape.setXYZ(i,-.18*amount,.47*amount,.12*amount)
 }
 geo.morphAttributes.position!.push(waveShape)
 releaseMaterial(asset.scene.children[0] as T.Mesh)
 face.colorSpace=T.SRGBColorSpace;face.flipY=false
 const bg=scenery(kart),road=texture(lane(kart)),depth=num*2.65
 road.wrapS=road.wrapT=T.RepeatWrapping;road.repeat.set(20,num);road.anisotropy=4
 const floor=new T.Mesh(new T.PlaneGeometry(212,depth),new T.MeshBasicMaterial({map:road}))
 floor.rotation.x=-Math.PI/2;scene.add(floor)
 function slab(w:number,h:number,d:number,y:number,z:number,color:string){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}))
  m.position.set(0,y,z);scene.add(m);return m
 }
 for(const side of [-1,1]){
  const apron=side===1?48:.32
  slab(212,.05,apron,-.052,side*(depth+apron)/2,kart?'#0a1030':'#066455')
  slab(212,.06,.12,.012,side*depth/2,kart?'#ff5edb':'#ffffff')
 }
 const checker=surface(64,128)
 checker.fillStyle='white';checker.fillRect(0,0,64,128)
 checker.fillStyle='#121939';checker.fillRect(0,0,32,64);checker.fillRect(32,64,32,64)
 const flag=texture(checker.canvas);flag.wrapT=T.RepeatWrapping;flag.repeat.y=num*2
 const line=new T.Mesh(new T.PlaneGeometry(.66,depth),new T.MeshBasicMaterial({map:flag}))
 line.rotation.x=-Math.PI/2;line.position.y=.012;scene.add(line)
 scene.add(new T.HemisphereLight('#fffcff','#dacbf9',1.65))
 for(const [x,y,z,i,color] of [[5,9,5,1.94,0xffeccd],[-6,4,-5,3.3,0x69baff],[1,2,-5,1.3,0xff58b3]]){
  const light=new T.DirectionalLight(color,i);light.position.set(x,y,z);scene.add(light)
 }
 const shade=surface(128,128),g=shade.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#04041fdb');g.addColorStop(1,'#03042100');shade.fillStyle=g;shade.fillRect(0,0,128,128)
 const shadowMap=texture(shade.canvas)
 const shocked=surface(324,356)
 shocked.drawImage(face.image as HTMLImageElement,0,0)
 function ellipse(x:number,y:number,rx:number,ry:number,col:string){
  shocked.fillStyle=col;shocked.beginPath();shocked.ellipse(x,y,rx,ry,0,0,tau);shocked.fill()
 }
 for(const x of [89,229]){
  ellipse(x,135,44,32,'#241c24');ellipse(x,135,39,27,'white');ellipse(x,134,10,14,'#241c24')
 }
 ellipse(161,180,44,23,'#f8f2e5');ellipse(166,184,17,20,'#412539');ellipse(166,193,11,7,'#fb8598')
 const surprise=texture(shocked.canvas);surprise.flipY=false
 signal.addEventListener('abort',()=>{surprise.dispose();face.dispose()},{once:true})
 const portraitCamera=new T.PerspectiveCamera(26,1,.1,10)
 const portraitScene=new T.Scene()
 portraitScene.add(new T.HemisphereLight(0xffffff,0xffe4ec,2.2))
 const key=new T.DirectionalLight(0xfff5e4,1.7);key.position.set(2,3,4);portraitScene.add(key)
 const closeup=makeRacer(geo,face,'#ffcb55',kart)
 const portrait=closeup.pilot
 portraitScene.add(portrait);portrait.scale.setScalar(1);closeup.crown.visible=false
 release(closeup.root)
 portraitCamera.position.set(.42,.25,5);portraitCamera.lookAt(0,0,0)
 signal.addEventListener('abort',()=>release(portraitScene),{once:true})
 const racers=ids.map((id,j)=>{
  const color=palette[id%palette.length],r=makeRacer(geo,face,color,kart&&!podium)
  const shadow=new T.Mesh(new T.PlaneGeometry(kart?4:2.8,2.2),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2;scene.add(r.root,shadow)
  const image=new Image()
  if(first.photos[first.options[id]]){
   image.onload=()=>{
    if(signal.aborted)return
    const t=surface(324,356)
    t.drawImage(face.image as HTMLImageElement,0,0)
    const edge=Math.min(image.width,image.height)
    t.beginPath();t.ellipse(162,142,109,72,0,0,tau);t.clip()
    t.drawImage(image,(image.width-edge)/2,(image.height-edge*.75)/2,edge,edge*.75,52,65,220,165)
    r.body.material.map=texture(t.canvas);r.body.material.map.flipY=false
   }
   image.src=first.photos[first.options[id]]
  }
  const pedestal=podium?slab(2.52,1,.95,.2,0,j?'#697ab4':'#e6a639'):null
  return {...r,shadow,id,image,color,pedestal,x:0,lastAt:0}
 })
 for(const el of [canvas,ui.canvas]){
  el.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  host.append(el)
 }
 // Sky and stands are painted behind the transparent track.
 bg.style.cssText='position:absolute;inset:0;width:100%;height:49%;pointer-events:none'
 host.insertBefore(bg,canvas)
 signal.addEventListener('abort',()=>bg.remove(),{once:true})
 let w=1,h=1
 function resize(){
  w=Math.max(1,host.clientWidth);h=Math.max(1,host.clientHeight)
  const ratio=Math.min(devicePixelRatio,1.5)
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)
  ui.canvas.width=w*ratio;ui.canvas.height=h*ratio;ui.setTransform(ratio,0,0,ratio,0,0)
 }
 resize();observer.observe(host)
 let prev=first,hit=-1,beat=-50,passed=-1,end=first.finished?0:Infinity
 let previous=0,clock=0,distance=0
 const here=new T.Vector3()
 function project(x:number,y:number,z:number){
  here.set(x,y,z).project(camera)
  return [(1+here.x)*w/2,(1-here.y)*h/2]
 }
 function label(str:string,x:number,y:number,size:number,color:string,max=w){
  ui.textAlign='center';ui.textBaseline='middle';ui.fillStyle=color
  ui.font='900 '+size+'px Paperlogy, sans-serif';ui.fillText(str,x,y,max)
 }
 function pill(x:number,y:number,width:number,height:number,color:string){
  ui.fillStyle=color;ui.beginPath();ui.roundRect(x-width/2,y-height/2,width,height,Math.min(9,height/2));ui.fill()
 }
 function frame(ms:number){
  if(signal.aborted)return
  const data=get(),reduced=media.matches
  const dt=previous?Math.min(.25,(ms-previous)/1000):0;previous=ms
  clock+=dt
  const live=data.n>0&&!reduced,top=data.rank[0],best=data.counts[top],tie=best===data.counts[data.rank[1]]
  if(data.n!==prev.n){
   hit=data.n>prev.n?(data.last??-1):-1
   const before=prev.rank[0]
   passed=hit===top&&best>1&&!tie&&prev.counts.some((v,i)=>i!==top&&v===prev.counts[top])?prev.rank.find(i=>i!==top&&prev.counts[i]===prev.counts[top])??before:-1
   beat=clock
   for(const r of racers)if(r.id===hit)r.lastAt=clock
  }
  if(data.finished!==prev.finished)end=data.finished?clock:Infinity
  prev=data
  const since=clock-beat,after=clock-end,final=data.finished
  const closing=reduced?1:ease(after/1.65),slow=final?1-closing:1
  const zoom=live&&!final&&passed>=0?Math.sin(Math.PI*clamp(since/1.36)):0
  const intro=live&&!final?1-ease(clock/2):0
  const wide=num>6||w<580
  const turn=podium?0:wide?.26:.641+zoom*.16-intro*.17+(live?.052*Math.sin(clock*.68)*slow:0)
  const pitch=podium?.15:(wide?.41:.377)+.21*intro-.085*zoom
  const elevation=Math.asin(Math.sin(pitch)/Math.cos(turn))
  const span=podium?Math.max(5.1,(num*2.96+1)*h/w):Math.max(6.7,depth*Math.sin(pitch)/Math.cos(turn)/(wide?.69:.58),(depth*Math.sin(turn)+6.1)*h/w)
  const width=span*w/h,center=podium?1.42:span*(wide?.135:.165)/Math.cos(elevation)
  camera.left=-width/2;camera.right=width/2;camera.top=span/2;camera.bottom=-span/2
  camera.position.set(0,center+80*Math.sin(elevation),80*Math.cos(elevation))
  camera.lookAt(0,center,0);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  // Stagger the lanes in screen space without shearing faces and helmets.
  const range=Math.max(.45,(width*.5-(kart?2:1.62)-Math.sin(turn)*(depth-2.65)/2)/Math.cos(turn))
  const speed=live?slow*(kart?8:4):0
  distance+=dt*speed
  road.offset.x=distance/10.6
  line.visible=!podium&&(final||data.total-data.n<=2)
  line.position.x=range*Math.cos(turn)+(final?1.8-2.22*closing:1.8+1.2*(data.total-data.n))
  line.rotation.order='YXZ'
  line.rotation.y=-Math.atan(Math.sin(turn))
  line.scale.y=1/Math.cos(line.rotation.y)
  ui.clearRect(0,0,w,h)
  const bottom=project(0,0,-depth/2)[1]
  bg.style.height=Math.round(Math.max(.27*h,bottom*1.28))+'px'
  const placed:number[][]=[]
  racers.forEach((r,j)=>{
   const {id,root,pilot,body,color}=r
   const score=data.counts[id],lead=best>0&&score===best
   const scored=hit===id&&since<1.05&&!reduced
   const boost=scored?(1-clamp(since/1.05))*(data.streak===2?1.45:1):0
   const high=podium?Math.max(.28,.96-.27*j):0
   const z=podium?0:(j-(num-1)/2)*2.65
   const target=podium?(j-(num-1)/2)*2.96:range*(best?2*score/best-1:-1)
   r.x+= (target-r.x)*(reduced||!dt||podium?1:1-Math.exp(-dt*(final?3.4:5.3)))
   const laneX=r.x*Math.cos(turn)-z*Math.sin(turn)
   root.position.set(laneX,high,z)
   const scale=wide&&!podium?(kart?.73:.81):1
   root.scale.setScalar(scale)
   if(r.pedestal){r.pedestal.position.set(r.x,high/2,z);r.pedestal.scale.set(1,high,2.2)}
   const moving=live&&!podium?slow:0,phase=distance*(kart?1.8:3.7)+id*1.67
   const stride=Math.sin(phase)*moving
   const jump=podium?(reduced?0:.16*Math.abs(Math.sin(clock*4+j))):!kart&&scored?.46*Math.sin(Math.PI*clamp(since/.72)):0
   const wave=lead&&!tie&&!reduced&&!kart?.12*Math.sin(clock*8)*slow:0
   root.rotation.y=podium?.15*Math.sin(reduced?0:clock*2):1.48-turn+boost*.19
   root.rotation.z=kart?-.055*boost:0
   pilot.position.set(0,(kart&&!podium?1.23:.952)+jump+.077*stride**2,0)
   pilot.rotation.set((kart?.015:-.02)*moving+boost*.1,wave+(podium?0:-.36)+(lead&&tie&&!reduced?.24*Math.sin(3*clock):0),.065*stride+wave)
   if(!r.image.naturalWidth)body.material.map=id===passed&&since<1.3&&!reduced?surprise:face
   if(body.morphTargetInfluences){
    body.morphTargetInfluences[0]=Math.max(0,stride)
    body.morphTargetInfluences[1]=Math.max(0,-stride)
    body.morphTargetInfluences[2]=podium||(!kart&&lead&&!tie&&!scored)?.72+(reduced?0:Math.sin(clock*9)*.28):0
   }
   r.crown.visible=podium?j===0:false
   r.wheels.forEach(wheel=>wheel.rotation.x=distance*3)
   r.boost.visible=boost>0
   r.boost.scale.z=boost*(.86+.15*Math.sin(clock*50))
   r.shadow.position.set(laneX,high+.022,z)
   const [x,y]=project(laneX,high,z),unit=h/span*scale
   if(boost>0){
    ui.save();ui.globalCompositeOperation='lighter'
    for(let k=0;k<17;k++){
     const t=(since*1.8+k*.271)%1
     ui.globalAlpha=(1-t)*.84
     const px=x-unit*(.68+2.25*t),py=y-unit*(.19+t*(.85+.54*Math.sin(k*4)))
     if(kart){ui.fillStyle=k%2?'#ffbb48':color;ui.fillRect(px,py,unit*.4,2)}
     else {ui.fillStyle='#ffdfbc';ui.beginPath();ui.arc(px,py,unit*(.04+t*.12),0,tau);ui.fill()}
    }
    ui.restore()
   }
   if(podium){label(data.options[id],x,y+high*unit/2,Math.min(19,unit*.33),'white',unit*2.25);return}
   const tiny=unit<37||w<510,fs=tiny?11:Math.min(16,unit*.22+3),hh=fs+10
   const caption=(id+1)+(tiny?'':'  '+data.options[id].slice(0,7))+' · '+score+'표'
   const photo=!!r.image.naturalWidth
   ui.font='900 '+fs+'px Paperlogy, sans-serif'
   const ww=Math.min(w-8,ui.measureText(caption).width+24+(photo?hh:0))
   let px=x+(x+unit+ww>w?-1:1)*(unit*.94+ww/2),py=y-unit*(1.22+jump)
   if(num>5||w<540){px=x+(x>w/2?-1:1)*(unit*1.5+ww/2);py=y-unit}
   px=Math.max(ww/2+2,Math.min(w-ww/2-2,px))
   py=Math.max(56,py)
   for(let n=0;n<10&&placed.some(([a,b,l])=>Math.abs(a-px)<(ww+l)/2+3&&Math.abs(b-py)<hh+1);n++)py+=hh+2
   if(py>h-hh/2) return
   placed.push([px,py,ww])
   pill(px,py,ww,hh,lead?'#ffe075':'#07142cef')
   pill(px-ww/2+5,py,5,hh-5,color)
   if(photo){
    ui.save();ui.beginPath();ui.arc(px-ww/2+hh*.83,py,hh*.45,0,tau);ui.clip()
    ui.drawImage(r.image,px-ww/2+hh*.33,py-hh/2,hh,hh);ui.restore()
   }
   label(caption,px+2+(photo?hh/2:0),py+1,fs,lead?'#202039':'white',ww-12)
   if(!reduced&&live&&!final&&(id===passed&&since<1.1||clock-r.lastAt>8&&!lead)){
    const sy=y-1.47*unit+Math.sin(clock*9)*3
    ui.fillStyle='#50e0ff';ui.beginPath();ui.ellipse(x-unit*.73,sy,unit*.052,unit*.126,-.23,0,tau);ui.fill()
   }
  })
  renderer.render(scene,camera)
  // A second camera isolates the face without moving the tally or hiding other lanes.
  if(w>620&&!wide&&!podium&&!reduced&&hit>=0&&since<1.23){
   const focus=racers.find(r=>r.id===hit)
   if(focus){
    const size=Math.round(Math.min(bottom*.88,h*.29)),xx=Math.round(w*.21-size/2),yy=6
    closeup.body.material.map=focus.body.material.map
    portrait.rotation.y=Math.sin(since*5)*.36
    portrait.position.y=-.1+.055*Math.sin(since*15)
    portraitCamera.position.z=5.6-.75*ease(since*3)
    renderer.setScissorTest(true)
    renderer.setScissor(xx,h-size-yy,size,size);renderer.setViewport(xx,h-size-yy,size,size)
    renderer.setClearColor('#0e1e4b',.92);renderer.render(portraitScene,portraitCamera)
    renderer.setClearColor(0,0);renderer.setScissorTest(false);renderer.setViewport(0,0,w,h)
    ui.strokeStyle=focus.color;ui.lineWidth=2;ui.strokeRect(xx,yy,size,size)
    pill(xx+size/2,yy+size-9,size,23,focus.color)
    label(data.options[hit]+'  +1표',xx+size/2,yy+size-8,13,'#0a1531',size-6)
   }
  }
  const title=podium?'당선 축하':final?'개표 종료':!best?'출발 준비':tie?'공동 선두  ·  '+best+'표':passed>=0&&since<1.25?'역전  ·  '+data.options[top]:data.options[top]+'  ·  '+best+'표 선두'
  const bar=Math.min(w*.56,310)
  pill(w/2,26,bar,35,'#061431ee');label(title,w/2,27,w<520?14:18,'#fff1a8',bar-12)
  if(w>570&&!(hit>=0&&since<1.23&&!wide&&!reduced)){
   pill(90,26,156,31,'#0b123add')
   label(podium?'시상식':kart?'미요  ·  나이트 서킷':'미요  ·  육상 결승',90,27,14,'#adf7ff')
   pill(w-68,26,114,31,'#0b123add');label('제 '+data.n+' / '+data.total+' 표',w-68,27,14,'white')
  }
  if((podium||final&&best&&after>1)&&!reduced){
   for(let i=0;i<6;i++){
    const t=(clock*.65+i*.27)%1
    if(!podium&&after>4)break
    const cx=w*(.09+.16*i),cy=h*(.12+.18*(i%2)),c=palette[i]
    ui.globalAlpha=1-t
    for(let k=0;k<26;k++){
     const angle=k*tau/26,r=h*.15*(1-(1-t)**3)*(k%2?1:.71)
     glow(ui,cx+r*Math.cos(angle),cy+r*Math.sin(angle)+55*t*t,5,c)
    }
   }
   ui.globalAlpha=1
  }
  raf=requestAnimationFrame(draw)
 }
 function draw(ms:number){try{frame(ms)}catch{error()}}
 raf=requestAnimationFrame(draw)
}
function releaseMaterial(mesh:T.Mesh){for(const m of [mesh.material].flat())m.dispose()}

