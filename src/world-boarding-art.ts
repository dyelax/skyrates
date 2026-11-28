import { localPoint, type Point, type Vessel } from './battle-model'
import type { BattleSnapshot } from './battle-state'

// Lash the facing rails at their overlapping section. A short doubled line is
// visible in bright cloud and stays distinct from a ballistic trace.
export function drawBoardingLines(
  c: CanvasRenderingContext2D,
  battle: BattleSnapshot,
  project: (p: Point) => Point,
  scale: number,
) {
  const boarding = battle.boarding
  if (!boarding || battle.terminal || boarding.progress < 0.18) return
  const a = battle.player,
    b = battle.enemy
  const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const anchor = (ship: Vessel, at: Point, side: number) => {
    const dx = at.x - ship.x,
      dy = at.y - ship.y
    const along = Math.min(26, Math.max(-24, dx * Math.cos(ship.heading) + dy * Math.sin(ship.heading)))
    return project(localPoint(ship, along, side * 10))
  }
  const facing = (ship: Vessel, target: Vessel) =>
    Math.sign((target.y - ship.y) * Math.cos(ship.heading) - (target.x - ship.x) * Math.sin(ship.heading)) ||
    1
  c.save()
  c.lineCap = 'round'
  for (const span of [-10, 10]) {
    if (span > 0 && boarding.progress < 0.55) continue
    const mark = { x: center.x + Math.cos(a.heading) * span, y: center.y + Math.sin(a.heading) * span }
    const p = anchor(a, mark, facing(a, b)),
      q = anchor(b, mark, facing(b, a))
    c.beginPath()
    c.moveTo(p.x, p.y)
    c.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 + (1 - boarding.progress) * 4 * scale, q.x, q.y)
    c.lineWidth = Math.max(2, 2.6 * scale)
    c.strokeStyle = '#413529'
    c.stroke()
    c.lineWidth = Math.max(1, 1.1 * scale)
    c.strokeStyle = '#e5c48b'
    c.stroke()
  }
  c.restore()
}
