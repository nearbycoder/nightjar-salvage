// Native playback for engines without Web Audio. Uses the same self-hosted
// MP3s and cue sheet. Each reusable channel owns a single media element.
export const soundPath=file=>new URL('../assets/sound/'+file+'.mp3',import.meta.url)
const limit=x=>Math.max(0,Math.min(1,x))

// A server can return an entire MP3 without advertising seekable ranges.
// Keep one compressed copy per cue sheet so offset playback works there.
const sheets=new Map()
function sheet(file) {
  if(!sheets.has(file)) {
    const source=fetch(soundPath(file)).then(r=>{
      if(!r.ok)throw new Error('Audio unavailable')
      return r.blob()
    }).then(blob=>URL.createObjectURL(blob)).catch(e=>{
      sheets.delete(file)
      throw e
    })
    sheets.set(file,source)
  }
  return sheets.get(file)
}

export class Channel {
  constructor() {
    const audio=this.audio=new Audio()
    this.serial=0
    audio.preload='auto'
    audio.preservesPitch=false
    for(const event of ['playing','seeked','timeupdate','ratechange']) {
      audio.addEventListener(event,()=>this.guard())
    }
    audio.addEventListener('ended',()=>this.finish(false))
    audio.addEventListener('error',()=>this.finish(true))
  }
  level(gain) {
    const volume=limit(gain)
    if(this.audio.volume!==volume)this.audio.volume=volume
    this.audio.muted=volume===0
  }
  stop() {
    clearTimeout(this.timer)
    this.serial++
    this.running=false
    this.done=null
    this.audio.pause()
  }
  finish(failed) {
    const done=this.done
    this.stop()
    done?.(failed)
  }
  // Use playback time for cue boundaries, including after a seek or stall.
  guard() {
    clearTimeout(this.timer)
    const a=this.audio
    if(!this.running || a.paused || a.seeking || !this.until || !a.readyState)return
    if(a.currentTime<this.from-.18 && !this.local) {
      // A media element may be ready before its first seek has landed.
      // Allow the seek to settle in silence before trying a local copy.
      a.muted=true
      if(!this.retryAt)this.retryAt=performance.now()+100
      if(performance.now()<this.retryAt) {
        this.timer=setTimeout(()=>this.guard(),105)
        return
      }
      this.play(this.file,a.volume,{
        from:this.from,length:this.until-this.from,loop:this.repeat,rate:a.playbackRate,
        done:this.done,local:true
      })
      return
    }
    if(this.retryAt) {
      this.retryAt=0
      a.muted=a.volume===0
    }
    const left=(this.until-a.currentTime)/a.playbackRate
    if(left>.012)this.timer=setTimeout(()=>this.guard(),Math.min(480,left*1000))
    else if(this.repeat)a.currentTime=this.from
    else this.finish(false)
  }
  suspend(hidden) {
    this.blocked=hidden
    if(!this.running)return
    if(hidden) { this.audio.pause(); clearTimeout(this.timer); return }
    const token=this.serial
    this.audio.play().catch(()=>{if(token===this.serial)this.finish(true)})
  }
  async play(file,volume,{from=0,length=0,rate=1,loop=false,done=null,local=false}={}) {
    this.stop()
    const token=this.serial
    this.done=done
    this.from=from
    this.retryAt=0
    this.repeat=loop
    this.until=length?from+length:0
    const a=this.audio
    try {
      this.level(volume)
      this.file=file
      this.local=length && (local||sheets.has(file))
      const uri=this.local?await sheet(file):soundPath(file).href
      if(token!==this.serial)return
      if(a.src!==uri || a.error)a.src=uri
      a.loop=loop&&!length
      a.currentTime=from
      a.playbackRate=rate
      this.running=true
      if(!this.blocked)this.suspend(false)
    } catch { if(token===this.serial)this.finish(true) }
  }
}

export class MediaMix {
  constructor(settings) {
    this.settings=settings
    this.voice=new Channel()
    this.bed=new Channel()
    this.effects=Array.from({length:4},()=>new Channel())
    this.channels=[this.voice,this.bed,...this.effects]
    this.next=0
    this.levels(false)
  }
  levels(speaking) {
    const cfg=this.settings
    const master=cfg.mute?0:cfg.volume/100
    this.v=master*cfg.voice/100*1.42
    this.m=master*cfg.music/100*(speaking?.33:.71)
    this.e=master*cfg.effects/100*(speaking?.65:.94)
    this.bed.level(this.m)
    this.voice.level(this.v)
    for(const channel of this.effects)channel.level(this.e*(channel.gain||0))
  }
  music(file) { this.bed.play(file,this.m,{loop:true}) }
  say(from,length,done) { this.voice.play('radio',this.v,{from,length,done}) }
  fx([from,length],gain,rate) {
    const channel=this.effects[this.next++ % this.effects.length]
    channel.gain=gain
    channel.play('kit',this.e*gain,{from,length,rate})
  }
  suspend(stop) {
    for(const channel of this.channels)channel.suspend(stop)
  }
}
