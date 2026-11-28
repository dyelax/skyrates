import { artwork } from './artwork'
import { CITY_ECONOMY } from './city-economy'
import { FITTED_CANNONS, nextCannonFit } from './drill'
import { FITTING_LIMIT, ratedSpeed, ratedYaw } from './flight-fittings'
import { icon } from './icons'
import type { Controls } from './interiors'
import { cargoUsed, PORT_IDS, PORTS, upgradeOffer, type GameState, type UpgradeId } from './model'
import './shipyard-refits.css'

const speed = (rank: number) => Math.round(ratedSpeed(3, rank))
const turn = (rank: number) => Math.round(ratedYaw(1, rank) * 180 / Math.PI)

export function refitCard(state: GameState, ui: Controls) {
  const { ship } = state
  const sails = ship.sailRank ?? 0, helm = ship.helmRank ?? 0
  const bow = ship.bowRating ?? 0
  function fitting(id: UpgradeId, symbol: string, title: string, current: number, next: number, unit: string, detail: string) {
    const offer = upgradeOffer(state, id)
    const yards = PORT_IDS.filter(port => CITY_ECONOMY[port].upgrades.includes(id))
    const full = next === current
    const value = full ? current : current + ' → ' + next
    const action = full ? '<small>Fully fitted</small>' : yards.includes(state.port)
      ? `<button type="button" class="sk-button" data-action="${ui.register(() => ui.act({ type: 'upgrade', upgrade: id }))}" aria-label="Fit ${title} for ${offer.cost} crowns" ${state.coins < offer.cost || !offer.available ? 'disabled' : ''}>${offer.cost} cr</button>`
      : `<small>${yards.map(port => PORTS[port].name).join(' · ')}</small>`
    return `<li class="yard-fitting"><i>${icon(symbol)}</i><div><h3>${title}</h3><strong>${value} ${unit}</strong><p>${detail}</p></div><span>${action}</span></li>`
  }
  const railFit = nextCannonFit(ship.cannons, ship.guns)
  const railRow = railFit === ship.cannons && ship.guns < FITTED_CANNONS.length - 1
    ? fitting('guns', 'anchor', 'Rail battery', ship.guns, ship.guns + 1, 'rating', 'Improve the guns already aboard')
    : fitting('guns', 'anchor', 'Rail battery', ship.cannons, railFit, 'guns', upgradeOffer(state, 'guns').description)
  const repair = upgradeOffer(state, 'repair')
  return `<div class="yard-refits">
    <div class="yard-vessel"><div><h2>Wayfarer</h2><p>${cargoUsed(state)} / ${ship.hold} hold · ${ship.hull} / ${ship.maxHull} hull</p></div>
      <img alt="" width="180" height="54" src="${artwork('schooner-top')}"></div>
    <ul class="yard-fittings">
      ${fitting('sails', 'wind', 'Sail plan', speed(sails), speed(Math.min(sails + 1, FITTING_LIMIT)), 'm/s', 'Full sail in still air')}
      ${fitting('helm', 'ship-wheel', 'Steering vanes', turn(helm), turn(Math.min(helm + 1, FITTING_LIMIT)), '°/s', 'Turn rate at full sail')}
      ${fitting('hold', 'package', 'Cargo racks', ship.hold, Math.max(ship.hold, Math.min(32, ship.hold + 4)), 'units', 'Space for cargo and prizes')}
      ${fitting('hull', 'shield', 'Hull armor', ship.maxHull, Math.max(ship.maxHull, Math.min(200, ship.maxHull + 25)), 'hull', 'Reinforce and restore the hull')}
      ${railRow}
      ${fitting('chaser', 'compass', 'Bow chaser', bow, Math.min(3, bow + 1), 'grade', bow ? 'Range, damage and reload' : 'Fit a forward-facing gun')}
    </ul>
    ${ship.hull < ship.maxHull ? `<div class="sk-actions">${ui.button('Repair hull · ' + repair.cost + ' cr', () => ui.act({ type: 'upgrade', upgrade: 'repair' }), { disabled: !repair.available || state.coins < repair.cost })}</div>` : ''}
    <div class="sk-actions">${ui.button('Practice helm and gunnery', () => ui.act({ type: 'practiceDrill' }), { secondary: true })}</div>
  </div>`
}
