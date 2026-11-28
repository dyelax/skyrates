import { wrapAngle, type Point, type Vessel } from './battle-model'
import { hullContact } from './contact-combat'
import type { Throttle } from './world-flight'

export interface BoardingState {
  progress: number
  locked: boolean
}
export const BOARDING_SECONDS = 1.35
type HullPose = Pick<Vessel, 'x' | 'y' | 'heading' | 'vx' | 'vy' | 'angularSpeed'>

function railOffset(a: HullPose, b: HullPose) {
  const dx = a.x - b.x,
    dy = a.y - b.y
  const c = Math.cos(b.heading),
    s = Math.sin(b.heading)
  return { along: dx * c + dy * s, across: -dx * s + dy * c }
}

export function alongside(a: Vessel, b: Vessel) {
  const relative = railOffset(a, b)
  return (
    Math.abs(Math.cos(a.heading - b.heading)) >= Math.cos(Math.PI / 7) &&
    Math.abs(relative.along) <= 35 &&
    Math.abs(relative.across) >= 12 &&
    hullContact(a, b).gap <= 14
  )
}

export function prepareBoarding(boarding: BoardingState, eligible: boolean, dt: number, lineHandling=0) {
  if (boarding.locked) return
  boarding.progress = Math.max(
    0,
    Math.min(1, boarding.progress + (eligible ? dt / (1-.08*lineHandling) : -2*dt) / BOARDING_SECONDS),
  )
  if (boarding.progress >= 1 - 1e-9) {
    boarding.progress = 1
    boarding.locked = true
  }
}

// The helm assistance steers and eases the throttle at the destination rail.
// The same distance, orientation and dwell checks apply to the hand-steered ship.
export function boardingHelm(a: HullPose, b: HullPose): { helm: number; throttle: Throttle } {
  const offset = railOffset(a, b)
  const side = offset.across < 0 ? -1 : 1
  const c = Math.cos(b.heading),
    s = Math.sin(b.heading)
  const ahead = offset.along < -24 || (offset.along <= 24 && Math.cos(a.heading - b.heading) >= 0) ? 1 : -1
  const parallel = ahead === 1 ? b.heading : wrapAngle(b.heading + Math.PI)
  const gap = Math.hypot(a.x - b.x, a.y - b.y)
  const atRail = Math.abs(offset.across) <= 37 && Math.abs(offset.along) <= 34
  // Turn before the bow hits a rail. Approach on a shallow diagonal, then
  // match the other hull's heading while coasting the last few units.
  const staging = Math.abs(offset.along) < 66 && Math.abs(offset.across) < 92
  const intercept: Point = {
    x: b.x - side * s * 29 - ahead * c * 34 + b.vx * 0.52,
    y: b.y + side * c * 29 - ahead * s * 34 + b.vy * 0.52,
  }
  const angleIn = Math.min(0.73, Math.max(-0.26, (Math.abs(offset.across) - 25) / 53))
  const desired = atRail
    ? parallel
    : staging
      ? parallel + 0.82 * b.angularSpeed - side * ahead * angleIn
      : Math.atan2(intercept.y - a.y, intercept.x - a.x)
  const error = wrapAngle(desired - a.heading)
  const theirSpeed = Math.hypot(b.vx, b.vy)
  const throttle: Throttle = atRail
    ? theirSpeed < 22
      ? 0
      : theirSpeed < 46
        ? 1
        : 2
    : Math.abs(error) > 0.9
      ? 0
      : gap > 155
        ? 3
        : gap > 83
          ? 2
          : 1
  return { helm: Math.max(-1, Math.min(1, 2.55 * error - 0.7 * a.angularSpeed)), throttle }
}
