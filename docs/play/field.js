import {PI,TAU,stamp,circle,line,light,arc,shape} from './paint.js'
import {heading,distance,clamp} from './space.js'
import {plume} from './effects.js'

export const amber='#ffac5d', green='#c9ff4e', cyan='#74ebff', fire='#ff5949', frost='#fff6dd'
const charcoal='#08131b'
export function brackets(c,x,y,r,col,weight=1.5,reach=.28) {
  c.lineWidth=weight
  c.strokeStyle=col
  c.beginPath()
  for(const i of [-1,1]) for(const j of [-1,1]) {
    c.moveTo(x+i*r*(1-reach),y+j*r)
    c.lineTo(x+i*r,y+j*r)
    c.lineTo(x+i*r,y+j*r*(1-reach))
  }
  c.stroke()
}

export function label(c,x,y,text,col,px=12,bg='#08111bd9') {
  c.save()
  c.translate(Math.round(x),Math.round(y))
  c.font='500 '+px+'px "Plex Mono", monospace'
  c.textAlign='center'
  c.textBaseline='middle'
  if(bg) {
    const length=Math.ceil(c.measureText(text).width)+px*.82
    c.fillStyle=bg
    c.fillRect(-length*.5,-px*.72,length,px*1.44)
  }
  c.fillStyle=col
  c.fillText(text,0,.2)
  c.restore()
}

function goalLine(c,p,q,col,pressure=1) {
  const beam=c.createLinearGradient(p.x,p.y,q.x,q.y)
  beam.addColorStop(0,col+'ff')
  beam.addColorStop(1,col+'20')
  c.setLineDash([9,5])
  line(c,p.x,p.y,q.x,q.y,beam,pressure)
  c.setLineDash([])
}

function danger(c,b,t) {
  if(b.mode!==1 || b.kind===0) return
  const range=b.kind===2?422:b.kind===4?1700:586
  const beam=b.kind===4
  const wind=clamp(1-b.time/(beam?1.35:1),0,1)
  c.save()
  c.translate(b.p.x,b.p.y)
  c.rotate(heading(b.axis))
  const dirs=b.kind===3 || b.kind===6 ? [-.255,0,.255] : [0]
  for(const a of dirs) {
    c.save()
    c.rotate(a)
    const width=beam?16:b.kind===2?25:6
    const grad=c.createLinearGradient(0,0,range,0)
    grad.addColorStop(0,'#ff302a4f')
    grad.addColorStop(1,beam?'#ff274426':'#ff291100')
    c.fillStyle=grad
    c.fillRect(15,-width*.5,range,width)
    c.setLineDash([4,6])
    c.lineDashOffset=-t*48
    line(c,22,0,range,0,'#ff7058ce',1.35)
    c.restore()
  }
  arc(c,0,0,b.r+10,-PI/2,-PI/2+TAU*wind,'#ff523e',3)
  light(c,b.r,0,9+wind*16,'#ff3636',.6+wind*.3)
  c.restore()
}

function well(c,b,t) {
  const x=b.p.x,y=b.p.y
  c.save()
  c.translate(x,y)
  for(let i=0;i<4;i++) {
    c.rotate(i*1.4+t*.21)
    const r=48+i*21
    arc(c,0,0,r,0,3.6,'#a1b8ef3c',.93)
    arc(c,0,0,r,0,.34,'#8fc3ff99',1.42)
  }
  light(c,0,0,65,'#98baff',.36)
  circle(c,0,0,33,'#080e1fe8','#81b2f0',1.8)
  for(let i=0;i<3;i++) {
    c.rotate(TAU/3)
    arc(c,0,0,25,0,1.82,'#6286b2',5)
    arc(c,0,0,25,.15,1.24,'#cbdbf1',2)
    shape(c,[16,-4,28,-2,32,2,25,7,17,5],['#aab6cc','#3b4967','#0c1528'])
  }
  circle(c,0,0,11,'#050818','#78baff',1.4)
  arc(c,0,0,8,t*2,t*2+PI,'#9abbff',1.8)
  c.restore()
}

