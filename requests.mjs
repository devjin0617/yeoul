import {read as facts} from './lab.mjs'
import {develop} from './mind.mjs'
import {mkdtemp,writeFile,readFile,unlink,rmdir} from 'node:fs/promises'
const plans={
 module:'새 세계 모듈 개발 · 격리 시험 통과 후 적용',
 rain:'물 긷기를 다음 활동 후보로 등록',
 rest:'휴식을 다음 활동 후보로 등록',
 safe:'위험 작업 전 휴식을 고려',
 art:'Codex로 해당 지역 풍경화 규칙 개발 · 즉시 한 장과 날씨별 최대 4장 보관',
 blocked:'별도 검토 필요 · 자동 실행 불가'
}
function classify(r){
 if(r.kind==='기도'){
 if(r.msg==='메마른 땅에 비가 오기를.')return 'rain'
 if(r.msg==='내일도 다들 무사히 마을로 돌아오기를.')return 'safe'
 return 'blocked'
 }
 if(r.kind==='속마음'){
 if(r.msg==='오늘은 조용히 쉬고 싶다.')return 'rest'
 if(/^언젠가 (여울|들판|침엽수림|습지|꽃밭|개울|산기슭|대숲|호숫가|과수림|갯벌|해송림|석호|북녘 대륙|화산 대륙|운무 대륙)의 풍경을 그림으로 남기고 싶다\.$/.test(r.msg))return 'art'
 if(r.msg==='언젠가 가족과 함께 이 마을의 이야기를 이어 가고 싶다.')return 'blocked'
 }
 if(r.kind==='소망')return /^(세대가 함께 쌓은 지식을 보존하고 싶어요|(?:식량 마련|식수 확보|목재 비축)의 어려움이 반복돼요)\. 우리만의 새 제도를 연구해 주세요\.$/.test(r.msg)?'module':'blocked'
}
const num=(x,l,h)=>Number.isInteger(x)&&x>=l&&x<=h
const vector=(v,n,l,h)=>Array.isArray(v)&&v.length===n&&v.every(x=>num(x,l,h))
export function validate(p){
 if(!p||Object.keys(p).sort().join()!=='effect,ground,grove,hills,onHour,sky,stream,sun,weather'||p.effect!=='paint'||!num(p.onHour,6,18)||!num(p.weather?.length,1,3)||!vector(p.weather,p.weather.length,0,3)||new Set(p.weather).size!==p.weather.length||
 !vector(p.sky,3,0,255)||!vector(p.ground,3,0,255)||!vector(p.hills,9,12,32)||new Set(p.hills).size<2||
 !vector(p.sun,3,3,84)||p.sun[0]<12||!num(p.sun[1],7,14)||p.sun[2]>6||!vector(p.grove,5,6,88)||new Set(p.grove).size!==5||!vector(p.stream,6,-8,8))throw Error('검증 실패')
}
function capture(p,tile,t,weather,album,first=false){
 const w=['맑음','비','가뭄','흐림'].indexOf(weather)
 if(w<0||!first&&(t%24!==p.onHour||!p.weather.includes(w)))return
 const key=first?'first':w
 if(!album[key])album[key]={land:tile.land,x:tile.x,y:tile.y,t,weather,plants:tile.plants||0,animals:tile.animals||0,kind:tile.kind??2}
}
export async function stage(program,tile,signal){
 const dir=await mkdtemp('/tmp/yeoul-art-'),file=dir+'/landscape.json'
 try{
 if(JSON.stringify(program).length>512)throw Error()
 await writeFile(file,JSON.stringify(program),{mode:0o600,flag:'wx'})
 const p=JSON.parse(await readFile(file,'utf8'));validate(p)
 const clone=structuredClone(tile),album={}
 for(let t=0;t<192;t++)capture(p,clone,t,['맑음','비','가뭄','흐림'][Math.floor(t/24)%4],album)
 if(JSON.stringify(tile)!==JSON.stringify(clone)||Object.keys(album).length!==p.weather.length)throw Error()
 signal.throwIfAborted()
 return p
 }finally{await unlink(file).catch(()=>{});await rmdir(dir).catch(()=>{})}
}
export function checklist(db,s,save,jobs,allowed,job,draw=develop){
 db.exec(`CREATE TABLE IF NOT EXISTS answers(id INTEGER PRIMARY KEY,mode TEXT,status TEXT,note TEXT,history TEXT,program TEXT,album TEXT,backup TEXT);
 CREATE INDEX IF NOT EXISTS answer_status ON answers(status,id)`)
 const lookup=db.prepare('SELECT r.*,a.mode,a.status,a.note,a.history,a.program,a.album FROM answers a JOIN reflections r USING(id) WHERE a.id=?')
 const insert=db.prepare("INSERT OR IGNORE INTO answers(id,mode,status,note,history) VALUES(?,?,?,?,?)")
 const change=db.prepare('UPDATE answers SET status=?,note=?,history=? WHERE id=?')
 function mark(id,status,note){
 const r=lookup.get(id)
 const hist=JSON.parse(r.history)
 hist.push({status,note,t:s.t,at:Date.now()})
 change.run(status,note,JSON.stringify(hist),id)
 }
 function register(r,fresh=false){
 const mode=classify(r);if(!mode)return
 const blocked=mode==='blocked'
 const inserted=insert.run(r.id,mode,blocked?'보류':'대기',blocked?'허용 범위 밖 또는 가족의 자율 결정 필요':'관리자 체크 필요','[]')
 if(!fresh||!inserted.changes||blocked||!s.lab.prayers||!s.auto)return
 if(mode==='module'&&!s.lab.modules)return
 if(mode==='art'||mode==='module'){
 const duplicate=db.prepare("SELECT 1 FROM answers a JOIN reflections r USING(id) WHERE mode=? AND msg=? AND status IN ('승인됨','처리 중') LIMIT 1").get(mode,r.msg)
 if(duplicate){mark(r.id,'보류','비슷한 요청이 진행 중이거나 이미 완료됨');return}
 }
 mark(r.id,'승인됨','자동 승인 · 실행 대기')

 }
 for(const r of db.prepare("SELECT r.* FROM reflections r LEFT JOIN answers a USING(id) WHERE a.id IS NULL AND r.kind IN ('기도','소망','속마음')").all())register(r)
 for(const {id} of db.prepare("SELECT id FROM answers WHERE status='처리 중' AND mode!='module'").all())mark(id,'실패','재시작으로 중단 · 재승인 필요')
 function list(person,before){
 const rows=db.prepare("SELECT r.*,a.mode,a.status,a.note,a.history,COALESCE(a.program,CASE WHEN a.status='철회' THEN a.backup END) program,a.album FROM answers a JOIN reflections r USING(id) WHERE id<? AND (?='' OR person=?) ORDER BY id DESC LIMIT 41").all(before,person,person)
 return rows.map(r=>({...r,plan:plans[r.mode],history:JSON.parse(r.history),program:JSON.parse(r.program),album:JSON.parse(r.album)}))
 }
 function approve(id,action){
 const r=lookup.get(id)
 if(!r||classify(r)!==r.mode||r.mode==='blocked')return false
 if(action==='revoke'){
 if(!r.program||r.status!=='완료')return false
 db.exec('BEGIN IMMEDIATE')
 db.prepare('UPDATE answers SET backup=program,program=NULL WHERE id=?').run(id)
 mark(id,'철회','추가 그림 생성 중지 · 기존 작품 보존')
 db.exec('COMMIT');return true
 }
 if(r.mode==='module'&&action==='retry'&&s.lab.queue.some(e=>e.request===id))return false
 if(!['approve','retry'].includes(action))return false
 if((action==='approve'&&r.status!=='대기')||(action==='retry'&&!['실패','보류'].includes(r.status)))return false
 mark(id,'승인됨',s.paused?'세계 재개 대기':'처리 순서 대기')
 return true
 }
 function localPlans(){
 // Called inside the same SQLite transaction as the simulation clock.
 const pending=db.prepare("SELECT a.id,a.mode,r.t,r.person FROM answers a JOIN reflections r USING(id) WHERE status='승인됨' ORDER BY a.id").all()
 const seen=new Set()
 for(const r of pending){
 const p=s.people.find(x=>x.name===r.person)
 if(!p){mark(r.id,'종결','주민의 생이 끝남');continue}
 if(!['rain','rest','safe'].includes(r.mode))continue
 if(s.t-r.t>48){mark(r.id,'종결','이틀 경과 · 오래된 요청');continue}
 const key=p.uid+':'+r.mode
 if(seen.has(key)||p.prayerPlan?.until>s.t&&p.prayerPlan.kind===r.mode){mark(r.id,'통합','같은 주민의 진행 중인 부탁에 합침');continue}
 seen.add(key)
 if(!s.auto||s.paused||p.prayerPlan?.until>s.t)continue
 p.prayerPlan={kind:r.mode,until:s.t+24,id:r.id}
 mark(r.id,'완료',plans[r.mode]+' · 하루 동안 주민이 최종 결정')
 }
 }
 function sync(){
 localPlans()
 for(const e of s.lab.queue){
 if(!e.request)continue
 const row=lookup.get(e.request)
 if(!row)continue
 const state=({'적용':'완료','보류':'보류','철회':'철회','종료':'완료'})[e.state]
 if(state&&row.status!==state)mark(e.request,state,'주민 연구소 v'+e.id+' · '+(e.title||'새 제도')+' · '+e.note)
 }
 }
 function pump(){
 if(s.paused||!s.auto)return
 const row=db.prepare("SELECT id FROM answers WHERE status='승인됨' AND mode IN ('art','module') AND (mode!='module' OR ?=1) ORDER BY mode='art',id LIMIT 1").get(+(!!s.lab.modules&&!!s.auto&&s.lab.mode===2))
 if(!row)return
 const id=row.id,r=lookup.get(id)
 const person=s.people.find(p=>p.name===r.person)
 if(!person||classify(r)!==r.mode)return mark(id,'보류','주민 또는 원문 불일치')
 if(r.mode==='module'){
 if(!s.people.some(p=>p.age>=18))return mark(id,'보류','성인 주민 필요')
 const snapshot=facts(s).v
 const target=r.msg.startsWith('식량')?'food':r.msg.startsWith('식수')?'water':r.msg.startsWith('목재')?'wood':'learning'
 const context=target==='learning'?'mentoring and knowledge transfer between generations':'recurring scarcity of '+target
 const e={id:++s.lab.serial,by:r.person,request:id,context,snapshot,target,created:s.t,priority:100,state:'대기',observation:target==='learning'?'세대 간 지식 전승':'반복되는 물자 부족',uses:0,total:0,note:'소망에서 개발 요청'}
 s.lab.queue.push(e)
 save(()=>mark(id,'처리 중','주민 연구소 v'+e.id+' · 개발 대기'))
 return
 }
 if(r.mode==='art'){
 const tile=s.atlas.tiles.filter(t=>t.t<=r.t&&r.msg==='언젠가 '+t.land+'의 풍경을 그림으로 남기고 싶다.').at(-1)
 if(!tile)return mark(id,'보류','발견 지역 확인 필요')
 const key=tile.x+','+tile.y
 for(const other of db.prepare("SELECT album FROM answers WHERE program IS NOT NULL").all()){
 const a=JSON.parse(other.album).first
 if(a.x+','+a.y===key)return mark(id,'보류','이 지역에 이미 그림 규칙이 있습니다.')
 }

 if(!s.auto||jobs.has('Codex'))return
 const recent=(s.usage.art||[]).filter(n=>Date.now()-n<86400000)
 if(!allowed('Codex'))return
 s.last.lastKind='art'
 s.usage.art=[...recent,Date.now()]
 mark(id,'처리 중','Codex · landscape.json 개발 및 8일 독립 시험')
 save()
 job('Codex',40000,async signal=>{
 try{
 const {a,tokens}=await draw(signal)
 const p=await stage(a,tile,signal)
 signal.throwIfAborted()
 const album={}
 capture(p,tile,s.t,s.weather,album,true)
 if(!album.first)throw Error()
 db.exec('BEGIN IMMEDIATE')
 db.prepare('UPDATE answers SET backup=?,program=?,album=? WHERE id=?').run(JSON.stringify({program:null,album:null}),JSON.stringify(p),JSON.stringify(album),id)
 mark(id,'완료',tile.land+' ('+key+') 풍경화 규칙 적용 · '+p.onHour+'시 '+p.weather.map(k=>['맑음','비','가뭄','흐림'][k]).join('/')+' · 검증 통과 · 출력 '+(tokens??'?')+' 토큰')
 db.exec('COMMIT')
 }catch{
 if(!signal.aborted)s.usage.backoff=Date.now()+120000
 if(db.isTransaction)db.exec('ROLLBACK')
 mark(id,'실패',signal.aborted?'실행 중단 · 재승인 필요':'개발 또는 검증 실패 · 변경 없음 · 재승인 필요')
 }
 })
 return
 }

 }
 function paint(){
 for(const r of db.prepare('SELECT id,program,album FROM answers WHERE program IS NOT NULL').all()){
 try{
 const p=JSON.parse(r.program),album=JSON.parse(r.album);validate(p)
 if(s.t%24!==p.onHour)continue
 const tile=s.atlas.tiles.find(t=>t.x===album.first.x&&t.y===album.first.y)
 capture(p,tile,s.t,s.weather,album)
 db.prepare('UPDATE answers SET album=? WHERE id=?').run(JSON.stringify(album),r.id)
 }catch{
 db.prepare('UPDATE answers SET program=NULL WHERE id=?').run(r.id)
 mark(r.id,'보류','실행 검증 실패 · 자동 철회')
 }
 }
 }
 return {register,list,approve,pump,paint,sync}
}
