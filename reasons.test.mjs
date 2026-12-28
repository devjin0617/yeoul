// Demographic stress test, without economy, weather, disease or external calls.
import {lives,start} from './evolution.mjs'
import {dawn,initLife} from './living.mjs'
import {initialize} from './society.mjs'
import {setup} from './lab.mjs'
const noop=()=>{}
function experiment(n,seed,years){
 const s={t:0,auto:2,altar:{wishes:[]},stock:[55,55,15],forest:16,books:0,atlas:{seed,tiles:[{}]},people:Array.from({length:n},(_,i)=>({name:'주민'+i,ageDays:(20+i)*48,gender:i%2?'남':'여',hp:100,energy:90}))}
 setup(s);s.lab.mode=0;initLife(s);initialize(s);start(s)
 let generation=1
 for(let d=0;d<years*48;d++){
  s.t=d*24
  if(d)dawn(s,noop)
  if(!s.people.length||s.people.length>120)break
  for(const p of s.people)p.energy=90
  lives(s,noop)
  generation=Math.max(generation,...s.people.map(p=>p.generation))
 }
 return [seed,s.future.births,generation,s.people.length,s.future.peak,s.life.graves.map(p=>[p.gender,p.age,p.children,p.genes.family.toFixed(2)]),s.future.blocks]
}
for(const n of [2]){
 const rows=Array.from({length:+process.argv[2]||12},(_,i)=>experiment(n,7919*(i+1),+process.argv[3]||100))
 console.log(JSON.stringify(rows.filter(r=>r[3]===0)))
}
