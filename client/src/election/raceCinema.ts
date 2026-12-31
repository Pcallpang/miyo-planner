import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import type {RaceData} from './RaceArena'
import {advance,smooth} from './raceMotion'
import {venue} from './raceVenue'
import {headGeometry,athlete} from './raceAthlete'
import {surface,glow} from './raceArt'

const palette=['#21ceef','#ff812c','#a485ff','#31dc9a','#ff6fa9','#ffcd51','#5294ff','#fe6757','#52dcce','#e889ff','#aeda54','#fc9f93']
function skin(tex:T.Texture,img:HTMLImageElement|undefined,kind:number){
 const c=surface(324,356)
 c.drawImage(tex.image as HTMLImageElement,0,0)
 const oval=(x:number,y:number,a:number,b:number,col:string)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fill()}
 if(img){
  const edge=Math.min(img.width,img.height)
  c.beginPath();c.ellipse(162,142,109,72,0,0,7);c.clip()
  c.drawImage(img,(img.width-edge)/2,(img.height-edge*.75)/2,edge,edge*.75,52,65,220,165)
 }else for(const x of [89,229]){
  oval(x,138,47,26,'#faf3e4')
  if(kind===1)oval(x,137,34,4,'#211b23')
  else{
   oval(x,135,40,30,'#231928');oval(x,135,36,26,'#fff');oval(x+4,133,11,14,'#271933')
   oval(162,182,42,19,'#faf3e4');oval(164,181,13,16,'#472337')
  }
 }
 const map=new T.CanvasTexture(c.canvas);map.flipY=false;map.colorSpace=T.SRGBColorSpace;return map
}
export async function cinema(host:HTMLElement,get:()=>RaceData,signal:AbortSignal,error:()=>void,assets:{model:string;face:string}){
 const first=get(),kart=first.theme==='kart',n=first.options.length
 const [asset,face]=await Promise.all([new GLTFLoader().loadAsync(assets.model),new T.TextureLoader().loadAsync(assets.face)])
 const original=asset.scene.children[0] as T.Mesh
 const geo=headGeometry(original.geometry)
 original.geometry.dispose();(original.material as T.Material).dispose()
 if(signal.aborted){geo.dispose();face.dispose();return}
 face.flipY=false;face.colorSpace=T.SRGBColorSpace
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(18,1,.2,260)
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 const media=matchMedia('(prefers-reduced-motion: reduce)'),quality=n<=6
 renderer.shadowMap.enabled=quality;renderer.shadowMap.type=T.PCFSoftShadowMap
 const canvas=renderer.domElement,ui=surface(1,1),textures=new Set<T.Texture>([face])
 const observer=new ResizeObserver(resize)
 let raf=0,w=1,h=1,dirty=true,visible=true
 const intersection=new IntersectionObserver(([e])=>{visible=e.isIntersecting;dirty=true})
 signal.addEventListener('abort',()=>{
  cancelAnimationFrame(raf);intersection.disconnect();observer.disconnect()
  const garbage=new Set<{dispose():void}>()
  scene.traverse(o=>{
   if(o instanceof T.Mesh||o instanceof T.Sprite){
    if(o instanceof T.Mesh)garbage.add(o.geometry)
    if(o instanceof T.InstancedMesh)garbage.add(o)
    for(const m of [o.material].flat()){garbage.add(m);if(m.map)textures.add(m.map)}
   }
   if(o instanceof T.DirectionalLight)o.shadow.dispose()
  })
  garbage.forEach(v=>v.dispose());textures.forEach(v=>v.dispose())
  renderer.dispose();canvas.remove();ui.canvas.remove()
 },{once:true})
 canvas.addEventListener('webglcontextlost',error,{signal})
 const lane=kart?3.18:2.79,level=venue(scene,kart,n,lane,quality)
 textures.add(level.env)
 const blink=skin(face,undefined,1),shock=skin(face,undefined,2)
 textures.add(blink);textures.add(shock)
 const shade=surface(128,128),grad=shade.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#000019af');grad.addColorStop(.52,'#0005266a');grad.addColorStop(1,'#02022300')
 shade.fillStyle=grad;shade.fillRect(0,0,128,128)
 const sm=new T.CanvasTexture(shade.canvas)
 const racers=first.options.map((name,i)=>{
  const color=palette[i%palette.length],r=athlete(geo,face,color,i,kart)
  const contact=new T.Mesh(new T.PlaneGeometry(kart?4:2.28,kart?2.85:1.72),new T.MeshBasicMaterial({map:sm,transparent:true,depthWrite:false}))
  contact.rotation.x=-Math.PI/2;scene.add(r.root,contact)
  const who={...r,name,color,contact,photo:null as T.Texture|null,z:(i-(n-1)/2)*lane,m:{x:0,v:0,metres:0,accel:0}}
  const src=first.photos[name]
  if(src){
   const img=new Image()
   img.onload=()=>{if(!signal.aborted){who.photo=skin(face,img,0);textures.add(who.photo);dirty=true}};img.src=src
  }
  return who
 })
 for(const el of [canvas,ui.canvas]){
  el.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  host.append(el)
 }
 let ratio=1
 function resize(){
  w=Math.max(host.clientWidth,1);h=Math.max(host.clientHeight,1)
  ratio=Math.min(1.5,devicePixelRatio)
  renderer.setPixelRatio(Math.min(quality?1.35:1,ratio));renderer.setSize(w,h,false)
  ui.canvas.width=w*ratio;ui.canvas.height=h*ratio;ui.setTransform(ratio,0,0,ratio,0,0)
  camera.aspect=w/h;dirty=true
 }
 observer.observe(host);intersection.observe(host);resize()
 const coord=new T.Vector3()
 function project(x:number,y:number,z:number){
  coord.set(x,y,z).project(camera);return [(1+coord.x)*w/2,(1-coord.y)*h/2]
 }
 function badge(text:string,x:number,y:number,l:number,height:number,fill:string,fg:string,size:number){
  ui.fillStyle=fill;ui.beginPath();ui.roundRect(x-l/2,y-height/2,l,height,7);ui.fill()
  ui.font='800 '+size+'px Paperlogy, sans-serif';ui.textAlign='center';ui.textBaseline='middle';ui.fillStyle=fg;ui.fillText(text,x,y+.7,l-12)
 }
 let prior=first,lastTime=0,clock=0,dist=0,hit=-1,loser=-1,event=-10,start=first.n? -5:Infinity,end=first.finished?-6:Infinity
 let lastReduced=media.matches
 function frame(ms:number){
  if(signal.aborted)return
  raf=requestAnimationFrame(draw)
  const data=get(),reduced=media.matches
  if(!visible||document.hidden){lastTime=ms;return}
  if(!dirty&&prior===data&&reduced===lastReduced&&(reduced||clock-end>5)){lastTime=ms;return}
  const dt=lastTime?Math.min(.105,(ms-lastTime)/1000):0
  if(dt&&dt<.012)return
  lastTime=ms;clock+=dt;dirty=false;lastReduced=reduced
  const unit=data.points?'점':'표'
  const top=data.rank[0],best=data.counts[top],tie=best===data.counts[data.rank[1]]
  if(data.n!==prior.n){
   if(!prior.n&&data.n)start=clock
   if(!data.n)start=Infinity
   hit=data.n>prior.n?data.last??-1:-1
   loser=hit===top&&!tie&&best>1?prior.rank.find(i=>i!==top&&prior.counts[i]===prior.counts[top])??-1:-1
   event=clock
  }
  if(prior.finished!==data.finished)end=data.finished?clock:Infinity
  prior=data
  const age=clock-event,after=clock-end,elapsed=clock-start,small=w<540||n>6
  const push=reduced?0:smooth(age/.16)*(1-smooth((age-.25)/1.12))
  const racing=reduced?0:smooth(elapsed/.58)*(1-smooth((after-1.4)/1.7))
  const intro=reduced?0:1-smooth(elapsed/2)
  const t=reduced?0:clock
  const pace=(kart?9.4:3.08)*racing
  dist+=pace*dt;level.move(dist)
  const d=(n-1)*lane,aspect=Math.max(.45,w/h)
  const range=Math.min(kart?4.1:3.6,Math.max(.95,aspect*2.05))
  const turn=small?.32:.534+intro*.11+.072*Math.sin(t*.47)+push*.043
  const angle=(small?.46:kart?.246:.226)+.104*intro-.034*push
  const span=Math.max(kart?7.55:6.9,(d*Math.cos(turn)*Math.sin(angle)+2.8+2*range*Math.sin(turn)*Math.sin(angle))/.75,
   (d*Math.sin(turn)+2*range*Math.cos(turn)+(kart?4.35:3.4))/aspect)
  const distance=Math.max(26,span*(small?6:3.45)+d*.45)
  const targetY=span*(small?.043:.145)
  if(scene.fog instanceof T.FogExp2)scene.fog.density=.16/distance
  camera.far=distance+165
  const aimX=!small&&hit>=0?push*racers[hit].m.x*.14:0
  camera.fov=2*Math.atan(span*.5/distance)*180/Math.PI
  camera.position.set(aimX+distance*Math.sin(turn)*Math.cos(angle),targetY+distance*Math.sin(angle),distance*Math.cos(turn)*Math.cos(angle))
  camera.lookAt(aimX,targetY,0);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const base=best?Math.min(...data.counts):0
  const finishX=range*(best-base)/Math.max(2,best-base)
  level.finish.visible=data.finished&&best>0
  level.finish.position.x=finishX+(reduced?-.45:Math.max(-.65,(1.62-after)*(kart?7:4)))
  const anchors=racers.map(({root,body,photo,contact,z,m,pose},i)=>{
   const goal=best?range*(data.counts[i]*2-best-base)/Math.max(2,best-base):0
   if(!dt||reduced||after>3.17||!data.n){m.x=goal;m.v=0;m.accel=0}
   else advance(m,goal,pace,dt)
   const boost=hit===i?push:0
   const sway=kart?.118*boost*Math.sin(age*3):0
   root.position.set(m.x,0,z+sway);contact.position.set(m.x,.018,z+sway)
   const glance=(!reduced&&best&&tie&&data.counts[i]===best?.21*Math.sin(t*2+i):0)
   const motion=smooth((pace+m.v)/(kart?6:1.9))
   pose(m,dt,t,boost,motion,glance)
   body.material.map=photo||(!reduced&&i===loser&&age<1.39?shock:!reduced&&(clock+i*.88)%3.65<.105?blink:face)
   return {head:project(m.x,kart?2.14:2.6,z+sway),base:project(m.x,0,z+sway)}
  })
  renderer.render(scene,camera)
  ui.clearRect(0,0,w,h)
  const shadow=ui.createLinearGradient(0,0,0,h)
  shadow.addColorStop(0,'#02091ec7');shadow.addColorStop(.21,'#10143300');shadow.addColorStop(.8,'#11182f00');shadow.addColorStop(1,'#02081e8f')
  ui.fillStyle=shadow;ui.fillRect(0,0,w,h)
  const held:number[][]=[]
  racers.forEach(({color,name,m,z},i)=>{
   const {head:[x,y],base:[,floor]}=anchors[i],u=(floor-y)/(kart?2:2.6)
   const leading=best>0&&data.counts[i]===best
   if(i===hit&&push>0){
    const [ox,oy]=project(m.x-(kart?1.3:.22),kart?.42:.07,z)
    ui.save()
    for(let j=0;j<19;j++){
     const f=(age*1.59+j*.26)%1
     ui.globalAlpha=push*(1-f)*.85
     const xx=ox-u*f*(1.7+Math.sin(j)),yy=oy-u*Math.sin(f*Math.PI)*(.27+.24*Math.cos(j*8))
     if(kart){ui.fillStyle=j%2?'#ffdf71':color;ui.fillRect(xx,yy,8,2)}
     else{ui.fillStyle='#f3c6ac';ui.beginPath();ui.arc(xx,yy,Math.max(1,u*f*.21),0,7);ui.fill()}
    }
    ui.restore()
   }
   const size=small?11:Math.min(15,Math.max(12,w/71)),hh=size+10
   const text=(small?String(i+1):name.slice(0,7))+'  '+data.counts[i]+unit
   ui.font='800 '+size+'px Paperlogy, sans-serif'
   const l=ui.measureText(text).width+22
   const crosses=(a:number,b:number)=>held.some(([x0,y0,len])=>Math.abs(x0-a)<(len+l)*.5+3&&Math.abs(y0-b)<hh+2)
    ||anchors.some(({head:[x0,y0],base:[,bottom]},j)=>i!==j&&Math.abs(x0-a)<l/2+u*.74&&b>y0-hh*.5&&b<bottom-4)
   const side=x>w/2?-1:1,offset=l/2+u*(kart?1.62:1.02)
   let px=x,py=y-hh*.65
   for(const [a,b] of [[x,py],[x+side*offset,y+u*.59],[x-side*offset,y+u*.59],[x,floor+hh*.6],[x+side*offset,y-u*.23],[x-side*offset,y-u*.23]]){
    if(a-l/2>=2&&a+l/2<w&&b>54&&b<h-hh/2&&!crosses(a,b)){px=a;py=b;break}
   }
   if(n>6){
    px=x+side*offset
    py=floor-u
    const gap=hh+2
    for(let j=0;j<16&&crosses(px,py);j++){
     const dir=j%2?-1:1
     px=x+dir*(offset+Math.floor(j/2)*(l+6))
     if(px<l/2||px>w-l/2)px=x+side*offset
    }
    while(held.some(([a,b,len])=>Math.abs(a-px)<(len+l)/2&&Math.abs(b-py)<hh)&&py<h-gap)py+=gap
   }
   px=Math.max(l/2+2,Math.min(w-l/2-2,px));py=Math.max(55,Math.min(h-hh/2,py))
   held.push([px,py,l])
   badge(text,px,py,l,hh,leading?'#ffe193':'#091932ec',leading?'#101c35':'white',size)
   ui.fillStyle=color;ui.fillRect(px-l/2+3,py-hh/2+4,4,hh-8)
  })
  const title=data.finished?'개표 종료':!best?'출발 준비':tie?'공동 선두  ·  '+best+unit:loser>=0&&age<1.5?'역전  ·  '+data.options[top]:data.options[top]+'  ·  '+best+unit+' 선두'
  badge(title,w/2,25,Math.min(268,w*.54),34,'#071731ed','#fff0b6',w>535?18:14)
  if(w>560)badge(kart?'야간 카트 그랑프리':'미요 스타디움',89,25,154,30,'#0c233ceb','#a7f5e4',14)
  badge(data.n+' / '+data.total+(data.points?'항목':'표'),w-(small?43:62),25,small?78:108,30,'#091727ee','#fff',small?11:14)
  if(!reduced&&after>1&&after<5&&best){
   for(let k=0;k<5;k++){
    const a=(after*.7+k*.27)%1
    ui.globalAlpha=1-a
    for(let j=0;j<24;j++){
     const theta=j*Math.PI/12,rad=h*.168*(1-(1-a)**3)
     glow(ui,(k+.5)*w/5+Math.sin(theta)*rad,h*.2+Math.cos(theta)*rad+a*a*46,5,palette[k])
    }
   }
   ui.globalAlpha=1
  }
 }
 function draw(ms:number){try{frame(ms)}catch(e){cancelAnimationFrame(raf);console.error(e);error()}}
 raf=requestAnimationFrame(draw)
}
