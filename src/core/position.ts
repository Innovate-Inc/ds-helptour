// Space kept between the box and the edge of the viewport, in px.
const MARGIN = 8

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/**
 * Places a fixed-position box under a rect with their left edges lined up, or centered on it.
 * Flips the box above the rect when there's no room below, and keeps it inside the viewport.
 */
export const placeBox = (box: HTMLElement, rect: DOMRect, place: 'below' | 'center', gap = 4) => {
  const { width, height } = box.getBoundingClientRect()
  let top = rect.bottom + gap
  let left = rect.left
  if (place === 'center') {
    top = rect.top + (rect.height - height) / 2
    left = rect.left + (rect.width - width) / 2
  } else if (top + height > innerHeight - MARGIN && rect.top - gap - height >= MARGIN) {
    top = rect.top - gap - height
  }
  box.style.top = `${clamp(top, MARGIN, innerHeight - height - MARGIN)}px`
  box.style.left = `${clamp(left, MARGIN, innerWidth - width - MARGIN)}px`
}
