// Scores influence individual decisions. A current refusal always cancels a joint plan.
import {blocked} from './society.mjs'
const clip=x=>Math.max(0,Math.min(1,x))
export function consider(s,g,all,group,r,risk,random,log){
 const adults=group.filter(p=>p.age>=18),children=all.length-adults.length
 const care=g.buildings?.some(x=>x.kind==='돌봄')
 const dependents=all.filter(x=>x.age<18)
 const load=x=>x.age<5?1:x.age<12?.6:.25
 const pressure=dependents.reduce((n,x)=>n+load(x),0)/Math.max(1,adults.length)
 const reserve=Math.min(r[0],r[1])
 for(const p of adults){
  p.futurePlan=p.decline?'유보':p.drives.세대계승>=55?'가족':p.drives.전승>=60?'전승':'탐색'
  const q=adults.find(q=>q.uid===p.partner)
  const trust=Math.min(1,(p.bonds[q?.uid]||0)/12)
  const security=clip(reserve/Math.max(12,Math.min(50,all.length*2)))
  const strain=p.trauma*.26+p.strain*.018+(1-security)*.18
  p.outlook=clip(.96*(p.outlook??.5)+.04*(.24+.4*security+.2*trust+.14*random()-strain))
  p.interest=clip(.1+.0015*p.drives.애착+.33*p.genes.solidarity+.25*p.outlook+.14*random()-strain)
  const careLoad=dependents.filter(x=>x.parents?.includes(p.name)).reduce((n,x)=>n+load(x),0)
  // Crowd pressure reflects lived shortages, not population alone.
  const crowd=clip((1-security)*.55+(g.stress||0)/24)
  p.desire=clip(.05+.0014*p.drives.세대계승+.36*p.genes.family+.1*p.genes.solidarity+.2*p.outlook+.16*trust+(care?.06:0)+(risk?.04:0)-.058*careLoad/(1+(p.support||0))-.032*p.children-.46*crowd-.105*pressure-.2*Math.max(0,pressure-1.5)-strain)
  if(q&&p.hp>=70&&security>.75&&trust>.5&&careLoad<2)p.desire=clip(p.desire+.055)
  if(p.partner!==p.considered||s.t>=(p.review??0)||p.hp<55||p.decline){
   const prior=p.willing
   p.considered=p.partner
   p.review=s.t+24*(16+Math.floor(random()*17))
   p.willing=!!q&&!p.decline&&p.hp>=55&&random()<p.desire
   if(q&&prior!==p.willing&&!p.pregnancy)log("가족",p.name+" · 자녀 계획 "+(p.willing?"희망":"보류")+" · 양육 부담 "+careLoad.toFixed(1)+" · 건강 "+p.hp)
  }
  p.dream=risk&&p.genes.solidarity>.45?'다음 세대에 기술 전수':p.value==='가족'?'가족과 살 집':p.value==='탐구'?'미지의 땅 조사':p.value==='성취'?'대표가 되기':'생활 안정'
 }
 const free=adults.filter(p=>!p.partner&&!p.pregnancy)
 for(const p of free)p.waitMeet=Math.min(100,(p.waitMeet||0)+1)
 for(let i=free.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[free[i],free[j]]=[free[j],free[i]]
 }
 const seen=new Set()
 for(const p of free){
  if(p.partner||seen.has(p))continue
  const options=free.filter(q=>!seen.has(q)&&p.gender!==q.gender&&!q.partner&&!blocked(s,p,q))
  if(!options.length){p.reason='현재 만날 상대 없음';continue}
  p.reason='서로 알아가는 중'
  if(random()>.12+.0015*p.drives.애착)continue
  const score=q=>Math.min(6,p.bonds[q.uid]||0)-Math.abs(q.age-p.age)*.22+
    (p.futurePlan===q.futurePlan?2:0)+(p.value===q.value?1:0)+Math.min(2,(q.waitMeet||0)/10)
  const q=options.sort((a,b)=>score(b)-score(a))[0]
  p.waitMeet=q.waitMeet=0;seen.add(p);seen.add(q)
  const affection=Math.min(12,(p.bonds[q.uid]||0)+1)
  p.bonds[q.uid]=q.bonds[p.uid]=affection
  if(affection<3)continue
  const accept=x=>!x.declineUnion&&random()<clip(x.interest+.22*affection/12)
  const a=accept(p),b=accept(q)
  if(!a||!b){
   p.reason=q.reason='동거 의사 미합치'
   s.future.blocks[p.reason]=(s.future.blocks[p.reason]||0)+1
   continue
  }
  p.partner=q.uid;q.partner=p.uid;p.union=q.union='동거';p.reason=q.reason='가족 계획 검토 전'
  p.willing=q.willing=false;p.review=q.review=s.t
  log('관계',p.name+' · '+q.name+' 서로 동거에 동의 · 자녀 계획은 따로 결정')
 }
}
