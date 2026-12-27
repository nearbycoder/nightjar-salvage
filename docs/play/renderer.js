import {paintShips,stamp,drawTug,circle,line,arc,light,PI,TAU,shape} from './paint.js'
import {Sky,clamp,heading,distance} from './space.js'
import {Effects,plume} from './effects.js'
import {amber,fire,cyan,green,frost,brackets,label,paintField,paintBoats,paintFoes} from './field.js'

// Reserve reachable control space first. The simulation rotates to portrait
// instead of fitting a tiny widescreen field between two letterboxes.
export function geometry(width,height,touch=false,topInset=0,bottomInset=0) {
  const portrait=height>width*1.04
  const short=height<500
  const narrow=width<690
  const top=topInset+(short?44:portrait?84:narrow?68:72)
  const bottom=bottomInset+(short?46:portrait&&touch?146:portrait?103:touch?76:64)
  const usableW=Math.max(180,width-(portrait?12:short?26:52))
  const usableH=Math.max(150,height-top-bottom)
  const aspect=clamp(usableW/usableH,.49,2.68)
  const area=portrait ? 630000 : short ? 531000 : 681000
  const sw=clamp(Math.round(Math.sqrt(area*aspect)),480,1600)
  const sh=clamp(Math.round(sw/aspect),480,1600)
  const scale=Math.min(usableW/sw,usableH/sh)
  const x=(width-sw*scale)/2,y=top+(usableH-sh*scale)/2
  return {width,height,x,y,sw,sh,scale,portrait,short,top,bottom,narrow}
}

