import { GOODS } from './data'
import { prizeDutyOffer } from './prize-duty'
import type { RegisteredPrize } from './prize-command'
import type { Command, GameState } from './model'
import { COMMAND_TRAINING, handLevel, officerOffer, type Preparation, type ServingHand } from './prize-command'
import {
  CREW_PROFILES,
  PORT_CANDIDATE,
  canHireSailor,
  specialtyEffect,
  specialtyGrade,
  specialtyLessonCost,
  type SailorId,
} from './crew-specialties'

interface CrewControls {
  button(label: string, action: () => void, options?: { disabled?: boolean; secondary?: boolean }): string
  act(command: Command): void
}

export function shipyardCrew(state: GameState, ui: CrewControls): string {
  const candidate = PORT_CANDIDATE[state.port]
  const name = CREW_PROFILES[candidate.id]
  const canHire = canHireSailor(state, candidate.id)
  const sign = canHire
    ? `<article class="sk-card"><h2>Available for hire</h2><h3>${name.name} · ${name.specialty}</h3><p>${name.trait} ${specialtyEffect(candidate.id, 1)} ${state.ship.crew >= 24 ? 'Takes an existing deck berth.' : 'Adds one hand to your crew.'}</p>${ui.button('Hire ' + name.name + ' · ' + candidate.cost + ' cr', () => ui.act({ type: 'hireSailor', sailor: candidate.id }), { disabled: state.coins < candidate.cost })}</article>`
    : ''
  const officer = (course: Preparation, id?: SailorId) => {
    const offer = officerOffer(state, course, id)
    return ui.button(
      offer.title + (offer.cost ? ' · ' + offer.cost + ' cr' : ''),
      () => ui.act({ type: 'prepareCommand', course, sailor: id }),
      { disabled: !offer.eligible || state.coins < offer.cost, secondary: true },
    )
  }
  const row = (hand: ServingHand) => {
    const person = CREW_PROFILES[hand.id],
      grade = specialtyGrade(hand)
    const term = hand.role === 'mate' ? 'First mate' : 'Deckhand'
    const cost = specialtyLessonCost(grade)
    const task = hand.role === 'deckhand' ? 'appoint' : 'standDown'
    const prep = officerOffer(state, task, hand.id)
    const appointment = state.port === 'copperfall' && prep.eligible ? officer(task, hand.id) : ''
    const coaching = officerOffer(state, 'coach', hand.id)
    const learn =
      grade < 3
        ? ui.button(
            'Train ' + person.name + ' · ' + cost + ' cr',
            () => ui.act({ type: 'trainSpecialty', sailor: hand.id, fromGrade: grade }),
            { disabled: state.coins < cost },
          )
        : ''
    const service =
      hand.role === 'mate'
        ? handLevel(hand) === 3
          ? 'Qualified for command.'
          : hand.mateXP + '/2 first-mate XP toward command.'
        : hand.deckXP >= 2
          ? 'Qualified for first mate at Copperfall.'
          : hand.deckXP + '/2 deck XP toward first mate.'
    return `<details class="sk-fold"><summary>${person.name} · ${person.specialty} ${grade || 'apprentice'}</summary><p>${term} · ${service}</p>
      <p>${grade ? specialtyEffect(hand.id, grade) : person.trait}${grade < 3 ? ' Next grade: ' + specialtyEffect(hand.id, grade + 1) : ''}</p>
      ${hand.coached ? '<p>Coaching booked for the next job.</p>' : ''}<div class="sk-actions">${learn} ${coaching.eligible ? officer('coach', hand.id) : ''} ${appointment}</div></details>`
  }
  const spare =
    state.port === 'copperfall'
      ? `<article class="sk-card"><h2>Spare captain</h2><p>${officerOffer(state, 'hire').detail}</p>${state.command.hired ? '' : officer('hire')}</article>`
      : ''
  return (
    sign +
    `<article class="sk-card"><h2>Wayfarer watch bill</h2><p>Completed jobs train the assigned crew. A specialty lesson advances one grade immediately. Coaching (${COMMAND_TRAINING.coaching} cr) doubles one sailor’s service XP on the next job.</p>${state.command.aboard.map(row).join('')}</article>` +
    spare
  )
}

export function prizeDutyControls(state: GameState, ship: RegisteredPrize, ui: CrewControls): string {
  const offer = prizeDutyOffer(ship)
  if (!offer || !ship.captain) return ''
  const duty = ship.duty
  if (duty) {
    const due = duty.started + 1
    const reward = duty.crowns
      ? duty.crowns + ' crowns'
      : duty.crates + ' crates of ' + GOODS[ship.cargo.good].name.toLowerCase()
    return (
      '<p>' +
      offer.title +
      ' · ' +
      (state.day < due ? 'Ready on day ' + due : 'Duty complete') +
      '.</p>' +
      (state.day >= due
        ? ui.button('Collect ' + reward, () =>
            ui.act({ type: 'prizeDuty', id: ship.id, order: 'settle', day: duty.started }),
          )
        : '')
    )
  }
  const note = offer.enabled
    ? 'Returns ' + offer.pay + ' here on day ' + (state.day + 1) + '.'
    : 'Unload the prize to make room for recovered cargo.'
  return (
    '<p>' +
    CREW_PROFILES[ship.captain.id].specialty +
    ' ' +
    offer.grade +
    ' on this ship. ' +
    note +
    '</p>' +
    ui.button(offer.title, () => ui.act({ type: 'prizeDuty', id: ship.id, order: 'start', day: state.day }), {
      disabled: !offer.enabled,
    })
  )
}
