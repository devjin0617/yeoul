import {roll} from './evolution.mjs';import {randomInt} from 'node:crypto'
const habitats=[
 ['들판','토끼','클로버',0],['침엽수림','다람쥐','잣나무',2],['습지','청개구리','부들',1],
 ['꽃밭','뒤영벌','민들레',0],['개울','송사리','물풀',1],['산기슭','노루','참나무',2],
 ['대숲','직박구리','대나무',2],['호숫가','수달','갈대',1],['과수림','멧비둘기','산딸기',0]
]
const islands=[['갯벌','게','칠면초',0],['해송림','갈매기','해송',2],['석호','홍학','갈대',1]]
const goods=['식량','식수','목재']
function noise(seed,x,y){
 let a=seed^Math.imul(x,374761393)^Math.imul(y,668265263)
 a=Math.imul(a^(a>>>13),1274126177)
 return (a^(a>>>16))>>>0
}
export function migrate(s){
 if(s.atlas)return false
 s.atlas={seed:randomInt(2147483647),tiles:[{x:0,y:0,land:'여울',camp:true,t:s.t}],last:-100,camps:0}
 s.count.push(0,0)
 return true
}
const label=b=>b.land+' ('+b.x+', '+b.y+')'
function deliver(s,b,n){
 const amount=Math.min(n,b.supply,Math.max(0,60-s.stock[b.kind]))
 b.supply-=amount;s.stock[b.kind]+=amount
 return amount
}
export function ecology(s,log){
 const m=s.atlas,day=Math.floor(s.t/24)
 let highlight='',moved=[0,0,0]
 for(const b of m.tiles.slice(1)){
 const d=noise(m.seed+day,b.x,b.y),old=b.animals
 const dry=s.weather==='가뭄',wet=s.weather==='비'
 b.plants=Math.max(1,Math.min(24,b.plants+(dry?-2:wet?4:2)-Math.floor(old/7)-(b.camp?1:0)))
 b.animals=Math.max(1,Math.min(16,old+(b.plants<old||dry?-1:d%3===0?0:1)))
 b.supply=Math.min(12,b.supply+(dry?0:b.plants>=8?2:1))
 if(b.camp&&!b.village&&b.supply>3&&b.plants>=5)moved[b.kind]+=deliver(s,b,1)
 if(!highlight&&old!==b.animals&&(b.animals===2||b.animals===10||b.camp))
 highlight=label(b)+' · '+b.animal+' '+old+' → '+b.animals+'마리 · '+b.plant+' '+b.plants+'포기'
 }
 if(highlight)log('생태',s.weather+' · '+highlight)
 if(moved.some(Boolean))log('개척','거점에서 도착한 물자 · '+goods.map((g,i)=>g+' '+moved[i]).join(' / '))
}
export function decide(s,p,i,action,log){
 const m=s.atlas,r=s.stock,h=s.t%24
 p.where=0
 if(h<6||h>18||p.energy<24||p.hp<60||Math.min(r[0],r[1])<5||p.source==='Codex')return action
 const need=r[0]<8?0:r[1]<8?1:r[2]<4?2:-1
 if((need>=0||p.genes.curious+roll(s)>1.4)&&m.tiles.length>=5*(1+m.camps)&&m.camps<Math.ceil(Math.sqrt(m.tiles.length))&&s.level>=1&&r[0]>=8&&r[1]>=8){
 if(r[2]<4&&s.forest){p.source='개척 준비';return 2}
 if(r[2]>=4){
 const site=m.tiles.slice(1).filter(b=>!b.camp&&b.plants>=6&&b.supply>=4&&m.tiles.every(c=>!c.camp||Math.abs(c.x-b.x)+Math.abs(c.y-b.y)>=2))
 .sort((a,b)=>b.supply-a.supply+(b.kind===need?5:0)-(a.kind===need?5:0))[0]
 if(site){
 site.camp=true;m.camps++;r[0]-=2;r[1]-=2;r[2]-=4
 p.where=m.tiles.indexOf(site);p.source='물자 확보'
 log('개척',p.name+' · '+label(site)+'에 '+(m.camps)+'호 거점 설치 · '+goods[site.kind]+' 운송 시작')
 return 7
 }
 }
 }
 if(need<0&&p.genes.curious+roll(s)<1.1)return action
 const elapsed=s.t-m.last
 if(elapsed<(s.lab?.field||(s.auto===2?10:s.auto===1?20:40))||(!s.auto&&need<0&&elapsed<72))return action
 if(m.tiles.length>=961&& !m.vessel){
 if(!s.society.towns.some(g=>g.buildings?.some(b=>b.kind==='항해')))return action
 if(r[2]<12||Math.min(r[0],r[1])<8)return action
 r[2]-=8;m.vessel=true;p.source='해안 조사';m.last=s.t
 log('개척',p.name+' · 목재 8개로 연안 탐사선 완성');return 6
 }
 if(m.vessel&&s.t-m.last<Math.sqrt(m.tiles.length))return action
 const visited=new Set(m.tiles.map(t=>t.x+','+t.y))
 let next,score=-1
 for(const b of m.tiles)for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
 const x=b.x+dx,y=b.y+dy
 if(Math.max(Math.abs(x),Math.abs(y))>(m.vessel?Infinity:15)||visited.has(x+','+y))continue
 const rank=noise(m.seed+s.t+i,x,y)%100+(need===b.kind?30:0)+(b.camp?16:0)-Math.abs(x)-Math.abs(y)
 if(rank>score){score=rank;next={x,y}}
 }
 if(!next)return action
 const {x,y}=next,n=noise(m.seed,x,y)
 const [land,animal,plant,kind]=Math.max(Math.abs(x),Math.abs(y))>23?[['북녘 대륙','순록','이끼',0],['화산 대륙','도마뱀','선인장',1],['운무 대륙','산양','편백',2]][n%3]:Math.max(Math.abs(x),Math.abs(y))>15?islands[n%3]:habitats[n%habitats.length]
 const tile={x,y,land,animal,plant,kind,resource:goods[kind],animals:3+n%7,plants:9+n%11,supply:7+n%6,t:s.t,by:p.name}
 const first=!m.tiles.some(b=>b.animal===animal)
 m.tiles.push(tile);m.last=s.t;p.where=m.tiles.length-1
 p.source=need>=0?goods[need]+' 탐색':s.known.length&&i===0?'연구 조사':'호기심'
 const amount=deliver(s,tile,p.intent?.topic==='관찰'&&s.t<p.intent.until?1:3)
 log('탐험',p.name+' · '+p.source+' · '+label(tile)+' 발견 · '+plant+' 및 '+animal+' 관찰 · '+goods[kind]+' +'+amount)
 if(first)log('생태',label(tile)+' 첫 기록 · '+animal+' '+tile.animals+'마리 / '+plant+' '+tile.plants+'포기')
 return 6
}
