import { engagedWithPlayer } from './world-factions'
import {
  hullScreensPath,
  type HullPose,
  SHOT_SPEED,
  angleBetween,
  fireBroadside,
  gunMuzzle,
  localPoint,
  sideBearing,
  wrapAngle,
  type BowGun,
  type Gun,
  type Point,
  type Shot,
  type Side,
  type Vessel,
} from './battle-model'
import type { BattleSnapshot } from './battle-state'
import type { WorldFlight, WorldTraffic } from './world-flight'

export type MountDirection = Side | 'bow'
export interface MountAim {
  mount: MountDirection
  gun?: Gun
  muzzle: Point
  bearing: number
  turn: number
  target: string
}
type Target = { id: string; pose: Point & { vx: number; vy: number } }
export function fitBowGun(rating: number, quick = false): BowGun {
  return { rating, cooldown: 0, reload: (4.4 - 0.4 * (rating - 1)) * (quick ? 0.8 : 1) }
}

export function engagedTarget(sky: WorldFlight, actor: WorldTraffic, battle: BattleSnapshot) {
  return actor.behavior !== 'struck' && (actor.id === battle.worldActor || engagedWithPlayer(sky, actor))
}

function aimAt(
  muzzle: Point,
  center: number,
  direction: MountDirection,
  range: number,
  targets: Target[],
  screens: HullPose[],
  gun?: Gun,
): MountAim | undefined {
  const arc = ((direction === 'bow' ? 32 : 28) * Math.PI) / 180
  let best: MountAim | undefined,
    bestScore = Infinity
  for (const target of targets) {
    const dx = target.pose.x - muzzle.x,
      dy = target.pose.y - muzzle.y,
      distance = Math.hypot(dx, dy)
    if (distance > range || distance < 2) continue
    const angle = wrapAngle(Math.atan2(dy, dx) - center)
    if (Math.abs(angle) > arc) continue
    const score = Math.abs(angle) / arc + (0.36 * distance) / range
    if (score >= bestScore) continue
    const lead = Math.min(1.1, distance / SHOT_SPEED)
    const future = { x: target.pose.x + lead * target.pose.vx, y: target.pose.y + lead * target.pose.vy }
    const turn = Math.min(arc, Math.max(-arc, wrapAngle(angleBetween(muzzle, future) - center)))
    if (screens.some((p) => hullScreensPath(muzzle, center + turn, distance, p))) continue
    bestScore = score
    best = { mount: direction, gun, muzzle, turn, bearing: center + turn, target: target.id }
  }
  return best
}

export function bearingMounts(ship: Vessel, targets: Target[], screens: HullPose[] = []): MountAim[] {
  const aims: MountAim[] = []
  const bow = ship.bowGun
  if (bow && bow.cooldown <= 0) {
    const aim = aimAt(localPoint(ship, 41, 0), ship.heading, 'bow', 425 + 45 * (bow.rating - 1), targets, screens)
    if (aim) aims.push(aim)
  }
  for (const gun of ship.guns) {
    if (gun.cooldown > 0 || gun.salvoIn !== undefined) continue
    const aim = aimAt(gunMuzzle(ship, gun), sideBearing(ship, gun.side), gun.side, 495, targets, screens, gun)
    if (aim) aims.push(aim)
  }
  return aims
}

export function worldMounts(sky: WorldFlight, battle: BattleSnapshot): MountAim[] {
  if (
    battle.terminal ||
    !battle.player.hull ||
    !battle.enemy.hull ||
    battle.boarding?.locked ||
    !battle.worldActor
  )
    return []
  const targets: Target[] = [],
    screens: HullPose[] = []
  for (const actor of sky.traffic) {
    if (Math.hypot(actor.ship.x - battle.player.x, actor.ship.y - battle.player.y) > 610) continue
    if (engagedTarget(sky, actor, battle)) targets.push({ id: actor.id, pose: actor.ship })
    else screens.push(actor.ship)
  }
  return bearingMounts(battle.player, targets, screens)
}

export function dischargeMounts(ship: Vessel, aims: MountAim[], tier: number): Shot[] {
  const shots: Shot[] = []
  const bow = aims.find((a) => a.mount === 'bow')
  if (ship.bowGun && bow && ship.bowGun.cooldown <= 0) {
    const x = Math.cos(bow.bearing),
      y = Math.sin(bow.bearing)
    shots.push({
      ...bow.muzzle,
      vx: x * SHOT_SPEED,
      vy: y * SHOT_SPEED,
      damage: 16 + 4 * (ship.bowGun.rating - 1),
      lifetime: 2.05,
    })
    ship.bowGun.cooldown = ship.bowGun.reload
    ship.vx -= x * 1.5
    ship.vy -= y * 1.5
  }
  const turns = new Map<Gun, number>()
  for (const aim of aims) if (aim.gun) turns.set(aim.gun, aim.turn)
  for (const side of ['port', 'starboard'] as const) shots.push(...fireBroadside(ship, side, tier, turns))
  return shots
}

export function fireOnBearing(sky: WorldFlight, battle: BattleSnapshot, tier: number) {
  const aims = worldMounts(sky, battle)
  if (!aims.length) return false
  const shots = dischargeMounts(battle.player, aims, tier)
  for (const shot of shots) battle.projectiles.push({ ...shot, enemy: false })
  sky.player.vx = battle.player.vx
  sky.player.vy = battle.player.vy
  sky.player.angularSpeed = battle.player.angularSpeed
  return shots.length > 0
}
