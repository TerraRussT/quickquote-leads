/**
 * EQUINOX VIEWER (Babylon.js)
 * ---------------------------
 * A louvered roof on a patio, in front of a house, built in code to the buyer's
 * size so every bay, post and louver is where it would really be.
 *
 *   const v = new EquinoxViewer(canvas)
 *   v.setDesign(design)      rebuilds what changed (size, mount, extras); colours are instant
 *   v.setLouvers(0..1)       closed → fully open, live
 *   v.setTime(hours)         moves the sun (6 am to 10 pm); dusk turns the sky down
 *   v.setLights(on)          LED strip and recessed lights, heater glow
 *   v.setScreens(0..1)       motorized screens up → down
 *
 * The scene shares its look with the Four Seasons sunroom viewer (same sky, lawn,
 * PBR materials, soft shadows, ambient occlusion and ACES tone mapping).
 *
 * Coordinates are metres. x runs along the house, y up, z out from the house:
 * the house front is the plane z = 0 and the garden is towards -z, where the
 * camera stands.
 */
import {
  ArcRotateCamera,
  Color3,
  ColorCurves,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  Engine,
  GlowLayer,
  HDRCubeTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Matrix,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Quaternion,
  Scene,
  ShadowGenerator,
  SpotLight,
  SSAO2RenderingPipeline,
  Texture,
  TransformNode,
  Vector3,
  VertexData,
  Constants,
  type BaseTexture,
} from "./bjs"
import { Batch } from "@/design3d/scene/geometry"
import { houseBatch, type Tree } from "./house"
import { furnish } from "@/design3d/scene/sunroom"
import { stuccoNormal } from "@/design3d/scene/surfaces"
import type { Furn } from "@/design3d/lib/furniture"
import { colour, FABRICS, layoutOf, type EqDesign, type HouseId } from "@/equinox/catalogue"

export type Quality = "high" | "balanced"
export type CameraPreset = "front" | "corner" | "under" | "top" | "above" | "eye"

