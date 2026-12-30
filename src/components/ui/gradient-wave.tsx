import { useEffect, useRef } from 'react'
import { SCROLL_REST_MS, waveSpeed } from '../../lib/waveRest'

// Fondo de olas de color en movimiento, dibujado con WebGL.
// Adaptado del componente "Gradient Wave": mismas olas y mismas opciones, pero pensado para una app
// que vive en el celular: suelta la memoria gráfica al salir, va a 30 cuadros por segundo y se
// detiene cuando no se ve o cuando el sistema pide menos movimiento.

interface Deform {
  incline: number
  offsetTop: number
  offsetBottom: number
  noiseFreq: [number, number]
  noiseAmp: number
  noiseSpeed: number
  noiseFlow: number
  noiseSeed: number
}

interface GradientWaveProps {
  /** Colores en hexadecimal: el primero es la base y cada uno de los demás es una capa de olas (mínimo 2) */
  colors?: string[]
  isPlaying?: boolean
  className?: string
  /** Oscurecer la parte de arriba, y con qué fuerza */
  darkenTop?: boolean
  shadowPower?: number
  noiseSpeed?: number
  noiseFrequency?: [number, number]
  deform?: Partial<Deform>
}

const DEFAULT_COLORS = ['#38bdf8', '#ffffff', '#38bdf8', '#ffffff', '#38bdf8', '#ffffff']
const DEFAULT_FREQUENCY: [number, number] = [0.0001, 0.0009]
const DEFAULT_DEFORM: Deform = {
  incline: 0,
  offsetTop: -0.5,
  offsetBottom: -0.5,
  noiseFreq: [3, 4],
  noiseAmp: 320,
  noiseSpeed: 10,
  noiseFlow: 3,
  noiseSeed: 5,
}
const FRAME_MS = 1000 / 30
const TOUCH_EVENTS = ['pointerdown', 'pointermove', 'keydown']

