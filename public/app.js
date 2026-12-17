const $=s=>document.querySelector(s), dlg=$('dialog'),video=$('video')
let rows=[],filter=0,limit=9,timer,version=0
function toast(msg){
clearTimeout(timer)
$('#toast').hidden=false
$('#toast').textContent=msg
timer=setTimeout(()=>$('#toast').hidden=true,4000)
}
async function api(path,data={}){
const r=await fetch('/'+path,{method:'POST',headers:{'X-Ball':'1'},body:JSON.stringify(data)})
if(r.status===401){dlg.close();$('main').hidden=true;$('#login').hidden=false;throw Error('Войдите снова')}
if(!r.ok)throw Error(r.status===403?'Неверный пароль':r.status===429?'Подождите минуту':'Ошибка сервера')
return path==='qr'?r.blob():r.json()
}
const num=id=>'№ '+String(id).padStart(4,'0')
function draw(c,id,img){
c.width=id?1440:995;c.height=690
const g=c.getContext('2d'),gold='#ffe0a0'
let seed=158
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
const sky=g.createLinearGradient(0,0,0,690)
;['#071331','#143567','#6699bb'].forEach((v,i)=>sky.addColorStop(i/2,v))
g.fillStyle=sky;g.fillRect(0,0,c.width,690)
function dot(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
for(let i=0;i<420;i++)dot(rnd()*1440,rnd()*690,rnd()*2.7,'#ffffff88')
for(let layer=0;layer<3;layer++){
for(let x=0;x<1450;x+=12+rnd()*45){
const h=(60+rnd()*120)*(1+Math.pow(Math.abs(x-495)/495,4)*1.45)
g.fillStyle=['#355983','#15345b','#081932'][layer]
for(let j=0;j<9;j++){
const y=635+layer*32-h+j*h/10,w=h*(.05+j*.019)
g.beginPath();g.moveTo(x,y);g.lineTo(x-w,y+h*.34);g.lineTo(x+w,y+h*.34);g.fill()
}
}}
g.strokeStyle=gold;g.lineWidth=2
for(const m of [23,32]){g.beginPath();g.roundRect(m,m,c.width-2*m,690-2*m,26);g.stroke()}
function label(t,y,size,font='Georgia',color=gold,x=498){
g.fillStyle=color;g.font=size+'px '+font;g.textAlign='center';g.fillText(t,x,y)
}
label('✦   ❄   ✦',128,62)
label('Ш К О Л А   № 1 5 8',196,30,'Arial')
label('Зимний бал',350,149,'Georgia','#fff5db')
label('─────   ✧   ─────',412,30)
label('26 декабря 2026   •   12:00',484,46,'Georgia','white')
label('Б Е С П Л А Т Н Ы Й   В Х О Д',557,22,'Arial')
if(id){
g.setLineDash([10,12]);g.beginPath();g.moveTo(990,34);g.lineTo(990,656);g.stroke()
label('Б И Л Е Т',134,28,'Arial',gold,1200)
g.drawImage(img,1015,165,370,370)
label(num(id),606,52,'Georgia',gold,1200)
}
}
draw($('#login canvas'))
async function output(a,t,copy){
const png=new Promise(resolve=>a.querySelector('canvas').toBlob(resolve))
try{
if(copy)await navigator.clipboard.write([new ClipboardItem({'image/png':png})])
else{
const link=document.createElement('a')
link.href=URL.createObjectURL(await png);link.download='ball-'+t.id+'.png';link.click()
setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
}catch{return toast('Не удалось скопировать. Скачайте PNG.')}
try{await api(copy?'copy':'download',{id:t.id});toast(copy?'PNG скопирован':'Скачивание начато');refresh()}
catch{toast('Выдача не записана. Проверьте соединение и повторите.')}
}
function render(){
const sum=k=>rows.reduce((a,t)=>a+t[k],0),n=rows.length,i=sum('issued'),u=sum('used')
$('#stats').innerHTML=['Создано','Выдано','Не выдано','Прошли','Ждём гостей','Повторы','Посещаемость'].map((s,j)=>'<section>'+s+'<strong>'+[n,i,n-i,u,i-u,sum('repeats'),(i?Math.round(u/i*100):0)+'%'][j]+'</strong></section>').join('')
document.querySelectorAll('nav button').forEach((b,j)=>b.classList.toggle('on',filter===j))
const list=rows.filter(t=>(!filter||t.issued===filter-1)&&num(t.id).includes($('#search').value.trim()))
$('#more').hidden=list.length<=limit
const box=$('#cards'),nodes=list.slice(0,limit).map(t=>{
let a=$('#t'+t.id)
if(!a){
a=document.createElement('article');a.id='t'+t.id
a.innerHTML='<canvas></canvas><small></small><div class="row"><button class="gold" disabled>Копировать</button><button disabled>↓ Скачать PNG</button></div>'
api('qr',{id:t.id}).then(async blob=>{
const img=new Image();img.src=URL.createObjectURL(blob);await img.decode()
draw(a.querySelector('canvas'),t.id,img);URL.revokeObjectURL(img.src)
a.querySelectorAll('button').forEach((b,j)=>{b.disabled=false;b.onclick=()=>output(a,t,!j)})
}).catch(()=>{a.remove();toast('Ошибка загрузки QR')})
}
a.querySelector('small').textContent=num(t.id)+'　·　'+(t.used?'Погашен':t.issued?'Выдан':'Не выдан')+'　·　Копий '+t.copies
return a
})
if(!nodes.length)box.textContent=n?'Билеты не найдены':'Укажите количество и нажмите «Создать»'
else if(nodes.length!==box.children.length||nodes.some((a,j)=>box.children[j]!==a))box.replaceChildren(...nodes)
}
async function refresh(){
const v=++version
try{
const data=await api('list')
if(v!==version)return
rows=data;$('#login').hidden=true;$('main').hidden=false
$('#status').textContent='● Онлайн';render()
}catch{$('#status').textContent='Нет связи · данные устарели'}
}
$('#login').onsubmit=async e=>{
e.preventDefault()
try{await api('login',{pass:$('#pass').value});$('#pass').value='';refresh()}catch(e){toast(e.message)}
}
$('#exit').onclick=async()=>{try{await api('logout');location.reload()}catch{toast('Не удалось выйти')}}
$('#add').onclick=async()=>{
if(!$('#count').reportValidity()||!$('#count').value)return
$('#add').disabled=true
try{await api('create',{count:+$('#count').value});filter=1;$('#search').value='';await refresh()}catch{toast('Проверьте список перед повторным созданием')}
$('#add').disabled=false
}
document.querySelectorAll('nav button').forEach((b,j)=>b.onclick=()=>{filter=j;limit=9;render()})
$('#search').oninput=render
$('#more').onclick=()=>{limit+=9;render()}
refresh();setInterval(()=>{if($('main').hidden===false)refresh()},1500)
const frame=document.createElement('canvas'),ctx=frame.getContext('2d',{willReadFrequently:true})
let generation=0
function message(s,color='transparent'){
$('#result').textContent=s;$('#result').style.background=color
}
async function scan(v){
if(!dlg.open||v!==generation)return
const w=frame.width=640,h=frame.height=Math.round(640*video.videoHeight/video.videoWidth)
ctx.drawImage(video,0,0,w,h)
const qr=jsQR(ctx.getImageData(0,0,w,h).data,w,h)
if(!qr)return setTimeout(()=>scan(v),160)
message('Проверяем…')
try{
const t=await api('scan',{code:qr.data})
if(v!==generation)return
message(!t?'Билет не найден':t.repeats?'Стоп · уже погашен '+num(t.id):'Проход разрешён '+num(t.id),t&&!t.repeats?'#07644c':'#a42540')
refresh()
}catch{message('Ответ не получен. Проверьте статус билета.','#a42540')}
$('#next').hidden=false
}
$('#next').onclick=()=>{$('#next').hidden=true;message('Наведите камеру на QR-код');scan(++generation)}
$('#camera').onclick=async()=>{
dlg.showModal();$('#next').hidden=true;message('Запуск камеры…')
const v=++generation
try{
const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
if(v!==generation||!dlg.open)return stream.getTracks().forEach(t=>t.stop())
video.srcObject=stream;await video.play();$('#next').click()
}catch{message('Для камеры нужен HTTPS и разрешение браузера')}
}
$('#close').onclick=()=>dlg.close()
dlg.onclose=()=>{generation++;video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null}
