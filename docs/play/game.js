import {Engine,cmd} from './engine.js'
import {landscapes} from './space.js'
import {Renderer,geometry} from './renderer.js'
import {Pilot} from './input.js'
import {arrival} from './arrival.js'
import {Mixer} from './sound.js'
import {menu,paintCards} from './menus.js'
import {icon} from '../icons.js'
import {jobs,currentName,frames,pad,scoreText,order,rescue,directive,modifiers} from './story.js'

const $=id=>document.getElementById(id)
const storageKey='nearbycoder.nightjar-salvage.v1'
const screens={3:'part',4:'dock',5:'lost',6:'ending'}
const defaults=()=>({
  volume:85, music:70, effects:80, voice:100, assist:1,
  mute:false, captions:true, reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,
  latch:false, detail:!(navigator.hardwareConcurrency>0 && navigator.hardwareConcurrency<=3)
})
function text(id,value) {
  const el=$(id)
  if(el.textContent!==String(value))el.textContent=value
}
function settingsFrom(raw) {
  const settings=defaults()
  if(raw)for(const [key,value] of Object.entries(settings)) {
    const candidate=raw[key]
    if(typeof value==='boolean' && typeof candidate==='boolean')settings[key]=candidate
    if(typeof value==='number' && Number.isInteger(candidate) && candidate>=0 && candidate<=(key==='assist'?2:100))settings[key]=candidate
  }
  return settings
}

