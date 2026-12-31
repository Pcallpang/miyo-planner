import {expect,it} from 'vitest'
import {flightPath,lapStart,lapDuration,lapEnd,departEnd} from './flightPath'
it('지구 둘레를 한 번 돌고 출발 위치와 방향으로 복귀한다',()=>{
 const start=flightPath(lapStart),end=flightPath(lapEnd)
 let angle=0,prev=start
 for(let k=1;k<=120;k++){
  const point=flightPath(lapStart+k*lapDuration/120)
  expect(point.position.length()).toBeCloseTo(83)
  angle+=point.position.angleTo(prev.position)
  prev=point
 }
 expect(angle).toBeCloseTo(Math.PI*2)
 expect(start.position.distanceTo(end.position)).toBeCloseTo(0)
 expect(start.direction.distanceTo(end.direction)).toBeCloseTo(0)
 expect(flightPath(lapStart+lapDuration/2).position.z).toBeLessThan(0)
})
it('일주 직후 방향이 이어지고 지구에서 멀어진다',()=>{
 const end=flightPath(lapEnd)
 expect(flightPath(lapEnd+.001).direction.dot(end.direction)).toBeGreaterThan(.999)
 expect(flightPath(departEnd).position.length()).toBeGreaterThan(300)
})
