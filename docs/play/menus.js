import {icon} from '../icons.js'
import {jobs,sectors,frames,parts,research,assistModes,modifiers,pad,timeText,scoreText,currentName,order} from './story.js'
import {radio} from './cues.js'
import {drawTug,stamp,paintShips,light,arc,PI,TAU} from './paint.js'

const button=(act,text,symbol='',cls='',main=false,disabled=false)=>'<button type="button" data-act="'+act+'" class="btn '+cls+'" '+(main?'data-default ':'')+(disabled?'disabled':'')+'>'+(symbol?icon(symbol):'')+text+'</button>'
const close=(act='back')=>'<button class="iconbtn" data-act="'+act+'" aria-label="Back">'+icon('close')+'</button>'
const coffee='<a class="coffee" href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener noreferrer">'+icon('coffee')+' Buy me a coffee</a>'
const tabs=(titles,idx,base)=>'<div class="tabs">'+titles.map((title,i)=>'<button data-act="'+base+i+'" aria-pressed="'+(i===idx)+'">'+title+'</button>').join('')+'</div>'
const tag=(s,col='')=>'<div class="micro eyebrow '+col+'"><i class="hatch"></i>'+s+'</div>'
const stat=(s,v)=>'<div><div class="micro">'+s+'</div><strong>'+v+'</strong></div>'
const band=(w)=>'<div class="ledger mono"><span>'+icon('alloy')+w.profile.alloy+' alloy</span><span>'+icon('crew')+w.profile.saved+' rescued</span><span>'+icon('patch')+w.profile.patches.toString(2).replaceAll('0','').length+'/15</span></div>'
const clockText=w=>w.profile.contract?(w.redline?'Redline ':'Contract ')+pad(w.profile.contract):'Job '+pad(w.profile.job)+' / 15'
const redlineBrief='Redline pays double alloy. To break the governor, fly toward it and release a hot cast when the sight reads DRIVE.'
const redlineButton=()=>button('do-7','Redline · 2× alloy','target','quiet wide')
const downgrade=w=>w.redline&&w.phase!==2?button('do-8','Retry standard','back','quiet'):''
const image=(key,size='')=>'<canvas class="portrait '+size+'" data-art="'+key+'" width="420" height="250" aria-hidden="true"></canvas>'
function frame(title,subtitle,content,foot='',back=true,cls='') {
  const show=cls==='epilogue'?'<canvas id="arrival" aria-hidden="true"></canvas>':''
  return '<section class="overlay '+cls+'">'+show+'<div class="console"><header><div>'+tag(subtitle)+'<h1>'+title+'</h1></div>'+(back?close():'')+'</header><div class="console-body">'+content+'</div>'+(foot?'<footer>'+foot+'</footer>':'')+'</div></section>'
}
function support() {
  return '<div class="home-foot"><a href="../">Salvage manifest '+icon('arrow')+'</a>'+coffee+'</div>'
}
function title(g) {
  const {w}=g.g
  return '<section class="home"><div class="home-top"><span class="mono"><img src="../assets/crest.svg" width="32" height="32" alt=""> Breaker union &nbsp; / &nbsp; 07</span><button class="iconbtn" data-act="mute" aria-label="'+(g.settings.mute?'Unmute audio':'Mute audio')+'">'+icon(g.settings.mute?'mute':'sound')+'</button></div>'+
    '<div class="home-copy"><div class="micro eyebrow"><i class="hatch"></i>Orbital salvage &amp; rescue</div>'+
    '<h1><img class="wordmark" src="../assets/nightjar.svg" alt="Nightjar Salvage"></h1>'+
    '<p class="lead">'+(g.hasSave?clockText(w)+' <span class="faint">/</span> '+currentName(w):'Hook a wreck. Break the blockade. Bring them home.')+'</p>'+
    '<div class="home-actions">'+button('start',g.hasSave?'Continue shift':'Launch tug','play','primary',true)+
    button('guide','Flight guide','guide','quiet')+
    '<button class="iconbtn" data-act="settings" aria-label="Settings">'+icon('gear')+'</button></div>'+
    '<div class="pilot-ready mono"><span class="pill">'+(g.canSave?(g.saveNotice||(g.hasSave?'Local checkpoint':'Systems ready')):'Storage unavailable')+'</span><span> / </span>' + assistModes[g.settings.assist][0]+' assist</div></div>'+support()+'</section>'
}

