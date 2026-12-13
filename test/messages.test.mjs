import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { publish, loadMessage, snapshot } from '../public/message-codec.js'

test('shared messages survive a restart and can be revoked or expire', async t => {
  const directory=await mkdtemp(join(tmpdir(),'afterimage-'))
  let server,base
  const nativeFetch=globalThis.fetch
  async function stop(){
    if(server && server.exitCode===null && !server.signalCode){
      const exit=once(server,'exit')
      server.kill()
      await exit
    }
  }
  async function start(){
    server=spawn(process.execPath,['server.mjs','--local'],{
      env:{...process.env,PORT:'0',DATA_DIR:directory},stdio:['ignore','pipe','inherit']
    })
    const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(5000)})
    base=line.toString().trim().split(' ').at(-1)
    globalThis.location=new URL(base)
  }
  t.after(async()=>{
    globalThis.fetch=nativeFetch
    delete globalThis.location
    await stop()
    await rm(directory,{recursive:true,force:true})
  })
  globalThis.fetch=(path,options)=>nativeFetch(new URL(path,base),options)
  await start()
  for(const path of ['/og-image.png','/site']){
    const preview=await fetch(path)
    assert.equal(preview.headers.get('content-type'),'image/png')
    assert.deepEqual(Buffer.from(await preview.arrayBuffer()),await readFile('public/og-image.png'))
  }
  assert.equal((await fetch('/data/messages.sqlite')).status,404)
  const bits=new Uint8Array(320*180)
  bits.fill(1,120,450)
  const input={mode:'text',words:'never serialize the text',speed:1,style:'pixels',pattern:'square',
    grain:3,rgb:[231,231,231],collection:'fruit',seed:24,size:20,density:1}
  const data=snapshot(input,bits)
  assert.equal(Buffer.from(data).includes(input.words),false)
  const link=await publish(data)
  const token=new URL(link.url).pathname.slice(1)
  assert.match(token,/^[\w-]{22}$/)
  const viewer=await fetch('/'+token)
  assert.equal(viewer.headers.get('referrer-policy'),'no-referrer')
  for(const page of [await fetch('/'),viewer]){
    const html=await page.text()
    for(const tag of ['property="og:image"','name="twitter:image"']){
      assert(html.includes('<meta '+tag+' content="https://motion.opsh.io/og-image.png">'))
    }
  }
  const payload=Buffer.from(await (await fetch(link.endpoint)).arrayBuffer())
  assert(!payload.includes(Buffer.from('pixels')))
  assert.equal((await fetch(link.endpoint,{method:'DELETE'})).status,404)
  const duplicate=await fetch(link.endpoint,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:payload})
  assert.equal(duplicate.status,409)
  await stop()
  await start()
  assert.deepEqual((await loadMessage(token)).mask,bits)
  const result=await fetch(link.endpoint,{method:'DELETE',headers:{authorization:'Bearer '+link.secret}})
  assert.equal(result.status,200)
  await assert.rejects(loadMessage(token),/missing/)
  const shapeLink=await publish(snapshot({...input,mode:'shape',shape:2,style:'objects'},bits))
  const shapeKey=new URL(shapeLink.url).pathname.slice(1)
  assert.equal((await loadMessage(shapeKey)).shape,2)
  const db=new DatabaseSync(join(directory,'messages.sqlite'))
  db.exec('UPDATE messages SET expires=0')
  db.close()
  await assert.rejects(loadMessage(shapeKey),/missing/)
})