export function paintField(c,w,t,detail,font,mark) {
  for(const b of w.wells) if(b.kind) well(c,b,t)
  if(w.layout===7) {
    const {x,y}=w.bridge
    const open=!w.relays
    c.save()
    c.translate(x,y)
    light(c,0,0,181,open?'#47d8d9':'#6389b9',.36)
    stamp(c,'ark',0,0,t*.027,1.01)
    circle(c,0,0,90,open?'#71ffba18':'#6da6ff0a',open?green:'#8dcaffad',2)
    c.setLineDash([10,7])
    circle(c,0,0,116,'',open?cyan:'#8dcaff55',1.7)
    c.setLineDash([])
    if(!open) {
      for(const b of w.enemies) if(b.kind===5) {
        const p=b.p
        line(c,0,0,p.x-x,p.y-y,'#fdbb634d',1.6)
      }
    } else {
      arc(c,0,0,69,-PI/2,TAU*w.upload-PI/2,green,5)
      light(c,0,0,60,'#8dffbd',.43)
    }
    c.restore()
    if(open && w.barge.mode===2) mark(x,y+48, w.upload>0?'UPLINK '+Math.floor(w.upload*100)+'%':'BRIDGE',green)
  }
  const pulse=w.pulse
  if(pulse.kind) {
    const {x,y}=pulse.p
    if(pulse.mode===1) {
      const isSafe=w.held>=0 || pulse.hp===0
      const col=isSafe?cyan:fire
      circle(c,x,y,pulse.r,'',col+'29',15)
      circle(c,x,y,pulse.r,'',col,2.2)
      circle(c,x,y,Math.max(0,pulse.r-11),'',col+'99',.9)
    } else if(pulse.time<1.8) {
      arc(c,x,y,w.layout===7?121:45,-PI/2,-PI/2+TAU*(1-pulse.time/1.8),fire,3.2)
      mark(x,y-57,'WAVE '+pulse.time.toFixed(1),fire)
    }
  }
  for(let i=0;i<w.gateCount;i++) {
    const gate=w.gates[i], {x,y}=gate.p
    const open=w.layout!==6||w.profile.contract>0||i<w.wave
    const live=i===w.gate && open
    const done=i<w.gate
    const r=gate.r+4+w.profile.bridle*6
    const col=done?'#91d5b560':live?cyan:'#8cb0c177'
    if(live) light(c,x,y,r*1.3,'#4ffaff',.24)
    c.save()
    c.setLineDash([4,6])
    circle(c,x,y,r,'',col,1)
    c.restore()
    for(let n=0;n<4;n++) {
      const a=n*PI*.5
      arc(c,x,y,r+2,a-.34,a+.34,col,live?3:1.8)
    }
    if(live && w.gateCharge>0) arc(c,x,y,r-4,-PI/2,-PI/2+w.gateCharge*TAU,green,3)
    if(!done) label(c,x,y,live?'GATE 0'+(i+1):open?'0'+(i+1):'LOCK',col,font,live?'#07121ab0':'')
  }
  // Fuse cables only connect kegs inside the actual blast radius.
  for(let i=0;i<w.fixtures.length;i++) {
    const b=w.fixtures[i]
    if(!b.kind || b.kind>2) continue
    for(let j=0;j<i;j++) {
      const f=w.fixtures[j]
      if(f.kind && f.kind<3 && distance(b.p,f.p)<146+w.profile.nova*9) {
        line(c,b.p.x,b.p.y,f.p.x,f.p.y,'#e8bf6773',1.22)
      }
    }
  }
  for(let i=0;i<w.fixtures.length;i++) {
    const b=w.fixtures[i]
    if(!b.kind) continue
    const {x,y}=b.p
    if(b.kind===4) {
      c.save()
      c.translate(x,y)
      c.rotate(b.a)
      if(b.mode) {
        line(c,-205,0,205,0,'#ff362442',14)
        line(c,-205,0,205,0,'#ff003e',5)
        line(c,-205,0,205,0,'#ffdec7',1.56)
        for(const n of [-205,205]) light(c,n,0,13,'#ff3516',.83)
      } else {
        c.setLineDash([7,5])
        line(c,-205,0,205,0,'#ff765aa8',1.8)
        c.setLineDash([])
      }
      c.restore()
    }
    const col=b.kind===3?green:b.kind===4?fire:b.kind===5?cyan:amber
    if(b.kind!==1) circle(c,x,y,29+Math.sin(t*3+i)*1.4,'',col+'8c',1.3)
    if(b.kind===1 && b.heat>0) light(c,x,y,43,'#ff7002',.85)
    stamp(c,'fixture'+b.kind,x,y,b.kind===4?b.a:0)
    if(b.kind===3) {
      light(c,x,y,22,green,.26)
      if(!w.left || b.flash>0) mark(x,y+38,'HOT CAST',green)
    }
    if(b.kind===2 && w.profile.job<=3) mark(x,y+33,'CLAMP',amber)
    if(b.kind===5) {
      const glow=w.boost&&w.locked===i+14
      circle(c,x,y,36,'',glow?green:'#67e7ff9a',glow?3:1)
      mark(x,y+51,glow?'DRIVE!':'GOVERNOR',glow?green:cyan)
    }
  }
  for(const b of w.enemies) danger(c,b,t)
  if(w.auto>0) {
    const p=w.course
    goalLine(c,w.tug.p,p,cyan,1.5)
    circle(c,p.x,p.y,8,'',cyan,1.8)
    circle(c,p.x,p.y,2,cyan)
  }
}

