import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initWorldFlight,
  nearbyHail,
  retireWorldContact,
  validWorldFlight,
  WORLD_PORTS,
} from '../src/world-flight'
import { laneDistance, skyIsletsNear } from '../src/world-islets'
import { refreshLocalTraffic } from '../src/world-locals'
import { routeWeather } from '../src/weather'

test('additional settlements share the real map, leave the lanes navigable, and keep open reaches', () => {
  const settlements = skyIsletsNear({ x: 14000, y: -11000 }, 25500).filter((i) => i.roadstead)
  assert(settlements.length > 100)
  assert.equal(new Set(settlements.map((i) => i.region)).size, 4)
  const groups = new Map<string, number[]>()
  for (const isle of settlements) {
    assert(laneDistance(isle) >= isle.radius + 70)
    assert(Object.values(WORLD_PORTS).every((p) => Math.hypot(p.x - isle.x, p.y - isle.y) >= 640))
    assert.equal(skyIsletsNear(isle, 1)[0], isle)
    const [, route, n] = isle.id.split(':')
    groups.set(route, [...(groups.get(route) ?? []), Number(n)])
  }
  assert.equal(groups.size, 6)
  for (const visits of groups.values()) {
    visits.sort((a, b) => a - b)
    assert(visits.some((n, i) => i > 0 && n - visits[i - 1] >= 3))
  }
})

test('a working anchorage has multiple independently moving civilian ships, valid saves and no duplicate retired ship', () => {
  const f = initWorldFlight({
    seed: 11,
    origin: 'sunstep',
    destination: 'glasshouse',
    safe: true,
    weather: routeWeather('sunstep', 'glasshouse', 3),
    encounter: 'none',
  })
  const rock = skyIsletsNear({ x: 4900, y: -3800 }, 1100).find((i) => i.roadstead)!
  assert(rock)
  Object.assign(f.player, { x: rock.x, y: rock.y + 120 })
  refreshLocalTraffic(f)
  const ids = ['local:', 'carrier:'].map((prefix) => prefix + rock.id.slice(6))
  const sailors = ids.map((id) => f.traffic.find((a) => a.id === id)!)
  assert(sailors.every((a) => a.kind === 'merchant' && a.disposition === 'passing'))
  assert.notEqual(sailors[0].local!.period, sailors[1].local!.period)
  assert.notDeepEqual(sailors[0].ship, sailors[1].ship)
  assert.equal(nearbyHail(f), undefined)
  assert(validWorldFlight(JSON.parse(JSON.stringify(f))))
  assert(retireWorldContact(f, ids[1]))
  const next = initWorldFlight({
    seed: 42,
    origin: 'sunstep',
    destination: 'copperfall',
    weather: f.weather,
    encounter: 'none',
    previous: f,
  })
  refreshLocalTraffic(next)
  assert(next.spentIds.includes(ids[1]))
  assert(!next.traffic.some((a) => a.id === ids[1]))
  assert(validWorldFlight(next))
})
