# Equinox Design Visualizer

A replacement for the design visualizer on equinoxroof.com, built as an edition of
the Four Seasons Design & Price codebase. It uses the same stack, the same layout 2A
(the picture, one question at a time, the price pinned at the bottom), the same UX
rules and the same Babylon.js look as the sunroom configurator, re-themed in
Equinox charcoal and orange.

**Everything Equinox lives in `src/equinox/`.** The sunroom app is untouched apart from
three things: one exported function (`furnish` in `design3d/scene/sunroom.ts`), two
routes, and the edition switch.

## Run it

```bash
npm install
npm run dev                                    # suite: open http://localhost:5173/equinox
VITE_EDITION=equinox npm run dev               # the visualizer on its own, at any address
VITE_EDITION=equinox npx vite build --outDir dist-equinox   # standalone static site (relative paths)
```

- **Standalone build:** a static site of about 12 MB (most of it the 3D engine), with
  relative paths so it can be hosted in any folder. It only copies `public-equinox/`,
  which holds the sky, grass and concrete textures, and leaves out the sunroom renders.
- **Embedding:** to put it in an iframe, use `/equinox/embed?price=both`, or add `?embed`
  in the standalone build. When a design is sent, the page tells the host with
  `equinox-designer-sent`.

## Photo first, 3D on request

The visualizer opens on **photos**: Blender renders made by `Equinox-Render-Package`, which
sits next to this repo in the Equinox folder. The browser recolours and blends them live
(`src/equinox/photo.ts`):

- **Colour:** each render has light and dark versions of the frame and louvers, plus a mask
  (red = frame, green = louvers). Each part is recoloured from whichever version is closer
  to the colour picked.
- **Louvers:** the renders are at closed, half and open. The slider cross-fades between the
  two nearest.
- **Time of day:** the slider fades from the midday render to the dusk render.
- **Lights:** switching them on uses the dusk render with the lights on.
- **Size:** the photos show the nearest rendered size (small, medium or large). The buyer's
  own size goes on the plan, the spec and the price, and the caption says so.

**Loading:** the first page load is about 0.75 MB (app, about 165 KB gzipped, plus the first
three pictures). The **3D engine (1.6 MB gzipped) only downloads when someone opens the 3D
view**, or when a setting has no photos yet: other houses and freestanding fall back to the
live 3D. Measured time to the first photo: 1.5 s on 4G and 5 s on a slow 1.6 Mbit/s
connection.

**Adding renders:** copy the contents of the package's `renders` folder into
`public-equinox/renders/` and rebuild. `manifest.json` tells the site what exists.

## What it does that the current Equinox visualizer doesn't

| Current visualizer | This one |
|---|---|
| Fixed scenes, one size | Attached or freestanding, with the buyer's own width, projection and height in feet. Bays, posts and beams follow the louver span rule. |
| Colour only | Frame and louvers coloured separately, plus popular pairings |
| Lights on/off | LED perimeter strip and recessed micro lights as priced options, shown at dusk |
| No screens, heaters or fans | Motorized screens with a drop slider and fabric choice, infrared heaters, ceiling fan, sensor and smart control |
| No price, no lead | Live guide price with monthly finance, a price breakdown, and an enquiry form that sends to the dealer inbox |
| | Plan view drawn to scale, and camera presets (front, corner, underneath, above, eye level) |
| AR via QR code | **Not built yet** |

## Where things live

```
src/equinox/
  catalogue.ts        every option, structural rule (bays from louver span) and PLACEHOLDER price
  designer.tsx        layout 2A: stepper, questions, price dock, enquiry, sent panel
  viewport.tsx        the 3D canvas or plan, plus the live controls (louvers, time, lights, screens, camera)
  plan.tsx            plan view drawn to scale, as SVG
  enquiry.ts          builds the enquiry and puts it in the demo dealer inbox
  scene/viewer.ts     the Babylon scene: house, garden, roof, louvers (thin instances), lights, screens, sun
  scene/textures.ts   painted brick, siding and fence boards, drawn in code
src/pages/equinox-page.tsx
public-equinox/       the only static files the standalone build ships
```

## Known limits

- **Prices are placeholders:** all of them, in `catalogue.ts`.
- **Structure is simplified:** the rules are 13 ft maximum louver span and 20 ft maximum
  beam span. Real engineering by snow and wind zone comes from Four Seasons' data.
- **Houses are drawn in code:** two of them, traditional and modern. Their quality is a
  step below Equinox's current scenes. The upgrade path is real house and furniture models
  (GLB) or photo backdrops, as WebWright does.
- **No AR yet:** Babylon has WebXR, so this can follow.
- **Lights are approximated:** a few lamps stand in for every fitting, because there is a
  limit on how many lights the GPU can apply to each surface.

## GitHub and Vercel

This is a standalone repository, `equinox-visualizer` (branch `main`). It grew out of the Four
Seasons pricer and still carries that code (the Equinox build uses its 3D building blocks), but it
has its own history and its own Vercel project.

**Vercel project settings:**
- Framework preset: Vite. Build command and output directory: the defaults (`npm run build`, `dist`).
- Environment variable: `VITE_EDITION` = `equinox` (Production and Preview). Without it the build
  makes the Four Seasons suite instead.
- Production branch: `main`.

**Updating:** Claude sends a new bundle; in this folder run
`git pull "<path to the bundle>" main` then `git push`. Vercel redeploys.
