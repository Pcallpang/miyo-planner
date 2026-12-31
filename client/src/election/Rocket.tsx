import {lapStart,lapEnd,departEnd} from './flightPath'
import {useEffect,useRef,useState} from 'react'
import {launch} from './launch'

type Flight={values:number[];total:number;playing:boolean;fx:boolean;decision?:string}
export default function Rocket(props:Flight){
 const host=useRef<HTMLDivElement>(null),live=useRef(props),caption=useRef<HTMLDivElement>(null)
 live.current=props
 const [state,set]=useState('발사장 준비 중…')
 const audio=useRef<AudioContext|null>(null)
 useEffect(()=>{
  if(props.fx&&props.playing&&window.AudioContext){
   audio.current??=new AudioContext()
   void audio.current.resume()
  }
 },[props.fx,props.playing])
 useEffect(()=>{
  const abort=new AbortController(),reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let frame=0,previous=-1,clock=0,intro=0,final=0,stamp=0,roar:AudioBufferSourceNode|undefined
  function sound(engine:boolean){
   const a=audio.current
   if(!a||!live.current.fx)return
   const gain=a.createGain(),now=a.currentTime
   gain.connect(a.destination)
   if(!engine){
    const osc=a.createOscillator();osc.frequency.value=790;osc.connect(gain)
    gain.gain.setValueAtTime(.053,now);gain.gain.exponentialRampToValueAtTime(.001,now+.16)
    osc.start();osc.stop(now+.18);return
   }
   const noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   const filter=a.createBiquadFilter();filter.type='lowpass';filter.frequency.value=320
   filter.frequency.linearRampToValueAtTime(1080,now+1.7);filter.frequency.linearRampToValueAtTime(95,now+6)
   roar=a.createBufferSource();roar.buffer=noise;roar.loop=true;roar.connect(filter);filter.connect(gain)
   gain.gain.setValueAtTime(.015,now);gain.gain.linearRampToValueAtTime(.53,now+.74);gain.gain.exponentialRampToValueAtTime(.001,now+6.6)
   roar.start();roar.stop(now+6.7)
  }
  function error(){if(!abort.signal.aborted){set('입체 화면 대신 득표 현황을 표시합니다.');abort.abort();cancelAnimationFrame(frame)}}
  launch(host.current!,abort.signal,error).then(render=>{
   if(!render||abort.signal.aborted)return
   set('')
   const draw=(ms:number)=>{
    frame=requestAnimationFrame(draw)
    if(ms-stamp<24)return
    const dt=stamp?Math.min(1,(ms-stamp)/1000):0;stamp=ms
    const {values:[a,b],total,playing,fx,decision}=live.current
    const n=a+b,done=n===total
    const result=decision??(a>b?'가결':a<b?'부결':'동점')
    const winner=!done||!total?-1:result==='가결'?0:result==='부결'?1:-1
    if(previous!==n){
     if(n===0){intro=0;clock=0;roar?.stop();roar=undefined}
     final=0;previous=n
     if(n)sound(false)
    }
    if(!fx&&roar){roar.stop();roar=undefined}
    if(playing||done)clock+=dt
    if(playing&&!n)intro+=dt
    if(done){
     const before=final;final+=dt
     if(winner>=0){
      if(Math.floor(before)!==Math.floor(final)&&final<3)sound(false)
      if(before<2.3&&final>=2.3)sound(true)
     }
    }
    const title=done?(!total?'유효표 없음':winner<0?result:final<3?'발사까지  '+Math.ceil(3-final)+'초':(winner?'반대':'찬성')+' 로켓  ·  '+(final<7?'이륙':reduced.matches?result:final<lapStart?'궤도 진입':final<lapEnd?'지구 일주':final<departEnd?'일주 완료 · 우주로 출발':result)):
      n?'연료 주입  /  개표 '+Math.floor(n*100/total)+'%':!playing?'발사 대기':intro<.84?'해안 우주센터':intro<2.96?'01  /  찬성 조종석':intro<5.34?'02  /  반대 조종석':'발사 준비'
    if(caption.current&&caption.current.textContent!==title)caption.current.textContent=title
    if(done&&final>departEnd+1&&Math.floor(final*3)===Math.floor((final-dt)*3))return
    render(reduced.matches?0:clock,n?6:intro,final,winner,reduced.matches)
   }
   frame=requestAnimationFrame(draw)
  }).catch(error)
  return()=>{abort.abort();cancelAnimationFrame(frame);void audio.current?.close();audio.current=null}
 },[])
 return <div className="launchView">
 <div ref={host} className="launchLens"/>
 {state&&<div className="launchStatus">{state}</div>}
 <div className="launchHUD">{props.values.map((v,i)=><div key={i}><b>{i?'반대':'찬성'}　{v}표</b><div><i style={{width:v*100/(props.total||1)+'%'}}/></div></div>)}</div>
 <div className="launchCaption" ref={caption}/>
 </div>
}
