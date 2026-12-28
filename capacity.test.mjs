import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync} from 'node:fs'
import {settle,initialize} from './society.mjs'
import {initLife} from './living.mjs'
import {start} from './evolution.mjs'
import {checklist} from './requests.mjs'
import {attend,validateService} from './institutions.mjs'
import {subjects,propose,references,encyclopedia} from './inquiry.mjs'
import * as lab from './lab.mjs'
process.chdir(mkdtempSync('/tmp/yeoul-test-'))
const s={inquiries:[],t:0,auto:2,stock:[56,56,45],books:0,weather:'비',forest:10,atlas:{seed:777,camps:1,tiles:[{}, {camp:true,plants:10,supply:6,animals:4,land:'숲'}]},people:Array.from({length:5},(_,i)=>({name:'주민'+i,gender:i%2?'남':'여',ageDays:(i===4?2:24)*48,hp:100,energy:80,where:0,source:'생활 규칙'}))}
const log=()=>{}
lab.setup(s);initLife(s);initialize(s);start(s)
const p=s.people[0],program={spend:'wood',gain:'energy',interval:1,amount:1,labels:['날','비','쉬기'],source:'a = 1\nb = 0\nc = 0\nemit = wood 12 >'}
for(let i=1;i<=7;i++){
 const e={id:i,by:'시험',module:true,target:'energy',state:'개발 중',uses:0,total:0}
 s.lab.queue.push(e)
 await lab.evaluate(s,e,{title:'쉬는 터',why:'기력 보충',success:'쉼터 이용',program:{...program,source:program.source.replace('a = 1','a = '+i),service:{activity:'별빛 수업',unit:'강의권',need:1,condition:'교습'}}},log)
 assert.equal(e.state,'적용',e.note)
}
assert(s.lab.queue[6].comparison)
for(let i=0;i<8;i++)s.lab.queue.push({id:8+i,state:'대기',created:0,priority:1,target:'energy'})
s.lab.serial=15;s.t=88;lab.daily(s,log)
assert(s.lab.queue.length>15);assert(lab.eligible(s))
s.t=24*52+9;lab.daily(s,log)
const active=s.lab.queue.filter(x=>x.state==='적용')
assert.equal(active.length,7)
assert.equal(active.reduce((n,e)=>n+e.uses,0),1)
const used=active.find(x=>x.uses)
attend(s,p,5,()=>0,log);assert.equal(used.service.visits,1)
assert.throws(()=>validateService({activity:'실행',condition:'shell',unit:'외부',need:1}))
await lab.restore(s);assert(lab.rollback(s,used.id,log))
console.log('PASS 7 concurrent, 9 waiting, day 52, custom service, restore/rollback')
const db=new DatabaseSync(':memory:')
db.exec('create table reflections(id integer primary key,t integer,person text,kind text,msg text)')
const add=db.prepare('insert into reflections values(?,?,?,?,?)')
const inbox=checklist(db,s,log,new Map(),()=>false,log)
db.exec('BEGIN')
for(let i=1;i<=19528;i++){
 const row={id:i,t:s.t,person:i===1?'사망자':p.name,kind:'기도',msg:'메마른 땅에 비가 오기를.'}
 add.run(...Object.values(row));inbox.register(row,true)
}
inbox.sync();db.exec('COMMIT')
const states=Object.fromEntries(db.prepare('select status,count(*) n from answers group by status').all().map(x=>[x.status,x.n]))
assert.deepEqual(states,{'통합':19526,'종결':1,'완료':1});console.log(states)
const household=s.people.slice(0,4)
p.partner=2;s.people[1].partner=1;s.people[4].parents=[p.name,s.people[1].name]
for(let i=0;i<1000&&!p.home;i++){s.t=24*12*i;settle(s,s.society.towns[0],household,log)}
assert(p.home&&p.home===s.people[4].home&&p.home===s.people[1].home)
assert.equal(s.society.towns[1].stock[0]+s.stock[0],56)
references(s,{links:[{ns:0,title:'양수기'},{ns:0,title:'https://evil.test'}]})
const opts=subjects(s)
assert(opts.includes('양수기')&&!opts.includes('https://evil.test'))
propose(s,p,opts,[opts.indexOf('양수기'),'양수기로 물을 올릴 수 있을까?'],log)
assert.equal(s.inquiries[0].topic,'양수기');assert.equal(encyclopedia('양수기').hostname,'ko.wikipedia.org')
console.log('PASS voluntary family move, conserved resources, open questions')
const d=new DatabaseSync(':memory:')
d.exec('create table reflections(id integer primary key,t integer,person text,kind text,msg text)')
s.last={};s.usage={}
let pending
const sample={effect:'paint',onHour:12,weather:[0],sky:[1,2,3],ground:[1,2,3],grove:[10,20,30,40,50],hills:[12,13,14,15,16,17,18,19,20],sun:[40,12,5],stream:[1,2,3,4,5,6]}
const art=checklist(d,s,log,new Map(),()=>true,(k,t,f)=>{pending=f(new AbortController().signal)},async()=>({a:sample}))
for(const [i,land] of ['들판','침엽수림','습지','꽃밭','개울','산기슭','대숲','호숫가','과수림','갯벌'].entries()){
 s.atlas.tiles.push({x:i+1,y:0,t:0,land})
 const row={id:i+1,t:s.t,person:p.name,kind:'속마음',msg:'언젠가 '+land+'의 풍경을 그림으로 남기고 싶다.'}
 d.prepare('insert into reflections values(?,?,?,?,?)').run(...Object.values(row));art.register(row,true)
 art.pump();await pending
}
assert.equal(d.prepare("select count(*) n from answers where program is not null").get().n,10)
console.log('PASS 10 simultaneous paintings with mock output')
