import type { Tour } from './tour'

// Padding between the lit area and the edge of the cutout, in px.
const PAD = 6

/**
 * Dims the page while the tour runs, leaving the current step's area lit. Clicking the dimmed page
 * or pressing Esc ends the tour. The look comes from CSS variables; see theme.css.
 * Returns a function that removes the overlay.
 */
export const mountTourOverlay = <Id extends string, Topic>(tour: Tour<Id, Topic>): (() => void) => {
  const overlay = document.createElement('div')
  overlay.className = 'help-tour-overlay'
  overlay.style.cssText = 'position:fixed;inset:0;z-index:var(--help-tour-z,1299)'
  const spot = document.createElement('div')
  spot.className = 'help-tour-spot'
  // The spot stays clear. Its huge shadow dims the rest of the page.
  spot.style.cssText =
    'position:absolute;border-radius:var(--help-tour-radius,8px);box-shadow:0 0 0 100vmax var(--help-tour-dim,rgb(0 0 0 / 55%))'
  overlay.append(spot)
  overlay.addEventListener('click', tour.stop)

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') tour.stop()
  }
  let pulsing: Element[] = []

  const render = () => {
    const state = tour.getState()
    pulsing.forEach((element) => element.classList.remove('help-tour-pulse'))
    pulsing = []
    if (!state) {
      overlay.remove()
      document.removeEventListener('keydown', onKey)
      return
    }
    const { rect } = state
    Object.assign(spot.style, {
      top: `${rect.top - PAD}px`,
      left: `${rect.left - PAD}px`,
      width: `${rect.width + PAD * 2}px`,
      height: `${rect.height + PAD * 2}px`,
    })
    const { pulse } = state.steps[state.index]
    if (pulse) pulsing = [...document.querySelectorAll(pulse)]
    pulsing.forEach((element) => element.classList.add('help-tour-pulse'))
    if (!overlay.isConnected) {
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
