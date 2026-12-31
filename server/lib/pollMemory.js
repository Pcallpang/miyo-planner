// Local preview and tests only. Production uses the PostgreSQL store.
export function memoryPollStore(){
 const rows=new Map()
 return {
  async list(owner){
   return [...rows.values()].filter(v=>v.owner===owner).reverse().map(p=>({
    id:p.id,title:p.c.title,kind:p.c.kind,class:p.c.className,term:p.c.term,begins:p.c.start,ends:p.c.end,size:p.c.size,
    created:p.created,count:p.count,trash:p.trash,collecting:p.collecting,closed:p.closed
   }))
  },
  async insert(p){rows.set(p.id,structuredClone(p))},
  async access(id,write,fn){
   if(!rows.has(id))throw Object.assign(new Error('투표를 찾을 수 없습니다.'),{poll:true})
   const p=structuredClone(rows.get(id)),result=fn(p)
   if(write)rows.set(id,p)
   return result
  }
 }
}
