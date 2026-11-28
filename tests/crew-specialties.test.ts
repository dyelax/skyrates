import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  act,
  boardingStrength,
  checkpointBattle,
  creditMission,
  encounterId,
  freightOffer,
  fullCrewStrength,
  initialState,
  loadGame,
  worldCombatLoad,
  type GameState,
  type PortId,
} from '../src/model'
import { PORT_CANDIDATE, servingGrade, specialtyGrade, type SailorId } from '../src/crew-specialties'
import { campaignGunneryTrial } from '../src/gunnery-trial'
import { prepareBoarding, BOARDING_SECONDS } from '../src/campaign-boarding'
import { collectCargo, type SalvageState } from '../src/salvage'
import { shipyardCrew } from '../src/shipyard-crew'
import { routeWeather } from '../src/weather'

function captain(port: PortId = 'sunstep') {
  const state = initialState(3)
  state.coins = 900
  state.port = port
  state.pricesSeen[port] = structuredClone(state.pricesSeen.sunstep)
  state.mission = 'lit'
  state.certificate = 'paid'
  state.level = 2
  return state
}
const reload = (s: GameState) => loadGame({ getItem: () => JSON.stringify(s) })
const hire = (s: GameState, id: SailorId) => act(s, { type: 'hireSailor', sailor: id })
const train = (s: GameState, id: SailorId) =>
  act(s, { type: 'trainSpecialty', sailor: id, fromGrade: servingGrade(s, id) })
