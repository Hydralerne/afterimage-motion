import {Motion} from './motion.js'
import {loadMessage} from './message-codec.js'

const $=id=>document.getElementById(id)
const player=$('player'),screen=$('screen'),hint=$('hint')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let playing=false,frame,previous=0,time=0,source
const view=new Motion(screen)

function render(){
  view.draw(source,time%8,time*source.speed)
}
function tick(now) {
  if(!playing)return
  time+=Math.max(0,Math.min((now-previous)/1000,.1))
  previous=now
  render()
  frame=requestAnimationFrame(tick)
}
function setPlaying(on) {
  playing=on
  cancelAnimationFrame(frame)
  const text=on?'Pause':'Play'
  $('playLabel').textContent=text
  $('play').setAttribute('aria-label',text)
  $('playIcon').setAttribute('d',on?'M6 5h4v14H6ZM14 5h4v14h-4Z':'M6 4 20 12 6 20Z')
  hint.textContent=on?'Watch the pattern. Pause and the message disappears.':'Press play to see the hidden message.'
  if(on){
    previous=performance.now()
    frame=requestAnimationFrame(tick)
  }
}
async function openMessage(){
  try{
    source=await loadMessage(location.pathname.split('/')[1])
    screen.classList.toggle('objects',source.style==='objects')
    render()
    player.hidden=false
    setPlaying(!reduced.matches)
  }catch(error){
    player.hidden=true
    const missing=error.message==='missing'
    document.querySelector('h1').textContent=missing?'Link unavailable':'Couldn’t open this message'
    hint.textContent=missing?'This link has expired, was deleted, or is incomplete. Ask the sender for a new link.':'Check your connection and try again.'
    $('reload').hidden=missing
    return
  }
  $('play').onclick=screen.onclick=()=>setPlaying(!playing)
  $('fullscreen').onclick=async()=>{
    if(document.fullscreenElement) await document.exitFullscreen()
    else if(player.classList.contains('max'))player.classList.remove('max')
    else{
      try{await player.requestFullscreen()}
      catch{player.classList.add('max')}
    }
    updateFull()
  }
  function updateFull(){
    const active=document.fullscreenElement||player.classList.contains('max')
    $('fullscreen').setAttribute('aria-label',active?'Exit fullscreen':'Fullscreen')
    $('fullscreen').title=$('fullscreen').getAttribute('aria-label')
  }
  document.addEventListener('fullscreenchange',updateFull)
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
    if(e.code==='Space'&&!e.target.closest('button,a')){
      e.preventDefault()
      setPlaying(!playing)
    }
    if(e.key.toLowerCase()==='f'||(e.key==='Escape' && player.classList.contains('max')))$('fullscreen').click()
  })
  reduced.addEventListener('change',event=>{if(event.matches)setPlaying(false)})
}
$('reload').onclick=()=>location.reload()
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
openMessage()
