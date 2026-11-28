import {wreckHold, wreckRemaining, currentWreckLoad} from './world-wrecks'
import { cargoUsed, prizeRoom } from './harbor-stores'
import { recovered } from './salvage'
import { shipIdentity, factionName, trafficArmament } from './world-factions'
import { nearbyRescue } from './world-skirmishes'
import { mountFlightMinimap } from './world-flight-minimap'
import { bearingPosition, combatLabelPosition, trafficLabelPosition, type LabelBounds, type MapBounds } from './world-flight-marker-layout'
import { GOODS, PORTS, PORT_IDS, type PortId } from './data'
import { CITY_ECONOMY } from './city-economy'
import { npcAtPort, npcName } from './characters'
import { icon } from './icons'
import {
  boardingStrength,
  fullCrewStrength,
  commandReadiness,
  encounterId,
  hasCaptainPerk,
  isUnlocked,
  prizeManifest,
  skipperTerms,
  worldAtBerth,
  worldCombatLoad,
  worldOpponent,
  type GameState,
} from './model'
import {
  WORLD_PORTS,
  WORLD_TOWNS,
  WORLD_TOWN_RADIUS,
  nearbyAttackableMerchant,
  moorWorldFlight,
  nearbyWorldSite,
  nearbyDock,
  nearbyHail,
  worldCourse,
  type WorldFlight,
} from './world-flight'
import { WorldFlightSky } from './world-flight-sky'
import { fireOnBearing, worldMounts, type MountAim } from './world-gunnery'
import { armamentLabel } from './battle-model'
import { boardingHelm } from './campaign-boarding'
import type { BattleSnapshot } from './battle-state'
import { stepCampaignSky, pushWorldContact } from './world-combat'
import { raiderToll, tollSettlementLabel } from './raiders'
import { beginAmbience, flightAmbience, soundEnabled, toggleSound } from './audio'
import { worldAir } from './world-flight'
import './battery.css'
import './world-flight.css'

