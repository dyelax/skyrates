import { GOOD_IDS, type GoodId, type PortId } from './data'
import type { CargoLot, GameState } from './model'

export type HarborStores = Partial<Record<PortId, Partial<Record<GoodId | 'prizes', CargoLot>>>>
export const PRIZE_VALUE_PER_SPACE = 10

export function cargoUsed(state: GameState) {
  const freight = GOOD_IDS.reduce((used, good) => used + state.cargo[good].quantity, 0)
  return freight + (state.prizeCargo?.quantity ?? 0)
}

/** Prize cargo retains its quoted value at every market. The last chest also
 * accepts new finds, so collecting the same value in parts uses the same space. */
export function prizeRoom(state: GameState, pendingFreight = 0) {
  const aboard = state.prizeCargo
  const room = state.ship.hold - cargoUsed(state) - pendingFreight + (aboard?.quantity ?? 0)
  return Math.max(0, room * PRIZE_VALUE_PER_SPACE - (aboard?.cost ?? 0))
}

function packed(value: number): CargoLot {
  return { quantity: Math.ceil(value / PRIZE_VALUE_PER_SPACE), cost: value }
}

export function carryPrizeGold(state: GameState, value: number, pendingFreight = 0) {
  if (!Number.isSafeInteger(value) || value <= 0) return 0
  const loaded = Math.min(value, prizeRoom(state, pendingFreight))
  if (loaded) state.prizeCargo = packed((state.prizeCargo?.cost ?? 0) + loaded)
  return loaded
}

function storePrize(state: GameState, value: number) {
  const stores = (state.stores ??= {})
  const local = (stores[state.port] ??= {})
  local.prizes = packed((local.prizes?.cost ?? 0) + value)
}

/** Previous saves carried prize crowns without a weight limit. Preserve their
 * entire quote. Excess goes into that captain's last port warehouse once. */
export function migratePrizeGold(state: GameState) {
  const old = state.prizeGold ?? 0
  delete state.prizeGold
  const reserved = state.voyage?.battle?.salvage?.crates.filter((crate) => crate.taken).length ?? 0
  const excess = old - carryPrizeGold(state, old, reserved)
  if (excess) storePrize(state, excess)
  return excess
}

export type PrizeTrade = { type: 'sellPrize' | 'storePrize' | 'loadPrize'; port: PortId; quote: number }
export function tradePrizeCargo(state: GameState, action: PrizeTrade) {
  if (state.voyage || action.port !== state.port || !Number.isSafeInteger(action.quote) || action.quote <= 0)
    return 0
  if (action.type === 'loadPrize') {
    const stored = state.stores?.[action.port]
    if (stored?.prizes?.cost !== action.quote) return 0
    const moved = carryPrizeGold(state, action.quote)
    if (moved === action.quote) delete stored.prizes
    else if (moved) stored.prizes = packed(action.quote - moved)
    return moved
  }
  if (state.prizeCargo?.cost !== action.quote) return 0
  if (action.type === 'sellPrize') state.coins += action.quote
  else storePrize(state, action.quote)
  delete state.prizeCargo
  return action.quote
}
