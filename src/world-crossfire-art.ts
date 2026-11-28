import type { WorldFlight } from './world-flight'
import type { Point } from './battle-model'

/** A muzzle flash and traveling round use the two involved hulls as endpoints. */
export function drawNpcCrossfire(
  c: CanvasRenderingContext2D,
  flight: WorldFlight,
  project: (p: Point) => Point,
  scale: number,
  reduced: boolean,
) {
  const duel = flight.skirmish
  if (duel?.firedAt === undefined) return
  const t = flight.elapsed - duel.firedAt
  if (t < 0 || t > 0.5) return
  const a = flight.traffic.find((s) => s.id === duel.attacker),
    b = flight.traffic.find((s) => s.id === duel.defender)
  if (!a || !b) return
  const from = project(a.ship),
    to = project(b.ship),
    progress = reduced ? 1 : Math.min(1, t / 0.36)
  const x = from.x + (to.x - from.x) * progress,
    y = from.y + (to.y - from.y) * progress
  c.save()
  c.fillStyle = progress === 1 ? '#ffd8a1' : '#293736'
  c.strokeStyle = '#d3b797'
  c.globalAlpha = progress === 1 ? Math.max(0, (0.5 - t) / 0.16) * 0.64 : 1
  c.beginPath()
  c.arc(x, y, (progress === 1 ? 5 : 3.3) * scale, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.restore()
}
