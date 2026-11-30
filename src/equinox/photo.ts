/**
 * PHOTO VIEW
 * ----------
 * Shows the Blender renders (Equinox-Render-Package) as the picture, and makes them
 * behave like the live model:
 *
 *   colour    every render comes with light and dark frames and louvers, plus a mask
 *             (red = frame, green = louvers). Each part is recoloured from whichever
 *             render is closer to the colour picked, so light and shade stay real.
 *   louvers   rendered at a few openings (closed, half, open); in between, the two
 *             nearest are cross-faded.
 *   time      midday and dusk are rendered; the slider fades from one to the other.
 *   lights    dusk is rendered with the lights off and on.
 *
 * Only the pictures for the current view are fetched (about 250 KB each at full
 * size), so the first picture shows in about a second. No 3D engine is loaded.
 */

export type PhotoManifest = {
  version: number
  w: number
  h: number
  light_albedo: number
  dark_albedo: number
  times: { day: number; dusk: number }
  sizes: Record<string, [number, number]>
  views: string[]
  /** base name (…-<view>-l<louver>) → which times exist ("day", "dusk") */
  items: Record<string, string[]>
  /** view prefix (…-<view>) → option pictures that exist: add-strip, add-down, add-heaters (light added
   *  at dusk) and layer-screen-front/left/right, layer-fan, layer-heaters, layer-heaters-dusk (overlays) */
  options?: Record<string, string[]>
  /** grey the screen fabric was rendered at (linear), so it can be tinted to any fabric */
  fabric_albedo?: number
}

export type PhotoState = {
  house: string
  mount: string
  size: string
  view: string
  open: number
  hours: number
  /** lights switched on (only matters at dusk) */
  lights: boolean
  frame: string
  louver: string
  strip?: boolean
  down?: boolean
  heaters?: boolean
  fan?: boolean
  /** which screens are down: front, left, right */
  screens?: string[]
  fabric?: string
  drop?: number
}

const ROOT = `${import.meta.env.BASE_URL}renders/`

let manifestPromise: Promise<PhotoManifest | null> | null = null
export function loadManifest() {
  manifestPromise ??= fetch(`${ROOT}manifest.json`)
    .then((r) => (r.ok ? (r.json() as Promise<PhotoManifest>) : null))
    .catch(() => null)
  return manifestPromise
}

/** What the photos cover for this design: the nearest rendered size, or null if none. */
export function coverage(m: PhotoManifest | null, house: string, mount: string, widthFt: number, projFt: number) {
  if (!m) return null
  const keys = Object.keys(m.items)
  const sizes = Object.entries(m.sizes).filter(([id]) => keys.some((k) => k.startsWith(`${house}-${mount}-${id}-`)))
  if (!sizes.length) return null
  const [size, [w, p]] = sizes.sort((a, b) => Math.abs(a[1][0] * a[1][1] - widthFt * projFt) - Math.abs(b[1][0] * b[1][1] - widthFt * projFt))[0]
  const views = m.views.filter((v) => keys.some((k) => k.startsWith(`${house}-${mount}-${size}-${v}-`)))
  return { size, w, p, views }
}

function louversFor(m: PhotoManifest, prefix: string) {
  return Object.keys(m.items)
    .filter((k) => k.startsWith(prefix))
    .map((k) => Number(k.slice(prefix.length)) / 100)
    .sort((a, b) => a - b)
}

/** The renders to blend for a state, with their weights. */
export function duskOf(m: PhotoManifest, hours: number) {
  const t = Math.min(1, Math.max(0, (hours - 16) / (m.times.dusk - 16)))
  return t * t * (3 - 2 * t)
}

/** Draw the screen nearest the camera last, so the shade it casts inside the room also falls
 *  on the far screens seen through it (otherwise their sunlit face shows through, pale). */
const NEAREST: Record<string, string[]> = { eye: ["front", "left", "right"] }
const nearness = (view: string, side: string) => (NEAREST[view] ?? ["right", "left", "front"]).indexOf(side)

