const pick=(obj,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,obj[k]]))
export function project(s,view){
 if(!['home','towns','names','lab'].includes(view))return s
 if(view==='lab')return pick(s,'lab usage t paused auto speed inquiries artWaiting busy')
 if(view==='names')return {people:s.people.map(({name})=>({name})),life:{graves:s.life.graves.map(({name})=>({name}))}}
 if(view==='towns')return {stock:s.stock,society:s.society,people:s.people.map(p=>pick(p,'uid name home role owns bag'))}
 const home=pick(s,'t paused auto speed weather branch actions known topics projects level work books stock forest busy recent atlas')
 home.people=s.people.map(p=>({...pick(p,'uid name age gender act generation goal futurePlan role source where home energy hp ailment drives intent parents mentor lessons arrival'),memory:p.memory.slice(0,1)}))
 home.altar={rules:s.altar.rules,wishes:s.altar.wishes.map(ws=>ws?.filter(w=>w.days&&w.power))}
 home.life={season:s.life.season,graveCount:s.life.graves.length,graves:s.life.graves.slice(-4)}
 home.book=pick(s.book,'count reads')
 home.future={watch:s.future.watch}
 home.society={towns:s.society.towns.map(t=>pick(t,'tile name buildings'))}
 home.usage=pick(s.usage,'Codex 조회')
 return home
}
