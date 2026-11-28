import { servingGrade } from './crew-specialties'
import { GOOD_IDS, type GoodId } from './data'
import { PRIZE_VALUE_PER_SPACE, cargoUsed } from './harbor-stores'
import type { GameState } from './model'
import { prizeManifest } from './prize-command'
import { legacyPirateSeed } from './raiders'
import { dropCount, fallingPoint, launchCargo, SALVAGE_SECONDS, type SalvageCrate } from './salvage'
import { shipIdentity, trafficArmament } from './world-factions'
import type { WorldFlight, WorldTraffic } from './world-flight'

const skyArea = { left: -1e8, width: 1e8, top: -1e8, bottom: 1e8 }
export interface WorldWreck {
  id: string
  name: string
  good: GoodId
  quote: number
  landed: number
  droppedAt: number
  /** First float holds the prize chest; following floats hold trade freight. */
  crates: SalvageCrate[]
}
const freightCount = (w: WorldWreck) => w.crates.slice(1).filter((c) => c.taken).length
export function wreckStock(f: WorldFlight, a: WorldTraffic) {
  const fit = trafficArmament(f, a)
  const manifest =
    'cargo' in fit ? fit.cargo : prizeManifest({ pirateSeed: f.seed }, fit.id, legacyPirateSeed(a.id))
  return { manifest, quote: Math.floor(shipIdentity(a, f).gold / 2) }
}
export function dropWorldWreck(f: WorldFlight, a: WorldTraffic) {
  const { manifest, quote } = wreckStock(f, a)
  const cargo = launchCargo(a.id, manifest, f.player, a.ship, skyArea)
  ;(f.wrecks ??= []).push({
    id: a.id,
    name: a.name,
    good: manifest.good,
    quote,
    landed: 0,
    droppedAt: f.elapsed,
    crates: [{ x: a.ship.x, y: a.ship.y, taken: quote === 0 }, ...cargo.crates],
  })
}
export const wreckRemaining = (f: WorldFlight, w: WorldWreck) =>
  Math.max(0, SALVAGE_SECONDS - (f.elapsed - w.droppedAt))
export const wreckPoint = (f: WorldFlight, w: WorldWreck, i: number) =>
  fallingPoint(w.crates[i], wreckRemaining(f, w), f.weather.wind, skyArea)

export function validWorldWrecks(v: unknown, elapsed: number, spent: string[]) {
  if (v === undefined) return true
  if (!Array.isArray(v) || v.length > 256 || new Set(v.map((w) => w?.id)).size !== v.length) return false
  return v.every(
    (w) =>
      w &&
      typeof w.id === 'string' &&
      spent.includes(w.id) &&
      typeof w.name === 'string' &&
      GOOD_IDS.includes(w.good) &&
      Number.isSafeInteger(w.quote) &&
      w.quote >= 0 &&
      Number.isSafeInteger(w.landed) &&
      w.landed >= 0 &&
      w.landed <= w.quote &&
      Number.isFinite(w.droppedAt) &&
      w.droppedAt >= 0 &&
      w.droppedAt <= elapsed &&
      Array.isArray(w.crates) &&
      w.crates.length >= 2 &&
      w.crates.length <= 4 &&
      w.crates.every(
        (c: SalvageCrate) =>
          c && Number.isFinite(c.x) && Number.isFinite(c.y) && typeof c.taken === 'boolean',
      ) &&
      (w.crates[0].taken ? w.landed > 0 || w.quote === 0 : w.landed === 0),
  )
}

/** Only a newly retired fighting hull can introduce a receipt. Its original
 * flag, manifest, purse, drop positions and collected items survive reloads. */
