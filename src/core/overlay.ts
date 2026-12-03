import { lockScroll } from './scroll-lock'
import type { Tour } from './tour'

// Space in px the spotlight adds around its target on every side.
const PAD = 6

/** Dims the page around each tour step and pulses its pulseSelector matches. Returns an unmount function. */
export const mountTourOverlay = (tour: Tour): (() => void) => {
  const overlay = document.createElement('div')
  overlay.className = 'help-tour-overlay'
  overlay.style.cssText = 'position:fixed;inset:0;z-index:var(--help-tour-z,1299)'
  // A huge shadow around the spotlight dims everything outside it.
  const spotlight = document.createElement('div')
  spotlight.className = 'help-tour-spotlight'
  spotlight.style.cssText =
    'position:absolute;border-radius:var(--help-tour-radius,8px);box-shadow:0 0 0 100vmax var(--help-tour-dim,rgb(0 0 0 / 55%))'
  overlay.append(spotlight)
  overlay.addEventListener('click', tour.stop)

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') tour.stop()
  }
  let pulsing: Element[] = []
  let unlockScroll = () => {}

  const render = () => {
    const state = tour.getState()
    pulsing.forEach((element) => element.classList.remove('help-tour-pulse'))
    pulsing = []
    if (!state) {
      unlockScroll()
      unlockScroll = () => {}
      overlay.remove()
      document.removeEventListener('keydown', onKey)
      return
    }
    const { rect } = state
    overlay.toggleAttribute('data-scrolling', state.scrolling)
    const width = rect.width + PAD * 2
    const height = rect.height + PAD * 2
    Object.assign(spotlight.style, {
      top: `${Math.min(Math.max(rect.top - PAD, -height), innerHeight)}px`,
      left: `${Math.min(Math.max(rect.left - PAD, -width), innerWidth)}px`,
      width: `${width}px`,
      height: `${height}px`,
    })
    const { pulseSelector } = state.steps[state.index]
    if (pulseSelector) pulsing = [...document.querySelectorAll(pulseSelector)]
    pulsing.forEach((element) => element.classList.add('help-tour-pulse'))
    if (!overlay.isConnected) {
      unlockScroll = lockScroll()
      document.body.append(overlay)
      document.addEventListener('keydown', onKey)
    }
  }

  const unsubscribe = tour.subscribe(render)
  render()
  return () => {
    unsubscribe()
    tour.stop()
  }
}
