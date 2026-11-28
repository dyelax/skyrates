import assert from 'node:assert/strict'
import test from 'node:test'
import { act, initialState, loadGame, upgradeOffer, worldAtBerth } from '../src/model'
import { ratedSpeed } from '../src/flight-fittings'
import { stepWorldFlight, validWorldFlight, type Throttle, type WorldFlight } from '../src/world-flight'

test('yard refits survive mooring, departure and reload and stop charging after grade three', () => {
  let s = initialState(53)
  s.firstWatch = 'briefed'
  s.coins = 1000
  s.mooredFlight = worldAtBerth(s)
  for (const fitting of ['sails', 'helm'] as const) {
    for (let grade = 1; grade <= 3; grade++) {
      const price = upgradeOffer(s, fitting)
      const funds = s.coins
      s = act(s, { type: 'upgrade', upgrade: fitting })
      assert.equal(s.coins, funds - price.cost)
      assert.equal(worldAtBerth(s)[fitting === 'sails' ? 'sailRank' : 'helmRank'], grade)
    }
    assert.equal(act(s, { type: 'upgrade', upgrade: fitting }), s)
  }
  s = act(s, { type: 'sail', to: 'glasshouse' })
  const saved = loadGame({ getItem: () => JSON.stringify(s) })
  assert.equal(saved.voyage?.flight?.sailRank, 3)
  assert.equal(saved.voyage?.flight?.helmRank, 3)
  assert(!validWorldFlight({ ...saved.voyage!.flight!, helmRank: 8 }))
})

test('sails increase open-sky distance, vanes increase turn rate and docking throttle stays steady', () => {
  const trial = (throttle: Throttle, helm: number, sailRank: number, helmRank: number, load = 0) => {
    const f: WorldFlight = worldAtBerth(initialState(101))
    f.sailRank = sailRank
    f.helmRank = helmRank
    f.load = load
    Object.assign(f.player, { x: 4600, y: 5400, heading: 0, vx: ratedSpeed(throttle), vy: 0 })
    for (let i = 0; i < 180; i++) stepWorldFlight(f, { throttle, helm }, 1 / 60)
    return f
  }
  assert(trial(3, 0, 3, 0).distance > 1.13 * trial(3, 0, 0, 0).distance)
  assert(trial(3, 1, 0, 3).player.angularSpeed > 1.25 * trial(3, 1, 0, 0).player.angularSpeed)
  assert(trial(3, 0, 3, 0, 1).distance < trial(3, 0, 3, 0).distance)
  assert.deepEqual(trial(1, 0, 3, 0).player, trial(1, 0, 0, 0).player)
})
