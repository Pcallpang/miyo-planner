import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const dark='#121932', ice='#edfbff', gold='#ffbd27'
type Shape=T.BufferGeometry
// Bake the rigid pieces into a single draw call per chassis.
function kit(){
 const parts:Shape[]=[]
 function add(g:Shape,c:string,x:number,y:number,z:number,rx=0,rz=0){
  const geo=g.index?g.toNonIndexed():g
  if(geo!==g)g.dispose()
  geo.rotateX(rx).rotateZ(rz).translate(x,y,z)
  const rgb=new T.Color(c),a=new Float32Array(3*geo.attributes.position.count)
  for(let k=0;k<a.length;k+=3)rgb.toArray(a,k)
  geo.setAttribute('color',new T.BufferAttribute(a,3))
  parts.push(geo)
 }
 function box(c:string,w:number,h:number,d:number,x:number,y:number,z:number,rx=0,r=.055){
  add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,rx)
 }
 function done(){
  const geo=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.23}))
 }
 return {add,box,done}
}

export function makeRacer(geometry:Shape,map:T.Texture,color:string,kart:boolean){
 const root=new T.Group(),pilot=new T.Group()
 const body=new T.Mesh(geometry,new T.MeshStandardMaterial({map,roughness:.74}))
 pilot.add(body)
 root.add(pilot)
 const size=kart?.68:1
 pilot.scale.setScalar(size)
 const trim=kit()
 // Racing headband, helmet shell and raised visor.
 if(kart){
  trim.add(new T.SphereGeometry(.88,28,14,0,Math.PI*2,0,1.08),color,0,.136,0)
  trim.add(new T.SphereGeometry(.87,28,16,Math.PI*.83,Math.PI*1.34),color,0,.127,0)
  trim.add(new T.TorusGeometry(.798,.046,7,36),dark,0,.548,0,Math.PI/2)
  trim.box(dark,1.28,.088,.42,0,.575,.57,-.08)
  trim.box(ice,1.19,.032,.09,0,.606,.75,-.08)
  for(const side of [-1,1]){
   trim.add(new T.CylinderGeometry(.238,.238,.15,18),dark,side*.838,.12,0,0,Math.PI/2)
   trim.add(new T.CylinderGeometry(.17,.17,.16,18),ice,side*.858,.12,0,0,Math.PI/2)
   trim.add(new T.TorusGeometry(.874,.042,6,32,1.95),ice,.10*side,.138,0,.5,Math.PI/2)
  }
 }else{
  trim.add(new T.TorusGeometry(.733,.076,8,40),color,0,.568,0,Math.PI/2)
  trim.add(new T.TorusGeometry(.733,.022,6,40),ice,0,.598,0,Math.PI/2)
  trim.add(new T.TorusGeometry(.49,.076,8,32),color,0,-.434,0,Math.PI/2)
  trim.box(color,.19,.6,.08,-.19,-.54,-.65,1.13)
  trim.box(color,.12,.48,.07,.09,-.58,-.62,.95)
 }
 pilot.add(trim.done())
 const crownKit=kit()
 crownKit.add(new T.CylinderGeometry(.39,.32,.16,16),gold,0,1.067,0)
 for(let i=0;i<7;i++){
  const x=.31*Math.cos(i*6.283/7),z=.31*Math.sin(i*6.283/7)
  crownKit.add(new T.ConeGeometry(.134,.255,6),gold,x,1.23,z)
  crownKit.add(new T.SphereGeometry(.048,8,5),ice,x,1.365,z)
 }
 const crown=crownKit.done()
 pilot.add(crown)
 const wheels:T.Group[]=[],boost=new T.Group()
 root.add(boost)
 if(kart){
  const car=kit()
  car.box(dark,1.45,.2,2.45,0,.256,0)
  car.box(color,1.25,.4,1.65,0,.5,-.13)
  car.box(dark,1.08,.56,.26,0,.78,-.59,-.15)
  car.box(color,.83,.34,1.05,0,.509,.796,.215)
  car.box(ice,.184,.022,1.03,0,.688,.796,.215)
  car.box(dark,1.87,.12,.45,0,.208,1.18)
  car.box(color,1.86,.105,.36,0,.298,1.18)
  car.box(dark,1.79,.106,.46,0,1.09,-1.12,.15)
  car.box(color,1.83,.05,.45,0,1.146,-1.12,.15)
  car.add(new T.TorusGeometry(.247,.045,8,22),dark,0,.908,.55,-.54)
  const tire=kit()
  tire.add(new T.CylinderGeometry(.336,.336,.34,22),dark,0,0,0,0,Math.PI/2)
  for(const i of [-1,1]){
   tire.add(new T.TorusGeometry(.217,.026,6,22),color,i*.173,0,0,0,Math.PI/2)
   tire.add(new T.CylinderGeometry(.152,.152,.035,12),'#586181',i*.176,0,0,0,Math.PI/2)
   tire.box(ice,.036,.21,.043,i*.195,0,0)
   car.box(color,.31,.36,.94,i*.661,.42,0)
   car.box(ice,.035,.07,.82,i*.821,.47,.015)
   car.box(dark,.092,.56,.15,i*.43,.825,-1)
   car.box(color,.106,.32,.56,i*.899,1.1,-1.11)
   car.box(ice,.29,.088,.075,i*.261,.476,1.323)
   car.box('#ff315d',.32,.094,.065,i*.45,.56,-1.006)
   car.add(new T.CylinderGeometry(.147,.127,.45,12),dark,i*.32,.46,-1.193,Math.PI/2)
   car.add(new T.SphereGeometry(.129,12,7),ice,i*.217,.976,.51)
   for(const k of [0,1]){
    const flame=new T.Mesh(new T.ConeGeometry(k?.083:.136,k?1.12:1.75,10),new T.MeshBasicMaterial({color:k?ice:'#15dbff',transparent:true,opacity:k?1:.62,blending:T.AdditiveBlending,depthWrite:false}))
    flame.rotation.x=-Math.PI/2
    flame.position.set(i*.32,.46,k?-.55:-.87)
    boost.add(flame)
   }
  }
  boost.position.z=-1.37
  root.add(car.done())
  const wheel=tire.done()
  for(const i of [-1,1])for(const j of [-1,1]){
   const pivot=new T.Group()
   pivot.position.set(i*.804,.344,j*.797)
   pivot.add(wheel.clone());wheels.push(pivot);root.add(pivot)
  }
 }
 return {root,pilot,body,crown,wheels,boost}
}
