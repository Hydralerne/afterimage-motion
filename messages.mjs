import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const directory = process.env.DATA_DIR || fileURLToPath(new URL('./data/', import.meta.url))
mkdirSync(directory, { recursive:true, mode:0o700 })
const db = new DatabaseSync(join(directory,'messages.sqlite'))
db.exec(`
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS messages (
    digest TEXT PRIMARY KEY,
    ciphertext BLOB NOT NULL,
    deletion_hash TEXT NOT NULL,
    expires INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS messages_expiry ON messages(expires);
`)
const save = db.prepare('INSERT OR IGNORE INTO messages (digest,ciphertext,deletion_hash,expires) VALUES (?,?,?,?)')
const lookup = db.prepare('SELECT ciphertext,expires FROM messages WHERE digest=? AND expires>?')
const remove = db.prepare('DELETE FROM messages WHERE digest=? AND deletion_hash=?')
const purge = db.prepare('DELETE FROM messages WHERE expires<=?')
const hash = value => createHash('sha256').update(value).digest('hex')
const lifetime = 7 * 24 * 60 * 60 * 1000
const maxBytes = 66 * 1024
const writes = new Map()
function cleanup() {
  const now=Date.now()
  purge.run(now)
  for (const [key,entry] of writes) if(entry.until<=now) writes.delete(key)
}
cleanup()
setInterval(cleanup, 60_000).unref()

function mayCreate(request) {
  const now=Date.now()
  const remote=request.headers['x-forwarded-for']?.split(',').at(-1).trim() || request.socket.remoteAddress
  for (const [key,limit] of [['total',180],['client:'+remote,20]]) {
    let entry=writes.get(key)
    if(!entry || entry.until<=now) {
      entry={count:0,until:now+60_000}
      writes.set(key,entry)
    }
    if(++entry.count>limit)return false
  }
  return true
}

export function privateHeaders(response) {
  response.setHeader('Cache-Control','private, no-store')
  response.setHeader('X-Robots-Tag','noindex, nofollow, noarchive')
  response.setHeader('Referrer-Policy','no-referrer')
  response.setHeader('X-Content-Type-Options','nosniff')
  response.setHeader('Cross-Origin-Resource-Policy','same-origin')
}

export async function messages(request,response,path) {
  privateHeaders(response)
  const json=(status,body)=>response.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(body))
  const match=/^\/api\/messages\/([a-f0-9]{64})$/.exec(path)
  if(!match)return json(404,{error:'Not found'})
  const digest=match[1]
  if(request.headers['sec-fetch-site']==='cross-site')return json(403,{error:'Use the sharing page.'})
  if(request.method==='GET') {
    const row=lookup.get(digest,Date.now())
    if(!row)return json(404,{error:'This link is missing or expired.'})
    return response.writeHead(200,{'Content-Type':'application/octet-stream','X-Expires':String(row.expires)}).end(row.ciphertext)
  }
  if(request.method==='DELETE') {
    const secret=request.headers.authorization?.match(/^Bearer ([a-zA-Z0-9_-]{32})$/)?.[1]
    if(!secret || !remove.run(digest,hash(secret)).changes)return json(404,{error:'Link unavailable.'})
    return json(200,{deleted:true})
  }
  if(request.method!=='POST')return json(405,{error:'Method not allowed'})
  if(request.headers['content-type']!=='application/octet-stream')return json(415,{error:'Unsupported format.'})
  if(!mayCreate(request))return json(429,{error:'Too many links. Try again in a minute.'})
  if(Number(request.headers['content-length'])>maxBytes)return json(413,{error:'Message too large.'})
  let bytes=0
  const chunks=[]
  for await (const part of request) {
    bytes+=part.length
    if(bytes>maxBytes)return json(413,{error:'Message too large.'})
    chunks.push(part)
  }
  if(bytes<29)return json(400,{error:'Incomplete message.'})
  const expires=Date.now()+lifetime
  const secret=randomBytes(24).toString('base64url')
  if(!save.run(digest,Buffer.concat(chunks),hash(secret),expires).changes)return json(409,{error:'Please create a new link.'})
  return json(201,{expires,secret})
}