// Ruido simplex 3D (Ashima Arts / Ian McEwan, licencia MIT)
const SIMPLEX = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}`

// uvNorm va de -1 a 1; la posición sale de ahí, sin más datos por punto
const vertexSource = (layers: number) => `
precision highp float;
attribute vec2 uvNorm;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_freq;
uniform vec3 u_base;
uniform vec3 u_layers[${layers}];
uniform vec3 u_tilt;    // incline, offsetTop, offsetBottom
uniform vec2 u_waveFreq;
uniform vec4 u_wave;    // amplitud, rapidez, flujo, semilla
varying vec3 v_color;
${SIMPLEX}
void main() {
  vec2 coord = u_resolution * uvNorm * u_freq;
  float halfW = u_resolution.x / 2.0;
  float incline = halfW * uvNorm.x * u_tilt.x;
  float offset = halfW * u_tilt.x * mix(u_tilt.z, u_tilt.y, uvNorm.y * 0.5 + 0.5);
  float wave = snoise(vec3(
    coord.x * u_waveFreq.x + u_time * u_wave.z,
    coord.y * u_waveFreq.y,
    u_time * u_wave.y + u_wave.w
  )) * u_wave.x;
  wave = max(0.0, wave * (1.0 - uvNorm.y * uvNorm.y));

  v_color = u_base;
  for (int i = 0; i < ${layers}; i++) {
    float n = float(i + 1);
    float k = n / ${(layers + 1).toFixed(1)};
    float amount = smoothstep(0.1, 0.63 + 0.07 * n, snoise(vec3(
      coord.x * (2.0 + k) + u_time * (6.5 + 0.3 * n),
      coord.y * (3.0 + k),
      u_time * (11.0 + 0.3 * n) + 5.0 + 10.0 * n
    )) / 2.0 + 0.5);
    v_color = mix(v_color, u_layers[i], pow(amount, 4.0));
  }
  // La malla mide el doble de alto que la pantalla, para que las olas nunca dejen huecos
  float y = uvNorm.y * u_resolution.y + incline + wave - offset;
  gl_Position = vec4(uvNorm.x, y / (u_resolution.y / 2.0), 0.0, 1.0);
}`

const FRAGMENT = `
precision highp float;
uniform vec2 u_resolution;
uniform vec2 u_shadow;  // activada (0 o 1), fuerza
varying vec3 v_color;
void main() {
  vec3 color = v_color;
  if (u_shadow.x == 1.0) {
    vec2 st = gl_FragCoord.xy / u_resolution;
    color.g -= pow(max(0.0, st.y + sin(-12.0) * st.x), u_shadow.y) * 0.4;
  }
  gl_FragColor = vec4(color, 1.0);
}`

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function compile(gl: WebGLRenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('No se pudo crear el shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader')
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Programa')
  return program
}

type Options = Required<Omit<GradientWaveProps, 'className' | 'isPlaying' | 'deform'>> & { deform: Deform }

// Crea el dibujo sobre un canvas. Devuelve cómo pintar un instante, ajustar el tamaño y soltar la memoria.
function createWave(canvas: HTMLCanvasElement, o: Options) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'low-power' })
  if (!gl) throw new Error('WebGL no está disponible')
  const program = compile(gl, vertexSource(o.colors.length - 1), FRAGMENT)
  gl.useProgram(program)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const time = at('u_time')
  const resolution = at('u_resolution')

  const d = o.deform
  gl.uniform2fv(at('u_freq'), o.noiseFrequency)
  gl.uniform3fv(at('u_base'), rgb(o.colors[0]))
  gl.uniform3fv(at('u_layers'), o.colors.slice(1).flatMap(rgb))
  gl.uniform3f(at('u_tilt'), d.incline, d.offsetTop, d.offsetBottom)
  gl.uniform2fv(at('u_waveFreq'), d.noiseFreq)
  gl.uniform4f(at('u_wave'), d.noiseAmp, d.noiseSpeed, d.noiseFlow, d.noiseSeed)
  gl.uniform2f(at('u_shadow'), o.darkenTop ? 1 : 0, o.shadowPower)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  const uvNorm = gl.getAttribLocation(program, 'uvNorm')
  gl.enableVertexAttribArray(uvNorm)
  gl.vertexAttribPointer(uvNorm, 2, gl.FLOAT, false, 0, 0)
  let indexCount = 0

  return {
    resize(width: number, height: number) {
      canvas.width = width
      canvas.height = height
      gl.viewport(0, 0, width, height)
      gl.uniform2f(resolution, width, height)
      // Malla: suficientes puntos para que las olas se vean suaves (mínimo, para pantallas angostas)
      const cols = Math.max(16, Math.ceil(width * 0.02))
      const rows = Math.max(24, Math.ceil(height * 0.05))
      const points: number[] = []
      const index: number[] = []
      for (let y = 0; y <= rows; y++) {
        for (let x = 0; x <= cols; x++) {
          points.push((x / cols) * 2 - 1, 1 - (y / rows) * 2)
          if (x === cols || y === rows) continue
          const i = y * (cols + 1) + x
          index.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2)
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW)
      indexCount = index.length
    },
    draw(ms: number) {
      gl.uniform1f(time, ms * o.noiseSpeed)
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0)
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

export function GradientWave({
  colors = DEFAULT_COLORS,
  isPlaying = true,
  className = '',
  shadowPower = 8,
  darkenTop = false,
  noiseSpeed = 0.00001,
  noiseFrequency = DEFAULT_FREQUENCY,
  deform,
}: GradientWaveProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const elapsed = useRef(0)
  const playing = useRef(isPlaying)
  const wake = useRef<() => void>(() => {})

  // Como texto: una lista nueva con los mismos valores no reinicia el dibujo
  const options = JSON.stringify({
    colors,
    shadowPower,
    darkenTop,
    noiseSpeed,
    noiseFrequency,
    deform: { ...DEFAULT_DEFORM, ...deform },
  } satisfies Options)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'

    let wave: ReturnType<typeof createWave>
    try {
      wave = createWave(canvas, JSON.parse(options) as Options)
    } catch (error) {
      // Sin WebGL queda el degradado fijo de la página
      console.warn('Fondo de olas no disponible:', error)
      return
    }
    container.appendChild(canvas)

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = 0
    let lastTouch = performance.now()
    let lastScroll = -Infinity
    let scrollTimer = 0
    const canMove = () => playing.current && !calm.matches && !document.hidden
    const tick = (now: number) => {
      frame = 0
      if (!canMove()) return
      const speed = waveSpeed({ sinceTouch: now - lastTouch, sinceScroll: now - lastScroll })
      if (speed === 0) return // quietas: ni siquiera se piden cuadros hasta que haya movimiento
      if (now - last >= FRAME_MS - 2) {
        elapsed.current += Math.min(now - last, 66) * speed
        last = now
        wave.draw(elapsed.current)
      }
      frame = requestAnimationFrame(tick)
    }
    const start = () => {
      if (!frame && canMove()) frame = requestAnimationFrame(tick)
    }
    wake.current = start
    const onTouch = () => {
      lastTouch = performance.now()
      start()
    }
    const onScroll = () => {
      lastTouch = lastScroll = performance.now()
      clearTimeout(scrollTimer)
      scrollTimer = window.setTimeout(start, SCROLL_REST_MS + 20)
    }
    const passive = { capture: true, passive: true }
    for (const type of TOUCH_EVENTS) window.addEventListener(type, onTouch, passive)
    window.addEventListener('scroll', onScroll, passive)

    const observer = new ResizeObserver(() => {
      if (!container.clientWidth || !container.clientHeight) return
      wave.resize(container.clientWidth, container.clientHeight)
      wave.draw(elapsed.current)
    })
    observer.observe(container)
    document.addEventListener('visibilitychange', start)
    calm.addEventListener('change', start)
    start()

    return () => {
      wake.current = () => {}
      cancelAnimationFrame(frame)
      clearTimeout(scrollTimer)
      for (const type of TOUCH_EVENTS) window.removeEventListener(type, onTouch, passive)
      window.removeEventListener('scroll', onScroll, passive)
      observer.disconnect()
      document.removeEventListener('visibilitychange', start)
      calm.removeEventListener('change', start)
      wave.dispose()
      canvas.remove()
    }
  }, [options])

  // Pausar y seguir sin volver a crear el dibujo
  useEffect(() => {
    playing.current = isPlaying
    wake.current()
  }, [isPlaying])

  return <div ref={containerRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} />
}
