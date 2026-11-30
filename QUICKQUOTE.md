# QuickQuote Leads: louvered roof designer

The louvered roof designer in the QuickQuote brand (QuickQuote Leads by RPS Software): photo views
of the roof on a real house, live 3D, a plan, prices and an enquiry form.

It is the Equinox visualizer's code with `VITE_BRAND=quickquote`. The `.env` file sets both build
switches, so the hosting needs no settings:

    VITE_EDITION=equinox     the standalone designer
    VITE_BRAND=quickquote    QuickQuote colours, logo, Red Hat Display and dealer-neutral wording

The branding lives in `src/equinox/brand.tsx` (logo, wording) and `src/index.css` (`.theme-quickquote`:
the brand identity's light scheme). Everything else is shared with the Equinox edition.

## Vercel
New project → import this repository → Framework: Vite, build settings left as they are → Deploy.
No environment variables are needed.

## Updating
Claude sends a new bundle; in this folder run `git pull "<path to the bundle>" main` then `git push`.
