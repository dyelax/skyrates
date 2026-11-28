import test from 'node:test'
import assert from 'node:assert/strict'
import { campaignGunneryTrial } from '../src/gunnery-trial'
import {
  act,
  cargoUsed,
  checkpointFlight,
  encounterId,
  loadGame,
  worldCombatLoad,
  type GameState,
} from '../src/model'
import { appraise, rollPirate } from '../src/raiders'
import { stepCampaignSky } from '../src/world-combat'
import { WORLD_STEP } from '../src/world-flight'
import { fireOnBearing } from '../src/world-gunnery'
import { wreckHold, wreckPoint } from '../src/world-wrecks'

const reload = (s: GameState) => loadGame({ getItem: () => JSON.stringify(s) })
const still = { helm: 0, throttle: 0 } as const
function wingWreck(freight: number) {
  const s = campaignGunneryTrial('sunstep', {
    kind: 'clear',
    season: 'spring',
    wind: { x: 0, y: 0 },
    severity: 0,
    summary: 'Calm',
    bearing: 'N',
    knots: 0,
  })
  s.cargo.glass = { quantity: freight, cost: freight * 10 }
  const leg = s.voyage!,
    wing = leg.flight!.traffic.find((a) => a.id === 'lane-4')!
  wing.wounds = 60
  wing.purse = 31
  leg.pirate = { ...rollPirate(s.pirateSeed, leg.id, appraise(s).exposedValue), opponent: 'cutter' }
  const f = structuredClone(leg.flight!),
    b = structuredClone(leg.battle!)
  const h = wreckHold(s)
  assert(fireOnBearing(f, b, 3))
  for (let i = 0; i < 65; i++) stepCampaignSky(f, still, WORLD_STEP, b, 3, worldCombatLoad(s), h)
  assert.equal(b.terminal, null)
  assert.equal(f.wrecks?.length, 1)
  assert.equal(f.wrecks[0].quote, 15)
  assert.equal(f.wrecks[0].id, wing.id)
  assert.equal(f.wrecks[0].crates.length, 3)
  const checked = checkpointFlight(s, leg.id, f, b)
  assert.notEqual(checked, s)
  return reload(checked)
}
function visitFloat(s: GameState, index: number) {
  const leg = s.voyage!,
    f = structuredClone(leg.flight!),
    b = structuredClone(leg.battle)
  const w = f.wrecks![0]
  const at = wreckPoint(f, w, index)
  Object.assign(f.player, at, { vx: 0, vy: 0, throttle: 0 })
  stepCampaignSky(f, still, WORLD_STEP, b, 3, worldCombatLoad(s), wreckHold(s))
  const next = checkpointFlight(s, leg.id, f, b)
  assert.notEqual(next, s)
  return next
}
test('a secondary wreck drops its own half-purse and local freight while the lead keeps fighting', () => {
  let s = wingWreck(10)
  s = reload(visitFloat(s, 1))
  const f = s.voyage!.flight!,
    w = f.wrecks![0]
  assert.equal(w.crates[1].taken, true)
  assert.equal(s.cargo[w.good].quantity, w.good === 'glass' ? 11 : 1)
  assert.equal(s.voyage!.phase, 'battle')
  const stale = structuredClone(f)
  stale.wrecks![0].crates[1].taken = false
  assert.equal(checkpointFlight(s, s.voyage!.id, stale, s.voyage!.battle), s)
  const cargo = s.cargo[w.good].quantity
  s = reload(visitFloat(s, 1))
  assert.equal(s.cargo[w.good].quantity, cargo)
  s = reload(visitFloat(s, 0))
  assert.deepEqual(s.prizeCargo, { quantity: 1, cost: 10 })
  assert.equal(cargoUsed(s), 12)
  assert.equal(s.voyage!.flight!.load, 1)
  assert.equal(s.voyage!.flight!.wrecks![0].landed, 10)
  const b = s.voyage!.battle!
  s = act(s, { type: 'resolveBattle', id: encounterId(s.voyage!), result: 'escaped', hull: b.player.hull })
  assert.equal(s.voyage!.phase, 'underway')
  s = reload(visitFloat(s, 2))
  assert.equal(s.cargo[w.good].quantity, cargo)
  assert.equal(s.prizeCargo!.cost, 10)
})
test('a wing field remains reachable after the lead disengages, then expires at its original time', () => {
  let s = wingWreck(0)
  const leg = s.voyage!,
    f0 = leg.flight!,
    w = f0.wrecks![0]
  const forged = structuredClone(f0)
  forged.wrecks![0].quote += 100
  assert.equal(checkpointFlight(s, leg.id, forged, leg.battle), s)
  s = act(s, {
    type: 'resolveBattle',
    id: encounterId(leg),
    result: 'escaped',
    hull: leg.battle!.player.hull,
  })
  s = reload(visitFloat(s, 0))
  assert.deepEqual(s.prizeCargo, { quantity: 2, cost: 15 })
  const f = structuredClone(s.voyage!.flight!),
    h = wreckHold(s)
  Object.assign(f.player, { x: f.player.x + 700, y: f.player.y + 500, vx: 0, vy: 0 })
  for (let i = 0; i < 15 / WORLD_STEP; i++) stepCampaignSky(f, still, WORLD_STEP, undefined, 0, undefined, h)
  assert(!f.wrecks?.length)
  const expired = checkpointFlight(s, leg.id, f)
  assert.notEqual(expired, s)
  assert.equal(reload(expired).prizeCargo!.cost, 15)
  assert.equal(expired.cargo[w.good].quantity, 0)
  assert.equal(expired.coins, s.coins)
})