type Site = 'market' | 'shipyard' | 'authority' | 'dockworker' | 'civic'
type Service = Exclude<Site, 'dockworker'> | 'local' | 'log' | 'chart'
type Throttle = 0 | 1 | 2 | 3
type Point = { x: number; y: number }
interface Options {
  state: GameState
  onCheckpoint: (flight: WorldFlight, battle?: BattleSnapshot) => void
  onAttack: (id: string) => void
  onAid: (id: string) => void
  onDemandChoice: (choice: 'crowns' | 'cargo' | 'refuse' | 'leave' | 'attack') => void
  onBerthCheckpoint: (flight: WorldFlight) => void
  onWaypoint: (port: PortId) => void
  onHail: (id: string) => void
  onDock: (port: PortId) => void
  onCastOff: () => void
  onService: (view: Service) => void
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
function distanceLabel(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1) + ' km' : Math.round(n) + ' m'
}
function bearing(a: Point, b: Point) {
  return ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][
    (Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) + 8) % 8
  ]
}
function siteName(port: PortId, site: Site) {
  const city = CITY_ECONOMY[port]
  return site === 'market'
    ? city.market
    : site === 'shipyard'
      ? city.yard
      : site === 'civic'
        ? city.institution
        : site === 'dockworker'
          ? 'Speak with ' + npcName(npcAtPort(port, site))
          : npcName(npcAtPort(port, site)) + (port === 'meridian' ? '’s chart office' : '’s office')
}
const siteIcon: Record<Site, string> = {
  market: 'shopping-basket',
  shipyard: 'hammer',
  authority: 'landmark',
  civic: 'sun',
  dockworker: 'message-circle',
}
const htmlEscapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
function escapeText(value: string) {
  return value.replace(/[&<>"']/g, (char) => htmlEscapes[char])
}
const throttleNames = ['Hove to', 'Ahead slow', 'Cruising', 'Full ahead']

export function mountWorldFlight(host: HTMLElement, options: Options) {
  let state = options.state,
    underway = Boolean(state.voyage?.flight),
    flight = structuredClone(state.voyage?.flight ?? worldAtBerth(state))
  let waypoint: PortId | null | undefined = state.voyage?.waypoint,
    hold = Boolean(waypoint && underway),
    throttle = flight.player.throttle as Throttle
  let time = 0,
    saveTime = 0,
    hudTime = 0,
    frame = 0,
    paused = false,
    dead = false,
    focused: Site | undefined
  let battle = structuredClone(state.voyage?.battle),
    load = worldCombatLoad(state),
    holdBudget= wreckHold(state,load?.reach),
    chase = false,
    breakaway = false,
    enemyStrength = battle ? worldOpponent(state).crew : 1
  let steering = 0,
    tied = !underway && Math.hypot(flight.player.vx, flight.player.vy) < 1
  let approach: Site | undefined,
    approachPort: PortId = state.port
  let waiting = '',
    sheetVisible = host.inert
  const held = new Set<string>(),
    stop = new AbortController(),
    reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const root = document.createElement('section')
  root.className = 'flight-world'
  root.setAttribute('aria-label', 'Skyways')
  root.tabIndex = -1
  root.innerHTML = `<canvas class="flight-landscape" aria-label="Overhead flight across the four skyports"></canvas><canvas class="flight-towns" aria-hidden="true"></canvas><canvas class="flight-foreground" aria-hidden="true"></canvas><div class="flight-marks"></div>
    <div class="flight-instruments"><div class="flight-position"><span class="flight-rose">${icon('compass')}</span><div><strong data-f="where"></strong><span data-f="distance"></span></div></div>
      <div class="flight-top-actions"><button data-op="chart" title="Sky chart" aria-label="Sky chart">${icon('map')}</button><button data-op="log" title="Captain’s log" aria-label="Captain’s log">${icon('book-open')}</button><button data-op="pause" title="Pause flight (P)" aria-label="Pause flight" aria-pressed="false"><span class="flight-pause-glyph">Ⅱ</span></button></div></div>
    <div class="flight-bearing" data-f="air"></div><div class="flight-actions"><div class="flight-helm"><button data-turn="-1" aria-keyshortcuts="A ArrowLeft" aria-label="Steer to port">↶</button><button data-op="course" aria-keyshortcuts="C" aria-pressed="false">${icon('compass')}<span>Hold course</span></button><button data-turn="1" aria-keyshortcuts="D ArrowRight" aria-label="Steer to starboard">↷</button></div>
      <div class="flight-throttle"><button data-op="slower" aria-keyshortcuts="S ArrowDown" aria-label="Reduce throttle">−</button><div><strong data-f="throttle"></strong><span data-f="speed"></span></div><button data-op="faster" aria-keyshortcuts="W ArrowUp" aria-label="Increase throttle">+</button></div></div>
    <div class="flight-context"><button data-op="dock"></button><button data-op="hail"></button><button data-op="aid"></button><button data-op="provoke"></button><button data-op="cast">${icon('sailboat')} Cast off</button><span data-f="locked" hidden></span></div>
    <div class="flight-port-battery" hidden></div><div class="flight-combat-status" aria-live="polite" hidden></div>
    <div class="flight-paused" hidden><strong>Flight paused</strong><p>A / D steers. W / S sets throttle. C holds a course. F docks or hails. Space fires the guns with a target. M toggles the mini-map.</p><button data-op="sound" aria-label="Flight sound" aria-pressed="false"></button><button data-op="fullscreen" hidden>Full screen</button><button data-op="resume">Resume</button></div>`
  host.replaceChildren(root)
  const get = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const button = (op: string) => get<HTMLButtonElement>('[data-op="' + op + '"]')
  const read = (key: string) => get<HTMLElement>('[data-f="' + key + '"]')
  const minimap = mountFlightMinimap(root, (port) => isUnlocked(state, port))
  const sky = new WorldFlightSky(
    get<HTMLCanvasElement>('.flight-landscape'),
    get<HTMLCanvasElement>('.flight-towns'),
    get<HTMLCanvasElement>('.flight-foreground'),
    flight.player,
  )
  const navigator = get<HTMLElement>('.flight-minimap')
  let mapBounds: MapBounds | undefined
  function measureNavigator() {
    mapBounds = undefined
    if (navigator.hidden || host.inert || paused) return
    const rect = navigator.getBoundingClientRect(),
      origin = root.getBoundingClientRect()
    if (rect.width && rect.height)
      mapBounds = { left: rect.left - origin.left, top: rect.top - origin.top, bottom: rect.bottom - origin.top }
  }
  const markLayer = get<HTMLElement>('.flight-marks'),
    marks = new Map<string, HTMLButtonElement>()
  const specs = new Map<string, () => void>(),
    visibleMarks = new Set<string>()
  const anchors = new Map<string, { at: () => Point; edge: boolean }>()
  const contents = new Map<string, string>()
  const widths = new WeakMap<HTMLElement, number>(),
    transforms = new WeakMap<HTMLElement, string>()
  const markerSize = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const width = entry.borderBoxSize[0]?.inlineSize ?? (entry.target as HTMLElement).offsetWidth
      if (width) widths.set(entry.target as HTMLElement, width)
    }
    positionMarks()
  })
  let w = 0,
    h = 0
  const resize = new ResizeObserver(() => {
    const r = root.getBoundingClientRect()
    w = r.width
    h = r.height
    measureNavigator()
    sky.resize(w, h)
    paint(0)
    hud()
  })
  resize.observe(root)
  function checkpoint() {
    if (!dead) {
      if (underway) options.onCheckpoint(structuredClone(flight), battle && structuredClone(battle))
      else options.onBerthCheckpoint(structuredClone(flight))
    }
    saveTime = 0
  }
  function focusSite(site?: Site) {
    focused = site
  }
  function approachSite(site: Site, port: PortId = state.port) {
    if (!isUnlocked(state, port) || battle) return
    approachPort = port
    if (nearbyWorldSite(flight)?.siteId === site && nearbyWorldSite(flight)?.port === port) {
      if (!underway) moorWorldFlight(flight, port)
      tied = true
      throttle = 0
      service(site === 'dockworker' ? 'local' : site)
      return
    }
    approach = site
    focused = undefined
    tied = false
    throttle = 2
    root.focus({ preventScroll: true })
    hud()
  }
  function service(view: Service) {
    checkpoint()
    if (!underway && view !== 'log' && view !== 'chart') focusSite(view === 'local' ? 'dockworker' : view)
    options.onService(view)
  }
  function selectPort(port: PortId) {
    if (port === waypoint && underway) {
      hold = true
      return
    }
    checkpoint()
    if (!isUnlocked(state, port)) {
      service('chart')
      return
    }
    if (underway) {
      waypoint = port
      hold = true
      options.onWaypoint(port)
    } else service('chart')
  }
  function mark(
    id: string,
    label: string,
    at: () => Point,
    content: string,
    kind: string,
    action: () => void,
    edge = false,
  ) {
    let el = marks.get(id)
    if (!el) {
      el = document.createElement('button')
      el.type = 'button'
      el.dataset.mark = id
      el.addEventListener('click', () => specs.get(id)?.(), { signal: stop.signal })
      marks.set(id, el)
      markLayer.append(el)
      markerSize.observe(el)
    }
    visibleMarks.add(id)
    specs.set(id, action)
    anchors.set(id, { at, edge })
    const kindClass = 'flight-mark ' + kind
    if (el.dataset.kind !== kindClass) {
      el.dataset.kind = kindClass
      el.className = kindClass
    }
    if (contents.get(id) !== content) {
      el.innerHTML = content
      contents.set(id, content)
    }
    if (el.title !== label) {
      el.title = label
      el.setAttribute('aria-label', label)
    }
  }
  function positionMarks() {
    const occupied: LabelBounds[] = []
    if (battle) {
      for (const id of ['fight-player', 'fight-enemy']) {
        const mark = marks.get(id),
          at = anchors.get(id)?.at()
        if (!mark || !at) continue
        const half = (widths.get(mark) ?? 140) / 2
        occupied.push({ left: at.x - half, right: at.x + half, top: at.y - 23, bottom: at.y + 23 })
      }
    }
    for (const id of visibleMarks) {
      const el = marks.get(id)!,
        anchor = anchors.get(id)!,
        at = anchor.at()
      const chipWidth = widths.get(el) ?? 120
      const traffic = id.startsWith('ship-')
      const tag = traffic ? trafficLabelPosition(at, w, h, chipWidth, occupied, mapBounds) : undefined
      const hidden = traffic ? !tag : !anchor.edge && (at.x < -64 || at.y < -64 || at.x > w + 64 || at.y > h + 64)
      if (el.hidden !== hidden) el.hidden = hidden
      if (hidden) continue
      const pos =
        tag ??
        (anchor.edge
          ? bearingPosition(
              at,
              w,
              h,
              underway,
              widths.get(el) ?? 120,
              id.startsWith('port-') ? mapBounds : undefined,
            )
          : { ...at, edge: false })
      if (tag) occupied.push(tag.bounds)
      else if (id.startsWith('port-'))
        occupied.push({
          left: pos.x - chipWidth / 2,
          right: pos.x + chipWidth / 2,
          top: pos.y - 16,
          bottom: pos.y + 16,
        })
      el.classList.toggle('edge', pos.edge)
      const transform = 'translate3d(' + pos.x.toFixed(2) + 'px,' + pos.y.toFixed(2) + 'px,0) translate(-50%,-50%)'
      if (transforms.get(el) !== transform) {
        el.style.transform = transform
        transforms.set(el, transform)
      }
    }
  }
  function offset(point: Point, y: number) {
    const at = sky.project(point)
    at.y += y
    return at
  }
  function bars(name: string, ship: NonNullable<typeof battle>['player'], crew: number, maxCrew: number) {
    const meter = (label: string, symbol: string, current: number, max: number, extra: string) =>
      icon(symbol) +
      '<span class="flight-hp ' +
      extra +
      '" role="meter" aria-label="' +
      label +
      '" aria-valuemin="0" aria-valuemax="' +
      max +
      '" aria-valuenow="' +
      current.toFixed(1) +
      '"><i style="width:' +
      clamp((current / max) * 100, 0, 100) +
      '%"></i></span>'
    name = escapeText(name)
    return (
      '<strong>' +
      name +
      '</strong>' +
      meter(name + ' hull', 'shield', ship.hull, ship.maxHull, '') +
      meter(name + ' crew', 'users', crew, maxCrew, 'crew')
    )
  }
  function updateMarks() {
    visibleMarks.clear()
    const nearbyPort = underway
      ? PORT_IDS.find((port) => distance(flight.player, WORLD_TOWNS[port].center) < 460)
      : state.port
    if (nearbyPort && !battle && (!underway || state.voyage?.phase === 'underway')) {
      for (const site of WORLD_TOWNS[nearbyPort].sites) {
        const id = site.id as Site,
          label = siteName(nearbyPort, id)
        mark(
          'site-' + id,
          label,
          () => sky.project(site.position),
          icon(siteIcon[id]) + '<span>' + label + '</span>',
          'site' + (focused === id || approach === id ? ' active' : ''),
          () => approachSite(id, nearbyPort),
        )
      }
    }
    if (underway) {
      const nearbyBearings =
        waypoint || battle
          ? []
          : [...PORT_IDS]
              .filter((id) => isUnlocked(state, id))
              .sort((a, b) => distance(flight.player, WORLD_PORTS[a]) - distance(flight.player, WORLD_PORTS[b]))
              .slice(0, 2)
      for (const port of PORT_IDS) {
        const point = WORLD_PORTS[port],
          d = distance(flight.player, point),
          selected = port === waypoint
        const reference = nearbyBearings.includes(port)
        if (!selected && !reference && d > 570) continue
        const short = PORTS[port].name.split(' ')[0],
          label = PORTS[port].name + ' · ' + bearing(flight.player, point) + ' · ' + distanceLabel(d)
        mark(
          'port-' + port,
          label,
          () => offset(point, -35),
          icon(selected ? 'compass' : 'anchor') +
            '<span>' +
            short +
            (selected || reference ? ' · ' + bearing(flight.player, point) + ' ' + distanceLabel(d) : '') +
            '</span>',
          'port' + (selected ? ' selected' : ''),
          () => selectPort(port),
          selected || reference,
        )
      }
      for (const actor of flight.traffic) {
        const d = distance(flight.player, actor.ship)
        if (d > 480 || actor.id === battle?.worldActor) continue
        const card = shipIdentity(actor,flight)
        const role = flight.skirmish?.defender===actor.id ? ' · Under fire' : flight.skirmish?.attacker===actor.id ? ' · Attacking' : ''
        const fit=(actor.wounds??0)>0 ? trafficArmament(flight,actor) : undefined
        const details='Lv '+card.level+' · '+card.gold+' cr'+(fit?' · '+Math.max(0,Math.ceil(fit.hull-actor.wounds!))+'/'+fit.hull+' hull':'')
        const flag = factionName(card.faction)
        const text = actor.name + ' · ' + flag + ' · ' + details + role + ' · ' + distanceLabel(d)
        mark(
          'ship-' + actor.id,
          text,
          () => sky.project(actor.ship),
          icon(actor.kind === 'raider' ? 'flag' : 'sailboat') + '<span>' + escapeText(actor.name) + role + '<small>' + flag + ' · ' + details + '</small></span>',
          'traffic ' + actor.kind,
          () => {
            if (nearbyHail(flight, true)?.id === actor.id) hail(actor.id)
          },
        )
      }
      if (battle) {
        const actor=flight.traffic.find(t=>t.id===battle?.worldActor)
        const identity=actor && shipIdentity(actor,flight)
        const name=identity && actor ? actor.name+' · Lv '+identity.level+' · '+identity.gold+' cr' : 'Opponent'
        const combatAnchor = (enemy: boolean) =>
          combatLabelPosition(sky.project(flight.player), sky.project(battle?.enemy ?? flight.player), enemy)
        mark(
          'fight-player',
          'Your ship status',
          () => combatAnchor(false),
          bars('You', battle.player, battle.playerCrew, fullCrewStrength(state)),
          'combat',
          () => pause(true),
        )
        mark(
          'fight-enemy',
          name + ' status',
          () => combatAnchor(true),
          bars(name, battle.enemy, battle.enemyCrew, enemyStrength),
          'combat',
          () => pause(true),
          true,
        )
      }
    }
    // Keep a keyboard-focused destination mounted while flight instruments refresh.
    for (const [id, el] of marks) {
      if (visibleMarks.has(id)) continue
      if (id.startsWith('ship-')) {
        markerSize.unobserve(el)
        el.remove()
        marks.delete(id)
        contents.delete(id)
        specs.delete(id)
        anchors.delete(id)
      } else el.hidden = true
    }
    positionMarks()
  }
  let fittings = '',
    lastFire = '',
    lastNotice = ''
  function combatHud() {
    const box = get<HTMLElement>('.flight-port-battery'),
      status = get<HTMLElement>('.flight-combat-status'),
      leg = state.voyage
    box.hidden = !battle || !!battle.terminal
    if (battle && !box.hidden) {
      const layout=battle.player.guns.length+':'+(battle.player.bowGun?.rating??0)
      if (fittings !== layout) {
        fittings = layout
        lastFire=''
        box.innerHTML =
          '<button class="flight-fire" data-op="fire" aria-keyshortcuts="Space Q E"><strong>Fire</strong><span></span></button>' +
          '<button data-op="grapple" aria-keyshortcuts="B">Close in</button><button data-op="evade" aria-keyshortcuts="R">Break away</button>'
      }
      const lock = !!battle.boarding?.locked
      button('grapple').disabled = lock
      button('evade').disabled = lock
      button('grapple').textContent = lock ? 'Rails locked' : chase ? 'Cancel approach' : 'Come alongside'
      button('evade').textContent = breakaway ? 'Cancel escape' : 'Break away'

    }
    const name = escapeText(flight.traffic.find((a) => a.id === leg?.hailed)?.name ?? 'Passing ship')
    const action = (op: string, label: string, disable = false) =>
      '<button data-op="' + op + '" ' + (disable ? 'disabled' : '') + '>' + label + '</button>'
    let message = ''
    if (leg?.phase === 'raider' && leg.pirate) {
      const toll = raiderToll(state)
      const foe = toll.profile
      const id = encounterId(leg)
      const cargo = prizeManifest(state, foe.id, id)
      const skipper = skipperTerms(state, id)
      const judgment = hasCaptainPerk(state, 'readRoom')
        ? ' ' + skipper.evidence + ' Chance of signing articles: ' + Math.round(skipper.chance * 100) + '%.'
        : ''
      message =
        '<strong>' +
        name +
        (toll.crowns ? ' demands ' + toll.crowns + ' crowns' : ' offers clear passage') +
        '</strong><div>' +
        action('crowns', toll.crowns ? 'Pay ' + toll.crowns : 'Accept passage', state.coins < toll.crowns) +
        (toll.settlement.cargo.length
          ? action('cargo', tollSettlementLabel(toll.settlement), toll.exposedValue < toll.crowns)
          : '') +
        action('refuse', 'Refuse') +
        '</div>' +
        `<details class="flight-appraisal"><summary>Appraise ship</summary><div>
          <p>${foe.name} · ${armamentLabel(foe.cannons)}${'bowRating' in foe && foe.bowRating ? ' + bow chaser' : ''} · ${foe.hull} hull. Their crew strength is ${foe.crew}. Yours is ${Number(boardingStrength(state).toFixed(2))}.</p>
          <p>Their hold carries ${cargo.quantity} crates of ${GOODS[cargo.good].name.toLowerCase()}. ${commandReadiness(state)}</p>
          <p>${skipper.motive}${judgment}</p>
          <p>Yielding costs ${tollSettlementLabel(toll.settlement)}. Papers and bonded mail stay aboard.</p>
        </div></details>`
    } else if (leg?.phase === 'merchant')
      message =
        '<strong>' +
        name +
        ' answers your hail</strong><div>' +
        action('leave', 'Pass peacefully') +
        action('attack', 'Attack merchant') +
        '</div>'
    else if (battle?.salvage?.remaining) {
      const salvage = battle.salvage
      const picked = recovered(salvage), free = state.ship.hold - cargoUsed(state) - picked
      const enemy = flight.traffic.find(actor => actor.id === battle?.worldActor)
      const offered = enemy ? Math.floor(shipIdentity(enemy,flight).gold / 2) : 0
      const canStow = Math.min(prizeRoom(state,picked),offered)
      message =
        '<strong>Falling cargo · ' +
        Math.ceil(salvage.remaining) +
        ' s</strong><div>' +
        salvage.crates.filter((c) => c.taken).length +
        ' / ' +
        salvage.crates.length +
        ' recovered ' +
        action('skip-salvage', 'Finish salvage') +
        `</div><small>${free} spaces free · Can stow ${canStow}/${offered} crowns of prize cargo.</small>`
    }
    const nearbyWreck = flight.wrecks?.find(w => wreckRemaining(flight,w)>0 && w.crates.some(c=>!c.taken))
    if (battle && !battle.terminal && (chase || battle.boarding?.locked || battle.boarding?.progress || (!nearbyWreck && distance(battle.player,battle.enemy) < 150))) {
      const progress = Math.round((battle.boarding?.progress ?? 0) * 100)
      message = battle.boarding?.locked
        ? `<strong>Boarding · rails locked</strong><div>Your crew ${battle.playerCrew.toFixed(1)} · Their crew ${battle.enemyCrew.toFixed(1)}</div>`
        : '<strong>' + (progress ? 'Securing the rails' : 'Boarding approach') + '</strong>' +
          '<progress class="flight-boarding-progress" aria-label="Boarding lock" max="100" value="' + progress + '"></progress>' +
          '<small>Hold either rail alongside. Board for the full purse, sink for half.</small>'
    }
    if (nearbyWreck && !battle?.boarding?.locked) {
      const seconds=Math.ceil(wreckRemaining(flight,nearbyWreck))
      const hold=currentWreckLoad(flight,holdBudget,battle?.salvage ? recovered(battle.salvage) : 0)
      message += `<div><strong>${escapeText(nearbyWreck.name)} wreck · ${seconds}s</strong><br><small>Fly through floating cargo · ${hold.free} ${hold.free===1 ? 'space' : 'spaces'} free${nearbyWreck.crates[0].taken ? '' : ' · chest '+nearbyWreck.quote+' cr'}</small></div>`
    }
    if (message !== lastNotice) {
      lastNotice = message
      status.innerHTML = message
    }
    status.hidden = !message
  }
  function hud() {
    const p = flight.player,
      near = underway ? nearbyDock(flight) : undefined,
      contact = underway ? nearbyHail(flight, true) : undefined
    if (!underway) {
      read('where').textContent = PORTS[state.port].name
      read('distance').textContent = CITY_ECONOMY[state.port].district
    } else if (waypoint) {
      const pin = WORLD_PORTS[waypoint]
      read('where').textContent = PORTS[waypoint].name
      read('distance').textContent = bearing(p, pin) + ' · ' + distanceLabel(distance(p, pin))
    } else {
      const harbor = PORT_IDS.find((id) => distance(p, WORLD_TOWNS[id].center) <= WORLD_TOWN_RADIUS)
      read('where').textContent = harbor ? PORTS[harbor].name : 'Open sky'
      read('distance').textContent = harbor ? 'Berth · ' + distanceLabel(distance(p, WORLD_PORTS[harbor])) : 'Free flight'
    }
    read('air').textContent =
      flight.weather.knots + ' kn ' + flight.weather.bearing + ' · ' + flight.weather.summary
    if (underway || state.prizeCargo) {
      const used = cargoUsed(state) + (battle?.salvage ? recovered(battle.salvage) : 0)
      read('distance').textContent += ` · Hold ${used}/${state.ship.hold}`
      if (state.prizeCargo) read('distance').textContent += ` · Prize ${state.prizeCargo.cost} cr`
    }
    read('throttle').textContent = throttleNames[throttle]
    read('speed').textContent = Math.round(Math.hypot(p.vx, p.vy)) + ' m/s'
    root.classList.toggle('moored', !underway)
    button('course').setAttribute('aria-pressed', String(hold))
    button('course').disabled = !waypoint
    button('course').title = hold ? 'Release held course (C)' : 'Hold the selected course (C)'
    const locked = !!battle?.boarding?.locked && !battle.terminal
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-turn]')) btn.disabled = locked
    if (locked) button('course').disabled = true
    button('slower').disabled = locked || throttle === 0
    button('faster').disabled = locked || throttle === 3
    button('cast').hidden = underway
    button('dock').hidden = !near || !isUnlocked(state, near)
    button('hail').hidden = !contact
    if (near) button('dock').textContent = 'Dock at ' + PORTS[near].name
    if (contact)
      button('hail').textContent = 'Hail ' + (flight.traffic.find((a) => a.id === contact.id)?.name ?? 'ship')
    read('locked').hidden = !near || isUnlocked(state, near)
    if (near && !isUnlocked(state, near))
      read('locked').textContent = PORTS[near].name + ' · clearance at level ' + PORTS[near].requiredLevel
    if (state.voyage?.phase !== 'underway') {
      button('dock').hidden = true
      button('hail').hidden = true
    }
    const merchant = state.voyage?.phase === 'underway' && nearbyAttackableMerchant(flight)
    const aid=state.voyage?.phase==='underway' && nearbyRescue(flight)
    button('aid').hidden=!aid
    if (aid) button('aid').textContent='Defend '+aid.victim.name
    button('provoke').hidden = !merchant || !!aid
    if (merchant) button('provoke').textContent = 'Attack ' + merchant.name
    const fullscreen = button('fullscreen')
    fullscreen.hidden = !document.fullscreenEnabled
    fullscreen.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
    const audio = button('sound')
    if (audio.getAttribute('aria-pressed') !== String(soundEnabled()) || !audio.textContent) {
      audio.setAttribute('aria-pressed', String(soundEnabled()))
      audio.innerHTML =
        icon(soundEnabled() ? 'volume-2' : 'volume-x') + (soundEnabled() ? 'Sound on' : 'Sound off')
    }
    const air = worldAir(flight, p)
    flightAmbience(Math.hypot(p.vx - air.wind.x, p.vy - air.wind.y), air.gust, tied, paused || document.hidden)
    combatHud()
    measureNavigator()
    updateMarks()
  }
  function fireStatus(aims: MountAim[]) {
    const button = root.querySelector<HTMLButtonElement>('[data-op=fire]')
    if (!button || !battle || battle.terminal) return
    const ship = battle.player
    const directions = ['bow', 'port', 'starboard'] as const
    const counts = directions.map((dir) => aims.filter((a) => a.mount === dir).length)
    const fitted = directions.map((dir) =>
      dir === 'bow' ? Number(!!ship.bowGun) : ship.guns.filter((g) => g.side === dir).length,
    )
    const stamp = counts.join(',') + ':' + fitted.join(',') + ':' + paused
    if (stamp === lastFire) return
    lastFire = stamp
    button.disabled = paused || aims.length === 0
    button.querySelector('span')!.textContent = ['Bow', 'Port', 'Stbd']
      .flatMap((label, i) => (fitted[i] ? [label + ' ' + counts[i] + '/' + fitted[i]] : []))
      .join(' · ')
    const status =
      aims.length + ' loaded ' + (aims.length === 1 ? 'gun bears' : 'guns bear') + ' on a hostile ship'
    button.title = status
    button.setAttribute('aria-label', 'Fire. ' + status + '. ' + button.querySelector('span')!.textContent)
  }
  function paint(dt: number) {
    const aims=battle?worldMounts(flight,battle):[]
    sky.render(
      flight,
      dt,
      reduced.matches,
      underway ? undefined : { port: state.port, site: focused },
      battle,
      state.ship.cannons,
      !!state.garden,
      state.ship.bowRating??0,
      aims,
    )
    fireStatus(aims)
    minimap.update(flight, waypoint, underway)
    if (Boolean(mapBounds) === navigator.hidden && !host.inert && !paused) measureNavigator()
    positionMarks()
  }
  function pause(value: boolean) {
    paused = value
    held.clear()
    steering = 0
    get<HTMLElement>('.flight-paused').hidden = !value
    button('pause').setAttribute('aria-pressed', String(value))
    button('pause').setAttribute('aria-label', value ? 'Resume flight' : 'Pause flight')
    if (value) {
      checkpoint()
      button('resume').focus()
    } else root.focus({ preventScroll: true })
  }
  function hail(id: string) {
    if (waiting === id) return
    waiting = id
    checkpoint()
    options.onHail(id)
  }
  function dock() {
    const near = nearbyDock(flight)
    if (near && isUnlocked(state, near)) {
      checkpoint()
      options.onDock(near)
    }
  }
  function act(op: string) {
    if (host.inert || dead) return
    if (op === 'fullscreen') {
      if (document.fullscreenEnabled) {
        const change = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        void change.then(hud).catch(() => {})
      }
      return
    }
    if (op === 'sound') {
      toggleSound()
      hud()
      return
    }
    beginAmbience()
    if (op==='aid') {
      const aid=nearbyRescue(flight)
      if (aid && !paused && state.voyage?.phase==='underway') {
        checkpoint()
        options.onAid(aid.foe.id)
      }
      return
    }
    if (op === 'provoke') {
      const merchant = nearbyAttackableMerchant(flight)
      if (merchant && !paused && state.voyage?.phase === 'underway') {
        checkpoint()
        options.onAttack(merchant.id)
      }
      return
    }
    if (op === 'pause' || op === 'resume') {
      pause(op === 'resume' ? false : !paused)
      return
    }
    if (paused) return
    if (['crowns', 'cargo', 'refuse', 'leave', 'attack'].includes(op)) {
      checkpoint()
      options.onDemandChoice(op as 'crowns' | 'cargo' | 'refuse' | 'leave' | 'attack')
      return
    }
    if (op === 'skip-salvage' && battle?.salvage) {
      battle.salvage.remaining = 0
      checkpoint()
      return
    }
    if (battle?.boarding?.locked && !battle.terminal && ['port','starboard','fire','grapple','evade','course','faster','slower'].includes(op)) return
    if (battle && !battle.terminal) {
      if (op === 'port' || op === 'starboard' || op === 'fire') {
        if (fireOnBearing(flight, battle, state.ship.guns)) {
          fireStatus(worldMounts(flight, battle))
          checkpoint()
        }
        hud()
        return
      }
      if (op === 'grapple') {
        chase = !chase
        breakaway = false
        hold = false
        if (chase) throttle = 3
        return
      }
      if (op === 'evade') {
        breakaway = !breakaway
        chase = false
        hold = false
        if (breakaway) {
          pushWorldContact(flight, battle)
          throttle = 3
        }
        return
      }
    }
    if (op === 'chart' || op === 'log') {
      service(op)
      return
    }
    if (op === 'cast') {
      checkpoint()
      options.onCastOff()
      return
    }
    if (op === 'dock') dock()
    if (op === 'hail') {
      const c = nearbyHail(flight, true)
      if (c) hail(c.id)
    }
    if (op === 'course') {
      if (waypoint) {
        hold = !hold
        if (hold && throttle === 0) throttle = 2
      } else service('chart')
    }
    if (op === 'faster' || op === 'slower') {
      throttle = clamp(throttle + (op === 'faster' ? 1 : -1), 0, 3) as Throttle
      tied = false
      approach = undefined
      focused = undefined
    }
    hud()
  }
  root.addEventListener(
    'click',
    (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-op]')
      if (target) act(target.dataset.op!)
      else {
        const gun = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')
        if (gun) act(gun.dataset.action!)
      }
    },
    { signal: stop.signal },
  )
  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-turn]')) {
    btn.onpointerdown = (e) => {
      if (paused || host.inert) return
      btn.setPointerCapture(e.pointerId)
      steering = Number(btn.dataset.turn)
      hold = false
      chase = false
      breakaway = false
      tied = false
      approach = undefined
      focused = undefined
      hud()
    }
    btn.onpointerup =
      btn.onpointercancel =
      btn.onlostpointercapture =
        () => {
          steering = 0
        }
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        host.inert ||
        root.closest('[inert]') ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      const k = e.key.toLowerCase()
      if (
        ![
          'a',
          'd',
          'arrowleft',
          'arrowright',
          'w',
          's',
          'arrowup',
          'arrowdown',
          'c',
          'f',
          'p',
          'q',
          'e',
          ' ',
          'b',
          'r',
        ].includes(k)
      )
        return
      e.preventDefault()
      if (e.repeat) return
      if (k === 'p') act('pause')
      else if (['q', 'e', ' ', 'b', 'r'].includes(k)) {
        if (battle)
          act(({ q: 'fire', e: 'fire', ' ': 'fire', b: 'grapple', r: 'evade' } as Record<string, string>)[k])
      } else if (!paused && !battle?.boarding?.locked) {
        if (['a', 'arrowleft', 'd', 'arrowright'].includes(k)) {
          held.add(k)
          hold = false
          chase = false
          breakaway = false
          tied = false
          approach = undefined
          focused = undefined
        } else if (k === 'c') act('course')
        else if (k === 'f') act(nearbyHail(flight, true) ? 'hail' : 'dock')
        else act(k === 'w' || k === 'arrowup' ? 'faster' : 'slower')
      }
    },
    { signal: stop.signal },
  )
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()), { signal: stop.signal })
  const suspend = () => {
    flightAmbience(0, 0, tied, true)
    held.clear()
    steering = 0
    time = 0
    checkpoint()
  }
  window.addEventListener('blur', suspend, { signal: stop.signal })
  window.addEventListener('pagehide', suspend, { signal: stop.signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      suspend()
    },
    { signal: stop.signal },
  )
  function tick(now: number) {
    if (dead) return
    frame = requestAnimationFrame(tick)
    if (document.hidden || !w || !h) {
      time = 0
      return
    }
    const dt = time ? Math.min(0.09, (now - time) / 1000) : 0
    time = now
    if (!paused && !host.inert && dt > 0) {
      const p = flight.player,
        local = approach && WORLD_TOWNS[approachPort].sites.find((s) => s.id === approach),
        goal =
          battle && (chase || breakaway)
            ? chase
              ? battle.enemy
              : { x: 2 * p.x - battle.enemy.x, y: 2 * p.y - battle.enemy.y }
            : local
              ? local.berth
              : waypoint && WORLD_PORTS[waypoint]
      let helm =
        steering + Number(held.has('d') || held.has('arrowright')) - Number(held.has('a') || held.has('arrowleft'))
      let ordered = throttle
      if ((hold || local || chase || breakaway) && goal) {
        const via = worldCourse(p, goal),
          desired = Math.atan2(via.y - p.y, via.x - p.x),
          err = Math.atan2(Math.sin(desired - p.heading), Math.cos(desired - p.heading))
        helm = clamp(err * 1.6 - p.angularSpeed * 0.7, -1, 1)
        const range = distance(p, goal)
        if (local) {
          ordered = Math.abs(err) > 1.1 ? 0 : range < 95 ? 1 : 2
        } else if (chase || breakaway) ordered = 3
        else if (range < 105) ordered = 0
        else if (range < 240) ordered = Math.min(ordered, 1) as Throttle
      }
      if (chase && battle && !battle.terminal) {
        const alongside = boardingHelm(p,battle.enemy)
        helm = alongside.helm
        ordered = alongside.throttle
      }
      const wasLocked = battle?.boarding?.locked
      const mooring = tied ? { ...p } : undefined
      stepCampaignSky(flight, { helm: clamp(helm, -1, 1), throttle: ordered }, dt, battle, state.ship.guns, load,underway ? holdBudget : undefined)
      if (battle?.boarding?.locked && !wasLocked) {
        throttle = 0
        steering = 0
        hold = false
        chase = false
        breakaway = false
        held.clear()
        checkpoint()
      }
      sky.combatFx.observe(flight, battle)
      if (mooring) Object.assign(p, mooring)
      saveTime += dt
      if (saveTime >= (tied ? 3 : 0.32) || (battle?.terminal && !battle.salvage?.remaining)) checkpoint()
      const site = approach && nearbyWorldSite(flight)
      if (approach && site?.siteId === approach && site.port === approachPort) {
        const arrived = approach
        approach = undefined
        if (!underway) moorWorldFlight(flight, approachPort)
        tied = !underway
        throttle = 0
        service(arrived === 'dockworker' ? 'local' : arrived)
      } else if (!underway) {
        if (distance(p, WORLD_TOWNS[state.port].center) > WORLD_TOWN_RADIUS && waiting !== 'cast') {
          waiting = 'cast'
          checkpoint()
          options.onCastOff()
        }
      } else if (state.voyage?.phase === 'underway') {
        const contact = nearbyHail(flight)
        if (contact) hail(contact.id)
      }
    }
    paint(paused ? 0 : dt)
    hudTime += dt
    if (hudTime >= 0.1) {
      hudTime = 0
      hud()
    }
  }
  frame = requestAnimationFrame(tick)
  hud()
  return {
    focusSite,
    approachSite,
    update(next: GameState) {
      if (sheetVisible && !host.inert) focused = undefined
      sheetVisible = host.inert
      const prev = state,
        was = underway
      state = next
      load = worldCombatLoad(next)
      holdBudget = wreckHold(next,load?.reach)
      flight.load = (next.voyage?.flight ?? next.mooredFlight)?.load ?? cargoUsed(next)/next.ship.hold
      underway = Boolean(next.voyage?.flight)
      const changed = was !== underway || prev.voyage?.id !== next.voyage?.id || prev.port !== next.port
      if (prev.voyage?.phase !== next.voyage?.phase || prev.voyage?.hailed !== next.voyage?.hailed || changed) {
        battle = structuredClone(next.voyage?.battle)
        enemyStrength = battle ? worldOpponent(next).crew : 1
        if (next.voyage?.flight) flight = structuredClone(next.voyage.flight)
        chase = false
        breakaway = false
        waiting = ''
      }
      if (changed) {
        flight = structuredClone(next.voyage?.flight ?? worldAtBerth(next))
        waypoint = next.voyage?.waypoint
        hold = Boolean(waypoint && underway)
        throttle = flight.player.throttle as Throttle
        focused = undefined
        approach = undefined
        tied = !underway && Math.hypot(flight.player.vx, flight.player.vy) < 1
        waiting = ''
        held.clear()
        steering = 0
      } else if (underway && next.voyage?.flight) {
        if (waiting && next.voyage.phase === 'underway' && next.voyage.flight.spentIds.includes(waiting)) {
          flight = structuredClone(next.voyage.flight)
          waiting = ''
        }
        if (waypoint !== next.voyage.waypoint) {
          waypoint = next.voyage.waypoint
          hold = Boolean(waypoint)
        }
      }
      if (next.ship.sailRank) flight.sailRank = next.ship.sailRank
      if (next.ship.helmRank) flight.helmRank = next.ship.helmRank
      hud()
    },
    destroy() {
      if (dead) return
      checkpoint()
      dead = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      stop.abort()
      minimap.destroy()
      markerSize.disconnect()
      sky.destroy()
      root.remove()
    },
  }
}