class Flight {
  constructor(engine,art) {
    this.g=engine
    this.hasSave=false
    this.canSave=true
    this.heard=new Set()
    this.scene=[]
    this.screen='title'
    this.playing=false
    this.touch=navigator.maxTouchPoints>0
    const box=this.measure()
    this.g.start(box.sw,box.sh)
    const saved=this.readCheckpoint()
    this.settings=settingsFrom(saved?.settings)
    this.g.aid(this.settings.assist)
    if(this.g.w.held>=0)this.g.action(cmd.cancel)
    this.view=new Renderer($('field'),engine,art,this.settings)
    try { this.view.pennant=localStorage.getItem('nearbycoder.nightjar-salvage.manifest.v1')==='lifeboat-9' } catch {}
    this.mix=new Mixer(this.settings,data=>this.caption(data))
    this.pilot=new Pilot(this)
    if(Array.isArray(saved?.heard))this.heard=new Set(saved.heard.filter(key=>typeof key==='string'))
    this.resize()
    this.bind()
    this.paint()
    this.accumulator=0
    this.last=performance.now()
    this.lastSave=0
    this.step=this.step.bind(this)
    requestAnimationFrame(this.step)
  }
  measure() {
    const safe=getComputedStyle($('safe'))
    return geometry($('game').clientWidth,$('game').clientHeight,this.touch,parseFloat(safe.paddingTop)||0,parseFloat(safe.paddingBottom)||0)
  }
  resize() {
    document.body.classList.toggle('touch',this.touch)
    document.body.classList.toggle('reduced',this.settings.reduce)
    this.view.size(this.measure(),devicePixelRatio||1)
    this.view.render(0)
    this.showDawn()
  }
  readCheckpoint() {
    try {
      localStorage.setItem(storageKey+'.check','1')
      localStorage.removeItem(storageKey+'.check')
    } catch { this.canSave=false }
    // A full disk may still allow reads. A damaged checkpoint must not
    // disable saving or overwrite the last usable one on the next save.
    for(const key of [storageKey,storageKey+'.previous']) {
      let raw
      try { raw=localStorage.getItem(key) } catch { return }
      if(raw===null)continue
      try {
        const data=JSON.parse(raw)
        if(data?.save===null && data.settings)return data
        if(this.g.restore(data?.save)) {
          this.hasSave=true
          this.lastGood=raw
          this.saveNotice=key===storageKey?'':'Recovered checkpoint'
          return data
        }
      } catch { /* Try the last known good checkpoint. */ }
      this.saveNotice='Unreadable save'
    }
  }
  save() {
    if(!this.canSave)return
    try {
      const data={settings:this.settings,heard:[...this.heard],save:this.hasSave?this.g.snapshot():null}
      const raw=JSON.stringify(data)
      if(raw===this.lastGood)return
      localStorage.setItem(storageKey,raw)
      if(this.lastGood) {
        try { localStorage.setItem(storageKey+'.previous',this.lastGood) } catch {}
      }
      this.lastGood=this.hasSave?raw:null
      this.saveNotice=''
    } catch {
      this.canSave=false
      this.hint('Storage blocked. Keep this tab open to retain progress.')
    }
  }
  hideHint() {
    clearTimeout(this.timeout)
    $('hint').hidden=true
  }
  hint(msg) {
    text('hint',msg)
    $('hint').hidden=false
    clearTimeout(this.timeout)
    this.timeout=setTimeout(()=>$('hint').hidden=true,2400)
  }
  caption(data) {
    this.call=data
    if(data)this.heard.add(data.key)
    const visible=data && this.settings.captions
    $('transmission').hidden=!visible
    document.body.classList.toggle('talking',!!visible)
    if(visible) {
      $('voice').innerHTML=icon('radio')+data.speaker
      text('words',data.text)
    }
  }
  unlock() {
    this.mix.unlock()
    if(!this.mix.track) this.mix.music(this.playing?'score':'harbor')
  }
  bind() {
    $('pause').innerHTML=icon('pause')
    $('nextTarget').innerHTML=icon('target')
    $('winchIcon').innerHTML=icon('winch')
    $('dock').innerHTML=icon('check')+' Bank'
    $('game').addEventListener('click',e=>{
      const el=e.target.closest('[data-act]')
      if(!el || el.disabled)return
      this.unlock()
      this.handle(el.dataset.act)
    })
    $('screens').addEventListener('input',e=>{
      const key=e.target.dataset.range
      if(key) {
        this.settings[key]=+e.target.value
        e.target.nextElementSibling.value=e.target.value+'%'
        this.mix.levels()
        this.save()
      }
    })
    window.addEventListener('pointerdown',()=>document.querySelector('.pad-focus')?.classList.remove('pad-focus'))
    window.addEventListener('resize',()=>this.resize())
    window.addEventListener('blur',()=>this.away(true))
    window.addEventListener('focus',()=>this.away(false))
    document.addEventListener('visibilitychange',()=>this.away(document.hidden))
    window.addEventListener('pagehide',()=>this.save())
  }
  away(hidden) {
    if(hidden) {
      this.pause()
      this.save()
    }
    this.mix.suspend(hidden)
    this.last=performance.now()
  }
  mute() {
    this.settings.mute=!this.settings.mute
    this.mix.levels()
    this.save()
    if(!this.playing) this.paint(this.screen==='title'?'mute':'toggle-mute')
    else this.muteIcon()
  }
  muteIcon() {
    $('soundToggle').innerHTML=icon(this.settings.mute?'mute':'sound')
    $('soundToggle').setAttribute('aria-label',this.settings.mute?'Unmute audio':'Mute audio')
  }
  pause() {
    if(!this.playing)return
    this.stop('pause')
  }
  stop(screen) {
    this.playing=false
    this.hideHint()
    this.pilot.cancel()
    this.mix.inFlight=false
    this.mix.fly(0,false)
    this.mix.cancel()
    this.mix.music('harbor')
    this.screen=screen
    this.scene=[]
    this.save()
    this.paint()
    if(screen==='part' && this.g.w.profile.job===1 && !this.heard.has('send'))this.mix.say('send')
    if(screen==='ending') {
      this.dawnClock=0
      this.mix.say('morning',true)
      this.mix.say('awake',true)
      this.mix.say('sunrise',true)
    }
  }
  launch(fresh) {
    const w=this.g.w
    if(screens[w.phase]) { this.stop(screens[w.phase]); return }
    this.hasSave=true
    this.hideHint()
    this.screen=''
    this.arrivalLayer=null
    document.body.dataset.screen='flight'
    this.scene=[]
    this.playing=true
    this.pilot.cancel()
    this.mix.cancel(fresh)
    this.mix.inFlight=true
    this.mix.music(w.layout>=6?'wake':'score')
    this.g.aid(this.settings.assist)
    this.view.reset()
    $('screens').hidden=true
    $('screens').replaceChildren()
    $('hud').hidden=false
    this.muteIcon()
    this.last=performance.now()
    this.accumulator=0
    this.hud()
    this.save()
    if(fresh || w.time<.1) {
      const call=w.profile.contract?'stars':jobs[w.profile.job][4]
      this.mix.say(call)
    }
    if(!this.canSave)this.hint('Storage unavailable. Progress stays in this tab.')
  }
  paint(keep) {
    const layer=$('screens')
    const pos=this.pilot.panel()?.scrollTop||0
    $('hud').hidden=true
    layer.hidden=false
    layer.innerHTML=menu(this)
    paintCards(this.g.w.profile,this.view.pennant)
    if(keep && this.pilot.panel())this.pilot.panel().scrollTop=pos
    const focus=keep && layer.querySelector('[data-act="'+keep+'"]:not(:disabled)') || layer.querySelector('[data-default]') || layer.querySelector('button')
    if(focus) {
      focus.focus({preventScroll:true})
      if(this.pilot.type==='pad')this.pilot.focus(focus)
    }
    document.body.dataset.screen=this.screen
    if(this.screen==='ending') {
      this.arrivalLayer=$('arrival')
      this.arrivalFrame=0
      this.showDawn()
    } else this.arrivalLayer=null
  }
  showDawn() {
    const cv=this.arrivalLayer
    if(!cv)return
    const width=cv.clientWidth,height=cv.clientHeight,k=Math.min(this.view.dpr,1.6)
    if(!width||!height)return
    if(cv.width!==Math.round(width*k)||cv.height!==Math.round(height*k)) {
      cv.width=Math.round(width*k)
      cv.height=Math.round(height*k)
    }
    const c=cv.getContext('2d',{alpha:false})
    c.setTransform(k,0,0,k,0,0)
    arrival(c,width,height,this.view,this.dawnClock||0,width>=1000&&height>=560)
  }
  open(name) {
    this.scene.push(this.screen)
    this.screen=name
    this.guideTab=0
    this.yardTab=0
    this.logTab=0
    this.device=0
    this.paint()
  }
  back() {
    this.mix.fx('back',.51)
    if(this.screen==='pause') {this.launch(false);return}
    if(this.scene.length) {
      const old=this.screen
      if(old==='log')this.mix.cancel()
      this.screen=this.scene.pop()
      this.paint(old)
    } else if(this.screen==='dock'||this.screen==='lost'||this.screen==='ending'||this.screen==='part')this.stop('title')
  }
  decide(code) {
    if(!this.g.choose(code)) { this.hint('Unavailable on this shift');return }
    this.save()
    this.mix.fx('lock',.42,1.33)
    const w=this.g.w
    if(w.phase===1) { this.launch(true);return }
    if(this.screen==='yard') {
      this.paint('do-'+code)
      if(code>=30)this.hint(w.profile.orders?'Frame queued for printing':'Order cancelled')
      else this.hint(code>=20?'Engineering installed':frames[w.profile.hull][0]+' equipped')
    } else {
      this.stop(screens[w.phase])
    }
  }
  handle(act) {
    if(!this.playing)this.hideHint()
    const [name,n]=act.split('-')
    const code=Number(n)
    if(name!=='mute'&&name!=='recover')this.mix.fx('tap',.4,1)
    switch(name) {
      case 'do': this.decide(code);break
      case 'start': this.launch(!this.hasSave);break
      case 'resume': this.launch(false);break
      case 'title': this.stop('title');break
      case 'pause': this.pause();break
      case 'back': this.back();break
      case 'mute': this.mute();break
      case 'recover': this.pilot.recover();break
      case 'cycle': this.pilot.aim=[0,0,0];this.g.action(cmd.cycle);break
      case 'dock': this.g.action(cmd.dock);break
      case 'guide': case 'yard': case 'log':
        if(n===undefined)this.open(name)
        else {this[name+'Tab']=code;this.paint(act)}
        break
      case 'device': this.device=code+1;this.paint(act);break
      case 'restart': case 'settings': this.open(name);break
      case 'aid': this.settings.assist=code;this.g.aid(code);this.save();this.paint(act);break
      case 'toggle':
        this.settings[n]=!this.settings[n]
        this.mix.levels()
        this.caption(this.call)
        this.save()
        this.resize()
        this.paint(act)
        break
      case 'full':
        (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
          .then(()=>this.paint(act)).catch(()=>this.hint('Fullscreen unavailable'))
        break
      case 'say':
        this.mix.cancel()
        this.mix.say(n,true)
        break
    }
  }
  event(e) {
    const w=this.g.w
    this.mix.event(e.kind,e.amount)
    if(w.profile.contract)return
    const j=w.profile.job
    if(e.kind===4 && w.kills===1 && j===1)this.mix.say('box')
    if(e.kind===7 && e.amount===3 && j===3)this.mix.say('seat')
    if(e.kind===24 && e.amount===1 && j===4)this.mix.say('freight')
    if(e.kind===9 && j===8 && w.gate===1)this.mix.say('lights')
    if(e.kind===10 && w.wave===1) {
      if(j===9)this.mix.say('hold')
      if(j===10)this.mix.say('son')
      if(j===11)this.mix.say('protect')
      if(j===14)this.mix.say('sleepers')
    }
    if(e.kind===13) { this.mix.say('override');this.mix.say('bridge') }
  }
  hud() {
    const w=this.g.w
    const hp=$('pips')
    if(hp.childElementCount!==w.maxHull) {
      hp.innerHTML='<i></i>'.repeat(w.maxHull)
      hp.setAttribute('aria-valuemax',w.maxHull)
    }
    if(hp.getAttribute('aria-valuenow')!==String(w.tug.hp)) {
      hp.setAttribute('aria-valuenow',w.tug.hp)
      hp.classList.toggle('low',w.tug.hp<3)
      Array.from(hp.children).forEach((el,i)=>el.classList.toggle('on',i<w.tug.hp))
    }
    const put=(id,name,value)=>{
      const elem=$(id)
      if(elem.dataset.value===String(value))return
      elem.innerHTML=icon(name)+value
      elem.dataset.value=value
    }
    text('shipName',frames[w.profile.hull][0])
    text('hpNum',w.tug.hp+'/'+w.maxHull)
    text('score',scoreText(w.profile.routeScore+w.score))
    const index=w.profile.contract?'C'+pad(w.profile.contract):pad(w.profile.job)
    const name=w.profile.contract?(w.redline?'Redline':modifiers[w.modifier]):currentName(w)
    text('taskName',index+' / '+name+(w.waves>1?' · '+w.wave+'/'+w.waves:''))
    const goal=order(w)
    text('task',goal)
    // Announce a new instruction once. Leave the changing timers and
    // upload percentage on the screen without flooding the speaker.
    text('objective',goal.replace(/  ·  \d+s$|  \d+%$/,''))
    put('alloy','alloy',w.profile.alloy+w.salvage)
    put('crew','crew',w.towCount)
    text('core',w.module===1?'CORE':'')
    this.view.inputMode=this.pilot.type
    const help=directive(w,this.pilot.type,this.settings.latch)
    text('helpLine',help)
    $('helpLine').classList.toggle('hot',!!w.hot && w.held>=0)
    const target=rescue(w)
    $('recover').hidden=!target
    if(target)put('recover','target',target)
    $('nextTarget').hidden=w.phase===2||(!w.left&&!w.seals)
    $('dock').hidden=w.phase!==2
    const button=$('winch')
    button.classList.toggle('charged',!!w.hot&&w.held>=0)
    button.classList.toggle('gripped',w.held>=0)
    text('winchWord',w.held>=0?(w.boost?'Drive':w.hot?'Hot':'Fling'):w.cooldown>0?'Reel':'Winch')
    const el=$('hud')
    const set=(key,value)=>{if(el.dataset[key]!==String(value))el.dataset[key]=value}
    set('job',w.profile.job)
    set('phase',w.phase)
    set('held',w.held>=0?'yes':'no')
    set('hot',w.hot?'yes':'no')
    set('boost',w.boost?'yes':'no')
    set('contract',w.profile.contract)
  }
  step(now) {
    const dt=Math.max(0,Math.min(.080,(now-this.last)*.001))
    this.last=now
    this.pilot.poll(now)
    if(this.playing) {
      const fx=this.view.fx
      if(fx.pause>0)fx.pause-=dt
      else this.accumulator+=dt
      const w=this.g.w
      while(this.accumulator>=1/120 && !screens[w.phase]) {
        this.pilot.tick()
        this.accumulator-=1/120
      }
      this.view.events(e=>this.event(e))
      this.view.render(dt)
      this.hud()
      this.mix.fly(w.thrust,w.held>=0)
      if(screens[w.phase]) this.stop(screens[w.phase])
      else if(now-this.lastSave>2100){this.save();this.lastSave=now}
    } else if(this.screen==='ending' && !document.hidden && !this.settings.reduce) {
      this.dawnClock=(this.dawnClock||0)+dt
      if(now-this.arrivalFrame>32) {
        this.showDawn()
        this.arrivalFrame=now
      }
    }
    requestAnimationFrame(this.step)
  }
}

async function start() {
  const [g,land]=await Promise.all([Engine.load(),landscapes()])
  await document.fonts.load('500 12px "Plex Mono"')
  new Flight(g,land)
}
start().catch(err=>{
  console.error(err)
  $('load').innerHTML='Flight computer offline. Check the connection and reload.<br><button class="btn" onclick="location.reload()">Reload</button>'
})
