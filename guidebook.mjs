import {roll} from './evolution.mjs'
function measures(s,p){
 const local=s.people.filter(q=>q.home===p.home)
 return [s.books,s.future.births,s.atlas.tiles.length,s.society.healed,s.people.filter(q=>q.ailment).length,s.lab.serial,p.energy,s.stock[1],local.filter(q=>q.age<18).length,p.children,p.care||0,Math.min(...local.map(q=>q.age)),p.skill,local.filter(x=>x.age<18).length,local.length,p.care||0,s.lab.queue.filter(e=>e.state==='대기').length,p.energy,s.atlas.camps,p.skill]
}
export const chapters=[
 ["마지막 기록가가 남긴 자리", "", "누가 오늘의 일을 기록하고 나중에 그 글을 읽을까?", "함께 생각할 주제 · 전승", "전승"],
 ["두 사람이 함께 정하는 일", "", "가족을 이루고 싶은 마음을 서로에게 어떻게 물어볼까?", "함께 생각할 주제 · 돌봄", "돌봄"],
 ["지도에서 보이지 않는 것", "", "새로 찾은 땅에는 어떤 생명이 살고 있을까?", "함께 생각할 주제 · 관찰", "관찰"],
 ["반대표 한 장", "", "우리와 다른 생각을 가진 이웃에게 무엇을 물을까?", "함께 생각할 주제 · 경청", "경청"],
 ["다친 사람 곁에서", "", "아픈 이웃에게 지금 가장 필요한 것은 무엇일까?", "함께 생각할 주제 · 간호", "간호"],
 ["발명 뒤에 남길 한 줄", "", "새로운 방법이 실제로 도움이 됐는지 어떻게 알까?", "함께 생각할 주제 · 실험", "실험"],
 ["기도가 되풀이될 때", "", "같은 걱정이 반복된다면 잠시 쉬어 보는 건 어떨까?", "함께 생각할 주제 · 휴식", "휴식"],
 ["다음 장의 주인에게", "", "다음 사람이 기록을 읽고 더 나은 방법을 찾으려면 무엇을 남길까?", "함께 생각할 주제 · 기록", "기록"],
 ["새로운 세대와 함께", "", "어린 주민이 마을에서 배우고 싶은 일은 무엇일까?", "함께 생각할 주제 · 계승", "계승"],
 ["두 사람이 고른 속도", "", "가족의 미래를 다시 의논하고 싶은 때는 언제일까?", "함께 생각할 주제 · 계승", "계승"],
 ["한 끼를 맡는 사람", "", "오늘 한 끼를 준비하는 일을 나눌 수 있을까?", "함께 생각할 주제 · 돌봄", "돌봄"],
 ["마을의 나이를 세는 법", "", "마을에서 가장 어린 이와 가장 나이 든 이가 함께할 일은 무엇일까?", "함께 생각할 주제 · 공동체", "공동체"],
 ["내가 배운 것을 건네는 날", "", "내가 익힌 기술을 배우고 싶은 이웃은 누구일까?", "함께 생각할 주제 · 전승", "전승"],
 ["마을의 나이를 묻는 저녁", "", "다음 계절에는 누가 마을 일을 배울 수 있을까?", "함께 생각할 주제 · 공동체", "공동체"],
 ["서로의 내일을 묻는 법", "", "상대가 내일에 대해 품은 생각을 어떻게 들을까?", "함께 생각할 주제 · 계승", "계승"],
 ["쉬어도 되는 마을", "", "오늘 쉬어야 할 이웃을 어떻게 도울까?", "함께 생각할 주제 · 돌봄", "돌봄"],
 ["발명이 제때 닿으려면", "", "연구를 제안한 이웃은 지금도 같은 어려움을 겪고 있을까?", "함께 생각할 주제 · 실험", "실험"],
 ["기도를 들은 뒤에", "", "도움을 청한 이에게 다시 물어볼 일은 없을까?", "함께 생각할 주제 · 경청", "경청"],
 ["새 터에 먼저 남길 것", "", "거점에서 필요한 자원을 숲과 나누려면 어떻게 해야 할까?", "함께 생각할 주제 · 관찰", "관찰"],
 ["마지막 수업을 미루지 말자", "", "오늘 한 가지를 가르칠 수 있다면 무엇부터 나눌까?", "함께 생각할 주제 · 전승", "전승"]
]
export function visit(s,p,a,log){
 if(a!==5||p.home||p.where||!s.auto||p.age<8||p.energy<24||p.source!=='생활 규칙'||p.ailment)return a
 const b=s.book,old=p.reading
 if(old&&s.t-old.t>24*24)delete p.reading
 if(p.reading&&old.write&&s.t-old.t>=48&&s.t-b.last>=48&&roll(s)<.06){
 const c=chapters[old.id]
 const facts=[
 '우리 마을의 미성년자는 '+s.people.filter(q=>q.age<18&&!q.home).length+'명이다. '+(p.mentor?'나는 '+p.mentor+'에게 배웠다.':'내 기술을 배울 사람이 있는지 더 살펴보고 싶다.'),
 '지금까지 이곳에서 태어난 아이는 '+s.future.births+'명이다. '+(p.care?'나는 돌봄을 '+p.care+'번 맡았다.':'돌봄을 원하는 가족에게 먼저 뜻을 묻고 싶다.'),
 '우리 지도에는 '+s.atlas.tiles.length+'곳이 있다. '+(s.atlas.tiles.at(-1).plant?'최근 발견한 곳의 '+s.atlas.tiles.at(-1).plant+'도 다음에 다시 세어 보자.':'아직 마을 밖은 잘 모른다.'),
 '마을에서 지금까지 '+s.society.conflicts+'번 갈등이 있었다. 화해 기록은 '+s.society.healed+'번이다.',
 '지금 아픈 사람은 '+s.people.filter(q=>q.ailment).length+'명이다. 간호가 필요할 때 내 몫을 다시 생각해 보겠다.',
 '우리는 연구 과제 '+s.lab.serial+'건을 냈다. 지금 적용 중인 것은 '+s.lab.queue.filter(e=>e.state==='적용').length+'건이다.',
 '오늘 날씨는 '+s.weather+'이고 내 기력은 '+p.energy+'이다. '+(p.energy<45?'나는 잠시 쉬고 싶다.':'오늘은 일할 여유가 있다.'),
 '지금 우리 마을 창고에는 물이 '+s.stock[1]+'만큼 있다. '+(s.stock[1]<s.people.length?'내일 물을 함께 길을 사람을 찾아보자.':'오늘은 물보다 다른 일에 손이 필요할지도 모른다.'),
 '우리 마을에는 미성년자가 '+measures(s,p)[8]+'명 있다. '+(p.willing?'가족과 앞으로의 삶을 의논해 보고 싶다.':'내가 다음 세대에 남길 일을 더 생각해 보겠다.'),
 '내게 자녀가 '+p.children+'명 있다. '+(p.partner?'상대가 요즘 무엇을 바라는지 들어 보고 싶다.':'아직은 내 속도대로 사람을 알아가고 싶다.'),
 '지금까지 나는 돌봄을 '+(p.care||0)+'번 맡았다. '+(p.energy<45?'오늘은 나도 쉴 시간이 필요하다.':'오늘은 이웃에게 필요한 일이 있는지 물어보고 싶다.'),
 '우리 마을에서 가장 어린 사람은 '+measures(s,p)[11]+'세다. '+(s.future.watch?.warning||'앞으로 누가 마을 일을 배울지 궁금하다.'),
 '나는 '+p.role+'로 살고 있다. '+(p.mentor?p.mentor+'에게 배운 일을 다른 사람에게도 알려 주고 싶다.':'내가 아는 일 중 무엇부터 가르칠 수 있을까?'),
 '우리 마을에는 아이가 '+measures(s,p)[13]+'명 있다. 누가 무엇을 배우고 싶은지 들어 보고 싶다.',
 (p.partner?'함께 사는 사람에게 요즘 어떤 미래를 원하는지 묻고 싶다.':'함께 일하며 아직 잘 모르는 이웃을 알아가고 싶다.'),
 '나는 돌봄을 '+(p.care||0)+'번 맡았다. '+(p.energy<45?'오늘은 내게도 도움이 필요하다.':'한 사람의 일손을 덜어 줄 수 있을까?'),
 '연구소에서 기다리는 과제는 '+measures(s,p)[16]+'개다. 누가 그 결과를 기다리는지 궁금하다.',
 '내 기력은 '+p.energy+'이다. 무리하지 않고 들어 줄 수 있는 부탁을 생각해 본다.',
 '우리가 세운 거점은 '+s.atlas.camps+'곳이다. 물과 숲이 얼마나 남았는지 살피고 싶다.',
 (p.mentor?p.mentor+'에게 배운 일':'내가 익힌 일')+'을 다음 사람과 함께 해 보고 싶다.']
 const measured=measures(s,p)[old.id]
 const change=measured-old.baseline
 const reflection=change?' 읽은 뒤 '+['기록 쪽수','누적 출생 수','지도에 오른 곳','화해 횟수','아픈 이의 수','과제 수','내 기력','창고의 물','마을 미성년자 수','내 자녀 수','내 돌봄 횟수','최연소 주민 나이','나의 숙련도','아이 수','마을 인구','돌봄 횟수','대기 과제 수','내 기력','거점 수','숙련도'][old.id]+' 변화는 '+(change>0?'+':'')+change+'였다.':''
 const text=(old.accept?'내가 눈여겨본 것. ':'나는 조금 다르게 생각한다. ')+facts[old.id]+reflection
 if(p.previous!==text){
 const note={id:++b.count,t:s.t,by:p.name,chapter:old.id,text,parent:old.parent}
 b.latest.unshift(note);b.latest.length=Math.min(24,b.latest.length)
 log('덧글',JSON.stringify(note));b.last=s.t;p.previous=text;p.source='지침서 집필';delete p.reading;return 12
 }
 }
 if(p.reading||s.t<(p.nextRead||0)||roll(s)>.008+.018*p.genes.curious)return a
 const prior=b.latest.filter(n=>n.by!==p.name)
 const note=prior.length&&roll(s)<.32?prior[Math.floor(roll(s)*prior.length)]:null
 const id=note?.chapter??(s.future.watch?.warning&&!s.future.watch.expect&&roll(s)<.28?[8,9,10,11,12,13,14,15,19][Math.floor(roll(s)*9)]:null)??(s.people.some(q=>q.ailment)&&roll(s)<.45?4:Math.floor(roll(s)*chapters.length))
 const c=chapters[id],accept=roll(s)<.4+p.genes.curious*.35
 p.nextRead=s.t+144;p.reading={t:s.t,id,accept,write:roll(s)<.15+.35*p.genes.curious+.15*p.genes.solidarity,baseline:measures(s,p)[id],parent:note?.id||0};b.reads++
 const msg=p.name+' · '+c[0]+(note?' · '+note.by+'의 덧글 #'+note.id:'')+(accept?' · '+c[4]+'에 관심':' · 판단 유보')
 if(accept){b.insights++;p.intent={topic:c[4],until:s.t+(c[4]==='계승'?24*32:120)}}
 p.memory.unshift({t:s.t,msg});p.memory.length=Math.min(6,p.memory.length)
 log('독서',msg);p.source='여울 지침서';return 11
}
export function inspired(s,p,k){return p.intent?.topic===k&&s.t<p.intent.until}
