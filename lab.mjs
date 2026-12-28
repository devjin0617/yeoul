import {validateService} from './institutions.mjs'
import {install,execute,unload} from './forge.mjs'
import {compute,testProgram} from './machine.mjs'
import {engineer} from './mind.mjs'
import {invent} from './mind.mjs'
const keys=['food','water','wood','energy','forest','plants','animals','morale','learning','care','trust','relief','commons'],caps=[60,60,60,100,24,24,16,12,20,12,12,6,8]
const labels=['식량','물','목재','기력','숲','식생','동물','공동체 사기','기술 전승','요양 지원','이웃 신뢰','공동 육아','공동 비축']
const name=k=>labels[keys.indexOf(k)]
const limit=k=>caps[keys.indexOf(k)]
const int=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
function exact(obj,fields){return obj&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).sort().join()===fields}
export function validate(p){
 check(exact(p,'amount,gain,interval,spend,when'),'허용된 세계 규칙 범위 밖')
 check(keys.slice(0,3).includes(p.spend)&&keys.includes(p.gain)&&p.gain!==p.spend,'효과 또는 비용 검토 필요')
 check(int(p.amount,1,2)&&int(p.interval,1,5),'수량 또는 주기 초과')
 check(Array.isArray(p.when)&&int(p.when.length,1,2)&&p.when.every(c=>Array.isArray(c)&&c.length===3&&keys.includes(c[0])&&['gt','lt'].includes(c[1])&&int(c[2],1,limit(c[0])-1)),'발동 조건 검토 필요')
}
export function read(s){
 const adult=s.people.filter(p=>p.born==null||p.grown).sort((a,b)=>a.energy-b.energy)[0]||{energy:0}
 const stressed=s.people.filter(p=>p.age>=18).sort((a,b)=>b.strain-a.strain)[0]
 const site=s.atlas.tiles.slice(1).reduce((a,b)=>!a||a.plants+a.animals>b.plants+b.animals?b:a,null)
 const student=s.people.find(p=>p.age>=5&&p.age<18&&p.skill<20)
 const patient=s.people.find(p=>p.ailment?.left>2)
 const neighbors=s.people.filter(p=>p.age>=18&&!p.home&&!p.ailment)
 const first=neighbors.find(p=>p.strain>2||p.trauma>.1),second=neighbors.find(p=>first&&p!==first&&(first.bonds[p.uid]||0)<8)
 const caregiver=s.people.find(p=>p.age>=18&&!p.home&&s.people.some(k=>!k.home&&k.age<5&&k.parents?.includes(p.name)))
 const village=s.society.towns[0]
 return {caregiver,village,adult,site,stressed,student,patient,first,second,v:{relief:caregiver?Math.min(6,caregiver.support||0):6,commons:Math.min(8,village.reserveMeals||0),learning:student?.skill??20,care:patient?Math.max(0,12-patient.ailment.left):12,trust:second?first.bonds[second.uid]||0:12,disputes:s.society.towns.reduce((n,g)=>n+g.disputes.length,0),villages:s.society.towns.length,owners:s.people.filter(p=>p.owns).length,morale:12-(stressed?.strain||0),food:s.stock[0],water:s.stock[1],wood:s.stock[2],energy:adult.energy,forest:s.forest,plants:site?.plants??0,animals:site?.animals??0}}
}
function run(v,p){
 if(v[p.spend]<=12||v[p.gain]>=limit(p.gain)||!p.when.every(([k,c,n])=>c==='lt'?v[k]<n:v[k]>n))return 0
 const delta=Math.min(p.amount,limit(p.gain)-v[p.gain])
 v[p.spend]--;v[p.gain]+=delta
 return delta
}
function bounds(v){check(keys.every(k=>int(v[k],0,limit(k))),'세계 수치 한도 위반')}
function text(p){
 return p.when.map(([k,c,n])=>name(k)+' '+n+(c==='lt'?' 미만':' 초과')).join(' 및 ')+' · '+p.interval+'일마다 '+name(p.spend)+' 1 → '+name(p.gain)+' 최대 '+p.amount
}
export function trial(p,world,other){
 validate(p)
 check(!other.some(q=>q.spend===p.gain&&q.gain===p.spend),'기존 실험과 대상 중복 또는 순환')
 let hits=0
 for(const initial of [world,{...world,[p.spend]:40,[p.gain]:4},...[0,0.25,0.6,1].map(f=>Object.fromEntries(keys.map(k=>[k,Math.floor(limit(k)*f)])))]){
 const v=structuredClone(initial)
 for(let d=0;d<32;d++){
 bounds(v)
 for(const q of [...other,p]){
 if(d%q.interval)continue
 const before=v[q.spend],delta=run(v,q)
 check(!delta||v[q.spend]>=12&&before-v[q.spend]===1,'비축량 손실')
 if(q===p&&delta)hits++
 bounds(v)
 }
 for(const [i,k] of keys.entries())v[k]=Math.max(0,Math.min(limit(k),v[k]+((d+i)%5)-2))
 }
 }
 check(hits>0,'시험에서 효과가 나타나지 않음')
 return hits
}
const phase=(e,state,note,s,log)=>{
 if(['철회','종료','보류'].includes(state))unload(e.id)
 e.state=state;e.note=note;e.changed=s.t
 log('발명','v'+e.id+' '+e.by+' · '+(e.title||e.observation)+' · '+state+' · '+note)
}
export function setup(s){
 s.lab??={prayers:1,modules:1,mode:2,period:3,field:0,study:1,next:s.t+24,serial:0,queue:[],samples:[],last:''}
}
function observe(s,log){
 const l=s.lab,{v}=read(s)
 l.samples.push(v);l.samples=l.samples.slice(-7)
 if(s.t<l.next)return
 l.next=s.t+24*l.period
 const waiting=l.queue.filter(e=>e.state==='대기')
 const candidates=keys.flatMap(k=>{
 const avg=Math.round(l.samples.reduce((a,b)=>a+(b[k]??limit(k)),0)/l.samples.length),cap=limit(k)
 if(['care','learning','trust','relief','commons'].includes(k)&&(!s.lab.modules||v[k]===cap))return []
 if(k==='morale'&&(!s.lab.modules||avg>7))return []
 if(k==='commons'&&Math.min(s.stock[0],s.stock[1])>=20&&!s.society.towns[0].stress)return []
 const ratio=avg/cap,excess=ratio>.75&&keys.indexOf(k)<3
 const urgency=Math.round((excess?ratio*.78:1-ratio)*85)+Math.min(15,Math.abs(v[k]-avg))
 return waiting.some(e=>e.target===k)||l.last===k?[]:[{k,avg,urgency,excess}]
 }).sort((a,b)=>b.urgency-a.urgency)
 const c=candidates[0]
 if(!c||c.urgency<30||!s.people.some(p=>p.age>=18))return

 const adults=s.people.filter(p=>p.born==null||p.grown)
 const by=adults[(l.serial+s.atlas.seed)%adults.length].name
 const observation=name(c.k)+' 최근 '+l.samples.length+'일 평균 '+c.avg+'/'+limit(c.k)+' · '+(c.excess?'남는 자원을 활용할 방법':'회복과 유지 방법')+' 연구'
 const e={id:++l.serial,by,created:s.t,priority:c.urgency,target:c.k,excess:c.excess,observation,snapshot:v,uses:0,total:0}
 l.last=c.k;l.queue.push(e);phase(e,'대기','현장 관찰에서 연구 과제 선정',s,log)
}
export function score(e,s){return e.priority+Math.floor((s.t-e.created)/48)}
export function candidate(s){
 return s.lab.queue.filter(e=>e.state==='대기'&&(!(e.request||e.operator)||s.lab.modules)).sort((a,b)=>score(b,s)-score(a,s)||a.created-b.created)[0]
}
function cycle(old,p){
 const next=new Set([p.gain])
 for(let n=0;n<3;n++)for(const e of old)if(next.has(e.program.spend))next.add(e.program.gain)
 return next.has(p.spend)
}
// Compare alternatives with identical initial resources, no mutation of either program.
export function compare(p,v){
 let total=0,cost=0
 for(const rain of [0,1]){
 const copy={...v,[p.gain]:0},memo=[0,0,0]
 let mem=memo,last=-10
 for(let d=0;d<48;d++){
 let fire=true
 if(p.source){const out=compute(p,copy,mem,d,rain,6);mem=out.mem;fire=out.pulse}
 if(!fire||d-last<p.interval)continue
 const n=run(copy,p.source?{...p,when:[]}:p)
 if(n){last=d;cost++;total+=n}
 }
 }
 return {total,cost}
}
const active=s=>s.lab.queue.filter(e=>e.state==='적용')
export function rollback(s,id,log){
 const e=active(s).find(e=>e.id===id)
 if(!e)return false
 phase(e,'철회','이후 효과 중단 · 과거 상태 유지',s,log);return true
}
export async function evaluate(s,e,a,log,signal){
 try{
 check(exact(a,'program,success,title,why')&&['title','why','success'].every((k,i)=>typeof a[k]==='string'&&a[k].trim().length>=2&&a[k].length<=[40,120,100][i]&&!/[<>\x00-\x1f]/.test(a[k])),'응답 형식 검토 필요')
 e.title=a.title;e.why=a.why;e.success=a.success
 check(!/https?|비밀|로그인|네트워크|인증|서버|호스트|개인정보|권한|파일|명령|인터넷|쉘|셸|출산|해킹|결제|codex|system|network|password|shell|token|secret/i.test([a.title,a.why,a.success].join(' ')),'보안 또는 운영 범위 검토 필요')
 const mod=!!e.module
 if(mod&&a.program?.service){
 const {service,...program}=a.program
 e.service=validateService(service)
 a={...a,program}
 }
 if(!mod)validate(a.program)
 else{
 const hits=testProgram(a.program,read(s).v)
 e.test='격리 모듈 7개 환경 × 64일 · '+hits+'회 발동'
 e.mem=[0,0,0]
 }
 e.program=structuredClone(a.program);e.summary=mod?'세계 모듈 · '+name(e.program.spend)+' 1 → '+name(e.program.gain)+' 최대 '+e.program.amount+' · 최소 '+e.program.interval+'일 간격':text(e.program)
 check(e.excess?e.program.spend===e.target:e.program.gain===e.target,'과제와 실제 효과 불일치')
 check(!['plants','animals'].includes(e.program.gain)||s.atlas.tiles.length>1,'발견된 서식지 없음')
 const old=active(s)
 check(!cycle(old,e.program),'자원 순환 위험')
 const rivals=old.filter(x=>x.program.gain===e.program.gain)
 if(rivals.length){
 const mine=compare(e.program,read(s).v)
 const baseline=read(s).v
 const others=rivals.map(x=>compare(x.program,baseline))
 e.comparison='격리 48일 × 2 · 효과/비용 '+mine.total+'/'+mine.cost+' · 기존 '+others.length+'건 중 최고 '+Math.max(...others.map(x=>x.total))

 check(!rivals.some(x=>!e.service&&!x.service&&JSON.stringify(x.program)===JSON.stringify(e.program)),'동일 규칙 · '+e.comparison)
 }
 if(!mod){
 const hits=trial(e.program,read(s).v,old.filter(x=>!x.module&&x.program.gain!==e.program.gain).map(x=>x.program))
 e.test='6개 환경 × 32일 · '+hits+'회 효과 확인'
 }

 if(mod){
 e.testWorld=read(s).v;await install(e,e.program,e.testWorld)
 signal?.throwIfAborted()
 e.test+=' · 서버 소스 교차 검증 통과'
 }
 e.start=s.t;e.last=-1
 phase(e,'적용',e.test,s,log)
 }catch(err){
 const reason=err.message.slice(0,90)
 log('제약','연구 v'+e.id+' · '+reason);phase(e,'보류',reason,s,log)
 if(['시험 효과 없음','시험에서 효과가 나타나지 않음','자원 순환 위험'].includes(reason))alternative(s,e,log)
 }
}
function act(s,e,log){
 try{
 if(!e.module)validate(e.program)
 const p=e.program

 const {caregiver,village,adult,site,stressed,student,patient,first,second,v}=read(s)
 bounds(v)
 if(['plants','animals'].includes(p.gain)&&!site)throw Error()
 if(e.module){
 if(!s.lab.modules)return
 const out=e.file?execute(e,v,Math.floor(s.t/24),s.weather==='비',s.people.length):compute(p,v,e.mem,Math.floor(s.t/24),s.weather==='비',s.people.length)
 e.mem=out.mem
 if(!out.pulse)return
 }
 if(e.last>=0&&s.t-e.last<24*p.interval)return
 const worker=s.people.find(p=>!p.home&&p.age>=18&&p.energy>20&&!p.ailment)
 if(!worker||p.gain==='learning'&&student?.home||p.gain==='care'&&patient?.home)return
 if(p.gain==='wood'&&s.forest<p.amount||p.gain==='animals'&&site?.plants<p.amount||p.gain==='plants'&&s.weather==='가뭄')return
 const delta=run(v,e.module?{...p,when:[]}:p)
 bounds(v)
 if(!delta)return
 s.stock[0]=v.food;s.stock[1]=v.water;s.stock[2]=v.wood
 if(p.gain==='relief'&&caregiver)caregiver.support=v.relief
 if(p.gain==='commons')village.reserveMeals=v.commons
 if(stressed&&p.gain==='morale')stressed.strain=12-v.morale
 adult.energy=v.energy;worker.energy-=2;s.forest=v.forest
 if(p.gain==='wood')s.forest-=delta
 if(p.gain==='plants'&&site)site.supply=Math.max(0,site.supply-1)
 if(p.gain==='animals'&&site)site.plants-=delta
 if(p.gain==='learning'&&student){student.skill=v.learning;student.lessons=v.learning;student.mentor=worker.name;log('전승',worker.name+' → '+student.name+' · '+e.title)}
 if(p.gain==='care'&&patient){patient.ailment.left-=delta;patient.ailment.care++;log('간호',worker.name+' → '+patient.name+' · '+e.title)}
 if(p.gain==='trust'&&second){first.bonds[second.uid]=second.bonds[first.uid]=v.trust;log('협력',first.name+' · '+second.name+' · '+e.title)}
 if(site){site.animals=v.animals;site.plants=v.plants}
 if(e.service)e.service.units=Math.min(12,e.service.units+1)
 e.last=s.t;e.uses++;e.total+=delta
 if(!e.established&&e.uses>=3){
 e.established=true
 log('발명','v'+e.id+' · '+e.title+' 정착 · 실험 자리 반환')
 }
 if(e.uses===1)log('발명','v'+e.id+' 첫 효과 · '+name(p.gain)+' +'+delta)
 }catch{phase(e,'철회','검증 실패로 자동 중단',s,log)}
}
function alternative(s,e,log){
 if(e.retryOf||e.operator||e.request||e.alternative||!s.auto||!s.people.some(p=>p.age>=18))return
 const snapshot=read(s).v
 if(e.excess?snapshot[e.target]<limit(e.target)*.6:snapshot[e.target]>.8*limit(e.target))return
 const existing=s.lab.queue.find(q=>q.state==='대기'&&q.target===e.target)
 if(existing){e.alternative=existing.id;return}
 const next={id:++s.lab.serial,by:s.people.find(p=>p.age>=18).name,target:e.target,excess:e.excess,
 retryOf:e.id,context:'Try a different mechanism. A previous experiment did not work in local conditions. Avoid resource cycles.',
 snapshot,created:s.t,priority:55,observation:name(e.target)+' · 이전 제약을 해결할 대안 연구',uses:0,total:0}
 e.alternative=next.id;s.lab.queue.push(next);phase(next,'대기','v'+e.id+' 후속 연구',s,log)
}
export function daily(s,log){
 if(!s.lab.mode||!s.auto||!s.people.some(p=>p.age>=18))return
 if(s.t%24===16)observe(s,log)
 if(s.t%24!==9||s.lab.mode!==2)return
 const live=active(s),granted=new Set()
 const offset=Math.floor(s.t/24)%Math.max(1,live.length)
 for(const e of [...live.slice(offset),...live.slice(0,offset)]){
 if(e.module&&!s.lab.modules)continue
 const age=Math.floor((s.t-e.start)/24)
 if(age>=48&&!e.uses&&!e.reviewed){
 e.reviewed=s.t;e.note='첫 효과 대기 · 조건이 맞으면 다시 시도'
 log('제약','v'+e.id+' · 1년간 미발동 · 조건 재검토 대상, 규칙 유지');alternative(s,e,log)
 }
 if(!granted.has(e.program.gain)){
 const prior=e.uses
 act(s,e,log)
 if(e.uses>prior)granted.add(e.program.gain)
 }
 }
 for(const e of s.lab.queue.filter(x=>x.state==='대기'&&!x.operator&&!x.request&&s.t-x.created>=48*24)){
 const v=read(s).v
 if(e.excess?v[e.target]<limit(e.target)*.55:v[e.target]>limit(e.target)*.85)
 phase(e,'종료','필요가 줄어 대기 해제 · 다시 부족하면 재관찰',s,log)
 else if(!e.revisited||s.t-e.revisited>=48*24){
 e.snapshot=v;e.revisited=s.t;log('제약','v'+e.id+' · 장기 대기 원인 재검토 · 현재 필요 유지')
 }
 }
}
export function recent(s){return (s.usage.art||[]).filter(t=>Date.now()-t<86400000)}
export function eligible(s){return s.auto&&s.people.some(p=>p.age>=18)&&s.lab.mode===2&&candidate(s)}
export function launch(s,log,save,job,allowed,artWaiting){
 if(!eligible(s)||s.paused||artWaiting&&s.last.lastKind==='lab')return false
 const auto=(s.usage.lab||[]).filter(t=>Date.now()-t<86400000)
 if(!allowed('Codex'))return false
 s.last.lastKind='lab'
 const now=Date.now(),e=candidate(s)
 s.usage.art=[...recent(s),now];s.usage.lab=[...auto,now]
 phase(e,'개발 중','격리된 규칙 작성 및 시험',s,log);save()
 job('Codex',40000,async signal=>{
 try{
 e.module=!!s.lab.modules
 const build=e.module?engineer:invent
 const {a}=await build({snapshot:e.snapshot,localNeeds:s.society.towns.map(g=>({forecast:g.forecast,pressure:g.pressure})),context:e.context||(e.target==='morale'?'repeated social strain; morale 12 is calm, 0 is distress. Invent a way to ease it without imposing beliefs.':'observed need'),goal:e.excess?'spend '+e.target:'gain '+e.target,occupied:[...new Set(active(s).map(x=>x.program.gain))]},signal)
 signal.throwIfAborted()
 await evaluate(s,e,a,log,signal)
 }catch{if(!signal.aborted)s.usage.backoff=Date.now()+120000;phase(e,'보류',signal.aborted?'중지 또는 시간 초과':'Codex 실패 · 자동 재시도 없음',s,log)}
 })
 return true
}

export async function restore(s){
 for(const e of active(s).filter(x=>x.file)){
 try{await install(e,e.program,e.testWorld??e.snapshot)}
 catch{unload(e.id);e.state='보류';e.note='서버 모듈 복구 검증 실패'}
 }
}
