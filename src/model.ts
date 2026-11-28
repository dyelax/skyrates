import { workPrizeDuty } from './prize-duty'
import { newWreckItems, validWreckChanges } from './world-wrecks'
import { FITTING_LIMIT, validFitting, type FlightFittings } from './flight-fittings'
import { cargoUsed, carryPrizeGold, migratePrizeGold, tradePrizeCargo, PRIZE_VALUE_PER_SPACE, type HarborStores, type PrizeTrade } from './harbor-stores'
export { cargoUsed } from './harbor-stores'
import { PORT_CANDIDATE, canHireSailor, servingGrade, specialtyGrade, specialtyLessonCost, starterHand } from './crew-specialties'
import { joinRescue } from './world-skirmishes'
import { shipIdentity, trafficArmament, civicFit, recordPiracy, finishFactionFight, recordVesselTaking, settleShipGold, validStanding, type PoliticalStanding, type PoliticalDeed } from './world-factions'
import { fitBowGun } from './world-gunnery'
import { merchantShip } from './merchant-ships'
import {
  startWorldPursuit,
  settleWorldContact,
  provokeWorldMerchant,
  nearbyAttackableMerchant,
  strikeWorldContact,
  retireWorldContact,
  WORLD_PORTS,
  initWorldFlight,
  moorWorldFlight,
  nearbyDock,
  nearbyHail,
  resolveHail,
  restoreWorldContact,
  validWorldFlight,
  type WorldFlight,
} from './world-flight'
import { buildShip } from './battle-model'
import { launchWorldCombat } from './world-combat'
import { routeWeather } from './weather'
import { dropCount, recovered, salvageLabel, salvageReceipt } from './salvage'
import { validBattleSnapshot, type BattleEnding, type BattleSnapshot } from './battle-state'

import { acceptsCommand, newRegister, officerOffer, prizeManifest, COMMANDER_NAMES, validPrizeTerms, validRegister,
  canLearnPerk, hasCaptainPerk, qualifiedMate, creditMission, CAPTAIN_PERKS, CAPTAIN_XP_PER_LEVEL, LAST_CAPTAIN_LEVEL, type CaptainPerk, type ServingHand, CREW_PROFILES,
  type CommandRegister, type PrizeCommand, type PrizeTerms } from './prize-command'
export * from './prize-command'
import { RAIDER_PROFILES, appraise, legacyPirateSeed, legacyPirateTerms, raiderToll, rollPirate, tollSettlementLabel, validPirateTerms, type PirateTerms, type TollSettlement } from './raiders'
export * from './raiders'
import { seasonalAdjustment } from './seasonal-trade'
import { DRILL_STAGES, FITTED_CANNONS, GUN_POSITIONS, nextCannonFit, nextStage, type DrillStage } from './drill'
import {
  ABILITY_IDS,
  BEACON_COMMISSION,
  BONDED_MAIL,
  ENCOUNTERS,
  GOODS,
  GOOD_IDS,
  INVOICE_COST,
  PORTS,
  PORT_IDS,
  TENDER_DEED,
  UPGRADE_IDS,
  type AbilityId,
  type GoodId,
  type PortId,
  type UpgradeId,
} from './data'
import { allotment, CITY_ECONOMY, exchangeCycle } from './city-economy'
import { changeContact, validContacts, witnessCityOrder, type Contacts, type ContactCommand } from './characters'
import { buyerOffers, buyerOrders, deliverableQuantity, expireBuyerOrders, reconcileBuyerCargo, validBuyerLedger, stampedQuantity,
  type BuyerCommand, type BuyerLedger } from './buyer-orders'
import { gardenWorkReceipt, harvestLot, validGarden, type WinterGarden } from './winter-garden'
export * from './winter-garden'
export * from './buyer-orders'
export * from './data'

export interface Quote {
  buy: number
  sell: number
}
interface CargoBasis {
  quantity: number
  cost: number
}
export interface CargoLot extends CargoBasis {
  /** The pool before its first partial withdrawal. New purchases start a fresh pool. */
  basis?: CargoBasis
}
export interface Ship extends FlightFittings {
  hold: number
  hull: number
  maxHull: number
  guns: number
  cannons: number
  bowRating?: number
  crew: number
  veterans: number
  wounds?: number
}
export interface MarketVisit {
  day: number
  prices: Partial<Record<GoodId, Quote>>
  stock?: Partial<Record<GoodId, number>>
}
export interface Exchange {
  cycle: number
  purchases: Partial<Record<PortId, Partial<Record<GoodId, number>>>>
  orders: PortId[]
  services: PortId[]
}
export interface Freight {
  from: PortId
  to: PortId
  pay: number
  special: boolean
}
export interface Voyage {
  id: number
  from: PortId
  to: PortId
  phase: 'underway' | 'merchant' | 'tender' | 'raider' | 'battle' | 'prize'
  flight?: WorldFlight
  prepaidDays?: number
  waypoint?: PortId | null
  hailed?: string
  aggressor?: 'player' | 'defense'
  rescueFor?: string
  encounterId?: number
  battle?: BattleSnapshot
  prize?: PrizeTerms
  pirate?: PirateTerms
}
export interface GameState {
  version: 1
  standing?: PoliticalStanding
  politicalDeeds?: PoliticalDeed[]
  pirateSeed: number
  port: PortId
  day: number
  coins: number
  /** Carried by older saves. Converted on first load. */
  prizeGold?: number
  prizeCargo?: CargoLot
  stores?: HarborStores
  cargo: Record<GoodId, CargoLot>
  ship: Ship
  command: CommandRegister
  level: number
  xp: number
  tradeProfitRemainder: number
  notoriety: number
  ability: AbilityId | null
  mission: 'offered' | 'accepted' | 'invoice' | 'lit'
  firstWatch: 'new' | 'arrived' | 'briefed'
  certificate: 'none' | 'aboard' | 'paid'
  tender: 'unseen' | 'helped' | 'passed'
  specialFreightTaken: boolean
  mooredFlight?: WorldFlight
  lastEncounterId?: number
  voyageCount: number
  voyage: Voyage | null
  drill: DrillStage | null
  exchange: Exchange
  buyers: BuyerLedger
  garden: WinterGarden | null
  contacts: Contacts
  pricesSeen: Partial<Record<PortId, MarketVisit>>
  freight: Freight | null
  log: { day: number; text: string }[]
  notice: string
  pendingNotices: string[]
}

export type BattleResult = 'won' | 'boarded' | 'escaped' | 'lost' | 'enemyWreck' | 'ownWreck' | 'mutualWreck' | 'withdrawn' | 'yielded' | 'surrendered'
export const CAMPAIGN_RESULTS: Record<BattleEnding, BattleResult> = {
  victory:'enemyWreck', defeat:'ownWreck', escaped:'escaped', boarded:'surrendered', yielded:'yielded', withdrawn:'withdrawn', mutualWreck:'mutualWreck',
}
export type Command =
  | PrizeTrade
  | { type: 'storeCargo' | 'loadStores'; port: PortId; good: GoodId; quantity: number }
  | { type: 'treatCrew' }
  | ContactCommand
  | BuyerCommand
  | PrizeCommand
  | { type: 'chooseHarvest'; day: number; decision: 'buy' | 'pass' }
  | { type: 'acceptMission' | 'presentCommission' | 'deliverCertificate' | 'payInvoice' | 'continueVoyage' | 'engage' | 'evade' | 'takeFreight' | 'practiceDrill' | 'fillCityOrder' | 'useCityService' }
  | { type: 'payToll'; id: number; payment: 'cargo' | 'crowns' }
  | { type: 'endDrill'; skip: boolean }
  | { type: 'buy' | 'sell'; good: GoodId; quantity: number }
  | { type: 'sail'; to: PortId }
  | { type: 'castOff' }
  | { type: 'setWaypoint' | 'dockFlight'; id:number; port: PortId }
  | { type: 'hailFlight'; id:number; contact:string; manual?:boolean }
  | { type: 'leaveMerchant'; id:number }
  | { type: 'attackMerchant' | 'aidShip'; id:number; contact:string }
  | { type: 'tender'; help: boolean }
  | { type: 'resolveBattle'; id: number; result: BattleResult; hull: number; enemyHull?: number }
  | { type: 'upgrade'; upgrade: UpgradeId }
  | { type: 'chooseAbility'; ability: CaptainPerk }
export type GameCommand = Command

export interface UpgradeOffer {
  name: string
  description: string
  cost: number
  available: boolean
}
export const SAVE_KEY = 'skyrates.save.v1'
const charterLevel = PORTS[BEACON_COMMISSION.opens].requiredLevel

export function initialState(pirateSeed = globalThis.crypto.getRandomValues(new Uint32Array(1))[0]): GameState {
  const state: GameState = {
    version: 1,
    pirateSeed,
    port: BEACON_COMMISSION.home,
    day: 1,
    coins: BEACON_COMMISSION.startingCoins,
    cargo: {
      provisions: { quantity: 0, cost: 0 },
      glass: { quantity: 0, cost: 0 },
      machinery: { quantity: 0, cost: 0 },
      grafts: { quantity: 0, cost: 0 },
      prisms: { quantity: 0, cost: 0 },
      governors: { quantity: 0, cost: 0 },
      soundings: { quantity: 0, cost: 0 },
    },
    command: newRegister(),
    ship: { hold: 12, hull: 100, maxHull: 100, guns: 0, cannons: 1, crew: 6, veterans: 1 },
    level: 1,
    xp: 0,
    tradeProfitRemainder: 0,
    notoriety: 0,
    ability: null,
    mission: 'offered',
    firstWatch: 'new',
    certificate: 'none',
    tender: 'unseen',
    specialFreightTaken: false,
    voyageCount: 0,
    voyage: null,
    drill: null,
    exchange: freshExchange(1),
    buyers: { seed: 0, orders: [] },
    garden: null,
    contacts: {},
    pricesSeen: {},
    freight: null,
    log: [{ day: 1, text: 'Took the helm at Sunstep Quay. Harbormaster Vale has a commission waiting.' }],
    notice: '',
    pendingNotices: [],
  }
  rememberMarket(state)
  return state
}

export function routeDays(from: PortId, to: PortId): number {
  return PORTS[from].daysTo[to]
}

export function isUnlocked(state: GameState, port: PortId): boolean {
  return PORT_IDS.includes(port) && state.level >= PORTS[port].requiredLevel
}

