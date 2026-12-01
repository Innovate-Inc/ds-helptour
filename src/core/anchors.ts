/** The elements tips sit on, by topic id, so the tour can find them. */
export interface Anchors<Id extends string> {
  /** Records the element for a topic. Returns a cleanup that removes it again. */
  register: (id: Id, element: HTMLElement) => () => void
  get: (id: Id) => HTMLElement | undefined
}

export const createAnchors = <Id extends string>(): Anchors<Id> => {
  const elements = new Map<Id, HTMLElement>()
  return {
    register(id, element) {
      elements.set(id, element)
      return () => {
        if (elements.get(id) === element) elements.delete(id)
      }
    },
    get: (id) => elements.get(id),
  }
}
