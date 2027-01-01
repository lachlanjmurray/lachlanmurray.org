const bend = 0.035
const fringe = 0.0006
const columns = 256
const desktop = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1500px)')

const paintMap = (width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = columns
  canvas.height = Math.round(columns * height / width)
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(canvas.width, canvas.height)
  const encode = (offset, side) => 127.5 + offset * side / Math.max(width, height) * 127.5

  for (let i = 0; i < image.data.length; i += 4) {
    const x = (i / 4 % columns + 0.5) / columns * 2 - 1
    const y = (Math.floor(i / 4 / columns) + 0.5) / canvas.height * 2 - 1
    const amount = (x * x + y * y) ** 2 / 4
    image.data.set([encode(x * amount, width), encode(y * amount, height), 0, 255], i)
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL()
}

const pass = (name, strength, red, green, blue) => `
  <feDisplacementMap in="soft" in2="map" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/>
  <feColorMatrix values="${red} 0 0 0 0  0 ${green} 0 0 0  0 0 ${blue} 0 0  0 0 0 1 0" result="${name}"/>`

export const createLens = () => {
  if (navigator.vendor.startsWith('Apple')) return

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  document.body.append(svg)

  const grind = () => {
    document.body.style.filter = desktop.matches ? 'url(#lens)' : ''
    if (!desktop.matches) return

    const { clientWidth: width, clientHeight: height } = document.body
    const scale = Math.max(width, height) * 4
    svg.innerHTML = `
      <filter id="lens" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
        <feImage href="${paintMap(width, height)}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="map"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="0.4" result="soft"/>
        ${pass('red', scale * (bend + fringe), 0.25, 0, 0)}
        ${pass('green', scale * bend, 0.75, 1, 0.75)}
        ${pass('blue', scale * (bend - fringe), 0, 0, 0.25)}
        <feComposite in="red" in2="green" operator="arithmetic" k2="1" k3="1"/>
        <feComposite in2="blue" operator="arithmetic" k2="1" k3="1"/>
      </filter>`
  }
  addEventListener('resize', grind)
  grind()
}
