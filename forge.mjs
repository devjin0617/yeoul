// Fixed, capability-free integer expressions. No model strings become JS literals.
import {compute,testProgram} from './machine.mjs'
import {mkdirSync,writeFileSync,readFileSync,existsSync,lstatSync} from 'node:fs'
const names=['food','water','wood','energy','forest','plants','animals','day','rain','people','a','b','c','morale','disputes','villages','owners']
const operators=new Map([['+','+'],['-','-'],['*','*'],['>','>'],['<','<'],['=','==='],['&','&'],['|','|']])
const installed=new Map()
export function source(p){
 const lines=p.source.trim().split('\n')
 if(lines.length!==4||p.source.length>360)throw Error('소스 크기 초과')
 const out=['export function decide('+names.join(',')+'){','let emit=0']
 for(const [i,line] of lines.entries()){
 const stack=[],parts=line.trim().split(/ +/).slice(2)
 if(parts.length>24)throw Error('연산 한도')
 for(const token of parts){
 if(names.includes(token))stack.push(names[names.indexOf(token)])
 else if(/^(0|[1-9][0-9]?)$/.test(token)&&+token<=60)stack.push(String(Number(token)))
 else{
 const op=operators.get(token),b=stack.pop(),a=stack.pop()
 if(!op||!a||!b)throw Error('비허용 서버 연산')
 stack.push(op==='*'?'Math.imul('+a+','+b+')':'(('+a+op+b+')|0)')
 }
 }
 if(stack.length!==1)throw Error('소스 형식 오류')
 out.push(['a','b','c','emit'][i]+'='+stack[0])
 }
 out.push('return [emit,a,b,c]','}')
 return out.join(';\n')+'\n'
}
export async function install(e,p,v){
 if(!Number.isSafeInteger(e.id)||e.id<1)throw Error('잘못된 버전')
 testProgram(p,v)
 const code=source(p)
 const {decide}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
 const samples=[v,...[0,6,14,30,60].map(n=>Object.fromEntries(names.slice(0,7).map(k=>[k,n])))]
 for(const sample of samples){
 let mem=[0,0,0]
 for(let d=0;d<64;d++){
 const rain=d%4===1,num=[1,2,6,16,32,48,64][d%7]
 const reference=compute(p,sample,mem,d,rain,num)
 const actual=decide(...names.slice(0,7).map(k=>sample[k]),d%60,+rain,num,...mem,sample.morale??12,sample.disputes??0,sample.villages??1,sample.owners??0)
 if(JSON.stringify(actual)!==JSON.stringify([reference.pulse,...reference.mem]))throw Error('교차 검증 불일치')
 mem=reference.mem
 }
 }
 const dir='world-extensions'
 if(!existsSync(dir))mkdirSync(dir,{mode:0o700})
 if(!lstatSync(dir).isDirectory())throw Error('모듈 위치 오류')
 const path=dir+'/v'+e.id+'.mjs'
 if(!existsSync(path))writeFileSync(path,code,{flag:'wx',mode:0o600})
 if(!lstatSync(path).isFile()||readFileSync(path,'utf8')!==code)throw Error('소스 변조 또는 버전 충돌')
 installed.set(e.id,decide);e.file=path
}
export function execute(e,v,d,rain,n){
 const expected=compute(e.program,v,e.mem,d,rain,n)
 const f=installed.get(e.id)
 if(!f)throw Error('설치되지 않은 모듈')
 const got=f(...names.slice(0,7).map(k=>v[k]),d%60,+rain,n,...e.mem,v.morale??12,v.disputes??0,v.villages??1,v.owners??0)
 if(JSON.stringify(got)!==JSON.stringify([expected.pulse,...expected.mem]))throw Error('효과 검증 실패')
 return {pulse:got[0],mem:got.slice(1)}
}
export function unload(id){installed.delete(id)}
