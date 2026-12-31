import {Router} from 'express'
import {randomUUID,randomBytes,createHash} from 'node:crypto'
import {pool} from '../lib/db.js'

const hash=x=>createHash('sha256').update(x).digest('hex')
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x)
const label=x=>typeof x==='string'&&x.trim()&&x.length<=80
const summary=({id,config,closed,turnout,totals})=>({id,config,closed,turnout,...closed?{totals}:{}})
export function electionRouter(auth,db=pool){
 const r=Router()
 r.use((req,res,next)=>{
 res.set('Cache-Control','no-store')
 if(req.method==='POST'&&(!req.is('application/json')||req.get('sec-fetch-site')==='cross-site'))return res.sendStatus(403)
 next()
 })
 const run=fn=>(req,res)=>fn(req,res).catch(()=>res.status(503).json({error:'투표 서버 연결을 확인하고 다시 시도하세요.'}))
 const deny=res=>res.status(409).json({error:'투표권이 유효하지 않거나 이미 사용되었거나 마감됐어요.'})
 r.post('/ticket',run(async(req,res)=>{
 const {id,code,choice,receipt}=req.body||{}
 if(!uuid(id)||typeof code!=='string'||!/^[A-F0-9]{16}$/.test(code))return deny(res)
 const key=hash(code)
 const lookup=async()=> (await db.query(`SELECT config,closed,tickets->>$2 AS used FROM class_elections
 WHERE id=$1 AND expires>now() AND tickets ? $2`,[id,key])).rows[0]
 const row=await lookup()
 if(!row)return deny(res)
 if(choice===undefined){
 if(row.closed||row.used)return deny(res)
 return res.json(row.config)
 }
 const {options,abstain}=row.config
 if(!uuid(receipt)||!Number.isInteger(choice)||choice<(abstain?-1:0)||choice>=options.length)return deny(res)
 // PostgreSQL rechecks the WHERE predicate under the row lock. No ballot sequence is retained.
 const result=await db.query(`UPDATE class_elections SET
 tickets=jsonb_set(tickets,ARRAY[$2::text],to_jsonb($3::text)),
 totals=jsonb_set(totals,ARRAY[$4::text],to_jsonb(coalesce((totals->>$4)::integer,0)+1)),
 turnout=turnout+1 WHERE id=$1 AND tickets->>$2='' AND NOT closed AND expires>now()`,
 [id,key,hash(receipt),String(choice)])
 if(!result.rowCount&&(await lookup())?.used!==hash(receipt))return deny(res)
 res.json({ok:true})
 }))
 r.use(auth)
 r.post('/',run(async(req,res)=>{
 const {title,options,size,abstain,plan}=req.body||{}
 const cleanTitle=typeof title==='string'?title.trim():''
 const cleanOptions=Array.isArray(options)?options.map(x=>typeof x==='string'?x.trim():x):[]
 if(!label(cleanTitle)||!Number.isInteger(size)||size<1||size>200||cleanOptions.length<2||cleanOptions.length>100||!cleanOptions.every(label)||new Set(cleanOptions).size!==cleanOptions.length||typeof abstain!=='boolean'||JSON.stringify(plan??null).length>16000)return res.status(400).json({error:'후보 이름과 투표 인원을 확인하세요.'})
 const id=randomUUID()
 const codes=Array.from({length:size},()=>randomBytes(8).toString('hex').toUpperCase())
 const tickets=Object.fromEntries(codes.map(c=>[hash(c),'']))
 await db.query('DELETE FROM class_elections WHERE expires<=now()')
 await db.query('INSERT INTO class_elections(id,owner_id,config,tickets,plan) VALUES($1,$2,$3,$4,$5)',[id,req.userId,{title:cleanTitle,options:cleanOptions,size,abstain},tickets,plan??{}])
 res.json({id,codes})
 }))
 r.get('/',run(async(req,res)=>{
 const {rows}=await db.query('SELECT id,config,closed,turnout,plan FROM class_elections WHERE owner_id=$1 AND expires>now() ORDER BY expires DESC',[req.userId])
 res.json(rows)
 }))
 for(const close of [false,true]){
 r[close?'post':'get']('/:id',run(async(req,res)=>{
 if(!uuid(req.params.id))return deny(res)
 const cols='id,config,closed,turnout,totals'
 const where=' WHERE id=$1 AND owner_id=$2 AND expires>now()'
 const sql=close?'UPDATE class_elections SET closed=true'+where+' RETURNING '+cols:'SELECT '+cols+' FROM class_elections'+where
 const row=(await db.query(sql,[req.params.id,req.userId])).rows[0]
 if(!row)return deny(res)
 res.json(summary(row))
 }))
 }
 return r
}
