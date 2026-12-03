import { createHelp } from '../core/help'

const infoTopics = {
  query: { title: 'Query', tip: 'Pick a center.' },
  left: { title: 'Left view', tip: 'One view.' },
  right: { title: 'Right view', tip: 'Another view.' },
  hidden: { title: 'Hidden', tip: 'Not on screen.' },
}

const setup = () => {
  document.body.innerHTML = `
    <section class="panel"><button id="query"></button></section>
    <div hidden><button id="hidden"></button></div>
    <div class="workspace">
      <div class="pane"><button id="left"></button></div>
      <div class="pane"><button id="right"></button><span class="picker"></span></div>
    </div>`
  const help = createHelp({
    infoTopics,
    tour: [
      { infoTopic: 'query', spotlightSelector: '.panel' },
      { infoTopic: 'hidden' },
      { infoTopic: 'right', spotlightSelector: '.pane' },
      { infoTopic: 'left', spotlightSelector: '.pane' },
      { card: { title: 'More views', summary: 'Use the menu.' }, spotlightSelector: '.workspace', pulseSelector: '.picker' },
    ],
  })
  for (const id of Object.keys(infoTopics)) {
    help.infoTips.set(id, document.getElementById(id)!)
  }
  return help
}

describe('tour', () => {
  it('skips tips that are not on screen and keeps array order over page order', () => {
    const { tour } = setup()
    tour.start()

    const steps = tour.getState()!.steps
    expect(steps.map((step) => step.infoTopic ?? step.card?.title)).toEqual(['query', 'right', 'left', 'More views'])
    expect(steps[0].spotlight).toBe(document.querySelector('.panel'))
  })

  it('ends after the last step, and Back stays on the first', () => {
    const { tour } = setup()
    tour.start()
    tour.back()
    expect(tour.getState()!.index).toBe(0)

    for (let i = 0; i < 4; i++) tour.next()
    expect(tour.getState()).toBeNull()
  })

  it('keeps one overlay through the steps, pulses a card’s controls, and removes both on stop', () => {
    const { tour } = setup()
    tour.start()
    tour.next()
    tour.next()
    expect(document.querySelectorAll('.help-tour-overlay')).toHaveLength(1)

    tour.next()
    expect(document.querySelector('.picker')).toHaveClass('help-tour-pulse')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(tour.getState()).toBeNull()
    expect(document.querySelector('.help-tour-overlay')).toBeNull()
    expect(document.querySelector('.picker')).not.toHaveClass('help-tour-pulse')
  })
})
