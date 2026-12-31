import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,Play} from 'lucide-react'
import {modes} from './poll'
import {Messages} from './OpinionChat'
import './practice.css'

const clips:Record<string,[string,string]>={
 '육상':['/demo-run.jpg','/demo-run.webp'],
 '카트':['/demo-kart.jpg','/demo-kart.webp'],
 '로켓 발사':['/demo-rocket.jpg','/demo-rocket.webp']
}
const notes:Record<string,string>={
 '육상':'한 표씩 앞으로 달리는 미요들',
 '카트':'순위가 바뀌는 야간 레이스',
 '로켓 발사':'카운트다운부터 지구 일주까지',
 '의견 게시판':'말풍선으로 만나는 우리 반 의견',
 '클래식':'득표 차이를 보여 주는 막대그래프'
}
const comments=['점심시간에 보드게임 어때요?','좋아요! 같이 해요.','금요일은 어떨까요?'].map((body,i)=>({id:String(i),body,alias:['미요 하늘','미요 봄','미요 별'][i],approved:true,mine:i===1,likes:0}))
function Sample({mode,active}:{mode:string;active:boolean}){
 const [count,set]=useState(3)
 const film=useRef<HTMLSpanElement>(null)
 useEffect(()=>{
  if(!active||!clips[mode])return
  let n=0
  const timer=setInterval(()=>{
   n=(n+1)%49
   if(film.current)film.current.style.backgroundPosition=(n%7)*100/6+'% '+Math.floor(n/7)*100/6+'%'
  },80)
  return()=>clearInterval(timer)
 },[active,mode])
 useEffect(()=>{
  if(!active||mode!=='의견 게시판')return
  set(1)
  const timer=setInterval(()=>set(x=>x===3?1:x+1),1050)
  return()=>clearInterval(timer)
 },[active,mode])
 const clip=clips[mode]
 if(clip)return <><img src={clip[0]} alt=""/>{active&&<span ref={film} style={{position:'absolute',inset:0,backgroundImage:'url('+clip[1]+')',backgroundSize:'700% 700%',backgroundRepeat:'no-repeat'}}/>}</>
 if(mode==='의견 게시판')return <Messages items={comments.slice(0,active?count:3)}/>
 return <span className="demoChart">{['미요','넵미요','훈수미요','왜요미요'].map((name,i)=><span key={name}>{name}<span><i style={{width:[100,80,40,20][i]+'%'}}/></span>{[5,4,2,1][i]}표</span>)}</span>
}
export default function PracticeGallery({choose,exit,previous}:{choose:(mode:string)=>void;exit:()=>void;previous:string}){
 const [active,set]=useState('')
 const gallery=useRef<HTMLDivElement>(null)
 function start(mode:string){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)set(mode)}
 useEffect(()=>{
  const back=gallery.current?.querySelector<HTMLButtonElement>('button[data-mode="'+previous+'"]')
  back?.focus({preventScroll:true})
  const reset=()=>set('')
  document.addEventListener('visibilitychange',reset)
  return()=>document.removeEventListener('visibilitychange',reset)
 },[previous])
 return <section className="demoGallery">
 <button className="pvLink" onClick={exit}><ArrowLeft/>돌아가기</button>
 <h1>개표 방송 연습</h1>
 <p>원하는 방송을 선택해 예시 투표로 연습해 보세요.</p>
 <div className="demoCards" ref={gallery}>
 {modes.map(mode=><button key={mode} data-mode={mode} className={'demoCard'+(mode===active?' previewing':'')}
 onPointerEnter={e=>{if(e.pointerType!=='touch')start(mode)}} onPointerLeave={()=>set('')}
 onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))start(mode)}} onBlur={()=>set('')} onClick={()=>choose(mode)}>
 <span className="demoScene" aria-hidden="true"><Sample mode={mode} active={active===mode}/></span>
 <span className="demoInfo"><span><strong>{mode}</strong><small>{notes[mode]}</small></span><span className="demoPlay"><Play/></span></span>
 </button>)}
 </div></section>
}
