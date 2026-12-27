export const sectors = ['','Slip Dock','Ferry Lights','Copper Eye','Black Current','Cold Storage','The Blockade','Watchkeeper']
export const jobs = [null,
  [1,'First cut','Two cutters between you and the yard. Hook a loose engine, aim at the red core, then let go. Recover the green module before it drifts away.','Two throws or fewer, with a hot kill.','break','The first piece is yours. Fenn offers to build a skiff out of it.'],
  [1,'Fusible links','Break both orange clamps. Hit a yellow can to light the whole chain. Stay a ship length away from the blast.','Chain four or more explosions.','fuse','Behind the clamps you find a working receiver. Someone is counting down at 9.17 MHz on an old ferry band.'],
  [2,'Lifeboat nine','Crack the two clamps holding a lifeboat. Fly close to bring its pilot aboard, then break through the patrol.','Take no hull damage.','distress','Mara has the legs of a pilot who just spent years sitting down. She asks for a seat before she asks for water.'],
  [2,'Long tow','Approach the striped ferry to catch its tow line. Pull the ferry through both blue gates. Your main winch stays free to fight.','Bring the ferry through in under 35 seconds.','tow','A warm cabin. Fourteen pairs of boots. Every last one points toward the same door.'],
  [3,'The live wire','Feed both green sockets a hot cast. Release when the swing lines up, or hold a wreck through a pressure wave to charge it.','Ground a pressure wave on the winch.','surge','Power comes back to the lighthouse. It points straight into the eye of the storm.'],
  [3,'Backwash','Rescue the pilot and tow the ferry across the gravity well. The pull bends your shots, too. Break the clamp on the far side.','Finish with at most one hit.','pilot','A pilot on the new ferry has the missing dispatch tapes. His copy ends in the middle of a word.'],
  [4,'Razor wire','Smash both rotating hubs and rescue the pilots. A dotted sweep is safe to cross. A solid red beam will cut the hull.','Chain four machine kills.','hubs','Mara recognizes the running lights. The pattern is an old shipyard call sign.'],
  [4,'Blind crossing','Cross both gates and clear the two cutting arms. Feed the green socket a hot cast, then bring the pilots home.','Complete the crossing in under 45 seconds.','escort','The cutters turn their guns away from the lifeboats. One nudges a drifting pod back toward the convoy.'],
  [5,'Salt garden','Break three fuse chains and pick up a pilot. A shellback’s white front plates blunt ordinary throws. Flank it or let a hot cast do the work.','Detonate at least ten cans and clamps.','armor','Every pod carries the same destination stamp. The receiving station was scrapped thirty years ago.'],
  [5,'Ward zero','Get the hospital ferry through all three gates. Break the rotating hub and rescue the pilot. A loaded tow can catch incoming bolts.','Block three attacks or waves.','decks','Mara finds a passenger manifest. The last entry has her family name and a handprint pressed beside it.'],
  [5,'Old orders','Wake three shortwave sockets with hot casts. Get both pilots out of the gravity field and silence the patrols.','Land five hot kills.','channel','The fleet is still defending an evacuation. The station that owed it an all-clear went dark before the signal left.'],
  [6,'The seam','Clear the patrol at each gate. Pass through the blue ring to call the convoy forward. Shoot the red hubs before they sweep across your path.','Pass the blockade in under 48 seconds.','gates','Beyond the gate, running lights come on in rows. The ship has enough windows for a small city.'],
  [6,'Open circuit','Restore the two green sockets. Break the fuse lines and escort the convoy through each gate. Catch a pressure wave to charge your wreck.','Chain four explosions and ground a wave.','code','The emergency bridge accepts Mara’s code. One last machine is still holding the door shut.'],
  [6,'Caravan','Tow the last ferry through the blockade. Thread all three gates, break both hubs, and keep a wreck on the winch for the shock front.','Finish with at most one hit.','corners','Every ship answers roll call. Mara crosses to a small launch carrying the civilian override.'],
  [7,'First light','Break the three orbiting relays. The passenger shield sends stray hits back at you. When the guards stand down, tow Mara through the two blue gates and approach the bridge.','Reach the bridge without taking damage.','relays','The bridge accepts the override. Thousands of cabin lights blink on, one deck at a time.']
]
export const parts = [null,
  ['Flux coil','Magnetic scoop','magnet','Pull drifting cargo from 55 m farther away.','Salvage skiff','skiffs','An autonomous skiff brings cores, alloy and patches back to the tug.'],
  ['Ceramic spine','Hull plating','shell','Add one permanent point of hull integrity.','Rescue tender','medics','Collect stranded pilots automatically and patch nearby hull damage.'],
  ['Slip clutch','Wide clutch','clutch','Wind up faster and widen the hot release angle.','Screen boat','screens','Intercept approaching bolts before they reach your hull.'],
  ['Plasma drive','Torch motor','motor','Raise thrust, reel speed and the speed of your throws.','Lance boat','lances','A wingmate fires on nearby machines. It never targets the ark.']
]
export const frames = [
  ['Nightjar','Balanced yard tug. Five hull points and a steady winch.'],
  ['Kite','Fast thrusters and a shorter winch cooldown. One less hull point.'],
  ['Atlas','Two extra hull points, stronger throws and half the recoil. Slower under thrust.'],
  ['Daybreak','A capacitor charges every held wreck after 1.1 seconds. Time the swing to fire sooner.']
]
export const research = [
  ['nova','Rupture charge','Widen hot impact blasts by 27 m and fuse chains by 9 m.'],
  ['wire','Live cable','The cable cuts incoming bolts. Each rank widens it and cuts recovery time.'],
  ['bridle','Tow bridle','Widen gates by 6 m, shorten the tow and reduce drag.'],
  ['refinery','Refinery','Refine an extra alloy for every six machines broken per rank.']
]
export const assistModes = [
  ['Drift','Fast opposition, minimal aim correction and no time dilation.'],
  ['Pilot','Standard flight. Soft lock, a trajectory guide and a slower swing.'],
  ['Harbor','Slower threats, strong aim help and auto-charge after 1.45 seconds.']
]
export const modifiers=['','Overclocked guns','Extra gravity','Ambush patrol','Pressure fronts']
export const pad=n=>String(n).padStart(2,'0')
export const timeText=s=>Math.floor(s/60)+':'+pad(Math.floor(s%60))
export const scoreText=n=>String(Math.round(n)).padStart(6,'0')
export const currentName=w=>w.profile.contract?'Contract '+pad(w.profile.contract):jobs[w.profile.job][1]
export const frameLabel=w=>frames[w.profile.hull][0]
export function nextJob(w) {
  if(w.profile.contract) return null
  return jobs[Math.min(15,w.profile.job+1)]
}

