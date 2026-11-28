import assert from 'node:assert/strict'
import test from 'node:test'
import { act, boardingStrength, fullCrewStrength, initialState, loadGame, type GameState } from '../src/model'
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
  assert.equal(act(otherPort, { type: 'loadStores', port: 'glasshouse', good: 'glass', quantity: 2 }), otherPort)
})

test('prize money is carried until the berth and a reloaded deposit settles exactly once', () => {
  let s = initialState(21)
  s.firstWatch = 'briefed'
  s = act(s, { type: 'sail', to: 'glasshouse' })
  const purse = s.coins
  carryPrizeGold(s, 31)
  carryPrizeGold(s, 12)
  assert.equal(s.coins, purse)
  s = reload(s)
  assert.equal(s.prizeGold, 43)
  const docked = flyToPort(s)
  assert.equal(docked.coins, purse + 43)
  assert.equal(docked.prizeGold, undefined)
  assert.equal(reload(docked).coins, purse + 43)
  assert.equal(act(docked, { type: 'dockFlight', id: 1, port: 'glasshouse' }), docked)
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