function updateFlightLoad(state: GameState) {
  const flight = state.voyage?.flight ?? state.mooredFlight
  const salvage = state.voyage?.battle?.salvage
  if (flight) flight.load = (cargoUsed(state) + (salvage ? recovered(salvage) : 0)) / state.ship.hold
}

export function priceAt(state: GameState, port: PortId, good: GoodId): Quote {
  // A three-day price cycle keeps remembered quotes useful while ports retain their specialties.
  const cycle = (Math.floor((state.day - 1) / 3) + PORT_IDS.indexOf(port) + GOOD_IDS.indexOf(good)) % 3
  const price = Math.max(3, PORTS[port].prices[good] + cycle - 1 + seasonalAdjustment(port, good, state.day))
  const wholesale = Math.floor(price * 0.9)
  const sell = Math.max(1, Math.min(price - 2, wholesale - 1))
  const buy = hasCaptainPerk(state, 'broker') ? wholesale : price
  return { buy, sell }
}

function freshExchange(day: number): Exchange {
  return { cycle: exchangeCycle(day), purchases: {}, orders: [], services: [] }
}

function currentExchange(state: GameState): Exchange {
  return state.exchange.cycle === exchangeCycle(state.day) ? state.exchange : freshExchange(state.day)
}

export function stockAt(state: GameState, port: PortId, good: GoodId): number {
  const bought = currentExchange(state).purchases[port]?.[good] ?? 0
  return Math.max(0, allotment(port, good, state.day) - bought)
}

function rememberMarket(state: GameState, port = state.port) {
  state.pricesSeen[port] = {
    day: state.day,
    prices: Object.fromEntries(GOOD_IDS.map(good => [good, priceAt(state, port, good)])),
    stock: Object.fromEntries(GOOD_IDS.map(good => [good, stockAt(state, port, good)])),
  }
}

export function cityOrder(state: GameState) {
  const order = CITY_ECONOMY[state.port].order
  const pay = order.quantity * priceAt(state, state.port, order.good).sell + order.premium
  const filled = currentExchange(state).orders.includes(state.port)
  return { ...order, pay, filled, ready: !filled && state.cargo[order.good].quantity >= order.quantity }
}

export function cityService(state: GameState) {
  const used = currentExchange(state).services.includes(state.port)
  if (state.port === 'glasshouse') {
    return { name: 'Reserve a cooling rack', description: 'Bring two solar glass and eight crowns. The choir will anneal one optical prism blank for your hold.', used, ready: !used && state.coins >= 8 && state.cargo.glass.quantity >= 2 }
  }
  if (state.port === 'meridian') {
    return { name: 'Buy the pilot dispatch', description: 'Six crowns buys today’s courier sheet of prices and remaining lots at all four ports. Read it in your sky chart.', used, ready: !used && state.coins >= 6 }
  }
  return null
}

export function fullCrewStrength(state: GameState): number {
  return (state.ship.crew + 1.5 * state.ship.veterans + .25*servingGrade(state,'wren')) * (hasCaptainPerk(state, 'leader') ? 1.25 : 1)
}

export function boardingStrength(state: GameState): number {
  return Math.max(0, fullCrewStrength(state) - (state.ship.wounds ?? 0))
}

export function prestigeTitle(state: GameState): string {
  if (state.notoriety >= 6) return 'Famed sky captain'
  if (state.notoriety >= 3) return 'Known on the skyways'
  if (state.notoriety >= 1) return 'Familiar face'
  return 'Unknown captain'
}

export function greeting(state: GameState): string {
  switch (state.port) {
    case 'sunstep':
      if (state.mission === 'lit')
        return '“I saw it from the quay last night. First light on the outer route in six weeks.” Vale makes room for you at the chart table.'
      if (state.mission === 'offered')
        return '“You carried those letters up my steps in all weathers. Now there are six bags under my desk. The beacon toll fund is frozen until an outer pilot witnesses the light. Will you carry the risk with us?”'
      if (state.notoriety > 0)
        return 'Vale puts down her manifest. “The pilots have been talking about you. How fares the beacon?”'
      return '“A light for every ship past the horizon,” Vale says. “You’ll find the keeper above the glassworks.”'
    case 'glasshouse':
      if (state.mission === 'accepted') return 'Iona dries her hands on her apron. “That looks like Vale’s seal. Shall we see what she’s sent me?”'
      if (state.mission === 'invoice')
        return `Iona sets a brass-bound crate on the counter. “Lens is cut. Fitting is included. That’ll be ${INVOICE_COST} crowns.” A dockworker mentions Copperfall is buying glass for its greenhouses.`
      if (state.mission === 'lit')
        return '“Come up and see it tonight,” Iona says. A ribbon of light sweeps the glazing sheds.'
      return 'The keeper polishes a lens beside the cold lamp. “Vale at Sunstep is still looking for a captain.”'
    case 'copperfall':
      if (state.tender === 'helped' && !state.specialFreightTaken)
        return '“Neri says you towed her in. She left you a freight docket. I put it aside on my desk.”'
      if (state.tender === 'helped')
        return '“Neri vouches for you. Pull up a chair, Captain.”'
      if (state.tender === 'passed')
        return 'Neri has lashed a spare towline to the tender. At the desk, the yardmaster points you to the ordinary freight board.'
      return '“Our furnace crews can make a keel in a week,” Orr says. “But every pane in our new greenhouses has to be shipped in.”'
    case 'meridian':
      return state.notoriety >= 3
        ? '“There’s the beacon captain!” Pilot Sen beckons you to the front berth. “We’ve a hungry weather crew up here.”'
        : 'Pilot Sen ties off your bowline. “Welcome to the outer skyways.”'
  }
}

export function freightOffer(state: GameState): Omit<Freight, 'from'> | null {
  if (state.voyage || state.freight) return null
  const contract = TENDER_DEED.contract
  if (state.port === contract.from && state.tender === 'helped' && !state.specialFreightTaken) {
    return { to: contract.to, pay: contract.pay, special: true }
  }
  const to = PORTS[state.port].mailTo
  return { to, pay: BONDED_MAIL.basePay + BONDED_MAIL.payPerDay * routeDays(state.port, to) + 2*servingGrade(state,'kit'), special: false }
}

export function upgradeOffer(state: GameState, upgrade: UpgradeId): UpgradeOffer {
  const offer = shipOffer(state, upgrade)
  return { ...offer, available: offer.available && CITY_ECONOMY[state.port].upgrades.includes(upgrade) }
}

function shipOffer(state: GameState, upgrade: UpgradeId): UpgradeOffer {
  const ship = state.ship
  switch (upgrade) {
    case 'sails':
    case 'helm': {
      const sails = upgrade === 'sails'
      const rank = (sails ? ship.sailRank : ship.helmRank) ?? 0
      return {
        name: sails ? 'Sail plan' : 'Steering vanes',
        description: sails ? 'More speed at cruise and full sail.' : 'A quicker response and tighter turns.',
        cost: (sails ? [48, 90, 145] : [36, 72, 120])[rank] ?? 0,
        available: rank < FITTING_LIMIT,
      }
    }
    case 'hold':
      return {
        name: 'Hold extension',
        description: 'Fit racks for 4 more crates.',
        cost: 48 + (ship.hold - 12) * 5,
        available: ship.hold < 32,
      }
    case 'hull':
      return {
        name: 'Hull plating',
        description: 'Increase maximum and current hull by 25.',
        cost: 65 + (ship.maxHull - 100),
        available: ship.maxHull < 200,
      }
    case 'guns': {
      const fitted = nextCannonFit(ship.cannons, ship.guns)
      const added = fitted - ship.cannons
      const early = [
        '',
        'Add a starboard bow gun.',
        'Fit a second port gun for a broadside.',
        'Fit a second starboard gun for a broadside.',
        'Fit a third port gun amidships.',
        'Fit a third starboard gun amidships.',
      ]
      return {
        name: added > 1 ? `Fit ${added} cannons` : added ? 'Fit another cannon' : 'Cannon refit',
        description:
          early[ship.cannons] ||
          (added
            ? `Build out both rails to ${fitted / 2} cannons each.`
            : ship.guns < 5
              ? 'Improve the guns already fitted on both rails.'
              : 'Both rails carry their full battery.'),
        cost: (70 + 40 * ship.guns) * Math.max(1, added),
        available: ship.guns < FITTED_CANNONS.length - 1 || added > 0,
      }
    }
    case 'chaser': {
      const rating = ship.bowRating ?? 0
      return {
        name: rating ? 'Upgrade bow chaser' : 'Mount bow chaser',
        description:
          rating === 0
            ? 'Fit a forward-facing gun. Your rail cannons stay in place.'
            : rating === 3
              ? 'The bow chaser is fully upgraded.'
              : 'Increase the bow gun’s range and damage and shorten its reload.',
        cost: [85, 145, 235, 0][rating],
        available: rating < 3,
      }
    }
    case 'crew':
      return {
        name: 'Hire deckhands',
        description: 'Sign on two novice deckhands.',
        cost: 26,
        available: ship.crew + 2 <= 24,
      }
    case 'veteran':
      return {
        name: 'Hire a veteran',
        description: 'Sign on one fighter worth 2½ novice hands in a boarding action.',
        cost: 44,
        available: ship.crew < 24,
      }
    case 'repair':
      return {
        name: 'Repair hull',
        description: 'Restore the hull to full strength.',
        cost: Math.ceil((ship.maxHull - ship.hull) / 2),
        available: ship.hull < ship.maxHull,
      }
  }
}

function record(state: GameState, text: string) {
  state.notice = text
  state.log.unshift({ day: state.day, text })
}

function experience(state: GameState, amount: number) {
  // The outer chart is a charter privilege earned by restoring the beacon.
  state.xp = state.level === 1 ? Math.min(90, state.xp + amount) : state.xp + amount
  if (state.level > 1) {
    const level = Math.min(LAST_CAPTAIN_LEVEL, 1 + Math.floor(state.xp / CAPTAIN_XP_PER_LEVEL))
    if (level > state.level) {
      state.pendingNotices.push(`Reached captain level ${level}. Spend your earned perk points in the captain’s log.`)
      state.level = level
    }
  }
}

export const TRADE_PROFIT_PER_XP = 10

