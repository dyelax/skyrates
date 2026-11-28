import type { BoardingState } from './campaign-boarding'
import { GUN_POSITIONS } from './drill'
import { validSalvage, type SalvageState } from './salvage'
import type { Point, Shot, Vessel } from './battle-model'

export const BATTLE_ENDINGS = ['victory', 'defeat', 'escaped', 'boarded', 'yielded', 'withdrawn', 'mutualWreck'] as const
export type BattleEnding = typeof BATTLE_ENDINGS[number]

export interface ContactClock {
  armed: boolean
  clearSeconds: number
}

export interface BattleSnapshot {
  version: 1
  lineHandling?: number
  worldActor?: string
  player: Vessel
  enemy: Vessel
  support?: {id:string; vessel:Vessel; nextOrder:number}[]
  playerCrew: number
  enemyCrew: number
  area: { top: number; bottom: number }
  boarding?: BoardingState
  contact: ContactClock
  projectiles: (Shot & { enemy: boolean })[]
  aiDelay: number
  course: Point | null
  intercepting: boolean
  escaping: boolean
  windSight?: boolean // Retired control in version 1 saves.
  salvage?: SalvageState
  terminal: BattleEnding | null
}

const record = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const nonnegative = (v: unknown): v is number => finite(v) && v >= 0
const point = (v: unknown) => record(v) && finite(v.x) && finite(v.y)

function vessel(v: unknown,unarmed=false): boolean {
  return record(v) && point(v) && [v.vx, v.vy, v.heading, v.angularSpeed, v.heel].every(finite)
    && nonnegative(v.hull) && finite(v.maxHull) && v.maxHull > 0 && v.hull <= v.maxHull
    && nonnegative(v.throttle) && Number.isInteger(v.throttle) && v.throttle <= 3
    && (v.bowGun === undefined || (record(v.bowGun) && finite(v.bowGun.rating) && [1, 2, 3].includes(v.bowGun.rating) && nonnegative(v.bowGun.cooldown) && finite(v.bowGun.reload) && v.bowGun.reload > 0))
    && Array.isArray(v.guns) && v.guns.length >= (unarmed?0:1) && v.guns.length <= GUN_POSITIONS.length
    && v.guns.every(g => record(g) && (g.side === 'port' || g.side === 'starboard')
      && (nonnegative(g.station) && Number.isInteger(g.station) && g.station < GUN_POSITIONS.length / 2) && nonnegative(g.cooldown) && finite(g.reload) && g.reload > 0
      && (g.orderedTurn === undefined || (finite(g.orderedTurn) && Math.abs(g.orderedTurn) <= Math.PI && g.salvoIn !== undefined))
      && (g.salvoIn === undefined || (nonnegative(g.salvoIn) && g.salvoIn <= 1)))
}

export function validBattleSnapshot(v: unknown): v is BattleSnapshot {
  return record(v) && v.version === 1 && (v.worldActor === undefined || typeof v.worldActor === 'string' && v.worldActor.length > 0 && v.worldActor.length <= 100) && vessel(v.player) && vessel(v.enemy,typeof v.worldActor === 'string')
    && (v.support === undefined || (Array.isArray(v.support) && v.support.length <= 128 &&
      v.support.every(s => record(s) && typeof s.id === 'string' && s.id.length > 0 && s.id.length <= 100 && vessel(s.vessel, true) && nonnegative(s.nextOrder))))
    && nonnegative(v.playerCrew) && nonnegative(v.enemyCrew)
    && record(v.area) && finite(v.area.top) && finite(v.area.bottom) && v.area.bottom > v.area.top
    && (v.lineHandling === undefined || (finite(v.lineHandling) && Number.isInteger(v.lineHandling) && v.lineHandling>=1 && v.lineHandling<=3))
    && (v.boarding === undefined || (record(v.boarding) && nonnegative(v.boarding.progress) && v.boarding.progress <= 1 &&
      typeof v.boarding.locked === 'boolean' && (v.boarding.locked === (v.boarding.progress === 1))))
    && record(v.contact) && typeof v.contact.armed === 'boolean' && nonnegative(v.contact.clearSeconds)
    && Array.isArray(v.projectiles) && v.projectiles.length <= 256 && v.projectiles.every(s =>
      record(s) && point(s) && finite(s.vx) && finite(s.vy) && nonnegative(s.damage) && nonnegative(s.lifetime) && typeof s.enemy === 'boolean')
    && finite(v.aiDelay) && (v.course === null || point(v.course))
    && [v.intercepting, v.escaping].every(f => typeof f === 'boolean')
    && (v.windSight === undefined || typeof v.windSight === 'boolean')
    && (v.salvage === undefined || (v.terminal === 'victory' && validSalvage(v.salvage)))
    && (v.terminal === null || BATTLE_ENDINGS.includes(v.terminal as BattleEnding))
}
