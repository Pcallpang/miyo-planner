import {it,expect} from 'vitest'
import {advance,footAt,kneeAt,stride} from './raceMotion'
it('지지하는 발의 지면 위치와 높이가 유지된다',()=>{
 const start=footAt(0).z
 for(let i=0;i<=33;i++){
  const x=stride*i/100,f=footAt(x)
  expect(x+f.z).toBeCloseTo(start,6);expect(f.y).toBe(0)
 }
 expect(footAt(stride-.00001).z).toBeCloseTo(start,4)
})
it('무릎이 굽혀져도 뼈 길이는 변하지 않는다',()=>{
 const k=kneeAt(.61,-.25)
 expect(Math.hypot(k.y,k.z)).toBeCloseTo(.425)
 expect(Math.hypot(k.y+.61,k.z+.25)).toBeCloseTo(.425)
})
it('추월과 순위 하락에서 역주행하지 않고 화면 갱신 속도에 관계없이 같은 거리를 간다',()=>{
 const run=(fps:number)=>{
  const m={x:0,v:0,metres:0,accel:0}
  for(let i=0;i<4*fps;i++){
   const before=m.metres;advance(m,i<fps?3:-3,3,1/fps);expect(m.metres).toBeGreaterThan(before)
  }
  return m
 }
 expect(run(30).metres).toBeCloseTo(run(60).metres,5)
})
