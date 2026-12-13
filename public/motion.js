import {ObjectField} from './objects.js'

// The gallery and motion masks share these 100-unit vector silhouettes.
const round = n => +n.toFixed(3)
function circle(x, y, r) {
  return 'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0Z'
}
function flower() {
  const points = []
  for (let i=0; i<320; i++) {
    const a = Math.PI*2*i/320
    const r = 31 + 16*Math.sqrt(Math.abs(Math.cos(4*a)))
    points.push(round(50+Math.cos(a)*r)+' '+round(50+Math.sin(a)*r))
  }
  return 'M'+points.join('L')+'Z'+circle(50,50,11)
}
const wing = 'M51 46C56 35 66 22 79 15C86 11 94 8 97 11Q101 16 96 35C94 45 88 51 76 53Q91 56 90 67Q89 73 85 74Q86 80 80 82Q80 88 73 87C65 93 55 78 51 61Z'
  + 'M63 43C66 34 81 21 90 19C88 27 74 39 63 43Z'
  + circle(85,38,3.7)+circle(73,66,5.7)+circle(76,78,2.5)
const butterfly = {
  name:'Butterfly', paths:[wing, 'M50 46C47 38 42 31 38 29M50 46C53 38 58 31 62 29'],
  mirror:true
}
export const shapes = [
  butterfly,
  {name:'Heart', paths:['M50 91C44 86 5 58 5 34C5 9 34 1 50 23C66 1 95 9 95 34C95 58 56 86 50 91Z']},
  {name:'Saturn', tilt:-.43, paths:[
    'M18 46a32 32 0 0 1 64 0Q50 52 18 46Z M19 57Q50 61 81 57A32 32 0 0 1 19 57Z',
    'M16 39Q-12 44 5 52C21 60 79 60 95 52Q112 44 84 39L85 43Q105 49 50 49Q-5 49 15 43Z'
  ]},
  {name:'Flower', paths:[flower()]},
  {name:'Ghost', paths:['M13 46C13 -7 87 -7 87 46L87 84Q87 98 75 89L66 81L57 90Q50 97 43 90L34 81L25 89Q13 98 13 84Z'+circle(36,44,6.8)+circle(64,44,6.8)]},
  {name:'Lightning', paths:['M54 4H83L58 39H79Q84 39 80 44L32 96Q28 99 29 92L40 57H19Q15 57 18 52L48 7Q50 4 54 4Z']},
  {name:'Sparkles', paths:['M40 16Q46 51 77 57Q46 63 40 97Q34 63 3 57Q34 51 40 16Z M78 2Q81 20 97 23Q81 26 78 44Q75 26 59 23Q75 20 78 2Z']},
  {name:'Cat', paths:['M10 13Q10 8 15 11L36 26Q50 22 64 26L85 11Q90 8 90 13L89 44C111 105 -11 105 11 44Z M23 49Q37 48 40 60Q25 63 23 49Z M77 49Q63 48 60 60Q75 63 77 49Z M44 64H56L50 71Z']}
]
const body = 'M50 38C43 38 45 49 46 54Q47 78 50 81Q53 78 54 54C55 49 57 38 50 38Z'
export function shapeIcon(shape) {
  const path = d => '<path fill-rule="evenodd" d="'+d+'"/>'
  const art = shape.mirror ? path(wing)+'<g transform="translate(100) scale(-1 1)">'+path(wing)+'</g>'+path(body)+'<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3.5" d="'+shape.paths[1]+'"/>' : shape.paths.map(path).join('')
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate('+(shape.tilt||0)*180/Math.PI+' 50 50)">'+art+'</g></svg>'
}
for (const shape of shapes) shape.art = shape.paths.map(d=>new Path2D(d))
const butterflyBody = new Path2D(body)
function drawShape(ctx, index, w, h, time) {
  const shape = shapes[index]
  const a = time*Math.PI
  const size = Math.min(w*.88, h*(index===0?.94:.85))
  ctx.save()
  ctx.translate(w/2, h*(.5 + .022*Math.sin(a)))
  ctx.scale(size/100,size/100)
  if (shape.tilt) ctx.rotate(shape.tilt + Math.sin(a*.5)*.1)
  if (index===3) ctx.rotate(time*Math.PI/8)
  if (index===1) {
    const beat = 1+.065*Math.pow(Math.sin(a), 8)
    ctx.scale(beat,beat)
  }
  if (shape.mirror) {
    // Pivot each wing at the thorax.
    const span = .86 + .14*Math.cos(a*2)
    for (const dir of [1,-1]) {
      ctx.save()
      ctx.scale(dir*span,1)
      ctx.translate(-50,-50)
      ctx.fill(shape.art[0],'evenodd')
      ctx.restore()
    }
    ctx.translate(-50,-50)
    ctx.lineWidth=2.7
    ctx.lineCap='round'
    ctx.stroke(shape.art[1])
    ctx.fill(butterflyBody)
  } else {
    ctx.translate(-50,-50)
    for (const path of shape.art) ctx.fill(path,'evenodd')
  }
  ctx.restore()
}
const fonts = {sans:'900 100px Geist, sans-serif',serif:'bold 100px Georgia, serif',mono:'800 100px "Geist Mono", monospace'}
function drawText(ctx, {words,font}, w,h) {
  const message = words.trim()
  if (!message) return
  ctx.save()
  ctx.textAlign='center'
  ctx.font=fonts[font]
  ctx.direction = /[\u0590-\u08ff]/.test(message)?'rtl':'ltr'
  const measure = line => ctx.measureText(line).width
  let lines=[message]
  if (measure(message)>500) {
    const segments = globalThis.Intl?.Segmenter ? [...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(message)].map(g=>g.segment) : Array.from(message)
    let start = 0
    const count = Math.min(3, Math.ceil(measure(message)/600))
    for (let row=0;row<count-1;row++) {
      let goal = (segments.length-start)/(count-row), cut = start+Math.round(goal)
      let best = Infinity
      for (let i=start+1;i<segments.length;i++) {
        const score = Math.abs(i-start-goal) + (/\s/.test(segments[i]) ? 0 : 3)
        if (score<best){ cut=i; best=score }
      }
      if (!row) lines=[]
      lines.push(segments.slice(start,cut).join('').trim())
      start=cut
    }
    lines.push(segments.slice(start).join('').trim())
  }
  const metrics=lines.map(l=>ctx.measureText(l))
  const up=Math.max(...metrics.map(m=>m.actualBoundingBoxAscent))
  const down=Math.max(...metrics.map(m=>m.actualBoundingBoxDescent))
  const pitch=Math.max(96,up+down+12)
  const block=up+down+pitch*(lines.length-1)
  const scale = Math.min(w*.86/Math.max(...lines.map(measure)), h*.74/Math.max(1,block),h/96)
  ctx.translate(w/2,h/2)
  ctx.scale(scale,scale)
  lines.forEach((line,i)=>ctx.fillText(line,0,i*pitch+up-block/2))
  ctx.restore()
}
function makeField(width,height) {
  const noise = new Uint8Array(width*height)
  for (let k=0;k<noise.length;k+=65536) crypto.getRandomValues(noise.subarray(k,k+65536))
  return noise
}

