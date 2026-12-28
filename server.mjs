import {project} from './compact.mjs'
import {control} from './screen.mjs'
const codex=process.env.YEOUL_CODEX==='1'
const web=process.env.YEOUL_WEB==='1'
import {attend} from './institutions.mjs'
import {subjects,propose,references,encyclopedia} from './inquiry.mjs'
import {echoes} from './echoes.mjs'
import {visit,inspired,chapters} from './guidebook.mjs'
import {start,lives,climate,roll,danger} from './evolution.mjs'
import {history} from './history.mjs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const isolated=process.env.YEOUL_TEST==='yes'
if(isolated&&!process.cwd().includes('/yeoul-test-'))throw Error('test copy only')
import {directives,guide} from './directives.mjs'
import {mailbox} from './letters.mjs'
import * as health from './health.mjs'
import * as social from './society.mjs'
import {initLife,dawn,exchange,cooperate} from './living.mjs'
import * as lab from './lab.mjs'
import {checklist} from './requests.mjs'
import {init,adult,altar,withdraw,reflect} from './altar.mjs'
import {migrate,ecology,decide} from './frontier.mjs'
import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {think} from './mind.mjs'
process.umask(0o077)
const db=new DatabaseSync('yeoul5.sqlite')
db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL')
db.exec('CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY,data TEXT); CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY,t INTEGER,k TEXT,msg TEXT,url TEXT)')
const topics=['농업','관개','목공','퇴비','빗물 집수','도자기','직조','윤작','풍차','양봉','제지술','인쇄술']
const questions=['농업이란 무엇일까?','관개는 어떤 방식으로 물을 줄까?','목공은 무엇을 만들까?','퇴비는 무엇으로 만들까?','빗물은 어떻게 모을까?','도자기는 어떻게 만들까?','실로 천을 어떻게 짤까?','윤작이란 무엇일까?','풍차는 어떤 힘을 쓸까?','양봉은 무엇을 얻는 일일까?','종이는 어떻게 만들까?','글을 여러 부 찍는 방법은?']
const actions=['채집','물 긷기','벌목','건설','휴식','기록','탐험','개척','제단 기원','배움','간호','제단 독서','지침서 집필']
const projects=['오두막','텃밭','저수조','공방','서고','마을 회관']
const s=JSON.parse(db.prepare('SELECT data FROM world').get()?.data??'null')??{
 t:0,speed:240,auto:2,paused:true,weather:'맑음',stock:[56,56,12],forest:20,level:0,work:0,books:0,known:[],last:{},usage:{},choices:[],count:Array(6).fill(0),
 people:'은하 시온'.split(' ').map((name,i)=>({name,gender:i%2?'남':'여',ageDays:(20+i)*48,energy:90,hp:100,act:4,idea:i%12,source:'본능'}))}
