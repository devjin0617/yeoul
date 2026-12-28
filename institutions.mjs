// A resident may name a new institution, what it supplies, and a voluntary activity.
// Units can only come from a validated material-consuming experiment.
const valid=x=>typeof x==='string'&&/^[가-힣 ]{2,24}$/.test(x)&&!!x.trim()
const conditions={휴식:p=>p.energy<70,교습:p=>p.skill<20,모임:p=>p.strain>0,창작:p=>true}
export function validateService(def){
 if(!def||Object.keys(def).sort().join()!=='activity,condition,need,unit'||!valid(def.activity)||!valid(def.unit)||
 !Object.hasOwn(conditions,def.condition)||!Number.isInteger(def.need)||def.need<1||def.need>6)throw Error('제도 설계 검토 필요')
 let units=0,uses=0
 for(let day=0;day<96;day++){
 if(day%2===0)units=Math.min(12,units+1)
 if(units>=def.need){units-=def.need;uses++}
 if(units<0||units>12)throw Error('제도 잔량 오류')
 }
 if(!uses)throw Error('제도 시험 미발동')
 return {...def,units:0,visits:0}
}
export function attend(s,p,a,roll,log){
 if(!s.auto||!s.lab.modules||a!==5||p.home||p.where||p.age<18||p.energy<30||p.ailment||p.source!=='생활 규칙')return a
 const options=s.lab.queue.filter(x=>x.state==='적용'&&x.service&&x.service.units>=x.service.need&&conditions[x.service.condition](p))
 if(!options.length||roll(s)>.04+.08*p.genes.curious)return a
 const e=options[Math.floor(roll(s)*options.length)],d=e.service
 d.units-=d.need;d.visits++
 p.source=d.activity+' · v'+e.id
 log('제도',p.name+' · '+d.activity+' · '+d.unit+' '+d.need+' 사용')
 if(d.condition==='휴식')return 4
 if(d.condition==='교습')p.skill++
 if(d.condition==='모임')p.strain--
 if(d.condition==='창작')s.books++
 return a
}
