import { Motion, shapes, shapeIcon } from './motion.js'
import { setupExport } from './export.js'
import { setupSharing } from './share.js'

const $=id=>document.getElementById(id)
const all=selector=>[...document.querySelectorAll(selector)]
const icon=(target,name)=>target.querySelector('use').setAttribute('href','#i-'+name)
const screen=$('screen'), player=$('player')
const view=new Motion(screen)
const palette=[
  ['White',[231,231,231]],['Lime',[193,250,107]],['Aqua',[101,227,223]],
  ['Blue',[113,168,255]],['Lavender',[192,154,255]],['Coral',[255,139,129]]
]
const source={
  mode:'text',shape:0,words:$('words').value,font:'sans',media:null,threshold:50,invert:false,
  speed:1,grain:3,pattern:'square',rgb:palette[0][1],style:'pixels',
  collection:'stickers',size:20,density:1,seed:crypto.getRandomValues(new Uint32Array(1))[0]
}
const video=()=>source.mode==='media' && source.media instanceof HTMLVideoElement ? source.media:null
const duration=()=>video()?.duration || 8
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let playing=false,reveal=false,position=0,flow=0,previous=0,animation,noticeTimer,mediaURL,loadVersion=0
function clock(t) {
  const s=Math.floor(t)
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
function range(input,value,caption) {
  input.value=value
  const percent=100*(input.value-input.min)/(input.max-input.min)
  input.style.setProperty('--pos',percent+'%')
  if(caption && input.getAttribute('aria-valuetext')!==caption) {
    input.setAttribute('aria-valuetext',caption)
    const output=document.querySelector('output[for="'+input.id+'"]')
    if(output) output.textContent=caption
  }
}
function notice(message) {
  clearTimeout(noticeTimer)
  $('toast').textContent=message
  $('toast').classList.toggle('show',!!message)
  noticeTimer=setTimeout(()=>$('toast').classList.remove('show'),2000)
}
function draw() {
  view.draw(source,position,flow,reveal)
  const stamp=clock(position), end=clock(Math.ceil(duration()))
  if($('elapsed').textContent!==stamp) $('elapsed').textContent=stamp
  if($('duration').textContent!==end) $('duration').textContent=end
  if(Number($('seek').max)!==duration()) $('seek').max=duration()
  range($('seek'),position,stamp+' of '+end)
}
function tick(now) {
  if(!playing) return
  const dt=Math.max(0,Math.min((now-previous)/1000,.1))
  previous=now
  flow+=dt*source.speed
  position=video()?.currentTime ?? ((position+dt)%duration())
  draw()
  animation=requestAnimationFrame(tick)
}
function setPlaying(on) {
  cancelAnimationFrame(animation)
  playing=on
  describe()
  icon($('play'),on?'pause':'play')
  $('play').setAttribute('aria-label',on?'Pause':'Play')
  $('play').title=(on?'Pause':'Play')+' (Space)'
  const movie=video()
  if (!on) {
    movie?.pause()
    return // Keep the exact frame already in the canvas.
  }
  if (movie) movie.play().catch(e=>{
    if (e.name!=='AbortError' && playing && movie===video()) {
      setPlaying(false)
      notice('Press play to start your video')
    }
  })
  previous=performance.now()
  animation=requestAnimationFrame(tick)
}
function setPosition(seconds) {
  position=Math.min(duration(),Math.max(0,seconds))
  flow=position*source.speed
  const movie=video()
  if(movie) movie.currentTime=position
  draw()
}
function describe() {
  const label=source.mode==='text'?'text':source.mode==='media' && source.media ? 'silhouette':shapes[source.shape].name.toLowerCase()
  const subject=label==='text'||label==='silhouette'?'your '+label:'the '+label
  let hint='Pause or take a screenshot and '+subject+(label==='sparkles'?' disappear.':' disappears.')
  if(source.mode==='text')hint='Write a message and share a link. Pause to make the words disappear.'
  const field=source.style==='objects' ? source.collection : 'dots'
  if(!playing) hint='Press play to see '+subject+' emerge from the '+field+'.'
  if(reveal) hint='You’re viewing '+subject+'. Hide the source to see the illusion.'
  if(source.mode==='media' && !source.media) hint='Choose a high-contrast image or video to hide in the '+field+'.'
  if(source.mode==='text' && !source.words.trim()) hint='Enter a short message to hide in the '+field+'.'
  $('intro').textContent=hint
  screen.setAttribute('aria-label',reveal?'Source preview of '+subject:(playing?'Moving ':'Paused ')+field+' concealing '+subject)
}
function setReveal(value) {
  reveal=value
  $('reveal').setAttribute('aria-pressed',reveal)
  $('reveal').querySelector('span').textContent=reveal?'Hide':'Reveal'
  icon($('reveal'),reveal?'hide':'eye')
  $('revealed').hidden=!reveal
  describe()
  draw()
}
function select(group,selected) {
  for(const item of group) item.setAttribute('aria-pressed',String(item===selected))
}
for(const [i,shape] of shapes.entries()) {
  const button=document.createElement('button')
  button.title=shape.name
  button.setAttribute('aria-label',shape.name)
  button.setAttribute('aria-pressed',i===source.shape)
  button.innerHTML=shapeIcon(shape)
  button.onclick=()=>{
    source.shape=i
    select($('shapes').children,button)
    describe()
    draw()
  }
  $('shapes').append(button)
}
for(const [name,rgb] of palette) {
  const button=document.createElement('button')
  button.title=name
  button.setAttribute('aria-label',name)
  button.setAttribute('aria-pressed',source.rgb===rgb)
  button.style.setProperty('--swatch','rgb('+rgb.join(',')+')')
  button.onclick=()=>{
    select($('colors').children,button)
    source.rgb=rgb
    draw()
  }
  $('colors').append(button)
}
for(const tab of all('[data-mode]')) tab.onclick=()=>{
  const newMode=tab.dataset.mode
  if(newMode===source.mode) return
  video()?.pause()
  source.mode=newMode
  $('share').hidden=newMode==='media'
  $('export').classList.toggle('primary',newMode==='media')
  select(all('[data-mode]'),tab)
  for(const el of all('.source-body')) el.hidden=el.id!==newMode+'Panel'
  position=video()?.currentTime||0
  if(newMode==='text') {
    $('words').focus({preventScroll:true})
    $('words').select()
  }
  describe()
  draw()
  if(newMode==='media' && source.media) updateThumb()
  setPlaying(playing)
}
for(const type of all('[data-font]')) type.onclick=()=>{
  source.font=type.dataset.font
  select(all('[data-font]'),type)
  draw()
}
$('words').addEventListener('focus',()=>{
  if($('words').value===$('words').defaultValue)$('words').select()
},{once:true})
$('words').oninput=e=>{
  source.words=e.target.value
  $('count').textContent=source.words.length+' / 32'
  describe()
  draw()
}
$('words').onkeydown=e=>{ if(e.key==='Enter') e.target.blur() }

$('advanced').onclick=()=>{
  const panel=$($('advanced').getAttribute('aria-controls'))
  panel.hidden=!panel.hidden
  $('advanced').setAttribute('aria-expanded',String(!panel.hidden))
}
function selectStyle(){
  const objects=location.hash==='#objects'
  source.style=objects?'objects':'pixels'
  select(all('[data-style]'),document.querySelector('[data-style="'+source.style+'"]'))
  screen.classList.toggle('objects',objects)
  $('styleTitle').textContent=objects?'Objects':'Effect'
  $('advanced').setAttribute('aria-controls',objects?'densityControl':'patterns')
  $('advanced').setAttribute('aria-expanded','false')
  $('patterns').hidden=$('densityControl').hidden=true
  $('collections').hidden=!objects
  $('pixelPalette').hidden=objects
  describe()
  if(objects){
    $('grain').min=12
    $('grain').max=38
    document.querySelector('label[for=grain]').textContent='Object size'
    updateSettings()
    draw()
  }else setPattern(document.querySelector('[data-pattern="'+source.pattern+'"]'))
}
for(const button of all('[data-style]'))button.onclick=()=>{
  if(source.style!==button.dataset.style)location.hash=button.dataset.style
}
window.addEventListener('hashchange',selectStyle)
for(const button of all('[data-collection]'))button.onclick=()=>{
  source.collection=button.dataset.collection
  select($('collections').children,button)
  describe()
  draw()
}
// The smaller square sizes cannot show a curved edge or a cross.
let pixelSize=3, detailSize=6
function setPattern(button) {
  const square=button.dataset.pattern==='square'
  source.pattern=button.dataset.pattern
  source.grain=square ? pixelSize : detailSize
  $('grain').min=square ? 1 : 4
  $('grain').max=square ? 7 : 12
  document.querySelector('label[for=grain]').textContent=square?'Pixel size':'Particle size'
  $('colorLabel').textContent=square?'Pixel color':'Particle color'
  $('colors').setAttribute('aria-label',$('colorLabel').textContent)
  select($('patterns').children,button)
  updateSettings()
  draw()
}
for(const button of all('[data-pattern]')) button.onclick=()=>setPattern(button)
function updateSettings() {
  const n=source.speed
  range($('speed'),n,(n*10%1?n.toFixed(2):n.toFixed(1))+'×')
  const size=source.style==='objects'?source.size:source.grain
  range($('grain'),size,size+' px')
  range($('density'),source.density,Math.round(source.density*100)+'%')
  range($('threshold'),source.threshold,source.threshold+'%')
}
for(const id of ['speed','grain','threshold','density']) $(id).oninput=e=>{
  const key=id==='grain' && source.style==='objects'?'size':id
  source[key]=Number(e.target.value)
  if(key==='grain'){
    if(source.pattern==='square')pixelSize=source.grain
    else detailSize=source.grain
  }
  updateSettings()
  draw()
  if(id==='threshold') updateThumb()
}
$('reset').onclick=()=>{
  source.speed=1
  if(source.style==='objects'){
    source.size=20
    source.density=1
    updateSettings()
    $('collections').firstElementChild.click()
    return
  }
  pixelSize=3
  detailSize=6
  source.rgb=palette[0][1]
  select($('colors').children,$('colors').firstElementChild)
  setPattern($('patterns').firstElementChild)
}
$('invert').onchange=()=>{
  source.invert=$('invert').checked
  draw()
  updateThumb()
}
function updateThumb(){
  if(!source.media || source.mode!=='media') return
  const thumb=$('thumb'), ctx=thumb.getContext('2d')
  const sw=view.w, sh=view.h, scale=Math.min(thumb.width/sw,thumb.height/sh)
  const w=sw*scale,h=sh*scale
  const img=view.dots.createImageData(sw,sh)
  const buffer=new Uint32Array(img.data.buffer)
  for(let i=0;i<buffer.length;i++) buffer[i]=view.bits[i]?0xfff5f5f5:0xff171717
  const grid=document.createElement('canvas')
  grid.width=sw;grid.height=sh
  grid.getContext('2d').putImageData(img,0,0)
  ctx.clearRect(0,0,thumb.width,thumb.height)
  ctx.drawImage(grid,(thumb.width-w)/2,(thumb.height-h)/2,w,h)
  $('mediaMessage').textContent=!video() && view.coverage<.01 && view.alphaCoverage>.99 ?
    'Try another threshold or an image with more contrast.':''
}
function release(media,url) {
  if(media instanceof HTMLVideoElement){
    media.pause()
    media.removeAttribute('src')
    media.load()
  }
  if(url) URL.revokeObjectURL(url)
}
async function loadMedia(file) {
  if(!file) return
  const version=++loadVersion
  const url=URL.createObjectURL(file)
  const movie=file.type.startsWith('video/')||/\.(mp4|mov|m4v|webm|ogv)$/i.test(file.name)
  const el=movie?document.createElement('video'):new Image()
  $('mediaMessage').textContent='Opening file…'
  try {
    if(movie){
      el.loop=true; el.muted=true; el.playsInline=true; el.preload='auto'
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('timeout')),20000)
        el.onloadeddata=()=>{clearTimeout(timer);resolve()}
        el.onerror=()=>{clearTimeout(timer);reject(new Error('invalid video'))}
        el.src=url
      })
      if(!el.videoWidth || !isFinite(el.duration) || !el.duration) throw new Error('invalid video')
    }else{
      el.src=url
      await el.decode()
      if(!el.naturalWidth) throw new Error('invalid image')
    }
    if(version!==loadVersion){ release(el,url);return }
    // Validate decoding and canvas access before replacing a working source.
    const test=document.createElement('canvas').getContext('2d')
    test.drawImage(el,0,0,1,1)
    test.getImageData(0,0,1,1)
    if(version!==loadVersion){release(el,url);return}
    release(source.media,mediaURL)
    source.media=el;mediaURL=url
    source.threshold=50;source.invert=false
    $('invert').checked=false
    $('choose').hidden=true
    $('mediaDetails').hidden=false
    $('mediaMessage').textContent=''
    $('replace').textContent=file.name
    $('replace').title='Replace '+file.name
    updateSettings()
    if(movie) el.onseeked=()=>{
      if(video()===el && !playing) {draw();updateThumb()}
    }
    if(source.mode!=='media') return
    position=0
    draw()
    if(!movie && view.alphaCoverage<.99 && !view.bits.some(Boolean)) {
      source.invert=$('invert').checked=true
      draw()
    }
    updateThumb()
    describe()
    setPlaying(playing)
  }catch {
    release(el,url)
    if(version===loadVersion) $('mediaMessage').textContent='Couldn’t open this file. Try a PNG, JPEG, MP4 or WebM.'
  }
}
$('file').onchange=e=>{
  loadMedia(e.target.files[0])
  e.target.value=''
}
$('choose').onclick=$('replace').onclick=()=>$('file').click()
$('remove').onclick=()=>{
  ++loadVersion
  release(source.media,mediaURL)
  source.media=mediaURL=null
  $('mediaDetails').hidden=true
  $('choose').hidden=false
  $('mediaMessage').textContent=''
  position=0
  describe()
  draw()
}
document.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files') || document.querySelector('dialog[open]')) return
  e.preventDefault()
  $('mediaPanel').classList.add('dragging')
})
document.addEventListener('dragleave',e=>{
  if(!e.relatedTarget) $('mediaPanel').classList.remove('dragging')
})
document.addEventListener('drop',e=>{
  e.preventDefault()
  $('mediaPanel').classList.remove('dragging')
  if(document.querySelector('dialog[open]') || !e.dataTransfer.files.length) return
  document.querySelector('[data-mode="media"]').click()
  loadMedia(e.dataTransfer.files[0])
})
$('play').onclick=screen.onclick=()=>setPlaying(!playing)
$('restart').onclick=()=>{setPosition(0);setPlaying(true)}
$('reveal').onclick=()=>setReveal(!reveal)
let scrubbing=false
$('seek').onpointerdown=e=>{
  scrubbing=playing
  setPlaying(false)
  e.target.setPointerCapture(e.pointerId)
}
$('seek').oninput=e=>setPosition(Number(e.target.value))
$('seek').onlostpointercapture=()=>{if(scrubbing) setPlaying(true);scrubbing=false}
$('capture').onclick=()=>{
  screen.toBlob(blob=>{
    if(!blob) { notice('Frame capture failed');return }
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download='afterimage-frame.png'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    notice('Frame saved')
  },'image/png')
}
function fullscreenUI(){
  const full=player.classList.contains('max')||document.fullscreenElement===player
  icon($('fullscreen'),full?'minimize':'fullscreen')
  $('fullscreen').setAttribute('aria-label',full?'Exit fullscreen':'Fullscreen')
  $('fullscreen').title=$('fullscreen').getAttribute('aria-label')+' (F)'
}
$('fullscreen').onclick=async()=>{
  if(document.fullscreenElement) await document.exitFullscreen()
  else if(player.classList.contains('max')) player.classList.remove('max')
  else {
    try{await player.requestFullscreen()}
    catch{player.classList.add('max')}
  }
  fullscreenUI()
}
document.addEventListener('fullscreenchange',fullscreenUI)
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||document.querySelector('dialog[open]'))return
  if(e.target.matches('input:not([type=range]),textarea,[contenteditable]'))return
  if(e.key==='Escape' && player.classList.contains('max')) $('fullscreen').click()
  if(e.key.toLowerCase()==='r') $('reveal').click()
  if(e.key.toLowerCase()==='f') $('fullscreen').click()
  if(e.code==='Space'){
    if(e.target.matches('button:focus-visible') && document.body.classList.contains('tabbing'))return
    e.preventDefault()
    setPlaying(!playing)
  }
  if(e.key==='Tab') document.body.classList.add('tabbing')
})
document.addEventListener('pointerdown',()=>document.body.classList.remove('tabbing'))
for(const close of all('[data-close]')) close.onclick=()=>close.closest('dialog').close()
for(const dialog of all('dialog')) {
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return
    const b=dialog.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) dialog.close()
  })
}
let resumeGuide=false
$('help').onclick=()=>{
  resumeGuide=playing
  setPlaying(false)
  const example={...source,mode:'shape',grain:3,size:12,shape:0,rgb:palette[0][1]}
  new Motion($('example')).draw(example,0,0)
  new Motion($('exampleShape')).draw(example,0,0,true)
  $('guide').showModal()
}
$('guide').onclose=()=>setPlaying(resumeGuide)
setupExport({source,setPlaying,video,range,isPlaying:()=>playing})
setupSharing(source,view)
selectStyle()
document.fonts.ready.then(()=>{view.key='';draw()})
setPlaying(!reduced.matches)
reduced.addEventListener('change',e=>{if(e.matches)setPlaying(false)})