/** The option pictures this state needs: lights to add at dusk, and overlays on top. */
export function optionsFor(m: PhotoManifest, s: PhotoState) {
  const prefix = `${s.house}-${s.mount}-${s.size}-${s.view}`
  const have = new Set(m.options?.[prefix] ?? [])
  const d = duskOf(m, s.hours)
  const on = s.lights && d > 0.001
  const adds: { url: string; w: number }[] = []
  if (on && s.strip && have.has("add-strip")) adds.push({ url: `${ROOT}${prefix}-add-strip.webp`, w: d })
  if (on && s.down && have.has("add-down")) adds.push({ url: `${ROOT}${prefix}-add-down.webp`, w: d })
  if (on && s.heaters && have.has("add-heaters")) adds.push({ url: `${ROOT}${prefix}-add-heaters.webp`, w: d })
  const overlays: { url: string; w: number; tint?: string; shade: number }[] = []
  const shade = 1 - 0.72 * d // day overlays dimmed into the dusk light
  if ((s.drop ?? 1) > 0.05)
    for (const side of [...(s.screens ?? [])].sort((a, b) => nearness(s.view, a) - nearness(s.view, b)))
      if (have.has(`layer-screen-${side}`)) overlays.push({ url: `${ROOT}${prefix}-layer-screen-${side}.webp`, w: 1, tint: s.fabric, shade })
  if (s.fan && have.has("layer-fan")) overlays.push({ url: `${ROOT}${prefix}-layer-fan.webp`, w: 1, shade })
  if (s.heaters && have.has("layer-heaters")) {
    const glow = on && have.has("layer-heaters-dusk") ? d : 0
    if (glow < 0.999) overlays.push({ url: `${ROOT}${prefix}-layer-heaters.webp`, w: 1 - glow, shade })
    if (glow > 0.001) overlays.push({ url: `${ROOT}${prefix}-layer-heaters-dusk.webp`, w: glow, shade: 1 })
  }
  return { adds, overlays }
}

export function layersFor(m: PhotoManifest, s: PhotoState) {
  const prefix = `${s.house}-${s.mount}-${s.size}-${s.view}-l`
  const ls = louversFor(m, prefix)
  if (!ls.length) return []
  let a = ls[0], b = ls[0], wb = 0
  for (let i = 0; i < ls.length - 1; i++)
    if (s.open >= ls[i] && s.open <= ls[i + 1]) {
      a = ls[i]
      b = ls[i + 1]
      wb = (s.open - a) / (b - a || 1)
    }
  if (s.open > ls[ls.length - 1]) a = b = ls[ls.length - 1]
  // midday until mid-afternoon, then towards dusk; mornings use midday
  const t = Math.min(1, Math.max(0, (s.hours - 16) / (m.times.dusk - 16)))
  const dusk = t * t * (3 - 2 * t)
  const out: { base: string; time: string; w: number }[] = []
  for (const [lv, wl] of [[a, 1 - wb], [b, wb]] as const) {
    if (wl <= 0.001) continue
    const base = `${prefix}${Math.round(lv * 100)}`
    const have = m.items[base] ?? []
    const night = have.includes("dusk") ? "dusk" : "duskon"
    if (1 - dusk > 0.001) out.push({ base, time: "day", w: wl * (1 - dusk) })
    if (dusk > 0.001 && have.includes(night)) out.push({ base, time: night, w: wl * dusk })
  }
  return out
}

const urls = (base: string, time: string) => ({ light: `${ROOT}${base}-${time}.webp`, dark: `${ROOT}${base}-${time}_dark.webp`, mask: `${ROOT}${base}_mask.png` })

// ---------------------------------------------------------------------------
// WebGL compositor
// ---------------------------------------------------------------------------

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`

const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D L, Dk, Mk, A0, A1, A2;
uniform vec3 addW; // light added from each option picture (only on dusk passes)
uniform vec3 frameC, louvC;
uniform float frameDark, louvDark, lightA, darkA, weight;
uniform vec4 crop; // uv scale and offset for object-fit: cover
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 srgb(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
vec3 part(vec3 lightC, vec3 darkC, float useDark, vec3 target) {
  return useDark > 0.5 ? darkC * (target / darkA) : lightC * (target / lightA);
}
void main() {
  vec2 t = uv * crop.xy + crop.zw;
  vec3 lc = lin(texture(L, t).rgb);
  vec3 dc = lin(texture(Dk, t).rgb);
  vec2 m = texture(Mk, t).rg;
  float rest = clamp(1.0 - m.r - m.g, 0.0, 1.0);
  vec3 c = lc * rest + part(lc, dc, frameDark, frameC) * m.r + part(lc, dc, louvDark, louvC) * m.g;
  c += lin(texture(A0, t).rgb) * addW.x + lin(texture(A1, t).rgb) * addW.y + lin(texture(A2, t).rgb) * addW.z;
  o = vec4(srgb(c) * weight, weight);
}`