export class Motion {
  constructor(canvas) {
    this.canvas=canvas
    this.display=canvas.getContext('2d',{alpha:false})
    this.mask=document.createElement('canvas')
    this.grid=document.createElement('canvas')
    this.sample=this.mask.getContext('2d',{willReadFrequently:true})
    this.dots=this.grid.getContext('2d',{alpha:false})
    this.key=''
  }
  resize(size) {
    const w=Math.ceil(this.canvas.width/size), h=Math.ceil(this.canvas.height/size)
    if (w===this.w && h===this.h) return
    this.grid.width=this.mask.width=this.w=w
    this.grid.height=this.mask.height=this.h=h
    this.image=this.dots.createImageData(w,h)
    this.pixels = new Uint32Array(this.image.data.buffer)
    this.stride=2**Math.ceil(Math.log2(w+512))
    this.inside=makeField(this.stride,h)
    this.outside=makeField(this.stride,h)
    this.bits=new Uint8Array(w*h)
    this.key=''
  }
  silhouette(source, time) {
    const {w,h,sample:ctx,bits}=this
    if(source.mode==='message'){
      if(this.sharedBits!==source.mask){
        bits.set(source.mask)
        this.sharedBits=source.mask
      }
      return
    }
    const {mode,shape,media,threshold,invert}=source
    const useMedia=mode==='media' && media
    const key = mode==='text' ? source.font+':'+source.words : ''
    if (key && key===this.key) return
    this.key=key
    ctx.clearRect(0,0,w,h)
    ctx.strokeStyle=ctx.fillStyle='#fff'
    let bounds
    if (useMedia) {
      const mw=media.videoWidth||media.naturalWidth, mh=media.videoHeight||media.naturalHeight
      const scale=Math.min(w/mw,h/mh)
      const dw=Math.round(mw*scale), dh=Math.round(mh*scale)
      bounds=[Math.floor((w-dw)/2),Math.floor((h-dh)/2),dw,dh]
      ctx.drawImage(media,...bounds)
    } else if (mode==='text') drawText(ctx,source,w,h)
    else drawShape(ctx,shape,w,h,time)
    const rgba=ctx.getImageData(0,0,w,h).data
    if (useMedia) {
      const cut=threshold*2.55
      let low=0,high=0
      for(let i=0,j=0;i<bits.length;i++,j+=4) {
        const bright=rgba[j]*.213+rgba[j+1]*.715+rgba[j+2]*.072 >= cut
        const opaque=rgba[j+3]>=128
        bits[i]=opaque && (invert ? !bright : bright) ? 1:0
        if (opaque) { if(bright)high++;else low++ }
      }
      this.coverage=Math.min(low,high)/(w*h)
      this.alphaCoverage=(low+high)/(bounds[2]*bounds[3])
    } else {
      for(let i=0;i<bits.length;i++) bits[i]=rgba[i*4+3]>=128?1:0
    }
  }
  // Reuse a single tile of negative space for the entire frame. Both noise
  // layers get exactly the same cutout, so the pattern can't expose a still.
  stencil(pattern,size) {
    const key=pattern+size
    if(this.stencilKey!==key) {
      const tile=document.createElement('canvas')
      tile.width=tile.height=size
      const ctx=tile.getContext('2d')
      ctx.fillStyle='#202021'
      ctx.fillRect(0,0,size,size)
      ctx.globalCompositeOperation='destination-out'
      ctx.scale(size,size)
      if(pattern==='circle') {
        ctx.arc(.5,.5,.46,0,Math.PI*2)
      } else if(pattern==='diamond') {
        ctx.moveTo(.5,0);ctx.lineTo(1,.5);ctx.lineTo(.5,1);ctx.lineTo(0,.5)
      } else {
        ctx.rect(1/3,.04,1/3,.92)
        ctx.rect(.04,1/3,.92,1/3)
      }
      ctx.fill()
      this.overlay=this.display.createPattern(tile,'repeat')
      this.stencilKey=key
    }
    this.display.fillStyle=this.overlay
    this.display.fillRect(0,0,this.canvas.width,this.canvas.height)
  }
  draw(source,time,flow,preview=false) {
    const objects=source.style==='objects'
    const resolution=objects ? 3 : source.grain
    this.resize(resolution)
    this.silhouette(source,time)
    if(objects && !preview){
      this.objects??=new ObjectField(this.canvas.width,this.canvas.height,source.seed)
      this.objects.draw(this.display,source,flow,this.bits,this.w,this.h)
      return
    }
    const {w,h,stride,inside,outside,pixels,bits}=this
    const [r,g,b]=objects ? [231,231,231] : source.rgb
    const bright=0xff000000|(b<<16)|(g<<8)|r
    const dark=0xff212020
    // The two independent textures have identical single-frame statistics.
    // Only the direction and rate of travel depend on the binary mask.
    const mask=stride-1
    const slow=Math.floor(flow*6+1e-7),fast=Math.floor(flow*30+1e-7)
    for (let y=0,i=0;y<h;y++) {
      const row=y*stride
      for(let x=0;x<w;x++,i++) {
        const on=preview ? bits[i] : bits[i] ? inside[row+((x-slow)&mask)]&1 : outside[row+((x+fast)&mask)]&1
        pixels[i]=on?bright:dark
      }
    }
    this.dots.putImageData(this.image,0,0)
    this.display.imageSmoothingEnabled=false
    this.display.drawImage(this.grid,0,0,w*resolution,h*resolution)
    if(source.pattern && source.pattern!=='square' && !preview) this.stencil(source.pattern,source.grain)
  }
}
