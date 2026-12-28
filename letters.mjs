import {answerLetter} from './mind.mjs'
import {stores} from './society.mjs'

// Do not consume the world's random stream or write governance decisions.
export function delegates(s){
 const groups=new Map(s.society.towns.map(g=>[g.tile,[]]))
 for(const p of s.people)groups.get(p.home??0)?.push(p)
 const result=[]
 for(const g of s.society.towns){
  const residents=groups.get(g.tile)
  if(!residents.length)continue
  const adults=residents.filter(p=>p.age>=18)
  const leader=adults.find(p=>p.uid===g.law?.leader)
  const trust=new Map()
  if(!leader)for(const p of residents)for(const [id,v] of Object.entries(p.bonds||{}))trust.set(+id,(trust.get(+id)||0)+v)
  const score=p=>(trust.get(p.uid)||0)+(p.role==='중재자'?3:p.role==='기록가'?2:0)
  const p=leader||(adults.length?adults:residents).sort((a,b)=>adults.length?score(b)-score(a)||a.uid-b.uid:b.age-a.age||a.uid-b.uid)[0]
  result.push({p,g,size:residents.length,reason:leader?'선출 대표':adults.length?'주민 신뢰·역할':'최연장 주민 대행'})
 }
 return result
}
function snapshot(s,{p,g,size,reason}){
 return {representative:true,tile:g.tile,size,reason,uid:p.uid,name:p.name,age:p.age,role:p.role,village:g.name,
 stock:[...stores(s,g)],stress:g.stress,disputes:g.disputes.length,value:p.value,goal:p.goal,health:p.hp,energy:p.energy,weather:s.weather,season:s.life.season,
 experience:p.memory.filter(x=>!x.msg.startsWith('편지 #')).slice(0,1).map(x=>x.msg.slice(0,110))}
}
const batchSize=8
export function mailbox(db,s,allowed,job,save,paths,answer=answerLetter){
 db.exec("CREATE TABLE IF NOT EXISTS letters(id INTEGER PRIMARY KEY,nonce TEXT UNIQUE,t INTEGER,message TEXT,people TEXT,status TEXT,replies TEXT,finished INTEGER); UPDATE letters SET status='중단' WHERE status='작성 중'")
 const pending=db.prepare("SELECT * FROM letters WHERE status='대기' ORDER BY id LIMIT 1")
 const busy=db.prepare("SELECT 1 FROM letters WHERE status IN ('대기','작성 중') LIMIT 1")
 // Slots correspond to the delivery snapshot. null = pending, false = failed, string = durable reply.
 function pump(){
  if(s.paused||!s.auto)return
  const row=pending.get()
  if(!row)return
  const people=JSON.parse(row.people)
  if(!people[0]?.representative){
   db.prepare("UPDATE letters SET status='중단' WHERE id=?").run(row.id)
   return
  }
  const slots=JSON.parse(row.replies)??people.map(()=>null)
  const batch=people.filter((_,i)=>slots[i]===null).slice(0,batchSize)
  if(!batch.length||!allowed('Codex'))return
  save(()=>db.prepare("UPDATE letters SET status='작성 중' WHERE id=?").run(row.id))
  job('Codex',40000,async signal=>{
   let replies=[]
   try{
    replies=await answer(row.message,batch,signal)
    signal.throwIfAborted()
   }catch{
    replies=[]
    if(signal.aborted&&signal.reason==='pause'){
     db.prepare("UPDATE letters SET status='중단' WHERE id=?").run(row.id)
     return
    }
   }
   if(!replies.length)s.usage.backoff=Date.now()+120000
   for(const p of batch)slots[people.indexOf(p)]=replies.find(x=>x.uid===p.uid)?.reply||false
   const status=slots.includes(null)?'대기':slots.includes(false)?'실패':'답변 완료'
   if(replies.length)paths.accept(row.id,replies)
   save(()=>db.prepare('UPDATE letters SET status=?,replies=?,finished=? WHERE id=?').run(status,JSON.stringify(slots),status==='답변 완료'?s.t:null,row.id))
  })
 }
 let cached,stamp
 function list(before){
  if(stamp!==s.t){
   const current=delegates(s)
   cached=current.map(({p,g,size,reason})=>({uid:p.uid,name:p.name,role:p.role,village:g.name,size,reason}))
   stamp=s.t
  }
  const rows=db.prepare('SELECT id,t,message,people,status,replies,finished,(SELECT data FROM letter_paths WHERE id=letters.id) AS trace FROM letters WHERE id<? ORDER BY id DESC LIMIT 11').all(Number(before)||1e15)
  return {delegates:cached,empty:s.society.towns.length-cached.length,waiting:!!busy.get(),note:s.paused?'세계가 일시 정지되어 재개 후 답변합니다.':!s.auto?'자율성을 켜면 답변합니다.':Date.now()<s.usage.backoff?'Codex 대기 시간 이후 답변합니다.':'',rows:rows.map(r=>{
   const people=JSON.parse(r.people),trace=JSON.parse(r.trace),replies=JSON.parse(r.replies)
   const byId=new Map(trace?.map(x=>[x.uid,x]))
   return {...r,representatives:!!people[0]?.representative,trace:trace?people.map(p=>byId.get(p.uid)||null):null,
    people:people.map(({name,role,village,size,reason})=>({name,role,village,size,reason})),replies}
  })}
 }
 async function receive(req,send){
 if(req.headers['transfer-encoding']||req.headers['content-type']!=='application/json'||!(+req.headers['content-length']>0&&+req.headers['content-length']<=4096))return send({},400)
 let data
 try{const parts=[];for await(const b of req)parts.push(b)
 data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)))
 }catch{return send({},400)}
 if(!data||typeof data!=='object')return send({},400)
 if(Number.isSafeInteger(data.retry)){
 if(busy.get())return send({},409)
 const row=db.prepare("SELECT * FROM letters WHERE id=? AND status IN ('실패','중단')").get(data.retry)
 if(!row||!JSON.parse(row.people)[0]?.representative)return send({},409)
 const replies=JSON.parse(row.replies)?.map(v=>v||null)??null
 db.prepare("UPDATE letters SET status='대기',replies=? WHERE id=?").run(JSON.stringify(replies),row.id)
 }else{
 const message=typeof data.message==='string'?data.message.trim():''
 if(!message||message.length>500||/[\x00-\x08\x0b-\x1f\x7f]/.test(message)||typeof data.nonce!=='string'||!/^[-a-z0-9]{16,48}$/.test(data.nonce))return send({},400)
 const old=db.prepare('SELECT message FROM letters WHERE nonce=?').get(data.nonce)
 if(old)return send({},old.message===message?200:409)
 if(!s.people.length||busy.get())return send({},409)
 const current=delegates(s)
 if(!current.length)return send({},409)
 const people=current.map(x=>snapshot(s,x))
 const t=Math.max(0,s.t-1)
 for(const {p} of current){
  p.memory.unshift({t,msg:'마을 대표로 제단에서 관찰자의 편지를 받았다.'})
  p.memory.length=Math.min(p.memory.length,6)
 }
 save(()=>db.prepare("INSERT INTO letters(nonce,t,message,people,status) VALUES(?,?,?,?,'대기')").run(data.nonce,t,message,JSON.stringify(people)))
 }
 send({ok:true});pump()
 }
 return {list,receive,pump,waiting:()=>!!pending.get()}
}
