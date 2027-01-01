const distance = 120
const lean = 0.12
const pause = 400
const keys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ']

export const createZoom = () => {
  let zoomed = false
  let push = 0
  let moved = 0
  let touch = 0
  let timer

  const rest = () => {
    push = moved = 0
  }

  const nudge = amount => {
    const way = Math.sign(amount)
    if (!way || way === moved) return
    push = way === Math.sign(push) ? push + amount : amount
    if (Math.abs(push) < distance) return
    zoomed = !zoomed
    push = 0
    moved = way
  }

  addEventListener('wheel', ({ deltaY, ctrlKey }) => {
    if (ctrlKey || moved && Math.abs(deltaY) < 4) return
    clearTimeout(timer)
    timer = setTimeout(rest, pause)
    nudge(deltaY)
  }, { passive: true })

  addEventListener('touchstart', ({ touches }) => {
    rest()
    touch = touches[0].clientY
  }, { passive: true })

  addEventListener('touchmove', event => {
    const { touches } = event
    if (touches.length > 1) {
      if (event.cancelable) event.preventDefault()
      return
    }
    nudge((touch - touches[0].clientY) * 2)
    touch = touches[0].clientY
  }, { passive: false })

  addEventListener('touchend', ({ touches }) => {
    rest()
    if (touches.length) touch = touches[0].clientY
  })
  addEventListener('touchcancel', rest)

  addEventListener('keydown', ({ key, repeat }) => {
    if (!repeat && keys.includes(key)) zoomed = !zoomed
  })

  return () => Math.abs(zoomed - Math.abs(push) / distance * lean)
}
