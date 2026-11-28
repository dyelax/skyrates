import { appraise, rollPirate } from './raiders'
import { act, initialState } from './model'
import { initWorldFlight, WORLD_PORTS } from './world-flight'
import { worldPoliticsTick } from './world-skirmishes'
import type { PortId } from './data'
import type { WeatherReport } from './weather'

// Fixed opening positions; from the first tick the ordinary campaign flight,
// factions, gun queues and projectile collisions own both opponents.
export function campaignGunneryTrial(port: PortId, weather: WeatherReport) {
  const state = initialState(7)
  state.port = port
  state.voyageCount = 3
  state.tender = 'passed'
  Object.assign(state.ship, { guns: 3, cannons: 4, bowRating: 1 })
  const destination = port === 'glasshouse' ? 'sunstep' : 'glasshouse'
  const flight = initWorldFlight({ seed: 4817, origin: port, destination, weather, encounter: 'raiders' })
  const lead = flight.traffic.find((actor) => actor.id === flight.contactId)!
  const wing = flight.traffic.find((actor) => actor.kind === 'raider' && actor !== lead)!
  flight.traffic = [lead, wing]
  flight.departed = true
  const x = WORLD_PORTS[port].x + 1650
  const y = WORLD_PORTS[port].y - 880
  Object.assign(flight.player, { x, y, heading: -Math.PI / 2, throttle: 0, vx: 0, vy: 0 })
  Object.assign(lead.ship, { x: x + 8, y: y - 146, heading: Math.PI, throttle: 0, vx: 0, vy: 0 })
  Object.assign(wing.ship, { x: x + 152, y: y + 6, heading: -Math.PI / 2, throttle: 0, vx: 0, vy: 0 })
  lead.name = 'Lookout Cutter'
  lead.raiderClass = 'cutter'
  wing.name = 'Wing Scout'
  wing.raiderClass = 'scout'
  state.voyage = {
    id: 3,
    from: port,
    to: destination,
    waypoint: null,
    phase: 'raider',
    hailed: lead.id,
    pirate: { ...rollPirate(state.pirateSeed, 3, appraise(state).exposedValue), opponent: 'cutter' },
    flight,
  }
  const engaged = act(state, { type: 'engage' })
  worldPoliticsTick(engaged.voyage!.flight!)
  return engaged
}
