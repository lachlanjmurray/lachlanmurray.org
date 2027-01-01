const pull = 0.12
const arrive = 0.24
const leave = 0.32
const root = document.documentElement
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const mix = (from, to, amount) => from.map((value, i) => value + (to[i] - value) * amount)
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

const blockAround = (link, { x, y }) => {
  const box = link.getBoundingClientRect()
  const padding = parseFloat(getComputedStyle(root).fontSize)
  const leanX = (x - box.left - box.width / 2) * pull
  const leanY = (y - box.top - box.height / 2) * pull
  return [
    box.left - padding + leanX,
    box.top - padding * 0.6 + leanY,
    box.right + padding + leanX,
    box.bottom + padding * 0.6 + leanY
  ]
}

const nearest = ({ x, y }, [left, top, right, bottom]) => {
  const edgeX = clamp(x, left, right)
  const edgeY = clamp(y, top, bottom)
  return [edgeX, edgeY, edgeX, edgeY]
}

const add = className => {
  const element = document.createElement('div')
  element.className = className
  document.body.append(element)
  return element
}

export const createCursor = () => {
  const highlight = add('highlight')
  const cursor = add('cursor')
  const pointer = { x: 0, y: 0 }
  let outside = pointer
  let link = null
  let from = null
  let shape = null
  let progress = 0
  let last = 0

  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const hovered = root.matches('.aiming') ? document.querySelector('a:hover, .place:hover') : null

    if (hovered) {
      const block = blockAround(hovered, pointer)
      if (hovered !== link) {
        from = nearest(outside, block)
        progress = 0
      }
      link = hovered
      progress = still ? 1 : Math.min(progress + dt / arrive, 1)
      shape = mix(from, block, 1 - (1 - progress) ** 3)
      highlight.style.opacity = 1
    } else {
      outside = { ...pointer }
      if (link) {
        from = shape
        link = null
        progress = 0
      }
      if (shape) {
        progress = still ? 1 : Math.min(progress + dt / leave, 1)
        shape = mix(from, nearest(outside, from), progress * progress * (3 - 2 * progress))
        highlight.style.opacity = 1 - progress ** 1.5
        if (progress === 1) shape = null
      }
    }

    if (shape) {
      const [left, top, right, bottom] = shape.map(Math.round)
      highlight.style.width = `${right - left}px`
      highlight.style.height = `${bottom - top}px`
      highlight.style.translate = `${left}px ${top}px`
    }
    cursor.classList.toggle('snapped', !!hovered)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  addEventListener('pointermove', ({ clientX: x, clientY: y, pointerType }) => {
    Object.assign(pointer, { x, y })
    cursor.style.translate = `${x}px ${y}px`
    root.classList.toggle('aiming', pointerType === 'mouse')
  })
  root.addEventListener('pointerleave', () => root.classList.remove('aiming'))
}
