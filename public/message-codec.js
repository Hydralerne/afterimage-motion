// The URL carries a random AES key. SQLite is indexed by a digest of that
// key and stores ciphertext. A visitor with the full link can recover the mask.
const bytes = new TextEncoder()
const b64url = data => btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const fromUrl = token => Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')+'=='),ch=>ch.charCodeAt(0))
async function credentials(raw) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',raw))
  const id = Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')
  const key = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
  return {key,endpoint:'/api/messages/'+id}
}

// Keep only the rendered monochrome text mask and a small list of visual
// settings. This also preserves the sender's fonts across devices.
export function snapshot(source,bits) {
  const {style,pattern,speed,grain,rgb,collection,size,density,seed}=source
  const shape=source.mode==='shape'?source.shape:null
  const header=bytes.encode(JSON.stringify({v:1,style,pattern,speed,grain,rgb,collection,size,density,seed,shape})+'\n')
  const data=new Uint8Array(header.length+(shape===null?Math.ceil(bits.length/8):0))
  data.set(header)
  if(shape===null){
    for(let i=0;i<bits.length;i++) if(bits[i]) data[header.length+(i>>3)]|=1<<(i&7)
  }
  return data
}

function decode(data) {
  const end=data.indexOf(10)
  if(end<0||end>500)throw new Error('Invalid message')
  const {v,style,pattern,speed,grain,rgb,collection,size,density,seed,shape}=JSON.parse(new TextDecoder().decode(data.subarray(0,end)))
  const int=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max
  if(v!==1 || !['pixels','objects'].includes(style) || !['circle','square','diamond','cross'].includes(pattern) ||
    !['stickers','fruit','confetti'].includes(collection) || !int(grain,1,12) || !int(size,12,38) ||
    !Number.isFinite(density) || density<.4 || density>2 || !Number.isFinite(speed) || speed<.25 || speed>2 ||
    !Array.isArray(rgb) || rgb.length!==3 || !rgb.every(n=>int(n,0,255)) || !int(seed,0,0xffffffff) ||
    !(shape===null||int(shape,0,7)))throw new Error('Invalid settings')
  const source={style,pattern,speed,grain,rgb,collection,size,density,seed,shape}
  if(shape!==null) return {...source,mode:'shape'}
  const resolution=style==='objects'?3:grain
  const length=Math.ceil(960/resolution)*Math.ceil(540/resolution)
  if(data.length!==end+1+Math.ceil(length/8))throw new Error('Invalid mask')
  const mask=new Uint8Array(length)
  for(let i=0;i<length;i++)mask[i]=(data[end+1+(i>>3)]>>(i&7))&1
  return {...source,mode:'message',mask}
}

export async function publish(data) {
  const raw=crypto.getRandomValues(new Uint8Array(16))
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const {key,endpoint}=await credentials(raw)
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data)
  const payload=new Uint8Array(iv.length+cipher.byteLength)
  payload.set(iv)
  payload.set(new Uint8Array(cipher),iv.length)
  const result=await fetch(endpoint,{
    method:'POST',headers:{'Content-Type':'application/octet-stream'},body:payload,
    credentials:'omit',referrerPolicy:'no-referrer'
  })
  if(!result.ok)throw new Error(result.status===429?'rate':'unavailable')
  const {expires,secret}=await result.json()
  if(!Number.isSafeInteger(expires)||!secret)throw new Error('unavailable')
  return {url:new URL('/'+b64url(raw),location.origin).href,expires,secret,endpoint}
}

export async function loadMessage(token) {
  if(!/^[\w-]{22}$/.test(token))throw new Error('missing')
  const raw=fromUrl(token)
  if(b64url(raw)!==token)throw new Error('missing')
  const {key,endpoint}=await credentials(raw)
  const result=await fetch(endpoint,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
  if(!result.ok) throw new Error(result.status===404?'missing':'unavailable')
  const payload=new Uint8Array(await result.arrayBuffer())
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:payload.subarray(0,12)},key,payload.subarray(12))
  return decode(new Uint8Array(plain))
}
