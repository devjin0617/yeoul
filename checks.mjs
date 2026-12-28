import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {lives,start} from './evolution.mjs'
import {initLife} from './living.mjs'
import {initialize} from './society.mjs'
import * as lab from './lab.mjs'
process.chdir(mkdtempSync('/tmp/yeoul-test-'))
const log=()=>{}
function scene(){
const s={auto:2,t:0,rng:24,stock:[55,54,12],forest:16,atlas:{seed:32,tiles:[{}]},people:['여','남'].map((gender,i)=>({name:'주민'+i,ageDays:21*48,gender,hp:100,energy:90,parents:['공통부모'],generation:2}))}
lab.setup(s);initLife(s);initialize(s);start(s)
for(const p of s.people){p.genes.family=1;p.genes.solidarity=1;p.partner=3-p.uid;p.bonds[p.partner]=6}
return s
}
const s=scene(),veto=scene(),young=scene()
veto.people[1].decline=true;veto.people[1].genes.family=0;veto.people[1].genes.solidarity=0;young.people[1].age=15
for(const w of [s,veto,young])for(let i=0;i<240;i++){w.t=i*24;lives(w,log)}
assert(s.people.length>=3);assert.equal(s.people[2].generation,3);assert.equal(veto.people.length,2);assert.equal(young.people.length,2)
const student=s.people[2];student.age=8;student.skill=0
const e={id:1,by:'시험',module:true,target:'learning',state:'개발 중',uses:0,total:0}
s.lab.queue.push(e)
const idea={title:'두레 수업',why:'아이에게 도구를 가르치기 위해',success:'기술 전승 향상',program:{spend:'wood',gain:'learning',amount:1,interval:1,labels:['날','수업','휴식'],source:'a = a 1 + a 3 < *\nb = 0\nc = 0\nemit = wood 12 >'}}
s.stock[2]=25
await lab.evaluate(s,e,idea,log);assert.equal(e.state,'적용',e.note);s.t+=9;lab.daily(s,log);assert.equal(student.skill,1)
assert(lab.rollback(s,1,log));s.t+=24;lab.daily(s,log);assert.equal(student.skill,1)
const bad={...e,id:2}
await lab.evaluate(s,bad,{...idea,program:{...idea.program,source:'not a valid module'}},log);assert.equal(bad.state,'보류')
console.log('PASS adult family, refusal, child exclusion, teaching module, rollback, invalid program')
