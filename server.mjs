import http from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import QR from 'qrcode'
import {createRequire} from 'node:module'
const password=process.env.ADMIN_PASSWORD
if(!password || password.length<12) throw Error('Set ADMIN_PASSWORD (12+ characters)')
const db=new DatabaseSync(process.env.DB_PATH||'ball.sqlite')
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,code TEXT UNIQUE,copies INTEGER DEFAULT 0,issued INTEGER DEFAULT 0,used INTEGER DEFAULT 0,repeats INTEGER DEFAULT 0)')
const sessions=new Map, attempts=new Map
const token=()=>randomBytes(24).toString('base64url')
const hash=s=>createHash('sha256').update(s).digest()
const files=new Map([['/',['text/html','public/index.html']],['/app.js',['text/javascript','public/app.js']],['/qr.js',['text/javascript',createRequire(import.meta.url).resolve('jsqr')]]])
http.createServer(async(req,res)=>{
res.setHeader('Cache-Control','no-store')
res.setHeader('X-Frame-Options','DENY')
const path=req.url
function send(data,status=200,type='application/json'){
res.writeHead(status,{'Content-Type':type})
res.end(type==='application/json'?JSON.stringify(data):data)
}
try{
if(files.has(path)){
const [type,file]=files.get(path)
return send(readFileSync(file),200,type)
}
if(req.method!=='POST'||req.headers['x-ball']!=='1')return send({},403)
let raw=''
for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send({},413)}
const {pass,id,count,code}=JSON.parse(raw)
const sid=req.headers.cookie?.match(/(?:^|; *)ball=([\w-]+)/)?.[1]
const now=Date.now()
if(path==='/login'){
const ip=req.socket.remoteAddress
const recent=(attempts.get(ip)||[]).filter(t=>now-t<60000)
if(recent.length>=15)return send({},429)
if(typeof pass!=='string'||!timingSafeEqual(hash(pass),hash(password))){
attempts.set(ip,[...recent,now]);return send({},403)}
const key=token()
sessions.set(key,now+43200000)
res.setHeader('Set-Cookie','ball='+key+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'+(process.env.SECURE_COOKIE==='1'?'; Secure':''))
return send(true)
}
if(!(sessions.get(sid)>now))return send({},401)
switch(path){
case '/logout':return send(sessions.delete(sid))
case '/list':return send(db.prepare('SELECT id,copies,issued,used,repeats FROM tickets ORDER BY id DESC').all())
case '/create':
if(!Number.isInteger(count)||count<1||count>500)return send({},400)
db.exec('BEGIN IMMEDIATE')
try{
const add=db.prepare('INSERT INTO tickets(code) VALUES (?)')
for(let i=0;i<count;i++)add.run(token())
db.exec('COMMIT')
}catch(e){db.exec('ROLLBACK');throw e}
return send(true)
case '/qr':{
const row=db.prepare('SELECT code FROM tickets WHERE id=?').get(id)
if(!row)return send({},404)
return send(await QR.toBuffer(row.code,{scale:14,margin:4,errorCorrectionLevel:'M'}),200,'image/png')}
case '/copy':case '/download':
return send(db.prepare('UPDATE tickets SET issued=1,copies=copies+? WHERE id=?').run(Number(path==='/copy'),id).changes)
case '/scan':return send(db.prepare('UPDATE tickets SET repeats=repeats+used, used=1, issued=1 WHERE code=? RETURNING id,repeats').get(code)||null)
default:return send({},404)
}
}catch(e){console.error(e.message);send({},500)}
}).listen(process.env.PORT||3000)
