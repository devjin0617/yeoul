// Preferences modify choices, never consent, eligibility or survival checks.
const clamp=n=>Math.max(0,Math.min(1,n))
export function drives(s,p,all,r,risk){
 const {family:f,solidarity:c,ambition:a,curious:u,resilience:z}=p.genes
 const need=1-clamp(Math.min(...r.slice(0,2))/Math.max(12,all.length*2))
 const tired=1-clamp(Math.min(p.hp,p.energy)/100)
 const young=all.filter(x=>x.age<18)
 const gap=clamp((s.t-(s.future.lastBirth||0))/(1152*10))
 const concern=clamp(.35*gap+.3*Number(risk)+.35*Number(!young.length))
 const read=k=>Number(p.intent?.topic===k&&s.t<p.intent.until)
 const adult=p.age>=18
 const values={
 생존:.25+.2*z+.35*tired+.35*need,
 애착:.18+.38*c+.24*f+.14*Number(!p.partner)-.2*p.trauma,
 세대계승:adult ? .21+.36*f+.12*c+.18*concern+.18*read('계승')-.2*need-.12*tired:0,
 양육:.15+.35*f+.24*c+.16*Number(young.some(x=>x.age<5))+.16*read('돌봄'),
 전승:.14+.26*u+.19*c+.18*clamp(p.age/65)+.12*concern+.16*read('전승'),
 공동체존속:.15+.35*c+.32*concern+.2*read('공동체'),
 자기실현:.16+.37*a+.29*u+.18*read('실험')-.18*tired}
 p.drives=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Math.round(100*clamp(v))]))
 return p.drives
}
