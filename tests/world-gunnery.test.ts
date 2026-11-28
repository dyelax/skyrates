import assert from 'node:assert/strict'
import test from 'node:test'
import { buildShip } from '../src/battle-model'
import { validBattleSnapshot } from '../src/battle-state'
import { campaignGunneryTrial } from '../src/gunnery-trial'
import { act, checkpointFlight, initialState, loadGame, upgradeOffer } from '../src/model'
import { stepCampaignSky } from '../src/world-combat'
import { WORLD_STEP } from '../src/world-flight'
import { bearingMounts, fireOnBearing, fitBowGun, worldMounts } from '../src/world-gunnery'
import type { WeatherReport } from '../src/weather'

const calm: WeatherReport = {
  kind: 'clear',
  season: 'spring',
  wind: { x: 0, y: 0 },
  severity: 0,
  summary: 'Clear skies',
  bearing: 'calm',
  knots: 0,
}
const trial = () => {
  const state = campaignGunneryTrial('sunstep', calm),
    leg = state.voyage!,
    sky = leg.flight!,
    battle = leg.battle!
  return { state, leg, sky, battle }
}
test('campaign crossfire spends one bow and two starboard barrels across two ships, preserving port, actual hits and the delayed shot over reload', () => {
  const { state, leg, sky, battle } = trial()
  const aims = worldMounts(sky, battle)
  assert.deepEqual(
    aims.map(({ mount, target }) => [mount, target]),
    [
      ['bow', battle.worldActor],
      ['starboard', 'lane-4'],
      ['starboard', 'lane-4'],
    ],
  )
  assert.equal(fireOnBearing(sky, battle, state.ship.guns), true)
  assert.equal(fireOnBearing(sky, battle, state.ship.guns), false)
  assert.equal(battle.projectiles.length, 2)
  assert.equal(battle.player.guns.filter((g) => g.salvoIn !== undefined).length, 1)
  assert.ok(battle.player.guns.filter((g) => g.side === 'port').every((g) => g.cooldown === 0))
  assert.ok(validBattleSnapshot(battle))
  const saved = loadGame({ getItem: () => JSON.stringify(checkpointFlight(state, leg.id, sky, battle)) })
  const restored = saved.voyage!.battle!
  assert.deepEqual(restored.player.guns, battle.player.guns)
  assert.deepEqual(restored.player.bowGun, battle.player.bowGun)
  const resumed = saved.voyage!.flight!
  for (let i = 0; i < 41; i++)
    stepCampaignSky(resumed, { helm: 0, throttle: 0 }, WORLD_STEP, restored, state.ship.guns)
  assert.equal(restored.enemy.hull, restored.enemy.maxHull - 16)
  assert.equal(resumed.traffic.find((a) => a.id === 'lane-4')!.wounds, 48)
  assert.ok(restored.player.guns.every((g) => g.salvoIn === undefined))
})

test('a passing neutral screens a valid target and takes no damage when it drifts across a committed shot', () => {
  const { sky, battle } = trial()
  const lead = sky.traffic.find((a) => a.id === battle.worldActor)!
  const neutral = structuredClone(lead)
  Object.assign(neutral, { id: 'local-merchant', kind: 'merchant', behavior: 'sailing', disposition: 'passing' })
  neutral.ship.x = sky.player.x
  neutral.ship.y = sky.player.y - 86
  sky.traffic.push(neutral)
  assert.deepEqual(
    worldMounts(sky, battle).map((a) => a.mount),
    ['starboard', 'starboard'],
  )
  neutral.ship.x += 400
  assert.equal(fireOnBearing(sky, battle, 3), true)
  neutral.ship.x -= 400
  for (let i = 0; i < 38; i++) stepCampaignSky(sky, { helm: 0, throttle: 0 }, WORLD_STEP, battle, 3)
  assert.equal(neutral.wounds, undefined)
  assert.equal(lead.id, battle.worldActor)
  assert.equal(battle.enemy.hull, battle.enemy.maxHull)
})

test('secondary hull uses its own scout fit and retires exactly once after a lethal hit', () => {
  const { sky, battle } = trial()
  const actor = sky.traffic.find((a) => a.id === 'lane-4')!
  actor.wounds = 60
  fireOnBearing(sky, battle, 3)
  for (let i = 0; i < 65; i++) stepCampaignSky(sky, { helm: 0, throttle: 0 }, WORLD_STEP, battle, 3)
  assert.ok(!sky.traffic.some((a) => a.id === actor.id))
  assert.equal(sky.spentIds.filter((id) => id === actor.id).length, 1)
  assert.equal(battle.terminal, null)
})

