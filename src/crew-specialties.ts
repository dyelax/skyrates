import type { GameState } from './model'
import type { PortId } from './data'
import type { ServingHand } from './prize-command'

export const CREW_PROFILES = {
  wren: { name: 'Wren Pell', specialty: 'Watchkeeping', trait: 'A steady watchkeeper.', command: 2 },
  kit: { name: 'Kit Venn', specialty: 'Pilotage', trait: 'A quick-eyed navigator.', command: 1 },
  nell: {
    name: 'Nell Pike',
    specialty: 'Boarding lines',
    trait: 'A boatswain from the orchard docks.',
    command: 2,
  },
  mara: { name: 'Mara Quill', specialty: 'Triage', trait: 'A medic from the glassworks infirmary.', command: 1 },
  bram: { name: 'Bram Rook', specialty: 'Gunnery', trait: 'A gun fitter from the chain yard.', command: 1 },
  paz: {
    name: 'Paz Orr',
    specialty: 'Salvage rigging',
    trait: 'A rigger from the outer survey boats.',
    command: 1,
  },
} as const
export type SailorId = keyof typeof CREW_PROFILES
export const STARTING_HANDS = ['wren', 'kit'] as const
export const PORT_CANDIDATE: Record<PortId, { id: SailorId; cost: number }> = {
  sunstep: { id: 'nell', cost: 34 },
  glasshouse: { id: 'mara', cost: 48 },
  copperfall: { id: 'bram', cost: 64 },
  meridian: { id: 'paz', cost: 70 },
}
export const specialtyLessonCost = (from: number) => [20, 36, 60][from]
export const starterHand = (id: SailorId) => id === 'wren' || id === 'kit'
export function specialtyGrade(hand: ServingHand) {
  const service = hand.deckXP + hand.mateXP
  const entry = starterHand(hand.id) ? 0 : 1
  const earned = service >= 6 ? 3 : service >= 3 ? 2 : service >= 1 ? 1 : entry
  return Math.max(hand.training ?? 0, earned)
}
export function servingGrade(state: GameState, id: SailorId) {
  const hand = state.command.aboard.find((h) => h.id === id)
  return hand ? specialtyGrade(hand) : 0
}
export function specialtyEffect(id: SailorId, grade: number) {
  switch (id) {
    case 'wren':
      return '+' + grade * 0.25 + ' boarding crew strength.'
    case 'kit':
      return '+' + grade * 2 + ' crowns on new bonded-mail contracts.'
    case 'nell':
      return 'Boarding lines fasten ' + grade * 8 + '% sooner while alongside.'
    case 'mara':
      return grade * 12 + '% fewer new crew wounds after combat.'
    case 'bram':
      return grade * 4 + '% shorter cannon reloads.'
    case 'paz':
      return 'Collect falling cargo from ' + (29 + grade * 5) + ' m away.'
  }
}
export function canHireSailor(state: GameState, id: SailorId) {
  return (
    PORT_CANDIDATE[state.port].id === id &&
    !state.command.aboard.some((h) => h.id === id) &&
    !state.command.prizes.some((p) => p.captain?.id === id)
  )
}
