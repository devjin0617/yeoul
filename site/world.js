'use strict'
// Tiny landscape painter. All scenes are illustrations and use no saved worlds.
const $=id=>document.getElementById(id)
const land=$('land'),still=document.createElement('canvas')
still.width=540
still.height=270
let ctx,seed,mode=1,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const R=(x,y,w,h,color)=>{
 ctx.fillStyle=color
 ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
function disk(x,y,r,c){
 for(let k=-r;k<=r;k++){
  const a=Math.floor(Math.sqrt(r*r-k*k))
  R(x-a,y+k,2*a+1,1,c)
 }
}
function star(x,y,c){R(x-1,y,3,1,c);R(x,y-1,1,3,c)}
const ink='#102e34',gold='#ffcd68',cream='#fff6ca'
const skies=[
 ['#428ca8','#83cfdb','#f3e9be','#719e98','#497e76','#295d55','#56a7b2','#bbf0dc','#86b954','#497746','#245948'],
 ['#344960','#c96e65','#ffcd70','#ab7364','#785763','#384451','#35787d','#ffc578','#a49745','#536531','#204e40'],
 ['#101b37','#213564','#74648b','#51466a','#303457','#1a2940','#214365','#a7dfdd','#476477','#2b4756','#183744']
]
let pal=skies[1]
function sky(width,height,sx,sy,r){
 const gradient=ctx.createLinearGradient(0,0,0,height)
 ;[0,.61,1].forEach((stop,k)=>gradient.addColorStop(stop,pal[k]))
 for(let i=0;i<height;i+=3){
  ctx.fillStyle=gradient;ctx.fillRect(0,i,width,3)
 }
 const glow=ctx.createRadialGradient(sx,sy,0,sx,sy,r*4)
 glow.addColorStop(0,mode===2?'#d6eeff5a':'#fffbb6cc')
 glow.addColorStop(1,'#ffe88700')
 ctx.fillStyle=glow;ctx.fillRect(0,0,width,height)
 for(let i=0;i<(mode===2?240:38);i++){
  let x=rand()*width,y=rand()*height*.58
  if(i%11===0)star(x,y,cream);else R(x,y,1,1,'#fffde9b0')
 }
 disk(sx,sy,r,mode===2?'#ddfaff':cream)
 if(mode===2)disk(sx-7,sy-5,r-2,'#293962')
 for(let i=0;i<20;i++){
  const x=rand()*width,y=rand()*height*.88,w=12+rand()*50
  if(Math.abs(x-sx)<r*1.5)continue
  const shade=mode===1?'#ffb06c77':mode===2?'#9792cc38':'#faffeb96'
  for(let j=0;j<4;j++)R(x-w*.5+j*4,y-j*2,w-j*8,2,shade)
  R(x-w*.6,y+3,w*.58,1,shade)
 }
 for(let j=0;j<56;j++)R(rand()*width,height*(.62+rand()*.36),rand()*38+5,1,'#fff0ad55')
}
function mountains(w,line,layer){
 let rough=0
 for(let x=0;x<w;x++){
  rough=rough*.9+rand()*2.7-1.35
  const p=x+layer*117
  const y=line+Math.sin(p/41)*14+Math.cos(p/19)*6+Math.sin(p/9)*3+rough
  R(x,y,1,55,pal[3+layer])
  if(layer<2&&Math.cos(p/41)>.3)R(x,y,1,rand()*6,'#ffdc933b')
  if(layer===2){const h=rand()*9;R(x,y-h,1,h+1,pal[5])}
 }
}
function pine(x,y,h,far=false){
 const dark=far?pal[5]:ink,mid=far?pal[10]:mode===2?'#184050':'#185046',lit=mode===2?'#2f6471':'#337762'
 R(x-h*.035,y-h*.7,h*.07,h*.71,dark)
 for(let k=0;k<4;k++){
  const top=y-h+h*k*.16,n=Math.ceil(h*(.24+k*.026))
  for(let j=0;j<n;j++){
   const a=Math.floor(j*(.43+k*.06))+(j%4===0?1:0)
   R(x-a,top+j,2*a+1,1,dark)
   if(j<n*.8)R(x-a,top+j,Math.ceil(a*1.25),1,mid)
   if(!far&&j%4!==3)R(x-a,top+j,a*.42,1,lit)
  }
 }
}
function home(x,y,s){
 const b=(a,d,w,h,c)=>R(x+a*s,y+d*s,w*s,h*s,c)
 const shade=mode===2?'#774454':'#b46437'
 b(-25,-27,52,27,ink);b(-23,-25,48,23,shade)
 b(-22,-22,26,20,mode===2?'#ab5950':'#e09850')
 for(let i=0;i<5;i++)b(-23,-20+i*4,48,1,'#692f3566')
 b(12,-46,7,16,ink);b(13,-45,4,14,'#8b4230');b(11,-47,9,3,ink)
 for(let i=0;i<20;i++){
  const left=-10-i,right=16+i*.64
  b(left-2,-42+i,right-left+4,2,ink)
  b(left,-42+i,i*2+1,1,['#ee7840','#d74d2c','#b83d2a','#a33b2b'][i%4])
  b(left,-42+i,2,1,'#ffae52')
  b(-9+i,-42+i,right+9-i,1,i%4?'#8c3432':'#b44732')
 }
 b(-29,-23,60,2,ink);b(-10,-17,10,17,ink);b(-8,-15,7,14,'#703933');b(-4,-9,1,1,gold)
 for(const u of [-20,10]){
  b(u-1,-17,10,11,ink);b(u,-16,8,8,gold);b(u,-16,3,8,cream)
  b(u+3,-16,1,8,shade);b(u,-13,8,1,shade);b(u-2,-8,12,2,'#5b352f')
 }
 b(-14,-2,18,2,'#754031');b(-17,0,24,2,'#b47642')
}
function person(x,y,s,shirt,dir,hair='#4c302d'){
 const b=(a,d,w,h,c)=>R(x+(dir===1?a:-a-w)*s,y+d*s,w*s,h*s,c)
 b(-5,0,11,1,'#0e292c70')
 b(-3,-3,2,3,ink);b(1,-3,2,3,ink)
 b(-3,-9,6,7,shirt);b(-4,-8,2,4,shirt);b(3,-8,2,3,shirt)
 b(-4,-4,2,1,'#ffc181');b(3,-5,2,1,'#ffc181')
 b(-3,-4,6,1,'#8f4a33');b(-3,-9,6,1,gold)
 b(-3,-15,7,6,'#ffc88e');b(-4,-15,8,2,hair);b(-3,-16,6,1,hair)
 b(-4,-14,2,5,hair);b(-2,-13,2,1,hair);b(2,-12,1,2,ink);b(0,-10,2,1,'#eb8358')
 if(dir<0){b(-5,-14,2,4,hair);b(-4,-11,1,4,hair);b(-4,-13,2,1,'#f99855')}
}
function meadow(w,top,bottom){
 R(0,top,w,bottom-top,pal[9])
 for(let i=0;i<w*2;i++){
  const x=rand()*w,y=top+rand()*(bottom-top)
  R(x,y,2+rand()*5,1,i%3?pal[8]:pal[10])
  if(i%7===0){R(x,y-3,1,4,pal[10]);R(x-1,y-4,2,2,[cream,'#f99743',gold,'#f36946'][i%4])}
 }
}
function build(){
 pal=skies[mode];ctx=still.getContext('2d');seed=511
 sky(540,133,390,mode===0?42:mode===1?83:54,mode===1?27:19)
 for(let k=0;k<3;k++)mountains(540,107+k*14,k)
 R(0,148,540,122,pal[6])
 for(let i=0;i<940;i++){
  const x=rand()*540,y=148+rand()*122
  R(x,y,rand()*8+1,1,Math.abs(x-390)<rand()*63?pal[7]:i%2?'#bfe2ba52':'#103b4b52')
 }
 for(let x=0;x<540;x++){
  const y=151+Math.sin(x/27)*2
  R(x,y,1,3,pal[10])
  if(x<294||x>452)R(x,y-rand()*9,1,9,pal[10])
 }
 for(let i=0;i<25;i++)pine(444+rand()*103,156,rand()*59+22,true)
 for(let i=0;i<22;i++)pine(180+rand()*164,157,rand()*55+18,true)
 // A crescent shore keeps the river visible behind the village.
 for(let y=158;y<270;y++){
  const edge=rightEdge(y)
  R(0,y,edge+4,1,ink);R(0,y,edge,1,y<165?pal[8]:pal[9])
  R(edge-5,y,6,1,pal[8])
  R(edge+6,y,rand()*8,1,'#c2d8aa7d')
  for(let i=0;i<51;i++)R(rand()*edge,y,rand()*6,1,i%3?pal[8]:pal[10])
 }
 for(let y=182;y<270;y++){
  let x=335+Math.sin((y-183)/24)*35+(y-180)*.42
  if(y>226)x-=2*(y-226)
  R(x-10,y,25+(y-182)*.49,1,mode===2?'#626177':'#c89259')
  for(let i=0;i<5;i++)R(x-10+rand()*(25+(y-182)*.49),y,rand()*5,1,'#83544780')
 }
 for(let i=0;i<8;i++){let x=292+i*11;R(x,165,3,15,'#563d31');R(x,166,2,4,'#ffbf69')}
 R(292,169,80,3,'#825039')
 home(284,172,.84);home(347,184,1.46)
 pine(284,192,85);pine(250,211,112);pine(303,202,60)
 for(let i=0;i<5;i++){R(427+i*14,192,4,14,'#703d2b');R(427+i*14,192,4,2,gold)}
 R(426,196,62,3,'#955334');R(426,196,62,1,'#f4af56')
 for(let i=0;i<170;i++){
  const x=265+rand()*266,y=181+rand()*83
  if(x>rightEdge(y)-4||x<420&&x>336&&y<241)continue
  R(x,y,1,4,pal[10]);R(x-1,y-1,3,2,[cream,'#ff8751',gold][i%3])
 }
 pine(532,255,149);pine(504,266,104)
 for(let x=0;x<540;x++){
  const y=256+Math.sin(x/29)*4-16*Math.abs(x-370)/150+rand()*4
  R(x,y,1,276-y,ink)
  if(x%3===0)R(x,y-rand()*5,2,6,pal[10])
 }
 person(375,225,2.25,'#d95439',1)
 person(409,224,2.15,'#279b90',-1,'#37303b')
 if(mode===2){
  R(0,90,540,180,'#10193f42')
  for(const x of [323,367])R(x,161,11,11,gold)
 }
}
function rightEdge(y){return 343+Math.min(1,(y-157)/54)*132+Math.sin(y/6)*7}
let stamp=0
function paint(t){
 ctx=land.getContext('2d');ctx.drawImage(still,0,0)
 for(let i=0;i<7;i++){
  const k=(i*5+t*5)%36
  R(369+Math.sin(k*.2)*4,114-k,2+k*.15,2,'#fff4d45e')
 }
 for(let i=0;i<28;i++)R(365+(i*13+t*4)%72,155+i*7%15,3+(i%5),1,pal[7])
 if(mode===2){
  for(let i=0;i<34;i++)if(Math.sin(t+i)>.25)star(276+i*29%209,73+i*43%148+Math.sin(t+i)*3,gold)
 }else for(let i=0;i<4;i++){
  const x=267+(i*16+t*4)%109,y=53+i*21%17+Math.sin(t+i)*3
  R(x,y,2,1,ink);R(x-2,y+Math.sign(Math.sin(t*4+i)),2,1,ink);R(x+2,y+Math.sign(Math.sin(t*4+i)),2,1,ink)
 }
}
const buttons=[...document.querySelectorAll('#time button')]
buttons.forEach((b,i)=>b.onclick=()=>{
 mode=i;buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));build();paint(stamp)
})
let visible=true
new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(land)
function motion(){
 const title='풍경 움직임 재생'
 const b=$('motion')
 b.textContent=playing?'Ⅱ':'▶'
 b.title=playing?'풍경 움직임 멈추기':title
 b.setAttribute('aria-label',b.title)
}
$('motion').onclick=()=>{playing=!playing;motion()}
build();motion();paint(0)
setInterval(()=>{if(!document.hidden&&visible&&playing)paint(stamp+=.125)},125)

