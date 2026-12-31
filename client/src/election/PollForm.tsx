import OpinionChat from './OpinionChat'
import {useState} from 'react'
import {ImagePlus,Plus,X,Eye,ArrowRight} from 'lucide-react'
import {clean,split,availableModes,broadcastMode,defaults,kinds,type Config} from './poll'
import {readPhotoDataUrl} from './Teacher'
import {Ballot} from './PollBooth'

export function Field({title,value,set,choices}:{title:string;value:string;set:(s:string)=>void;choices:string[]}){
 return <label>{title}<select value={value} onChange={e=>set(e.target.value)}>{choices.map(s=><option key={s}>{s}</option>)}</select></label>
}
export function Num({title,n,set,max=200,min=1}:{title:string;n:number;set:(s:number)=>void;max?:number;min?:number}){
 return <label>{title}<input type="number" min={min} max={max} value={n||''} onChange={e=>set(+e.target.value)}/></label>
}
export default function PollForm({c,set,start,save,practice,busy}:{c:Config;set:(v:Config)=>void;start:()=>void;save:()=>void;practice:()=>void;busy:boolean}){
 const change=(v:Partial<Config>)=>set({...c,...v})
 const [preview,show]=useState(false),[message,tell]=useState(''),[batch,paste]=useState(''),[roster,list]=useState(c.roster.join('\n'))
 const [points,score]=useState(c.points.join(', ')),[uploading,upload]=useState(false)
 const free=c.kind==='자유 의견',person=c.kind==='인물 선정',yes=c.kind==='찬반 투표'
 const toggle=(k:keyof Config,label:string)=><label className="pvCheck"><input type="checkbox" checked={!!c[k]} onChange={e=>change({[k]:e.target.checked})}/>{label}</label>
 const named=c.method==='학급 명단'||c.identity!=='무기명'
 const draft=clean(c)
 function updateOption(i:number,v:string){change({options:c.options.map((o,j)=>i===j?v:o)})}
 async function photo(file:File,i:number){
  upload(true);tell('')
  try{
   const photos=[...c.photos];photos[i]=await readPhotoDataUrl(file)
   change({photos})
  }catch{tell('사진을 읽지 못했어요. 다른 사진을 선택하세요.')}finally{upload(false)}
 }
 if(preview)return <article className="pvCard pvNarrow"><button onClick={()=>show(false)}>편집으로 돌아가기</button>
 <p>학생 화면 미리보기 · 실제로 제출되지 않습니다.</p><h2>{draft.title||c.kind}</h2>
 {free?<OpinionChat c={{...draft,privateBoard:draft.visibility==='교사만 확인'}} busy={false} send={()=>show(false)}/>:<Ballot c={draft} send={()=>show(false)}/>}</article>
 return <article className="pvCard pvNarrow">
 <div className="pvRow"><select aria-label="투표 유형 변경" value={person||yes||free?c.kind:"선택 투표"} onChange={e=>{
   const target=kinds.indexOf(e.target.value)
   const next=defaults(target,{className:c.className,teacher:c.teacher,roster:c.roster,size:c.size})
   const preserve=![1,3].includes(target)&&!yes&&!free
   set({...next,title:c.title,options:preserve?c.options:next.options,photos:preserve?c.photos:[],term:c.term,start:c.start,end:c.end,calendar:c.calendar})
 }}>{[kinds[4],kinds[2],kinds[1],kinds[3]].map(v=><option value={v} key={v}>{v==='인물 선정'?'인물 선거 · 인물 선정':v}</option>)}</select><button className="pvLink" disabled={busy} onClick={save}>임시 저장</button></div>
 {!person&&!yes&&!free&&<Field title="선택 방식" choices={['단일 선택','복수 선택','순위 투표']} value={c.kind==='선택 투표'?'단일 선택':c.kind} set={v=>change({kind:v==='단일 선택'?'선택 투표':v,suggest:v==='순위 투표'?false:c.suggest})}/>}
 {free&&<p>선생님이 승인한 의견만 대화방에 공개됩니다.</p>}
 <label className="pvQuestion">무엇을 물어볼까요?<input autoFocus maxLength={80} value={c.title} placeholder={yes?'예) 금요일에 자율 독서 시간을 가질까요?':free?'예) 우리 반에 바라는 점은?':'예) 체험학습은 어디로 갈까요?'} onChange={e=>change({title:e.target.value})}/></label>
 {!free&&!yes&&<fieldset disabled={uploading}><legend>{person?'후보':'선택지'}</legend>
 {c.options.map((v,i)=><div className="pvOption" key={i}><b>{i+1}</b><input aria-label={'선택지 '+(i+1)} maxLength={80} placeholder={person?'후보 이름':'항목 입력'} value={v} onPaste={e=>{
 const rows=split(e.clipboardData.getData('text'))
 if(rows.length>1){e.preventDefault();const options=c.options.slice();rows.forEach((s,j)=>options[i+j]=s);change({options:options.slice(0,50)})}
 }} onChange={e=>updateOption(i,e.target.value)}/>
 <label className="pvIcon" title="사진 추가">{c.photos[i]?<img src={c.photos[i]} alt="사진 변경"/>:<ImagePlus/>}<input type="file" aria-label={'사진 '+(i+1)} accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void photo(f,i)}}/></label>
 <button aria-label={'선택지 '+(i+1)+' 삭제'} onClick={()=>change({options:c.options.filter((_,j)=>j!==i),photos:c.options.map((_,j)=>c.photos[j]||'').filter((_,j)=>j!==i)})}><X/></button></div>)}
 <div className="pvRow"><button disabled={c.options.length>=50} onClick={()=>change({options:[...c.options,'']})}><Plus/>항목 추가</button>{!!c.roster.length&&<button onClick={()=>change({options:c.roster.slice(0,50),photos:[]})}>명단으로 채우기</button>}
 <button className="pvLink" onClick={()=>paste(batch?'':' ')}>여러 줄 붙여넣기</button></div>
 {batch&&<><textarea aria-label="선택지 붙여넣기" value={batch} onChange={e=>paste(e.target.value)}/><button onClick={()=>{change({options:split(batch).slice(0,50),photos:[]});paste('')}}>적용</button></>}
 </fieldset>}
 {message&&<p role="alert">{message}</p>}
 {yes&&<Field title="찬성 기준" choices={['과반수','3분의 2 이상','만장일치']} value={c.rule} set={rule=>change({rule})}/>}
 {person&&<Num title="뽑을 인원" n={c.seats} max={50} set={seats=>change({seats})}/>}
 {c.kind==='복수 선택'&&<div className="pvCols"><Num title="최소 선택" n={c.min} max={50} set={min=>change({min})}/><Num title="최대 선택" n={c.max} max={50} set={max=>change({max})}/></div>}
 {c.kind==='복수 선택'&&<small>정확히 같은 개수를 고르게 하려면 최소와 최대를 같게 정하세요.</small>}
 {c.kind==='순위 투표'&&<label>1위부터 줄 점수 · 쉼표로 구분<input value={points} onChange={e=>{score(e.target.value);change({points:split(e.target.value).map(Number)})}}/></label>}
 {free&&<div className="pvCols"><Num title="글자 수 제한" max={500} n={c.limit} set={limit=>change({limit})}/><Num title="한 사람당 의견 수" max={5} n={c.entries} set={entries=>change({entries})}/></div>}

 <div className="pvCols">
 <Field title="참여 방법" choices={['간편 참여','개인 투표권','학급 명단','종이투표']} value={c.method} set={method=>change({method,identity:method==='학급 명단'?'참여만 확인':'무기명',noSelf:false,suggest:method==='종이투표'?false:c.suggest})}/>
 <Field title="이름 기록" choices={['무기명','참여만 확인','기명']} value={c.identity} set={identity=>change({identity,method:identity!=='무기명'&&c.method!=='종이투표'?'학급 명단':c.method,noSelf:identity!=='무기명'&&c.noSelf})}/></div>
 {named?<label>학급 명단 · 한 줄에 한 명<textarea rows={4} value={roster} onChange={e=>{list(e.target.value);change({roster:split(e.target.value)})}}/></label>:<Num title={c.method==='간편 참여'?'참여 정원':'투표 인원'} n={c.size} set={size=>change({size})}/>}
 <p>{c.method==='간편 참여'?'공용 QR로 바로 참여합니다. 다른 기기에서 다시 참여할 수 있어 중요한 투표는 개인 투표권을 권합니다.':c.method==='종이투표'?'종이에 받은 응답을 한 장씩 입력합니다.':c.identity==='무기명'?'투표권은 섞어서 한 장씩 나눠 주세요.':'이름이 적힌 투표권을 본인에게만 나눠 주세요.'}</p>
 <details><summary>추가 설정 · 예약과 투표 규칙</summary>
 <div className="pvCols"><label>학급<input value={c.className} onChange={e=>change({className:e.target.value})}/></label><label>학기<input value={c.term} onChange={e=>change({term:e.target.value})}/></label>
 <label>시작 시각<input type="datetime-local" value={c.start} onChange={e=>change({start:e.target.value})}/></label><label>마감 시각<input type="datetime-local" value={c.end} onChange={e=>change({end:e.target.value})}/></label></div>
 {c.start&&toggle('calendar','플래너에 시작일 할 일 추가')}
 <Num title="최소 참여율(%) · 비워 두면 제한 없음" n={c.quorum} min={0} max={100} set={quorum=>change({quorum})}/>
 {toggle('abstain','기권 허용')}{!free&&!yes&&toggle('shuffle','학생마다 선택지 순서 섞기')}
 {person&&c.identity!=='무기명'&&toggle('noSelf','본인 선택 금지')}
 {['인물 선정','선택 투표','복수 선택'].includes(c.kind)&&c.method!=='종이투표'&&toggle('suggest','학생 제안을 먼저 받고 승인한 뒤 시작')}
 {free&&toggle('likes','승인한 의견에 공감 허용')}
 </details>
 <details><summary>개표방송과 공개 범위 · {c.visibility}</summary>
 <Field title="결과 공개" value={c.visibility} choices={free?['전체 공개','교사만 확인']:['전체 공개','상위권 공개','결과만 공개','교사만 확인']} set={visibility=>change({visibility,live:false})}/>
 {c.visibility==='전체 공개'&&!free&&toggle('live','진행 중 집계도 학생에게 공개')}
 <Field title="추천 방송" value={broadcastMode(c)} choices={availableModes(c.kind)} set={mode=>change({mode})}/>
 <button onClick={practice}>방송 연습</button></details>
 <div className="pvRow pvActions"><button onClick={()=>show(true)} disabled={!free&&!draft.options.length}><Eye/>학생 화면</button>
 <button className="pvGo" disabled={busy||uploading} onClick={start}>{c.start?'투표 예약':c.suggest?'제안 받기':'투표 시작'}<ArrowRight/></button></div>
 </article>
}