function performanceNote(w) {
  const hits=w.hits===1?'1 hit':w.hits+' hits'
  const flight=timeText(w.time)+' in flight'
  if(w.profile.contract)return hits
  switch(w.profile.job) {
    case 1:return w.throws+(w.throws===1?' throw':' throws')+' · '+w.hotHits+(w.hotHits===1?' hot kill':' hot kills')
    case 2:return 'Best chain ×'+w.bestChain
    case 4:case 8:case 12:return flight
    case 5:return w.grounded+(w.grounded===1?' wave grounded':' waves grounded')
    case 7:return 'Best streak ×'+w.streakBest
    case 9:return w.fuseHits+' detonated'
    case 10:return w.blocks+' blocked'
    case 11:return w.hotHits+(w.hotHits===1?' hot kill':' hot kills')
    case 13:return 'Chain ×'+w.bestChain+' · '+w.grounded+' grounded'
    default:return hits
  }
}
function challenge(w,done=false) {
  const hasPatch=w.profile.patches & (1<<(w.profile.job-1))
  const goal=w.profile.contract?'Avoid hull damage.':jobs[w.profile.job][3]
  const prize=w.profile.contract?'Unscathed':hasPatch?'Mastery':'Mastery · +3 alloy'
  const title=done?(w.patch?'Mastery achieved':'Mastery missed'):prize
  return '<div class="patch-note '+(done&&w.patch?'earned':'')+'">'+icon('patch')+
    '<span><b class="micro">'+title+'</b>'+(done&&w.patch?'':goal)+
    '<small class="mono">'+performanceNote(w)+'</small></span></div>'
}
function pause(g) {
  const w=g.g.w
  const summary='<div class="pause-ship">'+image('tug'+w.profile.hull)+'<div class="micro acid">'+frames[w.profile.hull][0]+'  /  '+Math.max(0,w.tug.hp)+' hull</div></div>'
  const note=w.profile.contract ? modifiers[w.modifier]+'. '+order(w)+'. '+(w.redline?redlineBrief:'Clear the patrols and recover cargo before the salvage window closes.') : jobs[w.profile.job][2]
  const left='<div class="brief">'+summary+'<h2>'+currentName(w)+'</h2><p>'+note+'</p>'+challenge(w)+band(w)+'</div>'
  const right='<div class="options">'+button('resume','Resume flight','play','primary',true)+button('guide','Flight guide','guide')+button('settings','Settings','gear')+button('restart','Retry job','retry')+downgrade(w)+button('title','Save & leave','back','quiet')+'</div>'
  return frame('On hold',clockText(w),'<div class="split">'+left+right+'</div>',coffee,true,'paused')
}

