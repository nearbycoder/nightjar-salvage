// Plays the actual release module with public controls only.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Bench, Engine, cmd, phase} from '../docs/play/engine.js'
const module = new WebAssembly.Module(readFileSync(new URL('../docs/play/game.wasm', import.meta.url)))
assert.deepEqual(WebAssembly.Module.imports(module), [])
const create = () => new Engine(new WebAssembly.Instance(module).exports)

const fittings = ['', 'magnet', 'shell', 'clutch', 'motor']
const boats = ['', 'skiffs', 'medics', 'screens', 'lances']
const engineering = ['nova','wire','bridle','refinery']

function outfit(g) {
  const p = g.w.profile
  for (const code of [11, 12, 13]) {
    const cost = g.cost(code)
    if (cost > 0 && cost <= p.alloy) assert.ok(g.choose(code))
  }
  for (const code of [20, 21, 22, 23]) {
    if (g.cost(code) >= 0 && g.cost(code) <= p.alloy) assert.ok(g.choose(code))
  }
}

function voyage(width, height, assist, send, playstyle, contracts, full = false) {
  let g = create()
  g.start(width, height, assist)
  let w = g.w
  let previous = 0, lives = 0, time = 0, frame = 0, saved = false
  let retreat = null, redlines = 0
  const rows = []
  const endurance = contracts >= 60
  const limit = 120 * (900 + 65 * contracts)
  for (; frame < limit; frame++) {
    if (w.time > 120) break
    if (w.phase === phase.lost) {
      if (++lives > 3) break
      assert.ok(g.choose(4))
      continue
    }
    if (w.phase === phase.pick || w.phase === phase.dock || w.phase === phase.clear) {
      if (w.redline) {
        assert.equal(w.seals, 0)
        redlines++
      }
      const summary = [w.profile.job, w.time.toFixed(1), w.kills, w.throws, w.hotHits, w.tug.hp, w.pilots, w.module, w.autoLoot, w.profile.alloy]
      rows.push(summary.join('/'))
      time += w.time
      if (w.phase === phase.clear && !contracts) break
      if (w.phase === phase.pick) {
        const code = endurance ? (w.profile[boats[w.part]] >= 3 ? 1 : 2) :
          send === 0 ? (w.layout % 2 ? 2 : 1) : send
        assert.ok(g.choose(code))
        assert.ok(!g.choose(code))
      }
      if (w.profile.contract >= contracts && contracts > 0) break
      if (endurance) {
        outfit(g)
        // Round-trip every berth through the same checkpoint codec as the browser.
        const snap = JSON.parse(JSON.stringify(g.snapshot()))
        assert.ok(g.restore(snap))
        assert.deepEqual(g.snapshot(), snap)
      } else if (w.profile.alloy >= g.cost(12) && !w.profile.heavy) assert.ok(g.choose(12))
      const red = full || (!endurance && w.profile.contract === 1)
      const launch = w.phase === phase.clear ? 5 : 3
      assert.ok(g.choose(red && (w.profile.contract || launch === 5) ? 7 : launch))
      continue
    }
    if (w.layout === 3 && w.time > 1.5 && !saved) {
      const snap = JSON.parse(JSON.stringify(g.snapshot()))
      const newer = create()
      assert.ok(newer.restore(snap))
      assert.deepEqual(newer.snapshot(), snap)
      snap.state[13]++
      assert.equal(newer.restore(snap), false)
      assert.deepEqual(newer.snapshot(), g.snapshot())
      g.close()
      g = newer
      w = g.w
      saved = true
    }
    const governor = w.redline && w.fixtures.find(b => b.kind === 5)
    if (w.phase === phase.flight && governor && w.seals === 1 && !w.left && w.wave === w.waves) {
      const dx = governor.p.x - w.tug.p.x, dy = governor.p.y - w.tug.p.y
      const d = Math.hypot(dx, dy)
      // A straight retreat can put the tug in a corner without room to
      // accelerate. Make a run from the far side of the field instead.
      if (d < 165 && !retreat) {
        retreat = {
          x: governor.p.x > width/2 ? 54 : width-54,
          y: governor.p.y > height/2 ? 54 : height-54
        }
      }
      if (d > 465 || (retreat && Math.hypot(retreat.x-w.tug.p.x,retreat.y-w.tug.p.y)<42)) retreat = null
      if (w.held < 0 && !w.cooldown) g.action(cmd.hook)
      if (w.boost && !retreat) g.action(cmd.throw)
      const orbit = w.wells.find(b => b.kind && Math.hypot(b.p.x-w.tug.p.x,b.p.y-w.tug.p.y) < 75)
      if (orbit && Math.hypot(w.tug.v.x, w.tug.v.y) < 190) {
        g.tick(w.tug.p.y-orbit.p.y, orbit.p.x-w.tug.p.x)
      } else {
        g.tick(retreat ? retreat.x - w.tug.p.x : dx, retreat ? retreat.y - w.tug.p.y : dy)
      }
      continue
    }
    if (w.phase === phase.salvage) {
      if (w.module !== 0 && w.clock < 4.3) g.action(cmd.dock)
      else if (frame % 60 === 0) g.action(cmd.recover)
    } else {
      if ((w.left || w.seals) && w.held < 0 && frame - previous >= 57 && frame % 12 === 0) g.action(cmd.hook)
      if (w.held >= 0 && (playstyle === 'hot' || (w.locked >= 14 && w.fixtures[w.locked - 14].kind === 3) ? w.hot || w.hooked > 1.76 : w.hooked > 0.35)) {
        g.action(cmd.throw)
        previous = frame
      }
      if (frame % 96 === 0 && (w.drops.some(b => b.kind === 1 || b.kind === 3) || !w.left || w.gate < w.gateCount)) {
        g.action(cmd.recover)
      }
    }
    g.tick()
    if (frame % 400 === 0) assert.ok(g.data.every(Number.isFinite))
  }
  console.log(width, height, 'assist', assist, 'build', send, playstyle, Math.round(time) + 's', 'losses', lives, 'end', w.phase, w.layout, 'contract', w.profile.contract)
  if (!endurance && !process.argv.includes('--matrix')) console.log(rows.join(' '))
  if (lives > 3 || frame >= limit || w.time > 120) console.log('failed at', w.layout, w.profile.job, w.time, w.left, w.seals, w.barge.mode, JSON.stringify(w.barge.p), w.pilots, w.gate, w.relays, w.upload, w.auto, JSON.stringify(w.tug))
  assert.equal(w.profile.clears, 1)
  assert.equal(w.profile.record, contracts)
  assert.ok(saved)
  assert.equal(redlines, full ? contracts : !endurance && contracts > 1 ? 1 : 0)
  if (endurance) {
    const p = w.profile
    for (const k of [...boats.slice(1), ...fittings.slice(1)]) assert.equal(p[k], 3, k)
    for (const k of engineering) assert.equal(p[k], 4, k)
    assert.equal(w.towCount, 12)
    assert.equal(p.workshop, 19)
    assert.ok(g.choose(103))
    assert.equal(p.job, 3)
    assert.equal(p.contract, 0)
    assert.equal(p.record, contracts)
    assert.equal(w.towCount, 12)
    console.log('All frames, fittings, boats and engineering complete. Replaying job 3.', redlines, 'Redline clears.')
  }
  g.close()
}
console.log('job/seconds/kills/throws/hot kills/hull/pilots/core/automated pickups/alloy')
voyage(1080, 648, 1, 0, 'hot', 2)
voyage(620, 980, 1, 2, 'quick', 1)
voyage(1200, 540, 2, 1, 'hot', 0)
voyage(520, 1090, 0, 2, 'hot', 4)

