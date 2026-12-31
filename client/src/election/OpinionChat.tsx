import {useEffect,useRef,useState} from 'react'
import {Heart,Send} from 'lucide-react'
import type {Idea,Student,Answer} from './poll'

export function Messages({items,like,busy}:{items:Idea[];like?:(id:string)=>void;busy?:boolean}){
 const log=useRef<HTMLDivElement>(null)
 const last=items.at(-1)
 useEffect(()=>{const el=log.current;if(el)el.scrollTop=el.scrollHeight},[last?.id,items.length])
 const best=Math.max(2,...items.map(v=>v.likes))
 return <div className="pvMessages" role="log" aria-label="우리 반 의견" ref={log}>
 {!items.length&&<div className="pvEmpty">선생님이 승인한 의견이 여기에 나타나요.</div>}
 {items.map(v=><div className={'pvBubble'+(v.mine?' own':'')} key={v.id}>
 {!v.mine&&<img src="/miyo.png" alt=""/>}
 <div><small>{v.mine?'나':v.alias||'익명 미요'}{!v.approved&&(v.hidden?' · 공개 보류':' · 승인 대기 중')}{v.likes===best?' · 공감 많은 의견':''}</small>
 <div>{v.body}</div>
 {v.approved&&(like?<button disabled={busy} onClick={()=>like(v.id)}><Heart/>{v.likes}</button>:v.likes>0&&<small>공감 {v.likes}</small>)}</div></div>)}
 </div>
}
export default function OpinionChat({c,busy,send,like}:{c:Student;busy:boolean;send:(a:Answer)=>void;like?:(id:string)=>void}){
 const [draft,set]=useState([''])
 const mine=c.own||[],rows=c.ideas||[],texts=draft.map(v=>v.trim()).filter(Boolean)
 const items=[...rows.map(v=>({...v,mine:mine.some(x=>x.id===v.id)})),...mine.filter(x=>!rows.some(v=>v.id===x.id))]
 return <section className="pvChat">
 <Messages items={items} busy={busy} like={c.likes&&c.phase==='진행 중'?like:undefined}/>
 {c.phase==='완료'?<p>의견 접수가 끝났습니다.</p>:c.voted?<p>참여를 마쳤습니다.</p>:<>
 <p>{c.privateBoard?'선생님만 확인합니다.':'선생님이 승인하면 공개돼요.'} 이름이나 연락처는 적지 마세요.</p>
 {draft.map((value,i)=><textarea key={i} rows={2} aria-label="의견" maxLength={c.limit} value={value} disabled={busy} onChange={e=>set(draft.map((v,j)=>i===j?e.target.value:v))} placeholder="우리 반에 전할 의견을 적어 주세요."/>)}
 <div className="pvRow">{draft.length<c.entries&&<button onClick={()=>set([...draft,''])}>의견 추가</button>}
 {c.abstain&&<button disabled={busy} onClick={()=>send('기권')}>기권</button>}
 <button className="pvSend" disabled={busy||!texts.length} onClick={()=>send(texts)}><Send/>전송</button></div>
 <small>한 번만 전송할 수 있어요. 최대 {c.entries}개 · 각 {c.limit}자</small></>}
 </section>
}
