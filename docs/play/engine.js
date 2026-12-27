import {layout, words, benchWords} from './layout.js'

export const phase = {flight: 1, salvage: 2, pick: 3, dock: 4, lost: 5, clear: 6}
export const cmd = {hook: 1, throw: 2, steer: 3, cycle: 4, recover: 5, cancel: 6, dock: 7, free: 8}

function readOnlyView(memory, type = 'World', length = words) {
  let offset = 0
  function read(name) {
    const obj = {}
    for (const field of layout[name].split(' ')) {
      const [key, sub, count] = field.split(':')
      if (sub) obj[key] = count ? Array.from({length: +count}, () => read(sub)) : read(sub)
      else {
        const index = offset++
        Object.defineProperty(obj, key, {enumerable: true, get: () => memory.data[index]})
      }
    }
    return obj
  }
  const world = read(type)
  if (offset !== length) throw new Error('Inconsistent simulation layout')
  return world
}

// A checksum catches incomplete or corrupt local writes before restoring a
// checkpoint. There is no account, remote save service or competitive score.
function checksum(bytes) {
  let value = 2166136261
  for (const byte of bytes) value = Math.imul(value ^ byte, 16777619)
  return value >>> 0
}

async function moduleExports() {
  const response = await fetch(new URL('./game.wasm', import.meta.url))
  if (!response.ok) throw new Error('Flight computer unavailable (' + response.status + ')')
  const {instance} = await WebAssembly.instantiate(await response.arrayBuffer())
  return instance.exports
}

export class Bench {
  static async load() { return new Bench(await moduleExports()) }

  constructor(exports) {
    this.e = exports
    exports.__wasm_call_ctors?.()
    this.ptr = exports.blood_alloc(benchWords * 8, 16) >>> 0
    if (!this.ptr) throw new Error('Winch unavailable')
    this.tick(5)
    this.state = readOnlyView(this, 'Bench', benchWords)
  }
  tick(code = 0, elapsed = 0, assist = false) {
    this.e.nj_bench(this.ptr, code, elapsed, assist ? 1 : 0)
    const buffer = this.e.memory.buffer
    if (this.data?.buffer !== buffer) this.data = new Float64Array(buffer, this.ptr, benchWords)
  }
  close() { this.e.blood_free(this.ptr, benchWords * 8) }
}

export class Engine {
  static async load() { return new Engine(await moduleExports()) }

  constructor(exports) {
    this.e = exports
    exports.__wasm_call_ctors?.()
    this.ptr = exports.blood_alloc((words + 80) * 8, 16) >>> 0
    if (!this.ptr) throw new Error('Flight computer has no memory available')
    this.scratch = this.ptr + words * 8
    this.sync()
    this.w = readOnlyView(this)
  }

  sync() {
    const buffer = this.e.memory.buffer
    if (this.data?.buffer !== buffer) {
      this.data = new Float64Array(buffer, this.ptr, words)
      this.path = new Float64Array(buffer, this.scratch, 80)
    }
  }

  start(width, height, assist = 1) { this.e.nj_begin(this.ptr, width, height, assist); this.sync() }
  resize(width, height) { this.e.nj_resize(this.ptr, width, height) }
  aid(assist) { this.e.nj_aid(this.ptr, assist) }
  action(code, mode = 0, x = 0, y = 0) { this.e.nj_action(this.ptr, code, mode, x, y) }
  cost(code) { return this.e.nj_cost(this.ptr, code) }
  choose(code) { return this.e.nj_choose(this.ptr, code) === 1 }
  tick(dx = 0, dy = 0, mode = 0, ax = 0, ay = 0, brake = false) {
    this.e.nj_tick(this.ptr, dx, dy, mode, ax, ay, brake ? 1 : 0)
  }
  predict() { return this.e.nj_plot(this.ptr, this.scratch, 80) }
  snapshot() {
    const state = Array.from(this.data, x => x || 0)
    const check = checksum(new Uint8Array(new Float64Array(state).buffer))
    return {version: 1, state, check}
  }
  restore(save) {
    if (save?.version !== 1 || !Array.isArray(save.state)) return false
    // The first release candidate predates the appended Redline flag.
    const prior = words === 2559 && save.state.length === 2558
    if ((!prior && save.state.length !== words) || save.state.some(n => !Number.isFinite(n))) return false
    const values = new Float64Array(save.state)
    if (save.check !== checksum(new Uint8Array(values.buffer))) return false
    const prev = this.data.slice()
    if (prior) this.data.fill(0)
    this.data.set(values)
    const w = this.w
    const within = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi
    if (!within(w.phase, 1, 6) || !within(w.profile.stage, 1, 7) ||
        !within(w.held, -1, 6) || !within(w.towCount, 0, 12) ||
        !within(w.gateCount, 0, 4) || !within(w.gate, 0, w.gateCount) ||
        !within(w.locked, -1, 31) || !within(w.profile.hull, 0, 3) || !within(w.profile.job, 1, 15) ||
        !within(w.layout, 1, 7) || !within(w.part, 1, 4) || !within(w.maxHull, 4, 10) ||
        !within(w.selected, -1, 31) || !within(w.modifier, 0, 4) || !within(w.redline, 0, 1) ||
        ![w.size.x, w.size.y].every(x => x >= 480 && x <= 1600) ||
        ![w.profile.magnet, w.profile.shell, w.profile.clutch, w.profile.motor,
          w.profile.skiffs, w.profile.medics, w.profile.screens, w.profile.lances].every(x => within(x, 0, 3)) ||
        ![w.profile.nova, w.profile.wire, w.profile.bridle, w.profile.refinery].every(x => within(x, 0, 4))) {
      this.data.set(prev)
      return false
    }
    return true
  }
  close() { this.e.blood_free(this.ptr, (words + 80) * 8) }
}
