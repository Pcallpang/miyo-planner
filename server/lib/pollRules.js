import {randomUUID,randomInt,createHash} from 'node:crypto'
export function check(ok,message='입력한 내용을 확인해 주세요.'){
 if(!ok)throw Object.assign(new Error(message),{poll:true})
}
const int=(v,l,h)=>Number.isInteger(v)&&v>=l&&v<=h
const text=(v,n=80)=>typeof v==='string'&&v.trim()&&v.length<=n
const names=a=>Array.isArray(a)&&a.length<=200&&a.every(v=>text(v)&&v===v.trim())&&new Set(a).size===a.length
export const digest=v=>createHash('sha256').update(v).digest('hex')
export function create(config,owner){
 const c=config
 check(c&&['인물 선정','찬반 투표','선택 투표','복수 선택','순위 투표','자유 의견'].includes(c.kind)&&text(c.title))
 check(['간편 참여','개인 투표권','학급 명단','종이투표'].includes(c.method)&&['무기명','참여만 확인','기명'].includes(c.identity))
 check(['전체 공개','상위권 공개','결과만 공개','교사만 확인'].includes(c.visibility))
 check(['className','term','start','end'].every(k=>c[k]===undefined||typeof c[k]==='string'&&c[k].length<=100))
 check(!c.mode||['육상','카트','로켓 발사','의견 게시판','클래식'].includes(c.mode))
 check(int(c.size,1,200)&&int(c.quorum,0,100)&&int(c.seats,1,50)&&int(c.limit,1,500)&&int(c.entries,1,5))
 check(names(c.roster)&&names(c.options)&&c.options.length<=50&&Array.isArray(c.photos)&&c.photos.length<=50&&c.photos.every(p=>!p||typeof p==='string'&&/^data:image\/(jpeg|webp|png);base64,[a-z0-9+/=]+$/i.test(p))&&JSON.stringify(c).length<3800000,'선택지 이름과 사진 용량을 확인하세요.')
 check(c.identity==='무기명'||(c.method==='학급 명단'||c.method==='종이투표')&&c.roster.length===c.size,'참여자 확인에는 명단이 필요합니다.')
 check(c.method!=='학급 명단'||c.identity==='무기명'||c.roster.length===c.size)
 check(!c.noSelf||c.kind==='인물 선정'&&c.identity!=='무기명'&&c.options.every(v=>c.roster.includes(v)),'자기 투표 제한은 명단과 후보 이름이 정확히 일치해야 합니다.')
 check(!c.suggest||['선택 투표','복수 선택','인물 선정'].includes(c.kind)&&c.method!=='종이투표')
 check(c.kind==='자유 의견'||c.suggest||c.options.length>=2,'선택지를 두 개 이상 적어 주세요.')
 check(c.kind!=='찬반 투표'||c.options.join(' / ')==='찬성 / 반대'&&['과반수','3분의 2 이상','만장일치'].includes(c.rule))
 if(c.kind==='인물 선정')check(c.suggest||c.seats<=c.options.length,'뽑을 인원보다 후보가 적어요.')
 if(c.kind==='복수 선택')check(int(c.max,1,c.suggest?50:c.options.length)&&int(c.min,1,c.max),'선택 가능한 개수를 확인하세요.')
 if(c.kind==='순위 투표')check(Array.isArray(c.points)&&int(c.points.length,1,c.options.length)&&c.points.every((v,i)=>int(v,1,100)&&(!i||v<c.points[i-1])),'순위 점수는 높은 순서로 적어 주세요.')
 check((!c.start||Number.isFinite(Date.parse(c.start)))&&(!c.end||Date.parse(c.end)>Math.max(Date.now(),Date.parse(c.start)||0)),'마감 시각은 투표 시작 이후로 지정하세요.')
 check(typeof c.live==='boolean'&&typeof c.abstain==='boolean'&&typeof c.likes==='boolean')
 const id=randomUUID()
 const tickets=['개인 투표권','학급 명단'].includes(c.method)?Array.from({length:c.size},()=>randomUUID()):[]
 return {id,owner,created:Date.now(),c:c.identity==='무기명'?{...c,roster:[]}:c,tickets,used:{},named:{},count:0,invalid:0,skip:0,totals:c.options.map(()=>0),ideas:[],proposals:[],collecting:!!c.suggest,closed:false,trash:false}
}
export function phase(p){
 if(p.trash)return '휴지통'
 if(p.closed||Date.parse(p.c.end)<=Date.now())return '완료'
 if(Date.parse(p.c.start)>Date.now())return '예정'
 return p.collecting?'후보 접수':'진행 중'
}
function insertRandom(a,v){a.splice(randomInt(a.length+1),0,v)}
export function credential(p,key,paper=false){
 check(typeof key==='string'&&/^[0-9a-f-]{36}$/.test(key),'투표권을 확인해 주세요.')
 const index=p.tickets.indexOf(key)
 check(paper?p.c.method==='종이투표':p.c.method==='간편 참여'||index!==-1,'개인 투표권으로 접속하세요.')
 return digest(key)
}
export function submit(p,key,a,paperIndex){
 const c=p.c,paper=paperIndex!==undefined,k=credential(p,key,paper)
 const idx=paper?paperIndex:p.tickets.indexOf(key)
 const person=c.identity==='무기명'?'':c.roster[idx]
 check(c.identity==='무기명'||person&&int(idx,0,c.size-1))
 check(phase(p)==='진행 중'&&p.count<c.size&&!p.used[k]&&(!person||!Object.values(p.used).includes(person)),'이미 참여했거나 마감된 투표입니다.')
 if(a==='기권'){check(c.abstain);p.skip++}
 else if(a==='무효'){check(paper);p.invalid++}
 else if(c.kind==='자유 의견'){
  check(Array.isArray(a)&&int(a.length,1,c.entries)&&a.every(v=>text(v,c.limit)),'의견 수와 글자 수를 확인하세요.')
  const alias='미요 '+randomUUID().slice(0,5)
  a.forEach(body=>p.ideas.push({body,id:randomUUID(),alias,author:k,approved:false,hearts:{}}))
 }else if(c.kind==='별점 평가'){
  check(Array.isArray(a)&&a.length===c.options.length&&a.every(r=>Array.isArray(r)&&r.length===c.criteria.length&&r.every(s=>int(s,1,c.scale))),'모든 평가 항목에 점수를 주세요.')
  const weight=c.criteria.reduce((n,x)=>n+x.weight,0)
  a.forEach((r,i)=>p.totals[i]+=r.reduce((n,v,j)=>n+v*c.criteria[j].weight,0)/weight)
 }else{
  const rank=c.kind==='순위 투표',multi=c.kind==='복수 선택'
  check(Array.isArray(a)&&new Set(a).size===a.length&&a.every(i=>int(i,0,c.options.length-1)&&(!c.noSelf||c.options[i]!==person)))
  check(rank?a.length===c.points.length:multi?int(a.length,c.min,c.max):a.length===1,'선택 개수를 확인하세요.')
  a.forEach((i,j)=>p.totals[i]+=rank?c.points[j]:1)
 }
 p.count++;p.used[k]=person||true
 if(c.identity==='기명')p.named[idx]=a
}
export function results(p){
 const {c,count,skip,invalid}=p,valid=count-skip-invalid
 const enough=count*100>=c.size*c.quorum
 const scores=p.totals.map(v=>c.kind==='별점 평가'?+(v/(valid||1)).toFixed(2):v)
 const order=scores.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a])
 const seats=c.kind==='인물 선정'?c.seats:1
 const cutoff=scores[order[seats-1]],tie=cutoff>0&&cutoff===scores[order[seats]]
 let winners=[],decision=''
 if(!enough)decision='최소 참여율 미달'
 else if(!valid)decision='유효 응답 없음'
 else if(c.kind==='자유 의견')decision='의견 수집 완료'
 else if(c.kind==='찬반 투표'){
  const pass=c.rule==='과반수'?scores[0]*2>valid:c.rule==='만장일치'?scores[0]===valid:scores[0]*3>=valid*2
  decision=pass?'가결':'부결'; winners=[pass?0:1]
 }else if(c.kind==='별점 평가')decision='평가 완료'
 else if(tie)decision='동점 · 재투표 필요'
 else if(!cutoff)decision='득표한 후보 부족'
 else{winners=order.slice(0,seats);decision=winners.map(i=>c.options[i]).join(' · ')+' 선정'}
 return {valid,scores,order,winners,decision,enough}
}
export function board(p){
 return p.ideas.filter(v=>v.approved).sort((a,b)=>(a.published||0)-(b.published||0)).map(v=>({body:v.body,id:v.id,alias:v.alias,approved:true,likes:Object.keys(v.hearts).length}))
}
export function publicResult(p){
 const c=p.c
 if(c.visibility==='교사만 확인'||!(phase(p)==='완료'||c.live&&c.visibility==='전체 공개'))return null
 const r=results(p),full=c.visibility==='전체 공개'
 return {decision:phase(p)==='완료'?r.decision:'중간 집계',rows:(full?r.order:c.visibility==='상위권 공개'?r.winners:[]).map(i=>[c.options[i],r.scores[i]])}
}
export function student(p,key){
 const k=credential(p,key),{kind,title,options,photos,identity,min,max,points,criteria,scale,limit,entries,abstain,shuffle,likes}=p.c
 const self=p.c.noSelf?options.indexOf(p.c.roster[p.tickets.indexOf(key)]):-1
 const voted=!!p.used[k]
 return {kind,title,identity,phase:phase(p),voted,proposed:!!p.proposed?.[k],result:publicResult(p),
 ...phase(p)==='진행 중'&&!voted?{options,photos,min,max,points,criteria,scale,limit,entries,abstain,shuffle,self}:{},
 privateBoard:p.c.visibility==='교사만 확인',
 own:kind==='자유 의견'?p.ideas.filter(v=>v.author===k).map(({body,id,approved,hidden})=>({body,id,approved,hidden,mine:true,likes:0})):[],
 ideas:p.c.visibility==='교사만 확인'?[]:board(p),likes:likes&&voted}
}
