/**
 * EDITIONS: one codebase. Each Vercel project sets VITE_EDITION:
 *
 *   suite      (default) WebWright and Design & Price on one site, sharing quotes: the demo
 *   webwright  the homeowner's designer for websites, plus the dealer inbox
 *   pricer     Design & Price: the pricer, with the 3D configurator as a feature
 *   equinox    the Equinox louvered roof designer on its own (website visualizer); also at
 *              /equinox in the suite
 *
 * and VITE_3D=off switches the 3D configurator (Design view, Visionary, the live 3D on
 * proposals) off for a customer who buys pricing only. It's on unless set to off.
 *
 * Shared by all: the catalogue and price engine, the quote, proposals, branding, help.
 * Fixed at build time, so a build leaves out code it doesn't use.
 *
 * VITE_PRICE_URL (webwright only, optional): the Design & Price site's address. Enquiries then
 * carry an "Open as a quote" link that opens them there as a ready-made quote.
 */
export type Edition = "suite" | "webwright" | "pricer" | "equinox"

const raw = import.meta.env.VITE_EDITION as string | undefined
export const EDITION: Edition = raw === "webwright" || raw === "pricer" || raw === "equinox" ? raw : "suite"

/** price: the pricer is in this build; design: its 3D configurator feature is switched on */
export const has = { webwright: __HAS_WEBWRIGHT__, price: __HAS_PRICE__, design: __HAS_DESIGN__ }

export const PRODUCT = EDITION === "equinox" ? "Equinox Design Visualizer" : EDITION === "webwright" ? "WebWright" : has.design ? "Design & Price" : "Price"

/** Where a website enquiry opens as a quote: this site in the suite, the Design & Price site for WebWright. */
export const PRICE_URL: string | null = has.price ? null : ((import.meta.env.VITE_PRICE_URL as string | undefined)?.replace(/\/$/, "") ?? null)

/** DEMO TOOLS: delete buttons on the quotes list, for tidying a demo. On unless VITE_DEMO_TOOLS=off;
 *  switch it off on any customer's live site. */
export const DEMO_TOOLS = import.meta.env.VITE_DEMO_TOOLS !== "off"
