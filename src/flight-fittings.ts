/** Rated in still air with an empty hold. Docking speed is common to every rig. */
export interface FlightFittings {
  sailRank?: number
  helmRank?: number
}
export const FITTING_LIMIT = 3
const telegraph = [0, 32, 63, 94] as const
export function ratedSpeed(throttle: 0 | 1 | 2 | 3, rank = 0) {
  return telegraph[throttle] * (throttle >= 2 ? 1 + 0.08 * rank : 1)
}
export function helmGain(rank = 0) {
  return 1 + 0.13 * rank
}
export function ratedYaw(speedFraction: number, rank = 0) {
  return (1.5 - 0.82 * speedFraction) * helmGain(rank)
}
export function validFitting(value: unknown) {
  return value === undefined || (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= FITTING_LIMIT)
}