// The five fields, six obstacle patterns and four patrol modifiers line
// up again after sixty jobs. Test both payouts without setting any state.
if (process.argv.includes('--endurance')) {
  voyage(1100, 620, 1, 0, 'hot', 60)
  voyage(680, 900, 1, 0, 'hot', 60, true)
}

if (process.argv.includes('--matrix')) {
  for (const [width, height] of [
    [480,1600], [1600,480], [830,830], [568,1090], [1200,568], [740,850],
    [1197,568], [700,900], [625,1000], [770,690], [1260,520], [740,950]
  ]) {
    for (const assist of [0, 1, 2]) voyage(width, height, assist, 0, 'hot', 6)
  }
}

// The marketing winch uses its own Blood record and no campaign checkpoint.
const bench = new Bench(new WebAssembly.Instance(module).exports)
const trial = bench.state
bench.tick(1)
bench.tick(2)
for (let i = 0; i < 60; i++) bench.tick(0, 1/60)
assert.equal(trial.misses, 1)
for (let n = 0; n < 4; n++) {
  const assist = n > 1
  bench.tick(1)
  for (let i = 0; i < 600 && trial.phase !== 3; i++)
    bench.tick(trial.ready && !assist ? 2 : 0, 1/60, assist)
  assert.equal(trial.phase, 3)
  bench.tick(n % 2 ? 4 : 3)
}
assert.equal(trial.fixtures, 5)
assert.equal(trial.fleet, 10)
assert.equal(trial.phase, 4)
bench.close()
console.log('Manifest complete with alternating fittings and fleet assignments')
