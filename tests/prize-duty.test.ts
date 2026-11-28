import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, initialState, loadGame, type GameState, type RegisteredPrize } from '../src/model'
import { commandGrade, prizeDutyOffer } from '../src/prize-duty'
import { servingGrade, type SailorId } from '../src/crew-specialties'
import { flyToPort } from './passage-fixture'

const reload = (state: GameState) => loadGame({ getItem: () => JSON.stringify(state) })
function moored(id: SailorId, cargo = 0) {
  const s = initialState(7)
  s.voyageCount = 1
  s.firstWatch = 'briefed'
  s.tender = 'passed'
  const ship: RegisteredPrize = {
    id: 1,
    port: 'sunstep',
    commander: 'mate',
    class: 'cutter',
    hull: 59,
    cargo: { good: 'glass', quantity: cargo },
    captain: { id, deckXP: 3, mateXP: 3, role: 'captain', coached: false },
  }
  s.command.prizes.push(ship)
  if (id === 'kit' || id === 'wren') s.command.aboard = s.command.aboard.filter((h) => h.id !== id)
  return reload(s)
}
const order = (s: GameState, day: number, cmd: 'start' | 'settle') =>
  act(s, { type: 'prizeDuty', id: 1, day, order: cmd })
function visit(s: GameState, to: 'sunstep' | 'glasshouse') {
  let at = act(s, { type: 'sail', to })
  if (at.drill) at = act(at, { type: 'endDrill', skip: true })
  at=flyToPort(at)
  assert.equal(at.port, to)
  assert.equal(at.voyage, null)
  return at
}
test('a prize captain can book and settle one specialty fee at their own berth per earned day, retaining the frozen quote and growing service', () => {
  let s = moored('bram')
  const p = s.command.prizes[0],
    before = s.coins
  assert.equal(commandGrade(p.captain!), 4)
  assert.equal(servingGrade(s, 'bram'), 0)
  assert.equal(prizeDutyOffer(p)!.crowns, 16)
  const signed = order(s, s.day, 'start')
  assert.equal(signed.coins, before)
  assert.equal(order(signed, s.day, 'start'), signed)
  assert.equal(order(signed, s.day, 'settle'), signed)
  const start = s.day
  s = visit(reload(signed), 'glasshouse')
  assert.equal(order(s, start, 'settle'), s)
  s = visit(s, 'sunstep')
  const purse = s.coins
  s = reload(order(s, start, 'settle'))
  assert.equal(s.coins, purse + 16)
  assert.equal(s.command.prizes[0].captain!.mateXP, 4)
  assert.equal(s.command.prizes[0].duty, undefined)
  assert.equal(order(s, start, 'settle'), s)
  const again = order(s, s.day, 'start')
  assert.equal(order(again, start, 'settle'), again)
  assert.equal(order(again, s.day, 'settle'), again)
})
test('a promoted rigger recovers real cargo into the prize hold; its existing transfer, free capacity and stale guard still apply', () => {
  let s = moored('paz', 8)
  const q = prizeDutyOffer(s.command.prizes[0])!
  assert.equal(q.crates, 2)
  assert.equal(q.crowns, 0)
  assert.equal(servingGrade(s, 'paz'), 0)
  const signed = s.day
  s = order(s, s.day, 'start')
  const xfer = { type: 'unloadPrize', id: 1, remaining: 8 } as const
  s = act(s, xfer)
  assert.equal(s.cargo.glass.quantity, 8)
  s = visit(visit(s, 'glasshouse'), 'sunstep')
  s = reload(order(s, signed, 'settle'))
  assert.equal(s.command.prizes[0].cargo.quantity, 2)
  assert.equal(s.cargo.glass.quantity, 8)
  assert.equal(act(s, xfer), s)
  s = act(s, { type: 'unloadPrize', id: 1, remaining: 2 })
  assert.equal(s.cargo.glass.quantity, 10)
  assert.equal(s.command.prizes[0].cargo.quantity, 0)
  const full = moored('paz', 10)
  assert.equal(order(full, full.day, 'start'), full)
})
