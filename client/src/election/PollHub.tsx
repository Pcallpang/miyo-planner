import {useState,useEffect} from 'react'
import {Users,ThumbsUp,ListChecks,MessagesSquare,ArrowLeft,Plus,Settings2,History,MonitorPlay} from 'lucide-react'
import {useData} from '../context/DataContext'
import Teacher from './Teacher'
import PollForm,{Num} from './PollForm'
import PollRoom from './PollRoom'
import PollShow from './PollShow'
import {kinds,defaults,templates,initialProfile,split,request,clean,type Poll,type Summary} from './poll'
import './poll.css'

const icons=[Users,ListChecks,ThumbsUp,MessagesSquare]
const hint=['임원 선거 · 인물 선정','단일 · 복수 · 순위','찬성 또는 반대','교사 승인 후 대화방에 공개']
const groups=['인물 선거','선택 투표','찬반 투표','자유 의견']
export default function PollHub(){
 const {data,update}=useData()
 const rooms=[...new Set(Object.values(data.timetable||{}).flat().map(v=>v.room).filter(Boolean))]
 const profile=data.pollProfile||{...initialProfile,className:rooms.length===1?rooms[0]:''}
 const [screen,go]=useState('home'),[previous,back]=useState('home')
 const [error,warn]=useState(''),[busy,wait]=useState(false),[list,load]=useState<Summary[]>([])
 const [c,set]=useState(()=>defaults(2,profile)),[room,open]=useState<Poll>(),[filter,search]=useState(''),[trash,bin]=useState(false)
 const [group,edit]=useState(profile),[roster,text]=useState(profile.roster.join('\n'))
 function nav(name:string){warn('');go(name)}
 function begin(i:number,title='',options:string[]=[]){
  if(!i){nav('legacy');return}
  const v=defaults(i,profile)
  set({...v,title,options:options.length?options:v.options})
  nav('form')
 }
 function copy(p:Poll){
  if(!kinds.includes(p.c.kind)){warn('종료된 유형은 기록만 확인할 수 있습니다.');return}
  const fresh=defaults(kinds.indexOf(p.c.kind),profile)
  set({...p.c,start:'',end:'',calendar:false,term:fresh.term,className:profile.className,teacher:profile.teacher,size:profile.size,roster:profile.roster})
  nav('form')
 }
 useEffect(()=>{
  if(screen!=='home'&&screen!=='archive')return
  let valid=true
  const sync=()=>request<Summary[]>('').then(rows=>{if(valid)load(rows)}).catch(()=>{if(valid)warn('지난 투표를 불러오지 못했습니다. 연결 상태를 확인하세요.')})
  void sync();const timer=setInterval(sync,15000)
  return()=>{valid=false;clearInterval(timer)}
 },[screen])
 async function run(fn:()=>Promise<void>){
  if(busy)return
  wait(true);warn('')
  try{await fn()}catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 function create(){
  void run(async()=>{
   const p=await request<Poll>('',clean(c))
   update(prev=>({pollDraft:null,pollProfile:{...profile,className:c.className,size:profile.roster.length?profile.size:p.c.size,roster:c.roster},
   ...c.start&&c.calendar?{todos:[{id:crypto.randomUUID(),category:'업무' as const,done:false,createdAt:new Date().toISOString(),dueDate:c.start.slice(0,10),text:'투표 시작 · '+c.start.slice(11,16)+' '+p.c.title},...prev.todos]}:{}}))
   open(p);nav('room')
  })
 }
 function view(id:string,duplicate=false){
  void run(async()=>{const p=await request<Poll>(id);if(duplicate)copy(p);else{open(p);nav('room')}})
 }
 const rows=(items:Summary[])=>items.map(v=><div className="pvItem" key={v.id}>
 <button className="pvItemTitle" onClick={()=>view(v.id)}><span>{v.title}</span><small>{v.class} {v.term}　{v.kind} · {v.phase}　{v.count}명 참여</small></button>
 <button onClick={()=>view(v.id,v.phase==='완료')}>{v.phase==='완료'?'다시 사용':v.phase==='휴지통'?'열기':'진행 화면'}</button></div>)
 const recent=list.filter(v=>v.phase==='완료'),active=list.filter(v=>!['완료','휴지통'].includes(v.phase))
 const home=()=>nav('home')
 function practice(){back(screen);nav('practice')}
 return <div className="pv pvHub">
 {screen!=='home'&&screen!=='practice'&&<div className="pvRow pvTop"><button className="pvLink" onClick={()=>{if(screen==='form')update({pollDraft:c});nav('home')}}><ArrowLeft/>학급 투표소</button>{screen==='form'&&<small>목록으로 돌아가면 임시 저장됩니다.</small>}</div>}
 {screen==='home'&&<>
 <header className="pvHero"><div><b className="pvTag">미요 학급 투표소</b><h1>오늘은 무엇을 투표할까요?</h1>
 <div className="pvRow"><button className="pvGo" onClick={()=>begin(2)}><Plus/>새 투표 만들기</button><button onClick={()=>{set(defaults(2,profile));practice()}}><MonitorPlay/>방송 연습</button></div></div>
 <img src="/miyo.png" alt=""/></header>
 <div className="pvRow pvTop"><button className="pvLink" onClick={()=>{edit(profile);text(profile.roster.join('\n'));nav('profile')}}><Settings2/>{profile.className||'우리 반'} · {profile.size}명</button><button className="pvLink" onClick={()=>nav('archive')}><History/>지난 투표</button></div>
 {data.pollDraft&&kinds.includes(data.pollDraft.kind)&&<button className="pvDraft" onClick={()=>{set(data.pollDraft!);nav('form')}}>이어서 작성　{data.pollDraft.title||data.pollDraft.kind}</button>}
 {active.length>0&&<section><h2>진행 중 · 예정</h2>{rows(active)}</section>}
 <div className="pvGrid">{groups.map((s,i)=>{const Icon=icons[i];return <button key={s} onClick={()=>i===0?nav("people"):begin([0,2,1,3][i])}><span><Icon/></span><div><strong>{s}</strong><small>{hint[i]}</small></div></button>})}</div>
 <div className="pvRow pvMiddle"><button className="pvLink" onClick={()=>nav('templates')}>양식으로 시작</button></div>
 {recent.length>0&&<section><h2>최근 투표</h2>{rows(recent.slice(0,3))}</section>}
 </>}
 {screen==='people'&&<><h2>누구를 뽑을까요?</h2><div className="pvGrid"><button onClick={()=>begin(0)}>임원 선거 · 회장과 부회장</button><button onClick={()=>begin(4)}>인물 선정 · 모둠장과 대표</button></div></>}
 {screen==='templates' &&<><h2>어떤 양식으로 시작할까요?</h2><div className="pvGrid">{templates.map(([name,i,a])=><button key={name} onClick={()=>begin(i,name,a)}>{name}</button>)}</div></>}
 {screen==='profile'&&<section className="pvCard pvNarrow"><h2>우리 반 정보</h2><p>한 번 저장하면 다음 투표와 임원 선거에서 다시 씁니다.</p>
 <label>학급<input list="pvClasses" value={group.className} onChange={e=>edit({...group,className:e.target.value})}/></label>
 <datalist id="pvClasses">{rooms.map(r=><option key={r}>{r}</option>)}</datalist>
 <label>담임 교사<input value={group.teacher} onChange={e=>edit({...group,teacher:e.target.value})}/></label>
 <label>학생 명단 · 선택 사항<textarea rows={7} placeholder="한 줄에 한 명씩 붙여 넣으세요. 동명이인은 번호를 함께 적어 주세요." value={roster} onChange={e=>{text(e.target.value);edit({...group,size:split(e.target.value).length||group.size})}}/></label>
 <Num title="학급 인원" n={group.size} set={size=>edit({...group,size})}/>
 <button className="pvGo" onClick={()=>{const a=split(roster);if(!group.size||group.size>200||a.length>200||new Set(a).size!==a.length)return warn('인원과 중복 이름을 확인하세요.');update({pollProfile:{...group,roster:a}});home()}}>저장하기</button></section>}
 {screen==='archive'&&<article className="pvCard"><div className="pvRow"><h2>{trash?'휴지통':'투표 기록'}</h2><button onClick={()=>bin(!trash)}>{trash?'전체 목록':'휴지통'}</button></div><input value={filter} placeholder="학년도, 학기, 학급, 제목 검색" onChange={e=>search(e.target.value)}/>
 {rows(list.filter(v=>(v.phase==='휴지통')===trash&&[v.title,v.class,v.term,v.kind].join(' ').includes(filter)))}
 {!trash&&<button onClick={()=>nav('legacy')}>임원 선거 기록 열기</button>}</article>}
 {screen==='legacy'&&<Teacher profile={profile}/>}
 {screen==='form'&&<PollForm key={c.kind} c={c} set={set} busy={busy} start={create} save={()=>{update({pollDraft:c});home()}} practice={practice}/>} 
 {screen==='room'&&room&&<PollRoom initial={room} home={home} copy={copy}/>}
 {screen==='practice'&&<PollShow config={c} exit={()=>nav(previous)}/>}
 {error&&<p role="alert">{error}</p>}
 </div>
}
