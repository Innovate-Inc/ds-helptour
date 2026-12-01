import { createHelp } from './help'

const topics = {
  query: { title: 'Query', summary: 'Pick a center.' },
  left: { title: 'Left view', summary: 'One view.' },
  right: { title: 'Right view', summary: 'Another view.' },
  hidden: { title: 'Hidden', summary: 'Not on screen.' },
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
    topics,
    tour: [
      { topic: 'query', highlight: '.panel' },
      { topic: 'hidden' },
      { topic: ['right', 'left'], highlight: '.pane' },
      { card: { title: 'More views', summary: 'Use the menu.' }, highlight: '.workspace', pulse: '.picker' },
    ],
  })
  for (const id of Object.keys(topics) as (keyof typeof topics)[]) {
    help.anchors.register(id, document.getElementById(id)!)
  }
  return help
}

describe('tour', () => {
  it('skips tips that are not on screen and runs a topic list in screen order', () => {
    const { tour } = setup()
    tour.start()

    const steps = tour.getState()!.steps
    expect(steps.map((step) => step.topic ?? step.card?.title)).toEqual(['query', 'left', 'right', 'More views'])
    expect(steps[0].highlight).toBe(document.querySelector('.panel'))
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
