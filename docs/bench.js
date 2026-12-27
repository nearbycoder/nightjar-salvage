import {Bench} from './play/engine.js'
import {paintShips, drawTug, stamp, light, line, circle, arc, PI, TAU} from './play/paint.js'
import {parts, pad} from './play/story.js'

const $ = id => document.getElementById(id)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const green = '#c5fa54', amber = '#ff7e31'
const polar = (a, r) => [r * Math.cos(a), r * Math.sin(a)]
const dial = $('coil').getContext('2d')
const wind = $('wind')
const list = [...document.querySelectorAll('.cargo tbody tr')]
const tool = $('bench')

function paint(b, now) {
  const c = dial
  const t = reduced.matches ? 0 : now / 1000
  const caught = b.phase === 3, done = b.phase === 4
  const haul = b.phase === 2 && b.ready ? b.elapsed ** 2 : 0
  const measure = b.phase === 1 && b.ready
  const hook = b.phase === 2 && !b.ready ? '#ff6354' : measure ? green : amber
  c.fillStyle = '#071317'
  c.fillRect(0,0,960,540)
  light(c,485,270,530,'#1a4244',.75)
  for (let i = 0; i < 960; i += 48) line(c,i,0,i,540,'#80edcf1e',1)
  for (let j = 30; j < 540; j += 48) line(c,0,j,960,j,'#80edcf1e',1)
  c.save()
  c.translate(480,270)
  for (const r of [94,180,224]) circle(c,0,0,r,'','#50828491',2)
  for (let i=0; i<120; i++) {
    const a = TAU * i / 120
    line(c,...polar(a,227),...polar(a,i%10?i%5?233:239:245),i%5?'#64909278':'#a5c9c6',i%5?2:3)
  }
  c.setLineDash([8,12])
  circle(c,0,0,140,'','#65969466',2)
  c.setLineDash([])
  for (const side of [-1,1]) {
    line(c,side*65,0,side*465,0,'#7cafa83f',2)
    for (let j=-3;j<=3;j++) line(c,side*453,j*38,side*(j?431:402),j*38,'#4f797a',2)
    for (let j=-3;j<=3;j++) circle(c,side*388,j*54,2.5,'#81a4a3')
  }
  if (!done && !caught) {
    const a = b.target - b.tolerance, z = b.target + b.tolerance
    c.beginPath()
    c.arc(0,0,224,a,z)
    c.arc(0,0,144,z,a,true)
    c.closePath()
    c.fillStyle = measure ? '#98e7456b' : '#98e74528'
    c.fill()
    arc(c,0,0,222,a,z,green,10)
    for (const angle of [a,z]) line(c,...polar(angle,145),...polar(angle,235),green,4)
    const r = 181 - 89*haul
    const pos = polar(b.target,r)
    light(c,...pos,93,'#cafc4b',.22+.20*haul)
    stamp(c,'wreck'+(b.count%3+1),...pos,t*.25-.3,2.4)
    const tip = polar(b.aim,192-97*haul)
    c.save()
    c.rotate(b.aim)
    if (b.phase===1) {
      for(let j=1;j<=9;j++) {
        c.globalAlpha=.55-j/18
        arc(c,0,0,192,-.081*j,-.081*(j-1),hook,9)
      }
    }
    c.restore()
    line(c,0,0,...tip,'#061111',8)
    line(c,0,0,...tip,hook,4)
    light(c,...tip,56,hook,.50)
    circle(c,...tip,15,'#102225',hook,6)
    circle(c,...tip,5,'#fffde7')
    c.save()
    c.translate(...tip)
    c.rotate(b.aim)
    for(const sign of [-1,1])line(c,25,0,10,sign*13,'#fff7dc',4)
    c.restore()
  } else {
    arc(c,0,0,222,0,TAU,green,5)
    if(caught) {
      light(c,146,0,102,'#aeec47',.5)
      circle(c,146,0,47,'#1c2f1a',green,3)
      stamp(c,'wreck'+(b.count%3+1),146,0,t*.3,2.35)
    }
  }
  const fittings = {}
  for(let i=0;i<4;i++) {
    fittings[parts[i+1][2]] = (b.fixtures>>i)&1
    if (b.fleet & (1<<i)) {
      const x = -300-19*(i%2), y = -146+98*i+4*Math.sin(t*1.4+i)
      light(c,x-35,y,45,'#68f1ff',.34)
      stamp(c,'boat'+(i+1),x,y,-.09,2.25)
    }
  }
  c.rotate(caught||done?-.08:b.aim)
  const scale = done ? 4.3 : caught ? 2.68 : 2.15
  c.scale(scale,scale)
  drawTug(c,0,b.phase===1 ? .9 : .32,0,fittings)
  c.restore()
}

