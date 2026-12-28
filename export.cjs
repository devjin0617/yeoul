const {DatabaseSync}=require('node:sqlite'),fs=require('node:fs')
const {chromium}=require('playwright')
process.umask(0o077)
const db=new DatabaseSync('yeoul5.sqlite',{readOnly:true})
const s=JSON.parse(db.prepare('select data from world').get().data)
if(s.people.length)throw Error('종료 전')
const g=s.life.graves,f=s.future,last=g.at(-1)
const date=t=>Math.floor(t/1152)+'년 '+Math.floor(t%1152/96)+'개월 '+Math.floor(t%96/24)+'일'
const fmt=x=>Object.entries(x).map(([k,v])=>k+' '+v+'회').join(' · ')||'기록 없음'
const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const stats=[
 ['여울 5의 마지막 날',date(s.t),last.name+' · '+last.age+'세 · '+last.cause],
 ['이곳에서 살아간 사람들',g.length+'명','출생 '+f.births+'명 · 최고 인구 '+f.peak+'명 · '+Math.max(...g.map(p=>p.generation))+'세대'],
 ['주민이 남긴 발자취',s.atlas.tiles.length+'곳','마을 '+s.society.towns.length+'곳 · 연구 '+s.lab.serial+'건 · 주민 제안 '+f.serial+'건'],
 ['제단에 남겨진 책',s.book.count+'편','독서 '+s.book.reads+'회 · 관심을 보인 횟수 '+s.book.insights+'회']
]
const html=rows=>rows.map(row=>'<tr>'+row.map(x=>'<td>'+escape(x)+'</td>').join('')+'</tr>').join('')
const rows=db.prepare("select t,k,msg from log where k in ('세대','독립','위기','추모','정치','제안','관계','재해') order by t desc,id desc limit 100").all()
const modules=[...db.prepare('select data from inventions').all().map(r=>JSON.parse(r.data)),...s.lab.queue].sort((a,b)=>a.id-b.id)
fs.mkdirSync('output',{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1080,height:1350}})
 await p.route('**/*',r=>r.abort())
 await p.setContent('<meta charset=utf-8><style>@page{size:A4;margin:18mm}body{font:15px/1.65 system-ui;color:#183f37;word-break:keep-all}h1{border-bottom:2px solid;padding-bottom:16px}h2{break-after:avoid;color:#a35f32}section{break-before:page}td{border-bottom:1px solid #ccc;padding:7px;font-size:13px}tr{break-inside:avoid}table{width:100%;border-collapse:collapse}</style><h1>여울 5 · 문명 종결 보고서</h1>'+stats.map(([h,n,x])=>'<h2>'+escape(h)+'　'+escape(n)+'</h2>'+escape(x)).join('')+'<h2>사망 원인</h2>'+escape(fmt(f.losses))+'<h2>가족 계획 보류 관측</h2>'+escape(fmt(f.blocks))+'<p>같은 사유의 반복 관측이 포함됩니다. 개별 사인의 집계만으로 소멸의 단일 원인을 단정할 수 없습니다.</p><section><h1>주민 계보</h1><table>'+html(g.map(x=>[x.name,x.generation+'세대',x.parents?.join(' · ')||'첫 주민',x.age+'세',date(x.died),x.cause]))+'</table></section><section><h1>최근 주요 사건 100건 이내</h1><table>'+html(rows.map(x=>[date(x.t),x.k,x.msg]))+'</table></section><section><h1>연구와 결과</h1><table>'+html(modules.map(x=>[x.id,x.by,x.title||x.observation,x.state,x.uses+'회']))+'</table></section>')
 await p.pdf({path:'output/staging.pdf',preferCSSPageSize:true,printBackground:true})
 for(const [i,[h,n,x]] of stats.entries()){
 await p.setContent('<style>body{margin:0;padding:85px;background:'+(i%2?'#eee7cd;color:#15453b':'#103e3d;color:#fff3d8')+';font:600 36px/1.6 system-ui;word-break:keep-all}h1{margin:200px 0 20px;font-size:78px}strong{font-size:94px;color:'+(i%2?'#af502f':'#ffd480')+'}footer{position:absolute;bottom:100px;border-top:2px solid;padding-top:30px;width:900px}svg{position:absolute;bottom:220px;left:0}</style>여울 5　 /　 AI 문명 기록<h1>'+escape(h)+'</h1><strong>'+escape(n)+'</strong><p>'+escape(x)+'</p><svg width="1080" height="310"><circle cx="820" cy="112" r="75" fill="#ed984b"/><path fill="#608e76" d="M0 180L250 40L590 206L740 124L1080 240V310H0Z"/><path fill="#246861" d="M0 235L240 182L390 224L920 122L1080 195V310H0Z"/></svg><footer>문명 종결 보고서　　　　　　　　　0'+(i+1)+' / 04</footer>')
 await p.screenshot({path:'output/card'+(i+1)+'.png'})
 }
 fs.renameSync('output/staging.pdf','output/final.pdf')
 }finally{await b.close()}
})()