const samples=[
 '은하가 갈대밭 너머에서 개울을 발견했다. 수달 두 마리가 물속으로 사라졌다.',
 '시온이 아이에게 씨앗을 고르는 법을 가르쳤다. 아이는 가장 큰 씨앗 세 개를 골랐다.',
 '비가 올 때마다 물이 새던 통에 나무껍질을 덧댔다. 다음 비가 오면 다시 살펴보기로 했다.',
 '“숲에 나무를 더 심어 보는 건 어때요?” 마을 대표는 편지를 읽고 묘목을 어디서 구할지 고민했다.'
]
function sample(i){
 const last=mode
 mode=[0,1,0,2][i];pal=skies[mode];seed=i*11+19
 ctx=$('vignette').getContext('2d')
 sky(256,87,168,45,16)
 for(let k=0;k<3;k++)mountains(256,69+k*10,k)
 meadow(256,101,150)
 if(i===0){
  R(0,97,256,53,pal[6])
  for(let j=0;j<320;j++)R(rand()*256,97+rand()*53,6,1,j%3?pal[7]:'#378c9f')
  for(let y=95;y<150;y++)R(0,y,55+(y-95)*1.6+Math.sin(y/4)*5,1,pal[9])
  for(let j=0;j<70;j++){
   const x=rand()*61,y=97+rand()*49,h=rand()*21
   R(x,y-h,1,h,pal[10]);R(x-1,y-h-5,3,6,'#bd783b')
  }
  for(const [x,y] of [[171,110],[198,123]]){
   R(x-11,y,25,2,pal[7]);R(x-6,y-6,13,6,'#6e4436')
   R(x-5,y-8,3,2,ink);R(x+2,y-8,3,2,ink)
   R(x-5,y-3,9,3,'#e7b174');R(x-4,y-5,1,2,ink);R(x+2,y-5,1,2,ink)
  }
  person(79,128,2.8,'#d9583d',1)
  pine(11,136,109);pine(239,107,48)
 }else{
  pine(220,112,81);pine(242,129,66)
  home(53,112,1.6)
  if(i===1){
   person(111,125,2.6,'#358ca0',1);person(144,124,1.7,'#d85741',-1)
   for(let j=0;j<4;j++){R(165+j*15,128,11,4,'#693831');R(170+j*15,121,2,8,ink);R(166+j*15,121,5,4,'#9ccb5d')}
  }else if(i===2){
   person(119,125,2.4,'#be4a30',1)
   R(149,95,41,30,'#9c5028')
   for(let j=0;j<5;j++)R(150+j*8,96,5,28,'#cd8741')
   R(147,96,45,5,'#53b1cd');R(147,105,45,3,ink);R(147,118,45,3,ink)
   for(let j=0;j<110;j++)R(rand()*256,rand()*148,1,4,'#c4efff9e')
  }else{
   person(108,124,2.4,'#359385',1)
   R(144,108,47,16,ink);R(140,104,55,6,'#b26335')
   R(152,89,32,15,cream);R(168,89,1,15,'#98634b')
   for(let j=0;j<3;j++)R(156,93+j*3,9,1,'#ba804e')
   for(const x of [144,191]){R(x,95,3,9,cream);R(x,90,3,5,gold);star(x+1,90,gold)}
  }
 }
 $('excerpt').textContent=samples[i]
 mode=last;pal=skies[mode]
}
const choices=[...document.querySelectorAll('#topics button')]
choices.forEach((btn,i)=>btn.onclick=()=>{
 for(const b of choices){
  b.setAttribute('aria-expanded',b===btn)
  $(b.getAttribute('aria-controls')).hidden=b!==btn
 }
 sample(i)
})
sample(0)
$('copy').onclick=async()=>{
 try{
  await navigator.clipboard.writeText($('commands').textContent)
  $('copy').textContent='복사 완료 ✓'
 }catch{
  const range=document.createRange()
  range.selectNodeContents($('commands'))
  getSelection().removeAllRanges();getSelection().addRange(range)
  $('copy').textContent='선택한 명령어를 복사하세요'
 }
 setTimeout(()=>$('copy').textContent='명령어 복사',2500)
}

