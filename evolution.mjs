import {drives} from './instincts.mjs'
import {consider} from './relationships.mjs'
import {inspired} from './guidebook.mjs'
import {offspring} from './living.mjs'
import {stores,town,blocked,initialize} from './society.mjs'
export function roll(s){
 s.rng=(Math.imul(s.rng??s.atlas.seed,1664525)+1013904223)>>>0
 return s.rng/4294967296
}
const traits=['family','curious','solidarity','ambition','resilience']
const clip=x=>Math.min(1,Math.max(0,x))
function character(s,p,parents){
 if(p.genes)return
 p.genes={}
 for(const k of traits)p.genes[k]=parents?clip((parents[0].genes[k]+parents[1].genes[k])/2+(roll(s)-.5)*.3):roll(s)
 p.value=({family:'가족',curious:'탐구',solidarity:'공동체',ambition:'성취',resilience:'자유'})[traits.find(k=>p.genes[k]===Math.max(...Object.values(p.genes)))]
 p.skill=0;p.trauma=0;p.desire=0;p.children=0;p.coins=0
}
export function start(s){
 s.future??={births:0,losses:{},blocks:{},ideas:[],serial:0,climate:0,trend:[],peak:s.people.length}
 for(const p of s.people){character(s,p);if(!p.drives)drives(s,p,s.people,s.stock,false)}
}
export function climate(s,log){
 const f=s.future
 f.climate=Math.max(-5,Math.min(5,f.climate*.98+(roll(s)-.5)))
 const x=roll(s)+f.climate*.045+(s.life.season==='여름'?.08:0)
 s.weather=x>.88?'가뭄':x<.24?'비':x<.45?'흐림':'맑음'
 f.wet=s.weather==='비'?1+(f.wet||0):0
 f.dry=s.weather==='가뭄'?1+(f.dry||0):0
 if((f.wet>=3||f.dry>=3)&&roll(s)<.21){
 const flood=f.wet>0
 s.forest=Math.max(0,s.forest-7)
 for(const g of s.society.towns){
 const r=stores(s,g),k=flood?0:1,x=Math.ceil(r[k]*(g.buildings?.some(v=>v.kind==='저장')?.1:.35))
 r[k]-=x;log('재해',g.name+(flood?' 범람 · 식량 ':' 산불 · 식수 ')+x+' 손실')
 }
 }
}
function refuse(s,p,reason,log){
 const f=s.future
 f.blocks[reason]=(f.blocks[reason]||0)+1
 if(p.reason!==reason||p.prep)log('가족',p.name+' · '+(p.prep?'준비 '+p.prep+'일째 중단':'보류')+' · '+reason)
 p.reason=reason;p.prep=0
}
function family(s,p,q,r,log){
 if(p.pregnancy||q.pregnancy)return
 if(p.age<18||q.age<18||p.age>45||q.age>55){p.prep=0;p.reason=q.reason='연령 범위 밖';return}
 if(s.t<(p.next||0)){p.prep=0;p.reason=q.reason='양육 중';return}
 if(!p.willing||!q.willing||p.decline||q.decline){
 const reason=p.willing||q.willing?'자녀 계획 의사 미합치':'둘 다 계획 없음'
 if(p.prep||p.reason!==reason)refuse(s,p,reason,log)
 q.reason=reason;return
 }
 const why=p.home!==q.home?'거주지 분리':blocked(s,p,q)?'갈등':p.hp<70||q.hp<70?'건강':Math.min(...r.slice(0,2))<10?'식수·식량 부족':s.t<(p.next||0)?'양육 중':null
 if(why){q.reason=why;return refuse(s,p,why,log)}
 p.reason=q.reason='공동 계획 준비';p.prep=(p.prep||0)+1
 if(p.prep===1)log('가족',p.name+' · '+q.name+' 두 사람의 가족 계획 시작')
 if(p.prep<4)return
 if(roll(s)>.55)return refuse(s,p,'수태되지 않음',log)
 p.reason=q.reason='임신 중';p.prep=0;p.pregnancy={due:s.t+36*24,other:q.uid}
 log('가족',p.name+' 임신 · '+q.name+'와 양육 준비')
}
function deliver(s,p,log){
 const q=[...s.people,...s.life.graves].find(x=>x.uid===p.pregnancy.other)
 const child=offspring(s,[p,q])
 child.gender=roll(s)<.5?'여':'남'
 character(s,child,[p,q]);s.people.push(child);initialize(s)
 delete p.pregnancy;p.next=s.t+96*24
 p.children++;q.children++;s.future.births++;s.future.lastBirth=s.t
 log('세대',child.name+' 탄생 · '+p.name+' · '+q.name+'의 자녀 · '+child.generation+'세대')
}
export function lives(s,log){
 start(s)
 const f=s.future
 for(const p of [...s.people]){
 if(p.pregnancy?.due<=s.t)deliver(s,p,log)
 if(p.loss&&!p.mourning){p.trauma=Math.min(1,p.trauma+.35);p.mourning=1}if(!p.loss)p.mourning=0
 if(p.loss&&p.mourning===1&&s.auto&&p.genes.solidarity>roll(s)){log('문화',p.name+' · 세상을 떠난 이를 위한 추모의 시간');p.mourning=2}
 p.trauma=Math.max(0,p.trauma-.01)
 if(p.memory.length&&s.t-p.memory.at(-1).t>24*48&&roll(s)<.1)p.memory.pop()
 if(p.partner&&!s.people.some(q=>q.uid===p.partner)){p.partner=null;p.union='사별';p.prep=0}
 }
 const fertile=s.people.filter(p=>p.age>=18&&p.age<=(p.gender==='여'?45:55))
 const young=s.people.filter(p=>p.age<18)
 const expect=s.people.filter(p=>p.pregnancy).length
 const paired=fertile.filter(p=>p.gender==='여'&&fertile.some(q=>q.uid===p.partner&&q.home===p.home))
 const noPair=!fertile.some(p=>fertile.some(q=>q.gender!==p.gender&&p.home===q.home))
 const years=Math.floor((s.t-(f.lastBirth||0))/1152)
 const singleCohort=young.length>=2&&new Set(young.map(p=>p.gender)).size===1
 const warning=expect?'임신 중':noPair?(young.length?'성년이 될 다음 세대를 기다리는 중':'현재 같은 마을에 가족 계획이 가능한 두 성인이 없음'):singleCohort&&!fertile.some(p=>p.born!=null)?'다음 세대의 성비가 한쪽으로 몰림 · 돌봄과 장기 전망 검토':years>=3&&!paired.length?'가족 계획 연령이 겹치는 동거 가구 없음':years>=5&&!young.length?'5년 이상 출생 없이 미성년 주민도 없음':years>=10?'10년 이상 새 출생 없음':''
 if(warning&&warning!==f.watch?.warning)log('세대 전망',warning)
 f.watch={eligible:paired.length,joint:paired.filter(p=>p.willing&&fertile.some(q=>q.uid===p.partner&&q.willing)).length,warning,young:young.length,expect,years,pairs:s.people.filter(p=>p.partner).length/2}
 f.peak=Math.max(f.peak,s.people.length)
 if(!s.auto)return
 for(const g of s.society.towns){
 const all=s.people.filter(p=>p.home===g.tile),group=all.filter(p=>p.age>=18),r=stores(s,g)
 if(!all.length)continue
 const youth=all.length-group.length,working=group.filter(p=>p.age<55).length
 const risk=(!youth&&s.t-(s.future.lastBirth||0)>=48*24*3)||working<group.length*.45||(!youth&&group.some(p=>p.age>=34))
 for(const p of all)drives(s,p,all,r,risk)
 if(!group.length)continue
 g.forecast={youth,working,risk,ten:all.filter(p=>p.age<65).length}
 consider(s,g,all,group,r,risk,()=>roll(s),log)
 for(const p of group.filter(p=>p.gender==='여'&&p.partner)){
 const q=group.find(q=>q.uid===p.partner)
 if(!q)continue
 if(blocked(s,p,q)||p.strain>=9&&q.strain>=9){
 p.friction=(p.friction||0)+1
 if(p.friction>5&&roll(s)<.15){
 p.partner=q.partner=null;p.friction=0;p.union=q.union='이별';refuse(s,p,'관계 종료',log);log('관계',p.name+' · '+q.name+' 이별');continue
 }
 }else{
 p.friction=0
 if(p.union==='동거'&&p.bonds[q.uid]>=5&&roll(s)<.06){p.union=q.union='혼인';log('관계',p.name+' · '+q.name+' 혼인')}
 }
 family(s,p,q,r,log)
 }
 civic(s,g,group,all,r,log)
 }
}
// Proposals combine an observed need, a locally chosen investment and a measurable outcome.
function civic(s,g,group,all,r,log){
 const f=s.future, kids=all.filter(x=>x.age<18),hurt=all.filter(x=>x.ailment)
 g.buildings??=[];g.pressure??={}
 const has=k=>g.buildings.some(b=>b.kind===k)
 const stressed=group.filter(x=>x.strain>=4)
 const needs={저장:Math.min(r[0],r[1])<all.length*2||f.wet>=2,학교:kids.some(x=>x.age>=5&&x.skill<10),돌봄:kids.some(x=>x.age<5),의료:hurt.length>0,시장:group.filter(x=>x.owns).length>=3,항해:s.atlas.tiles.length>200&&group.some(p=>p.genes.curious>.65),지하:s.forest<8&&s.atlas.tiles.length>10,의회:g.disputes.length>0,예술:stressed.length||group.some(x=>x.trauma>.15),기록:g.forecast.risk||group.some(p=>inspired(s,p,'공동체'))}
 for(const [k,v] of Object.entries(needs))g.pressure[k]=Math.max(0,Math.min(14,(g.pressure[k]||0)+(v?1:-1)))
 if(g.reserveMeals>0&&r[0]<all.length*2&&r[0]<60){
 g.reserveMeals--;r[0]++;log('협력',g.name+' · 공동 비축식 한 끼 사용')
 }
 const pupil=kids.find(x=>x.age>=5&&x.skill<20)
 if(pupil){
 const tutor=group.find(p=>p.energy>20&&p.genes.solidarity+p.drives.전승*.002+roll(s)+(inspired(s,p,'전승')?.35:0)>(has('학교')?.65:1.25))
 if(tutor){
 pupil.mentor=tutor.name;pupil.skill++;pupil.lessons=pupil.skill;tutor.energy-=3
 if(pupil.skill===10)pupil.role=tutor.role
 if(pupil.skill%5===0)log('전승',tutor.name+' → '+pupil.name+' · '+tutor.role+' 수업 '+pupil.skill+'회')
 }
 }
 if(kids.length){
 const parent=group.find(p=>kids.some(k=>k.age<5&&k.parents?.includes(p.name)))
 if(parent){
 const helpers=group.filter(p=>p!==parent&&p.energy>35&&!p.ailment)
 const carer=helpers.find(p=>roll(s)<p.drives.양육*(has('돌봄')?.007:.003)+(inspired(s,p,'돌봄')?.2:0))||parent
 if(parent.support>0){
 parent.support--;log('협력',parent.name+' · 공동 육아 지원 사용')
 }else carer.energy=Math.max(0,carer.energy-5);carer.care=(carer.care||0)+1}
 }
 if(has('의료')&&hurt.length&&r[1]>6){hurt[0].ailment.left-=3;r[1]--}
 if(has('시장')){
 const buyer=group.find(p=>p.coins&&p.bag[0]===0)
 const seller=group.find(p=>p.bag[0]>1)
 if(buyer&&seller){buyer.coins--;seller.coins++;seller.bag[0]--;buyer.bag[0]++;log('거래',buyer.name+' → '+seller.name+' · 화폐 1개로 식량 1 구입')}
 }
 if(has('의회')&&g.law&&stressed.length>group.length/2&&roll(s)<.15){g.law=null;log('정치',g.name+' · 과반의 불만으로 지도부 교체 요구, 현행법 폐지')}
 if(has('예술')&&stressed.length&&r[0]>10&&roll(s)<.25){r[0]--;for(const p of stressed)p.strain--;log('문화',g.name+' · 주민 합동 벽화 제작, 긴장 완화')}
 if(group.some(p=>inspired(s,p,'기록')&&p.energy>45)&&roll(s)<.25)s.books++
 if(has('기록')&&g.forecast.risk)s.books+=group.length
 if(has('지하')&&r[2]<10&&roll(s)<.3){
 g.depth=(g.depth||0)+1;r[2]+=2;log('탐험',g.name+' 지하 '+g.depth+'층 조사 · 화석목 2 확보')
 }
 if(has('저장')&&r[0]<8&&g.cache){r[0]+=g.cache;g.cache=0}
 if(has('저장')&&r[0]>24&&(g.cache||0)<10){g.cache=(g.cache||0)+2;r[0]-=2}
 if(!s.lab.mode)return
 const candidate=group.find(p=>p.genes.curious+p.drives.자기실현*.002+roll(s)+(inspired(s,p,'실험')?.35:0)>1.2&&!p.ailment)
 if(!candidate)return
 const k=Object.keys(needs).filter(k=>!has(k)&&g.pressure[k]>=3).sort((a,b)=>g.pressure[b]-g.pressure[a])[0]
 if(!g.plan&&k&&roll(s)<.3){
 const reason={저장:'식량 부족 또는 집중호우',학교:'기술 교육 수요',돌봄:'영유아 양육 부담',의료:'치료 수요',시장:'개인 물자 증가',항해:'먼 곳에 대한 호기심',지하:'산림 부족',의회:'분쟁 누적',예술:'상실과 긴장',기록:'세대 단절 우려'}[k]
 const yes=group.filter(p=>p.genes.solidarity+p.drives.공동체존속*.002+roll(s)>.82||p===candidate).length
 const idea={id:++f.serial,kind:k,reason,by:candidate.name,t:s.t,yes,n:group.length,cost:3+Math.floor(candidate.genes.ambition*5),status:yes>group.length/2?'설계':'부결'}
 f.ideas.unshift(idea);f.ideas.length=Math.min(60,f.ideas.length)
 if(idea.status==='설계')g.plan={...idea}
 else g.pressure[k]=0
 log('제안',candidate.name+' · '+reason+' → '+k+' · 찬성 '+yes+'/'+group.length+' · '+idea.status)
 }
 const plan=g.plan
 if(!plan||plan.t===s.t||s.lab.mode!==2)return
 let status
 if(!g.pressure[plan.kind]||s.t-plan.t>720)status='수요·기한 재검토로 취소'
 else if(r[2]>=plan.cost&&candidate.energy>15){
 r[2]-=plan.cost;candidate.energy-=5
 if(roll(s)>.2){
 g.buildings.push({...plan,status:'운영',opened:s.t})
 if(plan.kind==='시장')for(const p of group)p.coins+=3
 status='운영'
 }else status='시험 실패'
 }else return
 const record=f.ideas.find(x=>x.id===plan.id)
 if(record)record.status=status
 log('제안',g.name+' · '+plan.kind+' · '+status+' · '+plan.by);delete g.plan
}
export function danger(s,p,fed,log){
 if(fed===false)p.hunger=(p.hunger||0)+1
 if(fed===true)p.hunger=Math.max(0,(p.hunger||0)-2)
 if(p.fatal)return
 if(p.hp===0&&p.hunger>=8)p.fatal='영양·식수 결핍'
 else if(s.t%24===21&&p.ailment?.pain>=4&&p.ailment.care===0&&p.hp<85&&roll(s)<.001*(1.3-p.genes.resilience))p.fatal=p.ailment.name
 if(p.fatal)log('위기',p.name+' 위독 · '+p.fatal)
}
