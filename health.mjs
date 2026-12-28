import {town,stores,blocked} from './society.mjs'

// Fictional per-day and per-action risks. Independent of wall time and model calls.
function draw(s,p,salt){
 let n=(s.atlas.seed^Math.imul(p.uid,7919)^Math.imul(s.t,2654435761)^salt)>>>0
 n=Math.imul(n^(n>>>16),0x7feb352d)
 n=Math.imul(n^(n>>>15),0x846ca68b)
 return ((n^(n>>>16))>>>0)/4294967296
}
function note(s,p,kind,msg,log){
 const text=town(s,p).name+' · '+p.name+' · '+msg
 log(kind,text)
 p.memory.unshift({t:s.t,msg:text});p.memory.length=Math.min(6,p.memory.length)
}
function start(s,p,kind,name,reason,pain,log){
 const duration=16+pain*12
 p.ailment={kind,name,reason,start:s.t,pain,peak:pain,left:duration,duration,care:0}
 p.hp=Math.max(0,p.hp-pain*6)
 p.energy=Math.max(0,p.energy-pain*3)
 note(s,p,kind,name+' · '+reason+' · 통증 '+pain+'/5',log)
}
const ready=(s,p)=>!p.ailment&&s.t>=(p.wellUntil??0)
export function morning(s,log){
 if(s.t%24!==7)return
 for(const p of s.people){
 if(!ready(s,p))continue
 const winter=s.life.season==='겨울',hot=s.weather==='가뭄'
 const weak=p.hp<75||p.age>=65||p.age<6
 const risk=.003+(winter?.004:0)+(weak?.005:0)+(hot?.002:0)
 if(draw(s,p,11)<risk){
 const fever=draw(s,p,12)<.28
 start(s,p,'질병',fever?'열감과 몸살':winter?'겨울 감기':'감기',s.life.season+' · '+s.weather,fever?4:2,log)
 }else if((p.load||0)>=4&&draw(s,p,13)<.03){
 start(s,p,'통증','근육통','전날 반복 작업',2,log)
 }
 }
 for(const p of s.people)p.load=0
}
export function nursing(s,log){
 const duties=new Map()
 if(!s.auto||s.t%24!==9)return duties
 for(const p of s.people.filter(p=>p.ailment).sort((a,b)=>b.ailment.pain-a.ailment.pain)){
 const r=stores(s,town(s,p))
 if(Math.min(r[0],r[1])<4)continue
 const q=s.people.find(q=>q!==p&&!duties.has(q)&&!q.ailment&&q.age>=18&&q.energy>=32&&q.where===q.home&&!blocked(s,p,q)&&q.prayer!==s.t&&draw(s,q,100+p.uid)<(q.intent?.topic==='간호'&&s.t<q.intent.until?.85:.55)+.03*(q.bonds[p.uid]||0))
 if(!q)continue
 duties.set(q,p)
 p.ailment.care++;p.ailment.left=Math.max(1,p.ailment.left-5)
 note(s,p,'간호',q.name+'의 돌봄 · '+p.ailment.name,log)
 }
 return duties
}
export function convalesce(s,p,r){
 if(!p.ailment)return null
 p.where=p.home
 const h=s.t%24
 if(p.age>=18&&h>=7&&h<20&&p.energy>=35&&Math.min(r[0],r[1])<3){
 p.source='요양 중 생필품 확보'
 return r[0]<=r[1]?0:1
 }
 p.source=p.ailment.name+' 요양'
 return 4
}
const risks={0:['가시에 긁힘','채집',.00035],1:['미끄러져 타박상','물 긷기',.0004],2:['나뭇가지에 맞음','벌목',.0018],3:['손목 염좌','건설',.002],6:['발목 염좌','탐험',.0025],7:['낙상','개척',.003]}
export function after(s,p,a,fed,log){
 if(risks[a])p.load=(p.load||0)+1
 if(p.ailment){
 const e=p.ailment
 if(fed===false)e.left=Math.min(e.duration,e.left+2)
 else if(a===4)e.left-=fed?2:1
 p.hp=Math.min(p.hp,100-e.pain*4)
 e.pain=Math.max(1,Math.ceil(e.peak*e.left/e.duration))
 if(e.left<=0){
 note(s,p,'회복',e.name+' 증상 해소 · '+(s.t-e.start+1)+'시간 · 간호 '+e.care+'회',log)
 delete p.ailment;p.wellUntil=s.t+72
 }
 return
 }
 if(!risks[a]||!ready(s,p))return
 const [name,task,chance]=risks[a]
 if(draw(s,p,21)<chance*(s.weather==='비'?1.7:1)*(p.energy<22?2:1)){
 const place=s.atlas.tiles[p.where]?.land||town(s,p).name
 start(s,p,'사고',name,place+'에서 '+task+' 중 · '+s.weather,draw(s,p,22)<.2?5:2,log)
 }
}
