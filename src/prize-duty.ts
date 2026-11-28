import { GOODS } from './data'
import type { GameState } from './model'
import type { RegisteredPrize, ServingHand } from './prize-command'
import { CREW_PROFILES, specialtyGrade, type SailorId } from './crew-specialties'

const DUTIES: Record<SailorId, string> = {
  wren: 'Stand the night watch',
  kit: 'Pilot arriving ships',
  nell: 'Warp barges onto the quay',
  mara: 'Run a floating first-aid station',
  bram: 'Service the harbor guns',
  paz: 'Recover lost quay cargo',
}
export const commandGrade = (hand: ServingHand) => specialtyGrade(hand) + (hand.role === 'captain' ? 1 : 0)
export type DutyCommand = { type: 'prizeDuty'; id: number; day: number; order: 'start' | 'settle' }
export function prizeDutyOffer(ship: RegisteredPrize) {
  const hand = ship.captain
  if (!hand) return
  const grade = commandGrade(hand)
  const good = GOODS[ship.cargo.good].name.toLowerCase()
  const crates = hand.id === 'paz' ? Math.min(10 - ship.cargo.quantity, 1 + Math.floor(grade / 2)) : 0
  const crowns = hand.id === 'paz' ? 0 : 4 + 3 * grade
  const pay = crowns ? crowns + ' cr' : crates + ' ' + good + (crates === 1 ? ' crate' : ' crates')
  return { title: DUTIES[hand.id], grade, crates, crowns, pay, enabled: crates + crowns > 0 }
}
export function workPrizeDuty(state: GameState, action: DutyCommand) {
  const ship = state.command.prizes.find((p) => p.id === action.id && p.port === state.port)
  if (state.voyage || !ship || !ship.captain) return
  const offer = prizeDutyOffer(ship)!
  if (action.order === 'start') {
    if (action.day !== state.day || ship.duty || !offer.enabled) return
    // Freeze the rate and the space promised on this hull when its captain signs.
    ship.duty = { started: state.day, crates: offer.crates, crowns: offer.crowns }
    return ship.captain.id === 'paz'
      ? 'The prize crew began recovering ' + GOODS[ship.cargo.good].name.toLowerCase() + ' for its hold.'
      : CREW_PROFILES[ship.captain.id].name + ' took the harbor duty for ' + offer.pay + '.'
  }
  const duty = ship.duty
  if (action.order !== 'settle' || !duty || action.day !== duty.started || state.day <= duty.started) return
  state.coins += duty.crowns
  ship.cargo.quantity += duty.crates
  delete ship.duty
  ship.captain.mateXP++
  return duty.crates
    ? 'Recovered ' + duty.crates + ' crates into prize ' + ship.id + '’s own hold.'
    : 'Collected ' + duty.crowns + ' crowns earned by prize ' + ship.id + ' at its berth.'
}
