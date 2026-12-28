import {DatabaseSync} from 'node:sqlite'
import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync,existsSync,mkdirSync,writeFileSync,copyFileSync,readdirSync,statfsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
export function history(db,s){
 db.exec('CREATE TABLE IF NOT EXISTS past(d INTEGER PRIMARY KEY,data BLOB);CREATE TABLE IF NOT EXISTS terrain(i INTEGER PRIMARY KEY,data TEXT);CREATE TABLE IF NOT EXISTS dead(i INTEGER PRIMARY KEY,data TEXT);CREATE INDEX IF NOT EXISTS eventtime ON log(t)')
 const html=readFileSync('history.html')
 let known=db.prepare('select count(*) n from terrain').get().n,dead=db.prepare('select count(*) n from dead').get().n
 function record(){
 if(s.t%24)return
 const day=s.t/24
 if(day%12===0&&statfsSync('.').bavail*statfsSync('.').bsize<1024**3)s.paused=true
 const tiles=s.atlas.tiles
 for(;known<tiles.length;known++)db.prepare('insert into terrain values(?,?)').run(known,JSON.stringify(tiles[known]))
 for(;dead<s.life.graves.length;dead++)db.prepare('insert into dead values(?,?)').run(dead,JSON.stringify(s.life.graves[dead]))
 const data={...s,logEnd:db.prepare('select max(id) id from log').get().id||0,usage:{},atlas:{...s.atlas,tiles:tiles.map(b=>[b.supply,b.animals,b.plants,b.camp,b.village])},life:{...s.life,graves:dead}}
 db.prepare('insert or replace into past values(?,?)').run(day,gzipSync(JSON.stringify(data),{level:2}))
 }
 function get(d,dbHandle=db){
 const row=dbHandle.prepare('select data from past where d=?').get(d)
 if(!row)return
 const a=JSON.parse(gunzipSync(row.data))
 const terrain=dbHandle.prepare('select data from terrain where i<? order by i').all(a.atlas.tiles.length)
 a.atlas.tiles=a.atlas.tiles.map(([supply,animals,plants,camp,village],i)=>({...JSON.parse(terrain[i].data),supply,animals,plants,camp,village}))
 a.life.graves=dbHandle.prepare('select data from dead where i<? order by i').all(a.life.graves).map(x=>JSON.parse(x.data))
 return a
 }
 function read(u,send,res){
 const k=u.pathname
 if(k==='/history')send(html)
 else if(k==='/past'){
 const d=Number(u.searchParams.get('day'))
 const a=u.searchParams.has('day')?get(d):s
 if(!a)send({},404)
 else send({a,min:db.prepare('select min(d) d from past').get().d,max:Math.floor(s.t/24),events:db.prepare("select t,k,msg from log where t<=? and id<=? and k not in ('행동','하루','생태','개척','회의','의식','대화','협력') order by t desc,id desc limit 60").all(a.t,a===s?Number.MAX_SAFE_INTEGER:a.logEnd),branches:existsSync('branches')?readdirSync('branches'):[],artifacts:existsSync('output')?readdirSync('output').filter(x=>/^final\.(pdf|png)$|^card[1-4]\.png$/.test(x)):[]})
 }else if(/^\/output\/(final\.pdf|card[1-4]\.png)$/.test(k)&&existsSync('.'+k)){
 res.writeHead(200,{'Content-Type':k.endsWith('.pdf')?'application/pdf':'image/png'});res.end(readFileSync('.'+k))
 }else return false
 return true
 }
 function post(u,send){
 const m=/^\/branch\/(\d{1,9})$/.exec(u.pathname)
 if(!m)return false
 const a=get(+m[1])
 if(!a||!a.people.length||!s.paused||s.branch){send({},409);return true}
 const dir='branches/d'+m[1]+'-'+randomUUID().slice(0,8)
 mkdirSync(dir,{recursive:true,mode:0o700})
 for(const file of readdirSync('.').filter(x=>/^[a-z]+\.(html|mjs|cjs)$/.test(x)))copyFileSync(file,dir+'/'+file)
 const b=new DatabaseSync(dir+'/yeoul5.sqlite')
 a.paused=true;a.branch=dir;a.usage=structuredClone(s.usage);a.rng=parseInt(randomUUID().slice(0,8),16)
 b.exec('create table world(id integer primary key,data text)')
 b.exec("create table log(id integer primary key,t integer,k text,msg text,url text);begin")
 const add=b.prepare('insert into log values(?,?,?,?,?)')
 for(const r of db.prepare("select * from log where id<=? and k in ('독서','덧글','위기','세대','추모','제안','가족','정치','관계','독립','재해') order by id").iterate(a.logEnd))add.run(r.id,r.t,r.k,r.msg,r.url)
 b.exec('commit')
 b.prepare('insert into world values(1,?)').run(JSON.stringify(a));b.close()
 writeFileSync(dir+'/open.command','#!/bin/zsh\ncd "${0:A:h}"\nexec node server.mjs\n',{mode:0o700})
 send({dir});return true
 }
 let generating=false
 function after(){
 if(process.env.YEOUL_EXPORT!=='1'||s.people.length||generating||existsSync('output/final.pdf'))return
 generating=true
 const child=spawn(process.execPath,['export.cjs'],{stdio:'inherit'})
 child.on('exit',()=>generating=false)
 }
 return {read,post,record,after}
}
