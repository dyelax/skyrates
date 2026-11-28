import { PORT_IDS, type PortId } from './data'
import { CITY_ECONOMY } from './city-economy'
import { WORLD_PORTS } from './world-coordinates'
import { MERCHANT_SHIPS, merchantShip } from './merchant-ships'
import { legacyPirateSeed, RAIDER_PROFILES } from './raiders'
import type { WorldFlight, WorldTraffic } from './world-flight'
import type { Point } from './battle-model'

export type Faction = PortId | 'pirates'
export type PoliticalStanding = Partial<Record<Faction,number>>
export type PoliticalCause = 'piracy' | 'rescue' | 'seizure'
export type PoliticalDeed = { kind:PoliticalCause; faction:Faction; region:PortId; ship:string; delta:number }
export interface Skirmish { attacker:string; defender:string; age:number; volleys:number }
export const factionName = (id:Faction) => id === 'pirates' ? 'Free pirates' : CITY_ECONOMY[id].district
export function factionRelation(a:Faction,b:Faction): 'allied' | 'neutral' | 'hostile' {
  if (a === b) return 'allied'
  if (a === 'pirates' || b === 'pirates') return 'hostile'
  if ((a === 'copperfall' && b === 'meridian') || (a === 'meridian' && b === 'copperfall')) return 'hostile'
  if ((a === 'sunstep' && b === 'glasshouse') || (a === 'glasshouse' && b === 'sunstep')) return 'allied'
  return 'neutral'
}
export const nearestRegion = (p:Point):PortId => PORT_IDS.reduce((best,id) =>
  Math.hypot(p.x-WORLD_PORTS[id].x,p.y-WORLD_PORTS[id].y) < Math.hypot(p.x-WORLD_PORTS[best].x,p.y-WORLD_PORTS[best].y) ? id : best)
export function homeRiskBand(p:Point) {
  return Math.min(4,Math.floor(Math.hypot(p.x-WORLD_PORTS.sunstep.x,p.y-WORLD_PORTS.sunstep.y)/8200))
}
function shipOrigin(actor:WorldTraffic,flight:WorldFlight):Point {
  return actor.local?.center ?? actor.mooring ?? WORLD_PORTS[actor.route[0] ?? flight.origin]
}
export function shipIdentity(actor:WorldTraffic,flight:WorldFlight) {
  const station = shipOrigin(actor,flight), region = actor.registry ?? actor.route[0] ?? nearestRegion(station)
  const band = actor.riskBand ?? homeRiskBand(station), roll = legacyPirateSeed(actor.id)
  const faction:Faction = actor.kind === 'raider' ? 'pirates' : region
  const level = 1 + band*2 + (roll % 2)
  const gold = actor.purse ?? (8 + band*band*8 + band*9 + ((roll >>> 3) % (15+band*5)))
  return {faction,region,level,gold}
}
export function stampShip(f:WorldFlight,actor:WorldTraffic) {
  const identity = shipIdentity(actor,f)
  actor.riskBand ??= homeRiskBand(shipOrigin(actor,f))
  actor.registry ??= identity.region
  actor.purse ??= identity.gold
}
const civicFits = {sunstep:MERCHANT_SHIPS['lane-0'],glasshouse:MERCHANT_SHIPS['lane-1'],copperfall:MERCHANT_SHIPS['lane-2'],meridian:MERCHANT_SHIPS['lane-3']}
export function civicFit(flight:WorldFlight,actor:WorldTraffic) {
  const canonical = merchantShip(actor.id)
  if (canonical) return canonical
  const fit = civicFits[shipIdentity(actor,flight).region]
  return {...fit,name:actor.name}
}
export function trafficArmament(flight:WorldFlight,actor:WorldTraffic) {
  if (actor.kind !== 'raider') return civicFit(flight,actor)
  const {level} = shipIdentity(actor,flight)
  return RAIDER_PROFILES.find(p=>p.id===actor.raiderClass) ?? RAIDER_PROFILES[level >= 7 ? 2 : level >= 4 ? 1 : 0]
}
export function engagedWithPlayer(flight:WorldFlight,actor:WorldTraffic) {
  return actor.behavior === 'pursuing' || (flight.playerTarget === actor.id && actor.behavior === 'evading')
}
export const validStanding = (v:unknown) => v === undefined || (v !== null && typeof v === 'object' &&
  !Array.isArray(v) && Object.entries(v).every(([k,n])=>(k==='pirates'||PORT_IDS.includes(k as PortId)) && Number.isInteger(n) && Math.abs(n)<=10))
