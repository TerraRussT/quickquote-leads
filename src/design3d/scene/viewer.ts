/**
 * SUNROOM VIEWER (Babylon.js)
 * ---------------------------
 * One instance per canvas. The setting (house, patio, lawn, sky) is built once;
 * the sunroom is rebuilt from the design whenever its shape changes. Frame
 * colour changes only touch the material, so they are instant.
 *
 *   const v = new SunroomViewer(canvas, { quality: "high" })
 *   v.setRoom(spec); v.setFrameColour("#2B2F33")
 *
 * Camera: left-drag / one finger orbits, right-drag / two fingers pan,
 * wheel / pinch zooms. It can't go behind the house or under the ground.
 */
import {
  ArcRotateCamera,
  ColorCurves,
  Quaternion,
  TransformNode,
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  Engine,
  HDRCubeTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  SSAO2RenderingPipeline,
  Texture,
  Vector3,
} from "@babylonjs/core"
import { ShadowOnlyMaterial } from "@babylonjs/materials/shadowOnly/shadowOnlyMaterial"
import { Batch } from "./geometry"
import { stuccoNormal } from "./surfaces"
import { buildRoom, type RoomInfo, type RoomSpec } from "./sunroom"
import type { WallKey } from "@/design3d/lib/walls"

export type Quality = "high" | "balanced"

const lin = (hex: string) => Color3.FromHexString(hex).toLinearSpace()
// sun over the viewer's shoulder (front left), so the white frames face the light
const SUN_DIR = new Vector3(0.5, -0.68, 0.55).normalize()
const STAGE_BG = new Color4(0.70, 0.80, 0.92, 1)
/** Distance haze: the pale blue the sunny sky has at the horizon */
const HAZE = new Color3(0.80, 0.87, 0.94)
/** Sun strength on the 3D stage: bright, so white frames pop against the blue sky */
const STAGE_SUN = 3.3
const STAGE_EXPOSURE = 1.14

export class SunroomViewer {
  engine: Engine
  scene: Scene
  camera: ArcRotateCamera
  sun: DirectionalLight
  private shadows: ShadowGenerator
  private mats: Record<string, PBRMaterial> = {}
  private room: Mesh[] = []
  private info: RoomInfo | null = null
  private target = new Vector3(0, 1.4, -1.8)
  private lastInput = performance.now()
  private pipe!: DefaultRenderingPipeline
  private fill!: HemisphericLight
  private ssao: SSAO2RenderingPipeline | null = null
  private followTarget = true
  private ro: ResizeObserver
  onReady?: () => void
  /** Frames left to draw in on-demand (headless) mode. */
  pending = 0
  /** When false the scene stops drawing (another screen is showing). */
  active = true
  /** True when shown small (plan screen): frame tighter. */
  inset = false

