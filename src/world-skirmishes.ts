import { WORLD_PORTS } from './world-coordinates'
import { civicFit, factionRelation, shipIdentity, stampShip, trafficArmament } from './world-factions'
import type { WorldFlight, WorldTraffic } from './world-flight'

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const guarding = (f: WorldFlight, a: WorldTraffic) => a.kind === 'merchant' && civicFit(f, a).cannons > 0
const civicEnemy = (f: WorldFlight, a: WorldTraffic) =>
  guarding(f, a) && (f.standing?.[shipIdentity(a, f).faction] ?? 0) <= -3
export function nearbyRescue(f: WorldFlight) {
  if (f.safe || f.playerTarget || !f.skirmish) return
  const { attacker, defender } = f.skirmish
  const foe = f.traffic.find((a) => a.id === attacker),
    victim = f.traffic.find((a) => a.id === defender)
  if (foe && victim && distance(f.player, foe.ship) <= 410 && distance(f.player, victim.ship) <= 540)
    return { foe, victim }
}
export function joinRescue(f: WorldFlight, id: string) {
  const incident = nearbyRescue(f)
  if (!incident || incident.foe.id !== id) return
  incident.foe.disposition = 'hostile'
  incident.foe.behavior = 'pursuing'
  incident.foe.clearSeconds = 0
  f.playerTarget = id
  f.protecting = incident.victim.id
  endSkirmish(f)
  return incident.victim.id
}
function endSkirmish(f: WorldFlight) {
  delete f.skirmish
  f.quietUntil = (f.skyTimeAtDeparture ?? 0) + f.elapsed + 52
}
export function npcOpponent(f: WorldFlight, actor: WorldTraffic) {
  const fight = f.skirmish
  if (!fight) return
  if (fight.attacker === actor.id) return f.traffic.find((a) => a.id === fight.defender)
  if (fight.defender === actor.id) return f.traffic.find((a) => a.id === fight.attacker)
}
// Called once per simulation second. Only traffic within sight of the flight
// needs pair matching. Ships away from the player keep their ordinary schedules.
export function worldPoliticsTick(f: WorldFlight) {
  for (const a of f.traffic) stampShip(f, a)
  if (f.safe) return
  const near = f.traffic.filter(
    (a) => distance(a.ship, f.player) < 850 && !f.spentIds.includes(a.id) && a.behavior !== 'struck',
  )
  for (const a of near) {
    if (civicEnemy(f, a)) a.disposition = 'hostile'
    if (
      f.playerTarget &&
      a.id !== f.playerTarget &&
      distance(a.ship, f.player) < 195 &&
      a.disposition === 'hostile'
    ) {
      a.behavior = 'pursuing'
    }
  }
  if (f.playerTarget) return
  const clash = f.skirmish
  if (clash) {
    const attacker = near.find((a) => a.id === clash.attacker),
      victim = near.find((a) => a.id === clash.defender)
    if (!attacker || !victim || distance(attacker.ship, victim.ship) > 550 || clash.age >= 90)
      return endSkirmish(f)
    clash.age++
    if (clash.age % 3 || distance(attacker.ship, victim.ship) > 295) return
    clash.volleys++
    clash.firedAt = f.elapsed
    const defenderFit = trafficArmament(f, victim)
    const attackerFit = trafficArmament(f, attacker)
    victim.wounds = (victim.wounds ?? 0) + 4 + attackerFit.cannons
    if (defenderFit.cannons) attacker.wounds = (attacker.wounds ?? 0) + 2 + defenderFit.cannons
    const sunk = [victim, attacker].filter((a) => (a.wounds ?? 0) >= trafficArmament(f, a).hull)
    for (const a of sunk) {
      f.traffic = f.traffic.filter((t) => t !== a)
      if (!f.spentIds.includes(a.id)) f.spentIds.push(a.id)
      if (f.contactId === a.id) f.contactId = null
    }
    if (sunk.length) endSkirmish(f)
    return
  }
  if (
    (f.quietUntil ?? 0) > (f.skyTimeAtDeparture ?? 0) + f.elapsed ||
    f.cooldown > 0 ||
    Object.values(WORLD_PORTS).some((p) => distance(p, f.player) < 660)
  )
    return
  // The named toll and tender remain available for the quoted encounter.
  const candidates = near.filter(
    (a) => a.id !== f.contactId && a.kind !== 'tender' && ['sailing', 'watching'].includes(a.behavior),
  )
  for (const attacker of candidates) {
    if (attacker.kind !== 'raider' && !guarding(f, attacker)) continue
    const victim = candidates.find(
      (b) =>
        b !== attacker &&
        b.kind === 'merchant' &&
        distance(b.ship, attacker.ship) < 290 &&
        factionRelation(shipIdentity(attacker, f).faction, shipIdentity(b, f).faction) === 'hostile',
    )
    if (victim) {
      f.skirmish = { attacker: attacker.id, defender: victim.id, age: 0, volleys: 0 }
      attacker.behavior = 'sailing'
      victim.behavior = 'sailing'
      return
    }
  }
}
