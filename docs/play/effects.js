import {TAU, light, circle, line, stamp, shape} from './paint.js'
import {random, clamp, heading} from './space.js'

const GOLD='#ffba62', GREEN='#c7ff54', BLUE='#64f5ff', RED='#ff5f47'
export function plume(c, x, y, size, color, time, side=0) {
  const len=size*(1+.13*Math.sin(57*time+x+side)+.066*Math.sin(123*time+side))
  c.save()
  c.translate(x,y)
  c.globalCompositeOperation='lighter'
  light(c,-len*.25,0,6+len*.38,color,.51)
  const g=c.createLinearGradient(-len,0,0,0)
  g.addColorStop(0,color+'00')
  g.addColorStop(.76,color+'a8')
  g.addColorStop(1,'#e6ffff')
  const width = Math.min(3.4,1.4+size*.075)
  shape(c,[0,-width,-len*.5,-width*.47,-len,0,-len*.4,width*.67,0,width],g,'')
  shape(c,[0,-width*.65,-len*.47,0,0,width*.65],'#d5ffff','')
  line(c,0,-width,0,width,'#efffff',.85)
  c.restore()
}

export class Effects {
  constructor() { this.clear() }
  clear() {
    this.parts=[]
    this.bursts=[]
    this.callouts=[]
    this.shake=0
    this.pause=0
    this.hit=0
    this.seed=0
    this.last=new Map()
    this.trails = Array.from({length:7},()=>[])
  }
  blast(p,rad,col,ttl) {
    this.bursts.push({x:p.x,y:p.y,r:rad,col,left:ttl,ttl})
  }
  tag(p,text,col,ttl=1.14) {
    if(!text) return
    this.callouts.push({x:p.x,y:p.y-21,text,col,left:ttl,ttl})
    if(this.callouts.length>5) this.callouts.shift()
  }
  ray(a,b,color,ttl,weight=1) {
    this.bursts.push({x:a.x,y:a.y,u:b.x,v:b.y,col:color,left:ttl,ttl,weight})
  }
  spray(pos, velocity, number, colors, speed=1, plates=0) {
    const rand=random(++this.seed*80701+37)
    for(let i=0;i<number;i++) {
      const theta=rand()*TAU
      const k=(38+rand()**2*428)*speed
      const f=rand()*.35
      const chunk=i<plates
      const ttl=chunk?.9+rand()*.73:.16+rand()**2*.70
      this.parts.push({
        x:pos.x, y:pos.y, vx:Math.cos(theta)*k+velocity.x*f,vy:Math.sin(theta)*k+velocity.y*f,
        color:colors[i%colors.length],left:ttl,ttl,size:.5+rand()*1.67,
        roll:theta,spin:(rand()-.5)*15,chunk
      })
    }
    if(this.parts.length>440) this.parts.splice(0,this.parts.length-440)
  }
  event(evt, w, settings) {
    const p=evt.p, v=evt.v, k=evt.kind, a=evt.amount
    const q=settings.reduce?.22:settings.detail?1:.47
    const size=settings.reduce?0:1
    const r=(num,colors,speed,plates=0)=>this.spray(p,v,Math.ceil(num*q),colors,speed,Math.round(plates*q))
    if(k===1) {
      this.blast(p,34,GREEN,.31)
      this.ray(p,v,GREEN,.11,1.5)
    } else if(k===2) {
      this.blast(p,a>=2?53:31,a>=2?GREEN:GOLD,.26)
      this.shake=Math.max(this.shake,(a>=2?3.6:1.9)*size)
      if(a>=2) {
        this.spray(p,{x:-v.x*.7,y:-v.y*.7},10*q,[GREEN,'#eaffc3'],.46)
        this.tag(p,a===3?'DRIVE CAST':'HOT CAST',GREEN,.67)
      }
    } else if(k===3) {
      r(25,[GOLD,'#ffd8a5','#ef5921','#f0eae0'],.91,3)
      this.blast(p,39,GOLD,.26)
      this.shake=Math.max(this.shake,3.4*size)
      this.pause=Math.max(this.pause,.027*size)
      if(a===.5) this.tag(p,'PLATED',GOLD)
    } else if(k===4 || k===15 || k===22) {
      const big=k===15||a>=3
      const tint=k===22 && a===3?GREEN:GOLD
      r(big?88:56,[tint,'#fff3ca','#a7aba3','#ff5312','#ff843a'],big?1.37:1,10)
      this.blast(p,big?102:72,tint,.46)
      this.blast(p,big?75:43,big?RED:tint,.32)
      this.shake=Math.max(this.shake,(big?8.3:5.9)*size)
      this.pause=Math.max(this.pause,(big?.068:.044)*size)
      if(k===4) this.tag(p,w.streak>1?'×'+w.streak+'  BREAK':a===5?'RELAY OUT':'BREAK',GOLD,.83)
      if(k===22 && a===3) this.tag(p,'POWER ON',GREEN)
      if(k===22 && a===1 && w.chainHits>=2) this.tag(p,'CHAIN ×'+w.chainHits,GOLD,.9)
    } else if(k===5) {
      this.blast(p,17,a===2?BLUE:RED,.2)
    } else if(k===6) {
      r(32,[RED,GOLD,'#eeeece'],.86,4)
      this.hit=.37
      this.shake=8*size
      this.blast(p,50,RED,.37)
      this.tag(p,'−1  HULL',RED)
    } else if(k===7) {
      const col=a===3?BLUE:a===2?GOLD:GREEN
      r(a===2?9:24,[col,'#ffffef'],.45)
      this.blast(p,a===2?22:45,col,.28)
      this.tag(p,['','CORE STORED','+1 ALLOY','PILOT SAFE','+1 HULL'][a],col)
    } else if(k===8) {
      if(a===3) this.ray(p,v,BLUE,.22,2)
      this.blast(p,36,BLUE,.28)
      this.tag(p,a===4?'GROUNDED':'BLOCK',a===4?GREEN:BLUE,.77)
    } else if(k===9 || k===13 || k===24) {
      this.blast(p,96,BLUE,.63)
      this.blast(p,55,GREEN,.47)
      this.tag(p,k===24 ? a===1?'TOW LINKED':'FERRY SAFE':k===13?'STAND DOWN':'GATE '+a+' CLEAR',BLUE)
    } else if(k===12 || k===16) {
      this.blast(p,k===12?24:34,k===12?BLUE:a===0?GOLD:RED,.44)
    } else if(k===14 && a===1) this.tag(p,'CORE DRIFTED',GOLD)
    else if(k===17) {
      this.ray(p,v,'#ff3054',.38,10)
      this.shake=Math.max(this.shake,3*size)
    } else if(k===18) {
      this.blast(p,57,BLUE,.42)
      this.tag(p,'PASSENGER SHIELD',BLUE)
    } else if(k===20) {
      this.ray(p,v,GREEN,.47,2)
      this.tag(v,'PATCH +1',GREEN)
    } else if(k===23) this.tag(p,a?'NEEDS DRIVE CAST':'NEEDS HOT CAST',GREEN)
    else if(k===25) this.blast(p,a,GREEN,.51)
    else if(k===26 && settings.detail && !settings.reduce) {
      this.ray(p,v,a===3?BLUE:GREEN,.28,.86)
    } else if(k===27) this.tag({x:p.x,y:p.y+23},'DRIVE +1 ALLOY',BLUE,.91)
    else if(k===28)r(13,[GOLD,'#ffecc6','#f67527'],.45)
  }
  step(dt,w,settings) {
    this.shake=Math.max(0,this.shake-dt*34)
    this.hit=Math.max(0,this.hit-dt)
    for(const p of this.parts) {
      p.left-=dt
      p.x+=p.vx*dt
      p.y+=p.vy*dt
      p.vx*=1-dt*1.9
      p.vy*=1-dt*1.9
      p.roll+=p.spin*dt
    }
    for(const p of this.bursts) p.left-=dt
    for(const p of this.callouts) {
      p.left-=dt
      if(!settings.reduce) p.y-=dt*28
    }
    this.parts=this.parts.filter(p=>p.left>0)
    this.bursts=this.bursts.filter(p=>p.left>0)
    this.callouts=this.callouts.filter(p=>p.left>0)
    for(let i=0;i<7;i++) {
      const b=w.wrecks[i], trail=this.trails[i]
      if(!b.mode || settings.reduce) { trail.length=0; continue }
      trail.push([b.p.x,b.p.y])
      if(trail.length>(settings.detail?14:8)) trail.shift()
    }
  }
  paint(c, settings) {
    c.save()
    for(const p of this.parts) {
      if(!p.chunk) continue
      c.save()
      c.translate(p.x,p.y)
      c.rotate(p.roll)
      c.globalAlpha=clamp(p.left*2,0,1)
      const z=p.size*2.5
      shape(c,[-z,-z*.67,z*.75,-z*.26,z,z*.74,-z*.65,z*.34],['#fff3ca',p.color,'#494548','#2b282b'],'#110f12',.67)
      c.restore()
    }
    c.globalCompositeOperation='lighter'
    for(const p of this.parts) {
      if(p.chunk) continue
      c.globalAlpha=Math.min(1,p.left*3)
      line(c,p.x,p.y,p.x-p.vx*.025,p.y-p.vy*.025,p.color,p.size)
    }
    for(const b of this.bursts) {
      const a=b.left/b.ttl
      c.globalAlpha=Math.min(1,a*1.7)
      if(b.u!==undefined) {
        line(c,b.x,b.y,b.u,b.v,b.col+'62',b.weight*1.6*a)
        line(c,b.x,b.y,b.u,b.v,b.col,b.weight*.85*a)
        line(c,b.x,b.y,b.u,b.v,'#fffce9',b.weight*.37*a)
      } else {
        const radius=b.r*(settings.reduce?.75:1-a*a)
        if(radius<=0) continue
        circle(c,b.x,b.y,radius,'',b.col+'b3',a*b.r*.055+.7)
        if(a>.32) light(c,b.x,b.y,Math.max(6,radius*1.4),b.col,a*.81)
        if(b.r>=62 && !settings.reduce && a>.57) {
          c.save()
          c.translate(b.x,b.y)
          c.scale(2.6,.21)
          light(c,0,0,b.r,'#ffb459',a*.78)
          c.restore()
        }
      }
    }
    c.restore()
  }
}
