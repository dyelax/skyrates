import test from 'node:test'
import assert from 'node:assert/strict'
import {
  act,
  checkpointFlight,
  encounterId,
  initialState,
  loadGame,
  worldCombatLoad,
  type GameState,
} from '../src/model'
import { alongside, boardingHelm } from '../src/campaign-boarding'
import { fireWorldRail, pushWorldContact, stepCampaignSky } from '../src/world-combat'
import { shipIdentity } from '../src/world-factions'
import { skipperTerms } from '../src/prize-command'
import { WORLD_STEP } from '../src/world-flight'

const reload = (s: GameState) => loadGame({ getItem: () => JSON.stringify(s) })

function encounter(heading = 0, offset = { x: 0, y: 29 }, hold = 12, freight = 0) {
  let s = initialState(7)
  s.voyageCount = 2
  s.tender = 'passed'
  s.ship.hold = hold
  s.cargo.glass = { quantity: freight, cost: freight * 11 }
  s = act(s, { type: 'sail', to: 'glasshouse' })
  const sky = s.voyage!.flight!,
    target = sky.traffic.find((a) => a.id === sky.contactId)!
  Object.assign(sky.player, target.ship, { x: target.ship.x + 19, y: target.ship.y + 75 })
  s = act(s, { type: 'hailFlight', id: s.voyage!.id, contact: target.id, manual: true })
  s = act(s, { type: 'engage' })
  const leg = s.voyage!,
    flight = leg.flight!,
    battle = leg.battle!
  const npc = flight.traffic.find((a) => a.id === leg.hailed)!
  Object.assign(npc.ship, { x: 600, y: 800, vx: 0, vy: 0, heading: 0, angularSpeed: 0, throttle: 0 })
  Object.assign(flight.player, {
    x: 600 + offset.x,
    y: 800 + offset.y,
    vx: 0,
    vy: 0,
    heading,
    angularSpeed: 0,
    throttle: 0,
  })
  Object.assign(battle.enemy, npc.ship)
  Object.assign(battle.player, flight.player)
  return s
}

function runUntil(
  state: GameState,
  until: (s: NonNullable<NonNullable<GameState['voyage']>['battle']>) => boolean,
  seconds = 16,
) {
  const leg = state.voyage!,
    flight = structuredClone(leg.flight!),
    battle = structuredClone(leg.battle!)
  for (let i = 0; i < seconds / WORLD_STEP && !battle.terminal && !until(battle); i++) {
    const npc = flight.traffic.find((a) => a.id === leg.hailed)!
    const input = boardingHelm(flight.player, npc.ship)
    stepCampaignSky(flight, input, WORLD_STEP, battle, state.ship.guns, worldCombatLoad(state))
  }
  return checkpointFlight(state, leg.id, flight, battle)
}

test('both rail directions can lock; bow-on, crossing and a broken approach cannot board', () => {
  const state = encounter(),
    leg = state.voyage!,
    b = leg.battle!,
    e = b.enemy
  for (const direction of [0, Math.PI]) {
    assert.ok(alongside({ ...b.player, heading: direction }, e))
    assert.ok(!alongside({ ...b.player, x: e.x + 70, heading: direction }, e))
  }
  assert.ok(!alongside({ ...b.player, heading: Math.PI / 2 }, e))
  const part = runUntil(state, (b) => (b.boarding?.progress ?? 0) > 0.35)
  const f = part.voyage!.flight!,
    battle = part.voyage!.battle!
  assert.equal(battle.playerCrew, b.playerCrew)
  assert.equal(battle.enemyCrew, b.enemyCrew)
  f.player.y += 170
  for (let i = 0; i < 60; i++) stepCampaignSky(f, { helm: 0, throttle: 0 }, WORLD_STEP, battle)
  assert.deepEqual(battle.boarding, { progress: 0, locked: false })
  assert.equal(battle.enemyCrew, b.enemyCrew)
})

