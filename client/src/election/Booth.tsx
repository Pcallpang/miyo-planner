import {useEffect,useRef,useState} from 'react'
import {Check,Volume2,VolumeX} from 'lucide-react'
import {api,sound,type Ballot} from './model'
import './election.css'
const demo:Ballot={title:'미요 마을 대표 선거',options:['미요','넵미요','훈수미요'],size:1,abstain:true}
export default function Booth({practice=false,exit}:{practice?:boolean;exit?:()=>void}){
 const [params,setParams]=useState(()=>new URLSearchParams(location.hash.slice(1)))
 const mock=practice||params.has('demo')
 const [code,setCode]=useState(params.get('code')||'')
 const [ballot,setBallot]=useState<Ballot|null>(null)
 const [choice,select]=useState<number>()
 const [stage,set]=useState('entry')
 const [error,warn]=useState('')
 const [busy,wait]=useState(false)
 const [muted,mute]=useState(false)
 const [receipt,setReceipt]=useState(()=>crypto.randomUUID())
 const [offset,move]=useState(0)
 const start=useRef(0)
 const dragging=useRef(false)
 const box=useRef<HTMLDivElement>(null)
 const timer=useRef<number|undefined>(undefined)
 const missingId=!mock&&!params.get('id')
 useEffect(()=>{
  if(practice)return
  const sync=()=>{
   const next=new URLSearchParams(location.hash.slice(1))
   setParams(next);setCode(next.get('code')||'');setBallot(null);select(undefined);set('entry');warn('');move(0);setReceipt(crypto.randomUUID())
  }
  window.addEventListener('hashchange',sync)
  return ()=>{clearTimeout(timer.current);window.removeEventListener('hashchange',sync)}
 },[practice])
 useEffect(()=>()=>clearTimeout(timer.current),[])
 function play(n:string){if(!muted)sound(n)}
 async function send(cast=false){
 if(busy)return
 wait(true);warn('')
 try{
 const ticket={id:params.get('id'),code:code.replace(/\s|-/g,'').toUpperCase()}
 if(!cast){
 const data=mock?demo:await api<Ballot>('/ticket',ticket)
 setBallot(data);play('stamp');set('booth')
 }else{
 if(!mock)await api('/ticket',{...ticket,receipt,choice})
 select(undefined);setCode('');setBallot(null);play('drop');set('drop')
 if(!practice)history.replaceState(null,'',mock?'/vote#demo':'/vote')
 timer.current=window.setTimeout(()=>{move(0);set('done')},850)
 }
 }catch(e){move(0);warn((e as Error).message);if(cast)set('retry')}
 finally{wait(false)}
 }
 const fold=stage==='fold'||stage==='retry'||stage==='drop'
 return <section className="ev booth">
 {stage==='booth'&&ballot&&<><div className="curtain"/><div className="curtain right"/></>}
 <header><b>{mock?'모의투표 · 연습용':'미요 전자투표소'}</b><button aria-label="소리 켜기 또는 끄기" onClick={()=>mute(!muted)}>{muted?<VolumeX/>:<Volume2/>}</button>{exit&&<button onClick={exit}>연습 종료</button>}</header>
 <main>
 {stage==='entry'&&<div className="evcard center">
 <img className="mascot" src="/miyo.png" alt="미요 선거관리위원"/>
 <small>학급 선거관리위원회</small><h1>투표소에 오신 걸 환영해요</h1>
 <p>{mock?'연습한 표는 실제 선거에 들어가지 않아요.':missingId?'선생님이 화면에 띄운 공용 QR코드나 투표권 QR코드로 접속해 주세요.':'투표권 한 장으로 한 번만 투표할 수 있어요.'}</p>
 {!mock&&!missingId&&<label>일회용 투표번호<input autoComplete="off" spellCheck={false} maxLength={19} placeholder="투표권에 적힌 16자리" value={code} onChange={e=>setCode(e.target.value)}/></label>}
 <button className="primary" disabled={busy||missingId} onClick={()=>send()}>{busy?'확인 중…':'투표용지 받기'}</button></div>}
 {stage==='booth'&&ballot&&<>
 <p>한 명을 골라 도장을 찍어 주세요.</p>
 <article className="paper"><small>{ballot.title}</small><h1>투 표 용 지</h1>
 <div className="line"><span>기호</span><span>후보자 / 선택</span><span>기표란</span></div>
 {[...ballot.options,...ballot.abstain?['기권']:[]].map((name,i)=>{
 const k=i===ballot.options.length?-1:i
 return <button className="line" key={i} aria-pressed={choice===k} onClick={()=>{select(k);play('stamp');if(!muted)navigator.vibrate?.(35)}}>
 <span>{k<0?'—':i+1}</span><strong>{name}</strong><span>{choice===k&&<i className="seal" aria-label="기표함"/>}</span></button>})}
 <footer>학급 선거관리위원회 <b>확인</b></footer></article>
 <p>다른 칸을 누르면 선택을 바꿀 수 있어요.</p>
 <button className="primary" disabled={choice===undefined} onClick={()=>{play('fold');set('fold')}}>기표 확인 · 용지 접기</button></>}
 {fold&&<><h1>투표함에 넣어 주세요</h1><p>한 번 넣은 표는 바꿀 수 없어요.</p>
 <div className="deposit">
 <div className={'slip '+(stage==='drop'?'fall':'')} style={{top:offset}} onPointerDown={e=>{if(busy)return;dragging.current=true;start.current=e.clientY;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}}} onPointerMove={e=>{if(dragging.current)move(Math.max(0,Math.min(145,e.clientY-start.current)))}} onPointerCancel={()=>{dragging.current=false;move(0)}} onPointerUp={e=>{if(!dragging.current)return;dragging.current=false;const dragged=e.clientY-start.current>=45;const reached=box.current?e.clientY>=box.current.getBoundingClientRect().top-30:false;if(stage!=='drop'&&dragged&&reached){void send(true)}else{move(0)}}}>투표용지</div>
 <div ref={box} className="box">투 표 함</div></div>
 {stage!=='drop'&&<><p>접은 용지를 아래로 끌거나 버튼을 누르세요.</p>
 <button className="primary" disabled={busy} onClick={()=>send(true)}>{busy?'접수 확인 중…':stage==='retry'?'접수 다시 확인':'투표함에 넣기'}</button>
 {!busy&&stage==='fold'&&<button onClick={()=>set('booth')}>다시 펼치기</button>}</>}</>}
 {stage==='done'&&<div className="evcard center"><img className="mascot" src="/nep-miyo.png" alt="미요"/><b className="badge"><Check/>{mock?'연습 완료':'투표 완료'}</b><h1>소중한 한 표, 고마워요!</h1><p>{mock?'실제 투표에는 반영되지 않았어요.':'여러분의 선택이 우리 반을 만듭니다.'}</p>{mock&&<button onClick={()=>set('entry')}>다시 연습</button>}</div>}
 {error&&<p role="alert">{error}</p>}
 </main></section>
}
