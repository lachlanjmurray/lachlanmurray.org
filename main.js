import { createCursor } from '/cursor.js'
import { createLens } from '/lens.js'
import { createMap } from '/map.js'
import { createPortrait } from '/portrait.js'
import { createWeather } from '/weather.js'
import { createZoom } from '/zoom.js'

const root = document.documentElement
const figure = document.querySelector('figure')
const place = document.querySelector('.place')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

// Safari can run modules before the stylesheet has loaded, which breaks anything measuring the layout
const styles = document.querySelector('link[href="/main.css"]')
if (!styles.sheet) await new Promise(resolve => styles.addEventListener('load', resolve, { once: true }))
await new Promise(requestAnimationFrame)

const pointer = { x: 0, y: 0 }
const view = { x: 0, y: 0, pull: 0, zoom: 0, map: 0 }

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

const start = (readZoom, drawMap, showWeather, drawPortrait) => {
  // Print the text in time with the portrait, unless it has already faded in
  const [fade] = document.querySelector('h1').getAnimations()
  if (fade && !fade.effect.getComputedTiming().progress) root.classList.add('ready')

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

    follow('x', pointer.x, 3.5)
    follow('y', pointer.y, 3.5)
    follow('pull', readZoom?.() ?? 0, 8)
    follow('zoom', view.pull, 5)
    const focus = Math.tanh(Math.abs(view.pull - view.zoom) * 3.5)
    root.style.setProperty('--focus', focus.toFixed(4))
    follow('map', place?.matches(':hover, :focus') ? 1 : 0, 5)
    root.classList.toggle('near', view.zoom > 0.5)

    opened = view.map > 0.01 ? opened + dt : 0
    const elapsed = opened && still ? 3.25 : opened
    if (elapsed) drawMap(elapsed)
    showWeather?.(elapsed)
    drawPortrait?.({
      develop: still ? 1 : Math.min((time - born) / 2.6, 1),
      tilt: [view.x, -view.y],
      fade: view.zoom,
      focus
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

addEventListener('pointerup', ({ target }) => {
  if (!place?.contains(target)) place?.blur()
})

// Done here as Safari ignores the mask throughout if a CSS animation removes it
addEventListener('animationend', ({ animationName, target }) => {
  if (animationName === 'print') target.style.mask = 'none'
})

const loadPortrait = () => createPortrait(figure).catch(error => console.warn('Portrait unavailable', error))

paintGrain()
createCursor()
createLens()
start(figure && createZoom(), place && createMap(place), place && createWeather(place), figure && await loadPortrait())
