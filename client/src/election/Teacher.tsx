import {useState,useEffect,useRef} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Copy,Maximize,Printer,Radio,GraduationCap,Ticket,Tv,Vote} from 'lucide-react'
import Booth from './Booth'
import Broadcast from './Broadcast'
import {api,type Room,type Plan,type Ballot,type Winner} from './model'
import './election.css'
const parse=(s:string)=>s.split(/[,\n]/).map(x=>x.trim()).filter(Boolean)
const repeat=(s:string,n:number)=>Array<string>(n).fill(s.trim())
const url=location.origin+'/vote#'
const initial={title:'우리 반 임원 선거',className:'',teacherName:'',names:'',second:'',first:'회장',vice:'부회장',a:1,b:1,size:25,mode:'통합',paper:true,majority:false,abstain:true,manual:false,free:false}
const demoPledges:Record<string,string>={미요:'쉬는 시간 5분 더 즐겁게!',넵미요:'급식 인기 메뉴 건의할게요',훈수미요:'학급 규칙도 공정하게 챙겨요',왜요미요:'청소 당번 공평하게 배정!'}
function makeDemoRoom():Room{
 const names=['미요','넵미요','훈수미요','왜요미요']
 return {
  id:'demo-broadcast',
  config:{title:'[연습] 우리 반 임원 선거 · 회장·부회장',options:names,size:12,abstain:true},
  turnout:12,
  closed:true,
  totals:{'0':5,'1':4,'2':2,'3':1},
  plan:{names,roles:['회장','부회장'],majority:false,single:false,next:[],nextNames:[],mode:'통합',winners:[],history:[],paper:false,manual:false},
 }
}
type Form=typeof initial
function SealColumns({className,teacherName}:{className:string;teacherName:string}){
 const cls=(className.trim()||'우리반').replace(/\s+/g,'')
 const tname=((teacherName.trim()||'선생님').replace(/\s+/g,'')+'인')
 const cols=[
  {x:64,chars:[...cls].slice(0,7)},
  {x:44,chars:['담','임','교','사']},
  {x:24,chars:[...tname].slice(0,6)},
 ]
 return <svg className="officialSeal" viewBox="0 0 88 88" role="img" aria-label={`${className.trim()||'우리 반'} 담임교사 ${teacherName.trim()||''} 직인`.trim()}>
  <rect x="4" y="4" width="80" height="80" rx="3" fill="rgba(198,40,40,0.04)" stroke="#c62828" strokeWidth="4.4"/>
  <rect x="10" y="10" width="68" height="68" rx="1.5" fill="none" stroke="#c62828" strokeWidth="1.1" strokeOpacity="0.55"/>
  <g fill="#c62828" fontWeight="700" textAnchor="middle" dominantBaseline="central">
   {cols.map(({x,chars},ci)=>{
    const n=chars.length
    const fs=n<=3?16.5:n===4?13.5:n===5?11.2:9.4
    const top=20,bot=68
    return chars.map((ch,ri)=>{
     const y=n===1?44:top+(bot-top)*(ri/(n-1))
     return <text key={`${ci}-${ri}`} x={x} y={y} fontSize={fs}>{ch}</text>
    })
   })}
  </g>
 </svg>
}
export async function readPhotoDataUrl(file:File):Promise<string>{
 const raw=await new Promise<string>((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(String(reader.result||''))
  reader.onerror=()=>reject(new Error('이미지를 읽지 못했어요.'))
  reader.readAsDataURL(file)
 })
 try{
  const img=await new Promise<HTMLImageElement>((resolve,reject)=>{
   const el=new Image()
   el.onload=()=>resolve(el)
   el.onerror=()=>reject(new Error('img'))
   el.src=raw
  })
  const max=256,scale=Math.min(1,max/Math.max(img.width,img.height,1))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.width*scale))
  canvas.height=Math.max(1,Math.round(img.height*scale))
  const ctx=canvas.getContext('2d')
  if(!ctx)return raw
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/jpeg',0.82)
 }catch{return raw}
}
export default function Teacher({profile}:{profile?:import('./poll').Profile}){
 const [f,update]=useState({...initial,className:profile?.className||'',teacherName:profile?.teacher||'',size:profile?.size||25})
 const [screen,show]=useState('setup')
 const [resume,list]=useState<Room[]>([])
 const [error,warn]=useState('')
 const [busy,wait]=useState(false)
 const [room,load]=useState<Room>()
 const [codes,setCodes]=useState<string[]>([])
 const [pending,queue]=useState<Plan>()
 const [winner,finish]=useState<Winner[]>([])
 const [history,record]=useState<string[]>([])
 const [photos,portraits]=useState<Record<string,string>>({})
 const [pledges,pledge]=useState<Record<string,string>>({})
 const [runKey,bumpRun]=useState(0)
 const [copied,setCopied]=useState(false)
 const root=useRef<HTMLDivElement>(null)
 const copyLink=async(text:string)=>{
  try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1800)}
  catch{warn('클립보드 복사가 차단됐어요. 주소를 직접 선택해 복사해 주세요.')}
 }
 const change=(a:Partial<Form>)=>{update({...f,...a});warn('')}
 function reset(){queue(undefined);show('setup');warn('');load(undefined);setCodes([]);finish([]);record([])}
 useEffect(()=>{
 if(screen==='setup'&&!pending)api<Room[]>('/').then(list).catch(()=>warn('전자투표 기록을 불러오지 못했습니다. 종이 개표와 연습은 가능합니다.'))
 if(screen!=='lobby'||!room||room.closed)return
 let active=true
 const timer=setInterval(()=>api<Room>('/'+room.id).then(x=>{if(active){load({...x,plan:room.plan});warn('')}}).catch(()=>{if(active)warn('연결을 확인 중입니다. 투표 인원 갱신이 지연됩니다.')}),3000)
 return ()=>{active=false;clearInterval(timer)}
 },[screen,room?.id,room?.closed,pending])
 function complete(p:Plan,w:Winner[],log:string[]){
 if(p.follow){prepare({...p.follow,winners:w,history:log});return}
 if(p.next.length){
 const remaining=p.nextNames.filter(x=>!w.some(y=>y.name===x))
 const next={...p,roles:p.next,next:[],names:remaining,nextNames:[],winners:w,history:log,majority:false,single:false}
 prepare(next)
 }else{finish(w);record(log);show('done')}
 }
 function prepare(p:Plan){
 queue(p);change({names:p.names.join('\n'),majority:p.majority,mode:p.mode,paper:p.paper,manual:p.manual,free:false})
 show('setup')
 }
 async function start(){
 const names=parse(f.names)
 const second=parse(f.second)
 const first=repeat(f.first,f.a),vice=repeat(f.vice,f.b)
 const roles=pending?.roles??(f.mode==='통합'?[...first,...vice]:first)
 if(!f.title.trim()||!roles.length||roles.some(r=>!r)||(!pending&&(!f.a||f.b&&!f.vice.trim()||f.b&&f.first.trim()===f.vice.trim())))return warn('직책 이름과 인원을 확인하세요. 두 직책은 서로 달라야 합니다.')
 const invalid=(a:string[])=>new Set(a).size!==a.length||a.some(x=>x.length>24||['기권','무효'].includes(x))||a.length>100
 if(invalid(names)||names.length<roles.length||pending?.winners.some(x=>names.includes(x.name)))return warn('자리 수 이상의 후보를 입력하세요. 동명이인은 번호로 구별하고 이미 당선된 후보는 제외하세요.')
 if(!pending&&f.mode==='독립'&&f.b&&(invalid(second)||second.length<f.b||second.some(x=>names.includes(x))))return warn('독립 선거의 두 명단은 겹치지 않게 입력하고 인원을 확인하세요.')
 const p:Plan={names,roles,majority:f.majority,single:names.length===1,next:pending?.next??(f.mode==='통합'?[]:vice),nextNames:pending?.nextNames??(f.mode==='독립'?second:names),mode:f.mode,winners:pending?.winners??[],history:pending?.history??[],paper:f.paper,manual:f.manual}
 p.follow=pending?.follow
 if(p.single&&f.free){complete(p,[...p.winners,{role:roles[0],name:names[0]}],[...p.history,roles[0]+' '+names[0]+' 무투표 당선']);return}
 const config:Ballot={title:f.title.trim()+' · '+[...new Set(roles)].join('·')+(p.single?' '+names[0]+' 찬반':''),options:p.single?['찬성','반대']:names,size:f.size,abstain:f.abstain}
 if(config.title.length>80)return warn('선거 제목을 조금 줄여 주세요.')
 wait(true);warn('')
 try{
 const issued=f.paper?{id:'',codes:[]}:await api<{id:string;codes:string[]}>('',{...config,plan:p})
 bumpRun(k=>k+1);setCodes(issued.codes);load({id:issued.id,plan:p,config,turnout:0,closed:false});show(f.paper?'broadcast':'lobby')
 }catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 async function close(){
 if(!room||(!room.closed&&!confirm('지금 마감하면 더 이상 투표할 수 없습니다. 개표할까요?')))return
 wait(true)
 try{const x=await api<Room>('/'+room.id,{});load({...x,plan:room.plan});show('broadcast');warn('')}catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 function field(label:string,key:'title'|'first'|'vice'|'className'|'teacherName',placeholder?:string){
 const max=key==='title'?30:key==='className'?14:10
 return <label>{label}<input maxLength={max} placeholder={placeholder} value={f[key]} onChange={e=>change({[key]:e.target.value})}/></label>
 }
 function num(label:string,key:'a'|'b'|'size',min:number,max:number){
 return <label>{label}<input type="number" min={min} max={max} value={f[key]||''} onChange={e=>change({[key]:Math.min(max,Math.max(0,Math.floor(+e.target.value)))})}/></label>
 }
 function toggle(key:'paper'|'majority'|'abstain'|'manual'|'free',label:string){
 return <label className="toggle"><input type="checkbox" checked={f[key]} onChange={e=>change({[key]:e.target.checked})}/>{label}</label>
 }
 const names=parse(f.names)
 const link=url+'id='+room?.id
 const students=(key:'names'|'second',label:string)=><label>{label}<textarea rows={4} placeholder="한 줄에 한 명씩 입력하거나 명단을 붙여 넣으세요." value={f[key]} onChange={e=>change({[key]:e.target.value})}/></label>
 const exit=()=>{if(screen==='done'||room?.id==='demo-broadcast'||confirm('화면을 나갈까요? 종이 개표 기록과 인쇄하지 않은 투표권은 복구할 수 없어요.'))reset()}
 const startDemoBroadcast=()=>{warn('');bumpRun(k=>k+1);load(makeDemoRoom());setCodes([]);finish([]);record([]);show('broadcast')}
 const isDemo=room?.id==='demo-broadcast'
 return <div className="ev teacher" ref={root}>
 {screen!=='practice'&&<header className="noPrint"><b><Radio/> 미요 선거방송국</b>
 {screen==='setup'&&!pending?<><button onClick={startDemoBroadcast}><Tv/>개표방송 연습</button><button onClick={()=>show('practice')}><GraduationCap/>모의투표</button></>:<button onClick={exit}>처음으로</button>}
 <button aria-label="전체 화면 전환" onClick={()=>document.fullscreenElement?document.exitFullscreen():root.current?.requestFullscreen()}><Maximize/></button></header>}
 {screen==='practice'&&<Booth practice exit={()=>show('setup')}/>}
 {screen==='setup'&&<>
 <div className="intro"><div><small>학급 자치 · {pending?'다음 투표':'선거 준비'}</small><h1>{pending?pending.roles.join(' · ')+' 선거':f.title||'우리 반 임원 선거'}</h1>
 <p>{pending?'후보를 확인하고 새 투표를 시작하세요.':'한 장의 투표용지에서 시작하는 우리 반의 선택'}</p></div><img src="/miyo.png" alt="미요"/></div>
 <form onSubmit={e=>{e.preventDefault();void start()}}>
 <div className="cols"><div className="evcard">
 <h2>선출 방식</h2>{field('선거 이름','title')}
 {!pending&&<div className="roles two">{field('학급 (당선증·직인용)','className','예: 3학년 2반')}{field('담임 교사 이름','teacherName','예: 홍길동')}</div>}
 {!pending&&<><div className="segment">{['통합','순차','독립'].map(m=><button type="button" aria-pressed={f.mode===m} key={m} onClick={()=>change({mode:m})}>{m} 선거</button>)}</div>
 <p>{{통합:'한 사람에게 한 표씩 투표해 득표순으로 직책을 정합니다.',순차:'첫 선거 당선자를 제외하고 다음 후보를 다시 정합니다.',독립:'직책별로 다른 후보를 등록하고 따로 투표합니다.'}[f.mode]}</p>
 <div className="roles">{field('첫 직책','first')}{num('인원','a',1,10)}{field('다음 직책','vice')}{num('인원 · 없으면 0','b',0,10)}</div></>}
 {students('names',pending?'이번 투표 후보':f.mode==='통합'?'후보 명단':f.first+' 후보')}
 {!pending&&profile?.roster.length&&!f.names?<button type="button" onClick={()=>change({names:profile.roster.join('\n')})}>학급 명단 불러오기</button>:null}
 {!pending&&f.mode==='독립'&&f.b>0&&students('second',f.vice+' 후보')}
 {names.length>0&&<details><summary>후보 사진과 공약 · 방송용</summary>{[...new Set(names)].map(name=><div key={name}><label>{name}<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(file)void readPhotoDataUrl(file).then(src=>portraits(prev=>({...prev,[name]:src}))).catch(()=>warn('후보 사진을 불러오지 못했어요.'))}}/></label><input placeholder="한 줄 공약" maxLength={60} value={pledges[name]||''} onChange={e=>pledge({...pledges,[name]:e.target.value})}/></div>)}</details>}
 </div>
 <div className="evcard"><h2>투표와 개표</h2>
 <div className="segment"><button type="button" aria-pressed={f.paper} onClick={()=>change({paper:true})}><Vote/>종이 투표</button><button type="button" aria-pressed={!f.paper} onClick={()=>change({paper:false})}><Ticket/>전자투표</button></div>
 {num(f.paper?'개표할 투표용지 수':'발급할 일회용 투표권 수','size',1,200)}
 <p>{f.paper?'개표할 때 한 표씩 눌러 집계합니다.':'인쇄할 때 화면 공유를 끄세요. 투표권은 한 장씩 무작위로 나눠 주세요. 투표와 조회는 발급 후 24시간 동안 가능합니다.'}</p>
 {toggle('abstain','기권 허용')}{names.length===1?toggle('free','단독 출마 시 무투표 당선 (해제 시 찬반투표)'):toggle('majority','첫 당선자는 유효표 과반 필요')}
 {toggle('manual','동점 시 교사가 결정 (기본은 결선투표)')}
 <p>기권과 무효는 유효표에서 제외합니다. 다음 직책은 남은 후보의 득표순으로 정합니다.</p>
 <button className="primary wide" disabled={busy}>{busy?'준비 중…':names.length===1&&f.free?'무투표 당선 확정':f.paper?'개표방송 준비':'투표권 발급 및 투표 시작'}</button>
 <details><summary>학생용 모의투표 접속</summary><QRCodeSVG value={url+'demo'} size={144} marginSize={4}/><p>{url}demo</p><button type="button" onClick={()=>void copyLink(url+'demo')}><Copy/>{copied?'복사됨':'모의투표 주소 복사'}</button></details>
 </div></div></form>
 {!pending&&resume.length>0&&<div className="evcard"><h2>최근 전자투표</h2>{resume.map(r=><button key={r.id} onClick={()=>{load(r);setCodes([]);change({title:r.config.title.split(' · ')[0],size:r.config.size,abstain:r.config.abstain});show('lobby')}}>{r.config.title} · {r.turnout}표 · {r.closed?'다시 보기':'이어가기'}</button>)}</div>}</>}
 {screen==='lobby'&&room&&<div className="evcard center"><h1>{room.config.title}</h1>
 <QRCodeSVG value={link} size={180} marginSize={4}/><p>공용 접속 코드 · 투표권의 번호를 입력하세요.</p>
 <button type="button" onClick={()=>void copyLink(link)}><Copy/>{copied?'주소 복사됨':'공용 접속 주소 복사'}</button>
 <h1>{room.turnout} / {room.config.size}명 · {Math.floor(room.turnout*100/room.config.size)}%</h1><progress value={room.turnout} max={room.config.size}/>
 <p>투표권은 발급 직후 이 화면에서만 인쇄할 수 있어요.</p>
 {codes.length>0&&<button onClick={()=>{if(confirm('화면 공유를 끄셨나요? 인쇄 미리보기에 모든 투표권이 표시됩니다.'))window.print()}}><Printer/>투표권 인쇄</button>}
 <button className="primary" disabled={busy||!room.turnout} onClick={close}>{room.closed?'개표 다시 보기':'마감하고 개표하기'}</button>
 <div className="tickets">{codes.map(c=><article key={c}><QRCodeSVG marginSize={4} size={110} value={link+'&code='+c}/><div>{room.config.title}<br/>일회용 투표권<br/><b>{c.match(/.{4}/g)?.join(' ')}</b></div></article>)}</div></div>}
 {screen==='broadcast'&&room&&<Broadcast key={(room.id||'paper')+'-'+runKey} room={room} photos={isDemo?{}:photos} pledges={isDemo?demoPledges:pledges} complete={complete} prepare={prepare}/>}
 {screen==='done'&&<div className="evcard center final"><img className="mascot" src="/gatmiyo.png" alt="축하하는 미요"/><small>{isDemo?'연습용 리허설 · 실제 선거에 반영되지 않습니다':f.title}</small><h1>당선을 축하합니다!</h1>
 {winner.map(x=><h2 key={x.name}>{x.role}　{x.name}</h2>)}<p>{isDemo?'리허설이 끝났습니다. 음량·화면·당선증 인쇄를 확인한 뒤 실제 선거를 시작해 보세요.':'우리 반을 위해 용기를 내 준 모든 후보에게 박수를 보냅니다.'}</p>
 <button onClick={()=>window.print()}><Printer/>결과표와 당선증 인쇄</button>{isDemo&&<button onClick={startDemoBroadcast}><Tv/>개표방송 다시 연습</button>}
 <div className="results"><h2>선거 결과표</h2>{history.map((x,i)=><p key={i}>{x}</p>)}</div>
 {winner.map(w=><article className="certificate" key={w.name}><h1>당 선 증</h1><h2>{w.name}</h2><p>위 학생은 {f.title}에서<br/>{w.role}에 당선되었음을 증명합니다.</p><p>{new Date().toLocaleDateString('ko-KR')}</p><div className="certSign"><strong>{[f.className.trim()||'우리 반','담임교사',f.teacherName.trim()].filter(Boolean).join(' ')}</strong><SealColumns className={f.className} teacherName={f.teacherName}/></div></article>)}</div>}
 {error&&screen!=='practice'&&<p role="alert">{error}</p>}
 </div>
}