test('a real pursuit aligns, locks, survives a page reload and pins both hulls until the crew yields', () => {
  let state = encounter(0.6, { x: 35, y: -150 })
  state = runUntil(state, (b) => !!b.boarding?.locked)
  const leg = state.voyage!,
    id = encounterId(leg)
  assert.equal(leg.battle!.boarding?.locked, true)
  state = reload(runUntil(state, (b) => b.enemyCrew < 4.7))
  const flight = state.voyage!.flight!,
    battle = state.voyage!.battle!
  const npc = flight.traffic.find((a) => a.id === leg.hailed)!
  const positions = () => [
    flight.player.x,
    flight.player.y,
    flight.player.heading,
    npc.ship.x,
    npc.ship.y,
    npc.ship.heading,
  ]
  const invalidCommand = { type: 'resolveBattle', id, result: 'escaped', hull: battle.player.hull } as const
  assert.equal(act(state, invalidCommand), state)
  const untied = { ...battle, boarding: { progress: 0, locked: false } }
  assert.equal(checkpointFlight(state, leg.id, flight, untied), state)
  const at = positions(),
    distance = flight.distance,
    strength = battle.enemyCrew
  assert.ok(strength > 0 && strength < 4.7)
  assert.equal(fireWorldRail(flight, battle, 'port', 0), false)
  assert.equal(pushWorldContact(flight, battle), false)
  for (let i = 0; i < 900 && !battle.terminal; i++)
    stepCampaignSky(flight, { helm: 1, throttle: 3 }, WORLD_STEP, battle)
  assert.equal(battle.terminal, 'boarded')
  assert.deepEqual(positions(), at)
  assert.equal(flight.distance, distance)
  assert.equal(battle.enemyCrew, 0)
  assert.ok(battle.playerCrew > 0)
  const gold = shipIdentity(npc, flight).gold
  state = checkpointFlight(state, leg.id, flight, battle)
  const before = state.coins
  const settle = { type: 'resolveBattle', id, result: 'surrendered', hull: battle.player.hull } as const
  state = reload(act(state, settle))
  assert.equal(state.voyage!.phase, 'prize')
  assert.equal(state.voyage!.prize!.boardedGold, gold)
  assert.equal(state.coins, before)
  assert.equal(state.voyage!.flight!.traffic.find((a) => a.id === leg.hailed)!.purse, 0)
  assert.equal(act(state, settle), state)
  const scuttle = { type: 'scuttlePrize', id, crates: 2 } as const
  const manifest = worldCombatLoad(state)!.manifest,
    previous = state.cargo[manifest.good].quantity
  state = reload(act(state, scuttle))
  assert.equal(state.cargo[manifest.good].quantity, previous + 2)
  assert.ok(!state.voyage!.flight!.traffic.some((a) => a.id === leg.hailed))
  assert.equal(state.command.prizes.length, 0)
  assert.equal(act(state, scuttle), state)
})

test('wreck and boarding salvage the same purse once at half and full value', () => {
  const start = encounter(),
    leg = start.voyage!,
    flight = leg.flight!
  const target = flight.traffic.find((a) => a.id === leg.hailed)!
  // This is the raider's saved map purse. It survives role changes and is
  // separate from freight or the captain’s spendable money.
  target.purse = 18
  for (const boarded of [false, true]) {
    const sky = structuredClone(flight),
      snap = structuredClone(leg.battle!)
    if (boarded) {
      snap.boarding = { progress: 1, locked: true }
      snap.enemyCrew = 0
      snap.terminal = 'boarded'
    } else {
      snap.enemy.hull = 0
      snap.terminal = 'victory'
    }
    const ready = reload(checkpointFlight(start, leg.id, sky, snap))
    const settle = {
      type: 'resolveBattle' as const,
      id: encounterId(leg),
      hull: snap.player.hull,
      result: boarded ? ('surrendered' as const) : ('enemyWreck' as const),
    }
    const settled = reload(act(ready, settle))
    assert.equal(settled.coins, start.coins)
    assert.equal(settled.prizeCargo?.cost, boarded ? 18 : 9)
    assert.equal(act(settled, settle), settled)
  }
})

test('a fourth investment improves one signed offer; hostile deeds can lower the same skipper’s confidence', () => {
  let state = encounter(),
    id = encounterId(state.voyage!)
  state.ability = 'broker'
  state.command.perks = ['readRoom', 'articles']
  state.level = 5
  state.xp = 400
  const base = skipperTerms(state, id).chance
  state.standing = { pirates: -5 }
  const hostile = skipperTerms(state, id).chance
  assert.ok(hostile < base)
  const voyage = state.voyage
  state = act({ ...state, voyage: null }, { type: 'chooseAbility', ability: 'charter' })
  state.voyage = voyage
  assert.ok(state.command.perks.includes('charter'))
  assert.ok(Math.abs(skipperTerms(state, id).chance - Math.min(0.95, base)) < 1e-8)
})

test('the same physical purse fills an ordinary, packed or expanded hold and charges the resumed flight before a reload', () => {
  for (const [hold, sealed, taken] of [
    [12, 12, 0],
    [12, 11, 10],
    [16, 11, 28],
  ]) {
    const state = encounter(0, { x: 0, y: 29 }, hold, sealed),
      leg = state.voyage!,
      sky = leg.flight!,
      snap = leg.battle!
    sky.traffic.find((a) => a.id === leg.hailed)!.purse = 28
    snap.boarding = { progress: 1, locked: true }
    snap.enemyCrew = 0
    snap.terminal = 'boarded'
    const id = encounterId(leg)
    const ready = checkpointFlight(state, leg.id, sky, snap)
    const surrendered = reload(act(ready, { type: 'resolveBattle', id, result: 'surrendered', hull: 100 }))
    assert.equal(surrendered.voyage!.prize!.offeredGold, 28)
    assert.equal(surrendered.voyage!.prize!.boardedGold, taken)
    assert.equal(surrendered.prizeCargo?.cost ?? 0, taken)
    assert.deepEqual(surrendered.command.aboard, state.command.aboard)
    const released = reload(act(surrendered, { type: 'scuttlePrize', id, crates: 0 }))
    assert.equal(released.voyage!.flight!.load, (sealed + Math.ceil(taken / 10)) / hold)
    assert.equal(released.voyage!.phase, 'underway')
  }
})