export function awardTradeExperience(state: GameState, realizedProfit: number): void {
  if (realizedProfit <= 0) return
  const carry = state.tradeProfitRemainder + (realizedProfit % TRADE_PROFIT_PER_XP)
  const earned = Math.floor(realizedProfit / TRADE_PROFIT_PER_XP) + Math.floor(carry / TRADE_PROFIT_PER_XP)
  state.tradeProfitRemainder = carry % TRADE_PROFIT_PER_XP
  experience(state, earned)
}

function arrive(state: GameState, port: PortId) {
  const voyage = state.voyage
  if (!voyage) return
  const previous = voyage.from
  if (!voyage.flight) return
  const a = WORLD_PORTS[previous],
    b = WORLD_PORTS[port]
  const extraDistance = Math.max(0, voyage.flight.distance - Math.hypot(a.x - b.x, a.y - b.y))
  const sailingDays =
    Math.max(1, routeDays(previous, port)) +
    Math.floor(
      extraDistance /
        Math.hypot(WORLD_PORTS.glasshouse.x - WORLD_PORTS.sunstep.x, WORLD_PORTS.glasshouse.y - WORLD_PORTS.sunstep.y),
    )
  state.day += Math.max(0, sailingDays - (voyage.prepaidDays ?? 0))
  moorWorldFlight(voyage.flight, port)
  delete voyage.flight.wrecks
  state.mooredFlight = voyage.flight
  state.port = port
  state.voyage = null
  rememberMarket(state)
  record(state, 'Docked at ' + PORTS[state.port].name + ' after leaving ' + PORTS[previous].name + '.')
  if (state.freight?.to === state.port) {
    const job = state.freight
    state.coins += job.pay
    state.freight = null
    creditMission(state)
    experience(state, job.special ? TENDER_DEED.contract.xp : BONDED_MAIL.xp)
    record(
      state,
      (job.special ? 'Delivered Neri’s freight' : 'Delivered the bonded freight') +
        ' and earned ' +
        job.pay +
        ' crowns.',
    )
  }
  if (state.port === BEACON_COMMISSION.keeperPort && state.mission === 'accepted') {
    record(state, 'Moored below the glassworks. Iona receives dispatches at the lamp office above the furnaces.')
  }
  const contract = TENDER_DEED.contract
  if (state.port === contract.from && state.tender === 'helped' && !state.specialFreightTaken) {
    record(
      state,
      `Skipper Neri remembers your tow. A freight run to ${PORTS[contract.to].name} is yours for ${contract.pay} crowns.`,
    )
  }
}

function addCargo(lot: CargoLot, quantity: number, cost: number) {
  lot.quantity += quantity
  lot.cost += cost
  delete lot.basis
}

function remainingCargoCost(basis: CargoBasis, remaining: number) {
  // Round the cost of all crates removed from this pool once, to the nearest crown.
  // Use integer arithmetic even for a large hold in an older save.
  const units = BigInt(basis.quantity)
  const used = BigInt(basis.quantity - remaining)
  return basis.cost - Number((BigInt(basis.cost) * used + units / 2n) / units)
}

export function releaseCargo(lot: CargoLot, quantity: number): number {
  const remaining = lot.quantity - quantity
  const basis = lot.basis ?? { quantity: lot.quantity, cost: lot.cost }
  const remainingCost = remaining === 0 ? 0 : remainingCargoCost(basis, remaining)
  const releasedCost = lot.cost - remainingCost
  lot.quantity = remaining
  lot.cost = remainingCost
  // A uniform remainder has no fractional crowns left to allocate.
  if (remaining > 1 && remainingCost % remaining !== 0) lot.basis = basis
  else delete lot.basis
  return releasedCost
}

function settleToll(state: GameState, settlement: TollSettlement) {
  for (const { good, quantity } of settlement.cargo) releaseCargo(state.cargo[good], quantity)
  state.coins += settlement.change - settlement.coins
}

function trade(state: GameState, action: Extract<Command, { good: GoodId }>): boolean {
  const { good, quantity } = action
  if (!GOOD_IDS.includes(good) || !Number.isSafeInteger(quantity) || quantity <= 0) return false
  const lot = state.cargo[good]
  const quote = priceAt(state, state.port, good)
  if (action.type === 'buy') {
    const total = quantity * quote.buy
    if (total > state.coins || quantity > state.ship.hold - cargoUsed(state) || quantity > stockAt(state, state.port, good)) return false
    state.exchange = currentExchange(state)
    const bought = state.exchange.purchases[state.port] ??= {}
    bought[good] = (bought[good] ?? 0) + quantity
    state.coins -= total
    addCargo(lot, quantity, total)
    record(state, 'Bought ' + quantity + ' ' + GOODS[good].name.toLowerCase() + ' for ' + total + ' crowns.')
  } else {
    if (quantity > lot.quantity) return false
    const total = quantity * quote.sell
    const cost = releaseCargo(lot, quantity)
    state.coins += total
    const profit = total - cost
    awardTradeExperience(state, profit)
    const result = profit === 0 ? 'Broke even.' : `${Math.abs(profit)}-crown ${profit > 0 ? 'profit' : 'loss'}.`
    record(state, `Sold ${quantity} ${GOODS[good].name.toLowerCase()} for ${total} crowns. ${result}`)
  }
  rememberMarket(state)
  return true
}

export function laneTraffic(
  state: GameState,
  departure: PortId,
  destination: PortId,
  day: number,
  voyage: number,
): 'none' | 'tender' | 'raiders' {
  if (voyage <= ENCOUNTERS.safeOpeningVoyages) return 'none'
  if (state.tender === 'unseen') return 'tender'
  // The first patrol introduces the toll. Later routes may have a known patrol
  // as well as the independent traffic already moving across the entire world.
  if (voyage === ENCOUNTERS.tenderFromVoyage + 1) return 'raiders'
  const scout = legacyPirateSeed(`lookout/${state.pirateSeed}/${day}/${departure}/${destination}`)
  return scout % 100 < 38 ? 'raiders' : 'none'
}

export function encounterId(leg: Voyage): number {
  return leg.encounterId ?? leg.id
}

function flightFor(state: GameState, leg: Voyage, departureDay: number, previous?: WorldFlight) {
  const suggest = leg.from === 'sunstep' ? 'glasshouse' : 'sunstep'
  const destination = leg.from === leg.to ? suggest : leg.to
  const safe = leg.id <= ENCOUNTERS.safeOpeningVoyages
  const encounter = leg.pirate ? 'raiders' : laneTraffic(state, leg.from, destination, departureDay, leg.id)
  return initWorldFlight({
    seed: (state.pirateSeed ^ Math.imul(leg.id, 0x9e3779b1)) >>> 0,
    origin: leg.from,
    destination,
    weather: routeWeather(leg.from, destination, departureDay),
    encounter: leg.phase === 'battle' || leg.phase === 'raider' || leg.phase === 'prize' ? 'raiders' : encounter,
    sailRank: state.ship.sailRank,
    helmRank: state.ship.helmRank,
    load: cargoUsed(state) / state.ship.hold,
    safe,
    standing:state.standing,
    previous,
  })
}

/** The old port screen has no position; an existing berth always wins on reload. */
export function worldAtBerth(state: GameState): WorldFlight {
  const fittings = {
    ...(state.ship.sailRank ? { sailRank: state.ship.sailRank } : {}),
    ...(state.ship.helmRank ? { helmRank: state.ship.helmRank } : {}),
    load: cargoUsed(state) / state.ship.hold,
  }
  if (state.mooredFlight) return { ...state.mooredFlight, ...fittings }
  return initWorldFlight({
    seed: state.pirateSeed,
    origin: state.port,
    destination: state.port,
    weather: routeWeather(state.port, state.port, state.day),
    encounter: 'none',
    safe: state.voyageCount === 0,
    standing: state.standing,
    ...fittings,
  })
}

export function checkpointBerth(state: GameState, flight: WorldFlight): GameState {
  if (state.voyage || state.drill || !validWorldFlight(flight) || flight.origin !== state.port) return state
  const old = state.mooredFlight
  if (old && (flight.seed !== old.seed || flight.elapsed < old.elapsed)) return state
  return { ...state, mooredFlight: { ...structuredClone(flight), load:cargoUsed(state)/state.ship.hold } }
}

export function checkpointFlight(
  state: GameState,
  id: number,
  snapshot: WorldFlight,
  battle?: BattleSnapshot,
): GameState {
  const leg = state.voyage
  const previous = leg?.flight
  if (
    !leg ||
    !previous ||
    leg.id !== id ||
    !['underway', 'raider', 'merchant', 'battle'].includes(leg.phase) ||
    state.drill ||
    !validWorldFlight(snapshot) ||
    !validWreckChanges(previous,snapshot,leg.phase==='battle' ? leg.hailed : undefined) ||
    snapshot.seed !== previous.seed ||
    snapshot.elapsed < previous.elapsed ||
    snapshot.distance < previous.distance ||
    previous.spentIds.some(actor => !snapshot.spentIds.includes(actor)) ||
    snapshot.spentIds.some(id => !previous.spentIds.includes(id) && id !== leg.hailed &&
      !(previous.skirmish && [previous.skirmish.attacker,previous.skirmish.defender].includes(id) &&
        !snapshot.traffic.some(a=>a.id===id)) &&
      !(leg.phase==='battle' && previous.traffic.some(a=>a.id===id && a.behavior==='pursuing')))
  )
    return state
  let next: GameState = { ...state, voyage: { ...leg, flight: structuredClone(snapshot) } }
  if (leg.phase === 'battle') {
    if (
      !battle ||
      battle.worldActor !== leg.hailed ||
      battle.player.x !== snapshot.player.x ||
      battle.player.y !== snapshot.player.y
    )
      return state
    const checked = checkpointBattle(next, encounterId(leg), battle)
    if (checked === next) return state
    next = checked
  } else if (leg.phase === 'raider' || leg.phase === 'merchant') {
    const other = snapshot.traffic.find(actor => actor.id === leg.hailed)
    if (other && Math.hypot(other.ship.x - snapshot.player.x, other.ship.y - snapshot.player.y) > 600) {
      settleWorldContact(next.voyage!.flight!, other.id)
      resumeFlight(next.voyage!)
      next.notice = 'Their signal falls astern.'
    }
  }
  const reserved = battle?.salvage ? recovered(battle.salvage) : 0
  for (const wreck of snapshot.wrecks??[]) {
    const prior = previous.wrecks?.find(w=>w.id===wreck.id)
    const {freight,quote} = newWreckItems(prior,wreck)
    if (!freight && !quote) continue
    if (freight > next.ship.hold-cargoUsed(next)-reserved) return state
    if (freight) {
      if (next.cargo === state.cargo) next.cargo = structuredClone(next.cargo)
      addCargo(next.cargo[wreck.good],freight,0)
    }
    if (carryPrizeGold(next,quote,reserved)!==quote) return state
  }
  updateFlightLoad(next)
  return next
}

