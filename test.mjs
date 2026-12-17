import assert from 'node:assert/strict'
import png from 'pngjs'
import jsQR from 'jsqr'
import {randomUUID} from 'node:crypto'
Object.assign(process.env,{DB_PATH:':memory:',ADMIN_PASSWORD:randomUUID(),PORT:'31987'})
await import('./server.mjs')
let cookie=''
const call=(path,obj={})=>fetch('http://localhost:31987/'+path,{method:'POST',headers:{cookie,'X-Ball':'1'},body:JSON.stringify(obj)})
try{
assert.equal((await call('list')).status,401)
cookie=(await call('login',{pass:process.env.ADMIN_PASSWORD})).headers.get('set-cookie').split(';')[0]
await call('create',{count:2})
await call('copy',{id:1})
const {data,width,height}=png.PNG.sync.read(Buffer.from(await (await call('qr',{id:1})).arrayBuffer()))
const code=jsQR(new Uint8ClampedArray(data),width,height).data
assert.equal(await (await call('scan',{code:'bad'})).json(),null)
const results=await Promise.all(Array.from({length:20},async()=> (await call('scan',{code})).json()))
assert.equal(results.filter(t=>t.repeats===0).length,1)
assert.deepEqual((await (await call('list')).json())[1],{id:1,issued:1,copies:1,used:1,repeats:19})
console.log('OK')
process.exit(0)
}catch(e){console.error(e);process.exit(1)}