export function validWreckChanges(before: WorldFlight, after: WorldFlight, primary?: string) {
  for (const old of before.wrecks ?? []) {
    const w = after.wrecks?.find((item) => item.id === old.id)
    if (!w) {
      if (wreckRemaining(after, old) > 0 && old.crates.some((c) => !c.taken)) return false
      continue
    }
    if (!wreckRemaining(before, old) && (w.landed !== old.landed || freightCount(w) !== freightCount(old)))
      return false
    if (
      w.name !== old.name ||
      w.quote !== old.quote ||
      w.good !== old.good ||
      w.droppedAt !== old.droppedAt ||
      old.crates.length !== w.crates.length ||
      (old.crates[0].taken && w.landed !== old.landed) ||
      old.crates.some(
        (c, i) => c.x !== w.crates[i].x || c.y !== w.crates[i].y || (c.taken && !w.crates[i].taken),
      )
    )
      return false
  }
  for (const w of after.wrecks ?? []) {
    if (before.wrecks?.some((old) => old.id === w.id)) continue
    const actor = before.traffic.find((a) => a.id === w.id)
    if (
      !primary ||
      primary === w.id ||
      !actor ||
      actor.behavior !== 'pursuing' ||
      before.spentIds.includes(w.id) ||
      after.traffic.some((a) => a.id === w.id) ||
      w.droppedAt < before.elapsed
    )
      return false
    const { manifest, quote } = wreckStock(before, actor)
    if (
      w.name !== actor.name ||
      w.good !== manifest.good ||
      w.quote !== quote ||
      w.crates.length !== dropCount(manifest) + 1
    )
      return false
  }
  return true
}

export function newWreckItems(old: WorldWreck | undefined, w: WorldWreck) {
  return { freight: freightCount(w) - (old ? freightCount(old) : 0), quote: w.landed - (old?.landed ?? 0) }
}
export function wreckHold(state: GameState, reach = 29 + 5 * servingGrade(state, 'paz')) {
  const lot = state.prizeCargo
  return {
    capacity: state.ship.hold,
    freight: cargoUsed(state) - (lot?.quantity ?? 0),
    quote: lot?.cost ?? 0,
    prior: structuredClone(state.voyage?.flight?.wrecks ?? []),
    reach,
  }
}
export type WreckHold = ReturnType<typeof wreckHold>

export function currentWreckLoad(f: WorldFlight, hold: WreckHold, pendingFreight = 0) {
  let freight = hold.freight + pendingFreight,
    quote = hold.quote
  for (const w of f.wrecks ?? []) {
    const delta = newWreckItems(
      hold.prior.find((old) => old.id === w.id),
      w,
    )
    freight += delta.freight
    quote += delta.quote
  }
  return { freight, quote, free: hold.capacity - freight - Math.ceil(quote / PRIZE_VALUE_PER_SPACE) }
}
export function advanceWorldWrecks(f: WorldFlight, hold: WreckHold, pendingFreight: number) {
  if (!f.wrecks?.length) return
  let { freight, quote } = currentWreckLoad(f, hold, pendingFreight)
  for (const w of f.wrecks) {
    if (!wreckRemaining(f, w)) continue
    for (let i = 0; i < w.crates.length; i++) {
      const crate = w.crates[i]
      if (crate.taken) continue
      const at = wreckPoint(f, w, i)
      if (Math.hypot(f.player.x - at.x, f.player.y - at.y) > hold.reach) continue
      if (i === 0) {
        const amount = Math.min(w.quote, (hold.capacity - freight) * PRIZE_VALUE_PER_SPACE - quote)
        if (amount <= 0) continue
        w.landed = amount
        quote += amount
      } else {
        if (freight + Math.ceil(quote / PRIZE_VALUE_PER_SPACE) >= hold.capacity) continue
        freight++
      }
      crate.taken = true
    }
  }
  f.load = (freight + Math.ceil(quote / PRIZE_VALUE_PER_SPACE)) / hold.capacity
  // Do not discard a receipt until a campaign checkpoint has credited it.
  f.wrecks = f.wrecks.filter((w) => {
    if (wreckRemaining(f, w) > 0 && w.crates.some((c) => !c.taken)) return true
    const old = hold.prior.find((o) => o.id === w.id)
    return !old || old.landed !== w.landed || freightCount(old) !== freightCount(w)
  })
  if (!f.wrecks.length) delete f.wrecks
}
