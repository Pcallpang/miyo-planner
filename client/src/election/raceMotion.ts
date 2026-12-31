export const clamp01=(t:number)=>Math.max(0,Math.min(1,t))
export const smooth=(t:number)=>clamp01(t)**2*(3-2*clamp01(t))
export const cycle=(x:number)=>x-Math.floor(x)
export const stride=1.98
// One cycle per foot. During support its world position is fixed, even as velocity changes.
export function footAt(metres:number){
 const t=cycle(metres/stride),plant=.343,reach=stride*plant/2
 if(t<plant)return {z:reach-stride*t,y:0,pitch:0}
 const u=(t-plant)/(1-plant),lift=Math.sin(Math.PI*u)**2
 return {z:reach-stride*t+stride*smooth(u),y:lift*(.31+.085*Math.sin(2*Math.PI*u)),pitch:lift*(.38+.63*Math.cos(Math.PI*u))}
}
// Resolve two equal length bones in the fore-aft plane. Knees point forward.
export function kneeAt(down:number,forward:number,length=.425){
 const d=Math.max(.001,Math.hypot(down,forward))
 const bend=Math.sqrt(Math.max(0,length**2-d*d/4))
 return {y:-down*.5+forward*bend/d,z:forward*.5+down*bend/d}
}
export type Motion={x:number;v:number;metres:number;accel:number}
export function advance(m:Motion,goal:number,pace:number,dt:number){
 // Small integration steps keep movements consistent on slow projectors.
 const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
 for(let i=0;i<steps;i++){
  const old=m.v
  const a=(goal-m.x)*25-10*m.v
  m.v=Math.max(-pace*.80,Math.min(pace*1.15,old+Math.max(-11,Math.min(11,a))*h))
  m.x+=m.v*h
  m.metres+=(pace+m.v)*h
  m.accel+=((m.v-old)/(h||1)-m.accel)*(1-Math.exp(-h*9))
 }
}
