import {radio} from './play/cues.js'
import {Channel,soundPath} from './play/media.js'
import {icon} from './icons.js'

const $ = id => document.getElementById(id)
const dial = $('dial')
const key = 'nearbycoder.nightjar-salvage.manifest.v1'
const switches = document.querySelectorAll('.preset')
const channels = {
  886: [3.1,15,'Yard radio','[Instrumental · Night shift, from the original score]'],
  917: radio.distress,
  942: radio.escort
}
const names = {886:'Night shift',917:'Mara · Lifeboat 9',942:'Fenn · Dispatch'}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ctx = $('trace').getContext('2d')
const bank = new Map()
const wave = new Uint8Array(1024)
let frequency, distance, found, audio, analyzer, player, envelope, request = 0, active = false
let visible, channel, frame = 0, last = 0

function trace(time) {
  const powered = !!player && !reduced.matches
  if(powered) analyzer.getByteTimeDomainData(wave)
  ctx.clearRect(0,0,840,135)
  ctx.fillStyle = '#9dff7624'
  for(let i=0; i<840; i+=35)ctx.fillRect(i,0,1,135)
  for(let j=8; j<135; j+=30)ctx.fillRect(0,j,840,1)
  const signal = Math.max(0, 1 - distance/11)
  const t = reduced.matches ? 0 : time/350
  ctx.beginPath()
  for(let x=0; x<840; x++) {
    const phase = x*.053-t
    const carrier = Math.sin(phase) * Math.cos(.015*x+t*.44) + .34*Math.cos(phase*2.44)
    const noise = Math.sin((x+1)*17 + 4*t)*Math.sin(x*199.8-t)
    const idle = 44*signal*carrier + (1-signal)*noise*14 + Math.sin(x*.04+t)*3
    const y = 67 + (powered ? 59 * Math.tanh((wave[x]-128)*.025) : idle)
    if(x===0)ctx.moveTo(x,y)
    else ctx.lineTo(x,y)
  }
  ctx.strokeStyle = '#bffa5d'
  ctx.lineWidth = 3
  ctx.shadowColor = '#d6ff61'
  ctx.shadowBlur = 7
  ctx.stroke()
  ctx.shadowBlur = 0
}
function animate(time) {
  frame = 0
  if(!visible || document.hidden)return
  if(time-last>42) { trace(time); last=time }
  if(!reduced.matches) frame = requestAnimationFrame(animate)
}
function watch() {
  if(!frame && visible && !document.hidden)frame=requestAnimationFrame(animate)
}
function soundButton(playing) {
  active = playing
  $('listen').innerHTML = icon(playing?'pause':'play') + (playing?'Stop':'Listen')
  $('listen').setAttribute('aria-pressed',String(playing))
}
export function stopRadio() {
  request++
  channel?.stop()
  if(player) {
    player.onended = null
    player.stop()
    player.disconnect()
    envelope.disconnect()
    player = envelope = null
  }
  if(active)soundButton(false)
}
function buffer(name) {
  if(!bank.has(name)) {
    const pending=fetch(soundPath(name))
      .then(response=>{
        if(!response.ok) throw new Error('Signal unavailable')
        return response.arrayBuffer()
      })
      .then(data=>audio.decodeAudioData(data))
      .catch(err=>{bank.delete(name);throw err})
    bank.set(name,pending)
  }
  return bank.get(name)
}
async function listen() {
  if(active){stopRadio();return}
  if(!channels[frequency])return
  const token = ++request
  soundButton(true)
  const music = frequency===886
  const [at,len,,line] = channels[frequency]
  $('transcript').textContent = music?line:'“'+line+'”'
  try {
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context) {
      channel??=new Channel()
      channel.play(music?'harbor':'radio',music?.53:.88,{
        from:at,length:len,done:failed=>{
          if(token!==request)return
          soundButton(false)
          if(failed)$('transcript').textContent='Audio unavailable. '+line
        }
      })
      return
    }
    if(!audio) {
      audio = new Context()
      analyzer = audio.createAnalyser()
      analyzer.fftSize = wave.length
      analyzer.connect(audio.destination)
    }
    await audio.resume()
    const data = await buffer(music?'harbor':'radio')
    if(token!==request)return
    player = audio.createBufferSource()
    player.buffer = data
    const gain = envelope = audio.createGain()
    const from = audio.currentTime
    const volume = music ? .53 : .88
    gain.gain.setValueAtTime(0,from)
    gain.gain.linearRampToValueAtTime(volume,from+(music ? .45 : .015))
    gain.gain.setValueAtTime(volume,from+len-(music?1.25:.06))
    gain.gain.linearRampToValueAtTime(0,from+len)
    player.connect(gain).connect(analyzer)
    player.onended = ()=>{
      gain.disconnect()
      if(token!==request)return
      player.disconnect()
      player = envelope = null
      soundButton(false)
    }
    player.start(from,at,len)
  } catch {
    if(token!==request)return
    stopRadio()
    $('transcript').textContent = 'Audio unavailable. '+line
  }
}

function pennant() {
  let saved = false
  try {
    localStorage.setItem(key,'lifeboat-9')
    saved = localStorage.getItem(key)==='lifeboat-9'
  } catch {}
  found = true
  $('life').hidden = false
  $('radioHint').innerHTML = saved
    ? 'Lifeboat nine found. Look for Mara’s blue pennant on your tug the next time you <a href="play/">fly</a>.'
    : 'Lifeboat nine found. Local storage is off, so the blue pennant cannot be saved.'
}
function tune(value) {
  dial.value = value
  const n = Number(dial.value)
  if(n===frequency)return
  stopRadio()
  frequency = n
  const label = (n/100).toFixed(2)
  dial.setAttribute('aria-valuetext',label+' megahertz')
  $('frequency').innerHTML = label+' <small>MHz</small>'
  $('topBand').textContent = label+' MHz'
  distance = Math.min(...Object.keys(channels).map(band=>Math.abs(n-Number(band))))
  const signal = channels[n]
  $('listen').disabled = !signal
  $('strength').textContent = !distance?'Signal lock':distance<=2?'Very strong':distance<=6?'Strong':distance<11?'Weak':'No signal'
  $('stationName').textContent = names[n] || (distance<11?'Carrier detected':'Scanning')
  $('transcript').textContent = signal ? (n===886?signal[3]:'“'+signal[3]+'”') :
    distance<3?'Almost there. Step the dial with − or + to lock on.' :
    distance<11?'The trace is picking up a carrier. Tune toward a stronger signal.':'Move the dial slowly. Look for a stronger trace.'
  if(n===917 && !found)pennant()
  for(const s of switches)s.setAttribute('aria-pressed',String(Number(s.dataset.frequency)===n))
  trace(performance.now())
}
try { if(localStorage.getItem(key)==='lifeboat-9')pennant() } catch {}
for(const s of switches)s.addEventListener('click',()=>tune(s.dataset.frequency))
$('listen').addEventListener('click',listen)
dial.addEventListener('input',()=>tune(dial.value))
$('lower').addEventListener('click',()=>tune(frequency-1))
$('higher').addEventListener('click',()=>tune(frequency+1))
window.addEventListener('blur',stopRadio)
window.addEventListener('pagehide',stopRadio)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRadio();else watch()})
new IntersectionObserver(([entry])=>{
  visible = entry.isIntersecting
  watch()
}).observe($('trace'))
reduced.addEventListener('change',watch)
tune(dial.value)
