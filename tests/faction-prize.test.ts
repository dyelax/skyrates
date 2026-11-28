import assert from 'node:assert/strict'
import test from 'node:test'
import { act, checkpointFlight, encounterId, initialState, loadGame, type GameState } from '../src/model'
import { WORLD_PORTS, nearbyHail } from '../src/world-flight'
import { worldPoliticsTick } from '../src/world-skirmishes'

const reload = (state: GameState) => loadGame({ getItem: () => JSON.stringify(state) })

test('an offshore self-defense boarding charges identical flag standing for every commissioned commander, and none on scuttle', () => {
  const captain = initialState(17)
  Object.assign(captain, {
    firstWatch: 'briefed',
    voyageCount: 2,
    tender: 'passed',
    mission: 'lit',
    certificate: 'paid',
    level: 5,
    xp: 400,
    ability: 'broker',
    standing: { glasshouse: -3 },
  })
  captain.command.perks = ['readRoom', 'articles', 'charter']
  captain.command.hired = true
  Object.assign(captain.command.aboard[0], { role: 'mate', deckXP: 2, mateXP: 2 })
  let s = act(captain, { type: 'castOff' })
  const leg = s.voyage!,
    f = leg.flight!,
    warden = f.traffic.find((a) => a.id === 'lane-1')!
  const position = { x: WORLD_PORTS.copperfall.x + 600, y: WORLD_PORTS.copperfall.y }
  Object.assign(f.player, position)
  Object.assign(warden.ship, position)
  worldPoliticsTick(f)
  assert.equal(nearbyHail(f)?.kind, 'warden')
  s = act(s, { type: 'hailFlight', id: leg.id, contact: warden.id })
  assert.equal(s.voyage?.aggressor, 'defense')
  const battle = structuredClone(s.voyage!.battle!)
  Object.assign(battle, { enemyCrew: 0, terminal: 'boarded', boarding: { locked: true, progress: 1 } })
  s = checkpointFlight(s, leg.id, s.voyage!.flight!, battle)
  const id = encounterId(s.voyage!)
  s = reload(act(s, { type: 'resolveBattle', id, result: 'surrendered', hull: battle.player.hull }))
  assert.equal(s.voyage?.phase, 'prize')
  assert.equal(s.standing?.glasshouse, -3)
  const scuttled = reload(act(s, { type: 'scuttlePrize', id, crates: 0 }))
  assert.equal(scuttled.voyage?.phase, 'underway')
  assert.deepEqual(scuttled.standing, { glasshouse: -3 })
  for (const commander of ['mate', 'hired', 'skipper'] as const) {
    const choice = structuredClone(s)
    if (commander === 'skipper') choice.voyage!.prize!.offer = 'accepted'
    const result = reload(act(choice, { type: 'commissionPrize', id, commander }))
    assert.equal(result.command.prizes.at(-1)?.commander, commander)
    assert.deepEqual(result.standing, { glasshouse: -5 })
    assert.equal(result.politicalDeeds![0].region, 'copperfall')
    assert.equal(result.politicalDeeds![0].kind, commander === 'skipper' ? 'defection' : 'seizure')
    assert.equal(act(result, { type: 'commissionPrize', id, commander }), result)
  }
})
