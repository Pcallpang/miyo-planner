import {useState,useEffect,useRef,type CSSProperties} from 'react'
import {BarChart3,Footprints,Gauge,Volume2,VolumeX,Undo2} from 'lucide-react'
import {decide,shuffle,sound,type Plan,type Room,type Winner} from './model'
import type {RaceTheme} from './Race3DStage'
import RaceArena from './RaceArena'
type Props={room:Room;photos:Record<string,string>;pledges:Record<string,string>;complete:(p:Plan,w:Winner[],history:string[])=>void;prepare:(p:Plan)=>void}
const colors=['#37d8ef','#ffad49','#b79bff','#79ebb2','#ff89ab']
export default function Broadcast({room,photos,pledges,complete,prepare}:Props){
 const {config:c,plan:p}=room
 const [deck]=useState(()=>shuffle(room.totals||{}))
 const [votes,cast]=useState<number[]>([])
 const [auto,play]=useState(false)
 const [delay,speed]=useState(1400)
 const [stage,set]=useState(-1)
 const [muted,mute]=useState(false)
 const [picked,pick]=useState<string[]>([])
 const [reveal,announce]=useState(false)
 const [showMode,setShowMode]=useState<RaceTheme|'classic'>('run')
 const [paperTotal,setPaperTotal]=useState(c.size)
 const music=useRef<HTMLAudioElement|null>(null)
 const total=p.paper?paperTotal:deck.length,n=votes.length,left=Math.max(0,total-n)
 const count=(k:number)=>votes.filter(v=>v===k).length
 const counts=c.options.map((_,i)=>count(i))
 const valid=counts.reduce((a,b)=>a+b,0)
 const rank=counts.map((_,i)=>i).sort((a,b)=>counts[b]-counts[a])
 const top=rank[0],second=rank[1],gap=counts[top]-counts[second]
 const last=votes[n-1]
 const result=decide(p,counts)
 const w=[...p.winners,...result.winners]
 const roles=p.roles.slice(result.winners.length)
 const names=p.names.filter(x=>!result.winners.some(y=>y.name===x))
 const log=[...p.history,c.title+'　'+c.options.map((x,i)=>x+' '+counts[i]+'표').join(' · ')+' · 기권 '+count(-1)+' · 무효 '+count(-2)+' · 총 '+n+'표']
 const manual=p.manual&&result.kind==='tie'
 const ready=!left&&(!result.reason||manual&&picked.length===Math.min(roles.length,result.tied.length)&&roles.length<=result.tied.length)
 const winners=[...w,...picked.map((name,i)=>({role:roles[i],name}))]
 const title=(i:number)=>p.single?p.names[0]+' · '+c.options[i]:c.options[i]
 function track(name:string,loop=false){
 music.current?.pause()
 if(!muted)music.current=sound(name,loop)
 }
 useEffect(()=>()=>music.current?.pause(),[])
 useEffect(()=>{
 if(stage<=0)return
 const t=setTimeout(()=>{set(stage-1);if(stage===1&&!p.paper)play(true)},950)
 return ()=>clearTimeout(t)
 },[stage])
 useEffect(()=>{
 if(auto&&left>0){
 const t=setTimeout(()=>cast([...votes,deck[n]]),left===1?Math.max(2400,delay):delay)
 return ()=>clearTimeout(t)
 }
 },[auto,votes,delay,deck,left,n])
 useEffect(()=>{
 if(stage!==0)return
 if(!left){music.current?.pause();play(false)}
 else if(left<=5&&!muted){const a=sound('pulse');return ()=>a.pause()}
 },[left,stage,muted])
 function add(i:number){if(left){cast([...votes,i]);if(!muted)sound('stamp')}}
 const ticker=!n?'첫 번째 표를 기다립니다':!valid?'아직 유효표가 없습니다':!gap?'초접전　공동 선두 '+counts[top]+'표':last===top&&gap===1&&n>1?'속보　'+title(top)+' 1표 차 단독 선두':title(top)+' 선두　2위와 '+gap+'표 차이'
 function onward(){
 if(ready){track('win');announce(true);return}
 const chosen=manual?picked.map((name,i)=>({name,role:roles[i]})):[]
 const remaining=roles.slice(chosen.length)
 const contenders=manual?names.filter(x=>!picked.includes(x)):result.tied.length?result.tied:names
 const seats=remaining.slice(0,contenders.length)
 const rest=remaining.slice(seats.length)
 const follow=rest.length?{...p,names:names.filter(x=>!contenders.includes(x)&&!picked.includes(x)),roles:rest,majority:false}:p.follow
 prepare({...p,roles:seats,names:contenders,follow,majority:p.majority&&!result.winners.length,winners:[...w,...chosen],history:log})
 }
 if(reveal)return <section className="studio celebrate center">
 <div className="stageGrid" aria-hidden="true"/>
 <button className="muteFloat" aria-label="방송 소리 전환" onClick={()=>{if(!muted)music.current?.pause();mute(!muted)}}>{muted?<VolumeX/>:<Volume2/>}</button>
 {Array.from({length:60},(_,i)=><i key={i} style={{left:(i*37%100)+'%',background:colors[i%5],animationDelay:(i%11)*.23+'s'}}/>)}
 {showMode==='classic'||p.single||winners.length===p.winners.length?<div className="hero3d"><div className="halo3d" aria-hidden="true"/><img src="/gatmiyo.png" alt="미요"/></div>:<div style={{width:'100%'}}><RaceArena theme={showMode} options={c.options} counts={counts} rank={rank} colors={colors} photos={photos} n={n} total={total} last={last} finished champions={winners.slice(p.winners.length).map(x=>x.name)}/></div>}<small>{c.title}</small><h1>당선을 축하합니다!</h1>
 {winners.slice(p.winners.length).map(x=><h2 key={x.name}>{x.role}　{x.name}</h2>)}
 <button onClick={()=>complete(p,winners,log)}>{p.next.length||p.follow?'다음 선거 준비':'결과표와 당선증'}</button></section>
 const lastLabel=n>0?(last===-1?'기권':last===-2?'무효':c.options[last]):''
 const lastColor=n>0&&last>=0?colors[last%5]:'#94a3b8'
 return <section className="studio">
 <div className="stageGrid" aria-hidden="true"/>
 <header><b className="live">생방송</b><h2>{c.title}</h2>
 <div className="modeTabs" role="group" aria-label="개표 연출 선택">
  <button type="button" aria-pressed={showMode==='run'} onClick={()=>setShowMode('run')}><Footprints/>달리기</button>
  <button type="button" aria-pressed={showMode==='kart'} onClick={()=>setShowMode('kart')}><Gauge/>카트라이더</button>
  <button type="button" aria-pressed={showMode==='classic'} onClick={()=>setShowMode('classic')}><BarChart3/>클래식</button>
 </div>
 <button aria-label="방송 소리 전환" onClick={()=>{if(!muted)music.current?.pause();else if(stage>=0&&left)music.current=sound('count',true);mute(!muted)}}>{muted?<VolumeX/>:<Volume2/>}</button></header>
 {stage!==0?<div className="countdown center"><img src="/hunsu-miyo.png" alt="미요 앵커"/><small>미요 선거방송 · 후보 소개</small>
 <div className="countStage3d">{stage>0&&<div className="ring3d" aria-hidden="true"/>}<h1 key={stage} className={stage>0?'countPop3d':''}>{stage===-1?'우리 반의 선택은?':stage}</h1></div>
 <div className="candidates">{p.names.map((x,i)=><article key={x}>{photos[x]&&<img src={photos[x]} alt=""/>}<b>기호 {i+1}　{x}</b><p>{pledges[x]}</p></article>)}</div>
 {stage===-1&&<button className="primary" onClick={()=>{set(3);track('count',true)}}>개표 시작 · 총 {total}표</button>}</div>:<>
 <div className="stats"><strong>개표율 {total?Math.floor(n*100/total):0}%</strong><progress max={Math.max(1,total)} value={n}/><b>{n} / {total}표</b></div>
 {showMode!=='classic'&&<RaceArena theme={showMode} options={c.options} counts={counts} rank={rank} colors={colors} photos={photos} n={n} total={total} last={last} finished={!left} streak={n>1&&last===votes[n-2]?2:1}/>}
 {n>0&&<div className="ballotStage3d" aria-live="polite"><div key={n} className="ballotCard3d" style={{'--accent':lastColor} as CSSProperties}><div className="ballotFace front"><span>제 {n}표 개표</span><strong>{lastLabel}</strong></div><div className="ballotFace back">투표용지</div></div></div>}
 <div className="board" style={{height:counts.length*86}}>
 {c.options.map((name,i)=>{
 const lead=counts[i]>0&&counts[i]===counts[top]
 const hit=n>0&&last===i
 return <article key={i} className={(lead?'isLead ':'')+(hit?'isHit':'')} style={{transform:'translateY('+rank.indexOf(i)*86+'px)'}}>
 <b style={{color:colors[i%5]}}>{i+1}</b>{photos[name]&&<img src={photos[name]} alt=""/>}
 <strong>{name}</strong><div className="bar"><div className="barFill" style={{width:(valid?counts[i]/valid*100:0)+'%',background:colors[i%5],'--bar-color':colors[i%5]} as CSSProperties}><img alt="" src={['/miyo.png','/nep-miyo.png','/waeyo-miyo.png','/hunsu-miyo.png'][i%4]}/></div></div>
 <b key={counts[i]} className="score">{counts[i]}표</b><span>{valid?(100*counts[i]/valid).toFixed(1):'0.0'}%</span>
 </article>})}</div>
 <div className="ticker"><img src="/hunsu-miyo.png" alt="미요 앵커"/><b>{ticker}</b><span>{left?'남은 표 '+left+'장':'개표 종료'}</span></div>
 <p>유효 {valid}표　기권 {count(-1)}표　무효 {count(-2)}표 {n>0&&'　방금 개표 · '+(last===-1?'기권':last===-2?'무효':c.options[last])}</p>
 {p.paper?<div className="paperControls">{left>0&&<>{c.options.map((x,i)=><button key={x} onClick={()=>add(i)}>{i+1} {x}</button>)}{c.abstain&&<button onClick={()=>add(-1)}>기권</button>}<button onClick={()=>add(-2)}>무효</button></>}
 <button disabled={!n} onClick={()=>{cast(votes.slice(0,-1));pick([]);if(paperTotal<c.size)setPaperTotal(c.size)}}><Undo2/>한 표 취소</button>
 {left>0&&n>0&&<button onClick={()=>{if(confirm(`지금까지 개표한 ${n}표로 마감할까요?`))setPaperTotal(n)}}>여기서 개표 마감</button>}</div>:left>0&&<><button onClick={()=>play(!auto)}>{auto?'일시정지':'자동 개표'}</button><button disabled={auto} onClick={()=>add(deck[n])}>한 표 공개</button><select aria-label="개표 속도" value={delay} onChange={e=>speed(+e.target.value)}><option value={2400}>천천히</option><option value={1400}>보통</option><option value={550}>빠르게</option></select></>}
 {!left&&<div className="resolution"><h2>{result.reason||'모든 표를 확인했습니다.'}</h2>
 {manual&&<><p>직책 순서대로 선택하세요. {roles.join(' → ')}</p>{result.tied.map(x=><button key={x} aria-pressed={picked.includes(x)} onClick={()=>pick(picked.includes(x)?picked.filter(y=>y!==x):[...picked,x].slice(0,roles.length))}>{picked.includes(x)?roles[picked.indexOf(x)]+' ':''}{x}</button>)}</>}
 <button className="primary" disabled={manual&&picked.length!==Math.min(roles.length,result.tied.length)} onClick={onward}>{ready?'당선자 발표':manual?'남은 직책 투표':result.tied.length?'결선투표 준비':'재선거 준비'}</button></div>}
 </>}
 </section>
}