function resumeFlight(leg: Voyage) {
  leg.phase = 'underway'
  delete leg.battle
  delete leg.prize
  delete leg.hailed
  delete leg.pirate
  delete leg.encounterId
  delete leg.aggressor
  delete leg.rescueFor
  if (leg.flight) {delete leg.flight.playerTarget;delete leg.flight.protecting}
}

function hailShip(state: GameState, leg: Voyage, id: string, manual: boolean): boolean {
  const sky = leg.flight
  if (leg.phase !== 'underway' || !sky) return false
  const contact = nearbyHail(sky, manual)
  if (!contact || contact.id !== id) return false
  const leadPatrol = sky.contactId === id
  if (contact.kind === 'tender' && !resolveHail(sky, id)) return false
  leg.hailed = id
  leg.encounterId = Math.max(leg.id, (state.lastEncounterId ?? 0) + 1)
  state.lastEncounterId = leg.encounterId
  if (contact.kind === 'tender') {
    leg.phase = 'tender'
    state.notice = 'Skipper Neri signals for a tow.'
  } else if (contact.kind === 'raiders') {
    const actor = sky.traffic.find(ship => ship.id === id)!
    actor.behavior = 'watching'
    leg.phase = 'raider'
    leg.pirate = rollPirate(state.pirateSeed, leadPatrol ? leg.id : legacyPirateSeed(id), appraise(state).exposedValue,actor.riskBand)
    actor.raiderClass=leg.pirate.opponent
    state.notice = 'A raider signals its toll.'
  } else if (contact.kind==='warden') {
    leg.aggressor='defense'
    if (!startWorldPursuit(sky,id) || !armWorldBattle(state,leg)) return false
    state.notice='A faction patrol has opened fire over your standing.'
  } else {
    leg.phase = 'merchant'
    state.notice = ''
  }
  return true
}

function actorFor(leg:Voyage|undefined|null) {
  return leg?.flight?.traffic.find(a=>a.id===leg.hailed)
}
function merchantFor(leg:Voyage|undefined|null) {
  const actor=actorFor(leg)
  if (leg?.flight && actor?.kind==='merchant') return civicFit(leg.flight,actor)
  return leg?.aggressor==='player' ? merchantShip(leg.hailed) : undefined
}
export function worldOpponent(state: GameState) {
  const leg = state.voyage
  const merchant=merchantFor(leg)
  if (merchant) return merchant
  if (leg?.pirate) return raiderToll(state).profile
  const actor=actorFor(leg)
  if (actor && leg?.flight) return trafficArmament(leg.flight,actor)
  throw new Error('The encounter has no opponent.')
}
export function worldCombatLoad(state: GameState) {
  const leg = state.voyage
  if (!leg) return
  const merchant=merchantFor(leg)
  const actor=actorFor(leg)
  const pirate=leg.pirate?.opponent ?? (actor?.kind==='raider' && leg.flight
    ? RAIDER_PROFILES.find(p=>p.id===trafficArmament(leg.flight!,actor).id)?.id : undefined)
  const manifest = merchant ? {...merchant.cargo} : pirate ? prizeManifest(state,pirate,encounterId(leg)) : undefined
  const rigger=servingGrade(state,'paz')
  return manifest ? { manifest, free: state.ship.hold - cargoUsed(state), capacity: state.ship.hold, ...(rigger ? {reach:29+5*rigger} : {}) } : undefined
}

function armWorldBattle(state: GameState, leg: Voyage): boolean {
  if (!leg.flight || !leg.hailed || !actorFor(leg)) return false
  const ship = buildShip(
    leg.flight.player,
    leg.flight.player.heading,
    state.ship.guns,
    (state.ship.maxHull - 100) / 25,
    state.ship.hull,
    hasCaptainPerk(state, 'gunner'),
    state.ship.cannons,
  )
  if (state.ship.bowRating) ship.bowGun=fitBowGun(state.ship.bowRating, hasCaptainPerk(state, 'gunner'))
  const gunsmith=servingGrade(state,'bram')
  if(gunsmith){
    const factor=1-.04*gunsmith
    for(const gun of ship.guns)gun.reload*=factor
    if(ship.bowGun)ship.bowGun.reload*=factor
  }
  const battle = launchWorldCombat(
    leg.flight,
    leg.hailed,
    ship,
    boardingStrength(state),
    worldOpponent(state),
    leg.battle,
  )
  if (!battle) return false
  if (!leg.battle && servingGrade(state,'nell')) battle.lineHandling=servingGrade(state,'nell')
  if (!leg.battle) battle.enemy.hull=Math.max(1,battle.enemy.maxHull-(actorFor(leg)?.wounds??0))
  leg.flight.playerTarget=leg.hailed
  leg.phase = 'battle'
  leg.battle = battle
  return true
}

function applyVoyageCommand(state: GameState, action: Command): boolean {
  const voyage = state.voyage
  if (!voyage) return false
  switch (action.type) {
    case 'practiceDrill':
      if (
        voyage.id !== 1 ||
        voyage.phase !== 'underway' ||
        !voyage.flight?.safe ||
        !voyage.flight ||
        voyage.from !== 'sunstep'
      )
        return false
      state.drill = 'briefing'
      state.notice = ''
      return true
    case 'setWaypoint':
      if (
        !['underway', 'raider', 'merchant', 'battle'].includes(voyage.phase) ||
        voyage.id !== action.id ||
        !isUnlocked(state, action.port) ||
        voyage.waypoint === action.port
      )
        return false
      voyage.to = action.port
      voyage.waypoint = action.port
      state.notice = ''
      return true
    case 'dockFlight':
      if (
        voyage.phase !== 'underway' ||
        !voyage.flight ||
        voyage.id !== action.id ||
        !isUnlocked(state, action.port) ||
        nearbyDock(voyage.flight) !== action.port
      )
        return false
      arrive(state, action.port)
      return true
    case 'hailFlight':
      return voyage.id === action.id && hailShip(state, voyage, action.contact, !!action.manual)
    case 'aidShip': {
      if (!voyage.flight || voyage.id!==action.id || voyage.phase!=='underway') return false
      const victim=joinRescue(voyage.flight,action.contact)
      if (!victim) return false
      voyage.encounterId=Math.max(voyage.id,(state.lastEncounterId??0)+1)
      state.lastEncounterId=voyage.encounterId
      voyage.hailed=action.contact
      voyage.aggressor='defense'
      voyage.rescueFor=victim
      if (!armWorldBattle(state,voyage)) return false
      record(state,'Answered the distress signal and engaged '+actorFor(voyage)!.name+'.')
      return true
    }
    case 'attackMerchant': {
      if (
        !voyage.flight ||
        voyage.id !== action.id ||
        !['underway', 'merchant'].includes(voyage.phase) ||
        (voyage.phase === 'merchant' && voyage.hailed !== action.contact) ||
        !nearbyAttackableMerchant(voyage.flight, action.contact)
      )
        return false
      if (!provokeWorldMerchant(voyage.flight, action.contact)) return false
      if (voyage.phase === 'underway') {
        voyage.encounterId = Math.max(voyage.id, (state.lastEncounterId ?? 0) + 1)
        state.lastEncounterId = voyage.encounterId
      }
      voyage.hailed = action.contact
      voyage.aggressor = 'player'
      delete voyage.pirate
      if (!armWorldBattle(state, voyage)) return false
      recordPiracy(state)
      record(state, 'Raised hostile colors against the ' + worldOpponent(state).name + '.')
      return true
    }
    case 'leaveMerchant':
      if (voyage.phase !== 'merchant' || action.id !== encounterId(voyage)) return false
      if (voyage.flight && voyage.hailed) settleWorldContact(voyage.flight, voyage.hailed)
      resumeFlight(voyage)
      state.notice = ''
      return true
    case 'continueVoyage': {
      // Older clients may ask to land. Only the physically reachable berth accepts.
      const port = voyage.phase === 'underway' && voyage.flight && nearbyDock(voyage.flight)
      if (!port || !isUnlocked(state, port)) return false
      arrive(state, port)
      return true
    }
    case 'tender':
      if (voyage.phase !== 'tender') return false
      if (action.help) {
        state.tender = 'helped'
        creditMission(state)
        state.day += TENDER_DEED.towDays
        state.notoriety += TENDER_DEED.notoriety
        experience(state, TENDER_DEED.xp)
        record(state, `Gave Skipper Neri’s tender a tow. She works out of ${PORTS[TENDER_DEED.contract.from].name}.`)
      } else {
        state.tender = 'passed'
        record(state, 'Passed the stranded tender and kept to the sailing schedule.')
      }
      resumeFlight(voyage)
      return true
    case 'payToll': {
      if (voyage.phase !== 'raider' || action.id !== encounterId(voyage)) return false
      const toll = raiderToll(state)
      let payment: string
      if (action.payment === 'cargo' && toll.settlement.cargo.length > 0 && toll.exposedValue >= toll.crowns) {
        settleToll(state, toll.settlement)
        payment = tollSettlementLabel(toll.settlement)
      } else if (action.payment === 'crowns' && state.coins >= toll.crowns) {
        state.coins -= toll.crowns
        payment = toll.crowns + ' crowns'
      } else {
        return false
      }
      if (voyage.flight && voyage.hailed) settleWorldContact(voyage.flight, voyage.hailed)
      record(
        state,
        toll.crowns ? 'Paid the raider ' + payment + ' for passage.' : 'The raider waved us through without a toll.',
      )
      resumeFlight(voyage)
      return true
    }
    case 'evade': // An older client's escape order still requires taking the helm.
    case 'engage':
      if (voyage.phase !== 'raider') return false
      if (
        !voyage.flight ||
        !voyage.hailed ||
        !startWorldPursuit(voyage.flight, voyage.hailed) ||
        !armWorldBattle(state, voyage)
      )
        return false
      state.notice = ''
      return true
    case 'offerCommand':
    case 'commissionPrize':
    case 'releasePrize':
    case 'scuttlePrize':
      return settlePrize(state, action)
    case 'resolveBattle':
      return finishBattle(state, action)
    default:
      return false
  }
}

