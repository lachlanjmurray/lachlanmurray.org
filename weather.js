import { cell } from '/map.js'

const minute = 60000
const key = 'weather'
const columns = 66
const rows = 17
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const glyphs = {
  0: '.##. #..# #..# #..# #..# #..# .##.',
  1: '.#. ##. .#. .#. .#. .#. ###',
  2: '.##. #..# ...# ..#. .#.. #... ####',
  3: '.##. #..# ...# .##. ...# #..# .##.',
  4: '#..# #..# #..# #### ...# ...# ...#',
  5: '#### #... ###. ...# ...# #..# .##.',
  6: '.##. #... #... ###. #..# #..# .##.',
  7: '#### ...# ...# ..#. ..#. .#.. .#..',
  8: '.##. #..# #..# .##. #..# #..# .##.',
  9: '.##. #..# #..# .### ...# ...# .##.',
  C: '.##. #..# #... #... #... #..# .##.',
  F: '#### #... #... ###. #... #... #...',
  a: '.... .... .##. ...# .### #..# .###',
  p: '.... .... ###. #..# #..# #..# ###. #... #...',
  m: '..... ..... ####. #.#.# #.#.# #.#.# #.#.#',
  ':': '. . # . . # .',
  '°': '.#. #.# .#.',
  '/': '..# ..# .#. .#. .#. #.. #..',
  '-': '... ... ... ###',
  ' ': '..',
  Sunny: '#..#..# ....... ..###.. #.###.# ..###.. ....... #..#..#',
  Clear: '..###.. .###... ###.... ###.... ####..# .###### ..###..',
  'Partly cloudy': '......##. .....#### ..##..### .####..#. ######... #######.. .........',
  Cloudy: '......... ...###... ..#####.. .#######. ######### ######### .........',
  Foggy: '.######## ......... ########. ......... .######## ......... ########.',
  Rainy: '...###... .#######. ######### ######### ......... .#..#..#. #..#..#..',
  Snowy: '...###... .#######. ######### ######### ......... #...#...# ..#...#..',
  Stormy: '...###... .#######. ######### ......... ....##... ...###... ...#.....'
}

const typeset = (names, top) => {
  const dots = []
  let left = 0
  for (const name of names) {
    const lines = glyphs[name]?.split(' ') ?? []
    lines.forEach((line, y) => [...line].forEach((mark, x) => {
      if (mark === '#') dots.push({ x: left + x, y: top + y, phase: Math.random() * 7 })
    }))
    left += (lines[0]?.length ?? 0) + 1
  }
  return dots
}

const describe = (code, day) => {
  if (code >= 95) return 'Stormy'
  if (code >= 71 && code <= 77 || code === 85 || code === 86) return 'Snowy'
  if (code >= 51) return 'Rainy'
  if (code >= 45) return 'Foggy'
  if (code === 3) return 'Cloudy'
  if (code === 2) return day ? 'Partly cloudy' : 'Cloudy'
  return day ? 'Sunny' : 'Clear'
}

const ask = async (url, query) => {
  const response = await fetch(`${url}?${new URLSearchParams(query)}`, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error(response.status)
  return response.json()
}

const locate = async name => {
  const parts = name.split(',').map(part => part.trim())
  const region = parts.at(-1).toLowerCase()
  const { results = [] } = await ask('https://geocoding-api.open-meteo.com/v1/search', { name: parts[0], count: 20 })
  const match = results.find(({ country, country_code, admin1 }) =>
    [country, country_code, admin1].some(label => label?.toLowerCase() === region)) ?? results[0]
  if (!match) throw new Error(`Unknown location: ${name}`)
  const { latitude, longitude, timezone } = match
  return { latitude, longitude, timezone }
}

const observe = async ({ latitude, longitude }) => {
  const { current } = await ask('https://api.open-meteo.com/v1/forecast', {
    latitude,
    longitude,
    current: 'temperature_2m,weather_code,is_day'
  })
  return { celsius: current.temperature_2m, sky: describe(current.weather_code, current.is_day) }
}

const recall = name => {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved?.name === name) return saved
  } catch {}
  return { name, tried: 0, updated: 0 }
}

const remember = saved => {
  try {
    localStorage.setItem(key, JSON.stringify(saved))
  } catch {}
}

export const createWeather = place => {
  const saved = recall(place.firstChild.textContent.trim())
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const scale = Math.max(devicePixelRatio, 2) * 1.5
  canvas.className = 'weather'
  canvas.width = columns * cell * scale
  canvas.height = rows * cell * scale
  canvas.setAttribute('role', 'img')
  ctx.scale(scale, scale)
  ctx.fillStyle = '#efe8dc'
  place.append(canvas)

  const clock = { text: '', dots: [], since: 0 }
  const sky = { text: '', dots: [], since: 0 }
  let format

  const write = (line, text, names, top) => {
    if (text === line.text) return
    line.text = text
    line.dots = typeset(names, top)
    canvas.setAttribute('aria-label', [clock.text, sky.text].filter(Boolean).join(', '))
  }

  const update = () => {
    if (saved.spot) {
      format ??= new Intl.DateTimeFormat('en-AU', { hour: 'numeric', minute: '2-digit', timeZone: saved.spot.timezone })
      const text = format.format().toLowerCase().replace(/\s/g, ' ')
      write(clock, text, text, 0)
    }
    if (Date.now() - saved.updated < 60 * minute) {
      const { celsius, sky: name } = saved.now
      const text = `${Math.round(celsius)}°C / ${Math.round(celsius * 1.8 + 32)}°F`
      write(sky, `${name} ${text}`, [name, ' ', ...text], 10)
    } else {
      write(sky, '', '', 10)
    }
  }

  // At most one weather call every 15 minutes per visitor, and one retry a minute if it fails
  const refresh = async () => {
    const now = Date.now()
    if (now - saved.updated < 15 * minute || now - saved.tried < minute) return
    saved.tried = now
    remember(saved)
    try {
      saved.spot ??= await locate(saved.name)
      saved.now = await observe(saved.spot)
      saved.updated = Date.now()
    } catch (error) {
      console.warn('Weather unavailable', error)
    }
    remember(saved)
  }

  refresh()

  const draw = (line, time) => {
    if (!time || !line.text) line.since = time
    for (const { x, y, phase } of line.dots) {
      const age = still ? 1 : (time - line.since - 0.15 - x * 0.009 - phase * 0.03) / 0.3
      const grown = 1 - (1 - Math.max(0, Math.min(1, age))) ** 3
      if (!grown) continue
      ctx.globalAlpha = 0.8 + 0.08 * Math.sin(time * 3 + phase)
      ctx.beginPath()
      ctx.arc((x + 0.5) * cell, (y + 0.5) * cell, 0.8 * grown, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  return time => {
    if (time) {
      refresh()
      update()
    }
    ctx.clearRect(0, 0, columns * cell, rows * cell)
    draw(clock, time)
    draw(sky, time)
  }
}
