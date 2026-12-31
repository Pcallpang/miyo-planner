import OpinionChat from './OpinionChat'
import {useState,useEffect,useRef} from 'react'
import {Check,CheckCircle2} from 'lucide-react'
import {request,unit,type Student,type Answer} from './poll'
import './poll.css'

export function Ballot({c,send,paper=false,busy=false}:{c:Student;send:(a:Answer)=>void;paper?:boolean;busy?:boolean}){
 const [order]=useState(()=>{
  const ids=c.options.map((_,i)=>i)
  if(c.shuffle&&!paper)for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  return ids
 })
 const [selected,set]=useState<number[]>([]),[texts,write]=useState(['']),[stars,rate]=useState(()=>c.options.map(()=>c.criteria.map(()=>0)))
 const [review,confirm]=useState<Answer>()
 const multi=c.kind==='복수 선택',rank=c.kind==='순위 투표',free=c.kind==='자유 의견',rating=c.kind==='별점 평가'
 const max=multi?c.max:rank?c.points.length:1,min=multi?c.min:max
 const valid=free?texts.some(t=>t.trim()):rating?stars.every(row=>row.every(Boolean)):selected.length>=min
 function toggle(i:number){set(selected.includes(i)?selected.filter(v=>v!==i):max===1?[i]:selected.length<max?[...selected,i]:selected)}
 const guide=free?'공개 전 선생님이 확인합니다. 이름이나 연락처는 적지 마세요.':rating?'모든 항목에 점수를 주세요.':rank?'선호하는 순서대로 '+max+'개를 누르세요.':min===max?max+'개를 선택하세요.':min+'~'+max+'개를 선택하세요.'
 if(review!==undefined)return <div><h3>이대로 제출할까요?</h3><p className="pvReview">{typeof review==='string'?review:review.map((v,i)=>Array.isArray(v)?c.options[i]+' · '+v.join(' / ')+'점':typeof v==='number'?(rank?(i+1)+'위 ':'')+c.options[v]:v).join('\n')}</p><div className="pvRow"><button disabled={busy} onClick={()=>confirm(undefined)}>수정</button><button className="pvGo" disabled={busy} onClick={()=>send(review)}>제출하기</button></div></div>
 return <><p>{guide}</p>
 {free?<>{texts.map((v,i)=><textarea key={i} aria-label="의견" placeholder="우리 반에 전하고 싶은 의견" maxLength={c.limit} value={v} onChange={e=>write(texts.map((t,j)=>j===i?e.target.value:t))}/>)}{texts.length<c.entries&&<button onClick={()=>write([...texts,''])}>의견 추가</button>}</>:order.map(i=>rating?
 <section key={i}><h3>{c.options[i]}</h3>{c.photos[i]&&<img className="pvPicture" src={c.photos[i]} alt=""/>}{c.criteria.map((a,j)=><div key={j}><p>{a.name}</p><div className="pvRow">{Array.from({length:c.scale},(_,k)=><button key={k} aria-label={c.options[i]+' '+a.name+' '+(k+1)+'점'} aria-pressed={stars[i][j]===k+1} onClick={()=>rate(stars.map((row,l)=>l!==i?row:row.map((v,b)=>b===j?k+1:v)))}>{k+1}</button>)}</div></div>)}</section>:
 <button key={i} className="pvChoice" aria-pressed={selected.includes(i)} disabled={i===c.self||max>1&&selected.length>=max&&!selected.includes(i)} onClick={()=>toggle(i)}>
 <span>{selected.includes(i)?rank?(selected.indexOf(i)+1)+'위':<Check/>:''}</span>{c.photos[i]&&<img src={c.photos[i]} alt=""/>}{c.options[i]}{i===c.self?' (본인)':''}</button>)}
 <div className="pvRow pvActions">{c.abstain&&<button onClick={()=>confirm('기권')}>기권</button>}{paper&&<button onClick={()=>confirm('무효')}>무효</button>}
 <button className="pvGo" disabled={!valid||busy} onClick={()=>{const a=free?texts.map(t=>t.trim()).filter(Boolean):rating?stars:selected;paper?send(a):confirm(a)}}>{paper?'한 장 입력':rank||multi?selected.length+' / '+max+'개 · 확인':'내용 확인'}</button></div></>
}

export default function PollBooth(){
 const [,id,ticket]=location.hash.slice(1).split('/')
 const [key]=useState(()=>{
  if(ticket)return ticket
  const name='poll-participant:'+id
  try{const k=localStorage.getItem(name)||crypto.randomUUID();localStorage.setItem(name,k);return k}catch{return ''}
 })
 const [c,load]=useState<Student>(),[error,warn]=useState(''),[busy,wait]=useState(false),[suggestion,propose]=useState('')
 const lock=useRef(false)
 async function sync(action?:string,answer?:unknown){
  if(lock.current)return
  lock.current=true
  if(action)wait(true)
  try{
   if(!key)throw Error('브라우저의 사이트 저장을 허용해 주세요.')
   load(await request<Student>('join/'+id,{key,action,answer}));warn('')
  }catch(e){warn((e as Error).message)}finally{lock.current=false;wait(false)}
 }
 useEffect(()=>{void sync();const timer=setInterval(()=>{if(!document.hidden&&(c?.kind==='자유 의견'||c?.phase!=='완료'&&(c?.phase!=='진행 중'||c.voted)))void sync()},3000);return()=>clearInterval(timer)},[c?.phase,c?.voted,c?.kind])
 return <main className="pv pvStudent"><article className="pvCard"><b className="pvTag">미요 학급 투표소</b>
 {c?<><h1>{c.title}</h1><p>{c.identity==='기명'?'기명 투표 · 선생님이 이름과 응답을 함께 확인합니다.':c.identity==='참여만 확인'?'선생님은 참여 여부만 확인합니다.':'무기명 투표'}</p>
 {c.phase==='예정'?<h3>시작을 기다리고 있어요.</h3>:c.phase==='후보 접수'?c.proposed?<p>제안이 접수됐습니다.</p>:<><input placeholder="후보 또는 아이디어 한 가지" maxLength={80} value={suggestion} onChange={e=>propose(e.target.value)}/><button disabled={busy||!suggestion.trim()} onClick={()=>sync('suggest',suggestion)}>제안하기</button></>:c.kind==='자유 의견'?<OpinionChat c={c} busy={busy} send={a=>sync('vote',a)} like={id=>sync('like',id)}/>:c.phase==='완료'?<h3>투표가 마감됐습니다.</h3>:c.voted?<h3><CheckCircle2/> 참여해 주셔서 고마워요.</h3>:<Ballot c={c} busy={busy} send={a=>sync('vote',a)}/>}
 {c.result&&<section><h3>{c.result.decision}</h3>{c.result.rows.map(([name,n])=><p key={name}>{name}　{n}{unit(c.kind)}</p>)}</section>}
</>:!error&&'투표를 불러오는 중입니다.'}
 {error&&<div role="alert">{error} <button onClick={()=>sync()}>다시 확인</button></div>}</article></main>
}
