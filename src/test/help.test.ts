import { screen, within } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { createHelp, type HelpOptions } from '../core/help'

const config = (extra: Partial<HelpOptions> = {}): HelpOptions => ({
  infoTopics: {
    sums: { title: 'Workload Sums', tip: 'Splits the <b>budget</b>.', helpSectionId: 'workload-sums', helpContent: ['Per unit.'] },
    totals: { title: 'Totals', tip: 'Rolled up.' },
  },
  tabs: [
    { id: 'results', title: 'Results', content: [{ infoTopic: 'sums' }, { infoTopic: 'totals' }] },
    {
      id: 'faq',
      title: 'FAQ',
      content: [
        { question: 'Can I export?', id: 'export', answer: ['Yes.'] },
        'See <a data-help-link="sums">the sums</a>.',
      ],
    },
  ],
  helpUrl: (tab, section) => `/help/${tab}${section ? `#${section}` : ''}`,
  ...extra,
})

const detachers: (() => void)[] = []

const setup = (extra?: Partial<HelpOptions>, markup = '<span data-info-topic="sums"></span>') => {
  document.body.innerHTML = markup
  const navigate = vi.fn()
  const help = createHelp(config(extra))
  const detach = help.attach(document.body, { navigate })
  detachers.push(detach)
  return { help, navigate }
}

afterEach(() => {
  detachers.splice(0).forEach((detach) => detach())
  document.body.innerHTML = ''
})

describe('tooltips', () => {
  it('gives a marker an (i) whose tooltip links to Help through the app router', async () => {
    const { navigate } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'About Workload Sums' }))

    const popover = screen.getByRole('dialog', { name: 'Workload Sums' })
    expect(popover).toHaveTextContent('Splits the budget.')
    await userEvent.click(within(popover).getByRole('link', { name: /More in Help/ }))
    expect(navigate).toHaveBeenCalledWith('/help/results#workload-sums', { replace: false })
  })

  it('keeps (i) clicks from reaching the control it sits in', async () => {
    setup(undefined, '<div id="header"><span data-info-topic="sums"></span></div>')
    const onHeaderClick = vi.fn()
    document.getElementById('header')!.addEventListener('click', onHeaderClick)
    await userEvent.click(screen.getByRole('button', { name: 'About Workload Sums' }))

    expect(onHeaderClick).not.toHaveBeenCalled()
  })

  it('fills a marker added later, and ignores an unknown key', async () => {
    setup(undefined, '')
    document.body.insertAdjacentHTML('beforeend', '<span data-info-topic="totals"></span><span data-info-topic="nope"></span>')

    expect(await screen.findByRole('button', { name: 'About Totals' })).toBeInTheDocument()
    expect(document.querySelector('[data-info-topic="nope"]')).toBeEmptyDOMElement()
  })

  it('opens the Help panel at the section when there is no helpUrl', async () => {
    setup({ helpUrl: undefined })
    await userEvent.click(screen.getByRole('button', { name: 'About Workload Sums' }))
    await userEvent.click(screen.getByRole('button', { name: /More in Help/ }))

    const panel = document.querySelector('dialog.help-panel')!
    expect(panel).toHaveProperty('open', true)
    expect(panel.querySelector('#workload-sums')).toHaveAttribute('data-highlight')
  })
})

describe('tour', () => {
  it('shows each info topic as a step, then the card, then ends', async () => {
    const { help } = setup(
      {
        tour: [
          { infoTopic: 'sums' },
          { infoTopic: 'totals' },
          { card: { title: 'More views', summary: 'Use the menu.' }, spotlightSelector: 'main' },
        ],
      },
      '<button data-help-tour>Tour</button><main><span data-info-topic="sums"></span><span data-info-topic="totals"></span></main>',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Tour' }))

    expect(screen.getByRole('dialog', { name: 'Workload Sums' })).toHaveTextContent('1 of 3')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Totals' })).toHaveTextContent('2 of 3')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'More views' })).toHaveTextContent('3 of 3')

    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(help.tour.getState()).toBeNull()
    expect(document.querySelector('.help-tip-popover')).not.toHaveAttribute('data-open')
  })
})

describe('Help page', () => {
  it('renders the marked tab and shows its target section, without the tooltip text', () => {
    setup(undefined, '<div data-help-page="results" data-help-section="workload-sums"></div>')

    expect(screen.getByRole('heading', { level: 2, name: 'Results' })).toBeInTheDocument()
    const section = document.getElementById('workload-sums')!
    expect(section).toHaveAttribute('data-highlight')
    expect(section).toHaveTextContent('Per unit.')
    expect(section).not.toHaveTextContent('Splits the budget.')
  })

  it('opens a question a link points at, and falls back to the first tab', async () => {
    setup(undefined, '<div data-help-page="faq" data-help-section="export"></div><div data-help-page="nope"></div>')

    expect(document.getElementById('export')).toHaveProperty('open', true)
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['FAQ', 'Results'])
  })

  it('moves tabs and Help links through the app router, replacing history', async () => {
    const { navigate } = setup(undefined, '<div data-help-page="faq"></div>')
    await userEvent.click(screen.getByRole('button', { name: 'Results' }))
    expect(navigate).toHaveBeenLastCalledWith('/help/results', { replace: true })

    const link = screen.getByRole('link', { name: 'the sums' })
    expect(link).toHaveAttribute('href', '/help/results#workload-sums')
    await userEvent.click(link)
    expect(navigate).toHaveBeenLastCalledWith('/help/results#workload-sums', { replace: true })
  })

  it('switches tabs in place without a router, and follows the marker when the app changes it', async () => {
    document.body.innerHTML = '<div data-help-page="faq"></div>'
    detachers.push(createHelp(config()).attach())
    await userEvent.click(screen.getByRole('button', { name: 'Results' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Results' })).toBeInTheDocument()

    document.querySelector<HTMLElement>('[data-help-page]')!.dataset.helpPage = 'faq'
    expect(await screen.findByRole('heading', { level: 2, name: 'FAQ' })).toBeInTheDocument()
  })
})
