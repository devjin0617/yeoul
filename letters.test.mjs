import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {Readable} from 'node:stream'
import {echoes} from './echoes.mjs'
import {delegates,mailbox} from './letters.mjs'
import {validatedLetters} from './mind.mjs'
const db=new DatabaseSync(':memory:')
const s={t:42,usage:{},paused:true,auto:1,stock:[22,23,15],people:[],society:{towns:[]},life:{season:'봄'},weather:'맑음'}
for(let i=0;i<12;i++){
 s.society.towns.push({name:'마을'+i,tile:i,disputes:[],stock:s.stock,law:i===0?{leader:1}:null})
 if(i===11)break
 for(let j=1;j<=4;j++)s.people.push({name:'주민'+(i*4+j),uid:i*4+j,home:i,memory:[],role:j===2?'중재자':'농부',age:i===10?j:25,bonds:{[i*4+3]:9}})
}
assert.deepEqual(delegates(s).map(x=>x.p.uid),[1,7,11,15,19,23,27,31,35,39,44])
let paths,box,task,calls=[],fail=false
const save=cb=>{db.exec('begin');cb?.();paths.flush();db.exec('commit')}
function boot(){
 paths=echoes(db,s)
 box=mailbox(db,s,()=>true,(_,ms,f)=>{assert.equal(ms,40000);task=f(new AbortController().signal)},save,paths,async (msg,people)=>{
 calls.push(people.map(x=>x.uid))
 if(fail)throw Error()
 const rows=people.map(p=>[p.uid,'답변'+p.uid,'생각'+p.uid,'수용',5]).reverse()
 if(calls.length===1){rows.push(rows[0]);rows[2][1]=''}
 return validatedLetters(rows,people)
 })
}
boot()
const post=async body=>{
 const data=Buffer.from(JSON.stringify(body)),req=Readable.from([data])
 req.headers={'content-length':data.length,'content-type':'application/json'}
 let code
 await box.receive(req,(_,status=200)=>code=status)
 return code
}
const text={nonce:'1234567890abcdefghij',message:'오늘 마을은 어때요?'}
const latest=()=>box.list().rows[0]
assert.equal(await post(text),200);assert.equal(await post(text),200)
assert.equal(await post({...text,nonce:'aaaaaa1234567890'}),409)
assert.equal(calls.length,0);assert.equal(s.people.filter(p=>p.memory.length).length,11)
assert.equal(latest().people.length,11)
s.paused=false;box.pump();await task
assert.equal(latest().replies.filter(Boolean).length,6)
assert.equal(latest().status,'대기')
boot();box.pump();await task
assert.equal(latest().replies.filter(Boolean).length,9)
assert.equal(latest().status,'실패')
boot();assert.equal(await post({retry:1}),200);await task
assert.equal(latest().status,'답변 완료');assert.deepEqual(calls.map(a=>a.length),[8,3,2])
boot();assert.equal(await post({retry:1}),409)
for(const [i,x] of latest().trace.entries()){
 assert.equal(x.uid,delegates(s)[i].p.uid)
 assert.equal(latest().replies[i],'답변'+x.uid)
 assert.equal(s.people.find(p=>p.uid===x.uid).memory.length,2)
}
s.people.shift();s.t++
assert.equal(box.list().delegates[0].uid,3)
assert.equal(latest().people[0].name,'주민1')
fail=true
await post({...text,nonce:'fail1234567890xxxx'});await task
assert.equal(latest().replies.filter(x=>x===false).length,8)
assert(s.usage.backoff>Date.now())
console.log('PASS selection, minors-only, empty village, pause, duplicate, batches 8+3, partial retry 2, restart, trace match, replacement and backoff')
