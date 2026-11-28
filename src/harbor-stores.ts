import type { CargoLot } from './model'
import type { GoodId, PortId } from './data'

export type HarborStores = Partial<Record<PortId, Partial<Record<GoodId, CargoLot>>>>

interface PrizeAccount {
  coins: number
  prizeGold?: number
}

export function carryPrizeGold(state: PrizeAccount, amount: number): void {
  if (amount > 0 && Number.isSafeInteger(amount)) state.prizeGold = (state.prizeGold ?? 0) + amount
}

export function bankPrizeGold(state: PrizeAccount): number {
  const amount = state.prizeGold ?? 0
  if (amount) {
    state.coins += amount
    delete state.prizeGold
  }
  return amount
}