function settings(g) {
  const s=g.settings
  const slider=(key,text)=>'<label class="range"><span>'+text+'</span><input data-range="'+key+'" aria-label="'+text+'" type="range" min="0" max="100" step="5" value="'+s[key]+'"><output>'+s[key]+'%</output></label>'
  const toggle=(key,text)=>'<button class="toggle" data-act="toggle-'+key+'" aria-pressed="'+!!s[key]+'"><span>'+text+'</span><b>'+(s[key]?'On':'Off')+'</b></button>'
  return frame('Settings','Flight computer',
    '<div class="section-name micro">Flight assistance</div>'+tabs(assistModes.map(a=>a[0]),s.assist,'aid-')+'<p class="setting-note">'+assistModes[s.assist][1]+'</p>'+
    '<div class="split settings"><div>'+slider('volume','Volume')+slider('music','Music')+slider('effects','Effects')+slider('voice','Radio')+toggle('mute','Mute audio')+'</div><div>'+
    toggle('captions','English captions')+toggle('reduce','Reduced motion')+toggle('detail','High detail')+toggle('latch','Tap twice to cast')+
    (document.fullscreenEnabled?button('full',document.fullscreenElement?'Exit fullscreen':'Fullscreen','full','small quiet wide'):'')+'</div></div>'+
    '<p class="smallprint">'+(g.canSave?'Changes save on this device.':'Storage is blocked. Progress lasts until you close or reload this page.')+' Reduced motion removes camera shake, star drift and hit stops.</p>',button('back','Done','check','primary',true))
}

const guides=[
  [
    ['Thrust','W A S D or arrows','Right-click a course','Left stick','Touch pad'],
    ['Hook & fling','Hold Space, release','Hold, aim, release','Hold RT or A','Hold & drag'],
    ['Aim','Q cycles · I J K L aim','Move the pointer','Right stick · Y cycles','Drag from Winch'],
    ['Recover / route','E','Click the goal','X','Tap the goal'],
    ['Brake','Shift','Set a course nearby','B or LT','Tap near the tug'],
    ['Bank salvage','F or Enter','Bank button','RB','Bank button'],
    ['Pause / back','Esc or P','Pause button','Menu · B back','Pause button']
  ],
  [
    ['01','Hook','Hold anywhere to snag nearby wreckage. Start on a loose piece to pick it yourself. Tap an empty point to steer.'],
    ['02','Swing','Thrust across the line. Your cargo carries momentum, shields bolts and can smash a machine on contact. A held load grounds pressure waves.'],
    ['03','Cast','Aim at red machines. The dotted path predicts gravity and recoil. When it turns green, release for a piercing hit and a shockwave.'],
    ['04','Recover','Approach green cores, alloy and blue lifeboats. Recover plots a course to the highest-priority pickup. Dock early when the lane is clear.'],
    ['05','Drive cast','Fly toward the target as the line swings forward. Release on DRIVE to deal triple damage and earn one extra alloy on a kill.'],
    ['06','Gravity assist','A straight burn can stall at the rim of a well. Thrust along the rim to gather speed. Turn toward your target on the way out.'],
    ['07','Redline',redlineBrief+' If you run out of room, turn toward the far side of the field and make a fresh approach.']
  ],
  [
    ['fixture1','Fuse and clamp','Hit a yellow can to chain explosions into orange clamps. Keep your distance.'],
    ['fixture3','Power socket','Aim a green hot cast here. Catch a pressure wave with a held wreck for an instant charge.'],
    ['fixture4','Spindle','Cut the red hub. Dotted beams are warnings. Solid beams hurt.'],
    ['boat6','Tow ferry','Approach to attach a second line. Pull the ferry itself through each gate.'],
    ['foe6','Shellback','White front armor halves ordinary hits. Flank it or use a hot cast.'],
    ['foe2','Ram','Thrust across its line once it commits. A wreck on the winch can intercept it.'],
    ['fixture5','Governor','A drive cast cracks this cyan lock. If you need more room, thrust away and approach again.'],
    ['boat1','Salvage skiff','A skiff leaves formation to retrieve a core or other salvage. Fit a rescue tender to bring pilots home.']
  ]
]
function guide(g) {
  const tab=g.guideTab||0
  const table=guides[tab]
  const device=g.pilot.type==='pad'?3:g.pilot.type==='touch'?4:g.pilot.type==='mouse'?2:1
  const method=g.device||device
  let body=tabs(['Controls','Breaking','Field guide'],tab,'guide-')
  if(tab===0) {
    body+=tabs(['Keys','Mouse','Pad','Touch'],method-1,'device-')
    body+='<div class="controls-list">'+table.map(row=>'<div><span>'+row[0]+'</span><strong>'+row[method]+'</strong></div>').join('')+'</div>'
    body+='<p class="smallprint">Use arrows or the D-pad to move through menus. Scroll with Page Up, Page Down or the right stick. Enter or A selects. Esc or B goes back. M toggles sound. Switch on “Tap twice to cast” in Settings for a latched winch.</p>'
  } else {
    body+='<div class="handbook">'+table.map(([key,title,text])=>'<article>'+(tab===1?'<b>'+key+'</b>':image(key))+'<div><h2>'+title+'</h2><p>'+text+'</p></div></article>').join('')+'</div>'
  }
  return frame('Flight guide','Breaker union / Handbook',body,button('back','Back','back','primary',true))
}

