import {cmd} from './engine.js'
import {distance,clamp} from './space.js'
const dead=n=>Math.abs(n)<.17?0:Math.sign(n)*(Math.abs(n)-.17)/.83
const down=(pad,n)=>!!(pad?.buttons[n]?.pressed || pad?.buttons[n]?.value>.45)
const at=(pad,n)=>dead(pad?.axes[n]||0)
const controls='button:not(:disabled),a[href],input:not(:disabled),summary'

export class Pilot {
  constructor(game) {
    this.game=game
    this.type=navigator.maxTouchPoints>0?'touch':'mouse'
    this.keys=new Set()
    this.padButtons=[]
    this.navHeld=0
    this.pointer=null
    this.steer=null
    this.padMove=[0,0]
    this.padAim=[0,0]
    this.stick=[0,0]
    this.aim=[0,0,0]
    this.watch()
  }
  typeAs(type) {
    if(this.type===type)return
    this.type=type
    document.body.dataset.input=type
    if(type==='touch' && !this.game.touch) {
      this.game.touch=true
      this.game.resize()
    }
  }
  cancel() {
    this.keys.clear()
    this.pointer=null
    this.steer=null
    this.stick=[0,0]
    this.aim=[0,0,0]
    this.padMove=[0,0]
    this.padAim=[0,0]
    this.brake=false
    this.touchHold=null
    this.bufferedHook=false
    document.getElementById('thumb').style.transform=''
    document.getElementById('winch').classList.remove('down')
    if(this.game.g.w.held>=0) this.game.g.action(cmd.cancel)
  }
  lock(action) {
    const g=this.game.g
    if(this.game.settings.latch) {
      if(action===cmd.throw)return
      action=g.w.held>=0?cmd.throw:cmd.hook
    }
    // A press in the short reel-in interval catches as soon as the line
    // is free. Lifting before then cancels the pending press.
    if(action===cmd.hook && g.w.cooldown>0) {
      if(this.game.settings.latch)this.game.hint('Winch resetting')
      else this.bufferedHook=true
      return
    }
    this.bufferedHook=false
    g.action(action,...this.aim)
  }
  recover() {
    this.game.g.action(cmd.recover)
    this.game.mix.fx('tap',.42)
  }
  viewport(e) { return this.game.view.world(e.clientX,e.clientY) }
  point(e,p) {
    // Measure drag intent in CSS pixels. Ignore sub-threshold finger wobble
    // only after a lock, so free aim keeps its full precision.
    const [mode,x,y]=this.aim
    if (mode===3 && this.game.g.w.held>=0) {
      const moved=Math.hypot(p.x-x,p.y-y)*this.game.view.box.scale
      if(moved<(e.pointerType==='touch'?9:4))return
    }
    this.aim=[1,p.x,p.y]
  }
  press(e) {
    if(!this.game.playing)return
    e.preventDefault()
    this.game.unlock()
    const touch=e.pointerType==='touch'
    this.typeAs(touch?'touch':'mouse')
    const g=this.game.g,w=g.w,p=this.viewport(e)
    const pad=(touch?21:10)/this.game.view.box.scale
    if(e.button===1) {
      this.aim=[0,0,0]
      g.action(cmd.cycle)
      return
    }
    if(e.button===2) {
      g.action(cmd.steer,1,p.x,p.y)
      return
    }
    if(this.pointer)return
    e.currentTarget.setPointerCapture(e.pointerId)
    const near=(b,r)=>b && b.kind && distance(b.p,p)<r+pad
    const goal=w.gate<w.gateCount && near(w.gates[w.gate],w.gates[w.gate].r)
    const blue=(near(w.barge,32)&&w.barge.mode===0) || (w.layout===7 && w.relays===0 && distance(w.bridge,p)<72)
    const drop=w.drops.some(b=>near(b,b.r+4))
    const hit=w.enemies.some(b=>near(b,b.r+3)) || w.fixtures.some(b=>near(b,b.r+3))
    const load=w.wrecks.some(b=>near(b,b.r+5))
    const steering=!(hit||load) && (goal||blue||drop)
    this.point(e,p)
    if(this.game.settings.latch && w.held>=0) {
      this.lock(cmd.hook)
      return
    }
    if(steering || ((goal||blue||drop) && !hit)) {
      g.action(cmd.steer,1,p.x,p.y)
      return
    }
    this.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),hit:!!hit,load:!!load,hooked:false}
    if(hit||load||this.game.settings.latch) {
      if(this.game.settings.latch && !hit && !load) { g.action(cmd.steer,1,p.x,p.y);return }
      this.lock(cmd.hook)
      this.pointer.hooked=true
    }
  }
  move(e) {
    if(!this.game.playing)return
    if(e.buttons===2 && e.pointerType==='mouse') {
      const pos=this.viewport(e)
      if(performance.now()>(this.lastSteer||0)+90) {
        this.lastSteer=performance.now()
        this.game.g.action(cmd.steer,1,pos.x,pos.y)
      }
      return
    }
    const at=this.pointer
    if((at && at.id===e.pointerId) || (this.game.g.w.held>=0 && e.pointerType==='mouse')) {
      const pos=this.viewport(e)
      this.point(e,pos)
      if(at && !at.hooked && Math.hypot(e.clientX-at.x,e.clientY-at.y)>7) {
        this.lock(cmd.hook)
        at.hooked=true
      }
    }
  }
  release(e,canceled=false) {
    if(this.pointer?.id!==e.pointerId)return
    const at=this.pointer
    this.pointer=null
    if(!this.game.playing)return
    if(canceled) {
      this.bufferedHook=false
      if(at.hooked)this.game.g.action(cmd.cancel)
      return
    }
    const pos=this.viewport(e)
    this.point(e,pos)
    if(!at.hooked)this.game.g.action(cmd.steer,1,pos.x,pos.y)
    else this.lock(cmd.throw)
  }
  key(e) {
    const {game}=this
    if(e.altKey || e.ctrlKey || e.metaKey)return
    const key=e.code
    this.typeAs('keys')
    if(!e.repeat) game.unlock()
    if(key==='KeyM') {
      e.preventDefault()
      if(!e.repeat)game.mute()
      return
    }
    if(!game.playing) {
      if(key==='Escape' || key==='Backspace' || (key==='KeyP' && game.screen==='pause')) {
        e.preventDefault()
        if(!e.repeat)game.back()
      } else if(key==='PageUp' || key==='PageDown') {
        const body=this.panel()
        if(!body || document.activeElement?.type==='range')return
        e.preventDefault()
        body.scrollTop+=(key==='PageUp'?-1:1)*body.clientHeight*.78
      } else if(['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(key)) {
        if(document.activeElement?.type==='range' && ['ArrowRight','ArrowLeft'].includes(key))return
        e.preventDefault()
        this.navigate(key.slice(5).toLowerCase())
      } else if(key==='Space' || key==='Enter') {
        e.preventDefault()
        if(!e.repeat)this.activate()
      }
      return
    }
    if(!['Space','KeyW','KeyA','KeyS','KeyD','KeyI','KeyJ','KeyK','KeyL','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Escape','KeyP','KeyQ','KeyE','KeyF','ShiftLeft','ShiftRight','KeyX','Tab','Enter','KeyH'].includes(key))return
    e.preventDefault()
    if(e.repeat)return
    this.keys.add(key)
    if(key==='Escape'||key==='KeyP')game.pause()
    if(key==='KeyH') { game.pause(); game.open('guide') }
    if(key==='Space') {
      if(!this.keys.has('KeyJ')&&!this.keys.has('KeyL')&&!this.keys.has('KeyK')&&!this.keys.has('KeyI'))this.aim=[0,0,0]
      this.lock(cmd.hook)
    }
    if(key==='Tab'||key==='KeyQ') {
      this.aim=[0,0,0]
      game.g.action(cmd.cycle)
    }
    if(key==='KeyX') { this.bufferedHook=false;game.g.action(cmd.cancel) }
    if(key==='KeyE')this.recover()
    if(key==='KeyF'||key==='Enter')game.g.action(cmd.dock)
  }
  tick() {
    const {game}=this
    if(this.pointer && !this.pointer.hooked && performance.now()-this.pointer.t>135) {
      this.lock(cmd.hook)
      this.pointer.hooked=true
    }
    if(this.bufferedHook && game.g.w.cooldown<=0)this.lock(cmd.hook)
    const k=key=>this.keys.has(key)?1:0
    const x=k('KeyD')+k('ArrowRight')-k('KeyA')-k('ArrowLeft')+this.stick[0]+this.padMove[0]
    const y=k('KeyS')+k('ArrowDown')-k('KeyW')-k('ArrowUp')+this.stick[1]+this.padMove[1]
    const a=k('KeyL')-k('KeyJ')+this.padAim[0],b=k('KeyK')-k('KeyI')+this.padAim[1]
    if(Math.hypot(a,b)>.17)this.aim=[2,a,b]
    const pointerAim=this.aim[0]===1 || this.aim[0]===3
    if(pointerAim && game.g.w.held<0 && !this.pointer)this.aim=[0,0,0]
    game.g.tick(x,y,...this.aim,!!(this.brake || k('ShiftLeft') || k('ShiftRight')))
    // Give each deliberate drag a fresh acquisition before holding that lock.
    if(pointerAim && game.g.w.held>=0)this.aim[0]=game.g.w.locked>=0?3:1
  }
  panel() {
    const body=document.querySelector('#screens .console-body')
    if(body && body.scrollHeight>body.clientHeight)return body
    return document.querySelector('#screens .overlay')
  }
  items() {
    return [...document.getElementById('screens').querySelectorAll(controls)].filter(el=>el.getClientRects().length>0)
  }
  focus(el) {
    if(!el)return
    document.querySelector('.pad-focus')?.classList.remove('pad-focus')
    el.focus({preventScroll:true})
    el.classList.add('pad-focus')
    el.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  navigate(direction) {
    const list=this.items()
    if(!list.length)return
    const active=document.activeElement
    if(!list.includes(active)) { this.focus(list[0]);return }
    const horiz=direction==='left'||direction==='right'
    const sign=direction==='left'||direction==='up'?-1:1
    if(horiz && active.type==='range') {
      active.value=clamp(+active.value+sign*5,0,100)
      active.dispatchEvent(new Event('input',{bubbles:true}))
      return
    }
    const pos=el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
    const [x,y]=pos(active)
    let winner,dist=Infinity
    for(const el of list) {
      if(el===active)continue
      const [a,b]=pos(el)
      const delta=(horiz?a-x:b-y)*sign
      const side=Math.abs(horiz?b-y:a-x)
      const d=delta+side*(side>delta?3.3:1.36)
      if(delta>4 && d<dist){dist=d;winner=el}
    }
    this.focus(winner||list[(list.indexOf(active)+sign+list.length)%list.length])
    this.game.mix.fx('tap',.26,1.22)
  }
  activate() {
    const list=this.items()
    const el=list.includes(document.activeElement)?document.activeElement:
      list.find(b=>b.hasAttribute('data-default'))||list[0]
    el?.click()
  }
  poll(time) {
    if(!navigator.getGamepads)return
    let pad
    try{ pad=Array.from(navigator.getGamepads()).find(p=>p?.connected) }catch{return}
    if(!pad) {
      if(this.hadPad && this.type==='pad' && this.game.playing)this.game.pause()
      this.hadPad=false
      this.padButtons=[]
      this.padMove=this.padAim=[0,0]
      this.brake=false
      return
    }
    this.hadPad=true
    const prev=this.padButtons
    const next=Array.from({length:17},(_,i)=>down(pad,i))
    this.padButtons=next
    const pressed=i=>next[i]&&!prev[i]
    const x=at(pad,0),y=at(pad,1)
    const active=next.some((z,i)=>z&&!prev[i]) || Math.hypot(x,y)>.3 || Math.hypot(at(pad,2),at(pad,3))>.28
    if(active) {
      this.typeAs('pad')
      if(!prev.some(Boolean))this.game.unlock()
    }
    if(!this.game.playing) {
      // The handbook and the archive include text between focusable controls.
      // Let the pilot read every line without moving the selection.
      const scroll=at(pad,3)
      if(Math.abs(scroll)>.13) {
        const body=this.panel()
        if(body)body.scrollTop+=scroll*Math.min(42,time-(this.lastPoll||time))*0.58
      }
      this.lastPoll=time
      if(pressed(0)) { this.activate();return }
      if(pressed(1)||pressed(9)) {
        if(pressed(9)&&this.game.screen==='title')this.activate()
        else this.game.back()
        return
      }
      const dir=next[12]||y<-.5?'up':next[13]||y>.5?'down':next[14]||x<-.5?'left':next[15]||x>.5?'right':''
      if(dir && (this.navDir!==dir||time>this.navHeld)) {
        this.navigate(dir)
        this.navHeld=time+(this.navDir===dir?135:315)
      }
      this.navDir=dir
      return
    }
    this.padMove=[x,y]
    this.padAim=[at(pad,2),at(pad,3)]
    this.brake=next[1]||next[6]
    if(pressed(9)||pressed(8)) {this.game.pause();return}
    if(pressed(3)||pressed(4)) { this.aim=[0,0,0];this.game.g.action(cmd.cycle) }
    if(pressed(2))this.recover()
    if(pressed(5))this.game.g.action(cmd.dock)
    if((next[0]||next[7])&&!(prev[0]||prev[7])) {
      this.aim=Math.hypot(...this.padAim)>.2?[2,...this.padAim]:[0,0,0]
      this.lock(cmd.hook)
    }
    if(!(next[0]||next[7])&&(prev[0]||prev[7]) && (this.game.g.w.held>=0||this.bufferedHook))this.lock(cmd.throw)
  }
  watch() {
    const game=this.game, cv=game.view.canvas
    cv.addEventListener('contextmenu',e=>e.preventDefault())
    cv.addEventListener('pointerdown',e=>this.press(e))
    cv.addEventListener('pointermove',e=>this.move(e))
    cv.addEventListener('pointerup',e=>this.release(e))
    cv.addEventListener('pointercancel',e=>this.release(e,true))
    window.addEventListener('keydown',e=>this.key(e))
    window.addEventListener('keyup',e=>{
      const held=this.keys.has(e.code)
      this.keys.delete(e.code)
      if(held && e.code==='Space' && game.playing) {e.preventDefault();this.lock(cmd.throw)}
    })
    const wheel=document.getElementById('wheel')
    const stick=e=>{
      const r=wheel.getBoundingClientRect()
      const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
      const ratio=r.width*.33, f=Math.max(ratio,Math.hypot(x,y))
      this.stick=[x/f,y/f]
      document.getElementById('thumb').style.transform='translate('+x/f*ratio+'px,'+y/f*ratio+'px)'
    }
    wheel.addEventListener('pointerdown',e=>{
      e.preventDefault();this.typeAs('touch');game.unlock()
      this.steer=e.pointerId
      wheel.setPointerCapture(e.pointerId)
      stick(e)
    })
    wheel.addEventListener('pointermove',e=>{ if(this.steer===e.pointerId)stick(e) })
    const button=document.getElementById('winch')
    button.addEventListener('pointerdown',e=>{
      e.preventDefault();this.typeAs('touch');game.unlock()
      this.touchHold=e.pointerId
      button.setPointerCapture(e.pointerId)
      this.center=[e.clientX,e.clientY]
      this.aim=[0,0,0]
      button.classList.add('down')
      this.lock(cmd.hook)
    })
    button.addEventListener('pointermove',e=>{
      if(this.touchHold!==e.pointerId)return
      const x=e.clientX-this.center[0],y=e.clientY-this.center[1]
      this.aim=Math.hypot(x,y)>12?[2,x,y]:[0,0,0]
    })
    for(const event of ['pointerup','pointercancel']) {
      wheel.addEventListener(event,e=>{
        if(this.steer!==e.pointerId)return
        this.steer=null
        this.stick=[0,0]
        document.getElementById('thumb').style.transform=''
      })
      button.addEventListener(event,e=>{
        if(this.touchHold!==e.pointerId)return
        this.touchHold=null
        button.classList.remove('down')
        if(event==='pointercancel'){this.bufferedHook=false;game.g.action(cmd.cancel)}
        else this.lock(cmd.throw)
      })
    }
  }
}
