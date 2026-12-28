import {town,stores} from './society.mjs'
import {pair,offspring} from './living.mjs'
// Pure world rules. No imports, text execution, user-defined expressions or recursive effects.
const titles=['공동 식량 건조','빗물 저장','목재 재활용','가족과 후손','먼 땅으로 순간 이동']
const goods=['식량','식수','목재']
const names=['하늘','다온','가람','누리']
const status=['제안','검증 중','활성','보류','철회']
export function init(s){
 s.altar??={rules:[],low:[...s.stock],wishes:[],last:-1}
 while(s.count.length<10)s.count.push(0)
}
export function adult(p){return p.born==null||p.grown}
function check(ok,why){if(!ok)throw Error(why)}
function integer(a,l,h){return Number.isInteger(a)&&a>=l&&a<=h}
function validate(r,other=[]){
 check(r&&Object.getPrototypeOf(r)===Object.prototype,'형식 오류')
 check(integer(r.target,0,3),'허용 범위 밖 · 운영자 검토 필요')
 check(r.op!=='kin','가족은 주민 당사자만 결정');const family=r.target===3
 check(Object.keys(r).sort().join(',')===(family?'delay,op,target':'amount,cost,limit,op,target'),'미허용 필드')
 check(!other.some(x=>x.target===r.target),'같은 효과의 규칙과 충돌')
 if(family)check(r.op==='kin'&&integer(r.delay,3,8),'가족 조건 오류')
 else check(r.op==='craft'&&integer(r.amount,1,3)&&integer(r.limit,6,14)&&integer(r.cost,0,2)&&r.cost!==r.target,'자원 조건 오류')
}
function describe(r){
 if(r.op==='kin')return '두 사람의 지속적인 가족 소망과 생활 여건 충족 → '+r.delay+'일 준비 후 자녀 1명 · 식량과 물 각 4 사용'
 if(r.op==='craft')return '매일 06시 '+goods[r.target]+' '+r.limit+' 미만 → '+goods[r.cost]+' 1 사용, '+goods[r.target]+' +'+r.amount
 return '지도 경계를 건너뛰는 이동 요청'
}
function project(s){
 const parents=pair(s)
 return {stock:[...(parents.length?stores(s,town(s,parents[0])):s.stock)],n:s.people.length,ready:s.level>=3&&pair(s).length===2}
}
function step(w,r,state){
 const a=w.stock
 if(r.op==='craft'){
 if(a[r.target]>=r.limit||a[r.cost]<=10)return ''
 a[r.cost]--;a[r.target]+=r.amount
 return goods[r.target]+' +'+r.amount+' · '+goods[r.cost]+' −1'
 }
 if(w.n>=6||state.cool>0){if(state.cool>0)state.cool--;return ''}
 if(!w.ready||Math.min(a[0],a[1])<12){state.wait=0;return ''}
 if(++state.wait<r.delay)return state.wait===1?'가족 맞이 준비 시작':''
 a[0]-=4;a[1]-=4;state.cool=30;state.wait=0;w.n++
 return '출생'
}
function bounds(w){
 check(w.stock.length===3&&w.stock.every(v=>integer(v,0,60))&&Number.isSafeInteger(w.n)&&w.n>0,'인구 또는 자원 한도 위반')
}
function trial(s,rule,active){
 validate(rule,active)
 const rules=[...active,rule]
 for(const initial of [project(s),{stock:[2,4,0],n:2,ready:false},{stock:[20,20,20],n:2,ready:true},{stock:[60,60,60],n:6,ready:true}]){
 const w=structuredClone(initial),states=rules.map(()=>({wait:0,cool:0}))
 bounds(w)
 for(let d=0;d<32;d++){
 const start=w.n
 for(const [j,r] of rules.entries()){
 step(w,r,states[j]);bounds(w)
 }
 check(w.n-start<=1&&(!w.ready?w.n===start:true),'출생 제한 위반')
 for(let k=0;k<3;k++)w.stock[k]=Math.max(0,Math.min(60,w.stock[k]+(d%3===0?2:-1)))
 }
 }
}
function report(s,e,log,why){
 e.note=why;e.changed=s.t
 log('제단','#'+e.id+' '+e.name+' · '+e.by+' · '+status[e.phase]+' · '+why+' · '+describe(e.rule))
}
export function withdraw(s,id,log,why='운영자 철회 · 이후 효과 중단'){
 const e=s.altar.rules.find(e=>e.id===id)
 if(!e||![0,1,2].includes(e.phase))return false
 e.phase=4;e.state={wait:0,cool:0};report(s,e,log,why);return true
}
export function review(s,e,log){
 try{
 trial(s,e.rule,s.altar.rules.filter(x=>x!==e&&x.phase===2).map(x=>x.rule))
 e.phase=2;report(s,e,log,'4개 시험 세계 × 32일 통과')
 }catch(err){
 e.phase=3;report(s,e,log,err.message+' · 운영자 검토 대기')
 }
}
function apply(s,e,log){
 const w=project(s),state=structuredClone(e.state)
 if(e.rule.op!=='kin')w.stock=[...s.stock]
 try{
 validate(e.rule);bounds(w)
 check(integer(state.wait,0,8)&&integer(state.cool,0,30),'내부 상태 오류')
 const parents=pair(s)
 if(e.rule.op==='kin'&&state.pair!==parents.map(p=>p.uid).join(',')){state.wait=0;state.pair=parents.map(p=>p.uid).join(',')}
 const result=step(w,e.rule,state);bounds(w)
 if(result==='출생'){
 check(parents.length===2&&w.n===s.people.length+1,'가족 조건')
 const p=offspring(s,parents)
 s.people.push(p);log('세대',p.parents.join('·')+'의 자녀 '+p.name+' 출생 · '+p.generation+'세대')
 }
 e.state=state
 const target=e.rule.op==='kin'&&parents.length?stores(s,town(s,parents[0])):s.stock
 w.stock.forEach((v,i)=>target[i]=v)
 if(result){e.effect=result;e.applied=s.t;log('규칙',e.name+' · '+result)}
 }catch(err){withdraw(s,e.id,log,'자동 롤백 · '+err.message)}
}
function pray(s,log){
 const a=s.altar,day=Math.floor(s.t/24)
 const options=[]
 for(const [i,p] of s.people.entries()){
 if(!adult(p))continue
 const wishes=a.wishes[i]??=titles.map(name=>({name,days:0,power:0}))
 // A multi-day personal preference, independent of the current simulation clock speed.
 const q=Math.floor((day+i*3)/12)
 let n=Math.imul((s.atlas.seed^Math.imul(i+1,13477)^Math.imul(q,883))>>>0,2654435761)>>>0
 const wantsKin=p.age>=18&&p.age<=49&&p.willing
 const drives=[...(p.home?stores(s,town(s,p)):a.low).map(v=>Math.max(0,11-v)),wantsKin?4:0,s.atlas.tiles.length>60&&p.energy<35?4:0]
 wishes.forEach((w,k)=>{
 const d=drives[k]
 w.days=d?w.days+1:0
 w.power=Math.min(100,Math.max(0,w.power+(d?10+d*2:-16)))
 if(k!==3&&w.days>=(k===3?5:3)&&w.power>=80&&(p.where===0||k===3&&p.where===p.home)&&p.energy>=10&&!a.rules.some(e=>e.rule.target===k))options.push({i,k,power:w.power,days:w.days})
 })
 }
 a.low=[...s.stock]
 const pick=options.sort((x,y)=>y.power-x.power||y.days-x.days).find(o=>o.k!==3||pair(s).length===2)
 if(!pick||a.rules.length>=5)return
 const {i,k,power,days}=pick
 const cost=[0,1,2].filter(n=>n!==k).sort((x,y)=>s.stock[y]-s.stock[x])[0]
 const rule=k===3?{op:'kin',target:3,delay:3+Math.min(5,Math.floor(s.people.length/2))}:k===4?{op:'travel',target:4}:{op:'craft',target:k,cost,limit:Math.min(14,7+days),amount:power>=95?3:2}
 const group=k===3?pair(s).map(p=>s.people.indexOf(p)):[i]
 const e={id:a.rules.length+1,name:titles[k],by:group.map(j=>s.people[j].name).join('·'),rule,phase:0,created:s.t,state:{wait:0,cool:0},summary:describe(rule)}
 a.rules.push(e)
 for(const j of group)s.people[j].prayer=s.t
 report(s,e,log,days+'일 지속 · 강도 '+power+'/100')
}
export function altar(s,log){
 init(s)
 const a=s.altar,h=s.t%24
 if(a.last===s.t)return
 a.last=s.t
 a.low=a.low.map((v,i)=>Math.min(v,s.stock[i]))
 if(h===18)pray(s,log)
 for(const e of a.rules){
 if(e.phase===0&&s.t>e.created){e.phase=1;report(s,e,log,'독립 시험 대기')}
 else if(e.phase===1)review(s,e,log)
 else if(e.phase===2&&h===6)apply(s,e,log)
 }
}
export function reflect(s,write){
 if(s.t%24!==17)return
 for(const [i,p] of s.people.entries()){
 if(p.where!==p.home||p.energy<10||!adult(p))continue
 const day=Math.floor(s.t/24),n=(Math.imul(day+7,1103515245)^Math.imul(i+1,7919)^s.atlas.seed)>>>0
 const local=stores(s,town(s,p)),fear=Math.min(local[0],local[1])<6||p.hp<80
 if(n%100>=(fear?80:42))continue
 const tile=s.atlas.tiles.at(-1),place=tile.land
 const choices=[
 ['감사','오늘도 '+place+'까지 이어지는 길이 있어 감사하다.'],
 ['질문',tile.animal?place+'의 '+tile.animal+'도 날씨가 바뀌면 보금자리를 옮길까?':'강 너머에는 어떤 땅이 있을까?'],
 ['성찰',s.books+'쪽을 썼다. 숫자보다 오늘 배운 한 가지를 기억하고 싶다.'],
 ['기도',s.weather==='가뭄'?'메마른 땅에 비가 오기를.':'내일도 다들 무사히 마을로 돌아오기를.'],
 ['속마음',p.energy<40?'오늘은 조용히 쉬고 싶다.':'언젠가 '+place+'의 풍경을 그림으로 남기고 싶다.']]
 const w=s.altar.wishes[i]?.[3]
 if(w?.days>=3)choices.push(['속마음','언젠가 가족과 함께 이 마을의 이야기를 이어 가고 싶다.'])
 const [kind,msg]=fear?['걱정',p.hp<80?'몸이 나아질 때까지 잠시 쉬어야겠다.':(local[0]<6?'식량':'물')+'이 내일까지 충분할까?']:choices[(n>>>9)%choices.length]
 write(p.name,kind,msg)
 }
}
