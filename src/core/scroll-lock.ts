/** Stops the page from scrolling. Returns a function that undoes it. */
export const lockScroll = (): (() => void) => {
  const root = document.documentElement.style
  const saved = { overflow: root.overflow, scrollbarGutter: root.scrollbarGutter }
  // Keeps the scrollbar's space, so the page doesn't shift sideways.
  if (window.innerWidth > document.documentElement.clientWidth) root.scrollbarGutter = 'stable'
  root.overflow = 'hidden'
  return () => Object.assign(root, saved)
}