export function paintBoats(c,w,t,mark) {
  for(let i=w.towCount-1;i>=0;i--) {
    const b=w.fleet[i]
    const {x,y}=b.p
    const s=b.kind===5?.70:.84
    c.save()
    c.translate(x,y)
    c.rotate(heading(b.axis))
    c.scale(s,s)
    for(const side of [-1,1]) plume(c,-16,side*6,Math.min(24,7+Math.hypot(b.v.x,b.v.y)*.048),cyan,t,side)
    stamp(c,'boat'+b.kind,0,0)
    if(b.flash>0) light(c,0,0,24,green,b.flash*2)
    c.restore()
    if(b.kind===3 && b.time===0) arc(c,x,y,17,t*1.7,t*1.7+3.3,cyan,1.4)
    if(b.mode===1) circle(c,x,y,17,'',green+'8f',1)
  }
  if(w.barge.kind) {
    const b=w.barge, {x,y}=b.p
    if(b.mode===1) {
      line(c,x,y,w.tug.p.x,w.tug.p.y,'#06141a',4.1)
      line(c,x,y,w.tug.p.x,w.tug.p.y,cyan,1.8)
      c.save()
      c.setLineDash([3,13])
      c.lineDashOffset=-t*22
      line(c,x,y,w.tug.p.x,w.tug.p.y,frost,3)
      c.restore()
    }
    stamp(c,'boat6',x,y,heading(b.axis),1.56)
    if(b.flash>0) light(c,x,y,42,cyan,.6)
    if(b.mode===0) {
      brackets(c,x,y,33+Math.sin(t*4)*2,cyan,2.5)
      mark(x,y+41,w.layout===7?'TOW MARA':'LINK TOW',cyan)
    }
    if(b.mode===2) circle(c,x,y,31,'',green+'93',1)
  }
  for(const b of w.drops) {
    if(!b.kind) continue
    const {x,y}=b.p
    const locked=b.kind===3 && w.profile.job===3 && !w.profile.contract && w.seals>0
    if (b.kind===2) {
      light(c,x,y,16,amber,.35)
      shape(c,[x-7,y,x-2,y-6,x+6,y-4,x+5,y+4,x-2,y+6],['#fff9df','#eea84f','#a34b11'])
      line(c,x-3,y+2,x+3,y-1,'#684326',1.4)
      continue
    }
    const col=b.kind===3?cyan:green
    light(c,x,y,38,col,.31)
    if(b.kind===3) {
      stamp(c,'boat5',x,y,.4*Math.sin(t*.9),.98)
      brackets(c,x,y,23+Math.sin(t*3.7)*2,locked?amber:cyan,2.2)
      mark(x,y+32,locked?'LOCKED':'PILOT',locked?amber:cyan)
    } else {
      const r=18+Math.sin(t*4)
      c.save()
      c.translate(x,y)
      c.rotate(PI*.25)
      c.fillStyle='#132619'
      c.strokeStyle=col
      c.lineWidth=2
      c.fillRect(-12,-12,24,24)
      c.strokeRect(-12,-12,24,24)
      c.restore()
      if(b.kind===4) {
        line(c,x-7,y,x+7,y,green,3)
        line(c,x,y-7,x,y+7,green,3)
      } else {
        brackets(c,x,y,r+3,col,1.7)
        for(let i=-1;i<=1;i++) line(c,x+i*4,y-6,x+i*4,y+6,col,2.5)
        mark(x,y+32,'CORE '+Math.ceil(b.time)+'s',b.time<5?amber:green)
      }
    }
  }
}

export function paintFoes(c,w,t,mark) {
  for (const b of w.enemies) {
    if(!b.kind) continue
    const {x,y}=b.p
    const a=heading(b.axis)
    c.save()
    c.translate(x,y)
    c.rotate(a)
    if(b.kind!==4 && b.kind!==5) {
      const length=b.mode===2?43:b.mode===1?4:10
      for(const i of [-1,1]) plume(c,-18,i*8,length,'#ef563a',t,i)
    }
    stamp(c,'foe'+b.kind,0,0,b.kind===5?t*.22:0,1)
    c.globalCompositeOperation='lighter'
    light(c,b.kind===5||b.kind===4?0:7,0,b.mode===1?22:12,'#fc211f',b.mode===1?.86:.54)
    if(b.flash>0) light(c,0,0,b.r*1.57,'#fff2d7',b.flash*5.4)
    c.restore()
    if(b.kind>=3) {
      const max=b.kind===5?4:b.kind===6?3:2
      for (let j=0;j<max;j++) {
        const sx=x-(max*9)/2+j*9
        line(c,sx,y-b.r-11,sx+6,y-b.r-11,'#140f10',5)
        line(c,sx,y-b.r-11,sx+6,y-b.r-11,b.hp>j?fire:'#664445',2.6)
      }
    }
    if(b.kind===5) {
      brackets(c,x,y,35,fire+'ae',1.5)
      mark(x,y+42,'RELAY',fire)
    }
  }
  for (const b of w.shots) {
    if(!b.kind) continue
    const {x,y}=b.p
    const color=b.kind===1?'#ff3926':cyan
    const a=heading(b.v), dx=Math.cos(a), dy=Math.sin(a)
    c.save()
    c.globalCompositeOperation='lighter'
    light(c,x,y,18,color,.69)
    line(c,x-dx*21,y-dy*21,x,y,color+'7d',5)
    line(c,x-dx*12,y-dy*12,x,y,color,4.3)
    circle(c,x,y,5,color)
    circle(c,x,y,2.65,'#fff4be')
    c.restore()
  }
}
