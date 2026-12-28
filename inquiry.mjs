// Only public subject labels reach the encyclopedia. Free questions stay in the journal.
export function subjects(s){
 const list=['협동조합','도제제도','저수지','관개 농업','토양','생물 다양성']
 if(s.people.some(p=>p.age<18)||s.future.watch?.warning)list.push('육아','공동체','교육','인구 구조')
 if(s.people.some(p=>p.ailment))list.push('간호','휴식','공중 보건')
 if(s.atlas.camps)list.push('마을','교역','항해','지도학')
 for(const t of s.atlas.tiles.slice(-64))for(const k of [t.plant,t.animal])if(k&&/^[가-힣]{2,10}$/.test(k))list.push(k)
 return [...new Set([...list,...(s.references||[])])].filter(x=>!['농업','관개','목공','퇴비','빗물 집수','도자기','직조','윤작','풍차','양봉','제지술','인쇄술'].includes(x)&&!s.inquiries.some(y=>y.topic===x))
}
export function propose(s,author,list,idea,log){
 if(!list.length)return
 if(!Array.isArray(idea)||!Number.isInteger(idea[0])||!list[idea[0]]||typeof idea[1]!=='string'||!/^[가-힣 ,.?]{5,96}$/.test(idea[1]))return
 const topic=list[idea[0]]
 if(!subjects(s).includes(topic))return
 s.inquiries.push({topic,question:idea[1],by:author.name,t:s.t})
 log('의식',author.name+' · 새 질문 · '+idea[1]+' · 조회 표제어 '+topic)
}
// Expand from public encyclopedia cross-references only. Keep titles inert.
export function references(s,page){
 const links=page.links||[]
 if(!Array.isArray(links))return
 s.references??=[]
 for(const {ns,title} of links){
 if(ns!==0||typeof title!=='string'||!/^[가-힣]{2,12}( [가-힣]{1,8})?$/.test(title)||s.references.includes(title))continue
 s.references.push(title)
 }
 s.references=s.references.slice(-256)
}
export function encyclopedia(topic){
 const u=new URL('https://ko.wikipedia.org/w/api.php')
 u.search=new URLSearchParams({action:'query',format:'json',formatversion:2,prop:'extracts|links',exintro:1,explaintext:1,exchars:600,plnamespace:0,pllimit:16,redirects:1,titles:topic})
 return u
}
