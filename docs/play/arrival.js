// The last transmission. Use the actual frame, fittings and caravan from
// the finished route. The debrief is interactive throughout the sequence.
import {PI, TAU, stamp, circle, arc, light, line, drawTug, gradient} from './paint.js'
import {clamp} from './space.js'
import {plume} from './effects.js'

const ease=x=>x*x*(3-2*x)
function starburst(c,x,y,r,strength) {
  c.save()
  c.translate(x,y)
  c.globalCompositeOperation='lighter'
  light(c,0,0,r,'#ffa24b',strength*.56)
  light(c,0,0,r*.31,'#ffd293',strength*.9)
  c.scale(1,.054)
  light(c,0,0,r*1.9,'#ff7b3a',strength*.8)
  light(c,0,0,r*1.2,'#ffedb5',strength*.92)
  c.restore()
}

function windows(c,time) {
  c.save()
  c.globalCompositeOperation='lighter'
  for(let side=0;side<6;side++) {
    c.rotate(TAU/6)
    for(let row=0;row<6;row++) {
      const t=clamp((time-.4-(side*6+row)*.13)*2.1,0,1)
      if(t===0) continue
      const y=-8.45+row*3.3
      for(let col=0;col<3;col++) {
        const x=76.2+col*7
        c.globalAlpha=t
        line(c,x,y,x+3.3,y,'#ffe8a6',1.14)
        light(c,x+1.5,y,3.7,'#ff9020',.81)
      }
    }
    c.globalAlpha=1
    const live=clamp((time-1.1-side*.73)*2.2,0,1)
    light(c,77,0,34,'#ff9d47',live*.42)
    arc(c,0,0,64,.14,.89,'#fedca4',live*.92+.01)
  }
  c.restore()
}

export function arrival(c,width,height,view,elapsed,wide) {
  const {stars,giant,moon}=view.sky.art
  const w=view.engine.w
  const t=view.settings.reduce?12:elapsed
  const dawn=ease(clamp(t/6,0,1))
  const sweep=ease(clamp(t/13,0,1))
  const x=width*(wide?.776:.62)
  const y=height*(wide?.42:.44)
  const radius=Math.min(height*(wide?.295:.34),width*(wide?.177:.248))*(.86+.14*sweep)
  const span=Math.max(width,height*.93)
  const rise=height*(wide?.72:.78)
  c.save()
  c.fillStyle='#050b11'
  c.fillRect(0,0,width,height)
  const starsK=Math.max(width/stars.width,height/stars.height)
  c.drawImage(stars,0,0,stars.width*starsK,stars.height*starsK)
  c.globalAlpha=.65
  const lunar=radius*.53
  c.drawImage(moon,x-radius*1.52,y-radius*.85,lunar,lunar)
  c.globalAlpha=.88
  const r=span*1.23
  c.save()
  c.translate(width*.53,rise+r*.91+span*.035)
  c.rotate(.36+sweep*.038)
  c.drawImage(giant,-r,-r,r*2,r*2)
  c.restore()
  c.globalAlpha=1
  c.fillStyle=gradient(c,0,0,0,height,['#040c1699','#0b121a05','#0710191c','#090d13c3'])
  c.fillRect(0,0,width,height)
  const sunX=x-radius*(.96+.38*dawn),sunY=y+radius*(.72-.42*dawn)
  starburst(c,sunX,sunY,radius*1.9,.22+.62*dawn)
  c.save()
  c.translate(x,y)
  c.scale(radius/110,radius/110)
  c.rotate(-.26+t*.013)
  for(let i=0;i<3;i++) {
    const prog=(t*.205+i/3)%1
    c.globalAlpha=(1-prog)**2*.65
    circle(c,0,0,108+prog*114,'','#a7f8eb',.58)
  }
  c.globalAlpha=1
  light(c,0,0,142,'#9ebdb3',.3)
  stamp(c,'ark',0,0)
  windows(c,t)
  light(c,0,0,50,'#a2fffd',.18+.14*dawn)
  c.restore()
  starburst(c,sunX,sunY,radius*1.25,.3+.38*dawn)
  const leader=x+radius*(-1+.93*sweep)
  const lane=y+radius*(1.23-.23*sweep)
  const angle=-.36-.29*sweep
  const scale=radius*(wide?.0071:.0107)
  c.save()
  c.translate(leader,lane)
  c.rotate(angle)
  c.scale(scale,scale)
  for(let i=0;i<w.towCount;i++) {
    const boat=w.fleet[i]
    const side=i%2?1:-1, rank=Math.floor(i/2)
    c.save()
    c.translate(-53-rank*30+Math.sin(i+t*.34)*2,side*(26+rank*5)+Math.sin(t*.44+i)*2)
    c.scale(.61-rank*.026,.61-rank*.026)
    plume(c,-15,5,23,'#59f0ff',t,1)
    plume(c,-15,-5,21,'#59f0ff',t,-1)
    stamp(c,'boat'+boat.kind,0,0)
    c.restore()
  }
  for(const sign of [-1,1]) plume(c,-27,sign*9,36,'#7beeff',t,sign)
  drawTug(c,w.profile.hull,.45+Math.sin(t*.81)*.17,0,w.profile,view.pennant)
  c.restore()
  c.restore()
}
