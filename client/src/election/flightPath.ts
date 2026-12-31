import {Vector3} from 'three'

// Seconds after the last ballot. The original score resolves at 40 s.
export const lapStart=10.5,lapDuration=6.5,lapEnd=lapStart+lapDuration,departEnd=19.6
export const scoreStart=40-20
const radius=83,tilt=.91,start=.07
const velocity=2*Math.PI*radius/lapDuration
export function flightPath(seconds:number){
 const lap=Math.max(0,Math.min(1,(seconds-lapStart)/lapDuration))
 const angle=start+lap*2*Math.PI
 const radial=new Vector3(Math.sin(angle),Math.cos(angle)*Math.cos(tilt),Math.cos(angle)*Math.sin(tilt))
 const tangent=new Vector3(Math.cos(angle),-Math.sin(angle)*Math.cos(tilt),-Math.sin(angle)*Math.sin(tilt))
 const away=Math.max(0,seconds-lapEnd)
 const position=radial.multiplyScalar(radius).addScaledVector(tangent,velocity*away)
 // Depart on the orbital tangent, gaining speed as the ship heads into deep space.
 const acceleration=new Vector3(45,7,-46)
 position.addScaledVector(acceleration,away*away/2)
 const direction=tangent.multiplyScalar(velocity).addScaledVector(acceleration,away).normalize()
 return {lap,position,direction,away}
}
