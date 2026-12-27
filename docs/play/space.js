import {surface, line, circle, gradient, light, PI, TAU} from './paint.js'

export const clamp = (x, a, b) => Math.min(b,Math.max(a,x))
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
export const heading = p => Math.atan2(p.y,p.x)
export function random(seed) {
  return () => ((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}

async function image(name) {
  const img = new Image()
  return new Promise((resolve,reject)=>{
    img.onload=()=>resolve(img)
    img.onerror=()=>reject(new Error('Could not load '+name))
    img.src = new URL('../assets/'+name+'.webp',import.meta.url)
  })
}
export async function landscapes() {
  const [stars,giant,moon,ring]=await Promise.all(['darkwater','ember','gannet','wharf'].map(image))
  return {stars,giant,moon,ring}
}

function cover(c,art,w,h) {
  const k = Math.max(w/art.width,h/art.height)
  c.drawImage(art,(w-art.width*k)/2,(h-art.height*k)/2,art.width*k,art.height*k)
}
function orbit(c,art,x,y,r,a,alpha=1) {
  c.save()
  c.globalAlpha=alpha
  c.translate(x,y)
  c.rotate(a)
  const h=r*art.height/art.width
  c.drawImage(art,-r,-h,2*r,2*h)
  c.restore()
}

// Shadowed stepping stones picked out by the edge of the sun.
function rocks(c, seed, w, h, slope, count) {
  const rnd=random(seed)
  for(let i=0;i<count;i++) {
    const x=w*(rnd()-.1)*1.2
    const y=h*(.5+slope*(x/w-.5)+(rnd()-.5)*rnd()*.84)
    const r=1+Math.pow(rnd(),7)*w*.019
    c.save()
    c.translate(x,y)
    c.rotate((rnd()-.5)*1.6)
    c.beginPath()
    for(let j=0;j<8;j++) {
      let size=(.62+rnd()*.5)*r
      c.lineTo(Math.cos(j*PI/4)*size,Math.sin(j*PI/4)*size*.58)
    }
    c.closePath()
    c.fillStyle=gradient(c,0,-r*.52,0,r*.22,['#95765c','#242831','#0b111b'])
    c.fill()
    c.strokeStyle='#070b0fb3'
    c.lineWidth=.6
    c.stroke()
    c.restore()
  }
}

function stars(c,w,h,rnd) {
  for(let i=0;i<750;i++) {
    const x=rnd()*w, y=rnd()*h, size=.4+rnd()**5*1.25
    const brightness=.16+rnd()*.52
    c.globalAlpha=brightness
    c.fillStyle=i%8?'#c7e5f0':'#ffae6c'
    c.fillRect(x,y,size,size)
    if(size>1.55 && i%4===0) {
      light(c,x,y,9,'#8abaca',.56)
      line(c,x-4,y,x+4,y,'#95d3e5',.55)
      line(c,x,y-3,x,y+3,'#95d3e5',.55)
    }
  }
  c.globalAlpha=1
}

function spill(c,x,y,r,col) {
  c.save()
  c.globalCompositeOperation='lighter'
  c.translate(x,y)
  c.scale(1,.19)
  light(c,0,0,r,col,.3)
  c.scale(1,.25)
  light(c,0,0,r*1.4,col,.28)
  c.restore()
}

export class Sky {
  constructor(art) {
    this.art=art
    this.base=surface(2)
    this.mid=surface(2)
    this.scape=''
    this.specks=[]
    const rnd=random(1701)
    for(let i=0;i<126;i++) this.specks.push([rnd(),rnd(),rnd(),rnd()*TAU])
  }

  arrange(w,h,sector,job,quality) {
    const id=[w,h,sector,job,quality].join('-')
    if (id === this.scape) return
    this.scape=id
    const {stars:plate,moon,giant,ring}=this.art
    const W=w+64,H=h+64, D=Math.max(W,H), short=Math.min(W,H)
    const scale=Math.min(quality?1.25:.84, 2100/D)
    const setup=cv=>{
      cv.width=Math.ceil(W*scale)
      cv.height=Math.ceil(H*scale)
      const brush=cv.getContext('2d')
      brush.setTransform(scale,0,0,scale,0,0)
      brush.imageSmoothingQuality='high'
      return brush
    }
    let c=setup(this.base)
    const m=setup(this.mid)
    const even=job%2===0
    const rnd=random(441+job)
    cover(c,plate,W,H)
    stars(c,W,H,rnd)
    // All staging positions are independent of simulation coordinates. This
    // lets portrait compositions keep a horizon in frame without squashing it.
    if (sector===1) {
      const d=even ? .62 : .50
      orbit(c,giant,W*.16,H*.91+D*.34,D*(d+.19),.42,.80)
      orbit(c,moon,W*.84,H*.22,short*.105,.1,.56)
      orbit(m,ring,W*.24,H*.80,D*.70,-.38,.55)
      spill(c,W*.25,H*.57,D*.30,'#ff9942')
    } else if (sector===2) {
      orbit(c,giant,W*.96,H*.38,D*.415,-.18,.58)
      orbit(c,moon,W*.69,H*.59,D*.084,.15,.87)
      orbit(m,ring,W*.79,H*.39,D*.584,.37,.5)
      rocks(m,43,W,H,-.82,117)
    } else if (sector===3) {
      orbit(c,giant,W*.62,H*1.01+D*.52,D*1.02,-.32,.72)
      rocks(m,119,W,H,.43,153)
      spill(c,W*.20,H*.31,D*.47,'#f7a030')
    } else if (sector===4) {
      orbit(c,giant,W*.19,H*.19,short*.15,.61,.71)
      orbit(c,moon,W*.85,H*1.01,D*.65,-.25,.76)
      orbit(m,ring,W*.48,H*.83,D*.92,-.47,.54)
      rocks(m,73,W,H,-.93,87)
    } else if (sector===5) {
      orbit(c,giant,W*.13,H*.47,D*.48,.78,.44)
      orbit(c,moon,W*.31,H*.25,D*.175,-.15,.78)
      rocks(m,310,W,H,-.66,234)
      orbit(m,ring,W*.73,H*.35,D*.68,.49,.39)
    } else if (sector===6) {
      orbit(c,giant,W*.91,H*1.41,D*.88,-.45,.70)
      orbit(c,moon,W*.13,H*.20,D*.056,-.25,.82)
      orbit(m,ring,W*.31,H*.44,D*.79,1.24,.71)
      orbit(m,ring,W*.71,H*.63,D*.84,1.28,.43)
      spill(c,W*.67,H*.22,D*.46,'#ec9d52')
    } else {
      orbit(c,giant,W*.12,H*.83,D*.493,.6,.84)
      orbit(c,moon,W*.32,H*.55,short*.14,.30,.93)
      orbit(m,ring,W*.51,H*.56,D*.63,-.49,.54)
      spill(c,W*.39,H*.50,D*.53,'#e89764')
    }
    // Preserve deep local contrast around the playable middle.
    c.fillStyle=gradient(c,W*.6,0,W*.43,H,['#030a1133','#060e1864','#03081134'])
    c.fillRect(0,0,W,H)
    m.fillStyle=gradient(m,0,0,0,H,['#04080d94','#0a131a19','#06090e24','#070a10a1'])
    m.fillRect(0,0,W,H)
  }

  render(c,w,h,sim,time,settings) {
    const still=settings.reduce
    const px=still?0:sim.tug.p.x/sim.size.x-.5
    const py=still?0:sim.tug.p.y/sim.size.y-.5
    const slow=still?0:Math.sin(time*.074)*7
    c.drawImage(this.base,-32-px*12+slow*.3,-32-py*12,w+64,h+64)
    c.drawImage(this.mid,-32-px*39+slow,-32-py*34,w+64,h+64)
    if(still || !settings.detail) return
    for (const [a,b,k,phase] of this.specks) {
      const x=((a*w+time*(1.2+k*4)-px*62*k+w)%w)
      const y=((b*h+Math.sin(phase+time*.17)*5-py*62*k+h)%h)
      c.globalAlpha=(.35+.17*Math.sin(time*.8+phase))*k
      c.fillStyle=phase>3?'#ffe3b6':'#b2e4ed'
      c.fillRect(x,y,.55+k*1.1,.55+k)
    }
    c.globalAlpha=1
  }
}
