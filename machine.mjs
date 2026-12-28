// Bounded integer stack language. The binary encoder can only emit straight-line
// arithmetic and local access. No memory, imports, calls, jumps or external I/O.
const keys=['food','water','wood','energy','forest','plants','animals']
const inputs=[...keys,'day','rain','people','a','b','c','morale','disputes','villages','owners']
const ops={'+':106,'-':107,'*':108,'>':74,'<':72,'=':70,'&':113,'|':114}
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const bytes=n=>n<128?[n]:[128+(n&127),...bytes(n>>>7)]
const section=(id,data)=>[id,...bytes(data.length),...data]
const cache=new Map()
function compile(source){
 check(typeof source==='string'&&source.length<=360,'소스 길이 제한')
 if(cache.has(source))return cache.get(source)
 const lines=source.trim().split('\n')
 check(lines.length===4,'4행 소스 필요')
 const body=[0]
 lines.forEach((line,i)=>{
 const [name,eq,...tokens]=line.trim().split(/ +/)
 check(name===['a','b','c','emit'][i]&&eq==='='&&tokens.length<=24,'허용된 문법 밖')
 let depth=0
 for(const token of tokens){
 if(inputs.includes(token)){body.push(32,inputs.indexOf(token));depth++}
 else if(/^(0|[1-9][0-9]?)$/.test(token)&&+token<=60){body.push(65,+token);depth++}
 else{check(Object.hasOwn(ops,token)&&depth>=2,'허용되지 않은 연산');body.push(ops[token]);depth--}
 }
 check(depth===1,'수식 오류')
 if(i<3)body.push(33,10+i)
 })
 body.push(32,10,32,11,32,12,11)
 const code=Uint8Array.from([0,97,115,109,1,0,0,0,...section(1,[1,96,17,...Array(17).fill(127),4,127,127,127,127]),...section(3,[1,0]),...section(7,[1,3,114,117,110,0,0]),...section(10,[1,...bytes(body.length),...body])])
 const module=new WebAssembly.Module(code)
 check(!WebAssembly.Module.imports(module).length,'외부 연결 거부')
 const fn=new WebAssembly.Instance(module).exports.run
 if(cache.size>=16)cache.clear()
 cache.set(source,fn);return fn
}
export function compute(p,v,mem,day,rain,n){
 const fn=compile(p.source)
 const [pulse,...next]=fn(...keys.map(k=>v[k]),day%60,+rain,n,...mem,v.morale??12,v.disputes??0,v.villages??1,v.owners??0)
 check(next.every(x=>x>=0&&x<=9999)&&[0,1].includes(pulse),'모듈 상태 범위 초과')
 return {mem:next,pulse}
}
export function testProgram(p,v){
 check(p&&Object.keys(p).sort().join()==='amount,gain,interval,labels,source,spend','모듈 명세 오류')
 check([...keys,'morale','learning','care','trust','relief','commons'].includes(p.gain)&&keys.slice(0,3).includes(p.spend)&&p.spend!==p.gain&&[1,2].includes(p.amount)&&[1,2,3,4,5].includes(p.interval),'허용 효과 밖')
 check(Array.isArray(p.labels)&&p.labels.length===3&&p.labels.every(l=>typeof l==='string'&&/^[가-힣a-zA-Z0-9 ]{1,15}$/.test(l)),'상태 이름 오류')
 let hits=0
 const scenarios=[v,...[0,6,14,30,60].map(f=>Object.fromEntries(keys.map(k=>[k,Math.min(f,{relief:6,commons:8,learning:20,care:12,trust:12,morale:12,animals:16,plants:24,forest:24}[k]||60)]))),{...v,[p.spend]:40,[p.gain]:4}]
 for(const vector of scenarios){
 const copy={morale:6,...vector}
 let mem=[0,0,0],last=-8
 for(let d=0;d<64;d++){
 const result=compute(p,copy,mem,d,d%4===1,[1,2,6,16,32,48,64][d%7])
 mem=result.mem
 if(result.pulse&&copy[p.spend]>12&&d-last>=p.interval&&copy[p.gain]<({relief:6,commons:8,learning:20,care:12,trust:12,morale:12,animals:16,plants:24,forest:24,energy:100}[p.gain]||60)){
 copy[p.spend]--;copy[p.gain]+=Math.min(p.amount,({relief:6,commons:8,learning:20,care:12,trust:12,morale:12,animals:16,plants:24,forest:24,energy:100}[p.gain]||60)-copy[p.gain]);last=d;hits++
 }
 }
 }
 check(hits,'시험 효과 없음')
 return hits
}
