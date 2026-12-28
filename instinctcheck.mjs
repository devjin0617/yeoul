import assert from 'node:assert/strict'
import {chapters,visit} from './guidebook.mjs'
import {drives} from './instincts.mjs'
import {start,lives} from './evolution.mjs'
import {initLife} from './living.mjs'
import {initialize} from './society.mjs'
import {setup} from './lab.mjs'
const s={t:0,weather:'맑음',auto:2,stock:[40,40,20],books:0,book:{last:-48,count:0,latest:[],reads:0,insights:0},atlas:{seed:19,camps:0,tiles:[{}]},people:['여','남'].map((gender,i)=>({name:'시험'+i,gender,ageDays:20*48,hp:100,energy:90,where:0}))}
setup(s);initLife(s);initialize(s);start(s)
const p=s.people[0],check=()=>drives(s,p,s.people,s.stock,false)
const initial=check()
assert.equal(Object.keys(initial).length,7)
assert(drives(s,p,s.people,[1,1,1],false).생존>initial.생존)
p.intent={topic:'계승',until:100};assert(check().세대계승>initial.세대계승)
s.t=100;assert.deepEqual(check(),initial)
s.t=11520;assert(check().공동체존속>initial.공동체존속)
assert.equal(chapters.length,20)
const seen=new Set(),written=new Set(),log=()=>{}
for(let i=0;i<100000&&written.size<12;i++){
 s.t+=24;p.source='생활 규칙'
 const a=visit(s,p,5,log)
 if(a===11&&p.reading.id>=8)seen.add(p.reading.id)
 if(a===12){const n=s.book.latest[0];assert(!/undefined|NaN/.test(n.text));if(n.chapter>=8)written.add(n.chapter)}
}
assert.equal(written.size,12);assert.equal(seen.size,12)
console.log('PASS seven drives, needs, expiry, twelve new chapters read and annotated')
