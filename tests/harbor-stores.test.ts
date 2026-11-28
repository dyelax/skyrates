import assert from 'node:assert/strict'
import test from 'node:test'
import {
  act,
  boardingStrength,
  cargoUsed,
  fullCrewStrength,
  initialState,
  loadGame,
  type GameState,
} from '../src/model'
import { carryPrizeGold } from '../src/harbor-stores'
import { flyToPort } from './passage-fixture'

const reload = (s: GameState) => loadGame({ getItem: () => JSON.stringify(s) })

test('a market warehouse keeps local stock and the original purchase basis across a passage', () => {
  let s = initialState(12)
  s.firstWatch = 'briefed'
  s.cargo.glass = { quantity: 7, cost: 48 }
  s = act(s, { type: 'storeCargo', port: 'sunstep', good: 'glass', quantity: 5 })
  assert.equal(s.stores?.sunstep?.glass?.cost, 34)
  assert.equal(s.cargo.glass.quantity, 2)
  assert.deepEqual(reload(s).stores, s.stores)
  assert.equal(act(s, { type: 'loadStores', port: 'glasshouse', good: 'glass', quantity: 2 }), s)
  s = act(s, { type: 'loadStores', port: 'sunstep', good: 'glass', quantity: 3 })
  assert.equal(s.stores?.sunstep?.glass?.quantity, 2)
  assert.equal(s.stores!.sunstep!.glass!.cost + s.cargo.glass.cost, 48)
  s = act(s, { type: 'sail', to: 'glasshouse' })
  assert(s.voyage)
  assert.equal(act(s, { type: 'loadStores', port: 'sunstep', good: 'glass', quantity: 2 }), s)
  const otherPort = flyToPort(s)
  assert.equal(otherPort.port, 'glasshouse')
  assert.equal(
    act(otherPort, { type: 'loadStores', port: 'glasshouse', good: 'glass', quantity: 2 }),
    otherPort,
  )
})

test('recovered chests remain cargo until a market purchase and the accepted quote pays exactly once', () => {
  let s = initialState(21)
  s.firstWatch = 'briefed'
  s = act(s, { type: 'sail', to: 'glasshouse' })
  const purse = s.coins
  assert.equal(carryPrizeGold(s, 31), 31)
  assert.equal(carryPrizeGold(s, 12), 12)
  s = reload(s)
  assert.deepEqual(s.prizeCargo, { quantity: 5, cost: 43 })
  assert.equal(s.voyage!.flight!.load, 5 / 12)
  const sale = { type: 'sellPrize', port: 'glasshouse', quote: 43 } as const
  assert.equal(act(s, sale), s)
  const docked = flyToPort(s)
  assert.equal(docked.coins, purse)
  assert.equal(docked.prizeCargo?.cost, 43)
  const store = { type: 'storePrize', port: 'glasshouse', quote: 43 } as const
  const ashore = reload(act(docked, store))
  assert.equal(ashore.coins, purse)
  assert.equal(cargoUsed(ashore), 0)
  assert.equal(ashore.mooredFlight!.load, 0)
  assert.deepEqual(ashore.stores?.glasshouse?.prizes, { quantity: 5, cost: 43 })
  assert.equal(act(ashore, store), ashore)
  assert.equal(act(ashore, sale), ashore)
  assert.equal(act(ashore, { type: 'loadPrize', port: 'sunstep', quote: 43 }), ashore)
  ashore.cargo.glass = { quantity: 10, cost: 10 }
  const partial = reload(act(ashore, { type: 'loadPrize', port: 'glasshouse', quote: 43 }))
  assert.deepEqual(partial.prizeCargo, { quantity: 2, cost: 20 })
  assert.deepEqual(partial.stores?.glasshouse?.prizes, { quantity: 3, cost: 23 })
  assert.equal(cargoUsed(partial), 12)
  assert.equal(partial.mooredFlight!.load, 1)
  assert.equal(act(partial, sale), partial)
  const redeem = { ...sale, quote: 20 }
  const sold = reload(act(partial, redeem))
  assert.equal(sold.coins, purse + 20)
  assert.equal(sold.mooredFlight!.load, 10 / 12)
  assert.equal(sold.prizeCargo, undefined)
  assert.equal(act(sold, redeem), sold)
  assert.equal(act(sold, { type: 'dockFlight', id: 1, port: 'glasshouse' }), sold)
})

test('prior weightless winnings migrate in full, with excess waiting at the last port exactly once', () => {
  const old = initialState(11)
  old.firstWatch = 'briefed'
  old.cargo.glass = { quantity: 11, cost: 50 }
  const s = act(old, { type: 'sail', to: 'glasshouse' })
  s.prizeGold = 43
  const migrated = reload(s)
  assert.deepEqual(migrated.prizeCargo, { quantity: 1, cost: 10 })
  assert.deepEqual(migrated.stores?.sunstep?.prizes, { quantity: 4, cost: 33 })
  assert.equal(migrated.prizeGold, undefined)
  assert.equal(migrated.voyage!.flight!.load, 1)
  assert.deepEqual(reload(migrated), migrated)
  const arrived = flyToPort(migrated)
  assert.equal(arrived.coins, s.coins)
  assert.equal(arrived.prizeCargo?.cost, 10)
  assert.equal(act(arrived, { type: 'loadPrize', port: 'sunstep', quote: 33 }), arrived)
})

test('injured crew stay injured between ports and receive treatment only while docked', () => {
  let s = initialState(3)
  s.firstWatch = 'briefed'
  s.ship.wounds = 3.75
  s = act(s, { type: 'sail', to: 'glasshouse' })
  assert.equal(boardingStrength(reload(s)), fullCrewStrength(s) - 3.75)
  assert.equal(act(s, { type: 'treatCrew' }), s)
  const port = flyToPort(s)
  const treated = act(port, { type: 'treatCrew' })
  assert.equal(boardingStrength(treated), fullCrewStrength(treated))
  assert.equal(act(treated, { type: 'treatCrew' }), treated)
})
