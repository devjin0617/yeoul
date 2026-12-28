import {inherit,blocked,rebuff,town,stores} from './society.mjs'
const given=['하늘','다온','가람','누리','보람','이슬','소담','산들','노을','해솔','여름','시내','두리','해인','겨울','바다']
const roles=['개척가','기록가','자연학자','장인','중재자','농부']
const needs=['식량 마련','식수 확보','목재 비축','공동 연구']
export function identify(s,p){
 const l=s.life
 if(!p.uid)p.uid=++l.serial
 p.generation??=1
 p.ageDays??=p.born!=null?Math.max(p.grown?18*l.year:0,Math.floor((s.t-p.born)/24)):(p.arrival!=null?24:23+p.uid)*l.year+(p.arrival!=null?0:Math.floor(s.t/24))
 p.age=Math.floor(p.ageDays/l.year)
 p.lifespan??=Math.max(p.age+8,72+((Math.imul(s.atlas.seed+p.uid*313,7187)>>>0)%19))
 p.role??=roles[(s.atlas.seed+p.uid)%roles.length]
 p.memory??=[];p.bonds??={};p.goal??='마을 관찰'
 p.roots??=(p.parents||[]).map(n=>[n,1])
}
export function initLife(s){
 s.life??={year:48,serial:0,graves:[],arrivalDay:Math.floor(s.t/24),season:'봄',colony:0}
 for(const p of s.people)identify(s,p)
 s.lab.prayers??=1
 s.lab.modules??=1
 s.lab.visitors=0
}
export function adults(s){return s.people.filter(p=>p.age>=18)}
export function pair(s,wish=true){
 const candidates=s.people.filter((p,i)=>p.age>=18&&p.age<=49&&p.hp>=80&&(!wish||(s.altar.wishes[i]?.[3]?.days>=5&&s.altar.wishes[i][3].power>=80)))
 for(const a of candidates)for(const b of candidates){
 if(a.home!==b.home||a.gender===b.gender)continue
 return [a,b]
 }
 return []
}
function unique(s){
 const used=new Set([...s.people,...s.life.graves].map(p=>p.name))
 return given.find(n=>!used.has(n))||given[s.life.serial%given.length]+(s.life.serial+1)
}
export function offspring(s,parents){
 const roots=new Map()
 for(const p of parents)for(const [n,d] of [[p.name,0],...p.roots])if(d<3)roots.set(n,Math.min(d+1,roots.get(n)??4))
 const p={name:unique(s),gender:(s.atlas.seed+s.life.serial)%2?'여':'남',energy:90,hp:100,act:4,idea:0,source:'가족 돌봄',where:0,born:s.t,generation:1+Math.max(...parents.map(a=>a.generation)),parents:parents.map(a=>a.name),roots:[...roots],grown:false}
 identify(s,p);p.home=p.where=parents[0].home||0;return p
}
function remember(p,t,msg){
 p.memory.unshift({t,msg});p.memory.length=Math.min(6,p.memory.length)
}
export function dawn(s,log){
 const day=Math.floor(s.t/24),l=s.life
 l.season=['봄','여름','가을','겨울'][Math.floor(day/12)%4]
 for(let i=s.people.length-1;i>=0;i--){
 const p=s.people[i]
 p.age=Math.floor(++p.ageDays/l.year)
 if(p.age>=18&&p.grown===false){p.grown=true;log('세대',p.name+' 성년 · 마을 활동 시작')}
 if(!p.fatal&&p.age<p.lifespan)continue
 const cause=p.fatal||'노환';s.future.losses[cause]=(s.future.losses[cause]||0)+1
 if(p.pregnancy)log('가족',p.name+' 사망으로 임신 종료')
 const msg=p.name+' '+p.age+'세 별세 · '+cause+' · '+p.generation+'세대 · '+p.role
 inherit(s,p,log)
 l.graves.push({...p,died:s.t,cause})
 log('추모',msg)
 s.people.splice(i,1);s.altar.wishes.splice(i,1);s.choices=[]
 for(const q of s.people){if(q.partner===p.uid||q.parents?.includes(p.name)||q.bonds[p.uid]>=4)q.loss=1;remember(q,s.t,msg);delete q.bonds[p.uid]}
 }
 if(!s.people.length){s.paused=1;log('추모','마지막 주민이 세상을 떠나 세계가 정지했습니다.');return}

}
export function exchange(s,log,write){
 if(!s.auto||s.t%24!==15)return
 for(const g of s.society.towns)talk(s,g,log,write)
}
function talk(s,g,log,write){
 const people=adults(s).filter(p=>p.home===g.tile&&p.where===g.tile),d=Math.floor(s.t/24)
 if(people.length<2)return
 const a=people[d%people.length],b=people[(d+1+Math.floor(d/people.length)%(people.length-1))%people.length]
 if(blocked(s,a,b))return
 const scarce=stores(s,g).map((v,i)=>({v,i})).sort((x,y)=>x.v-y.v)[0]
 const concerned=a.scarcity.indexOf(Math.max(...a.scarcity))
 const task=scarce.v<10?scarce.i:a.scarcity[concerned]>=3?concerned:3
 const bond=a.bonds[b.uid]||0,rest=b.energy<16||b.strain>4&&b.goal!==needs[task]&&(b.energy<34||task<3&&b.scarcity.some((v,k)=>k!==task&&v>b.scarcity[task]))
 const topic=needs[task],response=rest?'잠깐 쉬고 다음에 돕고 싶어.':bond>=3?'지난번처럼 같이 해보자.':'내가 도울게.'
 a.goal=topic
 const msg=a.name+' “'+(task===3?'우리가 배운 걸 다음 세대에 기록할까?':topic+'에 힘을 보태 줄래?')+'” '+b.name+' “'+response+'”'
 log('대화',msg)
 for(const p of [a,b])remember(p,s.t,msg)
 if(rest&&task!==3)rebuff(s,a,b,needs[task]+' 부담',log)
 if(!rest){
 b.goal=topic;b.pledge={task,until:s.t+10,with:a.uid}
 a.bonds[b.uid]=b.bonds[a.uid]=Math.min(12,bond+1)
 }
 if(!rest&&bond>=2&&a.generation!==b.generation&&d%3===0){
 const junior=a.generation>b.generation?a:b,mentor=junior===a?b:a
 junior.mentor=mentor.name;junior.lessons=Math.min(20,(junior.lessons||0)+1)
 log('전승',mentor.name+' → '+junior.name+' · '+mentor.role+'의 경험 전수 '+junior.lessons+'회')
 }
 if(s.lab.modules&&s.lab.mode===2&&d%14===0&&s.life.lastRequest!==d&&bond>=2){
 s.life.lastRequest=d
 const reason=task===3?'세대가 함께 쌓은 지식을 보존하고 싶어요.':topic+'의 어려움이 반복돼요.'
 write(a.name,'소망',reason+' 우리만의 새 제도를 연구해 주세요.')
 }
}
export function cooperate(s,p,a,log){
 const q=p.pledge
 if(!q||s.t>q.until||p.energy<20||a===4||p.source==='Codex'||!s.people.some(x=>x.uid===q.with&&!blocked(s,p,x))||Math.min(...stores(s,town(s,p)).slice(0,2))<5)return a
 delete p.pledge
 p.source='협력 약속'
 const task=q.task===3||q.task===2&&!s.forest?5:q.task
 const r=stores(s,town(s,p));p.joy=satJoy(p.joy);const mate=s.people.find(x=>x.uid===q.with);mate.joy=satJoy(mate.joy)
 if(p.lessons>=3&&task<2)r[task]=Math.min(60,r[task]+1)
 log('협력',p.name+' · '+needs[q.task]+' 약속 이행')
 return task
}

function satJoy(n){return Math.min(12,(n||0)+1)}
