import { Mesh, Program, Renderer, Texture, Triangle } from 'https://cdn.jsdelivr.net/npm/ogl@1.0.11/+esm'

const vertex = `
attribute vec2 uv;
attribute vec2 position;
varying vec2 at;

void main() {
  at = uv;
  gl_Position = vec4(position, 0, 1);
}`

const fragment = `
precision highp float;

uniform sampler2D photo;
uniform sampler2D depth;
uniform vec2 tilt;
uniform vec2 grid;
uniform float fade;
uniform float focus;
uniform float develop;
varying vec2 at;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}

float cloud(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15;
}

vec2 shift(vec2 uv) {
  vec2 from = uv;
  for (int i = 0; i < 3; i++) uv = from - tilt * 0.0165 * (texture2D(depth, uv).r - 0.5);
  return uv;
}

vec3 lens(vec2 uv) {
  if (focus < 0.005) return texture2D(photo, uv).rgb;

  vec2 centre = vec2(0.48, 0.62);
  uv += (uv - centre) * focus * 0.015;
  vec4 sum = vec4(sqrt(texture2D(photo, uv).rgb), 1) * 0.1;
  vec3 bokeh = vec3(0);
  for (float i = 0.5; i < 56.0; i++) {
    float ring = i / 56.0;
    float far = ring * focus * 0.022;
    vec2 spot = uv + far * vec2(cos(i * 2.4), sin(i * 2.4) * grid.x / grid.y);
    float away = smoothstep(0.9, 2.4, length((spot - centre) / vec2(0.13, 0.12)));
    vec3 light = texture2D(photo, spot, focus * away * 2.0).rgb;
    float radius = focus * mix(0.009, 0.022, away);
    float lit = smoothstep(far - 0.001, far + 0.001, radius) * ring;
    sum += vec4(sqrt(light), 1) * lit;
    bokeh += light * lit * texture2D(depth, spot).g;
  }
  vec3 soft = sum.rgb / sum.a;
  return soft * soft + bokeh * focus * 0.12;
}

void main() {
  vec2 cell = (floor(at * grid) + 0.5) / grid;
  vec3 tone = texture2D(photo, shift(cell), -8.0).rgb;
  float light = sqrt(dot(tone, vec3(0.3, 0.6, 0.1)));
  float order = (1.0 - light) * 0.35 + hash(cell * grid) * 0.15 - 0.1;
  float shown = smoothstep(order, order + 0.35, develop);
  float settled = smoothstep(0.5, 1.0, develop - order * 0.2 + 0.08);
  float size = mix(-0.12, light * 0.4, shown);
  float ink = smoothstep(size + 0.12, size - 0.12, length(fract(at * grid) - 0.5));
  vec3 color = mix(tone * 1.4, lens(shift(at)), settled);

  float speck = hash(floor(gl_FragCoord.xy / 1.5));

  float border = smoothstep(0.0, 0.2, at.x) * smoothstep(1.0, 0.8, at.x) * smoothstep(1.0, 0.88, at.y);
  border *= smoothstep(0.02 + fade * 0.13, 0.42 + fade * 0.08, at.y + (cloud(at * 4.0) - 0.5) * 0.16);
  float grainy = smoothstep(speck * 0.55, speck * 0.55 + 0.4, border);

  float alpha = mix(border, grainy, 0.6 - fade * 0.55) * mix(ink, 1.0, settled);
  gl_FragColor = vec4(color * alpha, alpha);
}`

const load = async src => {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

export const createPortrait = async figure => {
  const renderer = new Renderer({ alpha: true, premultipliedAlpha: true, dpr: Math.min(devicePixelRatio * 1.5, 2.5) })
  const { gl } = renderer
  const [photo, depth] = await Promise.all([figure.querySelector('img').src, '/images/depth.jpg'].map(load))

  const uniforms = {
    photo: { value: new Texture(gl, { image: photo, anisotropy: 8 }) },
    depth: { value: new Texture(gl, { image: depth, generateMipmaps: false, minFilter: gl.LINEAR }) },
    tilt: { value: [0, 0] },
    grid: { value: [1, 1] },
    fade: { value: 0 },
    focus: { value: 0 },
    develop: { value: 0 }
  }
  const scene = new Mesh(gl, {
    geometry: new Triangle(gl),
    program: new Program(gl, { vertex, fragment, uniforms, transparent: true })
  })

  // Resized while drawing, as resizing a canvas clears it
  let stale = true
  const expire = () => {
    stale = true
  }

  const resize = () => {
    stale = false
    renderer.setSize(figure.clientWidth, figure.clientHeight)
    const dot = parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.35
    uniforms.grid.value = [figure.clientWidth / dot, figure.clientHeight / dot]
  }
  addEventListener('resize', expire)
  new ResizeObserver(expire).observe(figure)
  figure.prepend(gl.canvas)

  return values => {
    if (stale) resize()
    for (const name in values) uniforms[name].value = values[name]
    renderer.render({ scene })
  }
}
