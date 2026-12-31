export const kinds=['임원 선거','찬반 투표','선택 투표','자유 의견','인물 선정','복수 선택','순위 투표']
export const modes=['육상','카트','로켓 발사','의견 게시판','클래식']
const recommended:Record<string,string>={'임원 선거':'육상','인물 선정':'육상','찬반 투표':'로켓 발사','선택 투표':'카트','복수 선택':'카트','순위 투표':'카트','자유 의견':'의견 게시판'}
export function availableModes(kind:string){
 if(kind==='자유 의견')return ['의견 게시판']
 if(kind==='별점 평가')return ['클래식']
 return modes.filter(m=>m!=='의견 게시판'&&(m!=='로켓 발사'||kind==='찬반 투표'))
}
export function broadcastMode(c:{kind:string;mode:string}){
 return availableModes(c.kind).includes(c.mode)?c.mode:recommended[c.kind]||'클래식'
}
export const templates:[string,number,string[]][]=[
 ['학급 임원 선거',0,[]],['모둠장 선출',4,[]],['이달의 칭찬 친구',4,[]],['체육대회 대표 선정',4,[]],
 ['체험학습 장소 선정',5,['과학관','놀이공원','수목원','박물관']],['반티 디자인 선정',2,['디자인 A','디자인 B','디자인 C']],['학급 영화 선정',2,[]],
 ['학급 규칙 개정',1,['찬성','반대']],['급식 선호도 조사',6,['비빔밥','카레','국수','볶음밥']],['익명 학급 건의함',3,[]]]
export type Profile={className:string;teacher:string;roster:string[];size:number}
export const initialProfile:Profile={className:'',teacher:'',roster:[],size:25}
export function defaults(i:number,p:Profile){
 const now=new Date(),month=now.getMonth()+1
 return {...p,kind:kinds[i],title:'',term:(now.getFullYear()-(month<3?1:0))+'학년도 '+(month>=3&&month<=7?'1':'2')+'학기',
  options:i===1?['찬성','반대']:i===3?[]:['',''],photos:[] as string[],visibility:i===4?'결과만 공개':'전체 공개',
  method:i===4?'개인 투표권':'간편 참여',identity:'무기명',points:[3,2,1],scale:5,criteria:[{name:'평가',weight:1}],min:1,max:3,limit:200,entries:1,
  rule:'과반수',seats:1,quorum:0,live:false,shuffle:false,noSelf:false,abstain:false,suggest:false,likes:i===3,start:'',end:'',calendar:false,
  mode:recommended[kinds[i]]}
}
export type Config=ReturnType<typeof defaults>
export type Idea={body:string;id:string;approved:boolean;likes:number;mine?:boolean;alias?:string;hidden?:boolean;published?:number}
export type Answer=number[]|number[][]|string[]|'기권'|'무효'
export type Result={scores:number[];order:number[];decision:string;valid:number;winners:number[];enough:boolean}
export type Poll={id:string;c:Config;phase:string;count:number;skip:number;invalid:number;created:number;tickets:string[];participants:string[];named:Record<string,Answer>;ideas:Idea[];proposals:string[];result:Result|null}
export type Summary={id:string;title:string;phase:string;size:number;count:number;class:string;term:string;kind:string;created:number}
export type Student=Pick<Config,'kind'|'title'|'options'|'photos'|'identity'|'min'|'max'|'points'|'scale'|'criteria'|'limit'|'entries'|'abstain'|'shuffle'|'likes'>&{self?:number;voted?:boolean;proposed?:boolean;phase?:string;result?:{decision:string;rows:[string,number][]}|null;ideas?:Idea[];own?:Idea[];privateBoard?:boolean}
export const split=(s:string)=>s.split(/[,\n\t]/).map(v=>v.trim()).filter(Boolean)
export const unit=(kind:string)=>['순위 투표','별점 평가'].includes(kind)?'점':'표'
export const dateText=(s:string)=>s?new Date(s).toLocaleString('ko-KR'):''
export const url=(id:string,key='')=>location.origin+'/vote#poll/'+id+(key?'/'+key:'')
export async function request<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch('/api/polls/'+path,{cache:'no-store',...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})})
 const data=await response.json().catch(()=>null)
 if(!response.ok||!data)throw Error(data?.error||'투표소에 연결하지 못했습니다.')
 return data
}
export function clean(c:Config){
 const keep=c.options.map((v,i)=>v.trim()?i:-1).filter(i=>i>=0)
 return {...c,mode:broadcastMode(c),title:c.title.trim(),options:keep.map(i=>c.options[i].trim()),photos:keep.map(i=>c.photos[i]||''),
  roster:c.identity==='무기명'?[]:c.roster,teacher:'',
  size:c.identity!=='무기명'||c.method==='학급 명단'?c.roster.length:c.size,
  max:!c.suggest?Math.min(c.max,keep.length):c.max,points:c.points.slice(0,keep.length),
  start:c.start?new Date(c.start).toISOString():'',end:c.end?new Date(c.end).toISOString():''}
}
export function answerText(a:Answer,c:Config){
 if(typeof a==='string')return a
 return a.map((v,i)=>Array.isArray(v)?c.options[i]+' '+v.join('/'):typeof v==='number'?c.options[v]:v).join(' · ')
}