init(s)
lab.setup(s)
const newAtlas=migrate(s)
initLife(s);start(s);s.lab.visitors=0
s.book??={reads:0,insights:0,count:0,latest:[],last:-48};while(s.count.length<13)s.count.push(0)
social.initialize(s)
s.inquiries??=[]
for(const item of s.inquiries){topics.push(item.topic);questions.push(item.question)}
await lab.restore(s)
db.exec('CREATE TABLE IF NOT EXISTS inventions(id INTEGER PRIMARY KEY, data TEXT)')
db.exec('CREATE TABLE IF NOT EXISTS reflections(id INTEGER PRIMARY KEY,t INTEGER,person TEXT,kind TEXT,msg TEXT);CREATE INDEX IF NOT EXISTS reflection_person ON reflections(person,id)')
const paths=echoes(db,s)
const privateRows=[]
const logs=[]
function log(k,msg,url=''){logs.push([s.t,k,msg,url])}
const writeLog=db.prepare('INSERT INTO log(t,k,msg,url) VALUES(?,?,?,?)')
const archive=history(db,s)
let inbox
function save(atomic){
 db.exec('BEGIN IMMEDIATE')
 for(const row of privateRows){
 const id=db.prepare('INSERT INTO reflections(t,person,kind,msg) VALUES(?,?,?,?)').run(...row).lastInsertRowid
 inbox?.register({id,kind:row[2],msg:row[3]},true)
 }
 if(atomic)atomic()
 paths.flush()
 inbox?.sync()
 const finished=s.lab.queue.filter(e=>['보류','철회','종료'].includes(e.state))
 for(const e of finished.slice(0,-15)){
 db.prepare('INSERT OR REPLACE INTO inventions VALUES(?,?)').run(e.id,JSON.stringify(e))
 s.lab.queue.splice(s.lab.queue.indexOf(e),1)
 }
 privateRows.length=0
 for(const l of logs)writeLog.run(...l)
 archive.record()
 db.prepare('INSERT OR REPLACE INTO world VALUES(1,?)').run(JSON.stringify(s))
 db.exec('COMMIT');archive.after();logs.length=0
}
db.exec("CREATE INDEX IF NOT EXISTS log_kind ON log(k,id)")
if(newAtlas){log('준비','여울 5 · 시작 대기');save()}
const jobs=new Map()
function allowed(k,delay,max){
 if(k==='Codex'?!codex:!web)return false
 const now=Date.now(),times=(s.usage[k]||[]).filter(t=>now-t<86400000)
 if(isolated||s.paused||jobs.has(k)||k==='Codex'&&now<(s.usage.backoff||0)||k!=='Codex'&&(times.length>=max||now-(times.at(-1)||0)<delay))return false
 s.usage[k]=[...times,now];return true
}
function job(k,ms,fn){
 const c=new AbortController();jobs.set(k,c)
 const timer=setTimeout(()=>c.abort('timeout'),ms)
 fn(c.signal).catch(()=>{if(k==='Codex'&&c.signal.reason!=='pause')s.usage.backoff=Date.now()+120000;if(c.signal.reason!=='pause')log('사건',k+' 실패 · '+(k==='Codex'?'생존 규칙 유지':'자료 미등록'))}).finally(()=>{
 clearTimeout(timer);if(jobs.get(k)===c)jobs.delete(k);save()
 })
}
inbox=checklist(db,s,save,jobs,allowed,job)
db.exec("CREATE INDEX IF NOT EXISTS active_paintings ON answers(id) WHERE program IS NOT NULL; CREATE INDEX IF NOT EXISTS answer_queue ON answers(status,mode,id)")
const artWaiting=()=>!!db.prepare("SELECT 1 FROM answers WHERE mode='art' AND status='승인됨' LIMIT 1").get()
for(const e of s.lab.queue)if(e.state==='개발 중'){e.state='보류';e.note='서버 재시작으로 중단'}
const instructions=directives(db,s,save,log)
const letters=mailbox(db,s,allowed,job,save,paths)
function council(){
 if(letters.waiting())return
 // Stage the research launch until the complete midnight tick is durable.
 let start
 const meet=s.last.lastKind==='lab'&&s.people.filter(adult).length>=2&&Math.floor(s.t/288)!==s.last.meetingWindow
 if(!meet&&lab.launch(s,log,()=>{},(...args)=>{start=()=>job(...args)},allowed,artWaiting()))return start
 if(artWaiting())return
 const speakers=s.people.filter(adult).sort((a,b)=>((a.uid+Math.floor(s.t/24))%s.people.length)-((b.uid+Math.floor(s.t/24))%s.people.length)).slice(0,2)
 if(speakers.length<2)return
 const event=[s.people.length,Math.floor(s.atlas.tiles.length/24),s.stock[0]<4,s.stock[1]<4,s.level,s.known.length,Math.floor(s.t/288)].join('-')
 if(s.last.council===event)return
 if(!s.auto||!allowed('Codex'))return
 s.last.council=event;s.last.lastKind='meeting';s.last.meetingWindow=Math.floor(s.t/288)
 log('회의','두 주민이 다음 행동과 연구 주제를 논의합니다.')
 job('Codex',40000,async signal=>{
 const options=subjects(s).slice(0,24)
 const {a,tokens}=await think({options,needs:{population:s.people.length,camps:s.atlas.camps,children:s.people.filter(p=>p.age<18).length},guidance:speakers.map(p=>p.guidance?.map(x=>x.text)||[]),food:s.stock[0],water:s.stock[1],timber:s.stock[2],energy:speakers.map(p=>p.energy),building:s.level,known:s.known.map(i=>topics[i]),topics},signal)
 signal.throwIfAborted()
 if(s.people.includes(speakers[0]))propose(s,speakers[0],options,a[4],log)
 s.choices=[];speakers.forEach((p,i)=>{const at=s.people.indexOf(p);if(at>=0){s.choices[at]=a[i];p.idea=a[i+2]}})
 log('회의','Codex · '+speakers.map((p,i)=>p.name+' '+actions[a[i]]+' / '+topics[p.idea]).join(' · ')+' (출력 '+(tokens??'?')+' 토큰)')
 })
}
function rite(){
 if(!s.auto)return
 if(s.known.length>=12&&!s.inquiries.some(x=>!x.done&&!x.failed)){
 const options=subjects(s),speaker=s.people.find(p=>p.age>=18)
 if(speaker&&options.length){
 const i=Math.floor(s.t/24)%options.length
 propose(s,speaker,options,[i,options[i]+'에 관해 우리 마을이 더 배울 점은 무엇일까?'],log)
 }
 }
 for(const item of s.inquiries)if(!topics.includes(item.topic)){topics.push(item.topic);questions.push(item.question)}
 const left=topics.map((_,i)=>i).filter(i=>!s.known.includes(i)&&!s.inquiries[i-12]?.failed)
 if(!left.length)return
 const speakers=s.people.filter(adult)
 if(!speakers.length)return
 const proposals=speakers.map((p,i)=>left.includes(p.idea)?p.idea:left[(i+Math.floor(s.t/24))%left.length])
 const fresh=left.filter(i=>i>=12)
 const id=fresh.length&&(!left.some(i=>i<12)||Math.floor(s.t/24/s.lab.study)%3===0)?fresh[Math.floor(s.t/24)%fresh.length]:proposals[Math.floor(s.t/24)%speakers.length]
 log('의식',speakers.map((p,i)=>p.name+' “'+questions[proposals[i]]+'”').join(' · '))
 if(!allowed('조회',600000,16)){
 if(s.last.defer==null||s.t-s.last.defer>=24*12){log('제약','웹 조회 대기 · 진행 중이거나 10분 간격 또는 24시간 16회 제한');s.last.defer=s.t}
 return
 }
 log('의식','선정 · '+questions[id])
 job('조회',9000,async signal=>{
 const url='https://ko.wikipedia.org/wiki/'+encodeURIComponent(topics[id].replaceAll(' ','_'))
 try{
 const r=await fetch(id>=12?encyclopedia(topics[id]):url.replace('/wiki/','/api/rest_v1/page/summary/'),{signal,redirect:'error',credentials:'omit',headers:{'User-Agent':'Seedworld/1.0 (local educational simulator)'}})
 if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error()
 let buf=Buffer.alloc(0)
 for await(const b of r.body){if(buf.length+b.length>65536)throw Error();buf=Buffer.concat([buf,b])}
 const raw=JSON.parse(buf)
 const page=raw.query?.pages?.[0]
 const d=id>=12?{type:'standard',extract:page?.extract}:raw
 if(d.type!=='standard'||typeof d.extract!=='string'||d.extract.length<15)throw Error()
 signal.throwIfAborted()
 if(id>=12){references(s,page);const item=s.inquiries[id-12];item.done=true;item.url=url;item.learned=s.t;item.extract=d.extract.replace(/[<>]/g,' ').slice(0,320)}
 s.known.push(id);log('지식',questions[id]+' '+d.extract.replace(/[\x00-\x1f<>]/g,' ').slice(0,320)+(d.extract.length>320?'…':'')+' · '+new Date().toLocaleDateString('ko-KR'),url)
 }catch(err){
 if(!signal.aborted&&id>=12){s.inquiries[id-12].failed=true;log('제약','자료를 확인할 수 없어 미등록 · '+topics[id])}
 throw err
 }
 })
}
function tick(flush=true){
 if(s.paused)return
 let startResearch
 const h=s.t%24,r=s.stock
 if(h===0){
 if(s.t)dawn(s,log)
 if(!s.people.length){paths.consider();stop('Codex');stop('조회');save();schedule();return}
  climate(s,log);lives(s,log);s.forest=Math.min(24,s.forest+6);startResearch=council()}
 if(h===6){ecology(s,log);if(s.level>=2)r[0]+=s.weather==='가뭄'?1:4;if(s.weather==='비')r[1]+=s.level>=3?8:2}
 if(h===12&&Math.floor(s.t/24)%s.lab.study===0)rite()
 r.forEach((v,i)=>r[i]=Math.min(60,v))
 health.morning(s,log)
 lab.daily(s,log)
 altar(s,log)
 social.society(s,log)
 exchange(s,log,(...row)=>privateRows.push([s.t,...row]))
 reflect(s,(...row)=>privateRows.push([s.t,...row]))
 paths.consider()
 const duties=health.nursing(s,log)
 for(const [i,p] of s.people.entries()){
 const g=social.town(s,p),r=social.stores(s,g)
 const population=s.people.filter(x=>x.home===p.home).length
 const reserve=Math.max(8,Math.ceil(population*(h>=14?3.2:1.8)))
 const supply=Math.min(r[0]+(g.night?.[0]||0),r[1]+(g.night?.[1]||0))
 const stocked=supply>=reserve&&Math.min(r[0],r[1])>=8
 const motivated=[p.energy<75||s.weather==='비'||s.life.season==='겨울',p.scarcity[0]>0||r[0]<reserve+6,p.scarcity[1]>0||s.weather==='가뭄',s.lab.serial>0||g.plan,s.books>120&&p.genes.curious>.4,g.disputes.length||g.votes||g.stress>3][s.level]
 const build=!p.home&&motivated&&roll(s)<.35+p.genes.ambition*.4
 let a=h<6||h>=22||p.energy<14?4:!stocked?(r[0]+(g.night?.[0]||0)<=r[1]+(g.night?.[1]||0)?0:1):g.plan&&r[2]<g.plan.cost&&s.forest?2:build&&r[2]<4&&s.forest?2:build&&r[2]>=4?3:5
 p.source='생활 규칙'
 const rest=health.convalesce(s,p,r)
 if(rest!==null)a=rest
 else if(duties.has(p)){
 p.where=p.home;p.source=duties.get(p).name+' 간호';a=4
 }else{
 if(a!==4&&s.auto&&stocked){
 if(s.choices[i]!=null){a=s.choices[i];s.choices[i]=null;p.source='Codex'}
 else if(roll(s)<s.auto*.18){a=Math.floor(roll(s)*6);p.source='자율 탐색'}
 }
 if((a===2&&!s.forest)||(a===3&&(!motivated||s.level===6||r[2]<4)))a=5
 if(!adult(p)){a=h>=8&&h<17&&p.energy>=14&&p.age>=5?9:4;p.where=p.home;p.source='가족 돌봄'
 if(p.age>=12&&a===9&&Math.min(r[0],r[1])<3&&s.auto&&roll(s)<.55){a=r[0]<=r[1]?0:1;p.source='마을 안 생활 실습'}}
 else if(p.prayer===s.t){a=8;p.where=0;p.source='소망 제안'}
 else {
 const guided=guide(s,p,r)
 if(guided!=null)a=guided
 else{
 a=cooperate(s,p,a,log)
 if(!p.home&&stocked&&p.source!=='협력 약속')a=decide(s,p,i,a,log)
 else p.where=0
 }
 }
 }
 if(p.home){p.where=p.home;if(a===3||a===6||a===7)a=5}
 if(a===5&&p.prayerPlan?.until>s.t&&roll(s)<.45&&!p.ailment&&p.age>=18&&p.source==='생활 규칙'){
 a=p.prayerPlan.kind==='rain'?1:4;p.source='기도 후 선택';log('제단',p.name+' · 기도 후 자율 선택 · '+actions[a]);delete p.prayerPlan
 }
 if(a===5&&inspired(s,p,'휴식')&&p.energy<40&&roll(s)<.5){a=4;p.source='독서 후 휴식'}
 if(a===5&&s.auto&&adult(p)&&p.source==='생활 규칙'&&p.energy<45&&roll(s)<p.drives.생존*.006){a=4;p.source='생존 · 기력 보충'}
 a=visit(s,p,a,log)
 a=attend(s,p,a,roll,log)
 a=paths.choose(p,a,r,stocked)
 p.act=a;const recorded=duties.has(p)?10:a;s.count[recorded]++
 p.energy=Math.min(100,p.energy+(duties.has(p)?-6:a===4?16+s.level:a>=8?-5:a>=6?-14:-7))
 if(a<3){social.harvest(s,p,a,p.age<18?2:(a===2?2:s.weather==='가뭄'?3:4)+(s.known.some(n=>[0,1,2,0,1,1,2,0,2,0,2,2][n]===a)?1:0),log);if(a===2)s.forest--}
 if(a===3){r[2]-=4;if(++s.work>=2+s.level){log('사건',projects[s.level++]+' 완공 · '+p.name);s.work=0}}
 if(a===5){s.books++;if(s.books%100===0)log('사건','마을 기록 '+s.books+'쪽 달성')}
 let fed
 if(h%4===3){const ok=fed=social.meal(s,p,r)
 p.hp=Math.max(0,Math.min(100,p.hp+(ok?4:-15)));if(!ok)log('사건',p.name+' 식수 또는 식량 부족')}
 health.after(s,p,a,fed,log);danger(s,p,fed,log)
 log('행동',p.name+' · '+actions[recorded]+' · '+p.source)
 }
 if(h===23){log('하루',s.weather+' · '+s.count.map((n,i)=>actions[i]+' '+n+'회').join(', ')+' · 잔량 '+r.join('/')+' (식량/물/목재) · 건물 '+s.level+'채 · 지식 '+s.known.length+'건 · 건강 '+s.people.map(p=>p.hp).join('/')+' · 요양 '+(s.people.filter(p=>p.ailment).map(p=>p.name+' '+p.ailment.name).join(', ')||'없음'));s.count.fill(0)}
 if(h===0){
 // Include database side effects and the advanced clock in the same transaction.
 save(()=>{
 if(s.t%240===0)db.prepare("DELETE FROM log WHERE k='행동' AND t<?").run(s.t-2400)
 inbox.paint()
 s.t++
 })
 startResearch?.()
 }else{inbox.paint();s.t++;if(flush||h===23)save()}
}
let timer
function schedule(){
 clearInterval(timer)
 if(s.paused)return
 if(s.speed>240){
 // Retain the hourly simulation and midnight commit. Limit catch-up after stalls.
 const rate=s.speed/10000
 let last=performance.now(),due=0
 timer=setInterval(()=>{
 const now=performance.now()
 due=Math.min(due+(now-last)*rate,rate*400)
 last=now
 while(!s.paused&&due>=1){
 const end=due<2||performance.now()-now>=36
 tick(end)
 due--
 if(end)break
 }
 },50)
 return
 }
 const batch=Math.max(1,Math.floor(s.speed/30))
 timer=setInterval(()=>{for(let i=0;i<batch&&!s.paused;i++)tick(i===batch-1)},Math.round(10000*batch/s.speed))
}
function stop(k){jobs.get(k)?.abort('pause');jobs.delete(k)}
const port=s.branch?3107:3106;const html=Buffer.from(readFileSync('index.html','utf8').replace('</nav>',()=>control+'</nav>').replace('<!--connections-->',()=>'<small>Codex '+(codex?'켜짐':'꺼짐')+' · 웹 조회 '+(web?'켜짐':'꺼짐')+'</small>'));if(s.branch&&!db.prepare('select 1 from past').get())save();archive.after()
createServer((req,res)=>{
 const host=req.headers.host
 const send=(x,status=200)=>{res.writeHead(status,{'Content-Type':Buffer.isBuffer(x)?'text/html; charset=utf-8':'application/json','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",'Referrer-Policy':'no-referrer'});res.end(Buffer.isBuffer(x)?x:JSON.stringify(x))}
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(host))return send({},403)
 const u=new URL(req.url,'http://localhost:'+port)
 if(req.method==='GET'&&archive.read(u,send,res))return
 if(req.method==='POST'){
 if(req.headers.origin!=='http://'+host||req.headers['x-seed']!=='1')return send({},403)
 if(archive.post(u,send))return
 if(!s.people.length)return send({},409)
 if(req.url==='/directives')return instructions.receive(req,send).catch(()=>{if(!res.headersSent)send({},500)})
 if(req.url==='/letters'&&!codex)return send({error:'Codex disabled'},409)
 if(req.url==='/letters')return letters.receive(req,send).catch(()=>{if(!res.headersSent)send({},500)})
 const control=/^\/set\/(mode|field|period|study|retire|prayers|modules|visitors)\/([0-9]{1,9})$/.exec(u.pathname)
 if(control){
 const key=control[1],value=+control[2]
 if(key==='retire'){if(!lab.rollback(s,value,log))return send({},409)}
 else{
 if(!({prayers:[0,1],modules:[0,1],visitors:[0],mode:[0,1,2],field:[0,10,20,40],period:[1,3,7],study:[1,3,7]})[key].includes(value))return send({},400)
 if((key==='mode'&&value!==2||key==='modules'&&!value)&&s.lab.queue.some(e=>e.state==='개발 중'))stop('Codex')
 if(key==='period')s.lab.next=s.t+24*value
 s.lab[key]=value
 }
 save();return send({ok:true})
 }
 const request=/^\/set\/(approve|retry|revoke)\/([1-9][0-9]{0,8})$/.exec(u.pathname)
 if(request)return inbox.approve(+request[2],request[1])?send({ok:true}):send({},409)
 const undo=/^\/set\/withdraw\/([1-5])$/.exec(u.pathname)
 if(undo){if(!withdraw(s,+undo[1],log))return send({},409);save();return send({ok:true})}
 const m=/^\/set\/(paused|speed|auto)\/(\d+)$/.exec(u.pathname)
 if(!m||!({paused:[0,1],speed:[1,2,5,10,15,20,30,40,60,120,240,480,960,1440,2880,5760,11520],auto:[0,1,2]})[m[1]].includes(+m[2]))return send({},400)
 if(!s.people.length&&m[1]==='paused'&&!+m[2])return send({},409)

 s[m[1]]=+m[2]
 if(s.paused||!s.auto){stop('Codex');stop('조회');s.choices=[]}
 if(s.paused)stop('조회')
 save();schedule();return send({ok:true})
 }
 if(['/','/reports','/research'].includes(u.pathname))return send(html)
 if(u.pathname==='/bookdata')return send({chapters,book:s.book,notes:db.prepare("select id,msg from log where k='덧글' and id<? order by id desc limit 40").all(Number(u.searchParams.get('before'))||1e15).map(r=>({...JSON.parse(r.msg),row:r.id})),reads:db.prepare("select t,msg from log where k='독서' order by id desc limit 12").all()})
 if(u.pathname==='/book')return send(readFileSync('book.html'))
 if(u.pathname==='/state')return send(project({...s,test:isolated,artWaiting:artWaiting(),actions,topics,projects,busy:[...jobs.keys()],recent:db.prepare("SELECT * FROM log WHERE k!='행동' ORDER BY id DESC LIMIT 6").all()},req.headers['x-yeoul-view']))
 if(u.pathname==='/logs'){
 const type=u.searchParams.get('type')||'',before=Number(u.searchParams.get('before'))||1e12
 if(type==='directives')return send(instructions.list(before))
 if(type==='letters')return send({...letters.list(before),codex})
 if(type==='health')return send(db.prepare("SELECT * FROM log WHERE id<? AND k IN ('질병','통증','사고','간호','회복') ORDER BY id DESC LIMIT 41").all(before))
 if(type==='society')return send(db.prepare("SELECT * FROM log WHERE id<? AND k IN ('소유','거래','갈등','화해','독립','정치','문화','신앙') ORDER BY id DESC LIMIT 41").all(before))
 if(type==='archive')return send(db.prepare('SELECT data FROM inventions WHERE id<? ORDER BY id DESC LIMIT 41').all(before).map(r=>JSON.parse(r.data)))
 if(type==='requests')return send(inbox.list(u.searchParams.get('person')||'',before))
 if(type==='private'){
 const person=u.searchParams.get('person')||''
 return send(db.prepare("SELECT * FROM reflections WHERE id<? AND (?='' OR person=?) ORDER BY id DESC LIMIT 41").all(before,person,person))
 }
 return send(db.prepare("SELECT * FROM log WHERE id<? AND (CASE WHEN ?='' THEN k!='행동' ELSE k=? END) ORDER BY id DESC LIMIT 41").all(before,type,type))
 }
 send({},404)
}).listen(port,'127.0.0.1',()=>{console.log('Yeoul http://127.0.0.1:'+port);schedule();setInterval(()=>{if(!s.paused&&!isolated){letters.pump();inbox.pump()}},1500)})