function attach(bench) {
  const b = bench.state
  let prior = '', holding, started, key, frame, last, visible
  const auto = $('assist')
  auto.checked = reduced.matches
  function refresh() {
    const code = [b.phase,b.count,b.ready,b.misses,auto.checked].join(',')
    if(prior === code) return
    prior = code
    const idle = b.phase===0, active = b.phase===1, sorting = b.phase===3, done = b.phase===4
    const part = parts[b.count+1]
    const nextFocus = tool.contains(document.activeElement)
    $('winding').hidden = sorting || done
    $('sorting').hidden = !sorting
    $('signed').hidden = !done
    $('winchCount').textContent = pad(b.count)+' / 04'
    $('zone').textContent = done?'NJ–07':part[0]
    $('meters').textContent = ['Standby',b.ready?'Release':'Winding',b.ready?'Locked':'Miss','Recovered','Signed'][b.phase]
    let text
    if (idle) {
      text = b.misses ? 'Missed the part. Try again. The arc has widened.' :
        auto.checked ? 'Start winding. The clutch will catch the part for you.' :
        'Hold the winch. Release when the hook enters the green arc.'
    } else if(active) {
      text = auto.checked ? 'The clutch is tracking the part.' :
        'Let go or press again inside the green arc. The hook will keep circling.'
    } else if (b.phase === 2) {
      text = b.ready?'Winch locked. Reeling in the '+part[0].toLowerCase()+'.':'Missed the part. Try again. The arc has widened.'
    } else if (sorting) {
      text = part[0]+' recovered. Where should it go?'
      for(const [id,n] of [['bolt',1],['send',4]]) {
        $(id).querySelector('strong').textContent = part[n]
        $(id).querySelector('small').textContent = part[n+2]
      }
    } else {
      text = 'A distress call is stamped on the last part. Try 9.17 MHz on the receiver.'
    }
    if ($('instruction').textContent!==text) $('instruction').textContent = text
    wind.classList.toggle('armed',active)
    wind.classList.toggle('ready',!!(active&&b.ready))
    wind.querySelector('span').textContent = active ? (auto.checked?'Tracking…':b.ready?'Release now':'Winding…') :
      b.phase===2?'Reeling…':auto.checked?'Start winch':'Hold to wind'
    wind.setAttribute('aria-pressed',String(active))
    wind.disabled = false
    list.forEach((row,i)=>{
      const status = b.fixtures&(1<<i)?'fitted':b.fleet&(1<<i)?'sent':i===b.count?'next':''
      row.className = status
      row.cells[2].textContent = status==='sent'?'Caravan':status==='fitted'?'Tug':status==='next'?(sorting?'Recovered':'On the line'):'—'
    })
    if(nextFocus) {
      if(sorting && !$('sorting').contains(document.activeElement)) $('bolt').focus({preventScroll:true})
      else if(done) $('signed').querySelector('a').focus({preventScroll:true})
    }
  }
  function send(code) {
    bench.tick(code,0,auto.checked)
    refresh()
    paint(b,performance.now())
    if(code>=3 && b.phase===0) wind.focus({preventScroll:true})
  }
  function draw(now) {
    frame = 0
    if(!visible || document.hidden)return
    if(last && now-last<(b.phase===1 || b.phase===2 ? 12 : 42)) { frame=requestAnimationFrame(draw);return }
    if (b.phase===1 || b.phase===2) {
      bench.tick(0,(now-(last||now))/1000,auto.checked)
      refresh()
    }
    paint(b,now)
    last = now
    if (b.phase===1 || b.phase===2 || (!reduced.matches && (b.phase!==4 || b.fleet))) frame = requestAnimationFrame(draw)
  }
  function wake() {
    last = 0
    if(!frame && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function begin() {
    if(b.phase===0) {
      started = performance.now()
      send(1)
      wake()
    } else if (b.phase===1) send(2)
  }
  function end() {
    // Quick taps latch the winch so no sustained press is required.
    if(b.phase===1 && !auto.checked && performance.now()-started>180) send(2)
  }
  wind.addEventListener('pointerdown',e=>{
    if(e.button!==0 || holding!=null || key)return
    holding = e.pointerId
    wind.setPointerCapture(holding)
    wind.focus({preventScroll:true})
    begin()
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']) wind.addEventListener(type,e=>{
    if(holding!==e.pointerId)return
    holding = null
    if(type==='pointerup')end()
  })
  wind.addEventListener('keydown',e=>{
    if(!['Space','Enter'].includes(e.code))return
    e.preventDefault()
    if(!e.repeat && !key && holding==null) { key = e.code; begin() }
  })
  window.addEventListener('keyup',e=>{
    if(key===e.code) { key=null;end() }
  })
  window.addEventListener('blur',()=>{key=null;holding=null})
  wind.addEventListener('click',e=>{ if(!e.detail && !key)begin() })
  auto.addEventListener('change',()=>{send(0);wake()})
  for (const [id, n] of [['bolt',3],['send',4],['again',5],['reset',5]]) {
    $(id).addEventListener('click',()=>{holding=null;key=null;send(n);wake()})
  }
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting
    wake()
  }).observe(tool)
  document.addEventListener('visibilitychange',wake)
  reduced.addEventListener('change',wake)
  refresh()
  paint(b,0)
}

async function init() {
  try {
    const bench = await Bench.load()
    paintShips()
    attach(bench)
  } catch {
    $('instruction').textContent = 'The yard winch could not load. Check your connection and reload to play.'
  }
}
init()
