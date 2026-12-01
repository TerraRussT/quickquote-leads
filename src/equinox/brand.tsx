/**
 * WHO THE VISUALIZER IS BRANDED FOR. One build, two looks, picked at build time with
 * VITE_BRAND (in .env or the hosting settings):
 *   equinox     Four Seasons' Equinox louvered roofs (charcoal and orange)   [default]
 *   quickquote  QuickQuote Leads by RPS Software, for any dealer (navy, sapphire and sage,
 *               Red Hat Display), from the QuickQuote brand identity of 19 Nov 2026
 * Everything else (photos, 3D, prices, steps) is the same.
 */
import * as React from "react"

export type BrandId = "equinox" | "quickquote"
export const BRAND_ID: BrandId = import.meta.env.VITE_BRAND === "quickquote" ? "quickquote" : "equinox"

type Brand = {
  /** the class on the page that sets the colours and type (src/index.css) */
  theme: string
  /** the roof's name in the quote, the enquiry and the emails */
  product: string
  /** who calls the customer back */
  dealer: string
  /** where the enquiry came from, in the email to the dealer */
  source: string
  /** the browser tab */
  title: string
  /** the name of a saved picture */
  download: string
  /** what an embedded designer tells the page around it when a design is sent */
  message: string
  Logo: () => React.ReactElement
}

/** The QuickQuote pergola: sage rafters, a beam, two front posts and a shorter back post (sage). */
export function QuickQuoteSymbol({ className, onDark = true }: { className?: string; onDark?: boolean }) {
  // on the dark header the beam turns white and the front posts light grey, as the brand asks
  const beam = onDark ? "#FFFFFF" : "#2C4A8A"
  const post = onDark ? "#D0D7E2" : "#112042"
  return (
    <svg viewBox="0 0 64 56" className={className} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${12 + i * 11} 13 L${17 + i * 11} 4 H${23 + i * 11} L${18 + i * 11} 13 Z`} fill="#8FA89A" />
      ))}
      <rect x="6" y="17" width="52" height="7" rx="1.5" fill={beam} />
      <rect x="11" y="28" width="7" height="25" rx="1" fill={post} />
      <rect x="29" y="28" width="6" height="17" rx="1" fill="#8FA89A" />
      <rect x="46" y="28" width="7" height="25" rx="1" fill={post} />
    </svg>
  )
}

/** Picked when the site is built: Vite writes the brand in, and the other brand's object (its name,
 *  wording and theme) is dropped from the code, so a QuickQuote site carries no Equinox text. */
export const BRAND: Brand =
  import.meta.env.VITE_BRAND === "quickquote"
    ? {
        theme: "theme-quickquote",
        product: "Louvered roof",
        dealer: "Your local dealer",
        source: "QuickQuote Leads",
        title: "Design your louvered roof · QuickQuote Leads",
        download: "my-louvered-roof-design.jpg",
        message: "quickquote-designer-sent",
        Logo: () => (
          <span className="flex items-center gap-2" aria-label="QuickQuote Leads">
            <QuickQuoteSymbol className="h-8 w-auto sm:h-9" />
            <span className="text-[1.35rem] leading-none tracking-[-0.01em] whitespace-nowrap sm:text-[1.55rem]" aria-hidden>
              <span className="font-extrabold text-[#8FA89A]">Quick</span>
              <span className="font-medium text-white">Quote</span>
              <span className="ml-1.5 font-medium text-[#8FA89A] max-[380px]:hidden">Leads</span>
            </span>
          </span>
        ),
      }
    : {
        theme: "theme-equinox",
        product: "Equinox louvered roof",
        dealer: "Your local Equinox dealer",
        source: "Equinox website",
        title: "Equinox Design Visualizer",
        download: "my-equinox-design.jpg",
        message: "equinox-designer-sent",
        Logo: () => (
          <span className="leading-none">
            <span className="block text-lg font-bold tracking-[0.18em]">EQUINOX</span>
            <span className="block text-[9px] font-medium tracking-[0.2em] text-white/60">LOUVERED ROOFS</span>
          </span>
        ),
      }

