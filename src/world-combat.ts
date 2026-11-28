import {advanceWorldWrecks, currentWreckLoad, dropWorldWreck, type WreckHold} from './world-wrecks'
import {
  advanceBroadside,
  buildOpponent,
  fireBroadside,
  hitsShip,
  moveShot,
  type BattleOpponent,
  type Side,
  type Vessel,
} from './battle-model'
import type { BattleSnapshot } from './battle-state'
import { alongside, prepareBoarding } from './campaign-boarding'
import { combatEnding, contactStep, exchangeBlows, hullContact } from './contact-combat'
import { collectCargo, launchCargo, recovered, type SalvageLoad } from './salvage'
import { trafficArmament } from './world-factions'
import { bearingMounts, dischargeMounts, engagedTarget, fitBowGun } from './world-gunnery'
import {
  retireWorldContact,
  stepWorldFlight,
  type Throttle,
  type WorldFlight,
  type WorldPose,
} from './world-flight'

const field = { left: -1e8, width: 1e8, top: -1e8, bottom: 1e8 }

export function launchWorldCombat(
  sky: WorldFlight,
  target: string,
  player: Vessel,
  crew: number,
  opponent: BattleOpponent,
  prior?: BattleSnapshot,
): BattleSnapshot | undefined {
  const actor = sky.traffic.find((ship) => ship.id === target)
  if (!actor) return
  if (prior?.worldActor === target) return prior
  const foe = buildOpponent(actor.ship, actor.ship.heading, opponent)
  if (opponent.bowRating) foe.bowGun = fitBowGun(opponent.bowRating)
  if (!prior) {
    Object.assign(player, sky.player)
    Object.assign(foe, actor.ship)
    return {
      version: 1,
      worldActor: target,
      player,
      enemy: foe,
      playerCrew: crew,
      enemyCrew: opponent.crew,
      area: { top: field.top, bottom: field.bottom },
      contact: { armed: true, clearSeconds: 0.4 },
      boarding: { progress: 0, locked: false },
      projectiles: [],
      aiDelay: 0.7,
      course: null,
      intercepting: false,
      escaping: false,
      terminal: null,
    }
  }
  // An old range save contains genuine live damage, shots, gun timers and cargo.
  // Translate that scene once, anchoring the captain to the reconstructed physical hail.
  const battle = structuredClone(prior)
  const dx = sky.player.x - battle.player.x,
    dy = sky.player.y - battle.player.y
  for (const p of [
    battle.player,
    battle.enemy,
    ...battle.projectiles,
    ...(battle.salvage?.crates ?? []),
    ...(battle.course ? [battle.course] : []),
  ]) {
    p.x += dx
    p.y += dy
  }
  battle.worldActor = target
  battle.area = { top: field.top, bottom: field.bottom }
  copyMotion(battle.player, sky.player)
  copyMotion(battle.enemy, actor.ship)
  return battle
}

function copyMotion(from: Vessel, to: WorldPose) {
  to.x = from.x
  to.y = from.y
  to.vx = from.vx
  to.vy = from.vy
  to.heading = from.heading
  to.angularSpeed = from.angularSpeed
  to.heel = from.heel
  to.throttle = from.throttle as Throttle
}
function fire(battle: BattleSnapshot, vessel: Vessel, side: Side, tier: number, enemy: boolean) {
  const shots = fireBroadside(vessel, side, tier)
  battle.projectiles.push(...shots.map((shot) => ({ ...shot, enemy })))
  return shots.length > 0
}
export function fireWorldRail(flight: WorldFlight, battle: BattleSnapshot, side: Side, tier: number): boolean {
  if (battle.terminal || battle.boarding?.locked || !battle.worldActor) return false
  Object.assign(battle.player, flight.player)
  const fired = fire(battle, battle.player, side, tier, false)
  if (fired) copyMotion(battle.player, flight.player)
  return fired
}
export function pushWorldContact(flight: WorldFlight, battle: BattleSnapshot): boolean {
  const other = flight.traffic.find((actor) => actor.id === battle.worldActor)
  if (battle.terminal || battle.boarding?.locked || !other) return false
  const rails = hullContact(battle.player, battle.enemy)
  if (rails.gap > 5) return false
  flight.player.vx -= rails.nx * 45
  flight.player.vy -= rails.ny * 45
  other.ship.vx += rails.nx * 30
  other.ship.vy += rails.ny * 30
  return true
}

