import {icon} from './icons.js'
import {stopRadio} from './receiver.js'
import './bench.js'

const $ = id => document.getElementById(id)
const all = selector => [...document.querySelectorAll(selector)]
for (const el of all('[data-icon]')) el.outerHTML = icon(el.dataset.icon)

function menu(open) {
  $('menu').setAttribute('aria-expanded',String(open))
  $('links').classList.toggle('open',open)
}
$('menu').addEventListener('click',()=>menu(!$('links').classList.contains('open')))
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)})
document.addEventListener('keydown',e=>{
  if (e.key==='Escape' && $('links').classList.contains('open')) {
    menu(false)
    $('menu').focus()
  }
})

const cinema = $('cinema'), photo = $('photo'), trailer = $('trailer')
for(const dialog of [cinema,photo]) {
  dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close())
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
}
let firstPlay=true
$('watch').addEventListener('click',()=>{
  stopRadio()
  cinema.showModal()
  cinema.scrollTop = 0
  if(firstPlay && trailer.textTracks?.[0]) {
    trailer.textTracks[0].mode='showing'
    firstPlay=false
  }
  trailer.play().catch(()=>{})
})
cinema.addEventListener('close',()=>trailer.pause())
trailer.addEventListener('play',stopRadio)
document.addEventListener('visibilitychange',()=>{if(document.hidden)trailer.pause()})

const shots = [
  ['slip-dock',$('still').alt,'Hook the wreck.','Let it swing. Release on green and one cast can tear through a whole row of fuel cans.'],
  ['black-current','Above a cratered moon, a green tow line swings under a turning red beam.',
    'Watch the sweep.','That dotted line will turn into a cutting beam. Dodge low or take out its hub before it fires.'],
  ['salt-garden','Workboats trail the tug as a chain of explosions lights up three lines of mines.',
    'Put the caravan to work.','Skiffs chase loose parts. Tenders pick up pilots. Screen boats catch incoming fire while you set up the next shot.'],
  ['caravan','A tug pulls a striped civilian ferry toward a blue gate while flinging a hot wreck at a laser hub.',
    'Take the long way round.','Keep a second line on the ferry. Gravity bends the path of a loaded tow and the arc of a shot.'],
  ['watchkeeper','A relay bursts beside a huge ring of passenger cabins as the tug passes behind a moon.',
    'Read the signal.','The fleet is still following its orders. Go after the relays and find out who’s sleeping behind the shield.']
]
const choices = all('#shots button')
const title = choices.map(el=>el.textContent.slice(2).trim())
const pad = n=>String(n).padStart(2,'0')
let current = 0

function display(n) {
  current = (n+shots.length)%shots.length
  const [name,alt,lead,body] = shots[current]
  const url = 'media/'+name+'.webp'
  if($('still').getAttribute('src')!==url)$('still').src = url
  $('still').alt = alt
  $('shotIndex').textContent = pad(current+1)+' / '+pad(shots.length)
  $('ticks').innerHTML = shots.map((_,i)=>'<i class="'+(i===current?'on':'')+'"></i>').join('')
  $('shotStory').innerHTML = '<strong>'+lead+'</strong> '+body
  $('shotStory').dataset.title = title[current]
  $('enlarge').setAttribute('aria-label','Enlarge '+title[current]+' screenshot. '+alt)
  choices.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===current)))
  if(photo.open) {
    $('photo-title').textContent = title[current]+' / '+pad(current+1)
    $('fullStill').src = url
    $('fullStill').alt = alt
    $('photoCaption').textContent = lead+' '+body
  }
}
choices.forEach((button,i)=>button.addEventListener('click',()=>display(i)))
for(const id of ['previous','photoPrev']) $(id).addEventListener('click',()=>display(current-1))
for(const id of ['next','photoNext']) $(id).addEventListener('click',()=>display(current+1))
for(const el of [photo,document.querySelector('.album')]) {
  el.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault()
      display(current+(e.key==='ArrowLeft'?-1:1))
      if(choices.includes(e.target))choices[current].focus({preventScroll:true})
    }
  })
}
let swipe
for(const el of [$('enlarge'),$('fullStill')]) {
  el.addEventListener('pointerdown',e=>{
    swipe = e.pointerType==='touch' ? {x:e.clientX,y:e.clientY,id:e.pointerId} : null
  })
  el.addEventListener('pointerup',e=>{
    if (!swipe || swipe.id!==e.pointerId)return
    const dx = e.clientX-swipe.x, dy = e.clientY-swipe.y
    swipe.moved = Math.abs(dx)>38 && Math.abs(dx)>Math.abs(dy)*1.3
    if(swipe.moved)display(current+(dx<0?1:-1))
  })
}
$('enlarge').addEventListener('click',e=>{
  if(e.detail && swipe?.moved){swipe=null;return}
  stopRadio()
  photo.showModal()
  display(current)
})
display(0)

const rows = all('#actions dd')
const hints = [
  [rows.map(el=>el.textContent),$('deviceHint').textContent],
  [['Click open space','Click near the tug','Hold, aim, release','Point at a target','Click a pickup or gate','Click Bank','Click Pause or Back'],
   'Right-click also steers. Hold on a particular wreck to choose it, then drag onto a target. Middle-click cycles targets.'],
  [['Slide the left pad','Tap near the tug','Hold Winch, lift','Drag from Winch','Tap a pickup or gate','Tap Bank','Tap Pause or Back'],
   'You can fly with one finger. Tap open space to steer. Press on a machine, drag to adjust, then lift to throw.'],
  [['Left stick','B or LT','Hold RT or A, release','Right stick or Y to cycle','X','RB','Menu or B in menus'],
   'Use a standard gamepad. Press A to wake the pad and select. Move through menus with the D-pad or left stick. The right stick scrolls long pages.']
]
const devices = all('.devices button')
function scheme(index) {
  for(const [i,el] of devices.entries())el.setAttribute('aria-pressed',String(i===index))
  const [entries,hint] = hints[index]
  rows.forEach((el,i)=>{el.textContent=entries[i]})
  $('deviceHint').textContent = hint
}
devices.forEach((button,i)=>button.addEventListener('click',()=>scheme(i)))
if(matchMedia('(pointer: coarse)').matches) scheme(2)
