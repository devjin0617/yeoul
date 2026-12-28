function screenControl(){
 const button=document.getElementById('keepScreen')
 const key='yeoul.keepScreen'
 let enabled=true,lock=null,pending=false,hidden=false
 try{enabled=localStorage.getItem(key)!=='off'}catch{}
 const supported=!!navigator.wakeLock?.request
 function show(text){
  button.textContent='화면 유지 · '+text
  button.setAttribute('aria-pressed',String(!!lock&&!lock.released))
 }
 if(!supported){
  show('미지원');button.disabled=true;button.title='HTTPS와 화면 유지 기능을 지원하는 브라우저가 필요합니다.';return
 }
 function visible(){return !hidden&&document.visibilityState==='visible'}
 async function sync(){
  if(!enabled||!visible()){
   const old=lock;lock=null
   show(enabled?'대기':'꺼짐')
   if(old)await old.release().catch(()=>{})
   return
  }
  if(pending||lock&&!lock.released)return
  pending=true;show('요청 중')
  try{
   const next=await navigator.wakeLock.request('screen')
   if(!enabled||!visible()){await next.release();return}
   lock=next
   next.addEventListener('release',()=>{
    if(lock!==next)return
    lock=null;show('다시 시도')
   },{once:true})
   show(next.released?'다시 시도':'켜짐')
  }catch{if(enabled&&visible())show('다시 시도')}
  finally{pending=false}
 }
 button.onclick=()=>{
  enabled=!(lock&&!lock.released||pending&&enabled)
  try{localStorage.setItem(key,enabled?'on':'off')}catch{}
  sync()
 }
 document.addEventListener('visibilitychange',sync)
 window.addEventListener('pagehide',()=>{hidden=true;sync()})
 window.addEventListener('pageshow',()=>{hidden=false;sync()})
 window.addEventListener('storage',e=>{if(e.key===key){enabled=e.newValue!=='off';sync()}})
 sync()
}
export const control='<button id="keepScreen" type="button" title="이 탭이 보이는 동안 기기 화면의 자동 꺼짐을 방지합니다" style="font:600 13px system-ui;border:1px solid #437364;border-radius:18px;padding:6px 12px;color:#fff;background:#245848;white-space:nowrap;cursor:pointer">화면 유지</button><script>('+screenControl.toString()+')()</script>'
