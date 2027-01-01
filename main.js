import { createCursor } from '/cursor.js'
import { createLens } from '/lens.js'
import { createMap } from '/map.js'
import { createPortrait } from '/portrait.js'

const root = document.documentElement
const figure = document.querySelector('figure')
const place = document.querySelector('.place')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const pointer = { x: 0, y: 0 }
const view = { x: 0, y: 0, zoom: 0, focus: 0, map: 0 }
let scroll = 0

const range = () => root.scrollHeight - innerHeight
const restoreScroll = () => scrollTo(0, range() * (1 - scroll))

const paintGrain = () => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const tile = ctx.createImageData(256, 256)
  for (let i = 0; i < tile.data.length; i += 4) {
    const grain = Math.random() < 0.5 ? [239, 224, 200, 90] : [0, 0, 0, 120]
    grain[3] *= Math.random()
    tile.data.set(grain, i)
  }
  ctx.putImageData(tile, 0, 0)
  root.style.setProperty('--grain', `url(${canvas.toDataURL()})`)
}

const start = (drawMap, drawPortrait) => {
  const born = performance.now() / 1000
  let last = born
  let opened = 0

  const frame = now => {
    const time = now / 1000
    const dt = Math.min(time - last, 0.05)
    last = time

    const follow = (name, goal, rate) => {
      view[name] = still ? goal : view[name] + (goal - view[name]) * (1 - Math.exp(-rate * dt))
      root.style.setProperty(`--${name}`, view[name].toFixed(4))
    }

    scroll = range() > 0 ? 1 - Math.min(scrollY / range(), 1) : 0

    follow('x', pointer.x, 3.5)
    follow('y', pointer.y, 3.5)
    follow('zoom', scroll, 5)
    follow('focus', Math.min(Math.abs(scroll - view.zoom) * 2, 1), 6)
    follow('map', place?.matches(':hover, :focus') ? 1 : 0, 5)
    root.classList.toggle('near', view.zoom > 0.5)

    opened = view.map > 0.01 ? opened + dt : 0
    if (opened) drawMap(still ? 3.25 : opened)
    drawPortrait?.({
      develop: still ? 1 : Math.min((time - born) / 2.6, 1),
      tilt: [view.x, -view.y],
      fade: view.zoom,
      focus: view.focus
    })
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

if (!still) {
  addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
    if (pointerType !== 'mouse') return
    pointer.x = clientX / innerWidth * 2 - 1
    pointer.y = clientY / innerHeight * 2 - 1
  })
  root.addEventListener('pointerleave', () => {
    pointer.x = pointer.y = 0
  })
}

addEventListener('resize', restoreScroll)
addEventListener('pointerup', ({ target }) => {
  if (!place?.contains(target)) place?.blur()
})

history.scrollRestoration = 'manual'
restoreScroll()
paintGrain()
createCursor()
createLens()
start(place && createMap(place), figure && await createPortrait(figure))
