import {Motion} from './motion.js'
import {Muxer,ArrayBufferTarget} from './lib/mp4-muxer.js'

const $=id=>document.getElementById(id)
const config={codec:'avc1.420028',width:960,height:540,bitrate:16000000,framerate:30,avc:{format:'avc'}}
const sleep=n=>new Promise(resolve=>setTimeout(resolve,n))
const infoText='Save the moving dots as a silent video. The source preview stays out of the recording.'

async function availableFormats() {
  let mp4=false
  try{ mp4=!!(await VideoEncoder.isConfigSupported(config)).supported }catch{}
  const fallback=['video/mp4;codecs=avc1.420028','video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4','video/webm']
    .find(type=>window.MediaRecorder?.isTypeSupported(type) && HTMLCanvasElement.prototype.captureStream)
  return {mp4,fallback}
}
function waitFor(el,name,signal) {
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(error,15000)
    function clear(){
      clearTimeout(timer)
      el.removeEventListener(name,finish)
      el.removeEventListener('error',error)
      signal.removeEventListener('abort',error)
    }
    function finish(){ clear(); resolve() }
    function error(){ clear(); reject(new Error('Video unavailable')) }
    el.addEventListener(name,finish)
    el.addEventListener('error',error)
    signal.addEventListener('abort',error)
  })
}
async function encodeFrames(engine,source,length,progress,signal) {
  const target=new ArrayBufferTarget()
  const muxer=new Muxer({target,video:{codec:'avc',width:config.width,height:config.height,frameRate:30},fastStart:'in-memory'})
  let issue
  const encoder=new VideoEncoder({
    output:(chunk,meta)=>{try{muxer.addVideoChunk(chunk,meta)}catch(error){issue=error}},
    error:e=>{issue=e}
  })
  const clip=source.media instanceof HTMLVideoElement?source.media:null
  const total=Math.round(length*30)
  try {
    encoder.configure(config)
    for(let n=0;n<total;n++){
      if(n%5===0) await sleep(0)
      while(!issue && encoder.encodeQueueSize>6 && !signal.aborted) await sleep(4)
      signal.throwIfAborted()
      if(issue) throw issue
      const t=n/30
      if(clip && n>0) {
        const ready=waitFor(clip,'seeked',signal)
        clip.currentTime=t%clip.duration
        await ready
      }
      engine.draw(source,t,t*source.speed)
      const frame=new VideoFrame(engine.canvas,{timestamp:Math.round(n/30*1e6),duration:Math.round((n+1)/30*1e6)-Math.round(n/30*1e6)})
      try { encoder.encode(frame,{keyFrame:n%90===0}) } finally {frame.close()}
      progress(n/total)
    }
    await encoder.flush()
    if(issue) throw issue
    muxer.finalize()
    return new Blob([target.buffer],{type:'video/mp4'})
  }finally{
    if(encoder.state!=='closed') encoder.close()
  }
}
async function recordCanvas(engine,source,length,progress,signal,mimeType){
  const movie=source.media instanceof HTMLVideoElement?source.media:null
  if(movie) {movie.currentTime=0; await movie.play()}
  engine.draw(source,0,0)
  const stream=engine.canvas.captureStream(30)
  const data=[]
  try {
    const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:16000000})
    await new Promise((resolve,reject)=>{
      let timer
      const stop=()=>{
        clearTimeout(timer)
        if(recorder.state!=='inactive') recorder.stop()
      }
      signal.addEventListener('abort',stop,{once:true})
      recorder.ondataavailable=e=>{if(e.data.size)data.push(e.data)}
      recorder.onerror=()=>{stop();reject(new Error('Recording failed'))}
      recorder.onstop=()=>{signal.removeEventListener('abort',stop);resolve()}
      recorder.start()
      const start=performance.now()
      function update() {
        if(signal.aborted || recorder.state==='inactive') return
        const t=(performance.now()-start)/1000
        if(t>=length){stop();return}
        engine.draw(source,t,t*source.speed)
        progress(t/length)
        timer=setTimeout(update,Math.max(1,(Math.floor(t*30)+1)*1000/30-t*1000))
      }
      update()
    })
    signal.throwIfAborted()
    if(!data.length) throw new Error('Recording was empty')
    return new Blob(data,{type:mimeType.split(';')[0]})
  } finally {
    stream.getTracks().forEach(track=>track.stop())
  }
}