function validCombatCheckpoint(value: unknown): value is BattleSnapshot {
  if (!validBattleSnapshot(value)) return false
  const {terminal, player, enemy, playerCrew, enemyCrew} = value
  if (!terminal) return true
  if (player.hull === 0 && enemy.hull === 0) return terminal === 'mutualWreck'
  if (player.hull === 0) return terminal === 'defeat'
  if (enemy.hull === 0) return terminal === 'victory'
  if (playerCrew === 0 && enemyCrew === 0) return terminal === 'withdrawn'
  if (playerCrew === 0) return terminal === 'yielded'
  if (enemyCrew === 0) return terminal === 'boarded'
  return terminal === 'escaped'
}

export function checkpointBattle(state: GameState, id: number, snapshot: BattleSnapshot): GameState {
  const voyage = state.voyage
  if (!voyage || encounterId(voyage) !== id || voyage.phase !== 'battle' || !validCombatCheckpoint(snapshot)) return state
  const old = voyage.battle
  if (old?.boarding?.locked && (!snapshot.boarding?.locked || snapshot.worldActor !== old.worldActor ||
    snapshot.playerCrew > old.playerCrew || snapshot.enemyCrew > old.enemyCrew)) return state
  const next = snapshot.salvage
  if (next) {
    const manifest = worldCombatLoad(state)!.manifest
    if (next.sourceId !== 'raider-1' || next.crates.length !== dropCount(manifest) ||
      recovered(next) > state.ship.hold - cargoUsed(state)) return state
  }
  if (old?.terminal) {
    const before = old.salvage
    if (!before || !next || old.terminal !== snapshot.terminal || before.remaining <= 0 ||
      next.crates.length !== before.crates.length || next.remaining > before.remaining || old.player.hull !== snapshot.player.hull ||
      old.playerCrew !== snapshot.playerCrew || old.enemyCrew !== snapshot.enemyCrew ||
      before.crates.some((crate, i) => crate.taken && !next.crates[i].taken)) return state
  }
  return { ...state, voyage: { ...voyage, battle: structuredClone(snapshot) } }
}

function finishBattle(state: GameState, action: Extract<Command,{type:'resolveBattle'}>): boolean {
  const leg = state.voyage
  if (!leg || leg.phase !== 'battle' || encounterId(leg) !== action.id || !Number.isFinite(action.hull)) return false
  const terminal = leg.battle?.terminal
  if (leg.battle?.boarding?.locked && !terminal) return false
  let outcome = action.result
  if (terminal && CAMPAIGN_RESULTS[terminal] !== outcome) return false
  // Legacy clients reported only victory or a successful boarding action.
  if (outcome === 'won') outcome = 'enemyWreck'
  if (outcome === 'boarded') outcome = 'surrendered'
  const profile = worldOpponent(state)
  const ourHull = terminal ? leg.battle!.player.hull : action.hull
  const theirHull = terminal ? leg.battle!.enemy.hull : action.enemyHull ?? profile.hull
  if (!Number.isFinite(theirHull)) return false
  if (outcome === 'surrendered' && (ourHull <= 0 || theirHull <= 0 || theirHull > profile.hull)) return false
  const physical = !!terminal && !!leg.battle?.worldActor
  const actor = leg.flight?.traffic.find(ship => ship.id === leg.hailed)
  const defense = leg.aggressor !== 'player' && (actor ? actor.kind === 'raider' : !!leg.pirate)
  const tollWasDemanded = !!leg.pirate && !leg.rescueFor && leg.aggressor !== 'player'
  finishFactionFight(state, outcome)
  if (leg.battle) {
    // A checkpoint holds remaining strength for this entire fight, including earlier wounds.
    const wounds = fullCrewStrength(state) - Math.min(boardingStrength(state), leg.battle.playerCrew)
    const previous=state.ship.wounds??0
    if(wounds>previous)state.ship.wounds=previous+(wounds-previous)*(1-.12*servingGrade(state,'mara'))
  }
  const prizeLost = outcome === 'ownWreck' || outcome === 'mutualWreck' || outcome === 'lost'
    ? state.prizeCargo?.cost ?? 0 : 0
  if (prizeLost) {
    delete state.prizeCargo
    record(state, 'Lost prize cargo valued at ' + prizeLost + ' crowns with the ship.')
    state.pendingNotices.push(state.notice)
  }
  state.ship.hull = Math.min(state.ship.maxHull, Math.max(1, Math.ceil(ourHull)))
  if (outcome === 'surrendered') {
    const available = physical && actor && leg.flight ? shipIdentity(actor,leg.flight).gold : 0
    const prizeGold = physical ? settleShipGold(state,'full') : 0
    leg.phase = 'prize'
    leg.prize = { hull: theirHull, offer: 'unasked',
      ...(leg.battle?.boarding?.locked ? { boardedGold: prizeGold, offeredGold:available } : {}) }
    delete leg.battle
    state.notoriety++
    if (defense) experience(state,12)
    if (leg.flight && leg.hailed) strikeWorldContact(leg.flight,leg.hailed)
    record(state, `The ${profile.name.toLowerCase()} struck its colors. Both ships are afloat. The skipper awaits your terms.`)
    return true
  }
  switch (outcome) {
    case 'enemyWreck':
      state.notoriety++
      if (defense) {
        experience(state,12)
      }
      {
        const manifest = worldCombatLoad(state)!.manifest
        const pickup = leg.battle?.salvage
        const qty = pickup ? Math.max(0, Math.min(recovered(pickup), dropCount(manifest), state.ship.hold - cargoUsed(state))) : 0
        if (qty > 0) addCargo(state.cargo[manifest.good], qty, 0)
        const available = physical && actor && leg.flight ? Math.floor(shipIdentity(actor,leg.flight).gold / 2) : defense ? 25 : 0
        const taken = physical ? settleShipGold(state,'half') : carryPrizeGold(state,available)
        const report = pickup ? ' ' + salvageLabel(salvageReceipt(manifest, qty)) : ''
        const missed = available - taken
        record(state, 'The ' + profile.name + ' sank.' + report +
          (available ? ` Stowed prize cargo worth ${taken} crowns.${missed ? ' Hold full; left '+missed+' crowns of prize cargo behind.' : ''}` : ''))
      }
      break
    case 'lost':
    case 'yielded':
    case 'ownWreck': {
      const settlement = tollWasDemanded ? raiderToll(state).settlement : undefined
      if (settlement) settleToll(state, settlement)
      if (outcome !== 'yielded') state.ship.hull = Math.max(state.ship.hull, Math.ceil(state.ship.maxHull * 0.35))
      const ending = outcome === 'ownWreck' ? 'The Wayfarer fell. A passing tender recovered the crew and patched the keel for the flight to a repair berth.' : 'Struck colors with the crews aboard.'
      record(state, ending + (settlement ? ' Settled the raider’s claim with ' + tollSettlementLabel(settlement) + '.' : ' The ' + profile.name + ' broke clear.'))
      break
    }
    case 'mutualWreck':
      state.ship.hull = Math.ceil(state.ship.maxHull * 0.35)
      record(state,'Both ships went down. A harbor tender recovered the Wayfarer’s crew and keel for emergency repairs.')
      break
    case 'withdrawn':
      record(state,'Both exhausted crews withdrew. The Wayfarer continued with her cargo and the damage she sustained.')
      break
    case 'escaped':
      record(state,leg.aggressor === 'player' ? 'The ' + profile.name + ' escaped.' : 'Broke contact with the raider and reached friendly skies.')
      break
    default:
      return false
  }
  if (leg.flight && leg.hailed) {
    if (outcome === 'enemyWreck' || outcome === 'mutualWreck') retireWorldContact(leg.flight,leg.hailed)
    else settleWorldContact(leg.flight,leg.hailed)
  }
  resumeFlight(leg)
  return true
}

function settlePrize(state: GameState, action: Extract<PrizeCommand,{id:number}>): boolean {
  const leg = state.voyage
  if (!leg || leg.phase !== 'prize' || encounterId(leg) !== action.id || !leg.prize || !worldCombatLoad(state)) return false
  const prize = leg.prize
  if (action.type === 'offerCommand') {
    if (!hasCaptainPerk(state,'articles') || prize.offer !== 'unasked') return false
    prize.offer = acceptsCommand(state,encounterId(leg)) ? 'accepted' : 'refused'
    record(state, prize.offer === 'accepted' ? 'The skipper signed the articles. You can commission the prize under their command.' :
      'The skipper declined the articles. You may appoint your own qualified officer or settle the cargo.')
    return true
  }
  const cargo = worldCombatLoad(state)!.manifest
  const profile = worldOpponent(state)
  if (action.type === 'commissionPrize') {
    let captain: ServingHand | undefined
    switch (action.commander) {
      case 'hired':
        if (!state.command.hired) return false
        state.command.hired = false
        break
      case 'mate': {
        const mate = qualifiedMate(state)
        if (!mate) return false
        captain = {...mate,role:'captain',coached:false}
        if(!starterHand(mate.id) && state.ship.crew>state.ship.veterans) state.ship.crew--

        state.command.aboard = state.command.aboard.filter(hand => hand.id !== mate.id)
        break
      }
      case 'skipper':
        if (prize.offer !== 'accepted') return false
        break
      default: return false
    }
    recordVesselTaking(state, action.commander === 'skipper')
    state.command.prizes.push({ id:encounterId(leg), class:profile.id, hull:prize.hull, commander:action.commander, ...(captain ? {captain} : {}), port:leg.to, cargo })
    record(state, `${captain ? CREW_PROFILES[captain.id].name : COMMANDER_NAMES[action.commander]} took command of the captured ${profile.name}. Its hull and manifest are registered at the ${PORTS[leg.to].name} shipyard.`)
  } else if (action.type === 'releasePrize' || action.type === 'scuttlePrize') {
    const scuttle = action.type === 'scuttlePrize'
    if (scuttle !== (prize.boardedGold !== undefined)) return false
    if (!Number.isSafeInteger(action.crates) || action.crates < 0 || action.crates > cargo.quantity || action.crates > state.ship.hold - cargoUsed(state)) return false
    if (action.crates) addCargo(state.cargo[cargo.good],action.crates,0)
    if (scuttle)
      record(state, `The surrendered crew took to their boats. Stowed ${action.crates} crates of ${GOODS[cargo.good].name.toLowerCase()} and scuttled the ${profile.name}.`)
    else record(state, action.crates ? `Took ${action.crates} crates of ${GOODS[cargo.good].name.toLowerCase()} under the surrender terms and released the ship with the rest of its manifest.` :
      'Granted safe passage and released the surrendered ship with its whole manifest.')
  } else return false
  if (leg.flight && leg.hailed) {
    if (action.type === 'commissionPrize' || action.type === 'scuttlePrize') retireWorldContact(leg.flight,leg.hailed)
    else settleWorldContact(leg.flight,leg.hailed)
  }
  resumeFlight(leg)
  return true
}

