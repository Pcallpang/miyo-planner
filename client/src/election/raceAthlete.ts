import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {makeRacer} from './raceModels'
import {cycle,footAt,kneeAt,stride,smooth,type Motion} from './raceMotion'
import {surface} from './raceArt'

const tau=Math.PI*2
type Parent=T.Object3D
const paint=(color:string,roughness=.54)=>new T.MeshStandardMaterial({color,roughness})
function part(parent:Parent,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
 const mesh=new T.Mesh(g,m)
 mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh
}
function ball(parent:Parent,m:T.Material,x:number,y:number,z:number,a:number,b=a,c=a){
 const o=part(parent,new T.SphereGeometry(1,16,12),m,x,y,z);o.scale.set(a,b,c);return o
}
function pivot(parent:Parent,x=0,y=0,z=0){
 const p=new T.Group();p.position.set(x,y,z);parent.add(p);return p
}
function segment(parent:Parent,m:T.Material,r:number,len:number){
 const joint=pivot(parent)
 part(joint,new T.CapsuleGeometry(r,len-r*.96,5,12),m,0,-len/2,0)
 return joint
}
export function headGeometry(source:T.BufferGeometry){
 const g=source.clone();g.morphAttributes={}
 const p=g.getAttribute('position')
 // Preserve the original face UVs and close the underside above the new jersey.
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),k=1-smooth((-.26-y)/.68)
  if(y<-.26)p.setXYZ(i,p.getX(i)*k,-.26-.22*(1-k),p.getZ(i)*k)
 }
 g.computeVertexNormals();g.computeBoundingSphere();return g
}
export function numberMap(i:number){
 const c=surface(128,96)
 c.fillStyle='#faffff';c.beginPath();c.roundRect(1,1,126,94,16);c.fill()
 c.fillStyle='#0d1934';c.font='900 82px Arial';c.textAlign='center'
 c.fillText(String(i+1).padStart(2,'0'),64,78)
 const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;return t
}
export function athlete(geo:T.BufferGeometry,face:T.Texture,color:string,id:number,kart:boolean){
 const root=new T.Group(),cloth=paint(color),white=paint('#fcfcff'),skin=paint('#ffefd8'),dark=paint('#151d36')
 root.rotation.y=Math.PI/2
 const badge=new T.MeshStandardMaterial({map:numberMap(id)})
 if(kart){
  const car=makeRacer(geo,face,color,true)
  const chassis=car.root
  car.crown.visible=false
  root.add(chassis)
  const axles=car.wheels.map(w=>{
   const hub=pivot(root,w.position.x,.337,w.position.z)
   hub.add(w);w.position.set(0,0,0)
   return hub
  })
  const head=car.pilot
  ball(chassis,cloth,0,.81,0,.46,.46,.39)
  part(chassis,new T.PlaneGeometry(.42,.3),badge,0,.698,.79).rotation.x=-1.34
  const lamp=new T.MeshBasicMaterial({color:'#ecffff'})
  for(const side of [-1,1]){
   const arm=segment(chassis,cloth,.104,.46)
   arm.position.set(.34*side,1,.086);arm.rotation.x=-1.52;arm.rotation.z=-side*.18
   part(chassis,new T.PlaneGeometry(.4,.207),badge,.85*side,.484,0).rotation.y=side*Math.PI/2
   part(chassis,new RoundedBoxGeometry(.32,.076,.07,2,.03),lamp,.25*side,.513,1.34)
   const fin=part(chassis,new RoundedBoxGeometry(.12,.09,1.1,2,.035),dark,side*.69,.25,0);fin.rotation.x=.02
  }
  chassis.traverse(o=>{if(o instanceof T.Mesh&&!o.material.transparent)o.castShadow=true})
  for(const w of car.wheels)w.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true})
  let pitch=0,roll=0
  return {root,body:car.body,head,pose(m:Motion,dt:number,time:number,power:number,speed:number,look:number){
   const a=1-Math.exp(-dt*11)
   pitch+=(-.009*m.accel-pitch)*a
   roll+=(power*.07-roll)*a
   const travel=m.metres
   chassis.position.y=.013*speed*(Math.sin(travel*2.95)+.42*Math.sin(travel*6.6))
   chassis.rotation.x=pitch;chassis.rotation.z=-roll
   root.rotation.y=Math.PI/2-.055*speed-.13*roll
   head.position.y=1.19+speed*.012*Math.cos(travel*2.95-.7)
   head.rotation.set(.04+.33*pitch,-.27+look,.5*roll)
   car.wheels.forEach((w,i)=>{w.rotation.x=travel/.336;axles[i].rotation.y=i%2?roll*.7:0})
   car.boost.visible=power>.06
   car.boost.scale.z=power*(.84+.1*Math.sin(time*53)+.05*Math.sin(time*31))
  }}
 }
 const trunk=pivot(root),head=pivot(trunk,0,.86,.015)
 head.scale.setScalar(.79)
 const body=new T.Mesh(geo,new T.MeshStandardMaterial({map:face,roughness:.69}))
 body.castShadow=true;head.add(body)
 ball(trunk,cloth,0,.284,0,.419,.438,.322)
 ball(trunk,dark,0,.018,0,.394,.205,.293)
 part(trunk,new T.PlaneGeometry(.42,.26),badge,0,.308,.323)
 part(head,new T.TorusGeometry(.738,.072,9,40),cloth,0,.568,0).rotation.x=Math.PI/2
 part(head,new T.TorusGeometry(.743,.019,6,40),white,0,.612,0).rotation.x=Math.PI/2
 const ribbon=pivot(head,0,.54,-.716)
 for(const side of [-1,1]){
  const strip=part(ribbon,new RoundedBoxGeometry(.104,.038,.52,1,.015),cloth,.06*side,0,-.2)
  strip.rotation.y=-side*.2
 }
 const limbs=[-1,1].map(side=>{
  const thigh=segment(root,dark,.127,.425),calf=segment(root,skin,.104,.425)
  const shoe=pivot(root)
  part(shoe,new RoundedBoxGeometry(.278,.168,.482,3,.079),cloth,0,-.023,.06)
  part(shoe,new RoundedBoxGeometry(.288,.069,.5,2,.034),white,0,-.106,.064)
  part(shoe,new RoundedBoxGeometry(.29,.042,.165,1,.02),white,0,.026,.064).rotation.x=.23
  ball(shoe,white,0,.055,-.008,.116,.11,.122)
  const arm=segment(trunk,cloth,.116,.34),wrist=segment(arm,skin,.094,.32)
  arm.position.set(side*.398,.466,0)
  wrist.position.y=-.34
  ball(wrist,skin,0,-.316,.025,.137,.14,.139)
  return {side,thigh,calf,shoe,arm,wrist}
 })
 return {root,body,head,pose(m:Motion,_dt:number,time:number,power:number,speed:number,look:number){
  const travel=m.metres+id*.34,phase=tau*cycle(travel/stride)
 const hip=.875+speed*(.021-.056*Math.cos(2*(phase-1.05)))
  trunk.position.y=hip
  trunk.rotation.set(speed*.09+power*.095,speed*.13*Math.cos(phase),speed*.046*Math.sin(phase))
  head.rotation.set(-.09-.04*Math.cos(phase*2)*speed,-.52+look-.08*speed*Math.cos(phase),-.022*Math.sin(phase)*speed)
  ribbon.rotation.x=-.88+speed*(.74+.12*Math.sin(phase*2+.32))
  ribbon.rotation.z=.19*Math.sin(time*8)*speed
  for(const {side,thigh,calf,shoe,arm,wrist} of limbs){
   const foot=footAt(travel+(side<0?stride/2:0))
   const fy=.141+foot.y*speed,fz=foot.z*speed
   const k=kneeAt(hip-fy,fz)
   thigh.position.set(side*.205,hip,0);thigh.rotation.x=-Math.atan2(k.z,-k.y)
   calf.position.set(side*.205,hip+k.y,k.z);calf.rotation.x=-Math.atan2(fz-k.z,hip+k.y-fy)
   shoe.position.set(side*.205,fy,fz);shoe.rotation.x=foot.pitch*speed
   arm.rotation.set(.27+side*.94*speed*Math.cos(phase+.45),0,side*.18)
   wrist.rotation.x=-.41-speed*(.88+side*.19*Math.sin(phase))
  }
 }}
}