const FT = 0.3048
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
const lin = (hex: string) => Color3.FromHexString(hex).toLinearSpace()
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`

/** Section sizes, metres */
const S = {
  post: 0.178, // 7"
  beamW: 0.152, // 6"
  beamD: 0.29, // 11.5" gutter beam
  bladeW: 0.2, // 8" louver
  bladePitch: 0.19,
  slabTop: 0.12,
  houseW: 17,
  houseD: 9,
}

type BakedPart = { vertices: number; indices: number; position: [number, number]; normal: [number, number]; uv: [number, number]; uv2: [number, number]; index: [number, number] }
type BakedMeta = { version: number; noAO?: string[]; parts: Record<string, BakedPart>; shrubs: [number, number, number, number][]; trees: Tree[]; ground: { x0: number; x1: number; z0: number; z1: number } }
type Baked = { meta: BakedMeta; bin: ArrayBuffer }

/** Cameras of the five photo views: position, view direction (x along the house, y up, z out from it), vertical field of view. */
const PHOTO_CAMERAS: Record<string, { pos: [number, number, number]; fwd: [number, number, number]; vfov: number }> = {
  front: { pos: [0.044, 1.779, -10.132], fwd: [0, 0.073, 1], vfov: 1.021 },
  corner: { pos: [2.842, 1.782, -9.082], fwd: [-0.3024, 0.0672, 0.9508], vfov: 1.172 },
  eye: { pos: [7.028, 1.275, -5.96], fwd: [-0.773, 0.0307, 0.6337], vfov: 0.871 },
  under: { pos: [2.632, 0.47, -5.889], fwd: [-0.3049, 0.3838, 0.8716], vfov: 1.043 },
  above: { pos: [-0.215, 6.14, -12.5], fwd: [-0.0544, -0.307, 0.9502], vfov: 1.037 },
}

export class EquinoxViewer {
  engine: Engine
  scene: Scene
  camera: ArcRotateCamera
  private sun: DirectionalLight
  private moon: HemisphericLight
  private shadows: ShadowGenerator
  private pipe: DefaultRenderingPipeline
  private glow: GlowLayer
  private sky?: Mesh
  private mats: Record<string, PBRMaterial> = {}
  readonly quality: Quality

  private houseMeshes: Mesh[] = []
  private roofMeshes: Mesh[] = []
  private furnMeshes: Mesh[] = []
  private blade: Mesh | null = null
  private bladeSlots: { x: number; y: number; z: number; len: number }[] = []
  private screens: { mesh: Mesh; hem: Mesh; drop: number }[] = []
  private roofLights: (PointLight | SpotLight)[] = []
  private fan: TransformNode | null = null
  private fanBlades: TransformNode | null = null

  private design: EqDesign | null = null
  private lastKey = { house: "", roof: "", furn: "" }
  private open = 0.65
  private hours = 13
  private lightsOn = false
  private drop = 0
  private night = 0
  private target = v3(0, 1.4, -2)
  private lastInput = performance.now()
  private ro: ResizeObserver
  onReady?: () => void

  /** 0..1 while the scene's files arrive */
  onProgress?: (k: number) => void
  readonly lite: boolean

  constructor(canvas: HTMLCanvasElement, opts: { quality?: Quality; lite?: boolean } = {}) {
    const quality = (this.quality = opts.quality ?? "high")
    // quick 3D for slow connections: the house drawn from code (no baked shadow) and a plain sky
    this.lite = !!opts.lite
    this.baked = this.lite
      ? Promise.resolve(null)
      : Promise.all([fetch(asset("house/house.json")), fetch(asset("house/house.bin"))])
          .then(async ([j, b]) => (j.ok && b.ok ? { meta: (await j.json()) as BakedMeta, bin: await b.arrayBuffer() } : null))
          .catch(() => null)
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true }, true)
    const dpr = quality === "high" ? Math.max(1.25, Math.min(window.devicePixelRatio || 1, 2)) : Math.min(window.devicePixelRatio || 1, 1.5)
    this.engine.setHardwareScalingLevel(1 / dpr)
    const scene = (this.scene = new Scene(this.engine))
    scene.clearColor = new Color4(0.7, 0.8, 0.92, 1)

    // ---- camera: orbit in front of the house only ----------------------------
    const cam = (this.camera = new ArcRotateCamera("cam", -Math.PI / 2 - 0.55, 1.36, 16, this.target.clone(), scene))
    cam.attachControl(canvas, true)
    cam.lowerAlphaLimit = -Math.PI + 0.12
    cam.upperAlphaLimit = -0.12
    cam.lowerBetaLimit = 0.08
    cam.upperBetaLimit = 2.05
    cam.lowerRadiusLimit = 1.2
    cam.upperRadiusLimit = 38
    cam.wheelDeltaPercentage = 0.012
    cam.pinchDeltaPercentage = 0.004
    cam.panningSensibility = 700
    cam.panningDistanceLimit = 6
    cam.angularSensibilityX = 1800
    cam.angularSensibilityY = 1800
    cam.inertia = 0.9
    cam.minZ = 0.1
    cam.maxZ = 1500
    cam.fov = 0.78
    canvas.addEventListener("contextmenu", (e) => e.preventDefault())
    for (const ev of ["pointerdown", "wheel", "touchstart"]) canvas.addEventListener(ev, () => (this.lastInput = performance.now()), { passive: true })

    // ---- light ------------------------------------------------------------------
    scene.environmentTexture = new HDRCubeTexture(asset("env/sunny.hdr"), scene, 256, false, true, false, true)
    scene.environmentIntensity = 0.5
    scene.fogMode = Scene.FOGMODE_EXP2
    scene.fogDensity = 0.0055
    scene.fogColor = new Color3(0.8, 0.87, 0.94)

    const sun = (this.sun = new DirectionalLight("sun", v3(0.4, -0.7, 0.55).normalize(), scene))
    sun.intensity = 3.3
    sun.autoCalcShadowZBounds = true
    const moon = (this.moon = new HemisphericLight("moon", v3(0.2, 1, -0.3), scene))
    moon.diffuse = new Color3(0.55, 0.65, 0.95)
    moon.groundColor = new Color3(0.05, 0.06, 0.09)
    moon.intensity = 0

    const sg = (this.shadows = new ShadowGenerator(quality === "high" ? 4096 : 2048, sun))
    sg.usePercentageCloserFiltering = true
    sg.filteringQuality = ShadowGenerator.QUALITY_HIGH
    sg.bias = 0.0011
    sg.normalBias = 0.014
    sg.darkness = 0.12

    // ---- look ---------------------------------------------------------------------
    const pipe = (this.pipe = new DefaultRenderingPipeline("pipe", true, scene, [cam]))
    pipe.samples = quality === "high" ? Math.max(4, Math.min(8, this.engine.getCaps().maxMSAASamples || 4)) : 2
    pipe.fxaaEnabled = true
    pipe.imageProcessingEnabled = true
    pipe.imageProcessing.toneMappingEnabled = true
    pipe.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
    pipe.imageProcessing.exposure = 1.3
    pipe.imageProcessing.contrast = 1.15
    // a photographic grade: a touch less saturated and contrasty than raw CG, like the house photos
    const curves = new ColorCurves()
    curves.globalSaturation = -6
    curves.globalHue = 40
    curves.globalDensity = 12 // a little warmth, like summer afternoon light
    curves.highlightsExposure = -6
    pipe.imageProcessing.colorCurvesEnabled = true
    pipe.imageProcessing.colorCurves = curves
    pipe.imageProcessing.vignetteEnabled = true
    pipe.imageProcessing.vignetteWeight = 1.1
    pipe.imageProcessing.vignetteColor = new Color4(0, 0, 0, 0)
    pipe.bloomEnabled = quality === "high"
    pipe.bloomThreshold = 0.9
    pipe.bloomWeight = 0.1
    pipe.bloomKernel = 48
    if (quality === "high") {
      const ssao = new SSAO2RenderingPipeline("ssao", scene, { ssaoRatio: 0.75, blurRatio: 1 }, [cam], false)
      ssao.radius = 0.3
      ssao.totalStrength = 0.85
      ssao.base = 0.14
      ssao.samples = 16
      ssao.maxZ = 60
      ssao.expensiveBlur = true
    }
    this.glow = new GlowLayer("glow", scene, { mainTextureSamples: 2, blurKernelSize: 48 })
    this.glow.intensity = 0
    // only the light fittings and heaters glow, never a lit window or lamp shade
    this.glow.customEmissiveColorSelector = (mesh, _sub, mat, out) => {
      const k = mesh.name
      const e = (mat as PBRMaterial).emissiveColor
      if (e && (k.endsWith("-led") || k.endsWith("-downlight") || k.endsWith("-heaterGlow"))) out.set(e.r, e.g, e.b, 1)
      else out.set(0, 0, 0, 0)
    }

    this.makeMaterials()
    this.buildStage()
    this.applyTime()

    // ---- per frame ----------------------------------------------------------------
    scene.onBeforeRenderObservable.add(() => {
      Vector3.LerpToRef(cam.target, this.target, navigator.webdriver ? 1 : 0.07, cam.target)
      // never under the lawn: lift the view if a drag would take it there
      if (cam.position.y < 0.35) cam.beta = Math.max(cam.lowerBetaLimit ?? 0, cam.beta - 0.02)
      const idle = performance.now() - this.lastInput
      if (idle > 9000 && !navigator.webdriver) cam.alpha += Math.sin(performance.now() / 5600) * 0.0008
      if (this.fanBlades && this.design?.fan) this.fanBlades.rotation.y += this.lightsOn || this.hours > 11 ? 0.09 : 0.03
    })
    // only draw while the 3D view is on screen: hidden, it would starve the page and slow every click
    this.engine.runRenderLoop(() => this.active && scene.render())
    this.ro = new ResizeObserver(() => this.engine.resize())
    this.ro.observe(canvas)
    let shown = false
    const show = () => {
      if (shown) return
      shown = true
      this.onReady?.()
      document.body.setAttribute("data-3d-ready", "1")
    }
    setTimeout(show, 8000)
    scene.executeWhenReady(show)
    let most = 1
    const tick = setInterval(() => {
      const w = scene.getWaitingItemsCount()
      most = Math.max(most, w)
      this.onProgress?.(shown ? 1 : Math.min(0.95, 1 - w / most))
      if (shown) clearInterval(tick)
    }, 200)
  }

  /** false while another view (photo, plan) is showing */
  active = true

  dispose() {
    this.ro.disconnect()
    this.engine.dispose()
  }

  // ==========================================================================
  // MATERIALS
  // ==========================================================================

  private pbr(name: string, o: { albedo?: string; rough?: number; metal?: number; tex?: string | BaseTexture; nrm?: string | BaseTexture; u?: number; v?: number; alpha?: number }) {
    const m = new PBRMaterial(name, this.scene)
    m.albedoColor = o.albedo ? lin(o.albedo) : Color3.White()
    m.roughness = o.rough ?? 0.5
    m.metallic = o.metal ?? 0
    const tex = (src: string | BaseTexture) => {
      const t = typeof src === "string" ? new Texture(asset(src), this.scene) : src
      if (t instanceof Texture) {
        t.uScale = o.u ?? 1
        t.vScale = o.v ?? o.u ?? 1
        t.anisotropicFilteringLevel = 8
      }
      return t
    }
    if (o.tex) m.albedoTexture = tex(o.tex)
    if (o.nrm) {
      m.bumpTexture = tex(o.nrm)
      m.invertNormalMapY = true
    }
    if (o.alpha !== undefined) {
      m.alpha = o.alpha
      m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
    }
    m.backFaceCulling = false
    m.enableSpecularAntiAliasing = true
    m.maxSimultaneousLights = 12
    this.mats[name] = m
    return m
  }

  private makeMaterials() {
    // powder-coated aluminium: satin paint
    this.pbr("eqframe", { albedo: "#25272A", rough: 0.42 })
    this.pbr("louver", { albedo: "#F1F1ED", rough: 0.4 })
    this.pbr("pivot", { albedo: "#3A3C3F", rough: 0.5 })
    const led = this.pbr("led", { albedo: "#F4F1EA", rough: 0.3 })
    led.emissiveColor = Color3.Black()
    const can = this.pbr("downlight", { albedo: "#E8E4DA", rough: 0.3 })
    can.emissiveColor = Color3.Black()
    this.pbr("heater", { albedo: "#2B2D30", rough: 0.35, metal: 0.4 })
    const hot = this.pbr("heaterGlow", { albedo: "#30302F", rough: 0.5 })
    hot.emissiveColor = Color3.Black()
    this.pbr("cassette", { albedo: "#25272A", rough: 0.45 })
    const fab = this.pbr("fabric-screen", { albedo: "#6B6E70", rough: 0.95, alpha: 0.74 })
    fab.useRadianceOverAlpha = false
    fab.useSpecularOverAlpha = false

    // furniture (names used by the shared furniture builder): an outdoor set, black wicker and teak
    this.pbr("fabric", { albedo: "#2D2E30", rough: 0.85 })
    this.pbr("cushion", { albedo: "#DCD6CB", rough: 0.95 })
    this.pbr("accent", { albedo: "#4E7C7E", rough: 0.9 })
    this.pbr("accent2", { albedo: "#D8B465", rough: 0.9 })
    this.pbr("wood", { albedo: "#A8774B", rough: 0.55 })
    this.pbr("rug", { albedo: "#E8E3D8", rough: 1 })
    this.pbr("rugEdge", { albedo: "#3F4246", rough: 1 })
    this.pbr("ceramic", { albedo: "#F1EFEA", rough: 0.25 })
    this.pbr("pot", { albedo: "#2F3236", rough: 0.6 })
    this.pbr("leaf", { albedo: "#3E6D34", rough: 0.6 })
    this.pbr("stem", { albedo: "#4A5A30", rough: 0.8 })
    this.pbr("lamp", { albedo: "#26282A", rough: 0.35, metal: 0.6 })
    this.pbr("screen", { albedo: "#0E1012", rough: 0.12 })
    const shade = this.pbr("shade", { albedo: "#F3EFE6", rough: 0.9 })
    shade.emissiveColor = lin("#3A3122")
    this.pbr("chrome", { albedo: "#D8D8D8", rough: 0.18, metal: 1 })
    this.pbr("brushed", { albedo: "#B9BCC0", rough: 0.32, metal: 0.85 })

    // setting: scanned textures (Poly Haven, CC0), toned to match the house photos
    // (UVs are in metres, so u = 1 / the texture's real size)
    this.pbr("concrete", { tex: "tex/paving_a.jpg", nrm: "tex/paving_n.jpg", rough: 0.8, u: 1 / 1.7 })
    this.pbr("trim", { albedo: "#F2F1EC", rough: 0.5 })
    this.pbr("winframe", { albedo: "#16181A", rough: 0.35 })
    this.pbr("interior", { albedo: "#3C4246", rough: 0.9 })
    const curtain = this.pbr("curtain", { albedo: "#CFC6B8", rough: 0.95 })
    curtain.emissiveColor = Color3.Black()
    for (const [name, a] of [["winglass", 0.5]] as const) {
      const g = this.pbr(name, { albedo: "#1A242C", rough: 0.03, alpha: a })
      g.useRadianceOverAlpha = true
      g.useSpecularOverAlpha = true
      g.environmentIntensity = 3.6
    }
    this.pbr("shingle", { tex: "tex/shingle_a.jpg", nrm: "tex/shingle_n.jpg", rough: 0.9, u: 1 / 2.2 })
    this.pbr("plinth", { albedo: "#E9E7E1", rough: 0.9 })
    this.pbr("gutter", { albedo: "#F0EFEA", rough: 0.4 })
    this.pbr("coping", { albedo: "#2A2C2F", rough: 0.5 })
    this.pbr("sill", { albedo: "#E6E3DC", rough: 0.75 })
    const brk = this.pbr("brick", { tex: "tex/brick_painted_a.jpg", nrm: "tex/brick_n.jpg", rough: 0.86, u: 1 / 3.1 })
    brk.bumpTexture!.level = 1.25
    const render = this.pbr("render", { albedo: "#C9C9C6", rough: 0.9 })
    render.bumpTexture = stuccoNormal(this.scene)
    render.bumpTexture.level = 0.35
    this.pbr("fence", { tex: "tex/fence_a.jpg", nrm: "tex/fence_n.jpg", rough: 0.85, u: 1 / 2.0 })
    this.pbr("fencecap", { albedo: "#7A4A2E", rough: 0.8 })
    this.pbr("mulch", { tex: "tex/mulch_a.jpg", rough: 1, u: 1 / 1.5 })
    const leafy0 = stuccoNormal(this.scene)
    for (const [k, c] of [["shrub", "#3F6B2E"], ["shrub2", "#4E7D36"]] as const) {
      const m = this.pbr(k, { albedo: c, rough: 0.75 })
      m.bumpTexture = leafy0
      m.bumpTexture.level = 2
    }
    this.pbr("flower", { albedo: "#B44A6A", rough: 0.7 })
    this.pbr("bark", { albedo: "#4A3B2E", rough: 0.9 })
    const leafy = stuccoNormal(this.scene)
    for (const [k, c] of [["canopy", "#365E2C"], ["canopy2", "#4F7A33"]] as const) {
      const m = this.pbr(k, { albedo: c, rough: 0.8 })
      m.bumpTexture = leafy
      m.bumpTexture.level = 1.6
    }
  }

  // ==========================================================================
  // STAGE: lawn and sky (built once)
  // ==========================================================================

  private buildStage() {
    const s = this.scene
    const grass = this.pbr("grass", { tex: "tex/grass_a.jpg", nrm: "tex/grass_n.jpg", rough: 0.92, u: 172 })
    grass.albedoColor = new Color3(1, 1, 0.82)
    grass.backFaceCulling = true
    const lawn = MeshBuilder.CreateGround("lawn", { width: 760, height: 760, subdivisions: 200 }, s)
    const pos = lawn.getVerticesData("position")!
    const cols: number[] = []
    const n2 = (x: number, z: number) => Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.1) * Math.cos(z * 0.13 - Math.sin(x * 0.05) * 1.7)
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], z = pos[i + 2]
      const a = n2(x, z) * 0.6 + n2(x * 2.7 + 13, z * 2.3 - 7) * 0.4
      const b = n2(x * 0.45 - 31, z * 0.5 + 17)
      // mowing stripes, about 0.8 m wide, running out from the house
      const stripe = Math.sin((x / 0.8) * Math.PI) > 0 ? 1.05 : 0.94
      const k = (0.9 + a * 0.1) * (Math.abs(x) < 60 && Math.abs(z) < 60 ? stripe : 1)
      cols.push(k * (1 + b * 0.06), k, k * (1 - b * 0.08), 1)
    }
    lawn.setVerticesData("color", cols)
    lawn.position.y = -0.01
    lawn.material = grass
    lawn.receiveShadows = true
    if (this.lite) return // plain sky (the clear colour follows the time of day)
    const skyTex = new HDRCubeTexture(asset("env/sunnybg.hdr"), s, 1024, true, false, false, false)
    const sky = (this.sky = s.createDefaultSkybox(skyTex, true, 1400, 0, false)!)
    sky.infiniteDistance = true
    sky.applyFog = false
    sky.isPickable = false
  }

  private place(b: Batch, name: string, into: Mesh[], opts: { cast?: boolean } = {}) {
    for (const [key, m] of b.build(this.scene, name)) {
      m.material = this.mats[key] ?? this.mats.eqframe
      m.receiveShadows = true
      const clear = key.includes("glass") || key === "led" || key === "downlight" || key === "heaterGlow"
      if (opts.cast !== false && !clear) this.shadows.addShadowCaster(m)
      if (key.includes("glass")) m.alphaIndex = 10
      into.push(m)
    }
  }

  private clear(list: Mesh[]) {
    for (const m of list) {
      this.shadows.removeShadowCaster(m)
      m.dispose()
    }
    list.length = 0
  }

  // ==========================================================================
  // DESIGN
  // ==========================================================================

  setDesign(d: EqDesign) {
    const prev = this.design
    this.design = d
    const houseKey = d.house
    const roofKey = JSON.stringify([d.mount, d.width, d.projection, d.height, d.lighting, d.screens, d.heaters, d.fan, d.house])
    const furnKey = JSON.stringify([d.mount, d.width, d.projection, d.furniture])
    if (houseKey !== this.lastKey.house) {
      this.lastKey.house = houseKey
      this.buildHouse(d.house)
    }
    if (roofKey !== this.lastKey.roof) {
      this.lastKey.roof = roofKey
      this.buildRoof(d)
    }
    if (furnKey !== this.lastKey.furn) {
      this.lastKey.furn = furnKey
      this.buildFurniture(d)
    }
    this.mats.eqframe.albedoColor = lin(colour(d.frame).hex)
    this.mats.cassette.albedoColor = lin(colour(d.frame).hex)
    this.mats.louver.albedoColor = lin(colour(d.louver).hex)
    this.mats["fabric-screen"].albedoColor = lin(FABRICS.find((f) => f.id === d.fabric)!.hex)
    // frame the new size from the current view's photo camera
    if (!prev || prev.width !== d.width || prev.projection !== d.projection || prev.mount !== d.mount || prev.height !== d.height) this.view(this.preset)
    this.applyLights()
  }

  /** Where the roof starts: on the house wall, or out in the yard. */
  private z0(d: Pick<EqDesign, "mount">) {
    return d.mount === "attached" ? 0 : -FT
  }

  // ---------------------------------------------------------------------------
  // THE ROOF
  // ---------------------------------------------------------------------------

  private buildRoof(d: EqDesign) {
    this.clear(this.roofMeshes)
    this.blade?.dispose()
    for (const l of this.roofLights) l.dispose()
    this.roofLights = []
    for (const s of this.screens) (s.mesh.dispose(), s.hem.dispose())
    this.screens = []
    this.fan?.dispose()
    this.fan = this.fanBlades = null

    const L = layoutOf(d)
    const W = d.width * FT, P = d.projection * FT, H = d.height * FT
    const z0 = this.z0(d), zf = z0 - P
    const top = H + S.beamD
    const b = new Batch()
    const xs = Array.from({ length: L.baysX + 1 }, (_, i) => -W / 2 + (W * i) / L.baysX)
    const zs = Array.from({ length: L.baysZ + 1 }, (_, k) => z0 - (P * k) / L.baysZ) // k = 0 at the house

    // patio: the one in the photos (5.35 x 4.6 m, a little off-centre), grown if the roof needs more
    const px0 = Math.min(-2.6, -W / 2 - 0.35), px1 = Math.max(2.75, W / 2 + 0.35), pz = Math.min(-4.6, zf - 0.6)
    const slab = [v3(px0, S.slabTop, pz), v3(px1, S.slabTop, pz), v3(px1, S.slabTop, 0), v3(px0, S.slabTop, 0)]
    this.patioRect = [px0, px1, pz, 0]
    b.prism("concrete", slab, Vector3.Up(), S.slabTop + 0.02, 1)

    // posts: front line and inner beam lines; the back line too when freestanding
    const postZ = d.mount === "attached" ? zs.slice(1) : zs
    const inset = S.post / 2
    for (const z of postZ)
      for (const x of xs) {
        const px = Math.max(-W / 2 + inset, Math.min(W / 2 - inset, x))
        const pz = Math.min(z0 - inset, Math.max(zf + inset, z))
        b.bar("eqframe", v3(px, S.slabTop, pz), v3(px, H, pz), S.post, S.post, v3(0, 0, -1), 0.008)
        // base trim and the gutter outlet shroud at the foot
        b.bar("eqframe", v3(px, S.slabTop, pz), v3(px, S.slabTop + 0.1, pz), S.post + 0.05, S.post + 0.05, v3(0, 0, -1), 0.01)
      }

    // beams: a gutter beam on every line, both ways
    const beam = (a: Vector3, c: Vector3) => b.bar("eqframe", a, c, S.beamW, S.beamD, Vector3.Up(), 0.006)
    const yB = H + S.beamD / 2
    for (const z of zs) {
      const zz = Math.min(z0 - S.beamW / 2, Math.max(zf + S.beamW / 2, z))
      beam(v3(-W / 2, yB, zz), v3(W / 2, yB, zz))
    }
    for (const x of xs) {
      const xx = Math.max(-W / 2 + S.beamW / 2, Math.min(W / 2 - S.beamW / 2, x))
      b.bar("eqframe", v3(xx, yB, z0), v3(xx, yB, zf), S.beamW, S.beamD, Vector3.Up(), 0.006)
    }
    // attached: wall brackets under the ledger
    if (d.mount === "attached") for (const x of xs) b.bar("eqframe", v3(Math.max(-W / 2 + 0.1, Math.min(W / 2 - 0.1, x)), H - 0.25, -0.03), v3(Math.max(-W / 2 + 0.1, Math.min(W / 2 - 0.1, x)), H, -0.03), 0.12, 0.06, v3(0, 0, -1), 0.004)

    // louver slots: blades run out from the house (along z), side by side across each bay
    this.bladeSlots = []
    const yL = top - 0.1
    for (let i = 0; i < L.baysX; i++)
      for (let k = 0; k < L.baysZ; k++) {
        const x0 = xs[i] + S.beamW / 2 + 0.02, x1 = xs[i + 1] - S.beamW / 2 - 0.02
        const za = zs[k] - S.beamW / 2, zb = zs[k + 1] + S.beamW / 2
        const n = Math.max(1, Math.floor((x1 - x0) / S.bladePitch))
        const pitch = (x1 - x0) / n
        for (let j = 0; j < n; j++) this.bladeSlots.push({ x: x0 + pitch * (j + 0.5), y: yL, z: (za + zb) / 2, len: za - zb - 0.01 })
        // the pivot rails the blades hang from, inside the beams
        for (const z of [za - 0.03, zb + 0.03]) b.bar("pivot", v3(x0, yL - 0.06, z), v3(x1, yL - 0.06, z), 0.03, 0.03, Vector3.Up(), 0.004)
      }

    // lighting fixtures
    const strip = d.lighting === "strip" || d.lighting === "both"
    const recessed = d.lighting === "recessed" || d.lighting === "both"
    const under = H + 0.005
    if (strip) {
      // a continuous LED line along the inside bottom edge of every perimeter beam
      const e = 0.02
      const seg = (a: Vector3, c: Vector3) => b.bar("led", a, c, 0.025, 0.012, Vector3.Up(), 0.004)
      seg(v3(-W / 2 + S.beamW + e, under, zf + S.beamW + e), v3(W / 2 - S.beamW - e, under, zf + S.beamW + e))
      seg(v3(-W / 2 + S.beamW + e, under, z0 - S.beamW - e), v3(W / 2 - S.beamW - e, under, z0 - S.beamW - e))
      seg(v3(-W / 2 + S.beamW + e, under, z0 - S.beamW), v3(-W / 2 + S.beamW + e, under, zf + S.beamW))
      seg(v3(W / 2 - S.beamW - e, under, z0 - S.beamW), v3(W / 2 - S.beamW - e, under, zf + S.beamW))
    }
    // recessed lights: in the underside of each perimeter beam, evenly spaced within each bay
    // so they sit symmetrically between the posts (never against one)
    const downs: Vector3[] = []
    const sides: Vector3[] = [] // the middle light of each side, for the real lamps
    if (recessed) {
      const perW = L.recessedPerBayW, perP = L.recessedPerBayP
      const inset = S.post / 2 + 0.25
      const run = (a: number, c: number, k: number) => Array.from({ length: k }, (_, i) => a + inset + ((c - a - 2 * inset) * (i + 0.5)) / k)
      const xs = Array.from({ length: L.baysX }, (_, i) => run(-W / 2 + (W * i) / L.baysX, -W / 2 + (W * (i + 1)) / L.baysX, perW)).flat()
      const zsd = Array.from({ length: L.baysZ }, (_, k) => run(zf + (P * k) / L.baysZ, zf + (P * (k + 1)) / L.baysZ, perP)).flat()
      const front = zf + S.beamW / 2, back = z0 - S.beamW / 2
      for (const x of xs) downs.push(v3(x, under, front))
      for (const x of xs) downs.push(v3(x, under, back))
      for (const z of zsd) downs.push(v3(-W / 2 + S.beamW / 2, under, z), v3(W / 2 - S.beamW / 2, under, z))
      for (const p of downs) b.lathe("downlight", p.add(v3(0, -0.012, 0)), [[0, 0], [0.04, 0], [0.045, 0.012], [0, 0.012]], 18)
      const mid = (zf + z0) / 2
      sides.push(v3(-W / 4, under, front), v3(W / 4, under, front), v3(-W / 2 + S.beamW / 2, under, mid), v3(W / 2 - S.beamW / 2, under, mid))
    }
    // the real light: a few lamps standing in for the fixtures (the GPU limits how many light a
    // surface). The strip's sit just inside the middle of each beam, so the glow comes from the beams.
    const warm = new Color3(1, 0.78, 0.5)
    if (strip) {
      const y = H - 0.12, inW = W / 2 - S.beamW - 0.25, inZ = S.beamW + 0.25
      const at = [v3(0, y, zf + inZ), v3(0, y, z0 - inZ), v3(-inW, y, (zf + z0) / 2), v3(inW, y, (zf + z0) / 2)]
      for (const p of at) {
        const pl = new PointLight("strip", p, this.scene)
        pl.diffuse = warm
        pl.specular = warm.scale(0.25)
        pl.range = Math.max(W, P) * 0.9
        this.roofLights.push(pl)
      }
    }
    if (recessed)
      for (const p of sides) {
        const sl = new SpotLight("down", p.add(v3(0, -0.05, 0)), v3(0, -1, 0), 1.6, 1.4, this.scene)
        sl.diffuse = warm
        sl.specular = warm.scale(0.3)
        sl.range = 8
        this.roofLights.push(sl)
      }
    for (const l of this.roofLights) l.setEnabled(false)

    // heaters: two infrared bars on the side beams, angled at the table
    if (d.heaters)
      for (const sx of [-1, 1]) {
        const x = sx * (W / 2 - S.beamW - 0.08), z = z0 - P * 0.35
        b.bar("heater", v3(x, H - 0.09, z - 0.45), v3(x, H - 0.09, z + 0.45), 0.13, 0.08, v3(-sx, -1, 0).normalize(), 0.012)
        b.bar("heaterGlow", v3(x - sx * 0.035, H - 0.135, z - 0.4), v3(x - sx * 0.035, H - 0.135, z + 0.4), 0.08, 0.01, v3(-sx, -1, 0).normalize(), 0.003)
        b.bar("heater", v3(x + sx * 0.05, H - 0.05, z), v3(x + sx * 0.08, H, z), 0.04, 0.04, v3(0, 0, -1), 0.005)
      }

    // screens: a cassette under each open run, fabric that drops between the posts
    for (const run of L.screenRuns) {
      const segments: [Vector3, Vector3][] = []
      if (run.side === "front" || run.side === "back") {
        const z = run.side === "front" ? zf + S.beamW / 2 : z0 - S.beamW / 2
        for (let i = 0; i < L.baysX; i++) segments.push([v3(xs[i] + S.post / 2, 0, z), v3(xs[i + 1] - S.post / 2, 0, z)])
      } else {
        const x = run.side === "left" ? -W / 2 + S.beamW / 2 : W / 2 - S.beamW / 2
        for (let k = 0; k < L.baysZ; k++) {
          const za = d.mount === "attached" && k === 0 ? z0 - 0.05 : zs[k] - S.post / 2
          segments.push([v3(x, 0, za), v3(x, 0, zs[k + 1] + S.post / 2)])
        }
      }
      for (const [a, c] of segments) {
        const cas = H - 0.07
        b.bar("cassette", v3(a.x, cas, a.z), v3(c.x, cas, c.z), 0.13, 0.13, v3(0, 0, -1), 0.02)
        const len = Vector3.Distance(a, c)
        const mid = a.add(c).scale(0.5)
        const plane = MeshBuilder.CreatePlane("screen-fabric", { width: len, height: 1, sideOrientation: Mesh.DOUBLESIDE }, this.scene)
        plane.position.y = -0.5
        plane.bakeCurrentTransformIntoVertices()
        plane.position = v3(mid.x, cas - 0.07, mid.z)
        plane.rotation.y = Math.abs(a.x - c.x) > 0.01 ? 0 : Math.PI / 2
        plane.material = this.mats["fabric-screen"]
        plane.receiveShadows = true
        this.shadows.addShadowCaster(plane)
        const hem = MeshBuilder.CreateBox("screen-hem", { width: len, height: 0.04, depth: 0.04 }, this.scene)
        hem.position = plane.position.clone()
        hem.rotation.y = plane.rotation.y
        hem.material = this.mats.cassette
        hem.receiveShadows = true
        this.shadows.addShadowCaster(hem)
        this.screens.push({ mesh: plane, hem, drop: cas - 0.07 - S.slabTop - 0.01 })
      }
    }

    this.place(b, "roof", this.roofMeshes)
    this.addPatioAO()

    // ceiling fan from the middle of the roof
    if (d.fan) {
      const root = (this.fan = new TransformNode("fan", this.scene))
      root.position = v3(0, top - 0.12, z0 - P / 2)
      const fb = new Batch()
      fb.bar("lamp", v3(0, 0, 0), v3(0, -0.55, 0), 0.03, 0.03, v3(0, 0, -1), 0.01)
      fb.lathe("lamp", v3(0, -0.75, 0), [[0, 0], [0.12, 0.02], [0.15, 0.1], [0.1, 0.2], [0, 0.2]], 24)
      for (const [, mesh] of fb.build(this.scene, "fan-body")) ((mesh.material = this.mats.lamp), (mesh.parent = root), this.roofMeshes.push(mesh))
      const blades = (this.fanBlades = new TransformNode("fan-blades", this.scene))
      blades.parent = root
      blades.position.y = -0.66
      const bb = new Batch()
      for (let k = 0; k < 5; k++) {
        const t = (k / 5) * Math.PI * 2
        bb.bar("wood", v3(Math.cos(t) * 0.14, 0, Math.sin(t) * 0.14), v3(Math.cos(t) * 0.72, 0.02, Math.sin(t) * 0.72), 0.13, 0.012, v3(0, 1, 0), 0.004)
      }
      for (const [, mesh] of bb.build(this.scene, "fan-blades")) {
        mesh.material = this.mats.wood
        mesh.parent = blades
        this.shadows.addShadowCaster(mesh)
        this.roofMeshes.push(mesh)
      }
    }

    this.buildBlades()
    this.applyScreens()
    this.applyLights()
  }

  /** One blade mesh, drawn many times (thin instances) so turning them all costs nothing. */
  private buildBlades() {
    // a slim aerofoil: 8" wide, rounded nose and tail, fuller at the middle
    const prof: [number, number][] = []
    const N = 18
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2
      const x = Math.cos(t) * (S.bladeW / 2)
      const fat = 0.017 * Math.pow(Math.abs(Math.sin(t)), 0.7) * (1 - 0.25 * Math.cos(t))
      prof.push([x, Math.sign(Math.sin(t)) * fat])
    }
    const pos: number[] = [], nrm: number[] = [], idx: number[] = [], uv: number[] = []
    // sides
    for (let i = 0; i <= N; i++) {
      const [x, y] = prof[i % N]
      const [xp, yp] = prof[(i - 1 + N) % N], [xn, yn] = prof[(i + 1) % N]
      let nx = yn - yp, ny = -(xn - xp)
      const l = Math.hypot(nx, ny) || 1
      nx /= l
      ny /= l
      for (const z of [-0.5, 0.5]) {
        pos.push(x, y, z)
        nrm.push(nx, ny, 0)
        uv.push(i / N, z + 0.5)
      }
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    // end caps
    for (const z of [-0.5, 0.5]) {
      const c = pos.length / 3
      pos.push(0, 0, z)
      nrm.push(0, 0, z * 2)
      uv.push(0.5, 0.5)
      for (let i = 0; i < N; i++) {
        pos.push(prof[i][0], prof[i][1], z)
        nrm.push(0, 0, z * 2)
        uv.push(0, 0)
      }
      for (let i = 0; i < N; i++) idx.push(c, c + 1 + i, c + 1 + ((i + 1) % N))
    }
    const m = (this.blade = new Mesh("louvers", this.scene))
    const vd = new VertexData()
    vd.positions = pos
    vd.normals = nrm
    vd.indices = idx
    vd.uvs = uv
    vd.applyToMesh(m, true)
    m.material = this.mats.louver
    m.receiveShadows = true
    this.shadows.addShadowCaster(m)
    m.thinInstanceSetBuffer("matrix", new Float32Array(this.bladeSlots.length * 16), 16, false)
    m.alwaysSelectAsActiveMesh = true
    this.applyLouvers()
  }

  private applyLouvers() {
    const m = this.blade
    if (!m || !this.bladeSlots.length) return
    // closed: flat and overlapping (a slight tilt sheds rain); open: stood on edge
    const ang = 0.05 + this.open * (Math.PI / 2 - 0.05)
    const q = Quaternion.RotationAxis(v3(0, 0, 1), ang)
    const buf = new Float32Array(this.bladeSlots.length * 16)
    const mat = new Matrix()
    this.bladeSlots.forEach((s, i) => {
      Matrix.ComposeToRef(v3(1, 1, s.len), q, v3(s.x, s.y, s.z), mat)
      mat.copyToArray(buf, i * 16)
    })
    m.thinInstanceSetBuffer("matrix", buf, 16, false)
    m.thinInstanceRefreshBoundingInfo(false)
  }

  setLouvers(open: number) {
    this.open = Math.max(0, Math.min(1, open))
    this.applyLouvers()
  }

  setScreens(drop: number) {
    this.drop = Math.max(0, Math.min(1, drop))
    this.applyScreens()
  }
  private applyScreens() {
    for (const s of this.screens) {
      const h = Math.max(0.02, this.drop * s.drop)
      s.mesh.scaling.y = h
      s.mesh.isVisible = this.drop > 0.01
      s.hem.position.y = s.mesh.position.y - h
    }
  }

  // ---------------------------------------------------------------------------
  // FURNITURE
  // ---------------------------------------------------------------------------

  private buildFurniture(d: EqDesign) {
    this.clear(this.furnMeshes)
    const W = d.width * FT, P = d.projection * FT
    const z0 = this.z0(d), zc = z0 - P / 2
    const items: Furn[] = []
    const add = (kind: Furn["kind"], x: number, z: number, rot = 0) => items.push({ id: `e${items.length}`, kind, x, z, rot })
    if (d.furniture === "dining") {
      add("dining", 0, zc)
      if (W > 4.6) {
        add("plant", -W / 2 + 0.55, z0 - P + 0.5)
        add("plant", W / 2 - 0.55, z0 - P + 0.5)
      }
    } else if (d.furniture === "lounge") {
      add("rugL", 0, zc)
      add("sofa", 0, Math.min(zc + 1.05, z0 - 0.6))
      add("coffee", 0, zc - 0.05)
      if (W > 4) {
        add("armchair", -1.45, zc - 0.35, 90 + 25)
        add("armchair", 1.45, zc - 0.35, -90 - 25)
      }
      if (W > 4.6) add("plant", W / 2 - 0.55, z0 - P + 0.5)
    }
    // planting either side of the patio, against the house
    const b = new Batch()
    furnish(b, items)
    this.place(b, "furn", this.furnMeshes)
    for (const m of this.furnMeshes) m.position.y = S.slabTop - 0.05
  }

  // ---------------------------------------------------------------------------
  // THE HOUSE
  // ---------------------------------------------------------------------------

  /**
   * The house in the photos (white painted-brick colonial), measured off them with the patio
   * doors (3.6 m wide) as the scale. Its back wall is z = 0 with the doors centred on x = 0, as in
   * the photo renders, so the roof sits where it does in the photos. The house runs further to the
   * left of the doors (9 m) than to the right (3.55 m).
   */
  private buildHouse(_id: HouseId) {
    this.clear(this.houseMeshes)
    const gen = ++this.houseGen
    // the baked house (soft shadow baked in Blender, see scripts/bake_house.py); the house drawn
    // from code if it can't be fetched
    this.baked.then((data) => {
      if (gen !== this.houseGen) return
      if (data) return this.placeBaked(data)
      const { b, shrubs, trees } = houseBatch()
      this.shrubs = shrubs
      this.trees = trees
      this.place(b, "house", this.houseMeshes)
      this.buildFoliage()
    })
  }

  private houseGen = 0
  private baked!: Promise<Baked | null>
  private bakedMats: Record<string, PBRMaterial> = {}
  private groundAO: { mat: PBRMaterial; ext: BakedMeta["ground"] } | null = null
  private patioAO: Mesh | null = null

  private placeBaked({ meta, bin }: Baked) {
    const s = this.scene
    const ao = new Texture(asset("house/house_ao.jpg"), s)
    ao.gammaSpace = false
    ao.coordinatesIndex = 1
    for (const [key, part] of Object.entries(meta.parts)) {
      const f = (r: [number, number]) => new Float32Array(bin, r[0], r[1])
      const vd = new VertexData()
      vd.positions = f(part.position)
      vd.normals = f(part.normal)
      vd.uvs = f(part.uv)
      vd.uvs2 = f(part.uv2)
      vd.indices = new Uint32Array(bin, part.index[0], part.index[1])
      const m = new Mesh(`house-${key}`, s)
      vd.applyToMesh(m)
      let mat = meta.noAO?.includes(key) ? this.mats[key] : this.bakedMats[key]
      if (!mat) {
        mat = this.bakedMats[key] = (this.mats[key] ?? this.mats.eqframe).clone(`${key}-baked`)
        mat.ambientTexture = ao
        mat.ambientTextureStrength = 0.9
        mat.ambientTextureImpactOnAnalyticalLights = 0.3
      }
      m.material = mat
      m.receiveShadows = true
      if (!key.includes("glass")) this.shadows.addShadowCaster(m)
      else m.alphaIndex = 10
      this.houseMeshes.push(m)
    }
    this.shrubs = meta.shrubs
    this.trees = meta.trees
    this.buildFoliage()
    // the house's soft shadow on the lawn: a plane multiplied over it
    const g = meta.ground
    const tex = new Texture(asset("house/ground_ao.jpg"), s)
    tex.gammaSpace = false
    const mat = new PBRMaterial("groundAO", s)
    mat.unlit = true
    mat.albedoTexture = tex
    mat.alphaMode = Constants.ALPHA_MULTIPLY
    mat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
    mat.disableDepthWrite = true
    this.groundAO = { mat, ext: g }
    this.houseMeshes.push(this.aoPlane("lawnAO", g.x0, g.x1, g.z0, g.z1, 0.004))
    this.addPatioAO()
  }

  /** A flat piece of the ground soft-shadow, from x0..x1, z0..z1, at height y. */
  private aoPlane(name: string, x0: number, x1: number, z0: number, z1: number, y: number) {
    const { mat, ext } = this.groundAO!
    const u = (x: number) => (x - ext.x0) / (ext.x1 - ext.x0), v = (z: number) => (z - ext.z0) / (ext.z1 - ext.z0)
    const vd = new VertexData()
    vd.positions = [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1]
    vd.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]
    vd.uvs = [u(x0), v(z0), u(x1), v(z0), u(x1), v(z1), u(x0), v(z1)]
    vd.indices = [0, 2, 1, 0, 3, 2]
    const m = new Mesh(name, this.scene)
    vd.applyToMesh(m)
    m.material = mat
    m.applyFog = false
    m.isPickable = false
    return m
  }

  /** The same soft shadow on top of the patio (which changes with the roof size). */
  private addPatioAO() {
    this.patioAO?.dispose()
    this.patioAO = null
    if (!this.groundAO || !this.patioRect) return
    const [x0, x1, z0, z1] = this.patioRect
    this.patioAO = this.aoPlane("patioAO", x0, x1, z0, z1, S.slabTop + 0.004)
  }
  private patioRect: [number, number, number, number] | null = null

  private trees: Tree[] = []
  private shrubs: [number, number, number, number][] = []
  private foliage: Mesh | null = null

  /** Tree canopies from a few hundred leaf-cluster cards (one draw call). */
  private buildFoliage() {
    this.foliage?.dispose()
    const card = MeshBuilder.CreatePlane("foliage", { size: 1.6, sideOrientation: Mesh.DOUBLESIDE }, this.scene)
    const m = new PBRMaterial("foliageMat", this.scene)
    const t = new Texture(asset("tex/foliage.png"), this.scene)
    t.hasAlpha = true
    m.albedoTexture = t
    m.useAlphaFromAlbedoTexture = true
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST
    m.alphaCutOff = 0.45
    m.roughness = 0.8
    m.backFaceCulling = false
    m.twoSidedLighting = true
    m.albedoColor = new Color3(1.1, 1.2, 0.95)
    card.material = m
    let s2 = 11
    const rr = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647
    const mats: Matrix[] = []
    for (const [tx, tz, h] of this.trees) {
      const cy = h * 0.68, rx = h * 0.32, ry = h * 0.3
      for (let k = 0; k < 160; k++) {
        const u = rr() * Math.PI * 2, v = Math.acos(2 * rr() - 1), rad = Math.cbrt(rr())
        const p = v3(tx + Math.cos(u) * Math.sin(v) * rx * rad, cy + Math.cos(v) * ry * rad, tz + Math.sin(u) * Math.sin(v) * rx * rad)
        const q = Quaternion.FromEulerAngles(rr() * Math.PI, rr() * Math.PI * 2, rr() * Math.PI)
        const sc = 0.8 + rr() * 0.9
        mats.push(Matrix.Compose(v3(sc, sc, sc), q, p))
      }
    }
    // clipped box: small leaf cards all over a dark core
    for (const [x, y, z, r] of this.shrubs) {
      for (let k = 0; k < 46; k++) {
        const u = rr() * Math.PI * 2, v = Math.acos(2 * rr() - 1)
        const n = v3(Math.cos(u) * Math.sin(v), Math.cos(v) * 0.9, Math.sin(u) * Math.sin(v))
        if (n.y < -0.5) continue
        const p = v3(x, y, z).add(n.scale(r * 0.9))
        const q = Quaternion.FromEulerAngles(rr() * Math.PI, rr() * Math.PI * 2, rr() * Math.PI)
        const sc = r * (0.42 + rr() * 0.2)
        mats.push(Matrix.Compose(v3(sc, sc, sc), q, p))
      }
    }
    const buf = new Float32Array(mats.length * 16)
    mats.forEach((M, i) => M.copyToArray(buf, i * 16))
    card.thinInstanceSetBuffer("matrix", buf, 16)
    card.receiveShadows = true
    this.shadows.addShadowCaster(card)
    this.foliage = card
  }

  // ==========================================================================
  // TIME OF DAY AND LIGHTS
  // ==========================================================================

  /** 6 (sunrise) to 22. The sun crosses from the left of the garden to the right. */
  setTime(hours: number) {
    this.hours = hours
    this.applyTime()
    this.applyLights()
  }

  private applyTime() {
    const t = (this.hours - 6.2) / (20.2 - 6.2) // 0 sunrise, 1 sunset
    const elev = Math.sin(Math.PI * Math.max(-0.2, Math.min(1.2, t))) * (62 * Math.PI) / 180
    const az = (-1 + 2 * Math.max(0, Math.min(1, t))) * (100 * Math.PI) / 180
    const e = Math.max(elev, (3 * Math.PI) / 180)
    // the sun's position: in front of the house (over the viewer's shoulder) at midday
    const sunPos = v3(Math.sin(az) * Math.cos(e), Math.sin(e), -Math.cos(az) * Math.cos(e))
    this.sun.direction = sunPos.scale(-1)
    this.sun.position = sunPos.scale(40)
    const day = smooth(-0.04, 0.22, Math.sin(elev))
    const sky = smooth(-0.25, 0.35, Math.sin(elev))
    const low = 1 - smooth(0.05, 0.45, Math.sin(elev))
    this.sun.intensity = 3.3 * day
    this.sun.diffuse = Color3.Lerp(new Color3(1, 0.95, 0.86), new Color3(1, 0.62, 0.34), low)
    this.scene.environmentIntensity = 0.06 + 0.46 * sky
    this.moon.intensity = 0.22 * (1 - sky)
    const sm = this.sky?.material as PBRMaterial | undefined
    if (sm?.reflectionTexture) sm.reflectionTexture.level = 0.04 + 0.96 * sky
    const haze = Color3.Lerp(new Color3(0.04, 0.05, 0.09), new Color3(0.8, 0.87, 0.94), sky)
    const dusk = new Color3(0.86, 0.6, 0.45)
    this.scene.fogColor = Color3.Lerp(haze, dusk, low * sky * 0.6)
    this.scene.clearColor = Color4.FromColor3(this.scene.fogColor, 1)
    this.pipe.imageProcessing.exposure = 1.3 + (1 - sky) * 0.25
    this.shadows.darkness = 0.12 + (1 - day) * 0.5
    this.night = 1 - sky
  }

  setLights(on: boolean) {
    this.lightsOn = on
    this.applyLights()
  }

  private applyLights() {
    const d = this.design
    const has = !!d && d.lighting !== "none"
    const on = this.lightsOn
    const night = this.night
    const k = on ? 0.35 + 0.65 * night : 0
    const warm = new Color3(1, 0.8, 0.55)
    this.mats.led.emissiveColor = has && on ? warm.scale(3.2) : Color3.Black()
    this.mats.downlight.emissiveColor = has && on ? warm.scale(2.6) : Color3.Black()
    this.mats.heaterGlow.emissiveColor = d?.heaters && on ? new Color3(1, 0.32, 0.08).scale(1.6) : Color3.Black()
    this.mats.curtain.emissiveColor = new Color3(0.55, 0.42, 0.25).scale(night * 0.22)
    this.mats.shade.emissiveColor = lin("#3A3122").scale(0.3 + night * 3)
    for (const l of this.roofLights) {
      l.setEnabled(has && on)
      l.intensity = (l instanceof SpotLight ? 70 : 18) * k
    }
    this.glow.intensity = has && on ? 0.55 + night * 0.5 : d?.heaters && on ? 0.5 : night * 0.25
  }

  // ==========================================================================
  // CAMERA
  // ==========================================================================

  /**
   * The five views use the cameras solved from the house photos (render/photos.json, converted
   * to these axes), so switching between Photo and 3D keeps the same picture. Bigger roofs pull
   * the camera back along the same line.
   */
  private preset: CameraPreset = "corner"

  view(p: CameraPreset) {
    this.preset = p
    const c = this.camera
    const d = this.design
    const P = (d?.projection ?? 13) * FT, W = (d?.width ?? 14) * FT, H = (d?.height ?? 9) * FT
    this.lastInput = performance.now()
    const key = p === "top" ? "above" : p
    const cam = PHOTO_CAMERAS[key]
    const pos = v3(...cam.pos), fwd = v3(...cam.fwd).normalize()
    // aim at the point on the photo's line of sight nearest the middle of the roof
    const mid = v3(0, Math.min(1.8, H * 0.6), this.z0(d ?? { mount: "attached" }) - P / 2)
    const t = pos.add(fwd.scale(Math.max(1.5, Vector3.Dot(mid.subtract(pos), fwd))))
    const grow = Math.max(1, (W / (14 * FT)) ** 0.85, (P / (13 * FT)) ** 0.85)
    const o = pos.subtract(t).scale(grow)
    const r = o.length()
    c.alpha = Math.atan2(o.z, o.x)
    c.beta = Math.acos(Math.max(-1, Math.min(1, o.y / r)))
    c.radius = r
    c.fov = cam.vfov
    this.target = t
    if (navigator.webdriver) c.target.copyFrom(t)
  }

  /** A PNG of the current view, for the enquiry. */
  snapshot(): string {
    return (this.engine.getRenderingCanvas() as HTMLCanvasElement).toDataURL("image/jpeg", 0.85)
  }
}
