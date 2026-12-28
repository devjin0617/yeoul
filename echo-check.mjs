import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {echoes,parseReplies} from './echoes.mjs'
const db=new DatabaseSync(':memory:')
const people=[1,2,3].map(uid=>({uid,age:30,home:0,where:0,energy:55,source:'생활 규칙',genes:{curious:.8,ambition:1},memory:[]}))
const s={people,t:0,auto:2,rng:124,stock:[29,15,20],society:{towns:[{tile:0}]}}
const data=['수용','거절','고민'].map((x,i)=>[i+1,'답장','생각',x,1]).reverse()
assert.throws(()=>parseReplies([...data.slice(0,2),data[0]],people))
assert.throws(()=>parseReplies(data.map(a=>[...a.slice(0,4),99]),people))
let paths=echoes(db,s)
paths.accept(1,parseReplies(data,people));paths.flush()
const read=()=>JSON.parse(db.prepare('select data from letter_paths').get().data)
assert.equal(read()[1].act,-1)
s.t=9;paths=echoes(db,s);paths.consider();paths.flush()
assert.equal(read()[2].events.length,1)
const p=people[0],choose=()=>paths.choose(p,5,s.stock,true)
s.auto=0;assert.equal(choose(),5);s.auto=2
p.ailment={};assert.equal(choose(),5);delete p.ailment
assert.equal(paths.choose(p,5,s.stock,false),5)
for(;s.t<241;s.t++){p.source='생활 규칙';paths.consider();choose();paths.flush();paths=echoes(db,s)}
assert.equal(read()[0].uses,3);assert.equal(read()[1].uses,undefined)
assert.equal(db.prepare('select open from letter_paths').get().open,0)
console.log('PASS identity, validation, needs, autonomy, restart, expiry, cap')
