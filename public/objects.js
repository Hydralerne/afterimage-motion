// Build the small illustrations once. The same atlas feeds the player and encoder.
const colors=['#ff647f','#ffae33','#ffdc38','#95e952','#36dfc4','#52bdff','#a885ff','#ff88dc']
const ink='#241935', cream='#fff8df'
function icon(ctx,set,index,variant) {
  const n=index%colors.length
  const color=colors[n], accent=colors[(n+3)%colors.length]
  ctx.lineCap=ctx.lineJoin='round'
  function paint(shape,fill,stroke,width) {
    if(fill){ctx.fillStyle=fill;ctx.fill(shape,'evenodd')}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(shape)}
  }
  const path=(data,fill,stroke,width=3)=>paint(new Path2D(data),fill,stroke,width)
  function dot(x,y,r,fill,stroke,width=3) {
    const p=new Path2D()
    p.arc(x,y,r,0,Math.PI*2)
    paint(p,fill,stroke,width)
  }
  function burst(arms,outer,inner){
    const points=[]
    for(let i=0;i<arms*2;i++){
      const angle=i*Math.PI/arms-Math.PI/2,r=i%2?inner:outer
      points.push((50+r*Math.cos(angle))+' '+(50+r*Math.sin(angle)))
    }
    return 'M'+points.join('L')+'Z'
  }
  const heart='M50 94C45 87 4 62 4 35C4 8 34 1 50 24C66 1 96 8 96 35C96 62 55 87 50 94Z'
  if(set==='confetti'){
    switch(variant%8){
      case 0:dot(50,50,41,color);break
      case 1:path('M50 5 96 86H4Z',color);break
      case 2:path(burst(5,49,26),color);break
      case 3:dot(50,50,34,null,color,21);break
      case 4:path('M35 6H65V35H94V65H65V94H35V65H6V35H35Z',color);break
      case 5:path('M14 14H86V86H14Z',color);break
      case 6:path('M13 64Q28 18 50 50T87 36',null,color,21);break
      case 7:path('M25 72 75 28',null,color,34);break
    }
  }else if(set==='fruit'){
    switch(variant%6) {
      case 0:{
        const peel=['#47c65e','#ff9127','#ff647f'][index%3]
        dot(50,50,46,peel,ink)
        dot(50,50,39,cream)
        dot(50,50,34,['#afef53','#ffb42e','#ff8978'][index%3])
        for(let i=0;i<4;i++){
          ctx.translate(50,50);ctx.rotate(Math.PI/4);ctx.translate(-50,-50)
          path('M50 15V85',null,cream,4)
        }
        break
      }
      case 1:
        path('M50 7 97 66Q50 115 3 66Z','#6ed84f',ink)
        path('M50 9 91 60Q50 103 9 60Z',cream)
        path('M50 9 87 56Q50 94 13 56Z','#ff516d')
        for(const [x,y] of [[31,53],[50,38],[67,53],[49,62]])dot(x,y,3,ink)
        break
      case 2:
        path('M9 43C5 9 95 9 91 43Q89 66 59 91Q50 98 41 91Q11 66 9 43Z','#ff4761',ink)
        path('M50 19Q35 5 18 13L32 25L19 34Q43 34 50 29Q61 36 82 35L69 25L83 12Q70 6 58 15L53 4L46 6Z','#89e047',ink)
        for(const [x,y] of [[25,45],[49,44],[74,45],[38,59],[62,59],[50,75]])dot(x,y,3.2,'#ffe172')
        break
      case 3:
        path('M51 23Q86 8 92 51C95 76 71 99 50 89C29 99 5 76 8 51Q14 8 51 23Z',index%2?'#ff5a49':'#b5ed45',ink)
        path('M50 27Q48 9 38 5',null,ink,6)
        path('M53 23Q52 3 82 5Q73 23 53 23Z','#4dc950',ink)
        path('M22 53Q22 42 32 37',null,cream,6)
        break
      case 4:
        path('M27 61Q53 35 59 12Q81 27 74 65',null,'#8bdd47',6)
        path('M59 13Q29 -2 18 25Q48 31 59 13Z','#54c945',ink)
        dot(28,63,24,'#ff375d',ink);dot(70,70,24,'#e71c5d',ink)
        dot(20,55,6,cream);dot(62,62,6,cream);break
      case 5:
        path('M8 31Q54 82 83 15L95 20Q93 69 58 80Q27 94 6 41Z','#ffe241',ink)
        path('M13 39Q48 89 85 31',null,'#ffb71c',5)
        path('M84 17 89 8 98 12 95 21Z',ink);break
    }
  }else {
    switch(variant%9) {
      case 0:case 1:
        dot(50,50,45,variant%9===0?'#ffe048':color,ink,4)
        path('M37 28V41M63 28V41M24 56C33 83 67 83 76 56',null,ink,7)
        break
      case 2:
        for(let i=0;i<7;i++)dot(50+28*Math.cos(i*Math.PI*2/7),50+28*Math.sin(i*Math.PI*2/7),18,color)
        dot(50,50,19,accent,ink);break
      case 3:
        path(heart,color,ink,4)
        path('M18 37Q18 26 29 25',null,cream,6);break
      case 4:
        path(burst(5,49,27),color,ink,4)
        path('M43 42V50M57 42V50',null,ink,5);break
      case 5:
        path('M54 3H85L62 39H84L30 97L39 59H16Z',color,ink,4);break
      case 6:
        dot(50,50,33,accent,ink,4)
        path('M15 39Q-19 60 50 60Q119 60 85 39',null,ink,14)
        path('M15 39Q-19 60 50 60Q119 60 85 39',null,color,8);break
      case 7:
        path('M4 50Q49 -14 96 50Q49 114 4 50Z',cream,ink,4)
        dot(50,50,29,color,ink);dot(50,50,16,ink);dot(42,42,6,cream);break
      case 8:
        path(burst(10,47,34),color,ink)
        dot(50,50,18,ink);dot(50,50,12,accent);break
    }
  }
}
const step=64, columns=16, total=144
function atlas(set,random){
  const sheet=document.createElement('canvas')
  sheet.width=columns*step;sheet.height=Math.ceil(total/columns)*step
  const ctx=sheet.getContext('2d')
  for(let i=0;i<total;i++){
    ctx.save()
    ctx.translate((i%columns+.5)*step,(Math.floor(i/columns)+.5)*step)
    ctx.rotate((random()-.5)*(set==='confetti'?Math.PI*2:1.65))
    ctx.scale(.59,.59)
    ctx.translate(-50,-50)
    icon(ctx,set,Math.floor(random()*24),i)
    ctx.restore()
  }
  return sheet
}

