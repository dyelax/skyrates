import type { GoodId } from './data'

export const MERCHANT_SHIPS = {
  'lane-0': {
    id: 'plum-schooner',
    name: 'Plum Schooner',
    hull: 64,
    crew: 4,
    cannons: 0,
    cargo: { good: 'provisions', quantity: 9 },
  },
  'lane-1': {
    id: 'glass-carrier',
    name: 'Glass Carrier',
    hull: 74,
    crew: 5,
    cannons: 2,
    cargo: { good: 'glass', quantity: 6 },
  },
  'lane-2': {
    id: 'yard-packet',
    name: 'Yard Packet',
    hull: 82,
    crew: 5,
    cannons: 0,
    cargo: { good: 'machinery', quantity: 8 },
  },
  'lane-3': {
    id: 'survey-barge',
    name: 'Survey Barge',
    hull: 76,
    crew: 6,
    cannons: 2,
    cargo: { good: 'soundings', quantity: 6 },
  },
} as const satisfies Record<
  string,
  { id: string; name: string; hull: number; crew: number; cannons: number; cargo: { good: GoodId; quantity: number } }
>
type BaseClass = (typeof MERCHANT_SHIPS)[keyof typeof MERCHANT_SHIPS]['id']
export const merchantShip = (actor: string | undefined) =>
  actor && Object.hasOwn(MERCHANT_SHIPS, actor) ? MERCHANT_SHIPS[actor as keyof typeof MERCHANT_SHIPS] : undefined

export type MerchantClass = BaseClass | `${BaseClass}-reinforced` | `${BaseClass}-long-range`
type Merchant = (typeof MERCHANT_SHIPS)[keyof typeof MERCHANT_SHIPS]
export function merchantFitting(base:Merchant, band:number) {
  const tier = band>=4 ? 2 : band>=2 ? 1 : 0
  const id:MerchantClass = tier===2 ? `${base.id}-long-range` : tier===1 ? `${base.id}-reinforced` : base.id
  return {
    ...base,id,hull:base.hull+16*tier,crew:base.crew+2*tier,
    cannons:base.cannons+tier,
  }
}
export function registeredMerchant(id:string) {
  for (const base of Object.values(MERCHANT_SHIPS)) {
    for (const band of [0,2,4]) {
      const fit=merchantFitting(base,band)
      if (fit.id===id) return fit
    }
  }
}