function advanceGuns(battle: BattleSnapshot, vessel: Vessel, tier: number, enemy: boolean, dt: number) {
  if (vessel.bowGun) vessel.bowGun.cooldown = Math.max(0, vessel.bowGun.cooldown - dt)
  for (const gun of vessel.guns) {
    gun.cooldown = gun.cooldown <= dt + 1e-9 ? 0 : gun.cooldown - dt
    if (battle.boarding?.locked || !vessel.hull) {
      delete gun.salvoIn
      delete gun.orderedTurn
    }
  }
  for (const shot of advanceBroadside(vessel, dt, tier)) battle.projectiles.push({ ...shot, enemy })
}

function supportingFire(sky: WorldFlight, battle: BattleSnapshot, dt: number) {
  for (const actor of sky.traffic) {
    if (
      actor.id === battle.worldActor ||
      !engagedTarget(sky, actor, battle) ||
      Math.hypot(actor.ship.x - sky.player.x, actor.ship.y - sky.player.y) > 575
    )
      continue
    let guns = battle.support?.find((s) => s.id === actor.id)
    if (!guns) {
      const fit = trafficArmament(sky, actor)
      if (!fit.cannons) continue
      const vessel = buildOpponent(actor.ship, actor.ship.heading, fit)
      if ('bowRating' in fit && fit.bowRating) vessel.bowGun = fitBowGun(fit.bowRating)
      guns = { id: actor.id, vessel, nextOrder: 0.9 }
      ;(battle.support ??= []).push(guns)
    }
    Object.assign(guns.vessel, actor.ship)
    guns.vessel.hull = Math.max(0, guns.vessel.maxHull - (actor.wounds ?? 0))
    advanceGuns(battle, guns.vessel, 0, true, dt)
    guns.nextOrder = Math.max(0, guns.nextOrder - dt)
    if (guns.nextOrder || battle.boarding?.locked || !battle.enemy.hull) continue
    const screens = sky.traffic.filter((a) => a !== actor).map((a) => a.ship)
    const aims = bearingMounts(guns.vessel, [{ id: 'player', pose: battle.player }], screens)
    for (const shot of dischargeMounts(guns.vessel, aims, 0)) battle.projectiles.push({ ...shot, enemy: true })
    copyMotion(guns.vessel, actor.ship)
    guns.nextOrder = aims.length ? 1.6 : 0.12
  }
}
function fightTick(
  sky: WorldFlight,
  battle: BattleSnapshot,
  tier: number,
  load: SalvageLoad | undefined,
  dt: number,
) {
  const other = sky.traffic.find((actor) => actor.id === battle.worldActor)
  if (!other) return
  Object.assign(battle.player, sky.player)
  if (battle.terminal) {
    if (battle.salvage && load) {
      collectCargo(battle.salvage, load, sky.player, sky.weather.wind, field, dt)
      if (load.capacity) sky.load = (load.capacity - load.free + recovered(battle.salvage)) / load.capacity
    }
    return
  }
  Object.assign(battle.enemy, other.ship)
  const { player, enemy } = battle
  const boarding = (battle.boarding ??= { progress: 0, locked: false })
  advanceGuns(battle, player, tier, false, dt)
  advanceGuns(battle, enemy, 0, true, dt)
  supportingFire(sky, battle, dt)
  battle.aiDelay -= dt
  if (enemy.hull > 0 && !boarding.locked && battle.aiDelay <= 0 && other.behavior !== 'evading') {
    const aims = bearingMounts(enemy, [{ id: 'player', pose: player }])
    const shots = dischargeMounts(enemy, aims, 0)
    if (shots.length) {
      battle.projectiles.push(...shots.map((shot) => ({ ...shot, enemy: true })))
      battle.aiDelay = 1.6
    }
  }
  for (let i = battle.projectiles.length - 1; i >= 0; i--) {
    const shot = battle.projectiles[i]
    moveShot(shot, dt, sky.weather.wind)
    let hit = false
    if (shot.enemy) {
      hit = hitsShip(shot, player)
      if (hit) player.hull = Math.max(0, player.hull - shot.damage)
    } else {
      for (const target of sky.traffic) {
        if (!hitsShip(shot, target.ship)) continue
        hit = true
        if (target.id === battle.worldActor) enemy.hull = Math.max(0, enemy.hull - shot.damage)
        else if (engagedTarget(sky, target, battle)) {
          target.wounds = (target.wounds ?? 0) + shot.damage
          if (target.wounds >= trafficArmament(sky,target).hull) {
            dropWorldWreck(sky,target)
            retireWorldContact(sky,target.id)
          }
        }
        // A crossing neutral blocks the shot without declaring piracy on its captain.
        break
      }
    }
    if (hit || shot.lifetime <= 0) battle.projectiles.splice(i, 1)
  }
  const crew = { player: battle.playerCrew, enemy: battle.enemyCrew }
  if (!boarding.locked) {
    if (player.hull && enemy.hull) contactStep(player, enemy, crew, battle.contact, dt, false)
    if (player.hull > 0 && enemy.hull > 0) prepareBoarding(boarding, alongside(player, enemy), dt, battle.lineHandling)
    if (boarding.locked) {
      for (const ship of [player, enemy]) {
        ship.vx = 0
        ship.vy = 0
        ship.angularSpeed = 0
        ship.heel = 0
        ship.throttle = 0
        for (const gun of ship.guns) {
          delete gun.salvoIn
          delete gun.orderedTurn
        }
      }
    }
  } else if (player.hull > 0 && enemy.hull > 0) {
    exchangeBlows(crew, dt)
  }
  battle.playerCrew = crew.player
  battle.enemyCrew = crew.enemy
  copyMotion(player, sky.player)
  copyMotion(enemy, other.ship)
  battle.terminal = combatEnding(player, enemy, crew)
  if (
    battle.terminal === 'victory' &&
    sky.traffic.some((actor) => actor !== other && engagedTarget(sky, actor, battle)) &&
    (battle.projectiles.some((shot) => !shot.enemy) || player.guns.some((g) => g.salvoIn !== undefined))
  ) {
    other.behavior = 'struck'
    battle.terminal = null
  }
  if (!battle.terminal && other.behavior === 'sailing' && sky.spentIds.includes(other.id))
    battle.terminal = 'escaped'
  if (battle.terminal) {
    if (battle.terminal === 'victory' && load) {
      battle.salvage = launchCargo('raider-1', load.manifest, player, enemy, field)
      if (load.free <= 0) battle.salvage.remaining = 0
    }
    if (battle.terminal !== 'escaped') other.behavior = 'struck'
  }
}
export function stepCampaignSky(
  flight: WorldFlight,
  input: { helm: number; throttle: Throttle },
  seconds: number,
  battle?: BattleSnapshot,
  gunTier = 0,
  load?: SalvageLoad,
  hold?: WreckHold,
) {
  stepWorldFlight(
    flight,
    input,
    seconds,
    battle || (hold && flight.wrecks?.length) ? (dt) => {
      const available = load && hold && flight.wrecks?.length ? {...load,free:currentWreckLoad(flight,hold).free} : load
      if (battle) fightTick(flight,battle,gunTier,available,dt)
      if (hold) advanceWorldWrecks(flight,hold,battle?.salvage ? recovered(battle.salvage) : 0)
    } : undefined,
    () => (battle?.boarding?.locked && !battle.salvage ? battle.worldActor : undefined),
  )
}