export function rescue(w) {
  if(w.drops.some(d=>d.kind===1)) return 'Core'
  if(w.pilots<w.needed && !(w.profile.job===3 && !w.profile.contract && w.seals)) return 'Pilot'
  if(w.barge.kind && !w.barge.mode) return 'Tow'
  if(w.gate<w.gateCount && (w.layout!==6||w.profile.contract||w.gate<w.wave)) return 'Gate'
  if(w.layout===7 && !w.relays) return 'Bridge'
  if(w.drops.some(d=>d.kind===4)) return 'Patch'
  if(w.drops.some(d=>d.kind===2)) return 'Alloy'
  return ''
}

export function order(w) {
  if(w.phase===2) return (w.module===0 ? 'Recover the green core' : 'Salvage window')+'  ·  '+Math.ceil(w.clock)+'s'
  if(w.layout===7) {
    if(w.relays>0) return 'Disable relays  '+(3-w.relays)+'/3'
    if(w.barge.mode===0) return 'Link Mara’s launch'
    if(w.barge.mode===1) return 'Tow Mara  '+w.gate+'/2'
    return w.upload>0?'Sending all-clear  '+Math.floor(w.upload*100)+'%':'Approach the bridge'
  }
  if(w.nextWave>0) return 'Patrol inbound  ·  '+Math.ceil(w.nextWave)+'s'
  if(w.seals>0 && w.profile.job===3 && !w.profile.contract) return 'Free the lifeboat  ·  '+w.seals+' clamps'
  if(w.barge.kind && !w.barge.mode) return 'Link the ferry'
  if(w.gate<w.gateCount && (w.layout!==6 || w.profile.contract || w.gate<w.wave)) {
    return (w.barge.kind?'Tow through':'Cross')+' gate  '+(w.gate+1)+'/'+w.gateCount
  }
  if(w.seals>0) {
    const count=k=>w.fixtures.filter(b=>b.kind===k).length
    if(count(2))return 'Break clamps  ·  '+count(2)+' left'
    if(count(4))return 'Break hubs  ·  '+count(4)+' left'
    if(count(3)) return 'Power sockets  ·  '+count(3)+' left'
    if(count(5)) return 'Drive cast  ·  governor'
  }
  if(w.pilots<w.needed) return 'Rescue pilots  '+w.pilots+'/'+w.needed
  return (w.layout===1?'Break cutters':'Clear patrol')+'  ·  '+w.left+' left'
}

