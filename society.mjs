const goods=['식량','식수','목재']
const day=s=>Math.floor(s.t/24)
const person=(s,id)=>s.people.find(p=>p.uid===id)
const place=(tile,name)=>({tile,name,stress:0,disputes:[],culture:[],faith:[],law:null,refusals:{},votes:0,lastVote:-100,trade:0})
export function initialize(s){
 s.society??={towns:[place(0,'여울')],trades:0,healed:0,conflicts:0,caravans:0}
 for(const p of s.people){
 p.home??=0;p.bag??=[0,0,0];p.strain??=0;p.loss??=0;p.joy??=0;p.scarcity??=[0,0,0];p.awe??=0
 }
}
export const town=(s,p)=>s.society.towns.find(g=>g.tile===p.home)??s.society.towns[0]
export const stores=(s,g)=>g.tile?g.stock:s.stock
const residents=(s,g)=>s.people.filter(p=>p.home===g.tile)
const key=(a,b)=>[a.uid,b.uid].sort((x,y)=>x-y).join('-')
const sat=n=>Math.min(12,Math.max(0,n))
function pick(s,p,salt){
 let x=Math.imul(s.atlas.seed+day(s)*3571+p.uid*2731+salt*461,0x45d9f3b)
 return ((Math.imul(x^(x>>>16),0x45d9f3b)>>>0)%100)
}
const trait=(s,p,n)=>pick({...s,t:0},p,n)
function tell(s,group,msg){
 for(const p of group){p.memory.unshift({t:s.t,msg});p.memory.length=Math.min(6,p.memory.length)}
}
function bond(a,b,amount){a.bonds[b.uid]=b.bonds[a.uid]=sat((a.bonds[b.uid]||0)+amount)}
export function blocked(s,a,b){return a.home!==b.home||town(s,a).disputes.some(f=>f.key===key(a,b))}
export function rebuff(s,a,b,why,log){
 if(!s.auto||blocked(s,a,b))return
 const g=town(s,a),k=key(a,b),old=g.refusals[k]
 const count=old&&day(s)-old.d<=10?old.count+1:1
 g.refusals[k]={count,d:day(s)}
 if(count<2||(!g.stress&&!a.strain)||pick(s,a,b.uid)>Math.min(88,20+count*10+a.strain*4))return
 const f={key:k,a:a.uid,b:b.uid,reason:why,since:day(s)}
 g.disputes.push(f);g.refusals[k].count=0;s.society.conflicts++
 bond(a,b,-3);a.strain=sat(a.strain+2);b.strain=sat(b.strain+1)
 const msg=g.name+' · '+a.name+'와 '+b.name+' · '+why+' 문제로 협력 중단'
 tell(s,[a,b],msg);log('갈등',msg)
}
export function harvest(s,p,k,amount,log){
 const g=town(s,p),r=stores(s,g),before=r[k]
 if(k<2&&before+amount>60){
 g.night??=[0,0]
 const capacity=3*residents(s,g).length
 g.night[k]=Math.min(capacity,g.night[k]+before+amount-60)
 }
 r[k]=Math.min(60,r[k]+amount)
 if(!s.auto||r[k]<=before||r[k]<9||p.bag[k]>=3||p.age<18)return
 if(!p.owns){
 if(!p.scarcity.some(v=>v>=3)||trait(s,p,5)<20||pick(s,p,k)>40)return
 p.owns=true;log('소유',p.name+' · 반복된 부족에 대비해 자기 생산물 일부를 따로 보관하기로 함')
 }
 if(g.law?.type==='reserve'&&r[k]<=13)return
 if(p.bag[k]===0||p.scarcity[k]>=2||pick(s,p,19)<28){r[k]--;p.bag[k]++}
}
export function meal(s,p,r){
 let fed=true;const g=town(s,p)
 for(const k of [0,1]){
 if(p.bag[k]&&r[k]<=3&&p.scarcity[k]>1)p.bag[k]--
 else if(r[k]>0)r[k]--
 else if(g.night?.[k])g.night[k]--
 else if(p.bag[k])p.bag[k]--
 else fed=false
 if(g.night?.[k]&&r[k]<60){g.night[k]--;r[k]++}
 }
 return fed
}
export function inherit(s,p,log){
 const g=town(s,p),r=stores(s,g)
 if(!p.bag?.some(Boolean))return
 const heir=s.people.find(q=>q.parents?.includes(p.name)&&q.home===p.home&&q.owns)
 for(let k=0;k<3;k++){
 const share=heir?Math.min(p.bag[k],3-heir.bag[k]):0
 if(heir)heir.bag[k]+=share
 r[k]=Math.min(60,r[k]+p.bag[k]-share);p.bag[k]=0
 }
 log('소유',p.name+'의 유품을 '+(heir?heir.name+'와 ':'')+g.name+' 공동 창고에 인계')
}
function market(s,g,group,log){
 for(const a of group){
 if(!a.owns)continue
 const want=[0,1,2].filter(k=>!a.bag[k]&&a.scarcity[k]>=2).sort((x,y)=>a.scarcity[y]-a.scarcity[x])[0]
 if(want==null)continue
 for(const b of group){
 if(a===b||!b.owns||!b.bag[want]||blocked(s,a,b))continue
 const give=[0,1,2].find(k=>a.bag[k]>b.bag[k]&&b.bag[k]<3&&(b.scarcity[k]>0||!b.bag[k]))
 if(give==null)continue
 if(b.bag[want]===1&&b.scarcity[want]>=2||pick(s,b,44+a.uid)>70+(b.bonds[a.uid]||0)){
 rebuff(s,a,b,goods[want]+' 교환 거절',log);break
 }
 a.bag[give]--;b.bag[give]++;b.bag[want]--;a.bag[want]++
 s.society.trades++;g.trade++;bond(a,b,1)
 const msg=g.name+' · '+a.name+'의 '+goods[give]+' 1 ↔ '+b.name+'의 '+goods[want]+' 1'
 log('거래',msg);tell(s,[a,b],msg);return
 }
 }
}
function mediation(s,g,group,log){
 for(const f of [...g.disputes]){
 const a=person(s,f.a),b=person(s,f.b)
 if(!group.includes(a)||!group.includes(b)||day(s)<=f.since)continue
 const mediator=group.find(q=>q!==a&&q!==b&&!blocked(s,q,a)&&!blocked(s,q,b)&&(q.role==='중재자'||q.uid===g.law?.leader))
 const chance=15+(group.some(p=>p.intent?.topic==='경청'&&p.intent.until>s.t)?15:0)+(mediator?35:0)+(g.stress<3?20:0)+(a.bonds[b.uid]||0)
 if(pick(s,a,27)>chance||pick(s,b,29)>chance)continue
 g.disputes=g.disputes.filter(q=>q!==f)
 s.society.healed++;bond(a,b,2)
 for(const p of [a,b]){p.strain=sat(p.strain-3);p.joy++}
 const msg=g.name+' · '+a.name+'와 '+b.name+' '+(mediator?mediator.name+'의 중재로':'서로 협의해')+' 화해 · 협력 재개'
 log('화해',msg);tell(s,[a,b],msg)
 }
}
function vote(s,g,voters,log){
 const d=day(s)
 if(voters.length<2)return
 if(g.law&&d-g.law.since>=18&&g.stress<=1&&!g.disputes.length){
 const end=voters.filter(p=>p.strain<3&&pick(s,p,84)<70)
 if(end.length>voters.length/2){log('정치',g.name+' · '+end.length+'/'+voters.length+'명 찬성으로 '+g.law.name+' 폐지');g.law=null;g.lastVote=d}
 return
 }
 if(g.law||d-g.lastVote<6||g.stress<5&&g.disputes.length<1)return
 const sponsor=voters.find(p=>(p.strain>=3||g.disputes.some(f=>[f.a,f.b].includes(p.uid)))&&pick(s,p,31)<55)
 if(!sponsor)return
 const type=g.disputes.length?'mediation':'reserve'
 const name=type==='reserve'?'공동 비축 우선제':'분쟁 조정인제'
 const yes=voters.filter(p=>p===sponsor||pick(s,p,35)<22+4*p.strain+(p.role==='중재자'?25:0)+(p.bonds[sponsor.uid]||0))
 g.lastVote=d;g.votes++
 const ok=yes.length>voters.length/2
 const ballot=voters.map(p=>p.name+(yes.includes(p)?' 찬성':' 반대')).join(', ')
 log('정치',g.name+' · '+sponsor.name+'의 '+name+' 제안 '+(ok?'가결':'부결')+' · '+ballot)
 for(const p of voters)p.dissent=sat((p.dissent||0)+(ok!==yes.includes(p)?2:-1))
 if(!ok)return
 const trust=p=>yes.reduce((n,q)=>n+(q.bonds[p.uid]||0),p.role==='중재자'?3:0)
 const leader=yes.sort((a,b)=>trust(b)-trust(a))[0]
 g.law={type,name,leader:leader.uid,since:d,voters:ballot}
 log('정치',g.name+' · '+leader.name+' 대표 선출 · '+(type==='reserve'?'재고 13 이하 공동 보관, 부족할 때 비축품 환원':'대표가 갈등 중재에 참여'))
}
function tradition(s,g,group,log){
 const r=stores(s,g),d=day(s)
 for(const faith of [false,true]){
 const field=faith?'faith':'culture',trad=g[field][0]
 const interested=group.filter(p=>faith?(p.loss||p.awe>=3)&&trait(s,p,57)>30:p.joy>=3||p.lessons>=3&&p.energy<35)
 if(interested.length<2||trad&&d-trad.last<8||!faith&&r[0]<=10)continue
 const participants=interested.filter(p=>pick(s,p,faith?78:77)<60)
 if(participants.length<2)continue
 const title=trad?.title||(faith?(participants.some(p=>p.loss)?'별빛 추모회':'비를 기다리는 샘의 모임'):(participants.some(p=>p.role==='기록가')?'마을 낭송회':'수확의 돌림노래'))
 const event=trad||{title,count:0,members:[],since:d}
 if(!trad)g[field].push(event)
 event.last=d;event.count++
 if(!faith)r[0]--
 for(const p of participants){
 if(!event.members.includes(p.uid))event.members.push(p.uid)
 if(faith){p.loss=0;p.awe=0;p.strain=sat(p.strain-2)}
 else{p.joy=0;p.energy=Math.min(100,p.energy+5)}
 }
 for(const p of participants.slice(1))bond(participants[0],p,1)
 const msg=g.name+' · '+participants.map(p=>p.name).join('·')+' · '+title+(trad?' 재개':' 결성')+(faith?' · 자발적 공동 기원':' · 식량 1 나눔')
 tell(s,participants,msg);log(faith?'신앙':'문화',msg)
 }
}
// Household consent is independent of the group's material pressure.
export function settle(s,g,group,log){
 if(g.tile||group.length<4||!s.atlas.camps||day(s)%12)return false
 const site=s.atlas.tiles.slice(1).filter(t=>t.camp&&!t.village&&t.plants>=8&&t.supply>=5)
   .sort((a,b)=>b.supply-a.supply)[0]
 if(!site)return false
 const agree=p=>p.hp>=80&&p.energy>=30&&!p.ailment&&!p.pregnancy&&!p.declineMove&&
  pick(s,p,402)<8+25*p.genes.curious+10*p.genes.ambition+(p.intent?.topic==='관찰'&&p.intent.until>s.t?18:0)
 const free=group.filter(agree)
 const pair=free.flatMap(p=>free.filter(q=>p.uid<q.uid&&!blocked(s,p,q)&&
   (p.partner===q.uid&&q.partner===p.uid||!p.partner&&!q.partner&&(p.bonds[q.uid]||0)>=4)).map(q=>[p,q]))[0]
 if(!pair)return false
 const kids=s.people.filter(k=>!k.home&&k.age<18&&pair.some(p=>k.parents?.includes(p.name)))
 const reason=kids.some(k=>k.ailment||k.declineMove||k.parents.some(n=>s.people.some(p=>p.name===n&&!pair.includes(p))))?'돌봄 가구 분리 위험':
  group.filter(p=>!pair.includes(p)&&pick(s,p,403)<55+10*p.genes.solidarity).length*2<=group.length-2?'분가 과반 동의 부족':null
 const members=[...pair,...kids],food=Math.max(10,4*members.length),rest=s.people.filter(p=>!p.home).length-members.length
 if(reason||s.stock[2]<16||Math.min(...s.stock.slice(0,2))<food+Math.max(12,rest*2)){
  log('제약','분가 검토 · '+(reason||'두 마을의 물자 부족'));return false
 }
 const tile=s.atlas.tiles.indexOf(site),name=site.land+'마을 '+(++s.life.colony)
 const child=place(tile,name);child.stock=[food,food,6]
 for(let i=0;i<3;i++)s.stock[i]-=child.stock[i]
 site.village=name;s.society.towns.push(child)
 for(const p of members){p.home=p.where=tile;delete p.pledge}
 g.disputes=g.disputes.filter(x=>!members.some(p=>p.uid===x.a||p.uid===x.b))
 log('독립',members.map(p=>p.name).join(' · ')+' 자율 분가 → '+name+' · 식량과 물 각 '+food)
 return true
}
function branch(s,g,group,log){
 if(settle(s,g,group,log))return
 if(g.tile||group.length<4)return
 const willing=group.filter(p=>!p.partner&&!p.pregnancy&&p.energy>=20&&p.hp>=80&&((p.dissent||0)>=3||p.strain>=7&&g.stress>=6&&p.bag[0]+p.bag[1]<2)&&!s.people.some(q=>q.age<18&&q.parents?.includes(p.name))&&pick(s,p,82)<55)
 const a=willing.find(p=>willing.some(q=>p!==q&&!blocked(s,p,q)&&(p.bonds[q.uid]||0)>=3))
 const b=willing.find(p=>a&&a!==p&&!blocked(s,a,p)&&(a.bonds[p.uid]||0)>=3)
 if(!a||!b||s.stock[0]<12||s.stock[1]<12||s.stock[2]<12)return
 const consent=group.filter(p=>p!==a&&p!==b&&pick(s,p,93)<45+((p.bonds[a.uid]||0)+(p.bonds[b.uid]||0))*2)
 if(consent.length*2<=group.length-2)return
 const site=s.atlas.tiles.slice(1).filter(t=>t.camp&&!t.village&&t.plants>=6&&t.supply>=4).sort((x,y)=>y.supply-x.supply)[0]
 if(!site)return
 const id=s.atlas.tiles.indexOf(site),name=site.land+'마을 '+(++s.life.colony)
 const child=place(id,name);child.stock=[4,4,6]
 for(const k of [0,1,2])s.stock[k]-=child.stock[k]
 s.society.towns.push(child);site.village=name
 for(const p of [a,b]){p.home=p.where=id;p.strain=p.dissent=0;delete p.pledge}
 g.disputes=g.disputes.filter(f=>![a.uid,b.uid].some(id=>id===f.a||id===f.b))
 const msg=a.name+'와 '+b.name+' · 기존 운영에 대한 불만과 생활 부담으로 '+name+' 독립 · 자체 창고와 의사결정 시작'
 log('독립',msg);tell(s,[a,b],msg)
}
function caravans(s,g,group,log){
 if(!g.tile||!group.length)return
 const home=residents(s,s.society.towns[0]).find(p=>p.age>=18&&p.energy>=20)
 if(!home||!group.some(p=>p.energy>=20&&pick(s,p,97)<45)||pick(s,home,98)>65)return
 const a=s.stock,b=g.stock
 const k=a.findIndex((v,i)=>v>14&&b[i]<7),j=b.findIndex((v,i)=>v>14&&a[i]<7)
 if(k<0||j<0||k===j)return
 a[k]--;b[k]++;a[j]++;b[j]--;s.society.caravans++
 log('거래','여울의 '+goods[k]+' 1 ↔ '+g.name+'의 '+goods[j]+' 1 · 마을 간 교역')
}
export function society(s,log){
 initialize(s)
 if(!s.auto)return
 for(const g of s.society.towns){
 const r=stores(s,g)
 g.low=r.map((v,k)=>Math.min(v,g.low?.[k]??60))
 }
 if(s.t%24!==14)return
 for(const g of [...s.society.towns]){
 const all=residents(s,g),r=stores(s,g),group=all.filter(p=>p.age>=18&&p.where===g.tile)
 g.disputes=g.disputes.filter(f=>all.some(p=>p.uid===f.a)&&all.some(p=>p.uid===f.b))
 if(g.law&&!all.some(p=>p.uid===g.law.leader)){log('정치',g.name+' · 대표 부재로 재논의 필요');g.law=null}
 for(const [k,f] of Object.entries(g.refusals))if(day(s)-f.d>10)delete g.refusals[k]
 if(!all.length)continue
 const low=g.low;g.low=[...r]
 const tight=Math.min(low[0],low[1])<all.length
 g.stress=sat(g.stress+(tight?2:-1))
 for(const p of group){
 for(let k=0;k<3;k++)p.scarcity[k]=sat(p.scarcity[k]+(low[k]<all.length+1?2:-1))
 p.strain=sat(p.strain+(tight?2:-1)+(p.energy<22?1:0))
 if(s.weather==='가뭄'&&low[1]<all.length)p.awe=sat(p.awe+1)
 if(g.law?.type==='reserve')for(let k=0;k<2;k++)if(r[k]<5&&p.bag[k]>1){p.bag[k]--;r[k]++;log('소유',p.name+' · 공동 비축법에 따라 '+goods[k]+' 1 환원')}
 }
 if(group.length>=2){market(s,g,group,log);mediation(s,g,group,log);vote(s,g,group,log);tradition(s,g,group,log);branch(s,g,group,log)}
 caravans(s,g,group,log)
 }
}