export function pickupQuantity(state: GameState, id: string): number {
  const order = buyerOrders(state).find(ticket => ticket.id === id)
  if (!order || order.kind !== 'delivery' || state.port !== order.source) return 0
  const unitPrice = priceAt(state, state.port, order.good).buy
  return Math.min(order.quantity - order.delivered - order.loaded, state.ship.hold - cargoUsed(state),
    stockAt(state, state.port, order.good), Math.floor(state.coins / unitPrice))
}

function applyBuyerCommand(state: GameState, action: BuyerCommand): boolean {
  if (action.type === 'acceptBuyerOrder') {
    const offer = buyerOffers(state).find(ticket => ticket.id === action.id)
    if (!offer) return false
    state.buyers.orders.push({ ...offer, status: 'signed', delivered: 0, loaded: 0 })
    record(state, `Signed “${offer.title}” for ${offer.buyer}. Deliver to ${PORTS[offer.destination].name} by day ${offer.dueDay}.`)
    return true
  }
  const order = buyerOrders(state).find(ticket => ticket.id === action.id)
  if (!order) return false
  if (action.type === 'cancelBuyerOrder') {
    order.status = 'released'
    order.loaded = 0
    record(state, `Released “${order.title}”. Any cargo aboard stays in your hold.`)
    return true
  }
  if (action.type === 'pickupBuyerOrder') {
    const quantity = pickupQuantity(state, order.id)
    if (!quantity || action.delivered !== order.delivered || action.loaded !== order.loaded) return false
    if (!trade(state, { type: 'buy', good: order.good, quantity })) return false
    order.loaded += quantity
    state.log[0].text += ` The clerk stamped the shipment for ${order.buyer}.`
    state.notice = state.log[0].text
    return true
  }
  const quantity = deliverableQuantity(state, order.id)
  if (action.type !== 'deliverBuyerOrder' || !quantity || action.delivered !== order.delivered) return false
  const cost = releaseCargo(state.cargo[order.good], quantity)
  const proceeds = quantity * order.rate
  state.coins += proceeds
  awardTradeExperience(state, proceeds - cost)
  order.delivered += quantity
  if (order.kind === 'delivery') order.loaded -= quantity
  const remaining = order.quantity - order.delivered
  let gardenReceipt = ''
  if (!remaining) {
    order.status = 'filled'
    creditMission(state)
    if (!state.garden && (order.id === 'fen-first-panes' || /^fen-garden-\d+-repair$/.test(order.id))) {
      state.garden = { repairedDay: state.day, jobs: [], lastLot: null }
      gardenReceipt = ' Four solar panes seal the greenhouse roof. Fen has set aside the first picking of winter pears for you. Visit the Winter Garden counter in Copperfall Yard.'
    } else if (order.buyer === 'Fen Alder') gardenReceipt = gardenWorkReceipt(state, order.id, order.title)
  }
  record(state, `Delivered ${quantity} × ${GOODS[order.good].name} for ${order.buyer} at ${order.rate} crowns each. Received ${proceeds} crowns against ${cost} in cargo costs. ` +
    (remaining ? `${remaining} still due through day ${order.dueDay}.` : 'Order filled.') + gardenReceipt)
  return true
}

function applyDockCommand(state: GameState, action: Command): boolean {
  switch (action.type) {
    case 'sellPrize':
    case 'storePrize':
    case 'loadPrize': {
      const moved = tradePrizeCargo(state,action)
      if (!moved) return false
      const where = PORTS[state.port].name
      const text = action.type === 'sellPrize' ? `Sold prize cargo for ${moved} crowns at ${where}.`
        : action.type === 'storePrize' ? `Stored prize cargo worth ${moved} crowns in the ${where} warehouse.`
        : `Loaded prize cargo worth ${moved} crowns from the ${where} warehouse.`
      record(state,text)
      return true
    }
    case 'treatCrew': {
      if (!state.ship.wounds) return false
      delete state.ship.wounds
      record(state, 'The harbor infirmary treated your crew. All hands are fit for duty.')
      return true
    }
    case 'storeCargo':
    case 'loadStores': {
      const { port, good, quantity } = action
      if (port !== state.port || !GOOD_IDS.includes(good) || !Number.isSafeInteger(quantity) || quantity <= 0) return false
      const hold = state.cargo[good]
      const warehouse = state.stores?.[port]
      const stored = warehouse?.[good]
      if (action.type === 'storeCargo') {
        if (quantity > hold.quantity - stampedQuantity(state, good)) return false
        const stores = state.stores ??= {}
        const local = stores[port] ??= {}
        const lot = local[good] ??= { quantity: 0, cost: 0 }
        addCargo(lot, quantity, releaseCargo(hold, quantity))
      } else {
        if (!stored || quantity > stored.quantity || quantity > state.ship.hold - cargoUsed(state)) return false
        addCargo(hold, quantity, releaseCargo(stored, quantity))
        if (!stored.quantity) delete warehouse![good]
      }
      record(state, (action.type === 'storeCargo' ? 'Stored ' : 'Loaded ') + quantity + ' × ' + GOODS[good].name + ' at the ' + PORTS[port].name + ' warehouse.')
      return true
    }
    case 'hireSailor': {
      const offer=PORT_CANDIDATE[state.port]
      if(!canHireSailor(state,action.sailor) || state.coins<offer.cost)return false
      state.coins-=offer.cost
      state.command.aboard.push({id:action.sailor,role:'deckhand',deckXP:0,mateXP:0,coached:false})
      state.ship.crew=Math.min(24,state.ship.crew+1)
      record(state,CREW_PROFILES[action.sailor].name+' signed on at '+PORTS[state.port].name+' for '+offer.cost+' crowns.')
      return true
    }
    case 'trainSpecialty': {
      const hand=state.command.aboard.find(h=>h.id===action.sailor)
      if(!hand)return false
      const grade=specialtyGrade(hand)
      const cost=specialtyLessonCost(grade)
      if(grade>=3 || action.fromGrade!==grade || state.coins<cost)return false
      state.coins-=cost
      hand.training=grade+1
      record(state,CREW_PROFILES[hand.id].name+' trained in '+CREW_PROFILES[hand.id].specialty+' to grade '+hand.training+'.')
      return true
    }
    case 'prepareCommand': {
      if ((state.port !== 'copperfall' && action.course !== 'coach') || !['hire','coach','appoint','standDown'].includes(action.course)) return false
      const offer = officerOffer(state,action.course,action.sailor)
      if (!offer.eligible || state.coins < offer.cost) return false
      state.coins -= offer.cost
      if (action.course === 'hire') state.command.hired = true
      const hand = state.command.aboard.find(member => member.id === action.sailor)
      if (hand && action.course === 'coach') hand.coached = true
      if (hand && action.course === 'appoint') hand.role = 'mate'
      if (hand && action.course === 'standDown') hand.role = 'deckhand'
      record(state, offer.title + (offer.cost ? ` · ${offer.cost} crowns paid at the shipyard.` : '. The Wayfarer’s muster is updated.'))
      return true
    }
    case 'prizeDuty': {
      const result = workPrizeDuty(state, action)
      if (!result) return false
      record(state, result)
      return true
    }
    case 'unloadPrize': {
      const ship = state.command.prizes.find(p => p.id === action.id && p.port === state.port)
      if (!ship || action.remaining !== ship.cargo.quantity) return false
      const n = Math.min(ship.cargo.quantity, state.ship.hold - cargoUsed(state))
      if (n < 1) return false
      addCargo(state.cargo[ship.cargo.good],n,0)
      ship.cargo.quantity -= n
      record(state, `Transferred ${n} crates of ${GOODS[ship.cargo.good].name.toLowerCase()} from the prize to the Wayfarer.`)
      return true
    }
    case 'acceptBuyerOrder':
    case 'cancelBuyerOrder':
    case 'pickupBuyerOrder':
    case 'deliverBuyerOrder':
      return applyBuyerCommand(state, action)
    case 'buy':
    case 'sell':
      return trade(state, action)
    case 'chooseHarvest': {
      const lot = harvestLot(state)
      if (state.port !== 'copperfall' || !state.garden || !lot || lot.day !== action.day || lot.decision) return false
      const cost = lot.quantity * lot.rate
      if (action.decision === 'buy') {
        if (state.coins < cost || cargoUsed(state) + lot.quantity > state.ship.hold) return false
        state.coins -= cost
        addCargo(state.cargo.provisions, lot.quantity, cost)
        state.garden.lastLot = { day: lot.day, decision: 'bought' }
        record(state, `Bought Fen’s picking of ${lot.quantity} crates of winter pears for ${cost} crowns. The purser entered them as provisions.`)
      } else if (action.decision === 'pass') {
        state.garden.lastLot = { day: lot.day, decision: 'passed' }
        record(state, 'Passed on the winter pears. Fen waved the kitchen porter over for this picking.')
      } else return false
      return true
    }
    case 'fillCityOrder': {
      const order = cityOrder(state)
      if (!order.ready) return false
      const cost = releaseCargo(state.cargo[order.good], order.quantity)
      state.exchange = currentExchange(state)
      state.exchange.orders.push(state.port)
      witnessCityOrder(state, state.port)
      state.coins += order.pay
      creditMission(state)
      experience(state, 6)
      const gardenReceipt = state.port === 'copperfall' ? gardenWorkReceipt(state, `garden-civic-${exchangeCycle(state.day)}`, order.name) : ''
      record(state, `Filled “${order.name}” for ${order.pay} crowns. Cargo cost ${cost} crowns. The receipt bears the seal of the ${CITY_ECONOMY[state.port].institution}.` + gardenReceipt)
      return true
    }
    case 'useCityService': {
      if (!cityService(state)?.ready) return false
      state.exchange = currentExchange(state)
      state.exchange.services.push(state.port)
      if (state.port === 'glasshouse') {
        const inputCost = releaseCargo(state.cargo.glass, 2)
        state.coins -= 8
        addCargo(state.cargo.prisms, 1, inputCost + 8)
        record(state, 'The choir packed one annealed prism blank in your hold. The glass and rack fee are entered in its cost.')
      } else {
        state.coins -= 6
        for (const port of PORT_IDS) rememberMarket(state, port)
        record(state, 'Your chart now holds today’s prices and available lots from every exchange.')
      }
      return true
    }
    case 'acceptMission':
      if (state.port !== BEACON_COMMISSION.home || state.mission !== 'offered') return false
      state.mission = 'accepted'
      record(
        state,
        'Accepted Vale’s commission. Visit Keeper Iona at Glasshouse Reach to relight the Skyway Beacon.',
      )
      return true
    case 'presentCommission':
      if (state.port !== BEACON_COMMISSION.keeperPort || state.mission !== 'accepted') return false
      state.mission = 'invoice'
      record(state, `Iona opens Vale’s dispatch. The lens costs ${INVOICE_COST} crowns. The Compact repays it with a ${BEACON_COMMISSION.premium}-crown premium at Meridian.`)
      return true
    case 'deliverCertificate':
      if (state.port !== BEACON_COMMISSION.opens || state.certificate !== 'aboard') return false
      state.certificate = 'paid'
      state.coins += INVOICE_COST + BEACON_COMMISSION.premium
      record(state, `Pilot Sen countersigned the light. Received ${INVOICE_COST + BEACON_COMMISSION.premium} crowns from the beacon toll fund.`)
      return true
    case 'payInvoice':
      if (state.port !== BEACON_COMMISSION.keeperPort || state.mission !== 'invoice' || state.coins < INVOICE_COST)
        return false
      state.coins -= INVOICE_COST
      state.mission = 'lit'
      creditMission(state)
      state.buyers.seed = Math.floor(Math.random() * 65536)
      state.certificate = 'aboard'
      state.level = charterLevel
      state.xp += BEACON_COMMISSION.xp
      state.notoriety += BEACON_COMMISSION.notoriety
      record(
        state,
        `Paid the lens invoice. The Skyway Beacon shines again. Reached level ${state.level}, gained a captain ability, and opened ${PORTS[BEACON_COMMISSION.opens].name}. Bring Iona’s certificate to Pilot Sen for repayment.`,
      )
      return true
    case 'practiceDrill':
      state.drill = 'briefing'
      state.notice = ''
      return true
    case 'castOff':
    case 'sail': {
      const target = action.type === 'sail' ? action.to : null
      if (target && (target === state.port || !isUnlocked(state,target))) return false
      state.voyageCount++
      const leg: Voyage = {id:state.voyageCount,from:state.port,to:target ?? state.port,waypoint:target,phase:'underway'}
      leg.flight = flightFor(state,leg,state.day,worldAtBerth(state))
      state.voyage = leg
      delete state.mooredFlight
      state.notice = target ? 'Underway for ' + PORTS[target].name + '.' : ''
      return true
    }
    case 'takeFreight': {
      const offer = freightOffer(state)
      if (!offer) return false
      state.freight = { ...offer, from: state.port }
      if (offer.special) state.specialFreightTaken = true
      record(
        state,
        'Signed for ' +
          (offer.special ? 'Neri’s cargo' : 'bonded mail') +
          ' to ' +
          PORTS[offer.to].name +
          ' for ' +
          offer.pay +
          ' crowns. The dispatch travels in the ship’s mail locker.',
      )
      return true
    }
    case 'upgrade': {
      if (!UPGRADE_IDS.includes(action.upgrade)) return false
      const offer = upgradeOffer(state, action.upgrade)
      if (!offer.available || state.coins < offer.cost) return false
      state.coins -= offer.cost
      const ship = state.ship
      switch (action.upgrade) {
        case 'sails':
          ship.sailRank = (ship.sailRank ?? 0) + 1
          break
        case 'helm':
          ship.helmRank = (ship.helmRank ?? 0) + 1
          break
        case 'hold':
          ship.hold += 4
          break
        case 'hull':
          ship.maxHull += 25
          ship.hull += 25
          break
        case 'guns':
          ship.cannons = nextCannonFit(ship.cannons, ship.guns)
          ship.guns += 1
          break
        case 'chaser':
          ship.bowRating=(ship.bowRating??0)+1
          break
        case 'crew':
          ship.crew += 2
          break
        case 'veteran':
          ship.crew += 1
          ship.veterans += 1
          break
        case 'repair':
          ship.hull = ship.maxHull
          break
      }
      record(state, offer.name + ' at ' + PORTS[state.port].name + ' for ' + offer.cost + ' crowns.')
      return true
    }
    case 'chooseAbility':
      if (!canLearnPerk(state,action.ability)) return false
      if (state.ability) state.command.perks.push(action.ability)
      else {
        if (!ABILITY_IDS.includes(action.ability as AbilityId)) return false
        state.ability = action.ability as AbilityId
      }
      rememberMarket(state)
      record(state, 'Learned ' + CAPTAIN_PERKS[action.ability].name + '.')
      return true
    default:
      return false
  }
}

