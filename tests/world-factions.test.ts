import assert from 'node:assert/strict'
import test from 'node:test'
import { act, initialState, loadGame, worldCombatLoad, worldOpponent, type GameState } from '../src/model'
import {
  factionRelation,
  finishFactionFight,
  homeRiskBand,
  recordVesselTaking,
  settleShipGold,
  shipIdentity,
  trafficArmament,
} from '../src/world-factions'
import { nearbyHail, stepWorldFlight, validWorldFlight, WORLD_PORTS } from '../src/world-flight'
import { nearbyRescue, worldPoliticsTick } from '../src/world-skirmishes'
import { refreshLocalTraffic } from '../src/world-locals'
import { registeredMerchant } from '../src/merchant-ships'

function depart() {
  const captain = initialState(17)
  captain.firstWatch = 'briefed'
  captain.voyageCount = 2
  captain.tender = 'passed'
  return act(captain, { type: 'castOff' })
}
const reload = (s: GameState) => loadGame({ getItem: () => JSON.stringify(s) })
function stage() {
  const state = depart(),
    f = state.voyage!.flight!
  const attacker = f.traffic.find((a) => a.id === 'lane-4')!,
    victim = f.traffic.find((a) => a.id === 'lane-1')!
  Object.assign(f.player, { x: 5150, y: -3800, vx: 0, vy: 0, throttle: 0 })
  Object.assign(attacker.ship, { x: 5100, y: -3760, vx: 0, vy: 0, throttle: 0 })
  Object.assign(victim.ship, { x: 5220, y: -3780, vx: 0, vy: 0, throttle: 0 })
  return { state, f, attacker, victim }
}

test('ship strength and a single visible purse grow across Sunstep distance bands, independent of the player’s origin', () => {
  const { state, f, victim } = stage()
  const sameShip = { ...victim, id: 'comparison', riskBand: 0, registry: 'glasshouse' as const, purse: undefined }
  const nearby = shipIdentity(sameShip, f),
    weak = trafficArmament(f, sameShip)
  const remote = { ...sameShip, riskBand: 4 },
    far = shipIdentity(remote, { ...f, origin: 'meridian' }),
    strong = trafficArmament(f, remote)
  assert.equal(homeRiskBand(WORLD_PORTS.sunstep), 0)
  assert.equal(homeRiskBand(WORLD_PORTS.meridian), 4)
  assert(
    far.level > nearby.level &&
      far.gold > nearby.gold &&
      strong.hull > weak.hull &&
      strong.crew > weak.crew &&
      strong.cannons > weak.cannons,
  )
  assert.equal(registeredMerchant(strong.id)?.hull, strong.hull)
  const s = act(state, { type: 'attackMerchant', id: state.voyage!.id, contact: victim.id })
  for (const share of ['full', 'half'] as const) {
    const restored = reload(s)
    const amount = share === 'full' ? victim.purse! : Math.floor(victim.purse! / 2)
    assert.equal(settleShipGold(restored, share), amount)
    assert.equal((restored as GameState & { prizeGold: number }).prizeGold, amount)
    assert.equal(settleShipGold(reload(restored), share), 0)
  }
})

