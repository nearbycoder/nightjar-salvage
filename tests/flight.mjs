// Plays the actual release module with public controls only.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Bench, Engine, cmd, phase} from '../docs/play/engine.js'
const module = new WebAssembly.Module(readFileSync(new URL('../docs/play/game.wasm', import.meta.url)))
assert.deepEqual(WebAssembly.Module.imports(module), [])
const create = () => new Engine(new WebAssembly.Instance(module).exports)

function voyage(width, height, assist, send, playstyle, contracts) {
  let g = create()
  g.start(width, height, assist)
  let w = g.w
  let previous = 0, lives = 0, time = 0, frame = 0, saved = false
  let retreat = true, redlines = 0
  const rows = []
  for (; frame < 120 * 900; frame++) {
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
      if (w.profile.contract >= contracts && contracts > 0) break
      if (w.phase === phase.pick) {
        const code = send === 0 ? (w.layout % 2 ? 2 : 1) : send
        assert.ok(g.choose(code))
        assert.ok(!g.choose(code))
      }
      if (w.profile.alloy >= g.cost(12) && !w.profile.heavy) assert.ok(g.choose(12))
      assert.ok(g.choose(w.phase === phase.clear ? 5 : w.profile.contract === 1 ? 7 : 3))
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
      if (d < 180) retreat = true
      if (d > 440) retreat = false
      if (w.held < 0 && !w.cooldown) g.action(cmd.hook)
      if (w.boost && !retreat) g.action(cmd.throw)
      g.tick((retreat ? -dx : dx) / Math.max(d,1), (retreat ? -dy : dy) / Math.max(d,1))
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
  console.log(rows.join(' '))
  if (lives > 3 || frame >= 120 * 900) console.log('failed at', w.layout, w.profile.job, w.time, w.left, w.seals, w.barge.mode, JSON.stringify(w.barge.p), w.pilots, w.gate, w.relays, w.upload, w.auto, JSON.stringify(w.tug))
  assert.equal(w.profile.clears, 1)
  assert.equal(w.profile.record, contracts)
  assert.ok(saved)
  assert.equal(redlines, contracts > 1 ? 1 : 0)
  g.close()
}
console.log('job/seconds/kills/throws/hot kills/hull/pilots/core/automated pickups/alloy')
voyage(1080, 648, 1, 0, 'hot', 2)
voyage(620, 980, 1, 2, 'quick', 1)
voyage(1200, 540, 2, 1, 'hot', 0)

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