// A fresh 30-year offline run of the public v5.0.0 engine. Times are elapsed.
const chapters=[
 ['두 사람','첫날 아침','첫 집이 생기기 전,','개울을 찾았어요','아침 6시, 은하가 개울에서 송사리 아홉 마리를 발견했습니다. 한 시간 뒤 시온이 오두막을 완성했어요.'],
 ['첫 거점','정착 5일째','호숫가에서 온','첫 번째 식수','은하는 호숫가에 첫 거점을 세웠어요. 이튿날 아침, 마을 창고에 그곳에서 보낸 식수가 도착했습니다.'],
 ['다섯 건물','첫해가 끝날 무렵','텃밭과 저수조,','공방과 서고까지','오두막에서 시작해 텃밭과 저수조를 지었어요. 시온이 공방을 완성한 뒤 은하가 서고를 지었습니다.'],
 ['첫아이','정착 94일 후','두 사람의 집에','하늘이 태어났어요','개울을 발견한 지 두 해가 채 되기 전, 은하와 시온 사이에 첫아이가 태어났습니다. 이제 마을 주민은 셋이에요.'],
 ['마을 회관','정착 19년 후','오래 기다린 회관,','어른이 된 하늘','서고를 지은 지 19년여 만에 은하가 마을 회관을 완성했어요. 아홉 날이 채 지나기 전에 하늘도 성인이 됐습니다.'],
 ['세 번째 세대','정착 28년 후','아기였던 하늘이','부모가 됐어요','마을에서 처음 태어난 하늘이 이제 이슬의 부모가 됐습니다. 이슬과 함께 세 세대가 한 마을에 살게 됐어요.'],
 ['30년의 기록','30년 관찰 종료','두 사람이던 마을,','이제 여덟 명입니다','여섯 아이가 태어나는 동안 주민들은 지침서를 128번 읽고 덧글 49편을 남겼어요. 이들의 이야기는 아직 끝나지 않았습니다.']
]
function renderStory(target){
 const [,when,first,second,body]=chapters[page]
 target.classList.toggle('light',page%2===1)
 target.dataset.page=page+1
 target.innerHTML='<span><b>✚　여울　/　강가의 첫 30년<span class="stamp"></span></b><strong></strong><span class="caption"></span><small>여울 문명 기록<span class="stamp"></span></small></span><canvas width="256" height="125" aria-hidden="true"></canvas>'
 target.querySelector('b .stamp').textContent='0'+(page+1)+' / 07'
 const title=target.querySelector('strong'),accent=document.createElement('em')
 accent.textContent=second
 title.append(first+'\n',accent)
 target.querySelector('.caption').textContent=body
 target.querySelector('small .stamp').textContent=when
 const saved=[ctx,mode,seed,pal]
 ctx=target.querySelector('canvas').getContext('2d')
 mode=[0,1,0,2,1,0,1][page];pal=skies[mode];seed=73+page*42
 sky(256,83,186,34,15)
 for(let j=0;j<3;j++)mountains(256,47+j*10,j)
 R(0,72,256,53,pal[6])
 for(let j=0;j<280;j++)R(rand()*256,72+rand()*53,1+rand()*8,1,j%3?pal[7]:pal[6])
 const water=page<2
 if(water){
  for(let j=0;j<125;j++)R(0,74+j,75+j*1.35+Math.sin(j*.2)*7,1,pal[9])
  if(page===1){
   home(56,87,1.14)
   R(95,94,87,5,ink)
   for(let x=96;x<180;x+=8)R(x,92,6,5,'#bc7844')
   for(const x of [125,171])R(x,92,4,17,ink)
  }else{
   for(let j=0;j<9;j++){
    const x=143+j%3*36+rand()*11,y=81+Math.floor(j/3)*15+rand()*6
    R(x,y,9,3,ink);R(x+9,y-1,3,5,'#f39049');R(x+1,y,5,1,cream)
   }
  }
  person(page===0?92:139,100,2.35,'#d25339',1)
 }else{
  meadow(256,84,125)
  if(page===2||page>=4){
   home(45,87,.92);home(200,90,.86)
   for(let j=0;j<3;j++)R(24,99+j*6,50,4,'#945530')
   for(let j=0;j<15;j++)R(26+j%5*10,96+Math.floor(j/5)*6,6,4,'#b3da51')
   if(page>=4)home(129,90,1.37)
  }else home(62,98,1.43)
  const people=[
   [],[],[[112,2.1],[147,2.2]],[[111,2.4],[141,1],[165,2.4]],
   [[88,2],[116,2],[148,2],[171,1.3],[191,1]],
   [[96,2.1],[120,1],[142,2.2]],
   [[47,2.1],[72,2.1],[97,2],[118,1.95],[141,1.8],[163,1.45],[183,1.25],[202,.9]]
  ][page]
  people.forEach(([x,s],k)=>person(x,109+k%2*6,s,['#d55737','#2b9599','#ce7835','#735fa4'][k%4],k<people.length/2?1:-1))
 }
 pine(10,106,73);pine(241,93,59);pine(255,111,84)
 ;[ctx,mode,seed,pal]=saved
}
const reader=$('reader'),card=$('card'),large=$('fullcard')
let page=0
const marks=chapters.map(([name],i)=>{
 const b=document.createElement('button')
 b.setAttribute('aria-label',(i+1)+'장 '+name)
 b.title=name
 b.onclick=()=>turn(i)
 $('chapters').append(b)
 return b
})
function turn(i){
 page=(i+chapters.length)%chapters.length
 const [title]=chapters[page]
 renderStory(card)
 if(reader.open)renderStory(large)
 $('part').textContent=String(page+1).padStart(2,'0')+' / 07　'+title
 marks.forEach((b,k)=>b.setAttribute('aria-current',k===page))
}
turn(0)
$('enlarge').onclick=()=>{
 renderStory(large)
 reader.showModal()
}
$('closeReader').onclick=()=>reader.close()
reader.onclick=e=>{if(e.target===reader)reader.close()}
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>turn(page+Number(b.dataset.step)))
$('story').onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault()
  turn(page+(e.key==='ArrowLeft'?-1:1))
  if(marks.includes(e.target))marks[page].focus()
 }
}
for(const img of [card,large]){
 let start
 img.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null}
 img.ontouchend=e=>{
  if(!start)return
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
  start=null
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){
   if(e.cancelable)e.preventDefault()
   turn(page+(dx<0?1:-1))
  }
 }
}
