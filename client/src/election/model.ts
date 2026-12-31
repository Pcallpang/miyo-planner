export type Ballot={title:string;options:string[];size:number;abstain:boolean}
export type Winner={role:string;name:string}
export type Plan={follow?:Plan;names:string[];roles:string[];majority:boolean;single:boolean;next:string[];nextNames:string[];mode:string;winners:Winner[];history:string[];paper:boolean;manual:boolean}
export type Room={id:string;config:Ballot;turnout:number;closed:boolean;plan:Plan;totals?:Record<string,number>}
export async function api<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch('/api/elections'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 const data=await response.json().catch(()=>null)
 if(!response.ok||!data)throw Error(data?.error||'서버에 연결할 수 없어요. 다시 시도하세요.')
 return data
}
export function sound(name:string,loop=false){
 const audio=new Audio('/'+name+'.mp3')
 audio.loop=loop
 audio.volume=loop?.32:.62
 void audio.play().catch(()=>{})
 return audio
}
export function shuffle(totals:Record<string,number>){
 const a=Object.entries(totals).flatMap(([k,n])=>Array<number>(n).fill(+k))
 for(let i=a.length-1;i>0;i--){
 const j=Math.floor(Math.random()*(i+1))
 ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
export type DecisionKind='ok'|'tie'|'majority'|'empty'|'shortage'|'single'
export function decide(p:Plan,counts:number[]){
 const valid=counts.reduce((a,b)=>a+b,0)
 const winners:Winner[]=[]
 const order=p.names.map((name,i)=>({name,n:counts[i]})).sort((a,b)=>b.n-a.n)
 if(!valid)return {winners,tied:[] as string[],reason:'유효표가 없어 재투표가 필요합니다.',kind:'empty' as DecisionKind}
 if(p.single){
 if(counts[0]>counts[1])winners.push({name:p.names[0],role:p.roles[0]})
 return {winners,tied:[] as string[],reason:winners.length?'':'찬성이 유효표의 절반을 넘지 못했어요.',kind:(winners.length?'ok':'single') as DecisionKind}
 }
 for(let i=0;i<p.roles.length;){
 const group=order.filter(x=>x.n===order[i]?.n)
 if(!group.length||!group[0].n)return {winners,tied:[] as string[],reason:'득표한 후보가 부족해 남은 자리는 재선거가 필요합니다.',kind:'shortage' as DecisionKind}
 if(p.majority&&i===0&&order[0].n*2<=valid){
 return {winners,tied:order.filter(x=>x.n>=order[1].n).map(x=>x.name),reason:'과반수 미달 · 상위 두 순위와 동점 후보 결선',kind:'majority' as DecisionKind}
 }
 if(p.roles[i+group.length-1]!==p.roles[i])return {winners,tied:group.map(x=>x.name),reason:'당선 경계에서 동점입니다.',kind:'tie' as DecisionKind}
 for(const x of group)winners.push({name:x.name,role:p.roles[i++]})
 }
 return {winners,tied:[] as string[],reason:'',kind:'ok' as DecisionKind}
}
