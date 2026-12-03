export interface InfoTopic {
  title: string
  tip: string
  helpSectionId?: string
  helpContent?: Block[]
}

export type Block =
  | string
  | { infoTopic: string }
  | { title?: string; id?: string; content: Block[] }
  | { heading: string }
  | { subheading: string }
  | { list: string[] }
  | { instructions: { title: string; body: string; tip?: string }[] }
  | { glossary: [term: string, definition: string][] }
  | { callout: string }
  | { question: string; id?: string; answer: Block[] }
  | { html: string }

export interface HelpTab {
  id: string
  title: string
  content: Block[]
}

const el = (tag: string, className?: string, html?: string) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (html !== undefined) element.innerHTML = html
  return element
}

const section = (title: string | undefined, id: string | undefined, children: Node[]) => {
  const element = el('section', 'help-section')
  if (id) element.id = id
  if (title) element.append(el('h3', undefined, title))
  element.append(...children)
  return element
}

/** Turns Help blocks into DOM nodes. All text is inserted as HTML. */
export const renderBlocks = (
  blocks: Block[],
  infoTopics: Record<string, InfoTopic>,
  sectionId: (id: string) => string,
): Node[] =>
  blocks.map((block): Node => {
    if (typeof block === 'string') return el('p', undefined, block)
    if ('infoTopic' in block) {
      const topic = infoTopics[block.infoTopic]
      if (!topic) return document.createDocumentFragment()
      return section(topic.title, sectionId(block.infoTopic), renderBlocks(topic.helpContent ?? [], infoTopics, sectionId))
    }
    if ('content' in block) return section(block.title, block.id, renderBlocks(block.content, infoTopics, sectionId))
    if ('heading' in block) return el('h3', 'help-heading', block.heading)
    if ('subheading' in block) return el('h4', undefined, block.subheading)
    if ('list' in block) {
      const list = el('ul')
      list.append(...block.list.map((item) => el('li', undefined, item)))
      return list
    }
    if ('instructions' in block) {
      const list = el('ol', 'help-instructions')
      for (const step of block.instructions) {
        const item = el('li', 'help-instruction')
        item.append(el('h3', 'title', step.title), el('div', 'body', step.body))
        if (step.tip) item.append(el('p', 'tip', step.tip))
        list.append(item)
      }
      return list
    }
    if ('glossary' in block) {
      const list = el('dl', 'help-glossary')
      for (const [term, definition] of block.glossary) list.append(el('dt', undefined, term), el('dd', undefined, definition))
      return list
    }
    if ('callout' in block) return el('aside', 'help-callout', block.callout)
    if ('question' in block) {
      const details = el('details', 'help-question')
      if (block.id) details.id = block.id
      const answer = el('div', 'answer')
      answer.append(...renderBlocks(block.answer, infoTopics, sectionId))
      details.append(el('summary', undefined, block.question), answer)
      return details
    }
    const template = document.createElement('template')
    template.innerHTML = block.html
    return template.content
  })

/** Reads a section id from a URL hash, or null when the hash is empty. */
export const readHashSection = (hash: string): string | null => (hash.length > 1 ? decodeURIComponent(hash.slice(1)) : null)

/** Highlights the element with this id and scrolls it to the top. */
export const showSection = (root: ParentNode, id: string): HTMLElement | null => {
  root.querySelectorAll('[data-highlight]').forEach((element) => element.removeAttribute('data-highlight'))
  const section = root.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)
  section?.setAttribute('data-highlight', '')
  section?.scrollIntoView({ block: 'start' })
  return section
}
