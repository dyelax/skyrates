import { mountWorldFlight } from './world-flight-view'
import { campaignGunneryTrial } from './gunnery-trial'
import type { PortId } from './data'
import type { WeatherReport } from './weather'

export function mountGunneryTrial(
  host: HTMLElement,
  port: PortId,
  weather: WeatherReport,
  finish: (result?: string) => void,
) {
  const state = campaignGunneryTrial(port, weather)
  let finished = false
  const leave = (result?: string) => {
    if (finished) return
    finished = true
    finish(result)
  }
  const view = mountWorldFlight(host, {
    state,
    onCheckpoint(_flight, battle) {
      if (battle?.terminal && !finished) {
        const result =
          battle.terminal === 'victory'
            ? 'Lead cutter wrecked.'
            : battle.terminal === 'boarded'
              ? 'Lead cutter surrendered.'
              : battle.terminal === 'escaped'
                ? 'You broke away.'
                : 'The engagement ended.'
        queueMicrotask(() => leave(result))
      }
    },
    onService: () => leave(),
    onDemandChoice: () => {},
    onWaypoint: () => {},
    onCastOff: () => {},
    onAttack: () => {},
    onAid: () => {},
    onBerthCheckpoint: () => {},
    onDock: () => {},
    onHail: () => {},
  })
  const chart = host.querySelector<HTMLButtonElement>('[data-op=chart]')!
  chart.title = 'Return to battle test'
  chart.setAttribute('aria-label', chart.title)
  chart.textContent = 'Exit'
  host.querySelector<HTMLButtonElement>('[data-op=log]')!.hidden = true
  return () => {
    finished = true
    view.destroy()
  }
}