function part(g) {
  const w=g.g.w,p=w.profile
  const [name,local,a,desc,fleet,b,other]=parts[w.part]
  const card=(code,k,title,txt,art)=>{
    const max=p[k]>=3
    return '<button class="choice" data-act="do-'+code+'" '+(code===1?'data-default':'')+'>'+
      '<span class="micro">'+(code===1?'01  /  Bolt to tug':'02  /  Send to caravan')+'</span>'+image(art)+
      '<strong>'+(max?'Recycle for 6 alloy':title)+'</strong><small>'+(max?'Already at rank III. Return the core to the yard.':txt)+'</small>'+
      '<div class="choice-foot mono"><span>'+(max?'Max rank':'Permanent · '+(p[k]+1)+'/3')+'</span>'+icon('next')+'</div></button>'
  }
  const note=p.contract?(w.redline?'The governor is down. The union has doubled your alloy payout.':'The convoy clears another lane. A working core comes aboard.') : jobs[p.job][5]
  return frame('Route the '+name,'Core recovered / '+currentName(w),'<p class="logline">'+note+'</p><div class="choices">'+card(1,a,local,desc,'tug'+p.hull)+card(2,b,fleet,other,'boat'+w.part)+'</div>',band(w),false,'core-selection')
}

function dock(g) {
  const w=g.g.w,p=w.profile
  const next=Math.min(p.job+1,15)
  const number=p.contract?'Endless / '+pad(p.contract+1):'Job '+pad(next)+' / 15'
  const title=p.contract?'Contract '+pad(p.contract+1):jobs[next][1]
  const description=p.contract?modifiers[(p.contract%4)+1]+'. '+redlineBrief:jobs[next][2]
  const left='<div class="receipt">'+tag(currentName(w)+' / Clear','acid')+'<div class="stats">'+stat('Alloy','+'+w.salvage)+stat('Pilots','+'+w.pilots)+stat('Flight',timeText(w.time))+'</div>'+
    challenge(w,true)+
    '<div class="hangar">'+image('tug'+p.hull)+'<div><b>'+frames[p.hull][0]+'</b><div class="micro">'+(w.printed?frames[w.printed-10][0]+' printed':w.autoLoot+' automated recoveries')+'</div></div></div></div>'
  const missed=!p.contract&&w.module!==1?'<p class="missed">'+jobs[p.job][5]+'</p>':''
  const right='<div class="briefing">'+tag(number,'cold')+'<h2>'+title+'</h2><p>'+description+'</p>'+
    '<div class="bonus">'+icon('patch')+' '+(p.contract?'Finish unscathed.':jobs[next][3])+'</div>'+
    button('do-3',p.contract?'Standard contract':'Launch next job','play','primary wide',true)+(p.contract?redlineButton():'')+'</div>'
  return frame(p.contract?'Contract paid':sectors[jobs[next][0]],'Safe berth / '+scoreText(p.routeScore)+' pts',missed+'<div class="split dock">'+left+right+'</div>',
    '<div class="toolrow">'+button('yard','Shipyard','yard','small')+button('log','Log','guide','small')+button('settings','Settings','gear','small quiet')+button('title','Title','back','small quiet')+'</div>'+band(w),false,'berth')
}