export class Renderer {
  constructor(canvas,engine,landscapes,settings) {
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.engine=engine
    this.settings=settings
    this.sky=new Sky(landscapes)
    this.fx=new Effects()
    this.seq=0
    this.t=0
    this.labels=[]
    paintShips()
  }
  reset() {
    this.fx.clear()
    this.seq=this.engine.w.sequence
    this.updateSky()
  }
  updateSky() {
    if(!this.box) return
    const w=this.engine.w
    this.sky.arrange(this.box.width,this.box.height,w.layout,w.profile.job+(w.profile.contract||0),this.settings.detail)
  }
  size(box,dpr) {
    this.box=box
    const cap=this.settings.detail ? (box.short?1.8:2) : 1
    this.dpr=Math.max(1,Math.min(dpr,cap,Math.sqrt(3300000/(box.width*box.height))))
    this.canvas.width=Math.round(box.width*this.dpr)
    this.canvas.height=Math.round(box.height*this.dpr)
    this.engine.resize(box.sw,box.sh)
    this.fx.clear()
    this.updateSky()
  }
  world(x,y) {
    const box=this.box
    return {x:(x-box.x)/box.scale,y:(y-box.y)/box.scale}
  }
  events(onEvent) {
    const w=this.engine.w
    if(w.sequence<this.seq) this.seq=0
    this.seq=Math.max(this.seq,w.sequence-w.events.length)
    while (this.seq<w.sequence) {
      this.seq++
      const e=w.events[this.seq%w.events.length]
      if(e.id!==this.seq) continue
      this.fx.event(e,w,this.settings)
      onEvent?.(e)
    }
  }
  render(dt) {
    const {c,box,engine,settings,fx}=this
    const {width,height,scale,x,y,sw,sh}=box
    this.t+=dt
    const t=settings.reduce?0:this.t
    const w=engine.w
    fx.step(dt,w,settings)
    const font=clamp((box.narrow?10.5:11.4)/scale,10.8,26)
    this.labels.length=0
    const mark=(mx,my,txt,col)=>{
      const half=font*(txt.length*.309+.53)
      let tx=clamp(mx,half+2,sw-half-2), ty=clamp(my,font,sh-font)
      for(const other of this.labels) {
        if(Math.abs(tx-other.x)<half+other.half && Math.abs(ty-other.y)<font*1.6) {
          ty=other.y>sh-3*font ? other.y-font*1.65 : other.y+font*1.65
        }
      }
      if(ty<0 || ty>sh) return
      this.labels.push({x:tx,y:ty,txt,col,half})
    }
    c.setTransform(this.dpr,0,0,this.dpr,0,0)
    c.lineJoin='round'
    c.lineCap='round'
    this.sky.render(c,width,height,w,t,settings)
    this.guide(c,box)
    c.save()
    const shake=settings.reduce?0:fx.shake*.57
    c.translate(x+Math.sin(this.t*177)*shake,y+Math.cos(this.t*219)*shake)
    c.scale(scale,scale)
    paintField(c,w,t,settings.detail,font,mark)
    paintBoats(c,w,t,mark)
    this.loads(c,w,t,mark)
    paintFoes(c,w,t,mark)
    this.tug(c,w,t)
    this.sight(c,w,t,font,mark)
    fx.paint(c,settings)
    for(const a of this.labels) label(c,a.x,a.y,a.txt,a.col,font)
    for(const a of fx.callouts) {
      c.globalAlpha=Math.min(a.left*4,1)
      const pad=a.text.length*font*.33+2
      label(c,clamp(a.x,pad,sw-pad),clamp(a.y,font,sh-font),a.text,a.col,font*1.02)
    }
    c.globalAlpha=1
    c.restore()
    if(fx.hit>0) {
      const grad=c.createRadialGradient(width*.5,height*.5,0,width*.5,height*.5,Math.max(width,height)*.58)
      grad.addColorStop(.44,'#ff480000')
      grad.addColorStop(1,'#ff3310a0')
      c.globalAlpha=Math.min(.69,fx.hit*2.7)
      c.fillStyle=grad
      c.fillRect(0,0,width,height)
      c.globalAlpha=1
    }
  }
  guide(c,box) {
    const {x,y,sw,sh,scale}=box,W=sw*scale,H=sh*scale
    const d=x<12?0:4
    c.save()
    c.translate(x,y)
    c.strokeStyle='#d7e4d433'
    c.lineWidth=.85
    c.setLineDash([3,11])
    c.strokeRect(-d,-d,W+d*2,H+d*2)
    c.setLineDash([])
    for(const edge of [0,1]) {
      for(let k=1;k<24;k++) {
        const px=W*k/24
        const u=k%6===0?9:k%2===0?5:2
        line(c,px,edge*H,px,edge*H+(edge?1:-1)*u,'#b7d2c17a',1)
      }
      for(let k=1;k<12;k++) {
        const py=H*k/12
        line(c,edge*W,py,edge*W+(edge?1:-1)*(k%3?3:6),py,'#b1c9c266',1)
      }
      for(const second of [0,1]) {
        const a=edge*W,b=second*H
        line(c,a,b,a+(edge?-1:1)*16,b,'#deb48aa3',1.4)
        line(c,a,b,a,b+(second?-1:1)*16,'#deb48aa3',1.4)
      }
    }
    c.restore()
  }
  loads(c,w,t,mark) {
    const fx=this.fx
    for(let i=0;i<w.wrecks.length;i++) {
      const b=w.wrecks[i]
      if(!b.kind) continue
      const {x,y}=b.p
      if(b.mode) {
        const trail=fx.trails[i]
        const col=b.heat>=2 || (b.mode===1 && w.hot)? green : b.mode===1?'#9dce60':amber
        c.save()
        c.globalCompositeOperation='lighter'
        for(let j=1;j<trail.length;j++) {
          const k=j/trail.length
          c.globalAlpha=.57*k
          line(c,...trail[j-1],...trail[j],col,k*(b.mode===1?5:12))
        }
        c.globalAlpha=1
        light(c,x,y,b.heat>=2?49:35,col,.44)
        c.restore()
      }
      if(b.mode===0) {
        arc(c,x,y,25,t*.35+i*.73,t*.35+i*.73+1.25,'#ffc17a9e',1.48)
        arc(c,x,y,25,t*.35+i*.73+PI,t*.35+i*.73+PI+1.25,'#ffc17a9e',1.48)
      }
      stamp(c,'wreck'+b.kind,x,y,b.a,b.mode?1.14:.99)
      if(b.mode===1) {
        const sx=w.tug.p.x+w.tug.axis.x*24, sy=w.tug.p.y+w.tug.axis.y*24
        const dx=x-sx,dy=y-sy,length=Math.max(1,Math.hypot(dx,dy))
        const endX=x-dx/length*12,endY=y-dy/length*12
        line(c,sx,sy,endX,endY,'#122816',6.2)
        line(c,sx,sy,endX,endY,w.hot?'#86ff37':'#9dcc2e',3.7)
        line(c,sx,sy,endX,endY,'#efff9d',1.2)
        c.save()
        c.setLineDash([3,9])
        c.lineDashOffset=t*55
        line(c,sx,sy,endX,endY,'#b3fe1d',2.6)
        c.restore()
        if(w.profile.wire>0 && !w.wireTime) {
          const f=(t*1.5)%1
          light(c,sx+f*(endX-sx),sy+f*(endY-sy),9,cyan,.93)
        }
        circle(c,endX,endY,4,'#1a2824',green,1.8)
        arc(c,x,y,31,-PI/2,-PI/2+w.power*TAU,w.hot?green:frost,2.3)
      }
      if(w.profile.job===1 && !w.profile.contract && !w.throws && i===0 && w.held<0 && !w.profile.clears) {
        brackets(c,x,y,28,amber,1.7)
        const trigger=this.inputMode==='keys'?'SPACE':this.inputMode==='pad'?'RT':''
        const how=trigger?(this.settings.latch?'TAP ':'HOLD ')+trigger:this.settings.latch?'TAP WRECK':'DRAG WRECK'
        mark(x,y+(this.box.portrait?-47:45),how,amber)
      }
    }
  }
  tug(c,w,t) {
    if(w.phase===5) return
    const b=w.tug, {x,y}=b.p, a=heading(b.axis)
    c.save()
    c.translate(x,y)
    c.rotate(a)
    if(w.invuln>0) {
      const col=w.hits>0?'#ffac61':cyan
      circle(c,0,0,42,col+'0d',col+'64',1.3)
      arc(c,0,0,42.5,PI*.5,PI*.5+TAU*clamp(w.invuln/1.5,0,1),col,2.1)
    }
    if(this.settings.detail) {
      c.save()
      c.scale(1.34,.95)
      light(c,-3,4,39,'#05090d',.94)
      c.restore()
    }
    const speed=Math.hypot(b.v.x,b.v.y)
    const len=12+w.thrust*27+Math.min(11,speed*.034)
    for(const s of [-1,1]) {
      plume(c,-27,s*9,len,cyan,t,s)
      if(w.profile.hull===2)plume(c,-30,s*22,len*.68,amber,t,s*2)
    }
    if(w.profile.motor)plume(c,-33,0,len*(.6+w.profile.motor*.18),cyan,t,0)
    drawTug(c,w.profile.hull,w.held>=0 ? -.41+Math.sin(t*6)*.16 : .45+Math.sin(t*2.5)*.18,Math.sin(t*3)*.03,w.profile,this.pennant)
    if(w.held>=0) light(c,23,0,15,green,.52)
    if(w.tug.flash>0) light(c,0,0,42,'#ffa376',w.tug.flash*3)
    c.restore()
    const selected=w.profile.job===1 && !w.throws && w.held<0 && !w.profile.clears
    const gap=w.cooldown>0 ? 1-w.cooldown/.38 : 1
    const r=selected?42:38
    if(selected || w.cooldown>0) arc(c,x,y,r,-PI*.3,PI*(-.3+gap*1.6),w.cooldown>0?amber:cyan,1.64)
    if(w.held>=0) {
      const heat=clamp((w.lean+.2)/1.2,0,1)
      arc(c,x,y,42,PI*.28,PI*.72,'#000b11',5)
      arc(c,x,y,42,PI*.28,PI*(.28+.44*heat),w.hot?green:'#ffe099',3)
    }
    if(selected && this.box.width>620) label(c,x,y-55,'YOU',cyan,12)
  }
  sight(c,w,t,font,mark) {
    const held=w.held>=0
    const locked=w.locked>=0
    const b=locked?(w.locked<14?w.enemies[w.locked]:w.fixtures[w.locked-14]):null
    const col=w.hot?green:w.locked>=14?amber:fire
    if(locked && b?.kind && (held || w.phase===1)) {
      const r=b.r+(held?16:12)
      brackets(c,b.p.x,b.p.y,r,col,held?2.35:1.4,held?.38:.24)
      if(held && distance(b.p,w.target)>9) {
        line(c,b.p.x,b.p.y,w.target.x,w.target.y,col+'93',1.2)
        circle(c,w.target.x,w.target.y,9,'',col,1.3)
      }
      if(!held && !w.throws && w.profile.job===1 && !w.profile.clears) mark(b.p.x,b.p.y-r-13,'CUTTER',fire)
    }
    if(!held) return
    const rock=w.wrecks[w.held]
    const target=w.target
    const path=this.engine.path, steps=this.engine.predict()
    const tone=w.hot?green:'#fff5d6'
    let px=rock.p.x, py=rock.p.y
    for(let i=0;i<steps;i++) {
      const x=path[2*i],y=path[2*i+1]
      c.globalAlpha=Math.max(.18,1-i/42)
      line(c,px,py,x,y,tone+'56',w.hot?3.6:1.5)
      circle(c,x,y,w.hot?3.2:2.45,tone,'#000a0c',.8)
      px=x; py=y
      if(locked && Math.hypot(x-target.x,y-target.y)<26) break
    }
    c.globalAlpha=1
    if(!locked) {
      if(w.profile.job===1 && !w.throws && !w.profile.clears) {
        const cutter=w.enemies.find(e=>e.kind)
        if(cutter)mark(cutter.p.x,cutter.p.y-46,'AIM HERE',fire)
      }
      const {x,y}=target
      circle(c,x,y,12,'',frost,1.25)
      line(c,x-16,y,x+16,y,frost,1)
      line(c,x,y-16,x,y+16,frost,1)
    }
    const r=rock.p
    if(w.hot) {
      circle(c,r.x,r.y,34+2*Math.sin(t*11),'',green,2)
      if(w.boost) {
        const a=heading(w.aim)
        for(let i=0;i<3;i++) arc(c,r.x,r.y,38+i*5,a-.47,a+.47,cyan,2.4)
      }
      mark(r.x,r.y-46,w.boost?'DRIVE':this.settings.latch?'TAP NOW':'RELEASE',green)
    } else if(!w.throws && !w.profile.clears && w.profile.job===1) mark(r.x,r.y-44,'SWING',frost)
  }
}