export function advanceDrill(state: GameState, stage: DrillStage): GameState {
  if (state.drill === null || nextStage(state.drill) !== stage) return state
  return { ...state, drill: stage }
}

export function act(state: GameState, command: Command): GameState {
  const next = structuredClone(state)
  if (command.type === 'visitNpc' || command.type === 'rememberNpc') return changeContact(next, command) ? next : state
  if (state.drill) {
    if (command.type !== 'endDrill' || (!command.skip && state.drill !== 'debrief')) return state
    next.drill = null
    next.notice = ''
    if (!command.skip && state.voyage) {
      record(next, 'Cleared the Harbor Watch exercise. The Wayfarer can continue her passage.')
      next.pendingNotices.push(next.notice)
    }
    return next
  }
  const changed = state.voyage ? applyVoyageCommand(next, command) : applyDockCommand(next, command)
  if (!changed) return state
  if (next.notice && command.type !== 'hailFlight' && command.type !== 'attackMerchant') next.pendingNotices.push(next.notice)
  if (state.day !== next.day) {
    for (const notice of expireBuyerOrders(next)) {
      record(next, notice)
      next.pendingNotices.push(notice)
    }
  }
  reconcileBuyerCargo(next)
  updateFlightLoad(next)
  return next
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function integer(value: unknown, min = 0): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min
}

function isPort(value: unknown): value is PortId {
  return PORT_IDS.includes(value as PortId)
}

function validQuote(value: unknown): value is Quote {
  return object(value) && integer(value.buy, 1) && integer(value.sell, 1) && value.sell < value.buy
}

function validVisit(value: unknown): value is MarketVisit {
  if (!object(value) || !integer(value.day, 1) || !object(value.prices)) return false
  const prices = value.prices
  return ['provisions', 'glass', 'machinery'].every(good => validQuote(prices[good]))
    && Object.entries(prices).every(([good, quote]) => GOOD_IDS.includes(good as GoodId) && validQuote(quote))
    && (value.stock === undefined || validCounts(value.stock))
}

function validCounts(value: unknown): boolean {
  return object(value) && Object.entries(value).every(([key, number]) => GOOD_IDS.includes(key as GoodId) && integer(number))
}

function validExchange(value: unknown, day: number): boolean {
  if (!object(value) || !integer(value.cycle) || value.cycle > exchangeCycle(day) || !object(value.purchases)) return false
  const ports = (list: unknown) => Array.isArray(list) && list.every(isPort) && new Set(list).size === list.length
  return ports(value.orders) && ports(value.services) &&
    Object.entries(value.purchases).every(([port, counts]) => isPort(port) && validCounts(counts))
}

function validVoyage(value: unknown, currentPort: unknown, voyageCount: unknown): boolean {
  return (
    value === null ||
    (object(value) &&
      integer(value.id, 1) &&
      value.id === voyageCount &&
      value.from === currentPort &&
      isPort(value.to) &&
      (value.from !== value.to || value.flight !== undefined) &&
      (value.flight === undefined || validWorldFlight(value.flight)) &&
      (value.prepaidDays === undefined || integer(value.prepaidDays)) &&
      (value.encounterId === undefined || integer(value.encounterId,1)) &&
      (value.hailed === undefined || typeof value.hailed === 'string' && value.hailed.length > 0) &&
      (value.aggressor === undefined || ['player','defense'].includes(String(value.aggressor)) && ['battle','prize'].includes(String(value.phase))) &&
      (value.rescueFor===undefined || typeof value.rescueFor==='string' && value.aggressor==='defense' && value.phase==='battle') &&
      (value.waypoint === undefined || value.waypoint === null || value.waypoint === value.to) &&
      typeof value.phase === 'string' &&
      ['underway', 'merchant', 'tender', 'raider', 'battle', 'prize'].includes(value.phase) &&
      (value.battle === undefined || (value.phase === 'battle' && validCombatCheckpoint(value.battle))) &&
      (value.phase === 'prize'
        ? validPrizeTerms(value.prize, merchantFor(value as unknown as Voyage) ??
          RAIDER_PROFILES.find(p => p.id === (value.pirate as PirateTerms | undefined)?.opponent) ??
          (actorFor(value as unknown as Voyage) && value.flight ? trafficArmament(value.flight as WorldFlight,actorFor(value as unknown as Voyage)!) : undefined))
        : value.prize === undefined))
  )
}

function validFreight(value: unknown): boolean {
  return (
    value === null ||
    (object(value) &&
      isPort(value.from) &&
      isPort(value.to) &&
      value.from !== value.to &&
      integer(value.pay, 1) &&
      typeof value.special === 'boolean')
  )
}

