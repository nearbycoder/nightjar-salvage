import {kit,radio} from './cues.js'

import {soundPath,MediaMix} from './media.js'

export class Mixer {
  constructor(settings,onCaption) {
    this.settings=settings
    this.onCaption=onCaption
    this.cache=new Map()
    this.retryAfter=new Map()
    this.musicRequest=0
    this.groups={}
    this.throttle={}
    this.serial=0
    this.inFlight=false
    this.spoken=new Set()
    this.queue=[]
    this.track=''
    this.blocked=false
  }
  unlock() {
    if(this.media)return
    if(!this.ctx) {
      try {
        const Context=window.AudioContext || window.webkitAudioContext
        if(!Context) {
          if(window.Audio)this.media=new MediaMix(this.settings)
          return
        }
        const ctx=this.ctx=new Context({latencyHint:'interactive'})
        const limiter=ctx.createDynamicsCompressor()
        limiter.threshold.value=-6
        limiter.knee.value=5
        limiter.ratio.value=9
        limiter.attack.value=.004
        limiter.release.value=.13
        limiter.connect(ctx.destination)
        this.master=ctx.createGain()
        this.master.connect(limiter)
        for(const k of ['music','voice','effects']) {
          const gain=this.groups[k]=ctx.createGain()
          gain.connect(this.master)
        }
        this.levels(true)
        this.load('kit')
        this.load('radio')
      } catch {
        this.ctx=null
        if(window.Audio)this.media=new MediaMix(this.settings)
        return
      }
    }
    if(this.ctx.state==='suspended' && !this.blocked) this.ctx.resume().catch(()=>{})
  }
  load(file) {
    if(!this.ctx || performance.now()<(this.retryAfter.get(file)||0))return Promise.resolve(null)
    if(!this.cache.has(file)) {
      const get=fetch(soundPath(file)).then(res=>{
        if(!res.ok)throw new Error('Radio offline')
        return res.arrayBuffer()
      }).then(b=>this.ctx.decodeAudioData(b))
      this.cache.set(file,get.catch(()=>{
        this.cache.delete(file)
        this.retryAfter.set(file,performance.now()+4500)
        return null
      }))
    }
    return this.cache.get(file)
  }
  levels(immediate=false) {
    if(this.media)return this.media.levels(!!this.active)
    if(!this.master)return
    const cfg=this.settings
    const s=immediate?.003:.055,t=this.ctx.currentTime
    this.master.gain.setTargetAtTime(cfg.mute?0:cfg.volume/100,t,s)
    this.groups.music.gain.setTargetAtTime((this.active?.33:.71)*cfg.music/100,t,immediate?.003:.20)
    this.groups.voice.gain.setTargetAtTime(1.42*cfg.voice/100,t,s)
    this.groups.effects.gain.setTargetAtTime((this.active?.65:.94)*cfg.effects/100,t,s)
  }
  node(buffer,group,volume,rate=1,loop=false,start=0,duration=0) {
    if(!this.ctx || !buffer) return null
    const src=this.ctx.createBufferSource(),gain=this.ctx.createGain()
    src.buffer=buffer
    src.playbackRate.value=rate
    gain.gain.value=volume
    src.connect(gain)
    gain.connect(this.groups[group])
    if(loop) {
      src.loop=true
      src.loopStart=start
      src.loopEnd=duration?start+duration:buffer.duration
    }
    if(!loop && duration) src.start(0,start,duration)
    else src.start(0,start)
    return {src,gain}
  }
  fade(obj,seconds=.15) {
    if(!obj || !this.ctx) return
    const t=this.ctx.currentTime
    obj.gain.gain.setTargetAtTime(0,t,seconds*.23)
    try {obj.src.stop(t+seconds)} catch {}
  }
  async music(file) {
    if(file===this.track || (!this.ctx && !this.media))return
    this.track=file
    if(this.media)return this.media.music(file)
    const request=++this.musicRequest
    clearTimeout(this.retryMusic)
    const b=await this.load(file)
    if(request!==this.musicRequest)return
    if(!b) {
      this.retryMusic=setTimeout(()=>{
        this.track=''
        this.music(file)
      },5000)
      return
    }
    if(this.bedFile===file)return
    this.bedFile=file
    this.fade(this.bed,1.6)
    this.bed=this.node(b,'music',0,1,true)
    this.bed.gain.gain.setTargetAtTime(1,this.ctx.currentTime,.35)
    // Returning to a berth is frequent. Keep its short bed and just the
    // current flight score, so crossing sectors frees the previous score.
    if(file!=='harbor')this.cache.delete(file==='score'?'wake':'score')
  }
  fx(name,volume=.7,rate=1,delay=.055) {
    if((!this.media && this.ctx?.state!=='running')||this.blocked||this.settings.mute)return
    const stamp=performance.now()
    if((this.throttle[name]||0)>stamp) return
    this.throttle[name]=stamp+delay*1000
    if(this.media)return this.media.fx(kit[name],volume,rate)
    this.load('kit').then(b=>{
      if(!this.blocked && performance.now()-stamp<300)
        this.node(b,'effects',volume,rate,false,...kit[name])
    })
  }
  fly(thrust,held) {
    if(!this.ctx)return
    if(!this.engine && !this.startingEngine && performance.now()>=(this.retryAfter.get('kit')||0)) {
      this.startingEngine=true
      this.load('kit').then(b=>{
        this.startingEngine=false
        if(!b)return
        this.engine=this.node(b,'effects',0,1,true,...kit.engine)
        this.reel=this.node(b,'effects',0,1,true,...kit.winch)
      })
    }
    if(this.engine) {
      const t=this.ctx.currentTime
      this.engine.gain.gain.setTargetAtTime(this.inFlight?.046+thrust*.21:0,t,.12)
      this.engine.src.playbackRate.setTargetAtTime(.78+thrust*.27,t,.15)
      this.reel.gain.gain.setTargetAtTime(this.inFlight&&held?.24:0,t,.08)
    }
  }
  event(k,a) {
    if(k===1) this.fx('hook',.76)
    if(k===2) this.fx('fling',.9,a===3?1.22:a===2?1.08:.89)
    if(k===3) this.fx('hit',.9,1.14)
    if(k===4 || k===15 || k===22) this.fx('burst',k===22?.53:.94,.84+Math.random()*.26,.095)
    if(k===5) this.fx('fire',a===2?.22:.32,a===2?1.6:1,.12)
    if(k===6) this.fx('hurt',.64)
    if(k===7) this.fx('collect',a===2?.27:.56,a===2?1.6:1,.23)
    if(k===8) this.fx('catch',.68,1.34)
    if(k===9 || k===11 || k===13) this.fx('collect',.66,.87)
    if(k===12) this.fx('tap',.31,1.44)
    if(k===17) this.fx('fire',.60,.58)
    if(k===18 || k===23) this.fx('hit',.61,.73)
    if(k===21) this.fx('fling',.34,.62)
    if(k===24) this.fx('lock',.54,1.25)
    if(k===28) this.fx('catch',.28,1.72)
  }
  say(key,force=false) {
    if(!radio[key] || (!force && this.spoken.has(key)))return
    this.spoken.add(key)
    this.queue.push(key)
    this.nextLine()
  }
  async nextLine() {
    if(!this.queue.length||this.blocked||this.active)return
    const key=this.queue.shift(),serial=++this.serial
    this.active=key
    const [start,duration,speaker,text]=radio[key]
    const buffer=await this.load('radio')
    if(serial!==this.serial)return
    this.levels()
    this.onCaption({key,speaker,text,duration})
    this.fx('squelch',.103,1.42)
    if(this.media) {
      this.media.say(start,duration,failed=>{
        if(this.serial!==serial)return
        if(failed)this.timer=setTimeout(()=>this.finishLine(serial),duration*1000)
        else this.finishLine(serial)
      })
      return
    }
    // Some browsers need a key or tap before a gamepad can start audio.
    // Keep captions timed and avoid queuing old calls for the first click.
    this.speech=this.ctx?.state==='running'?this.node(buffer,'voice',1,1,false,start,duration):null
    if(this.speech) this.speech.src.onended=()=>this.finishLine(serial)
    else this.timer=setTimeout(()=>this.finishLine(serial),duration*1000)
  }
  finishLine(serial) {
    if(this.serial!==serial) return
    this.active=null
    this.speech=null
    this.onCaption(null)
    this.levels()
    this.nextLine()
  }
  cancel(reset=false) {
    this.serial++
    clearTimeout(this.timer)
    this.media?.voice.stop()
    this.fade(this.speech,.08)
    this.queue=[]
    this.speech=null
    this.active=null
    if(reset)this.spoken.clear()
    this.onCaption(null)
    this.levels()
  }
  suspend(stop) {
    this.blocked=stop
    if(this.media) {
      this.media.suspend(stop)
      if(!stop)this.nextLine()
      return
    }
    if(!this.ctx)return
    if(stop) this.ctx.suspend().catch(()=>{})
    else { this.unlock();this.nextLine() }
  }
}