test('range, angle and individual reload determine eligibility, including nearly aligned rails and upgraded bow reach', () => {
  const ship = buildShip({ x: 0, y: 0 }, 0, 3, 0)
  ship.bowGun = fitBowGun(1)
  const target = (x: number, y: number) => [{ id: 'foe', pose: { x, y, vx: 0, vy: 0 } }]
  assert.deepEqual(
    bearingMounts(ship, target(150, 32)).map((a) => a.mount),
    ['bow'],
  )
  assert.equal(bearingMounts(ship, target(135, 123)).length, 0)
  assert.equal(bearingMounts(ship, target(487, 0)).length, 0)
  ship.bowGun = fitBowGun(3)
  assert.deepEqual(
    bearingMounts(ship, target(487, 0)).map((a) => a.mount),
    ['bow'],
  )
  ship.guns.find((g) => g.side === 'starboard')!.cooldown = 0.01
  assert.deepEqual(
    bearingMounts(ship, target(60, 165)).map((a) => a.mount),
    ['starboard'],
  )
  assert.equal(bearingMounts(ship, target(850, 140)).length, 0)
})

test('Copperfall installs and upgrades an independent chaser, with a capped level that survives saving', () => {
  let s = initialState(9)
  s.coins = 1200
  assert.equal(act(s, { type: 'upgrade', upgrade: 'chaser' }), s)
  s.port = 'copperfall'
  s.pricesSeen.copperfall = structuredClone(s.pricesSeen.sunstep)
  for (const [i, cost] of [85, 145, 235].entries()) {
    assert.equal(upgradeOffer(s, 'chaser').cost, cost)
    s = act(s, { type: 'upgrade', upgrade: 'chaser' })
    assert.equal(s.ship.bowRating, i + 1)
  }
  assert.equal(s.ship.cannons, 1)
  assert.equal(s.ship.guns, 0)
  assert.equal(s.coins, 735)
  assert.equal(act(s, { type: 'upgrade', upgrade: 'chaser' }), s)
  assert.equal(loadGame({ getItem: () => JSON.stringify(s) }).ship.bowRating, 3)
  assert.ok(fitBowGun(3).reload < fitBowGun(1).reload)
})

test('a lethal bow hit finishes its ordered secondary volley before settlement', () => {
  const { sky, battle } = trial()
  const lead = sky.traffic.find((a) => a.id === battle.worldActor)!
  lead.ship.y = sky.player.y - 90
  battle.enemy.hull = 1
  assert.ok(fireOnBearing(sky, battle, 3))
  for (let i = 0; i < 75; i++) stepCampaignSky(sky, { helm: 0, throttle: 0 }, WORLD_STEP, battle, 3)
  assert.equal(battle.terminal, 'victory')
  assert.equal(sky.traffic.find((a) => a.id === 'lane-4')!.wounds, 48)
})

test('supporting ships use fitted mounts and retain their reload across a checkpoint', () => {
  const { state, leg, sky, battle } = trial()
  for (let i = 0; i < 90; i++) stepCampaignSky(sky, { helm: 0, throttle: 0 }, WORLD_STEP, battle, 3)
  const wing = battle.support?.find((s) => s.id === 'lane-4')
  assert.ok(wing)
  assert.equal(wing.vessel.guns.length, 1)
  assert.ok(wing.vessel.guns[0].cooldown > 0)
  assert.ok(validBattleSnapshot(battle))
  const restored = loadGame({ getItem: () => JSON.stringify(checkpointFlight(state, leg.id, sky, battle)) })
  assert.deepEqual(restored.voyage?.battle?.support, battle.support)
})

test('locked boarding cancels the remaining ordered side gun without erasing balls in flight', () => {
  const { sky, battle } = trial()
  fireOnBearing(sky, battle, 3)
  battle.boarding = { progress: 1, locked: true }
  const airborne = battle.projectiles.length
  stepCampaignSky(sky, { helm: 0, throttle: 0 }, WORLD_STEP, battle, 3)
  assert.equal(battle.projectiles.length, airborne)
  assert.ok(battle.player.guns.every((g) => g.salvoIn === undefined && g.orderedTurn === undefined))
  assert.equal(fireOnBearing(sky, battle, 3), false)
  assert.ok(validBattleSnapshot(battle))
})
