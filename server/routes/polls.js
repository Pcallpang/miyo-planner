import {Router} from 'express'
import {randomUUID} from 'node:crypto'
import {pool} from '../lib/db.js'
import {check,create,submit,phase,student,results,credential,board} from '../lib/pollRules.js'

// A single locked row keeps turnouts and anonymous aggregates consistent.
function postgres(){
 return {
  async list(owner){return (await pool.query("SELECT id,state->'c'->>'title' title,state->'c'->>'kind' kind,state->'c'->>'className' AS class,state->'c'->>'term' term,state->'c'->>'start' AS begins,state->'c'->>'end' AS ends,state->'c'->'size' AS size,state->'created' AS created,state->'count' AS count,state->'trash' AS trash,state->'collecting' AS collecting,state->'closed' AS closed FROM classroom_polls WHERE owner_id=$1 ORDER BY created_at DESC",[owner])).rows},
  async insert(p){await pool.query('INSERT INTO classroom_polls(id,owner_id,state) VALUES($1,$2,$3)',[p.id,p.owner,p])},
  async access(id,write,fn){
   const client=await pool.connect()
   try{
    if(write)await client.query('BEGIN')
    const p=(await client.query('SELECT state FROM classroom_polls WHERE id=$1'+(write?' FOR UPDATE':''),[id])).rows[0]?.state
    check(p,'투표를 찾을 수 없습니다.')
    const result=fn(p)
    if(write){
     await client.query('UPDATE classroom_polls SET state=$2 WHERE id=$1',[id,p])
     await client.query('COMMIT')
    }
    return result
   }catch(e){if(write)await client.query('ROLLBACK');throw e}
   finally{client.release()}
  }
 }
}
function detail(p){
 const {id,c,created,closed,trash,count,skip,invalid,proposals,named,tickets}=p
 return {id,c,created,closed,trash,count,skip,invalid,proposals,named,tickets,phase:phase(p),
  ideas:p.ideas.map(v=>({body:v.body,id:v.id,approved:v.approved,alias:v.alias,published:v.published,likes:Object.keys(v.hearts).length})),
  participants:c.identity==='무기명'?[]:Object.values(p.used),
  result:phase(p)==='완료'||c.live?results(p):null}
}
export function pollRouter(auth,store=postgres()){
 const r=Router()
 r.use((req,res,next)=>{
  res.set('Cache-Control','no-store')
  if(req.method==='POST'&&(!req.is('application/json')||req.get('sec-fetch-site')==='cross-site'))return res.sendStatus(403)
  next()
 })
 const run=f=>async(req,res)=>{
  try{
   if(req.params.id)check(/^[0-9a-f-]{36}$/.test(req.params.id))
   const data=await f(req,res)
   if(!res.headersSent)res.json(data)
  }catch(e){res.status(e.poll?400:503).json({error:e.poll?e.message:'투표소 연결을 확인해 주세요.'})}
 }
 r.post('/join/:id',run(req=>{
  const {key,action,answer}=req.body||{}
  return store.access(req.params.id,!!action,p=>{
   check(!p.trash,'이 투표는 보관 중입니다.')
   const k=credential(p,key)
   if(action==='vote')submit(p,key,answer)
   else if(action==='suggest'){
    check(phase(p)==='후보 접수'&&typeof answer==='string'&&answer.trim()&&answer.length<=80&&p.proposals.length<p.c.size&&!p.proposed?.[k],'후보는 한 번만 제안할 수 있어요.')
    p.proposals.push(answer.trim());p.proposed??={};p.proposed[k]=true
   }else if(action==='like'){
    const v=p.ideas.find(x=>x.id===answer)
    check(p.used[k]&&phase(p)==='진행 중'&&v?.approved&&p.c.likes&&p.c.visibility!=='교사만 확인')
    v.hearts[k]=true
   }else check(!action)
   return student(p,key)
  })
 }))
 r.use(auth)
 r.get('/',run(async req=>(await store.list(req.userId)).map(x=>({...x,phase:phase({...x,c:{start:x.begins,end:x.ends}})}))))
 r.post('/',run(async req=>{
  const p=create(req.body,req.userId)
  await store.insert(p);return detail(p)
 }))
 const access=(req,write,fn)=>store.access(req.params.id,write,p=>{
  check(p.owner===req.userId,'이 투표를 열 수 없습니다.');return fn(p)
 })
 r.get('/:id',run(req=>access(req,false,detail)))
 r.post('/:id',run(req=>access(req,true,p=>{
  const {action,value,index}=req.body||{}
  const status=phase(p)
  if(action==='trash'||action==='restore')p.trash=action==='trash'
  else if(action==='paper')submit(p,randomUUID(),value,index??-1)
  else if(action==='approve'){
   const item=p.ideas.find(v=>v.id===value);check(item);item.approved=!item.approved;item.hidden=!item.approved;if(item.approved)item.published=Date.now()
  }else if(action==='start'){
   check(status==='후보 접수'&&Array.isArray(value)&&value.every(s=>p.proposals.includes(s)))
   p.c.options=[...new Set([...p.c.options,...value])]
    create({...p.c,mode:undefined,suggest:false},p.owner)
    p.totals=p.c.options.map(()=>0);p.collecting=false
  }else if(action==='extend'){
   check(['예정','진행 중','후보 접수'].includes(status)&&Date.parse(value)>Math.max(Date.now(),Date.parse(p.c.end)||0,Date.parse(p.c.start)||0))
   p.c.end=value
  }else if(action==='close'){check(status==='진행 중');p.closed=true}
  else check(false)
  return detail(p)
 })))
 r.get('/:id/export.xlsx',run(async(req,res)=>{
  const p=await access(req,false,p=>{check(phase(p)==='완료');return p})
  const {default:Excel}=await import('exceljs')
  const book=new Excel.Workbook(),s=book.addWorksheet('투표 결과'),result=results(p)
  s.columns=[{width:45},{width:25},{width:20}]
  s.addRow([p.c.title,p.c.className,p.c.term]);s.addRow(['참여',p.count,p.c.size]);s.addRow(['유효 응답',result.valid]);s.addRow(['기권',p.skip]);s.addRow(['무효',p.invalid]);s.addRow([result.decision])
  s.addRow(['항목','집계'])
  result.order.forEach(i=>s.addRow([p.c.options[i],result.scores[i]]))
  board(p).forEach(v=>s.addRow([v.body,v.likes]))
  if(p.c.identity==='기명'){
   const sheet=book.addWorksheet('기명 응답');sheet.columns=[{width:24},{width:80}]
   sheet.addRow(['참여자','응답'])
   for(const [idx,a] of Object.entries(p.named))sheet.addRow([p.c.roster[idx],Array.isArray(a)?a.map((v,i)=>Array.isArray(v)?p.c.options[i]+' '+v.join('/'):typeof v==='number'?p.c.options[v]:v).join(' · '):a])
  }
  s.getRow(1).font={bold:true,size:14};s.getRow(7).font={bold:true,color:{argb:'FF086F70'}}
  res.attachment('poll.xlsx').send(Buffer.from(await book.xlsx.writeBuffer()))
 }))
 return r
}