function yard(g) {
  const w=g.g.w,p=w.profile
  const tier=g.yardTab||0
  const body=tabs(['Frames','Engineering','Caravan'],tier,'yard-')
  let detail=''
  if(tier===0) {
    detail='<div class="inventory">'+frames.map(([name,desc],i)=>{
      const cost=g.g.cost(i+10),can=p.alloy>=cost,equipped=p.hull===i
      return '<article class="inventory-row '+(equipped?'equipped':'')+'">'+image('tug'+i)+'<div><h2>'+name+'</h2><p>'+desc+'</p></div><div class="shop-actions">'+
        (equipped?'<span class="mono acid">In service</span>':can?button('do-'+(10+i),cost?'Print · '+cost:'Equip',cost?'alloy':'check','small'):button('do-'+(30+i),p.orders===i+10?'Cancel order':'Queue · '+cost,'yard','small quiet'))+'</div></article>'
    }).join('')+'</div><p class="smallprint">A queued frame prints automatically when the next payout covers its cost. Your old frame stays equipped. Only one order runs at a time.</p>'
  } else if(tier===1) {
    detail='<div class="inventory">'+research.map(([key,name,desc],i)=>{
      const price=g.g.cost(20+i)
      return '<article class="inventory-row"><div class="ranks">'+[1,2,3,4].map(m=>'<i class="'+(p[key]>=m?'on':'')+'"></i>').join('')+'</div><div><h2>'+name+' <span class="micro">'+p[key]+'/4</span></h2><p>'+desc+'</p></div>'+button('do-'+(20+i),price<0?'Max':'Fit · '+price,'alloy','small',false,price<0||price>p.alloy)+'</article>'
    }).join('')+'</div><p class="smallprint">Engineering improvements carry across frames. Earn alloy from jobs, loose salvage and your fleet.</p>'
  } else {
    detail='<div class="inventory">'+parts.slice(1).map((r,i)=>'<article class="inventory-row">'+image('boat'+(i+1))+'<div><h2>'+r[4]+' × '+p[r[5]]+'</h2><p>'+r[6]+'</p></div><div class="micro cold">'+r[1]+'<br>'+p[r[2]]+' / 3 fitted</div></article>').join('')+'</div><p class="smallprint">Send a core to your caravan to build a boat. Each working boat also brings back one alloy per job, up to three extra.</p>'
  }
  return frame('Shipyard','Union reserve / '+p.alloy+' alloy',body+detail,button('back','Back','back','primary',true)+band(w))
}

function journal(g) {
  const w=g.g.w,p=w.profile,tab=g.logTab||0
  const entries=jobs.slice(1).map((j,i)=>{
    const merit=(p.patches & (1<<i))!==0
    const seen=p.frontier>i || p.clears
    const past=p.frontier>i+1 || p.clears
    const text=past?j[5]:seen?j[2]:'Awaiting clearance.'
    return '<div class="log-row"><span class="micro">'+pad(i+1)+'</span><div><h2>'+(seen?j[1]:'Uncharted')+'</h2><p>'+text+'</p>'+(seen?'<small class="'+(merit?'acid':'faint')+'">'+icon('patch')+' '+j[3]+'</small>':'')+'</div>'+
      (p.clears?button('do-'+(101+i),'Replay','retry','small'):'')+'</div>'
  }).join('')
  const lines=Object.entries(radio).filter(([id])=>g.heard.has(id)).map(([id,[,,speaker,text]])=>'<button class="record" data-act="say-'+id+'">'+icon('play')+'<span><strong class="mono">'+speaker+'</strong>'+text+'</span></button>').join('')
  const second=p.contract?button('do-6','Story','retry','small'):p.clears&&w.phase===4?button('do-5','Contracts','play','small'):''
  const record='<div class="career"><div class="stats">'+stat('Pilots',p.saved)+stat('Ships broken',p.destroyed)+stat('Workboats',p.skiffs+p.medics+p.screens+p.lances)+'</div>'+
    '<div class="stats">'+stat('Best score',scoreText(p.best))+stat('Longest streak',p.chain)+stat('Contracts',p.record)+'</div>'+
    '<div class="stats">'+stat('All clears',p.clears)+stat('Workshop jobs',p.workshop)+stat('Starts & retries',p.runs)+'</div>'+
    '<p class="smallprint">Figures stay on this device. The longest contract run counts consecutive jobs after an all-clear. Your fleet and engineering carry across voyages.</p></div>'
  return frame('Flight log','Caravan archive / '+p.saved+' rescued',tabs(['Route','Radio','Record'],tab,'log-')+
    (tab===2?record:tab?'<div class="radio-list">'+(lines||'<p>Radio calls will be stored here.</p>')+'</div>':'<div class="log-list">'+entries+'</div>'),
    '<div class="toolrow">'+button('back','Back','back','primary',true)+second+'</div>'+band(w))
}

