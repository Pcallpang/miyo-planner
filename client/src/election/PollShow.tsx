import PracticeGallery from './PracticeGallery'
import {scoreStart} from './flightPath'
import {Messages} from './OpinionChat'
import {lazy,Suspense,useRef,useState,useEffect} from 'react'
import {Maximize,Pause,Play,SkipForward} from 'lucide-react'
import RaceArena from './RaceArena'
import {sound} from './model'
import {availableModes,broadcastMode,modes,unit,type Config,type Poll} from './poll'
const Rocket=lazy(()=>import('./Rocket'))

type ShowProps={config:Config;poll?:Poll;exit:()=>void}
export default function PollShow(props:ShowProps){
 const [choice,pick]=useState(''),[last,remember]=useState('')
 if(props.poll)return <BroadcastPlayer {...props}/>
 if(!choice)return <PracticeGallery previous={last} choose={pick} exit={props.exit}/>
 return <BroadcastPlayer {...props} initial={choice} exit={()=>{remember(choice);pick('')}}/>
}
function BroadcastPlayer({config:c,poll:p,exit,initial}:ShowProps&{initial?:string}){
 const [mode,select]=useState(initial||broadcastMode(c)),[n,step]=useState(0),[playing,play]=useState(false),[delay,speed]=useState(1050)
 const [music,musicOn]=useState(false),[fx,effects]=useState(true),[lite,simplify]=useState(false)
 const [rocketMusic,setRocketMusic]=useState(true)
 const track=useRef<HTMLAudioElement|null>(null)
 const rocket=mode==='로켓 발사'&&!lite
 function cue(reset=false){
  const a=track.current??=new Audio('/rocket.mp3')
  a.volume=.42
  if(reset)a.currentTime=0
  void a.play().catch(()=>{})
 }
 const root=useRef<HTMLDivElement>(null),audio=useRef<HTMLAudioElement|null>(null)
 const free=mode==='의견 게시판',points=!!p&&unit(c.kind)==='점'
 const hidden=!!p&&c.visibility!=='전체 공개'
 const names=p?c.options:mode==='로켓 발사'?['찬성','반대']:['미요','넵미요','훈수미요','왜요미요']
 const live=free&&!!p
 const ideas=p?p.ideas.filter(v=>v.approved).sort((a,b)=>(a.published||0)-(b.published||0)):['점심시간 보드게임은 어때요?','교실에 작은 식물을 키워요.','칭찬 우체통을 만들어요.'].map((body,i)=>({id:String(i),body,approved:true,alias:'미요 '+(i+1),likes:[2,4,1][i]}))
 const scores=p?.result?.scores||(mode==='로켓 발사'?[7,5]:[5,4,2,1])
 const total=free?ideas.length:points?names.length:scores.reduce((s,x)=>s+x,0)
 const finish=n>=total
 useEffect(()=>{
  if(!rocket||!rocketMusic||!playing||!total){track.current?.pause();return}
  if(!track.current||track.current.paused)cue(!n)
  const a=track.current!
  if(finish){
   if(p&& !['가결','부결'].includes(p.result?.decision||'')){a.pause();return}
   a.currentTime=scoreStart;return
  }
  const loop=()=>{if(a.currentTime>=27.94)a.currentTime=4+(a.currentTime-28)}
  a.addEventListener('timeupdate',loop)
  return()=>a.removeEventListener('timeupdate',loop)
 },[rocket,rocketMusic,playing,finish,total])
 useEffect(()=>()=>track.current?.pause(),[])
 const values=scores.map((v,i)=>points?n>i?v:0:Math.floor(v*n/Math.max(1,total)))
 // Distribute aggregate votes in a reproducible order. No original voting order is retained.
 const deck=scores.flatMap((v,i)=>Array.from({length:points?0:Math.floor(v)},(_,j)=>({i,t:(j+.5)/v}))).sort((a,b)=>a.t-b.t)
 if(!points&&!free){values.fill(0);deck.slice(0,n).forEach(({i})=>values[i]++)}
 const rank=values.map((_,i)=>i).sort((a,b)=>values[b]-values[a])
 const last=deck[n-1]?.i
 function advance(){
  if(finish)return
  step(n+1)
  if(fx&&mode!=='로켓 발사')sound(n+1===total?'win':'stamp')
 }
 useEffect(()=>{
  if(!playing||finish||live)return
  const timer=setTimeout(advance,mode==='로켓 발사'&&!lite&&n===0?6000:(rocket&&delay===1050?1000:delay)*(total-n<=3?(rocket?1.5:1.62):1))
  return()=>clearTimeout(timer)
 },[n,playing,delay,fx,finish,total,mode,lite,live])
 useEffect(()=>{
  if(!rocket&&music&&playing&&!finish)audio.current=sound('count',true)
  return()=>audio.current?.pause()
 },[playing,music,finish,rocket])
 const allowed=p?availableModes(c.kind):modes
 const applied=(lite||names.length>12)&&!free?'클래식':mode
 return <section className={'pvShow '+(free?'pvBoard':applied==='클래식'?'pvClassic':'pvDay')} ref={root}>
 <div className="pvRow"><b>{live?'우리 반 대화방':p?'집계 결과 재연':'방송 연습 · 예시 응답'}</b><button onClick={()=>root.current?.requestFullscreen?.()}><Maximize/>전체 화면</button><button onClick={exit}>{p?"나가기":"방송 목록으로"}</button></div>
 <h2>{p?c.title:rocket?'미요 우주센터 · 발사 중계':'우리 반의 선택은?'}</h2>
 {hidden?<div className="pvCenter"><h1>{p.result?.decision}</h1>{c.visibility==='상위권 공개'&&p.result?.winners.map(i=><h2 key={i}>{names[i]} · {scores[i]}{unit(c.kind)}</h2>)}</div>:<>
 {!live&&<div className="pvRow">{p?<select aria-label="방송 선택" value={mode} onChange={e=>{if(track.current){track.current.pause();track.current.currentTime=0}select(e.target.value);step(0);play(false)}}>{allowed.map(v=><option key={v}>{v}</option>)}</select>:<strong>{mode}</strong>}
 <button className="pvGo" onClick={()=>{if(rocket&&rocketMusic&&total&&(finish||!playing))cue(finish||!track.current||track.current.ended);if(finish)step(0);play(finish||!playing)}}>{playing&&!finish?<Pause/>:<Play/>}{finish?'다시 보기':playing?'일시정지':'자동 개표'}</button>
 <button disabled={finish} onClick={()=>{play(false);advance()}}><SkipForward/>다음</button><b>{n} / {total}</b></div>}
 {names.length>12&&!free&&<p >모든 항목을 볼 수 있도록 막대그래프로 보여 드립니다.</p>}
  {free?<Messages items={ideas.slice(0,live?ideas.length:n)}/>:
 applied==='육상'||applied==='카트'?<RaceArena points={points} theme={applied==='카트'?'kart':'run'} photos={p?Object.fromEntries(names.map((v,i)=>[v,c.photos[i]])):{}}
 options={names} rank={rank} counts={values} n={n} total={total} colors={['#4ef','#fa8','#cae','#9f9']} last={last} finished={finish}/>:
 applied!=='로켓 발사'?null:<Suspense fallback="방송 준비 중…"><Rocket values={values} total={total} playing={playing} fx={fx} decision={p?.result?.decision}/></Suspense>}
 {!free&&applied!=='로켓 발사'&&rank.map(i=><div key={i} className="pvBar"><b>{names[i]}</b><progress value={values[i]} max={Math.max(...scores,1)}/><b>{values[i]}{unit(c.kind)}</b></div>)}
 {finish&&(!rocket||hidden)&&(!free||p?.phase==='완료')&&<h2>{p?.result?.decision||'연습을 마쳤습니다.'}</h2>}
 {!live&&<details><summary>속도와 소리</summary><select aria-label="개표 속도" value={delay} onChange={e=>speed(+e.target.value)}><option value={450}>빠르게</option><option value={1050}>보통</option><option value={2000}>천천히</option></select>
 <label className="pvCheck"><input type="checkbox" checked={rocket?rocketMusic:music} onChange={e=>rocket?setRocketMusic(e.target.checked):musicOn(e.target.checked)}/>배경음악</label><label className="pvCheck"><input type="checkbox" checked={fx} onChange={e=>effects(e.target.checked)}/>효과음</label>
 <label className="pvCheck"><input type="checkbox" checked={lite} onChange={e=>simplify(e.target.checked)}/>간소화 화면</label></details>}</>}
 </section>
}
