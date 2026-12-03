export const lockScroll = (): (() => void) => {
  const root = document.documentElement.style
  const saved = { overflow: root.overflow, scrollbarGutter: root.scrollbarGutter }
  if (window.innerWidth > document.documentElement.clientWidth) root.scrollbarGutter = 'stable'
  root.overflow = 'hidden'
  return () => Object.assign(root, saved)
}