  constructor(canvas: HTMLCanvasElement, opts: { quality?: Quality } = {}) {
    const quality = opts.quality ?? "high"
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true, alpha: true, premultipliedAlpha: false }, true)
    // Draw at least 1.5x the screen's pixels on "high": on an ordinary laptop screen (1x) that
    // supersamples, which is what keeps thin frame members smooth as the room turns.
    // Retina screens and iPads are already 2x.
    const dpr = quality === "high" ? Math.max(1.5, Math.min(window.devicePixelRatio || 1, 2)) : Math.min(window.devicePixelRatio || 1, 1.5)
    this.engine.setHardwareScalingLevel(1 / dpr)
    // Firefox: shaders compile in the background as everywhere else (tested fine now the sheen and
    // lacquer effects are gone). Add ?slowgl to the address to compile them one at a time instead.
    if (/firefox/i.test(navigator.userAgent) && /[?&]slowgl\b/.test(location.search)) this.engine.getCaps().parallelShaderCompile = undefined
    const t0 = performance.now()

    const scene = (this.scene = new Scene(this.engine))
    scene.clearColor = STAGE_BG

    // ---- camera ----------------------------------------------------------------
    const cam = (this.camera = new ArcRotateCamera("cam", -Math.PI / 2 - 0.55, 1.3, 11.5, this.target.clone(), scene))
    cam.attachControl(canvas, true)
    // free orbit: all the way round, over the top and underneath
    cam.lowerBetaLimit = 0.02
    cam.upperBetaLimit = Math.PI - 0.02
    cam.lowerRadiusLimit = 5.5
    cam.upperRadiusLimit = 22
    cam.wheelDeltaPercentage = 0.012
    cam.pinchDeltaPercentage = 0.004
    cam.panningSensibility = 900
    cam.panningDistanceLimit = 4
    cam.angularSensibilityX = 1800
    cam.angularSensibilityY = 1800
    cam.inertia = 0.9
    cam.panningInertia = 0.85
    cam.minZ = 0.1
    cam.maxZ = 1500
    cam.fov = 0.72 // 3D view; the photo view uses the photo's field of view (setFov)
    canvas.addEventListener("contextmenu", (e) => e.preventDefault())
    for (const ev of ["pointerdown", "wheel", "touchstart"]) canvas.addEventListener(ev, () => (this.lastInput = performance.now()), { passive: true })
    // headless tests render on demand: keep drawing while the pointer moves
    canvas.addEventListener("pointermove", () => (this.pending = Math.max(this.pending, 2)), { passive: true })

    // ---- light -----------------------------------------------------------------
    // two skies light the room: a sunny one for the 3D design, the soft daylight one on the customer's photo
    const env = (this.envSunny = new HDRCubeTexture("/env/sunny.hdr", scene, 256, false, true, false, true))
    this.envPhoto = new HDRCubeTexture("/env/sky.hdr", scene, 256, false, true, false, true)
    scene.environmentTexture = env
    scene.environmentIntensity = 0.5
    // soft haze so the stage floor fades into the background
    scene.fogMode = Scene.FOGMODE_EXP2
    scene.fogDensity = 0.0065
    scene.fogColor = HAZE

    const sun = (this.sun = new DirectionalLight("sun", SUN_DIR.clone(), scene))
    // warm daylight fill, only used on the customer's photo
    const fill = (this.fill = new HemisphericLight("fill", new Vector3(0.2, 1, -0.3), scene))
    fill.diffuse = new Color3(1, 0.95, 0.86)
    fill.groundColor = new Color3(0.42, 0.44, 0.36)
    fill.intensity = 1.1
    fill.setEnabled(false)
    sun.position = sun.direction.scale(-30)
    sun.intensity = STAGE_SUN
    sun.diffuse = new Color3(1, 0.95, 0.86)
    sun.autoCalcShadowZBounds = true

    const sg = (this.shadows = new ShadowGenerator(quality === "high" ? 4096 : 2048, sun))
    sg.usePercentageCloserFiltering = true
    sg.filteringQuality = ShadowGenerator.QUALITY_HIGH
    sg.bias = 0.0012
    sg.normalBias = 0.012
    sg.darkness = 0.18
    sg.transparencyShadow = false

    // ---- look ------------------------------------------------------------------
    const pipe = (this.pipe = new DefaultRenderingPipeline("pipe", true, scene, [cam]))
    // multisampling: as many samples as the device offers on "high" (8 on most), smoothing every edge
    pipe.samples = quality === "high" ? Math.max(4, Math.min(8, this.engine.getCaps().maxMSAASamples || 4)) : 2
    pipe.fxaaEnabled = true
    pipe.imageProcessingEnabled = true
    pipe.imageProcessing.toneMappingEnabled = true
    pipe.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
    pipe.imageProcessing.exposure = STAGE_EXPOSURE
    pipe.imageProcessing.contrast = 1.12
    pipe.imageProcessing.vignetteEnabled = true
    pipe.imageProcessing.vignetteWeight = 1.2
    pipe.imageProcessing.vignetteColor = new Color4(0, 0, 0, 0)
    pipe.bloomEnabled = quality === "high"
    pipe.bloomThreshold = 0.92
    pipe.bloomWeight = 0.12
    pipe.bloomKernel = 48
    const curves = new ColorCurves()
    curves.globalHue = 38
    curves.globalDensity = 22
    curves.globalSaturation = -12
    pipe.imageProcessing.colorCurves = curves
    pipe.imageProcessing.colorCurvesEnabled = false
    // no sharpening: it re-sharpens the stair-steps on thin members and they crawl as the room turns
    pipe.sharpenEnabled = false

    if (quality === "high") {
      const ssao = (this.ssao = new SSAO2RenderingPipeline("ssao", scene, { ssaoRatio: 0.75, blurRatio: 1 }, [cam], false))
      ssao.radius = 0.28
      ssao.totalStrength = 0.9
      ssao.base = 0.12
      ssao.samples = 16
      ssao.maxZ = 60
      ssao.expensiveBlur = true
    }

    this.makeMaterials()
    this.setupPhotoControls(canvas)
    this.buildStage()

    // ---- per frame ---------------------------------------------------------------
    scene.onBeforeRenderObservable.add(() => {
      // a walk-through drives the camera itself
      if (this.tour) return
      // ease the orbit target to the room
      this.centreInArea()
      if (this.followTarget) Vector3.LerpToRef(cam.target, this.target, navigator.webdriver ? 1 : 0.06, cam.target)
      // slow sway when nobody is touching it (looks good over a screen share)
      const idle = performance.now() - this.lastInput
      // from underneath, hide the ground and slabs so the room's floor shows
      if (this.mode === "stage") {
        const below = cam.position.y < -0.05
        for (const m of [...this.patio, ...this.room.filter((r) => r.name === "room-concrete")]) m.isVisible = !below
      }
      if (idle > 8000 && this.mode === "stage") cam.alpha += Math.sin(performance.now() / 5200) * 0.0009
    })

    // Under automated testing (headless, software GL) only render on demand.
    const headless = navigator.webdriver
    // automated screenshot checks reach the viewer to set up camera angles
    if (headless) ((window as unknown as { __viewers?: SunroomViewer[] }).__viewers ??= []).push(this)
    this.engine.runRenderLoop(() => {
      if (!this.active) return
      if (headless && this.pending <= 0) return
      this.pending--
      scene.render()
    })
    this.ro = new ResizeObserver(() => {
      this.engine.resize()
      this.applyFov()
    })
    this.ro.observe(canvas)
    // Show the room once everything is ready, or after a few seconds regardless: anything still
    // loading then appears as soon as it is done, instead of the whole view waiting behind "Loading 3D".
    let shown = false
    const show = () => {
      if (shown) return
      shown = true
      console.info(`3D: shown after ${((performance.now() - t0) / 1000).toFixed(1)} s${scene.isReady() ? "" : " (still loading: " + scene.meshes.filter((m) => !m.isReady(true)).map((m) => m.name).join(", ") + ")"}`)
      this.pending = 3
      this.onReady?.()
    }
    setTimeout(show, 8000)
    scene.executeWhenReady(() => {
      show()
      setTimeout(() => document.body.setAttribute("data-3d-ready", "1"), 50)
    })
  }

  // ==========================================================================
  // MATERIALS
  // ==========================================================================

  private pbr(name: string, o: { albedo?: string; rough?: number; metal?: number; tex?: string; nrm?: string; uv?: number; alpha?: number }) {
    const m = new PBRMaterial(name, this.scene)
    if (o.albedo) m.albedoColor = lin(o.albedo)
    m.roughness = o.rough ?? 0.5
    m.metallic = o.metal ?? 0
    if (o.tex) {
      const t = new Texture(o.tex, this.scene)
      t.uScale = t.vScale = o.uv ?? 1
      t.anisotropicFilteringLevel = 8
      m.albedoTexture = t
      m.albedoColor = o.albedo ? lin(o.albedo) : Color3.White()
    }
    if (o.nrm) {
      const n = new Texture(o.nrm, this.scene)
      n.uScale = n.vScale = o.uv ?? 1
      m.bumpTexture = n
      m.invertNormalMapY = true
    }
    if (o.alpha !== undefined) m.alpha = o.alpha
    m.backFaceCulling = false
    // tames the sparkle of highlights on thin, curved edges (chamfers, handles) as the camera moves
    m.enableSpecularAntiAliasing = true
    this.mats[name] = m
    return m
  }

  private makeMaterials() {
    // Powder-coated aluminium: a satin paint, not bare metal. Smooth (no texture: fine
    // grain sparkles as the camera moves); the profile's chamfers and steps give the detail.
    this.pbr("frame", { albedo: "#F2F2EE", rough: 0.44, metal: 0 })
    // Insulated kneewall and roof panels: embossed (stucco) aluminium skins, a broad soft texture.
    const stucco = stuccoNormal(this.scene)
    const panel = this.pbr("panel", { albedo: "#F2F2EE", rough: 0.55 })
    // its own copy, made fresh (a cloned texture never finished loading in Firefox)
    panel.bumpTexture = stuccoNormal(this.scene)
    panel.bumpTexture.level = 0.18
    ;(panel.bumpTexture as Texture).uScale = (panel.bumpTexture as Texture).vScale = 4
    const roof = this.pbr("roof", { albedo: "#E9E8E3", rough: 0.5 })
    roof.bumpTexture = stucco
    roof.bumpTexture.level = 0.16
    ;(roof.bumpTexture as Texture).uScale = (roof.bumpTexture as Texture).vScale = 3
    // the glazing detail: the black EPDM gasket in each frame member's glazing pocket
    this.pbr("pocket", { albedo: "#3E4247", rough: 0.65 })
    this.pbr("floor", { tex: "/tex/floor_a.png", rough: 0.45, uv: 1 })
    this.pbr("chrome", { albedo: "#D8D8D8", rough: 0.18, metal: 1 })
    this.pbr("fabric", { albedo: "#CFCBC4", rough: 0.95 })
    this.pbr("cushion", { albedo: "#E4E0D9", rough: 0.95 })
    this.pbr("accent", { albedo: "#7FB2BC", rough: 0.9 })
    this.pbr("accent2", { albedo: "#E2C46E", rough: 0.9 })
    this.pbr("wood", { albedo: "#9C7350", rough: 0.5 })
    this.pbr("rug", { albedo: "#EEEBE3", rough: 1 })
    this.pbr("rugEdge", { albedo: "#B9AE9C", rough: 1 })
    // hardware: brushed (anodised) aluminium for door furniture and thresholds
    this.pbr("brushed", { albedo: "#B9BCC0", rough: 0.32, metal: 0.85 })
    this.pbr("ceramic", { albedo: "#F4F4F1", rough: 0.2 })
    this.pbr("pot", { albedo: "#3A3E43", rough: 0.6 })
    this.pbr("leaf", { albedo: "#3D6A33", rough: 0.65 })
    this.pbr("stem", { albedo: "#4A5A30", rough: 0.8 })
    this.pbr("lamp", { albedo: "#2A2A2A", rough: 0.3, metal: 0.7 })
    this.pbr("screen", { albedo: "#0E1012", rough: 0.12, metal: 0.2 })
    this.pbr("tubskirt", { albedo: "#4E4944", rough: 0.75 })
    this.pbr("tubboard", { albedo: "#6B635A", rough: 0.7 })
    this.pbr("acrylic", { albedo: "#EEF1F3", rough: 0.1 })
    this.pbr("pillow", { albedo: "#2B2D30", rough: 0.6 })
    this.pbr("spalight", { albedo: "#FFFFFF", rough: 0.2 }).emissiveColor = lin("#BFF4FF")
    // water: clear enough to see the white seats under it, with the sky reflected on top
    const water = this.pbr("water", { albedo: "#46BACB", rough: 0.02, alpha: 0.5 })
    water.emissiveColor = lin("#0C4A55") // the spa's underwater light
    water.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
    water.useRadianceOverAlpha = true
    water.useSpecularOverAlpha = true
    water.environmentIntensity = 1
    const shade = this.pbr("shade", { albedo: "#F3EFE6", rough: 0.9 })
    shade.emissiveColor = lin("#5A4B33")

    // Low-E glass has a faint green-grey body; most of what you see is the sky reflected,
    // strongest at a glancing angle.
    for (const [name, a] of [["glass", 0.28], ["roofglass", 0.3]] as const) {
      const g = this.pbr(name, { albedo: "#36504F", rough: 0.015, alpha: a })
      g.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
      g.useRadianceOverAlpha = true
      g.useSpecularOverAlpha = true
      g.indexOfRefraction = 1.5
      g.environmentIntensity = 1.8
      g.directIntensity = 1.2
    }

    // setting
    this.pbr("concrete", { tex: "/tex/concrete_a.png", nrm: "/tex/concrete_n.png", rough: 0.85 })
    this.pbr("found", { albedo: "#A9A8A2", rough: 0.9 })
  }

  setFrameColour(hex: string) {
    this.mats.frame.albedoColor = lin(hex)
    this.mats.panel.albedoColor = lin(hex)
    this.pending = 3
  }

  // ==========================================================================
  // SETTING: house wall, patio, lawn
  // ==========================================================================

  private place(b: Batch, name: string, opts: { cast?: boolean; receive?: boolean } = {}) {
    const meshes = b.build(this.scene, name)
    for (const [key, m] of meshes) {
      m.material = this.mats[key] ?? this.mats.frame
      if (opts.receive !== false) m.receiveShadows = true
      if (opts.cast !== false && !key.includes("glass") && key !== "water") this.shadows.addShadowCaster(m)
      if (key.includes("glass") || key === "water") m.alphaIndex = 10
    }
    return [...meshes.values()]
  }

  private patio: Mesh[] = []
  /** (Re)build the patio slab to the measured size. */
  setPatio() {
    for (const m of this.patio) {
      this.shadows.removeShadowCaster(m)
      m.dispose()
    }
    // no slab drawn in 3D: the room sits straight on the lawn (slabs live on the photo and plan)
    this.patio = []
    this.pending = 3
  }

  /**
   * The scenery for the 3D design view: a mown lawn running to the horizon
   * and the real sky (the same HDR that lights the scene, with a tree line),
   * fading together in a soft distance haze. No house. The existing slab sits
   * under the room. On the customer's photo (photo mode) all of this hides and
   * only the room and its shadow remain.
   */
  private stage: Mesh[] = []
  private envSunny!: HDRCubeTexture
  private envPhoto!: HDRCubeTexture
  private catcher!: Mesh
  private buildStage() {
    const s = this.scene
    const grass = this.pbr("grass", { tex: "/tex/grass_a.jpg", nrm: "/tex/grass_n.jpg", rough: 0.92, uv: 172 }) // about 4.4 m a tile
    grass.backFaceCulling = true // seen from underneath, the lawn disappears so the floor shows
    grass.specularIntensity = 0.4
    const lawn = MeshBuilder.CreateGround("lawn", { width: 760, height: 760, subdivisions: 200 }, s)
    // patchy colour across the lawn (greener and yellower drifts), so the texture never reads as a repeat
    const pos = lawn.getVerticesData("position")!
    const cols: number[] = []
    const n2 = (x: number, z: number) => Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.1) * Math.cos(z * 0.13 - Math.sin(x * 0.05) * 1.7)
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], z = pos[i + 2]
      const a = n2(x, z) * 0.6 + n2(x * 2.7 + 13, z * 2.3 - 7) * 0.4 // -1..1
      const b = n2(x * 0.45 - 31, z * 0.5 + 17)
      const k = 0.9 + a * 0.1
      cols.push(k * (1 + b * 0.06), k, k * (1 - b * 0.08), 1)
    }
    lawn.setVerticesData("color", cols)
    lawn.position.y = -0.01
    lawn.material = grass
    lawn.receiveShadows = true
    // sharper copy of the sky for the background (the lighting copy is small and blurred)
    const skyTex = new HDRCubeTexture("/env/sunnybg.hdr", s, 1024, true, false, false, false)
    const sky = s.createDefaultSkybox(skyTex, true, 1400, 0, false)! // false: keep the lighting HDR as the environment
    sky.infiniteDistance = true
    sky.applyFog = false
    sky.isPickable = false
    this.stage = [lawn, sky]

    // photo mode: invisible ground that only shows the room's shadow
    const c = (this.catcher = MeshBuilder.CreateGround("shadow-catcher", { width: 40, height: 40 }, s))
    const so = new ShadowOnlyMaterial("catcher", s)
    so.activeLight = this.sun
    so.shadowColor = new Color3(0.08, 0.07, 0.06)
    so.alpha = 0.38
    c.material = so
    c.receiveShadows = true
    c.position.y = 0.002
    c.setEnabled(false)
    this.setPatio()
  }

  // ==========================================================================
  // MODES: the neutral stage, or on top of the customer's photo
  // ==========================================================================

  mode: "stage" | "photo" = "stage"
  private stageCam = { alpha: 0, beta: 0, radius: 0, target: Vector3.Zero() }
  /** Starting placement on the photo: tuned for the sample house, centred for the rep's own photos. */
  photoStart: "sample" | "centre" = "sample"

  /**
   * ON THE PHOTO the camera stays still and the ROOM moves, like turning an
   * object in your hand. It rotates freely about the centre of the design, in
   * any direction, with no stops:
   *   drag left/right  spin about the screen's upright
   *   drag up/down     tip towards / away from you
   *   arrow keys       small nudges (Shift = finer)
   *   right-drag / two fingers  move;  wheel / pinch  size
   */
  obj = { q: Quaternion.Identity(), x: 0, y: 0, s: 1 }
  private photoRoot!: TransformNode
  private roomNode!: TransformNode
  private photoPlaced = false
  onObjChange?: () => void

  private startObj() {
    const top = this.info?.top ?? 3.2
    const q = Quaternion.RotationAxis(Vector3.Up(), 0.38)
    this.obj =
      this.photoStart === "sample"
        ? // the straight-on sample house: on the slab over the patio slider, turned a little to show its depth
          { q: Quaternion.RotationAxis(Vector3.Up(), 0.18), x: -3.5, y: -1.55 + (top - 3.32) / 2, s: 1.3 }
        : { q, x: 0, y: -2.6 + top / 2, s: 1 } // the rep's own photo: centred, low, ready to place
  }

  /**
   * Field of view of the camera that took the photo: the angle across the
   * photo's full width, in degrees. Phones: 0.5x about 106, 1x about 67,
   * 2x about 37. The photo is shown cropped to fill the box (object-fit: cover),
   * so the 3D camera's angle is worked out from the part of the photo actually
   * on screen. Changing it changes how strong the perspective is; the camera
   * moves in or out so the room stays the same size ("dolly zoom").
   */
  fovDeg = 67
  /** Photo width / height */
  photoAspect = 16 / 9
  private photoVfov() {
    const cv = this.engine.getRenderingCanvas() as HTMLCanvasElement
    const W = cv.clientWidth || 16, H = cv.clientHeight || 9
    const a = this.photoAspect
    const k = Math.max(W / a, H) // photo of size a x 1 scaled to cover W x H
    return 2 * Math.atan(Math.tan((this.fovDeg * Math.PI) / 360) * (H / (a * k)))
  }
  private applyFov() {
    if (this.mode !== "photo") return
    const c = this.camera
    const fovOld = c.fov
    c.fov = this.photoVfov()
    c.radius = (c.radius * Math.tan(fovOld / 2)) / Math.tan(c.fov / 2)
    this.pending = 3
  }
  setFov(deg: number) {
    this.fovDeg = deg
    this.applyFov()
  }
  setPhotoAspect(w: number, h: number) {
    this.photoAspect = w / h
    this.applyFov()
  }

  /** Rotate about the screen's axes (world space), unlimited. */
  rotateBy(spin: number, tip: number) {
    const d = Quaternion.RotationAxis(Vector3.Up(), spin).multiply(Quaternion.RotationAxis(new Vector3(1, 0, 0), tip))
    this.obj.q = this.obj.q.multiply(d).normalize()
    this.applyObj()
  }

  applyObj() {
    const o = this.obj
    o.s = Math.max(0.15, Math.min(5, o.s))
    this.photoRoot.position.set(o.x, o.y, 0)
    this.photoRoot.rotationQuaternion = o.q.clone()
    this.photoRoot.scaling.setAll(o.s)
    this.pending = 3
    this.onObjChange?.()
  }

  private setupPhotoControls(canvas: HTMLCanvasElement) {
    this.photoRoot = new TransformNode("photo-root", this.scene)
    this.roomNode = new TransformNode("room-node", this.scene)
    this.roomNode.parent = this.photoRoot
    this.photoRoot.setEnabled(true)
    const pts = new Map<number, { x: number; y: number; button: number }>()
    let pinch0 = 0
    const worldPerPx = () => (2 * this.camera.radius * Math.tan(this.camera.fov / 2)) / canvas.clientHeight
    canvas.addEventListener("pointerdown", (e) => {
      if (this.mode !== "photo") return
      canvas.setPointerCapture(e.pointerId)
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button })
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y)
      }
    })
    canvas.addEventListener("pointermove", (e) => {
      if (this.mode !== "photo") return
      const p = pts.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      const o = this.obj
      if (pts.size >= 2) {
        // two fingers: move by the midpoint, size by the spread
        const others = [...pts.entries()].filter(([id]) => id !== e.pointerId).map(([, q]) => q)
        const q = others[0]
        o.x += (dx / 2) * worldPerPx()
        o.y -= (dy / 2) * worldPerPx()
        const d = Math.hypot(e.clientX - q.x, e.clientY - q.y)
        if (pinch0 > 0) o.s *= d / pinch0
        pinch0 = d
      } else if (p.button === 2 || e.shiftKey) {
        o.x += dx * worldPerPx()
        o.y -= dy * worldPerPx()
      } else {
        p.x = e.clientX
        p.y = e.clientY
        this.lastInput = performance.now()
        this.rotateBy(-dx * 0.006, -dy * 0.006)
        return
      }
      p.x = e.clientX
      p.y = e.clientY
      this.lastInput = performance.now()
      this.applyObj()
    })
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId)
      if (pts.size < 2) pinch0 = 0
    }
    canvas.addEventListener("pointerup", up)
    canvas.addEventListener("pointercancel", up)
    window.addEventListener("keydown", (e) => {
      if (this.mode !== "photo" || ["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)) return
      const step = e.shiftKey ? 0.01 : 0.05
      const m: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
      if (m[e.key]) {
        e.preventDefault()
        this.rotateBy(...m[e.key])
      }
    })
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (this.mode !== "photo") return
        e.preventDefault()
        this.obj.s *= Math.exp(-e.deltaY * 0.0012)
        this.applyObj()
      },
      { passive: false },
    )
  }

  setMode(mode: "stage" | "photo") {
    if (mode === this.mode) return
    const c = this.camera
    const canvas = this.engine.getRenderingCanvas() as HTMLCanvasElement
    if (this.mode === "stage") this.stageCam = { alpha: c.alpha, beta: c.beta, radius: c.radius, target: c.target.clone() }
    this.mode = mode
    const photo = mode === "photo"
    for (const m of [...this.stage, ...this.patio]) m.setEnabled(!photo)
    this.catcher.setEnabled(photo)
    for (const m of this.room) if (m.name === "room-concrete") m.setEnabled(!photo)
    this.scene.clearColor = photo ? new Color4(0, 0, 0, 0) : STAGE_BG
    this.scene.fogMode = photo ? Scene.FOGMODE_NONE : Scene.FOGMODE_EXP2
    this.pipe.imageProcessing.vignetteEnabled = !photo
    if (this.ssao) this.ssao.totalStrength = photo ? 0.5 : 0.9
    this.followTarget = !photo
    this.parentRoom()
    for (const m of this.hl) m.setEnabled(!photo)
    if (photo) {
      // fixed camera at standing height, looking at the house; the room does the moving
      c.detachControl()
      c.lowerAlphaLimit = c.upperAlphaLimit = c.lowerBetaLimit = c.upperBetaLimit = null
      c.lowerRadiusLimit = c.upperRadiusLimit = null
      c.alpha = -Math.PI / 2
      c.beta = 1.5
      c.fov = this.photoVfov()
      c.radius = (19 * Math.tan(0.36)) / Math.tan(c.fov / 2)
      c.target.set(0, 0, 0)
      c.inertialAlphaOffset = c.inertialBetaOffset = c.inertialRadiusOffset = 0
      if (!this.photoPlaced) {
        this.startObj()
        this.photoPlaced = true
      }
      this.applyObj()
    } else {
      c.fov = 0.72
      c.attachControl(canvas, true)
      c.lowerAlphaLimit = c.upperAlphaLimit = null
      c.lowerBetaLimit = 0.02
      c.upperBetaLimit = Math.PI - 0.02
      c.lowerRadiusLimit = 5.5
      c.upperRadiusLimit = 22
      c.alpha = this.stageCam.alpha || c.alpha
      c.beta = this.stageCam.beta || c.beta
      c.radius = this.stageCam.radius || c.radius
      c.target.copyFrom(this.target)
    }
    // glass on a photo: clearer and neutral, so the photo shows through without a blue cast
    for (const [g, a] of [["glass", 0.32], ["roofglass", 0.34]] as const) {
      this.mats[g].alpha = photo ? a * 0.45 : a
      this.mats[g].albedoColor = lin(photo ? "#7E8A8C" : "#3D5559")
    }
    this.mats.roof.environmentIntensity = photo ? 0.55 : 1
    this.mats.frame.environmentIntensity = photo ? 0.7 : 1
    // daylight on a photo: overcast-style light from above, warm fill, little blue sky in the whites
    this.sun.direction = photo ? new Vector3(-0.25, -1, 0.3).normalize() : SUN_DIR.clone()
    this.sun.position = this.sun.direction.scale(-30)
    this.sun.intensity = photo ? 1.5 : STAGE_SUN
    this.scene.environmentTexture = photo ? this.envPhoto : this.envSunny
    this.scene.environmentIntensity = photo ? 0.3 : 0.5
    this.fill.setEnabled(photo)
    this.pipe.imageProcessing.colorCurvesEnabled = photo
    this.pipe.imageProcessing.exposure = photo ? 1.08 : STAGE_EXPOSURE
    this.pending = 3
  }

  /** On the photo the room hangs off the photo root (pivot = centre of the design); on the stage it stands free. */
  private parentRoom() {
    const photo = this.mode === "photo"
    const P = this.info?.P ?? 3.6
    const top = this.info?.top ?? 3.2
    // pivot = centre of the design (middle of its width, depth and height)
    this.roomNode.position.set(0, -top / 2, P / 2)
    for (const m of this.room) m.parent = photo ? this.roomNode : null
    // the shadow travels with the room's floor
    this.catcher.parent = photo ? this.roomNode : null
    this.catcher.position.set(0, photo ? 0.002 : 0.002, photo ? -P / 2 : 0)
  }

  /** Put the room back to the starting placement on the photo. */
  resetPhotoPlacement(start: "sample" | "centre" = this.photoStart) {
    this.photoStart = start
    this.startObj()
    this.photoPlaced = true
    if (this.mode === "photo") this.applyObj()
  }

  /** The current frame as an image (for the close screen and the render service). */
  snapshot() {
    this.scene.render()
    return (this.engine.getRenderingCanvas() as HTMLCanvasElement).toDataURL("image/png")
  }

  // ==========================================================================
  // ROOM
  // ==========================================================================

  setRoom(spec: RoomSpec) {
    for (const m of this.room) {
      this.shadows.removeShadowCaster(m)
      m.dispose()
    }
    const { batch, info } = buildRoom(spec)
    this.room = this.place(batch, "room")
    for (const m of this.room) if (m.name === "room-concrete") m.setEnabled(this.mode === "stage")
    this.info = info
    this.parentRoom()
    this.drawHighlight()
    this.target = new Vector3(0, Math.min(1.1, info.top * 0.3) - this.lift, -info.P * 0.5)
    if (this.mode === "stage") this.camera.target.copyFrom(this.target)
    this.pending = 3
  }

  // ==========================================================================
  // HIGHLIGHT: the wall being edited (faint) and the selected frame (strong)
  // ==========================================================================

  private hl: Mesh[] = []
  private hlSel: { wall: WallKey; unit: number | null } | null = null
  setHighlight(sel: { wall: WallKey; unit: number | null } | null) {
    this.hlSel = sel
    this.drawHighlight()
  }
  private drawHighlight() {
    for (const m of this.hl) m.dispose()
    this.hl = []
    const sel = this.hlSel
    const w = sel && this.info?.walls.find((x) => x.key === sel.wall)
    if (!sel || !w) return (this.pending = 3)
    if (!this.mats.hlWall) {
      const mk = (name: string, hex: string, a: number) => {
        const m = new PBRMaterial(name, this.scene)
        m.albedoColor = Color3.Black()
        m.emissiveColor = Color3.FromHexString(hex)
        m.alpha = a
        m.backFaceCulling = false
        m.disableLighting = true
        this.mats[name] = m
      }
      mk("hlWall", "#f89b37", 0.16)
      mk("hlUnit", "#f89b37", 0.4)
      mk("hlEdge", "#f89b37", 1)
    }
    const [ax, az] = w.a, [bx, bz] = w.b
    const L = Math.hypot(bx - ax, bz - az)
    const ux = (bx - ax) / L, uz = (bz - az) / L
    const nx = uz, nz = -ux // outward
    const off = 0.075
    const at = (t: number, y: number) => new Vector3(ax + ux * t + nx * off, y, az + uz * t + nz * off)
    const topAt = (t: number) => w.top[0] + ((w.top[1] - w.top[0]) * t) / L - 0.02
    const b = new Batch()
    b.pane("hlWall", [at(0, 0.01), at(L, 0.01), at(L, topAt(L)), at(0, topAt(0))])
    if (sel.unit !== null && sel.unit < w.units.length) {
      const t0 = w.units.slice(0, sel.unit).reduce((a, x) => a + x, 0), t1 = t0 + w.units[sel.unit]
      const p = (t: number, y: number) => at(t, y).add(new Vector3(nx * 0.01, 0, nz * 0.01))
      b.pane("hlUnit", [p(t0, 0.01), p(t1, 0.01), p(t1, topAt(t1)), p(t0, topAt(t0))])
      const n = new Vector3(nx, 0, nz)
      const e = 0.035
      b.bar("hlEdge", p(t0, 0.01), p(t1, 0.01), e, e, n, 0)
      b.bar("hlEdge", p(t0, topAt(t0)), p(t1, topAt(t1)), e, e, n, 0)
      b.bar("hlEdge", p(t0, 0.01), p(t0, topAt(t0)), e, e, n, 0)
      b.bar("hlEdge", p(t1, 0.01), p(t1, topAt(t1)), e, e, n, 0)
    }
    for (const [key, m] of b.build(this.scene, "hl")) {
      m.material = this.mats[key]
      m.alphaIndex = 20
      m.isPickable = false
      if (this.mode === "photo") m.setEnabled(false)
      this.hl.push(m)
    }
    this.pending = 3
  }

  /**
   * The part of the screen the room can be seen in (pixels covered at the top
   * by the top bar and at the bottom by the options panel). The room is kept
   * centred in that gap and zoomed to fit it, so it never hides behind a panel.
   */
  private area = { top: 0, bottom: 0 }
  setVisibleArea(top: number, bottom: number) {
    const was = this.area
    this.area = { top, bottom }
    if (this.mode !== "stage" || this.inset) return
    // zoom so the room fits the new gap (relative to the old one), smoothly
    const h = (this.engine.getRenderingCanvas() as HTMLCanvasElement).clientHeight || 800
    const vOld = Math.max(0.3, (h - was.top - was.bottom) / h)
    const vNew = Math.max(0.3, (h - top - bottom) / h)
    const c = this.camera
    const from = c.radius
    const to = Math.max(c.lowerRadiusLimit ?? 0, Math.min(c.upperRadiusLimit ?? 99, from * Math.pow(vOld / vNew, 0.9)))
    const t0 = performance.now()
    const mode0 = this.mode
    const obs = this.scene.onBeforeRenderObservable.add(() => {
      // a switch to the photo (or back) cancels a camera move still in flight
      if (this.mode !== mode0) return void this.scene.onBeforeRenderObservable.remove(obs)
      const k = navigator.webdriver ? 1 : Math.min(1, (performance.now() - t0) / 450)
      c.radius = from + (to - from) * (1 - Math.pow(1 - k, 3))
      if (k >= 1) this.scene.onBeforeRenderObservable.remove(obs)
    })
    this.pending = 3
  }
  /** Each frame: shift the picture so the orbit target sits in the middle of the visible gap. */
  private centreInArea() {
    const c = this.camera
    if (this.mode !== "stage" || this.inset) {
      c.targetScreenOffset.set(0, 0)
      return
    }
    const h = (this.engine.getRenderingCanvas() as HTMLCanvasElement).clientHeight
    if (!h) return
    const dyPx = (this.area.bottom - this.area.top) / 2 // gap centre above screen centre
    const worldPerPx = (2 * c.radius * Math.tan(c.fov / 2)) / h
    c.targetScreenOffset.set(0, dyPx * worldPerPx)
  }

  /** Raise the room in the frame (metres): kept for older callers, prefer setVisibleArea. */
  lift = 0
  setLift(m: number) {
    this.lift = m
    this.target = new Vector3(0, Math.min(1.1, (this.info?.top ?? 3) * 0.3) - m, -(this.info?.P ?? 3.6) * 0.5)
    this.pending = 3
  }

  /** Turn the camera to look square-ish at one wall. */
  faceWall(key: WallKey) {
    const w = this.info?.walls.find((x) => x.key === key)
    if (!w || this.mode !== "stage") return
    const nx = w.b[1] - w.a[1], nz = -(w.b[0] - w.a[0])
    // ArcRotate: camera sits at target + r(cos α, ·, sin α); face the wall's outward normal, a little off-square
    const a = Math.atan2(nz, nx) + 0.32
    const c = this.camera
    const start = { a: c.alpha, b: c.beta }
    let da = a - start.a
    da = Math.atan2(Math.sin(da), Math.cos(da))
    const t0 = performance.now()
    this.lastInput = t0
    const mode0 = this.mode
    const obs = this.scene.onBeforeRenderObservable.add(() => {
      // a switch to the photo (or back) cancels a camera move still in flight
      if (this.mode !== mode0) return void this.scene.onBeforeRenderObservable.remove(obs)
      const k = navigator.webdriver ? 1 : Math.min(1, (performance.now() - t0) / 900)
      const e = 1 - Math.pow(1 - k, 3)
      c.alpha = start.a + da * e
      c.beta = start.b + (1.38 - start.b) * e
      if (k >= 1) this.scene.onBeforeRenderObservable.remove(obs)
    })
    this.pending = 3
  }

  /** Smoothly frame the whole room from a standard three-quarter view. */
  frame(view: "front" | "left" | "right" = "left") {
    this.lastInput = performance.now()
    this.pending = 3
    const a = { front: -Math.PI / 2, left: -Math.PI / 2 - 0.55, right: -Math.PI / 2 + 0.55 }[view]
    const c = this.camera
    const r = (this.inset ? 6.5 : 9.5) + (this.info ? Math.max(this.info.W, this.info.P) * (this.inset ? 0.95 : 0.85) : 4)
    const start = { a: c.alpha, b: c.beta, r: c.radius }
    const t0 = performance.now()
    const mode0 = this.mode
    const obs = this.scene.onBeforeRenderObservable.add(() => {
      // a switch to the photo (or back) cancels a camera move still in flight
      if (this.mode !== mode0) return void this.scene.onBeforeRenderObservable.remove(obs)
      const k = navigator.webdriver ? 1 : Math.min(1, (performance.now() - t0) / 1200)
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      c.alpha = start.a + (a - start.a) * e
      c.beta = start.b + (1.37 - start.b) * e
      c.radius = start.r + (r - start.r) * e
      if (k >= 1) this.scene.onBeforeRenderObservable.remove(obs)
    })
  }

  // ==========================================================================
  // WALK-THROUGH: a scripted camera path on the stage. From outside, up to the
  // door, through it, then a slow look round the inside and up at the roof.
  // It uses the real model, so everything seen is the actual design.
  // ==========================================================================
  private tour: { stop: (done?: boolean) => void } | null = null
  get touring() {
    return !!this.tour
  }

  /**
   * door: where to walk in (plan x, z in metres) and the wall's outward normal.
   * onProgress gets 0..1; onEnd runs when it finishes or is stopped.
   */
  walkThrough(door: { at: [number, number]; normal: [number, number] } | null, onProgress?: (t: number) => void, onEnd?: () => void) {
    if (this.mode !== "stage" || !this.info) return
    this.tour?.stop()
    const c = this.camera
    const P = this.info.P
    const d = door ?? { at: [0, -P] as [number, number], normal: [0, -1] as [number, number] }
    const [dx, dz] = d.at, [nx, nz] = d.normal
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
    const eye = 1.6
    const inside = v(dx * 0.35 - nx * 0.2, eye, -P * 0.5 + (dz + P * 0.5) * 0.15)
    // looking round: from one side wall, out through the glass, to the other side wall
    // (the house side has no house on the stage, so the turn doesn't dwell there)
    const aIn = Math.atan2(-nx, -nz) // facing into the room, away from the door
    const aOut = aIn + Math.PI
    const aStart = aOut - Math.PI * 0.6, aEnd = aOut + Math.PI * 0.6
    const a0 = aOut
    // keyframes: where the eye is, and what it looks at
    const keys: { pos: Vector3; look: Vector3; s: number }[] = [
      { pos: v(dx + nx * 7 - nz * 3.5, 2.4, dz + nz * 7 + nx * 3.5), look: v(0, 1.2, -P / 2), s: 0 },
      { pos: v(dx + nx * 3.6, eye + 0.05, dz + nz * 3.6), look: v(dx, 1.4, dz), s: 4 },
      { pos: v(dx + nx * 0.35, eye, dz + nz * 0.35), look: v(dx - nx * 2, 1.45, dz - nz * 2), s: 3 },
      { pos: inside, look: inside.add(v(Math.sin(aStart), -0.05, Math.cos(aStart))), s: 3 },
    ]
    // then stand still and look round, ending with a look up at the roof and back out through the glass
    const lookRound = 11, lookUp = 3.5
    const total = keys.reduce((a, k) => a + k.s, 0) + lookRound + lookUp
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

    const saved = { lo: c.lowerRadiusLimit, hi: c.upperRadiusLimit, loB: c.lowerBetaLimit, hiB: c.upperBetaLimit, fov: c.fov }
    c.lowerRadiusLimit = c.upperRadiusLimit = null
    c.lowerBetaLimit = 0.01
    c.upperBetaLimit = Math.PI - 0.01
    c.targetScreenOffset.set(0, 0)
    c.inertialAlphaOffset = c.inertialBetaOffset = c.inertialRadiusOffset = 0
    c.fov = 0.95 // wider, like walking in with a phone camera
    for (const m of this.hl) m.setEnabled(false)
    const t0 = performance.now()
    const set = (pos: Vector3, look: Vector3) => {
      c.target.copyFrom(look)
      c.setPosition(pos)
    }
    const obs = this.scene.onBeforeRenderObservable.add(() => {
      let t = (performance.now() - t0) / 1000
      if (navigator.webdriver) t = (this.tourClock ??= 0)
      onProgress?.(Math.min(1, t / total))
      this.pending = 2
      let acc = 0
      for (let i = 1; i < keys.length; i++) {
        if (t <= acc + keys[i].s) {
          const k = ease((t - acc) / keys[i].s)
          set(Vector3.Lerp(keys[i - 1].pos, keys[i].pos, k), Vector3.Lerp(keys[i - 1].look, keys[i].look, k))
          return
        }
        acc += keys[i].s
      }
      const u = t - acc
      if (u <= lookRound) {
        const a = aStart + ease(u / lookRound) * (aEnd - aStart)
        set(inside, inside.add(v(Math.sin(a), -0.08, Math.cos(a))))
        return
      }
      const w = u - lookRound
      if (w <= lookUp) {
        const k = Math.sin((Math.min(1, w / lookUp)) * Math.PI) // up and back down
        // from the far side wall, swing back to look out through the glass and up at the roof
        const a = aEnd + (a0 - aEnd) * Math.min(1, (w / lookUp) * 2)
        set(inside, inside.add(v(Math.sin(a) * (1 - k * 0.7), -0.08 + k * 1.6, Math.cos(a) * (1 - k * 0.7))))
        return
      }
      stop(true)
    })
    const stop = (done = false) => {
      this.scene.onBeforeRenderObservable.remove(obs)
      this.tour = null
      this.tourClock = undefined
      c.lowerRadiusLimit = saved.lo
      c.upperRadiusLimit = saved.hi
      c.lowerBetaLimit = saved.loB
      c.upperBetaLimit = saved.hiB
      c.fov = saved.fov
      for (const m of this.hl) m.setEnabled(true)
      this.lastInput = performance.now()
      if (done) onProgress?.(1)
      // back out to the usual view
      this.frame("left")
      this.pending = 3
      onEnd?.()
    }
    this.tour = { stop }
    this.lastInput = performance.now()
    this.pending = 3
  }
  /** Tests only: where the walk-through is, in seconds (headless rendering has no real clock). */
  tourClock?: number
  stopWalkThrough() {
    this.tour?.stop()
  }

  /** Turn the camera a little (buttons and the demo menu). */
  nudge(da: number) {
    const c = this.camera
    const target = c.alpha + da
    const start = c.alpha
    const t0 = performance.now()
    this.lastInput = t0
    const mode0 = this.mode
    const obs = this.scene.onBeforeRenderObservable.add(() => {
      // a switch to the photo (or back) cancels a camera move still in flight
      if (this.mode !== mode0) return void this.scene.onBeforeRenderObservable.remove(obs)
      const k = navigator.webdriver ? 1 : Math.min(1, (performance.now() - t0) / 700)
      c.alpha = start + (target - start) * (1 - Math.pow(1 - k, 3))
      if (k >= 1) this.scene.onBeforeRenderObservable.remove(obs)
    })
    this.pending = 3
  }

  setActive(on: boolean) {
    this.active = on
    this.pending = 3
    if (on) this.engine.resize()
  }

  /** Camera presets for the screens. */
  view(name: "hero" | "plan") {
    if (name === "plan") {
      this.frame("right")
    } else this.frame("left")
  }

  dispose() {
    this.ro.disconnect()
    this.engine.dispose()
  }
}
