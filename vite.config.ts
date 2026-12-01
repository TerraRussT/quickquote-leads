import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

// the build's switches come from the hosting settings or, failing that, the .env file
const env = { ...loadEnv(process.env.NODE_ENV === "production" ? "production" : "development", process.cwd(), "VITE_"), ...process.env }

// which packages this build carries (see src/edition.ts); fixed at build time so code a
// package doesn't use (the 3D engine in a Price-only build, say) is left out altogether
const edition = ["webwright", "pricer", "equinox"].includes(env.VITE_EDITION ?? "") ? env.VITE_EDITION! : "suite"
// the visualizer's branding (src/equinox/brand.tsx)
const quickquote = env.VITE_BRAND === "quickquote"
const QQ_ICON = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='%23112042'/><g transform='translate(0 6)'><path d='M12 13 L17 4 H23 L18 13Z M23 13 L28 4 H34 L29 13Z M34 13 L39 4 H45 L40 13Z M45 13 L50 4 H56 L51 13Z' fill='%238FA89A'/><rect x='6' y='17' width='52' height='7' rx='1.5' fill='%232C4A8A'/><rect x='11' y='28' width='7' height='25' rx='1' fill='%23D0D7E2'/><rect x='29' y='28' width='6' height='17' rx='1' fill='%238FA89A'/><rect x='46' y='28' width='7' height='25' rx='1' fill='%23D0D7E2'/></g></svg>`
const pricer = edition === "suite" || edition === "pricer"
const threeD = pricer && env.VITE_3D !== "off" // the 3D configurator: a feature of the pricer, on unless switched off

const equinox = edition === "equinox"

export default defineConfig({
  // the Equinox visualizer stands alone: relative paths (it can be hosted in any folder) and
  // only the few files it needs (public-equinox), not the sunroom renders
  base: equinox ? "./" : "/",
  publicDir: equinox ? "public-equinox" : "public",
  // the standalone visualizer opens on the photos: the 3D engine is its own file, fetched only
  // when someone opens the live 3D (and kept as one file, not hundreds of shader chunks)
  build: equinox
    ? { rolldownOptions: { output: { codeSplitting: { groups: [{ name: "app", test: /preload-helper|commonjsHelpers|[\\/]src[\\/](equinox[\\/](?!scene)|lib|components)/, priority: 20 }, { name: "babylon", priority: 10, test: /[\\/]node_modules[\\/]@babylonjs[\\/]|[\\/]src[\\/](equinox[\\/]scene|design3d)[\\/]/ }] } } }, chunkSizeWarningLimit: 9000 }
    : undefined,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "equinox-title",
      transformIndexHtml: (html) =>
        !equinox
          ? html
          : quickquote
            ? html
                .replace(/<title>.*<\/title>/, "<title>Design your louvered roof · QuickQuote Leads</title>")
                .replace("#FAFAF8", "#1F3566")
                .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${QQ_ICON}" />`)
            : html.replace(/<title>.*<\/title>/, "<title>Equinox Design Visualizer</title>").replace("#FAFAF8", "#2F3134"),
    },
  ],
  define: {
    __HAS_WEBWRIGHT__: JSON.stringify(edition === "suite" || edition === "webwright"),
    __IS_EQUINOX__: JSON.stringify(equinox),
    __HAS_PRICE__: JSON.stringify(pricer),
    __HAS_DESIGN__: JSON.stringify(threeD),
  },
  resolve: {
    alias: {
      // the chosen brand's colours and type (src/themes); only that one is in the build
      "@brand-theme": path.resolve(import.meta.dirname, `./src/themes/${quickquote ? "quickquote" : "equinox"}.css`),
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
})