function validShip(value: unknown): value is Ship {
  return (
    object(value) &&
    validFitting(value.sailRank) && validFitting(value.helmRank) &&
    integer(value.hold, 1) &&
    integer(value.hull, 1) &&
    integer(value.maxHull, value.hull) &&
    integer(value.guns) &&
    integer(value.cannons, 1) &&
    value.cannons <= GUN_POSITIONS.length &&
    (value.bowRating === undefined || (integer(value.bowRating, 1) && value.bowRating <= 3)) &&
    integer(value.crew, 1) &&
    (value.wounds === undefined || (typeof value.wounds === 'number' && Number.isFinite(value.wounds) && value.wounds >= 0)) &&
    integer(value.veterans) &&
    value.veterans <= value.crew
  )
}

function validCargoLot(lot: unknown): lot is CargoLot {
  if (!object(lot) || !integer(lot.quantity) || !integer(lot.cost) || (!lot.quantity && lot.cost !== 0)) return false
  if (lot.basis === undefined) return true
  const basis = lot.basis
  return object(basis) && integer(basis.quantity, Math.max(1, lot.quantity)) && integer(basis.cost)
    && remainingCargoCost({quantity: basis.quantity, cost: basis.cost}, lot.quantity) === lot.cost
}

function validPrizeLot(lot: unknown): lot is CargoLot {
  return validCargoLot(lot) && lot.cost > 0 && lot.quantity === Math.ceil(lot.cost / PRIZE_VALUE_PER_SPACE) && !lot.basis
}

function validSave(value: unknown): value is GameState {
  if (
    !object(value) ||
    value.version !== 1 ||
    !integer(value.pirateSeed) || value.pirateSeed > 0xffffffff ||
    !isPort(value.port) ||
    !(value.drill === null || DRILL_STAGES.includes(value.drill as DrillStage)) ||
    (value.drill !== null &&
      value.voyage !== null &&
      !(
        object(value.voyage) &&
        value.voyage.id === 1 &&
        value.voyage.from === 'sunstep' &&
        value.voyage.phase === 'underway'
      )) ||
    !integer(value.day, 1) ||
    !integer(value.coins) ||
    !integer(value.xp) ||
    !integer(value.tradeProfitRemainder) ||
    value.tradeProfitRemainder >= TRADE_PROFIT_PER_XP ||
    !validStanding(value.standing) ||
    (value.politicalDeeds!==undefined && (!Array.isArray(value.politicalDeeds) || value.politicalDeeds.length>30 || !value.politicalDeeds.every(d=>object(d) && ['rescue','piracy','seizure','defection'].includes(String(d.kind)) && (isPort(d.faction)||d.faction==='pirates') && isPort(d.region) && typeof d.ship==='string' && typeof d.delta==='number' && Number.isInteger(d.delta) && Math.abs(d.delta)<=10))) ||
    !integer(value.notoriety) ||
    !integer(value.voyageCount) ||
    (!integer(value.level,1) || value.level > LAST_CAPTAIN_LEVEL ||
      value.level > charterLevel && value.xp < (value.level - 1) * CAPTAIN_XP_PER_LEVEL) ||
    !(value.ability === null || ABILITY_IDS.includes(value.ability as AbilityId)) ||
    !['new', 'arrived', 'briefed'].includes(String(value.firstWatch)) ||
    typeof value.mission !== 'string' ||
    !['offered', 'accepted', 'invoice', 'lit'].includes(value.mission) ||
    !(value.mission === 'lit' ? value.certificate === 'aboard' || value.certificate === 'paid' : value.certificate === 'none') ||
    typeof value.tender !== 'string' ||
    !['unseen', 'helped', 'passed'].includes(value.tender) ||
    typeof value.specialFreightTaken !== 'boolean' ||
    typeof value.notice !== 'string' ||
    !Array.isArray(value.pendingNotices) ||
    !value.pendingNotices.every((n) => typeof n === 'string') ||
    !Array.isArray(value.log)
  )
    return false
  // A restored chapter must still have a path to its remaining actions and rewards.
  if (
    (value.level >= charterLevel) !== (value.mission === 'lit') ||
    (value.level === 1 &&
      (value.ability !== null ||
        value.level < PORTS[value.port].requiredLevel ||
        (object(value.voyage) &&
          isPort(value.voyage.to) &&
          value.level < PORTS[value.voyage.to].requiredLevel))) ||
    (value.specialFreightTaken && value.tender !== 'helped')
  )
    return false
  if (!value.log.every((entry) => object(entry) && integer(entry.day, 1) && typeof entry.text === 'string'))
    return false
  if (!validVoyage(value.voyage, value.port, value.voyageCount) || !validFreight(value.freight)) return false
  if (!validContacts(value.contacts, value.day)) return false
  if (!validExchange(value.exchange, value.day)) return false
  if (!validShip(value.ship) || !object(value.cargo) || !object(value.pricesSeen)) return false
  if (value.prizeGold !== undefined && !integer(value.prizeGold)) return false
  if (value.prizeCargo !== undefined && !validPrizeLot(value.prizeCargo)) return false
  if (value.stores !== undefined && (!object(value.stores) || !Object.entries(value.stores).every(([port, goods]) =>
    isPort(port) && object(goods) && Object.entries(goods).every(([good, lot]) => (good === 'prizes' ? validPrizeLot(lot) : GOOD_IDS.includes(good as GoodId) && validCargoLot(lot)))))) return false
  const cargo = value.cargo
  let quantity = value.prizeCargo?.quantity ?? 0
  for (const good of GOOD_IDS) {
    const lot = cargo[good]
    if (!validCargoLot(lot)) return false
    quantity += lot.quantity
  }
  return (
    (value.lastEncounterId === undefined || integer(value.lastEncounterId)) &&
    (value.mooredFlight === undefined || (value.voyage === null && validWorldFlight(value.mooredFlight))) &&
    validRegister(value.command, Math.max(value.voyageCount, Number(value.lastEncounterId ?? 0)), value.ability as AbilityId | null, value.level) &&
    !(object(value.voyage) && value.voyage.phase === 'prize' && value.command.prizes.some(ship => ship.id === encounterId(value.voyage as unknown as Voyage))) &&
    validGarden(value.garden, value.day) &&
    validBuyerLedger(value.buyers, cargo as Record<GoodId, CargoLot>, value.day) &&
    quantity <= value.ship.hold &&
    validVisit(value.pricesSeen[value.port]) &&
    Object.entries(value.pricesSeen).every(([key, snapshot]) => isPort(key) && validVisit(snapshot))
  )
}

export function saveGame(state: GameState, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    const target = storage ?? globalThis.localStorage
    target.setItem(SAVE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function loadGame(storage?: Pick<Storage, 'getItem'>): GameState {
  try {
    const serialized = (storage ?? globalThis.localStorage).getItem(SAVE_KEY)
    if (serialized) {
      const value: unknown = JSON.parse(serialized)
      if (object(value) && value.version === 1) {
        if (value.tradeProfitRemainder === undefined) value.tradeProfitRemainder = 0
        if (value.pirateSeed === undefined) value.pirateSeed = legacyPirateSeed(serialized)
        if (value.command === undefined) value.command = newRegister()
        if (value.buyers === undefined) value.buyers = { seed: 0, orders: [] }
        if (value.garden === undefined) {
          const repaired = object(value.buyers) && Array.isArray(value.buyers.orders) &&
            value.buyers.orders.some(order => object(order) && order.id === 'fen-first-panes' &&
              order.status === 'filled' && order.delivered === 4 && order.quantity === 4)
          const receipt = repaired && Array.isArray(value.log) && value.log.find(entry => object(entry) &&
            integer(entry.day, 1) && entry.day <= 4 && typeof entry.text === 'string' &&
            entry.text.includes('Solar glass for Fen Alder at 26 crowns each.') && entry.text.includes('Order filled.'))
          value.garden = repaired ? { repairedDay: receipt ? receipt.day : value.day, jobs: [], lastLot: null } : null
        }
        if (value.firstWatch === undefined) value.firstWatch = 'briefed'
        if (value.pendingNotices === undefined) value.pendingNotices = []
        if (value.certificate === undefined) value.certificate = value.mission === 'lit' ? 'aboard' : 'none'
        if (value.drill === undefined) value.drill = null
        if (value.exchange === undefined && integer(value.day, 1) && object(value.cargo)) {
          value.exchange = freshExchange(value.day)
          for (const good of ['grafts', 'prisms', 'governors', 'soundings']) {
            if (value.cargo[good] === undefined) value.cargo[good] = { quantity: 0, cost: 0 }
          }
        }
        if (object(value.ship) && value.ship.cannons === undefined) {
          value.ship.cannons = value.voyageCount === 0 && value.ship.guns === 0 ? 1 : 4
        }
      }
      const legacyContacts = object(value) && value.version === 1 && value.contacts === undefined
      if (legacyContacts) value.contacts = {}
      if (validSave(value)) {
        if (value.prizeGold !== undefined) {
          const excess = migratePrizeGold(value)
          if (excess) record(value, `Your earlier prize was packed for sale. The ${PORTS[value.port].name} warehouse holds the excess, worth ${excess} crowns.`)
        }
        const leg = value.voyage
        if (leg) {
          const wealth = appraise(value).exposedValue
          if (leg.pirate !== undefined) {
            if (!validPirateTerms(leg.pirate, wealth)) return initialState()
          } else if (leg.phase === 'raider' || (leg.phase === 'battle' && !leg.aggressor)) {
            // A returning captain may have already seen the previous release's quote.
            leg.pirate = legacyPirateTerms(wealth)
          }
          if (!leg.flight) {
            leg.prepaidDays = routeDays(leg.from,leg.to)
            leg.flight = flightFor(value,leg,Math.max(1,value.day-leg.prepaidDays))
            leg.waypoint = leg.to
            if (leg.phase !== 'underway') {
              leg.hailed = restoreWorldContact(leg.flight)
              if (leg.hailed && leg.phase === 'tender') resolveHail(leg.flight,leg.hailed)
              leg.encounterId = leg.id
              value.lastEncounterId = Math.max(value.lastEncounterId ?? 0,leg.id)
            }
          }
        }
        if (leg?.phase === 'battle' && !leg.battle?.worldActor && leg.hailed && leg.flight) {
          startWorldPursuit(leg.flight,leg.hailed)
          armWorldBattle(value,leg)
        }
        if (legacyContacts) for (const port of value.exchange.orders) witnessCityOrder(value, port)
        updateFlightLoad(value)
        return value
      }
    }
  } catch {
    // Storage can be unavailable in private browsing or when an earlier write was interrupted.
  }
  return initialState()
}