export function setupExport({source,setPlaying,isPlaying,video,range}){
  const dialog=$('exporter'),start=$('saveVideo'),save=$('saveAgain'),length=$('length')
  const formats=availableFormats()
  let resume=false, task, savedUrl,format
  function duration(n) {
    range(length,n,n===1?'1 second':n+' seconds')
  }
  length.oninput=()=>duration(+length.value)
  function progress(fraction) {
    $('percent').textContent=Math.round(fraction*100)+'%'
    dialog.querySelector('progress').value=fraction*100
  }
  function ready() {
    $('lengthRow').hidden=false
    $('rendering').hidden=true
    start.hidden=false
    start.classList.remove('cancel')
    start.querySelector('span').textContent='Export video'
    start.querySelector('svg').style.display=''
    $('exportInfo').textContent=video()?'The clip starts at the beginning of your video and loops if needed. Only the moving dots are exported, without sound.':infoText
    $('exportStatus').textContent=''
    $('progressLabel').textContent='Preparing video…'
    save.hidden=true
    progress(0)
  }
  $('export').onclick=async()=>{
    if(source.mode==='text'&&!source.words.trim()){
      $('words').focus()
      $('words').reportValidity()
      return
    }
    format=await formats
    resume=isPlaying()
    setPlaying(false)
    ready()
    duration(video()?Math.min(30,Math.ceil(video().duration)):8)
    $('format').textContent=format.mp4||format.fallback?.includes('mp4')?'MP4':'WebM'
    if(!format.mp4&&!format.fallback) {
      $('exportStatus').textContent='Video encoding is unavailable in this browser. Try a recent version of Chrome or Safari.'
      start.hidden=true
    }
    dialog.showModal()
  }
  dialog.onclose=()=>{
    task?.abort()
    task=null
    if(savedUrl) {
      const old=savedUrl
      setTimeout(()=>URL.revokeObjectURL(old),30000)
      savedUrl=null
    }
    setPlaying(resume)
  }
  start.onclick=async()=>{
    if(task) {task.abort();return}
    task=new AbortController()
    const {signal}=task
    const canvas=document.createElement('canvas')
    canvas.width=config.width;canvas.height=config.height
    const engine=new Motion(canvas)
    const settings={...source,media:source.mode==='media'?source.media:null}
    const seconds=Number(length.value)
    let clip
    $('lengthRow').hidden=true
    $('rendering').hidden=false
    start.classList.add('cancel')
    start.querySelector('span').textContent='Cancel'
    start.querySelector('svg').style.display='none'
    $('exportStatus').textContent='Keep this tab open until the download starts.'
    try{
      if(video()){
        clip=document.createElement('video')
        clip.playsInline=clip.muted=clip.loop=true
        const ready=waitFor(clip,'loadeddata',signal)
        clip.src=video().src
        await ready
        settings.media=clip
      }
      let blob
      if(format.mp4) {
        try { blob=await encodeFrames(engine,settings,seconds,progress,signal) }
        catch(error) {if(!format.fallback || signal.aborted) throw error}
      }
      if(!blob) {
        $('format').textContent=format.fallback.includes('mp4')?'MP4':'WebM'
        $('progressLabel').textContent='Recording in real time…'
        blob=await recordCanvas(engine,settings,seconds,progress,signal,format.fallback)
      }
      signal.throwIfAborted()
      savedUrl=URL.createObjectURL(blob)
      save.href=savedUrl
      save.download='afterimage.'+(blob.type.includes('mp4')?'mp4':'webm')
      progress(1)
      $('progressLabel').textContent='Video ready'
      $('exportStatus').textContent='Your video is ready to save ('+(blob.size/1e6).toFixed(1)+' MB).'
      start.hidden=true
      save.hidden=false
      save.click()
    }catch(error){
      if(task?.signal===signal) {
        ready()
        if(!signal.aborted) $('exportStatus').textContent='Couldn’t encode this clip. Try a shorter duration or another browser.'
      }
    }finally{
      if(task?.signal===signal)task=null
      if(clip){clip.pause();clip.removeAttribute('src');clip.load()}
    }
  }
}
