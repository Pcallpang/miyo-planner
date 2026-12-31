import {test} from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {randomUUID} from 'node:crypto'
import {create,submit,results,phase,student,publicResult} from './pollRules.js'
import {memoryPollStore} from './pollMemory.js'
import {pollRouter} from '../routes/polls.js'
const base={kind:'선택 투표',method:'간편 참여',identity:'무기명',title:'행사',options:['가','나','다'],size:4,visibility:'전체 공개',photos:[],roster:[],quorum:0,min:1,max:2,seats:1,limit:100,entries:1,likes:false,abstain:true,live:false,points:[3,2,1]}
const make=(patch={})=>create({...base,...patch},'teacher')
const vote=(p,a)=>submit(p,randomUUID(),a)
test('간편 참여는 중복을 거부하고 마감 전 결과와 명단을 숨긴다',()=>{
 const p=make(),k=randomUUID()
 submit(p,k,[0]);assert.throws(()=>submit(p,k,[1]));assert.equal(p.count,1)
 assert.equal(student(p,k).result,null);assert.equal(student(p,k).roster,undefined)
 p.closed=true;assert.throws(()=>vote(p,[0]));assert.equal(student(p,k).result.decision,'가 선정')
})
test('찬반의 세 가지 기준에서 기권은 분모에서 제외한다',()=>{
 for(const rule of ['만장일치','과반수','3분의 2 이상']){
  const p=make({kind:'찬반 투표',options:['찬성','반대'],rule})
  ;[[0],[0],[1],'기권'].forEach(a=>vote(p,a))
  assert.equal(results(p).decision,rule==='만장일치'?'부결':'가결')
 }
})
test('복수 선택 범위와 중복 검사',()=>{
 const p=make({kind:'복수 선택',min:2})
 for(const a of [[0],[1,1],[0,1,2],[0,5]])assert.throws(()=>vote(p,a))
 vote(p,[1,2]);assert.deepEqual(results(p).scores,[0,1,1]);assert.equal(results(p).winners.length,0)
})
test('순위 배점과 공개 제한',()=>{
 const p=make({kind:'순위 투표',visibility:'결과만 공개'})
 vote(p,[1,2,0]);p.closed=true;assert.deepEqual(results(p).scores,[1,3,2]);assert.deepEqual(publicResult(p).rows,[])
})
test('종료한 별점 평가를 새로 만들 수 없다',()=>assert.throws(()=>make({kind:'별점 평가'})))
test('승인 대기는 작성자만 확인하고 공개 후에도 참여 키는 노출되지 않는다',()=>{
 const p=make({kind:'자유 의견',options:[]}),key=randomUUID(),other=randomUUID()
 submit(p,key,['대기'])
 assert.equal(student(p,key).own[0].body,'대기')
 assert.deepEqual(student(p,other).own,[])
 assert.ok(!JSON.stringify(student(p,other)).includes('대기'))
 p.ideas[0].approved=true
 assert.equal(student(p,other).ideas.length,1)
 assert.ok(!JSON.stringify(student(p,other)).includes(p.ideas[0].author))
 p.ideas[0].approved=false
 assert.equal(student(p,other).ideas.length,0)
})
test('의견은 승인한 것만 보인다',()=>{
 const p=make({kind:'자유 의견',options:[]}),key=randomUUID()
 vote(p,['좋아요']);assert.deepEqual(student(p,key).ideas,[]);p.ideas[0].approved=true
 assert.equal(student(p,key).ideas.length,1)
})
test('본인 투표 제한과 참가 기록의 분리',()=>{
 const p=make({kind:'인물 선정',method:'학급 명단',identity:'참여만 확인',roster:['가','나','다','라'],noSelf:true})
 assert.throws(()=>submit(p,p.tickets[0],[0]))
 submit(p,p.tickets[0],[2]);assert.deepEqual(p.named,{})
 assert.deepEqual(Object.values(p.used),['가']);assert.throws(()=>vote(p,[0]))
})
test('종이투표는 교사만 입력, 기명 응답은 별도 관리',()=>{
 const p=make({method:'종이투표',identity:'기명',roster:['가','나','다','라'],quorum:80})
 assert.throws(()=>vote(p,[0]));submit(p,randomUUID(),[0],0);assert.deepEqual(p.named[0],[0])
 assert.equal(results(p).enough,false);assert.throws(()=>submit(p,randomUUID(),[1],0))
})
test('예약, 휴지통, 만료 시 응답 불가',()=>{
 const p=make({start:new Date(Date.now()+100000).toISOString()});assert.equal(phase(p),'예정');assert.throws(()=>vote(p,[0]))
 p.trash=true;assert.throws(()=>vote(p,[0]));p.trash=false;p.c.end=new Date(0).toISOString();assert.throws(()=>vote(p,[0]))
})
test('제안 접수부터 승인, 개표, 엑셀, 휴지통, 소유자 검사까지',async t=>{
 const app=express();app.use(express.json());app.use(pollRouter((req,res,next)=>{req.userId=req.get('owner')||'teacher';next()},memoryPollStore()))
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>server.close())
 const call=(path,body,owner='teacher')=>fetch('http://127.0.0.1:'+server.address().port+'/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',owner},body:JSON.stringify(body)})
 const {id}=await (await call('',{...base,suggest:true})).json()
 assert.equal((await call(id,undefined,'other')).status,400)
 const key=randomUUID()
 assert.ok((await call('join/'+id,{key,action:'suggest',answer:'라'})).ok)
 assert.ok((await call(id,{action:'start',value:['라']})).ok)
 assert.ok((await call('join/'+id,{key,action:'vote',answer:[3]})).ok)
 assert.equal((await (await call(id,{action:'close'})).json()).result.decision,'라 선정')
 assert.equal((await call(id+'/export.xlsx')).status,200)
 await call(id,{action:'trash'});assert.equal((await call('join/'+id,{key})).status,400)
 assert.ok((await call(id,{action:'restore'})).ok)
})

test('대화방 승인과 숨기기, 공감 및 비공개 보호',async t=>{
 const app=express();app.use(express.json());app.use(pollRouter((req,res,next)=>{req.userId='teacher';next()},memoryPollStore()))
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>server.close())
 const call=async(path,body)=>(await fetch('http://127.0.0.1:'+server.address().port+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()
 const key=randomUUID(),peer=randomUUID()
 for(const visibility of ['전체 공개','교사만 확인']){
  const {id}=await call('',{...base,kind:'자유 의견',options:[],likes:true,visibility})
  const join='join/'+id
  const {own:[item]}=await call(join,{key,action:'vote',answer:['첫 의견']})
  assert.equal(item.approved,false)
  assert.deepEqual((await call(join,{key:peer,action:'vote',answer:['두 번째']})).ideas,[])
  const toggle=()=>call(id,{action:'approve',value:item.id})
  await toggle()
  const peerView=await call(join,{key:peer})
  if(visibility==='전체 공개'){
   assert.equal(peerView.ideas[0].body,'첫 의견')
   assert.equal((await call(join,{key:peer,action:'like',answer:item.id})).ideas[0].likes,1)
  }else assert.equal(peerView.ideas.length,0)
  await toggle()
  assert.equal((await call(join,{key:peer})).ideas.length,0)
  assert.equal((await call(join,{key})).own[0].hidden,true)
 }
})
