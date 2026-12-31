import {useState,useEffect,useRef} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Printer,Maximize,Copy,MonitorPlay} from 'lucide-react'
import {request,url,unit,dateText,answerText,type Poll,type Answer} from './poll'
import {Ballot} from './PollBooth'
import PollShow from './PollShow'

export default function PollRoom({initial,home,copy}:{initial:Poll;home:()=>void;copy:(p:Poll)=>void}){
 const [p,load]=useState(initial),[busy,wait]=useState(false),[error,warn]=useState(''),[show,broadcast]=useState(''),[project,present]=useState(false)
 const [end,extend]=useState(''),[selected,choose]=useState<string[]>([]),[index,pick]=useState(-1),[print,doc]=useState(''),[note,setNote]=useState('')
 const [confirmClose,askClose]=useState(false)
 const root=useRef<HTMLDivElement>(null),seq=useRef(0)
 const {id,c,count,phase,result}=p,finished=phase==='완료',paper=c.method==='종이투표',quick=c.method==='간편 참여'
 const link=url(id),publicView=project||!!show
 const ideas=p.ideas.filter(v=>v.approved)
 useEffect(()=>{
  if(finished||phase==='휴지통'||busy||show&&c.kind!=='자유 의견')return
  const timer=setInterval(async()=>{
   if(document.hidden)return
   const n=++seq.current
   try{
    const next=await request<Poll>(id)
    if(seq.current===n){load(next);warn('')}
   }catch{warn('참여 현황을 갱신하고 있어요. 연결 상태를 확인하세요.')}
  },4500)
  return()=>{clearInterval(timer);seq.current++}
 },[id,finished,phase,busy,show])
 async function act(action:string,value?:unknown){
  if(busy)return
  ++seq.current;wait(true);warn('')
  try{
   const v=await request<Poll>(id,{action,value,index});load(v);pick(-1)
   if(action==='trash'||action==='restore')home()
  }catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 function projectNow(){
  present(true);void root.current?.requestFullscreen?.().catch(()=>{})
 }
 function back(){present(false);if(document.fullscreenElement)void document.exitFullscreen()}
 function printPage(s:string){doc(s);setTimeout(()=>window.print(),160)}
 const response=(a:Answer)=>void act('paper',a)
 const tickets=<div className="pvTickets">{p.tickets.map((key,i)=><article key={key}><b>{c.identity==='무기명'?'투표권 '+(i+1):c.roster[i]}</b><QRCodeSVG value={url(id,key)} size={126} marginSize={3}/><small>{c.title}</small></article>)}</div>
 const qr=<div className="pvQR">{quick&&<QRCodeSVG size={260} value={link} marginSize={3}/>}<h2>{count}명 참여 <small>/ {c.size}명</small></h2><progress value={count} max={c.size}/><p>{phase==='예정'?dateText(c.start)+' 시작':finished?'투표 마감':phase==='후보 접수'?'후보를 제안해 주세요.':quick?'카메라로 QR 코드를 비춰 주세요.':paper?'종이투표':'나눠 받은 투표권으로 참여하세요.'}</p></div>
 const summary=result&&<section><h2>{result.decision}</h2><p>참여 {count}명 · 유효 {result.valid}명 · 기권 {p.skip}명 · 무효 {p.invalid}명</p>
 {result.order.map(i=><div className="pvBar" key={i}><b>{c.options[i]}</b><progress value={result.scores[i]} max={Math.max(...result.scores,1)}/><strong>{result.scores[i]}{unit(c.kind)}</strong></div>)}
 {ideas.map(v=><p key={v.id}>{v.body}{c.likes?' · 공감 '+v.likes:''}</p>)}</section>
 if(phase==='휴지통')return <article className="pvCard"><h2>{c.title}</h2><button onClick={()=>act('restore')}>투표 복구</button>{error}</article>
 return <div ref={root} className={'pvRoom'+(project?' pvProject':'')}>
 {show?<PollShow config={c} poll={show==='real'?p:undefined} exit={()=>broadcast('')}/>:project?<div className="pvCenter"><h1>{c.title}</h1>{qr}<button onClick={back}>관리 화면으로</button></div>:
 <div className="pvCard"><div className="pvRow"><b className="pvTag">{phase} · {c.kind}</b><button onClick={()=>copy(p)}>복제하기</button></div>
 <h1>{c.title}</h1><p>{c.method} · {c.identity} · {c.visibility} {c.end?' · '+dateText(c.end)+' 마감':''}</p>
 {!finished&&<>
 {!paper&&qr}
 {paper&&<h3>{count} / {c.size}장 입력</h3>}
 <div className="pvRow">
 {!paper&&<button className="pvGo" onClick={projectNow}><Maximize/>참여 화면 띄우기</button>}
 {quick&&<button onClick={async()=>{try{await navigator.clipboard.writeText(link);warn('참여 주소를 복사했습니다.')}catch{warn(link)}}}><Copy/>주소 복사</button>}
 {!quick&&!paper&&<button onClick={()=>printPage('투표권')}><Printer/>개인 투표권 인쇄</button>}
 {phase==='진행 중'&&<button className={paper||count===c.size?'pvGo':''} disabled={busy} onClick={()=>askClose(true)}>투표 마감</button>}
 </div>
 {phase==='진행 중'&&confirmClose&&<section className="pvConfirm"><h3>{count}명이 참여했습니다. 마감할까요?</h3>
 <p>{count*100<c.size*c.quorum?'최소 참여율을 충족하지 못했습니다. ':''}마감한 뒤에는 추가 응답을 받을 수 없습니다.</p>
 <div className="pvRow"><button onClick={()=>askClose(false)}>더 기다리기</button><button className="pvGo" disabled={busy} onClick={()=>act('close')}>마감 확정</button></div></section>}
 {phase==='후보 접수'&&<section><h2>학생 제안 · {p.proposals.length}건</h2><p>투표지에 넣을 제안만 선택해 주세요.</p>
 {[...new Set(p.proposals)].map(v=><label className="pvCheck" key={v}><input type="checkbox" checked={selected.includes(v)} onChange={e=>choose(e.target.checked?[...selected,v]:selected.filter(x=>x!==v))}/>{v}</label>)}
 <button disabled={busy} onClick={()=>act('start',selected)}>선택한 제안으로 투표 시작</button></section>}
 {paper&&phase==='진행 중'&&count<c.size&&<section>{c.identity!=='무기명'&&<label>참여자<select value={index} onChange={e=>pick(+e.target.value)}><option value={-1}>이름 선택</option>{c.roster.map((v,i)=><option key={v} disabled={p.participants.includes(v)} value={i}>{v}</option>)}</select></label>}
 {(index>=0||c.identity==='무기명')&&<Ballot key={count+'-'+index} paper c={{...c,self:c.noSelf?c.options.indexOf(c.roster[index]):-1}} send={response} busy={busy}/>}</section>}
 {c.live&&<details><summary>중간 집계</summary>{summary}</details>}
 <details><summary>마감 시간 변경</summary><input type="datetime-local" value={end} onChange={e=>extend(e.target.value)}/><button disabled={!end||busy} onClick={()=>act('extend',new Date(end).toISOString())}>마감 연장</button></details>
 </>}
 {finished&&<>
 <div className="pvRow">{c.visibility!=='교사만 확인'&&<button className="pvGo" onClick={()=>broadcast('real')}><MonitorPlay/>개표방송 시작</button>}<button onClick={()=>copy(p)}>다시 투표</button></div>
 <details><summary>교사용 결과와 상세 통계</summary>{summary}
 {result?.decision.includes('동점')&&<button onClick={()=>{
   const boundary=result.scores[result.order[(c.kind==='인물 선정'?c.seats:1)-1]]
   const tied=result.order.filter(i=>result.scores[i]===boundary)
   copy({...p,c:{...c,title:(c.title.slice(0,70)+' · 재투표'),options:tied.map(i=>c.options[i]),photos:tied.map(i=>c.photos[i]),seats:Math.max(1,c.seats-result.scores.filter(v=>v>boundary).length),suggest:false}})
 }}>동점 항목만 다시 투표</button>}</details>
 </>}
 {c.identity!=='무기명'&&<details><summary>참여 현황 · 교사용</summary>{c.roster.map((v,i)=><p key={v}>{v}　{p.participants.includes(v)?'참여':'미참여'} {p.named[i]&&answerText(p.named[i],c)}</p>)}</details>}
 {c.kind==='자유 의견'&&!finished&&c.visibility==='전체 공개'&&<button onClick={()=>broadcast('real')}>승인된 대화방 띄우기</button>}
 {p.ideas.length>0&&<details><summary>의견 검토 · 승인 {ideas.length} / {p.ideas.length}</summary>{p.ideas.map(v=><div key={v.id} className="pvRow"><p>{v.body}</p><button disabled={busy} onClick={()=>act('approve',v.id)}>{v.approved?'숨기기':'승인'}</button></div>)}</details>}
 <details><summary>인쇄 및 내보내기</summary><div className="pvRow">
 {quick&&<button onClick={()=>printPage('투표 안내문')}>안내문</button>}
 {!!p.tickets.length&&<button onClick={()=>printPage('투표권')}>투표권</button>}
 {paper&&<button onClick={()=>printPage('투표용지')}>투표용지</button>}
 {finished&&<><button onClick={()=>printPage('결과 보고서')}>결과 보고서</button><a href={'/api/polls/'+id+'/export.xlsx'} download>엑셀 저장</a></>}
 </div>{finished&&<><textarea placeholder="학급회의록에 덧붙일 의결 사항" value={note} onChange={e=>setNote(e.target.value)}/><button onClick={()=>printPage('학급회의록')}>학급회의록 인쇄</button></>}</details>
 <div className="pvRow pvTop"><button onClick={()=>broadcast('demo')}>방송 연습</button><button className="pvLink" onClick={()=>{if(confirm('휴지통으로 옮기면 투표 참여가 중지됩니다. 이동할까요?'))void act('trash')}}>휴지통으로</button></div>
 </div>}
 {!publicView&&error&&<p role="alert">{error}</p>}
 {print&&!publicView&&<div className="pvPrint"><h2>{c.className} {print}</h2><h1>{c.title}</h1><p>{c.term}　{dateText(c.start)} ~ {dateText(c.end)}</p>
 {print==='투표권'?tickets:print==='투표 안내문'?qr:print==='투표용지'?<><p>{c.kind}</p>{c.options.map(x=><p key={x}>[　] {x}</p>)}</>:summary}
 {print==='학급회의록'&&<p>의결 사항　{note}</p>}</div>}
 </div>
}