function launch(crew: GameState) {
  const s = campaignGunneryTrial('sunstep', routeWeather('sunstep', 'glasshouse', 1))
  s.command = structuredClone(crew.command)
  s.ship.crew = crew.ship.crew
  s.ship.wounds = crew.ship.wounds
  const leg = s.voyage!
  delete leg.battle
  leg.phase = 'raider'
  return act(s, { type: 'engage' })
}
test('each port signs its own named hand once, including at full complement; old records retain both starting hands', () => {
  assert.deepEqual(
    reload(initialState()).command.aboard.map((h) => h.id),
    ['wren', 'kit'],
  )
  for (const [port, offer] of Object.entries(PORT_CANDIDATE)) {
    const s = captain(port as PortId)
    s.ship.crew = 24
    assert.equal(hire(s, offer.id === 'nell' ? 'bram' : 'nell'), s)
    const n = reload(hire(s, offer.id))
    assert.equal(n.command.aboard.length, 3)
    assert.equal(n.ship.crew, 24)
    assert.equal(n.coins, 900 - offer.cost)
    assert.equal(servingGrade(n, offer.id), 1)
    assert.equal(hire(n, offer.id), n)
  }
})
test('personal lessons are immediate, capped and replay-safe; XP and coaching remain tied to one serving hand', () => {
  let s = hire(captain(), 'nell')
  assert.equal(s.ship.crew, 7)
  const order = { type: 'trainSpecialty', sailor: 'nell', fromGrade: 1 } as const
  s = act(s, order)
  assert.equal(servingGrade(s, 'nell'), 2)
  assert.equal(act(s, order), s)
  assert.equal(s.command.aboard.find((h) => h.id === 'nell')!.deckXP, 0)
  s = reload(train(s, 'nell'))
  assert.equal(servingGrade(s, 'nell'), 3)
  assert.equal(train(s, 'nell'), s)
  s = act(s, { type: 'prepareCommand', course: 'coach', sailor: 'kit' })
  creditMission(s)
  assert.equal(s.command.aboard.find((h) => h.id === 'kit')!.deckXP, 2)
  assert.equal(s.command.aboard.find((h) => h.id === 'nell')!.deckXP, 1)
  assert.equal(servingGrade(s, 'kit'), 1)
  assert.ok(freightOffer(s)!.pay > freightOffer(captain())!.pay)
  assert.equal(fullCrewStrength(s), s.ship.crew + 1.5 * s.ship.veterans + 0.25)
})
test('the named boatswain hastens an otherwise identical approach; actual installed bow and rail guns reload faster with the gunsmith', () => {
  const ordinary = launch(captain())
  const fast = launch(train(hire(captain(), 'nell'), 'nell'))
  const base = { progress: 0, locked: false },
    bonus = { progress: 0, locked: false }
  prepareBoarding(base, true, BOARDING_SECONDS * 0.85)
  prepareBoarding(bonus, true, BOARDING_SECONDS * 0.85, fast.voyage!.battle!.lineHandling)
  assert.equal(base.locked, false)
  assert.equal(bonus.locked, true)
  const guns = launch(train(hire(captain('copperfall'), 'bram'), 'bram')).voyage!.battle!.player
  assert.equal(guns.bowGun!.reload, ordinary.voyage!.battle!.player.bowGun!.reload * 0.92)
  assert.deepEqual(
    guns.guns.map((g) => g.reload),
    ordinary.voyage!.battle!.player.guns.map((g) => g.reload * 0.92),
  )
})
test('triage reduces only fresh wounds; the rigger retrieves a crate outside the usual hook reach', () => {
  const port = hire(captain('glasshouse'), 'mara')
  port.ship.wounds = 1
  let s = launch(port)
  const snap = structuredClone(s.voyage!.battle!)
  snap.terminal = 'escaped'
  snap.playerCrew = boardingStrength(s) - 2
  s = checkpointBattle(s, s.voyage!.id, snap)
  s = act(s, { type: 'resolveBattle', result: 'escaped', id: encounterId(s.voyage!), hull: snap.player.hull })
  assert.equal(s.ship.wounds, 1 + 2 * 0.88)
  const load = worldCombatLoad(launch(train(hire(captain('meridian'), 'paz'), 'paz')))!
  const drops: SalvageState = { sourceId: 'raider-1', remaining: 14, crates: [{ x: 100, y: 100, taken: false }] }
  const area = { width: 1000, top: 0, bottom: 800 },
    ship = { x: 137, y: 100 },
    wind = { x: 0, y: 0 }
  assert.equal(collectCargo(structuredClone(drops), { ...load, reach: undefined }, ship, wind, area, 0), 0)
  assert.equal(collectCargo(drops, load, ship, wind, area, 0), 1)
})
test('a trained hire earns command through service, keeps their identity and grade on the prize, and cannot be hired twice', () => {
  let crew = hire(captain('copperfall'), 'bram')
  crew = train(crew, 'bram')
  crew = train(crew, 'bram')
  assert.equal(act(crew, { type: 'prepareCommand', course: 'appoint', sailor: 'bram' }), crew)
  creditMission(crew)
  creditMission(crew)
  crew = act(crew, { type: 'prepareCommand', course: 'appoint', sailor: 'bram' })
  creditMission(crew)
  creditMission(crew)
  let s = launch(crew)
  const snap = structuredClone(s.voyage!.battle!)
  snap.enemyCrew = 0
  snap.terminal = 'boarded'
  snap.boarding = { locked: true, progress: 1 }
  s = checkpointBattle(s, s.voyage!.id, snap)
  const id = encounterId(s.voyage!)
  s = act(s, { type: 'resolveBattle', id, result: 'surrendered', hull: snap.player.hull })
  s = reload(act(s, { type: 'commissionPrize', id, commander: 'mate' }))
  const hand = s.command.prizes[0]?.captain
  assert.equal(hand?.id, 'bram')
  assert.equal(specialtyGrade(hand!), 3)
  assert.equal(servingGrade(s, 'bram'), 0)
  assert.equal(s.ship.crew, crew.ship.crew - 1)
  s.voyage = null
  s.port = 'copperfall'
  assert.equal(hire(s, 'bram'), s)
})
test('the crew view identifies the local applicant, previews outcomes and offers individual actions', () => {
  const s = hire(captain('glasshouse'), 'mara')
  const text = shipyardCrew(s, { button: (label) => label, act: () => {} })
  assert.match(text, /Train Mara Quill/)
  assert.match(text, /24% fewer new crew wounds/)
  assert.doesNotMatch(text, /Hire Mara Quill/)
  assert.doesNotMatch(text, /Spare captain/)
  assert.match(shipyardCrew(captain('copperfall'), { button: (label) => label, act: () => {} }), /Hire Bram Rook/)
})
