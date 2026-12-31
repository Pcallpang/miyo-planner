import {useEffect,useRef,useState,type ComponentProps} from 'react'
import Race3DStage from './Race3DStage'
export type RaceData=ComponentProps<typeof Race3DStage> & { points?:boolean; streak?:number; champions?:string[] }

export default function RaceArena(props:RaceData){
 const mount=useRef<HTMLDivElement>(null)
 const state=useRef(props)
 state.current=props
 const [fallback,fail]=useState(false)
 useEffect(()=>{
  if(!mount.current||fallback)return
  const host=mount.current,controller=new AbortController()
  const error=()=>{if(!controller.signal.aborted)fail(true)}
  import('./raceWorld').then(({startRace})=>{
   if(!controller.signal.aborted)return startRace(host,()=>state.current,controller.signal,error)
  }).catch(error)
  return ()=>controller.abort()
 },[props.theme,props.options.length,fallback])
 if(fallback&&props.points)return <p>아래 점수표에서 결과를 확인하세요.</p>
 if(fallback)return <Race3DStage {...props}/>
 return <div className="race3dWrap" ref={mount} style={{height:'clamp(360px,46vw,540px)',position:'relative',isolation:'isolate',background:'#101a40'}} role="img" aria-label={(props.theme==='kart'?'미요 야간 카트 경주':'미요 야간 육상 경기')+' · '+props.n+'표 공개'}>
  <div style={{position:'absolute',inset:0,display:'grid',placeItems:'center',color:'#affeef'}}>경기장 준비 중…</div>
 </div>
}