// overlays (screens, fan, heaters): straight alpha on top, tinted and dimmed for dusk
const FS_OVER = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D O;
uniform vec3 tint;   // multiplies the layer's colour (linear)
uniform vec3 hwTint; // screens: the cassette and hem (opaque) take the frame colour, not the fabric's
uniform float shade, weight, screen, behind;
uniform int pass;    // 0 = draw the layer, 1 = shade what is behind the screen fabric
uniform vec4 crop;
void main() {
  vec4 c = texture(O, uv * crop.xy + crop.zw);
  // fabric renders at alpha 0.82, the cassette and hem at 1; the faint rest is the screen's shadow
  // (where a chair sits behind the fabric the alpha also reaches 1, but the colour stays fabric grey)
  float hw = screen * smoothstep(0.965, 0.99, c.a) * smoothstep(0.66, 0.72, dot(c.rgb, vec3(0.333)));
  if (pass == 1) {
    // inside a screened room it is in shade, so the photo seen through the mesh is darkened
    float cov = smoothstep(0.3, 0.7, c.a) * (1.0 - hw);
    o = vec4(0.0, 0.0, 0.0, cov * behind * weight);
    return;
  }
  vec3 t = mix(tint, hwTint, hw);
  vec3 rgb = pow(pow(c.rgb, vec3(2.2)) * t * shade, vec3(1.0 / 2.2));
  o = vec4(rgb, c.a * weight);
}`

/** screen fabric: how much a woven mesh reflects against a solid sheet, and how much the
 *  shaded room behind it darkens the photo seen through */
const SCREEN_REFLECT = 0.62
const SCREEN_BEHIND = 0.65

const hexLin = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "")
  return [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }) as [number, number, number]
}
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

export class PhotoCompositor {
  private gl: WebGL2RenderingContext
  private prog: WebGLProgram
  private over: WebGLProgram
  private black: WebGLTexture
  private tex = new Map<string, WebGLTexture | "loading">()
  private m: PhotoManifest
  private last: PhotoState | null = null
  onLoading?: (busy: boolean) => void

  constructor(private canvas: HTMLCanvasElement, manifest: PhotoManifest) {
    this.m = manifest
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: false, preserveDrawingBuffer: true })
    if (!gl) throw new Error("WebGL2 not available")
    this.gl = gl
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader")
      return s
    }
    const program = (fs: string) => {
      const p = gl.createProgram()!
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VS))
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs))
      gl.bindAttribLocation(p, 0, "p")
      gl.linkProgram(p)
      return p
    }
    this.prog = program(FS)
    this.over = program(FS_OVER)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.useProgram(this.prog)
    ;["L", "Dk", "Mk", "A0", "A1", "A2"].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(this.prog, n), i))
    gl.useProgram(this.over)
    gl.uniform1i(gl.getUniformLocation(this.over, "O"), 0)
    // stands in for an option picture that isn't needed
    this.black = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.black)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  }

  private texture(url: string, onReady: () => void): WebGLTexture | null {
    const t = this.tex.get(url)
    if (t && t !== "loading") return t
    if (!t) {
      this.tex.set(url, "loading")
      const img = new Image()
      img.decoding = "async"
      img.onload = () => {
        const gl = this.gl
        const tx = gl.createTexture()!
        gl.bindTexture(gl.TEXTURE_2D, tx)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        this.tex.set(url, tx)
        onReady()
      }
      img.onerror = () => this.tex.delete(url)
      img.src = url
    }
    return null
  }

  /** Fetch the pictures for a state in the background, so moving to it is instant. */
  prefetch(s: PhotoState) {
    const fd = lum(hexLin(s.frame)) < 0.15, ld = lum(hexLin(s.louver)) < 0.15
    for (const l of layersFor(this.m, s)) {
      const u = urls(l.base, l.time)
      if (!fd || !ld) this.texture(u.light, () => {})
      if (fd || ld) this.texture(u.dark, () => {})
      this.texture(u.mask, () => {})
    }
    const o = optionsFor(this.m, s)
    for (const a of [...o.adds, ...o.overlays]) this.texture(a.url, () => {})
  }

  draw(s: PhotoState) {
    this.last = s
    const gl = this.gl
    const cv = this.canvas
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr)
    if (cv.width !== W || cv.height !== H) (cv.width = W), (cv.height = H)
    gl.viewport(0, 0, W, H)
    const layers = layersFor(this.m, s)
    const opts = optionsFor(this.m, s)
    const redraw = () => this.last && this.draw(this.last)
    // only fetch the light or dark render if a part is actually that kind of colour
    const fd = lum(hexLin(s.frame)) < 0.15, ld = lum(hexLin(s.louver)) < 0.15
    const needLight = !fd || !ld, needDark = fd || ld
    const ready = layers.map((l) => {
      const u = urls(l.base, l.time)
      const light = needLight ? this.texture(u.light, redraw) : null
      const dark = needDark ? this.texture(u.dark, redraw) : null
      return [light ?? dark, dark ?? light, this.texture(u.mask, redraw)] as const
    })
    const adds = opts.adds.map((a) => this.texture(a.url, redraw))
    const overs = opts.overlays.map((o) => this.texture(o.url, redraw))
    // wait until everything is in, so a half-loaded picture never flashes
    if (!layers.length || ready.some((r) => r.some((t) => !t)) || adds.some((t) => !t) || overs.some((t) => !t)) {
      this.onLoading?.(true)
      return
    }
    this.onLoading?.(false)
    // cover the box like object-fit: cover
    const ia = this.m.w / this.m.h, ca = W / H
    const sx = ca > ia ? 1 : ca / ia, sy = ca > ia ? ia / ca : 1
    const fr = hexLin(s.frame), lv = hexLin(s.louver)
    gl.useProgram(this.prog)
    const u = (n: string) => gl.getUniformLocation(this.prog, n)
    gl.uniform4f(u("crop"), sx, sy, (1 - sx) / 2, (1 - sy) / 2)
    gl.uniform3f(u("frameC"), ...fr)
    gl.uniform3f(u("louvC"), ...lv)
    gl.uniform1f(u("frameDark"), lum(fr) < 0.15 ? 1 : 0)
    gl.uniform1f(u("louvDark"), lum(lv) < 0.15 ? 1 : 0)
    gl.uniform1f(u("lightA"), this.m.light_albedo)
    gl.uniform1f(u("darkA"), this.m.dark_albedo)
    for (let k = 0; k < 3; k++) {
      gl.activeTexture(gl.TEXTURE3 + k)
      gl.bindTexture(gl.TEXTURE_2D, (adds[k] as WebGLTexture) ?? this.black)
    }
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    layers.forEach((l, i) => {
      ready[i].forEach((t, k) => {
        gl.activeTexture(gl.TEXTURE0 + k)
        gl.bindTexture(gl.TEXTURE_2D, t as WebGLTexture)
      })
      // the option lights only on the dusk pictures (whose weight already carries how dusky it is)
      const on = l.time !== "day" ? 1 : 0
      gl.uniform3f(u("addW"), adds[0] ? on : 0, adds[1] ? on : 0, adds[2] ? on : 0)
      gl.uniform1f(u("weight"), l.w)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    })
    // overlays on top
    if (opts.overlays.length) {
      gl.useProgram(this.over)
      const v = (n: string) => gl.getUniformLocation(this.over, n)
      gl.uniform4f(v("crop"), sx, sy, (1 - sx) / 2, (1 - sy) / 2)
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
      gl.activeTexture(gl.TEXTURE0)
      const fab = this.m.fabric_albedo ?? 0.22
      // the layers were rendered with the light frame, so the screen hardware is tinted from that
      const hw = hexLin(s.frame).map((c) => c / (this.m.light_albedo ?? 0.8))
      opts.overlays.forEach((o, i) => {
        gl.bindTexture(gl.TEXTURE_2D, overs[i] as WebGLTexture)
        const isScreen = !!o.tint
        // a woven mesh reflects less than a solid sheet of the same colour
        const t = isScreen ? hexLin(o.tint!).map((c) => (c / fab) * SCREEN_REFLECT) : [1, 1, 1]
        gl.uniform3f(v("tint"), t[0], t[1], t[2])
        gl.uniform3f(v("hwTint"), hw[0], hw[1], hw[2])
        gl.uniform1f(v("screen"), isScreen ? 1 : 0)
        gl.uniform1f(v("behind"), SCREEN_BEHIND)
        gl.uniform1f(v("shade"), o.shade)
        gl.uniform1f(v("weight"), o.w)
        if (isScreen) {
          gl.uniform1i(v("pass"), 1)
          gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
        }
        gl.uniform1i(v("pass"), 0)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      })
    }
  }

  snapshot() {
    return this.canvas.toDataURL("image/jpeg", 0.88)
  }
}
