const land = '0000d5dc7fffe0040002003c00000000007fe407ffe000001c03fc03c0000001c55a03ffc00000308ffe0100000001bdff03ff80000021bffff1c0001e007e5fc3ff8000c029fffffffc887fffbde1c1ff0007f88ffffffffff83fffc3f9f3fc0007fdfffffffffffe7ffffff9f1f0700ff3fffffffffffe3fffffe8e1e0601efffffffffffff17fffff8f00e0023cffffffffffffe07e3fff838000003efffffffffff3000c1fffc1f000010efffffffffe0600400ffffbf8000219fffffffffc0e00000ffffff80007bfffffffffff0c000003fffff40001bfffffffffff80000003fffff600007ffffffffffe00000001fffff80000fffffffffffe00000001ffffc00000fbc7fffffffd80000001ffff80000795dbfffffff100000001ffff000007d1ffffffff2100000000fffe00000274bfffffff93000000007ffc000003f00fffffff8c000000003ffc000007ffffffffff80000000003f0400000fffffbfffff80000000000f0000000ffff7dfffff0000000000070400001ffffff1fffe8000000800072080001ffffbf079f4000000000001e220001ffffde070f08000000000003800009fffff80607880000000000008c8001fffff802018e0000000000003f8000fffff80104020000000000001fe00073fff8000a300000008000003ff00000fff00004710000000000003ff80003ffe00003788000000000007fff0000ffc000032b7900000000003fff80007fc00000c03e80000000003fff80007fc000001a0000000000001fff00007fe0000000c000100000000fff0000ffd8000003c8088020000007fe00007f98000007fc010000000007fe00007f1900001ffc100000000007f800007f1000003ffe000000000007f000003e0000003fff000000000007f000003e0000001fff000000000007e000003c0000001c7e00000000000fc0000000000000001e02000000000f80000000000000001c03000000000f00000000000000000000000000001e00000000000000000e06000000001c0000000000000000040c000000001c00000000000000000000000000001c00000000001000000000000000000c800000000000000000000000000004008000000000000000000'
const columns = 120
const inset = 8
const width = 304
const height = 146
export const cell = (width - inset * 2) / columns
const melbourne = { x: 104, y: 46 }
const home = { x: inset + (melbourne.x + 0.5) * cell, y: inset + (melbourne.y + 0.5) * cell }

const dots = [...land].flatMap(digit => [8, 4, 2, 1].map(bit => parseInt(digit, 16) & bit)).flatMap((bit, i) => {
  const x = i % columns - melbourne.x
  const y = Math.floor(i / columns) - melbourne.y
  return bit && (x || y) ? [{ x, y, phase: Math.random() * 7 }] : []
})

const settle = value => 1 - (1 - value ** 1.25) ** 4.5

export const createMap = place => {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const scale = Math.max(devicePixelRatio, 2) * 1.5
  canvas.width = width * scale
  canvas.height = height * scale
  ctx.scale(scale, scale)
  ctx.fillStyle = ctx.strokeStyle = '#efe8dc'
  ctx.lineWidth = 0.75
  place.append(canvas)

  const circle = (x, y, radius, alpha, draw) => {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx[draw]()
  }

  return time => {
    const pull = settle(Math.max(0, Math.min(1, (time - 0.4) / 2.4)))
    const zoom = 10 ** (1 - pull)
    const radius = 0.68 * zoom ** 0.5
    const centre = {
      x: width / 2 + (home.x - width / 2) * pull,
      y: height / 2 + (home.y - height / 2) * pull
    }

    ctx.clearRect(0, 0, width, height)

    for (const dot of dots) {
      const x = centre.x + dot.x * cell * zoom
      const y = centre.y + dot.y * cell * zoom
      if (Math.min(x, width - x, y, height - y) < radius) continue
      circle(x, y, radius, 0.55 + 0.08 * Math.sin(time * 3 + dot.phase), 'fill')
    }

    circle(centre.x, centre.y, 3.5 - 1.9 * pull, 1, 'fill')
    const ping = time / 2.5 % 1
    circle(centre.x, centre.y, 3 + ping * (31 - 22 * pull), (1 - ping) ** 2, 'stroke')
  }
}