test('NPC factions find physical opponents, exchange damage independently and can be aided through the normal command', () => {
  const { state, f, attacker, victim } = stage()
  worldPoliticsTick(f)
  assert.equal(f.skirmish?.attacker, attacker.id)
  assert.equal(f.skirmish?.defender, victim.id)
  for (let i = 0; i < 3; i++) worldPoliticsTick(f)
  assert((victim.wounds ?? 0) > 0 && (attacker.wounds ?? 0) > 0)
  const restored = reload(state)
  assert.deepEqual(restored.voyage?.flight?.skirmish, f.skirmish)
  const armed = act(restored, { type: 'aidShip', id: state.voyage!.id, contact: attacker.id })
  assert.equal(armed.voyage?.phase, 'battle')
  assert.equal(armed.voyage?.battle?.enemy.hull, trafficArmament(f, attacker).hull - attacker.wounds!)
  assert.equal(armed.voyage?.rescueFor, victim.id)
  assert.equal(armed.standing, undefined)
  assert(worldCombatLoad(armed)?.manifest.quantity)
  const defended = reload(armed)
  assert.equal(defended.voyage?.pirate, undefined)
  finishFactionFight(defended, 'surrendered')
  assert.equal(defended.standing?.glasshouse, 2)
  finishFactionFight(defended, 'surrendered')
  assert.equal(defended.standing?.glasshouse, 2)
  finishFactionFight(armed, 'escaped')
  assert.equal(armed.standing, undefined)
  assert.equal(nearbyRescue({ ...f, safe: true }), undefined)
  const protectedFlight = stage().f
  protectedFlight.safe = true
  worldPoliticsTick(protectedFlight)
  assert.equal(protectedFlight.skirmish, undefined)
  assert.equal(factionRelation('pirates', 'pirates'), 'allied')
  assert.equal(factionRelation('copperfall', 'meridian'), 'hostile')
  assert.equal(factionRelation('sunstep', 'glasshouse'), 'allied')
  assert.equal(factionRelation('glasshouse', 'copperfall'), 'neutral')
})

test('outer islets host local pirates on independent routes and the same patrol can assist another hostile', () => {
  const f = depart().voyage!.flight!
  let found = false
  for (let x = 16000; x < 28000 && !found; x += 540) {
    Object.assign(f.player, { x, y: -10000 })
    refreshLocalTraffic(f)
    worldPoliticsTick(f)
    found = !!f.skirmish && f.skirmish.attacker.startsWith('patrol:')
  }
  assert(found, 'a physically placed outer-lane fight')
  const seeded = structuredClone(f),
    rival = seeded.traffic.find((a) => a.id === seeded.skirmish!.attacker)!
  const second = seeded.traffic.find((a) => a.id === 'lane-4')!
  seeded.playerTarget = rival.id
  delete seeded.skirmish
  Object.assign(second.ship, seeded.player, { x: seeded.player.x + 92 })
  worldPoliticsTick(seeded)
  assert.equal(second.behavior, 'pursuing')
  assert.equal(validWorldFlight(seeded), true)
  const restored = structuredClone(seeded)
  for (let i = 0; i < 65; i++)
    for (const w of [seeded, restored]) stepWorldFlight(w, { helm: 0, throttle: 1 }, 1 / 60)
  assert.deepEqual(seeded, restored)
})

test('piracy and seizure record the owner’s flag separately from incident location; a wanted port patrol initiates defense', () => {
  const { state, f, attacker, victim } = stage()
  Object.assign(victim.ship, WORLD_PORTS.copperfall)
  Object.assign(f.player, victim.ship)
  const raided = act(state, { type: 'attackMerchant', id: state.voyage!.id, contact: victim.id })
  assert.equal(raided.voyage?.phase, 'battle')
  assert.equal(raided.standing?.glasshouse, -3)
  assert.equal(raided.politicalDeeds![0].region, 'copperfall')
  for (const volunteer of [false, true]) {
    const taken = reload(raided)
    taken.command.perks.push('readRoom')
    recordVesselTaking(taken, volunteer)
    assert.equal(taken.standing?.glasshouse, -5)
    assert.equal(taken.standing?.copperfall, undefined)
    assert.equal(taken.politicalDeeds![0].kind, volunteer ? 'defection' : 'seizure')
  }
  const civilian = depart(),
    air = civilian.voyage!.flight!
  civilian.standing = { sunstep: -3 }
  air.standing = { ...civilian.standing }
  const watch = air.traffic.find((a) => a.id === 'harbor:sunstep:1')!
  Object.assign(air.player, watch.ship)
  worldPoliticsTick(air)
  assert.equal(nearbyHail(air)?.kind, 'warden')
  const attacked = act(civilian, { type: 'hailFlight', id: civilian.voyage!.id, contact: watch.id })
  assert.equal(attacked.voyage?.aggressor, 'defense')
  assert.equal(worldOpponent(attacked).name, watch.name)
  assert.equal(reload(attacked).voyage?.phase, 'battle')
  assert.deepEqual(attacked.standing, { sunstep: -3 })
  assert.equal(attacker.kind, 'raider')
})