// Independent streams have the same spatial and color distributions. Classify
// whole objects by their centers rather than clipping two pictures at the outline.
export class ObjectField {
  constructor(width,height,seed) {
    this.width=width;this.height=height
    this.seed=seed
  }
  prepare(set,size,density) {
    const key=[set,size,density].join('/')
    if(this.key===key)return
    this.key=key
    let state=this.seed
    const random=()=>{
      state=(Math.imul(1664525,state)+1013904223)>>>0
      return state/4294967296
    }
    this.sheet=atlas(set,random)
    const w=this.width+size*2,h=this.height+size*2
    const count=Math.round(w*h/(size*size)*1.7*density)
    this.items=[]
    for(let i=0;i<count*2;i++){
      const art=Math.floor(random()*total)
      this.items.push({
        x:random()*w,y:random()*h,
        sx:art%columns*step,sy:Math.floor(art/columns)*step,
        size:Math.round((.72+random()*.72)*size),
        inside:i%2
      })
    }
  }
  draw(ctx,source,flow,bits,mw,mh) {
    const {collection,size,density}=source
    this.prepare(collection,size,density)
    const {width,height,sheet}=this
    const w=width+2*size,h=height+2*size
    ctx.fillStyle='#141423'
    ctx.fillRect(0,0,width,height)
    ctx.imageSmoothingEnabled=true
    const innerX=flow*26%w,outerX=w-flow*132%w
    const innerY=h-flow*9%h,outerY=flow*21%h
    for(const item of this.items){
      const x=(item.x+(item.inside?innerX:outerX))%w-size
      const y=(item.y+(item.inside?innerY:outerY))%h-size
      const ix=Math.max(0,Math.min(mw-1,Math.floor(x*mw/width)))
      const iy=Math.max(0,Math.min(mh-1,Math.floor(y*mh/height)))
      if(bits[iy*mw+ix]!==item.inside)continue
      const s=item.size
      ctx.drawImage(sheet,item.sx,item.sy,step,step,Math.round(x-s/2),Math.round(y-s/2),s,s)
    }
  }
}