function lost(g) {
  const w=g.g.w
  return frame('Tug lost','Rescue line / '+currentName(w),'<div class="split"><div class="brief">'+image('tug'+w.profile.hull)+'<h2>The crew made it.</h2><p>Unbanked cargo drifted away. Your frames, fleet and upgrades are safe. Retry here, or use Harbor assist for more time to aim.</p></div><div class="options">'+button('do-4','Retry job','retry','primary',true)+downgrade(w)+button('yard','Shipyard','yard')+button('settings','Settings','gear')+button('title','Title','back')+'</div></div>',band(w),false)
}

function ending(g) {
  const w=g.g.w,p=w.profile
  return frame('All clear','Watchkeeper / Command offline','<div class="final-copy"><p class="story">One window lights up. Then a row. Then forty decks.</p>'+
    '<p>The evacuation is over. The guns fold into the hull. Mara carries a boy to the window and points at the smallest ship in the fleet.</p>'+
    '<p class="signoff">“That’s the one.”</p></div><div class="stats">'+stat('Pilots',p.routeSaved)+stat('Flight',timeText(p.routeTime))+stat('Score',scoreText(p.routeScore))+'</div>'+
    '<div class="section-name micro acid">Endless contracts unlocked</div><p class="smallprint red-info">'+redlineBrief+'</p>'+
    '<div class="end-actions">'+button('do-5','Take a contract','play','primary',true)+redlineButton()+button('do-6','New voyage','retry')+'</div>',
    '<div class="toolrow">'+button('yard','Shipyard','yard','small')+button('log','Replay jobs','guide','small')+button('title','Title','back','small quiet')+'</div>'+band(w),false,'epilogue')
}

export function menu(g) {
  const name=g.screen
  if(name==='restart') return frame('Retry this job?','Confirm restart','<p>Unbanked cargo will be lost. You keep every saved upgrade and crew member.</p>',button('back','Keep flying','back','primary',true)+button('do-9','Retry job','retry'))
  return ({title,pause,guide,settings,part,dock,yard,log:journal,lost,ending})[name](g)
}

export function paintCards(profile,pennant) {
  paintShips()
  for(const cv of document.querySelectorAll('[data-art]')) {
    const key=cv.dataset.art
    const c=cv.getContext('2d')
    c.translate(cv.width/2,cv.height/2)
    light(c,0,0,148,'#8bc0b3',.18)
    arc(c,0,0,92,.16,PI-.16,'#7789886c',2)
    arc(c,0,0,92,PI+.16,TAU-.16,'#7789886c',2)
    c.rotate(-.39)
    if(key.startsWith('tug')) {
      c.scale(3.5,3.5)
      drawTug(c,+key.at(-1),.34,0,profile,pennant)
    } else {
      const s=key.startsWith('boat')?6.3:key.startsWith('fixture')?4.2:3.2
      stamp(c,key,0,0,0,s)
    }
  }
}
