import {roll} from './evolution.mjs'
import {town,stores} from './society.mjs'

const names=['채집','물 긷기','벌목',null,'휴식','기록']
const valid=x=>typeof x==='string'&&x.length<=200&&/[가-힣]/.test(x)&&!/[\x00-\x1f]/.test(x)
export function parseReplies(a,people){
 if(!Array.isArray(a)||a.length!==people.length)throw Error('reply count')
 return people.map(({uid})=>{
 const row=a.find(x=>Array.isArray(x)&&x[0]===uid)
 if(!row||row.length!==5)throw Error('reply identity')
 const [,reply,thought,stance,act]=row
 if(!valid(reply)||!valid(thought)||!['수용','고민','거절'].includes(stance)||![-1,0,1,2,4,5].includes(act))throw Error('reply content')
 return {uid,reply,thought,stance,act:stance==='거절'?-1:act}
 })
}

// Mutable intentions are committed alongside the world clock. Completed traces stay in SQLite.
export function echoes(db,s){
 db.exec('CREATE TABLE IF NOT EXISTS letter_paths(id INTEGER PRIMARY KEY, open INTEGER, data TEXT)')
 const paths=new Map(db.prepare('SELECT id,data FROM letter_paths WHERE open=1').all().map(r=>[r.id,JSON.parse(r.data)]))
 const dirty=new Set()
 const put=db.prepare('INSERT OR REPLACE INTO letter_paths VALUES(?,?,?)')
 function flush(){
 for(const id of dirty){
 const rows=paths.get(id),open=rows.some(x=>!x.done)
 put.run(id,+open,JSON.stringify(rows))
 if(!open)paths.delete(id)
 }
 dirty.clear()
 }
 function accept(id,answers){
 const prior=paths.get(id)??JSON.parse(db.prepare('SELECT data FROM letter_paths WHERE id=?').get(id)?.data||'[]')
 const rows=answers.filter(a=>!prior.some(x=>x.uid===a.uid)).map(({uid,thought,stance,act})=>{
 const p=s.people.find(q=>q.uid===uid)
 const x={uid,thought,initial:stance,stance,act,plan:names[act],until:s.t+24*10,next:s.t+6,events:[]}
 if(!p)x.done='답변 전 생을 마침'
 else{
 p.memory.unshift({t:s.t,msg:'편지 #'+id+' · '+thought});p.memory.length=Math.min(p.memory.length,6)
 if(stance==='거절'||stance==='수용'&&act===-1)x.done='생각으로 남김'
 }
 return x
 })
 paths.set(id,[...prior,...rows]);dirty.add(id)
 }
 function consider(){
 for(const [id,rows] of paths)for(const x of rows){
 if(x.done)continue
 const p=s.people.find(p=>p.uid===x.uid)
 if(!p||s.t>=x.until){x.done=p?'숙고 기간 종료':'생을 마침';dirty.add(id);continue}
 if(!s.auto||s.t<x.next||x.stance!=='고민'||s.t%24!==9)continue
 dirty.add(id)
 const r=stores(s,town(s,p))
 const needed=x.act===4?p.energy<55:x.act===5?p.genes.curious>.5:r[x.act]<20
 const chance=.18+.3*p.genes.curious+(needed ? .25 : 0)
 const n=roll(s)
 if(n<chance){x.stance='수용';if(x.act===-1)x.done='생각으로 남김'}
 else if(n>.82){x.stance='거절';x.done='다시 생각한 뒤 거절'}
 x.events.push({t:s.t,msg:(needed?['식량 사정','물 사정','목재 사정','','피로','탐구심'][x.act]+' 고려':'다시 생각함')+' · '+x.stance})
 }
 }
 function choose(p,a,r,stocked){
 if(!paths.size||!s.auto||!stocked||p.ailment||p.energy<22||p.age<18||p.where!==p.home||p.source!=='생활 규칙'||s.t%24<7||s.t%24>19||![0,1,2,5].includes(a))return a
 for(const [id,rows] of paths){
 const x=rows.find(q=>q.uid===p.uid)
 if(!x||x.done||x.stance!=='수용'||s.t<x.next||s.t>=x.until)continue
 const b=x.act
 if(a===b||!names[b]||b===2&&s.forest<2||b<3&&r[b]>=60||b===4&&p.energy>=85)continue
 if(roll(s)>.08+.12*p.genes.ambition)continue
 p.source='편지 #'+id+' 숙고 후 선택'
 x.events.push({t:s.t,msg:names[a]+' 대신 '+names[b]+' 선택'})
 x.next=s.t+24
 if((x.uses=(x.uses||0)+1)>=3)x.done='실천 마침'
 dirty.add(id)
 return b
 }
 return a
 }
 return {accept,flush,consider,choose}
}