export function directive(w,input,latch) {
  const trigger=input==='pad'?'RT':input==='keys'?'Space':'a wreck'
  const nav=input==='pad'?'X':input==='keys'?'E':'Tap'
  if(w.phase===2) return w.module===0?nav+'  ·  Retrieve the green core':'Bank now or collect more alloy'
  if(w.layout===7 && !w.relays) {
    if(w.barge.mode<2) return nav+'  ·  '+(w.barge.mode===0?'Link Mara’s launch':'Pull the launch through the ring')
    return 'Stay inside the bridge ring'
  }
  if(w.pulse.kind && ((w.pulse.time<1.6 && w.pulse.mode===0) || (w.pulse.mode && w.pulse.hp))) {
    return w.held>=0?'Keep holding to ground the wave':'Hook a wreck to block the wave'
  }
  if(!w.throws && w.profile.job===1 && !w.profile.clears) {
    if(w.held>=0) {
      if(w.locked>=0)return latch?'On target  ·  Tap again on green':'On target  ·  Release on green'
      return latch?'Tap a cutter to fling':'Aim at a cutter and release'
    }
    if(trigger==='a wreck')return latch?'Tap a wreck, then a cutter':'Drag a wreck toward a cutter'
    return (latch?'Tap ':'Hold ')+trigger+' to hook a wreck'
  }
  if(w.held>=0 && w.boost) return latch?'Tap now for a drive cast':'Release now for a drive cast'
  if(!w.auto && w.thrust>.5 && Math.hypot(w.tug.v.x,w.tug.v.y)<128 &&
      w.wells.some(b=>b.kind && Math.hypot(b.p.x-w.tug.p.x,b.p.y-w.tug.p.y)<69)) {
    return 'Thrust along the rim to escape the well'
  }
  if(w.redline && !w.left && w.fixtures.some(b=>b.kind===5) && !w.fixtures.some(b=>b.kind===3||b.kind===4||b.kind===2)) {
    return w.held>=0 ? 'Fly at the governor and release on DRIVE' : 'Hook a wreck, then thrust at the governor'
  }
  if(w.held>=0) return w.hot?(latch?'Tap now for a hot cast':'Release now for a hot cast'):'Release on green for a hot cast'
  if(w.module===0 && w.kills>0 && w.drops.some(b=>b.kind===1)) return nav+'  ·  Recover the green core'
  if(w.seals && !w.left && w.fixtures.some(b=>b.kind===3)) return 'Release on green into a socket'
  if(w.pilots<w.needed && !w.left) return nav+'  ·  Reach a blue pilot beacon'
  if(w.barge.mode===1) return 'Pull the ferry through the ring'
  if(w.cooldown>0) return 'Reeling in'
  return latch?'Tap to hook  ·  Tap to fling':'Hold to hook  ·  Release to fling'
}
