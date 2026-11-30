# Four Seasons Design & Price (proof of concept)

One app, two views of every quote, built by RPS Software for Four Seasons:

- **Price view**: the guided six-step pricer, mostly for office staff.
- **Design view**: the 3D configurator (Babylon.js) for reps in the customer's home: walls frame by frame, the plan, the site, furniture, and the room placed on a photo of the house.

Flip between them with the **Price | Design** toggle. Enquiries from **WebWright** (the website configurator) land here as quotes. Every quote ends in one order form: the proposal, which now carries the plan and elevations and the "on your home" picture.
Theme: **Season Keys** · Font: **Geist** · Light and dark mode · iPad, Surface Pro and laptop.

> All products and prices are **placeholders** for demonstration. They are not Four Seasons prices.

---

## For developers

### Stack (matches the Conservatory Components project)

| Area | Choice |
| --- | --- |
| Build | Vite 8 · React 19 · TypeScript |
| Styling | Tailwind CSS v4 with CSS-variable tokens (`src/index.css`) |
| Components | shadcn/ui pattern (`src/components/ui`), Radix primitives, `data-slot` attributes, `cva` variants |
| Icons / toasts | lucide-react · sonner |
| Routing / state | react-router 7 · zustand (saved to the browser's localStorage) |
| Font | Geist Variable via `@fontsource-variable/geist` |

### Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

### Where things live

```
src/
  index.css                 Design tokens: brand, season keys, light + dark, type scale. Re-theme here only.
  data/catalogue.ts         EVERY product, option and price. Screens never hold prices.
  lib/pricing.ts            Pricing engine: pure functions, selections in → breakdown out.
  lib/choices.tsx           Turns a catalogue group into on-screen choices with live price differences.
  store/quote.ts            Quotes, customer details and selections (zustand, persisted).
  components/ui/            shadcn-style building blocks (button, input, field, card, badge, switch…).
  components/pricer/        Pricer-specific parts: header, stepper, price rail, choice group, drawing.
  pages/login-page.tsx      Log in / Request access, with the squeeze-and-swap animation.
  data/users.ts             Who can log in (salted password hashes only, never passwords).
  store/auth.ts             Sign in / sign out, 12-hour session.
  components/require-auth.tsx  Sends signed-out visitors to /login.
  pages/quotes-page.tsx     Home: list of quotes + New quote.
  pages/quote-layout.tsx    Frame for every step: header, stepper, step, price rail.
  pages/steps/*.tsx         One file per step: customer, room, walls, roof, site, review.

  configurator/             The homeowner's website designer (full screen, or embedded):
    configurator.tsx          Layout 2A: picture + one question at a time + pinned price.
    demo-controls.tsx         Floating demo panel (price display, inbox, embed code).
    design.ts                 A web design and how it maps onto pricer selections (same pricing engine).
    hero.tsx                  The picture: photo render if one exists, else the drawn version.
    scene.js                  Drawn, camera-matched sunroom (ported from WebWright).
    settings.ts               Price display: total, monthly, both or hidden.
    send-enquiry.ts, inbox.ts Sends the enquiry; keeps a copy in the demo inbox.
  lib/enquiry-email.ts      Builds and validates the enquiry email and the "open in pricer" link.
  pages/design-page.tsx     /design, the designer full screen (opened by "Design yours").
  pages/configurator-page.tsx  /configurator, the same designer for a dealer's iframe.
  pages/demo-dealer-page.tsx   /demo, a fictional dealer landing page (hero image: public/demo/).
  pages/inbox-page.tsx      /inbox, the demo dealer inbox.
  pages/import-page.tsx     /import, opens an emailed enquiry as a quote.
api/enquiry.ts              Vercel Function that emails the enquiry (Resend).
public/configurator/        House photos and renders/ (photo renders + manifest.json).
```

### Design view (the 3D configurator)

```
src/design3d/               The 3D configurator, loaded only when Design view opens (lazy chunk)
  design-view.tsx             Entry: opens the quote, keeps it saved, Review hands back to Price view
  bridge.ts                   How the two views share one quote (see below)
  sync.ts                     Loads a quote into the 3D stores and saves changes back
  drawing-data.ts             Plan + elevation data for any quote (used by Review and the proposal)
  DesignApp.tsx, screens/     Welcome, 3D studio, Plan, On your home
  scene/                      Babylon viewer + the parametric room builder (shape.ts is pure geometry)
  lib/                        Walls frame by frame, site, furniture, photo perspective
  help/                       The "?" help panel
pages/design-view-page.tsx  /quote/:id/design
components/pricer/view-toggle.tsx  The Price | Design toggle
```

**One quote, two views.** The quote's selections are the source of truth for everything both views understand (style, size, wall system, roof, main door, frame, window, glass, foundation). Design view keeps the rest in `quote.design3d` (designs A and B, frame layouts, site, notes, furniture) and doors on other walls in `quote.extraDoors`, which the pricing engine prices like any door. Each view writes only what it changed, so a 3″ panel roof chosen in the office stays 3″ after a visit, and the rep's ¼″ survey adjustments survive the Price view. The customer's photo is kept per quote in this browser (`fs-photo-<id>`); the small "on your home" picture travels with the quote and the proposal.

### The website designer and enquiries

How it works end to end:

1. A homeowner lands on the dealer's site at `/demo` and clicks **Design yours**, which opens `/design` full screen.
2. They send it. `/api/enquiry` emails the dealer, and a copy always lands in the demo inbox at `/inbox`.
3. The email's **Open in the pricer** button goes to `/import`. After login, the design opens as a new quote at the Review step, with the same price the homeowner saw.

Things to know:

- **Price display** (total, monthly, both or hidden) is set in the demo's floating **Demo controls**. A dealer sets it with `?price=` on the iframe URL.
- **Embed code:**

  ```html
  <iframe src="https://YOUR-SITE/configurator?price=both" title="Sunroom designer" style="width:100%;height:860px;border:0"></iframe>
  ```

  The designer fills the iframe; 860px or taller works best. It tells the host page when a design is sent (`fs-configurator-sent`).
- **Only the visual questions** are asked on the web: style, walls, roof, frame colour and size. Everything else starts on the pricer's recommended default.
- **Renders:** made with `FourSeasons-Render-Package` (see its START HERE). Copy its `renders` folder contents into `public/configurator/renders/`. Each option has a light-frame and a dark-frame picture; the site picks the right one for the colour. Options without a render fall back to the drawn version automatically.
- **Landing page photo:** `public/demo/hero.jpg` is an AI-generated image. Replace it with a Four Seasons photo (with their permission) and change `HERO_IMAGE` in `src/pages/demo-dealer-page.tsx`.
- **Privacy:** the whole enquiry, including the customer's name, email and phone, travels inside the link (after the `#`, so it isn't sent to servers or logs). Fine for a demo. In production, store enquiries server-side, for example in Cornerstone or a CRM, and email only an ID.
- **Monthly prices in the US:** advertising a monthly payment triggers Truth in Lending (Regulation Z) disclosures: term, APR and that it's subject to credit approval. The demo shows an example line. Have the dealer's finance partner approve the wording before going live.

### Common changes

- **Change a price or add an option:** edit `src/data/catalogue.ts`. Each option has a `rate` (`flat`, `perSqFt`, `perWallFt`, `perOpening`). New options appear on screen automatically.
- **Add a whole new option group:** add it to `optionGroups` in the catalogue, then place a `<ChoiceGroup>` for it in the right step file.
- **Re-theme for another manufacturer:** change the `:root` and `.dark` blocks in `src/index.css`. Token names match Conservatory Components (`--brand`, `--brand-accent`, `--brand-soft`…).
- **Add a step:** add it to `src/components/pricer/steps.ts`, create `pages/steps/<name>-step.tsx`, and add a route in `src/App.tsx`.

### UX rules this build follows

See *Four Seasons Pricer: UX Rules for Developers* (in the FourSeasons folder). In short:

1. **Hick's law / choice overload:** one decision at a time, about three answers (`ChoiceGroup`).
2. **One primary action per screen:** it lives in the price rail; everything else is outline, ghost or link.
3. **Touch sizing:** 56px main buttons and inputs (`h-14`), 8pt grid.
4. **Labels above fields:** `Field` component; placeholders are only examples; errors replace hints.
5. **One accent, visible focus:** ink is the only action colour; 2px focus ring on everything.
6. **Season keys are wayfinding only:** each priced section owns one logo colour, used in the stepper and its price line. Never for text or buttons (they fail contrast with white text).
7. **Connectedness:** the stepper is one joined line.
8. **Banner blindness:** price changes appear inline in the rail, never as banners.
9. **Parkinson's law:** ZIP fills city and state; new quotes start on the recommended options.
10. **Feedback in 100ms, done in 300ms:** press, selection and price-change animations.

Note: the Components project uses 44px (`h-11`) controls. This pricer uses 56px (`h-14`) for main actions and inputs, because it is used standing up on an iPad in the customer's home.

### Logins

- Users live in `src/data/users.ts`. To add one, run `npm run hash-password -- "their password"` and paste the output into a new entry.
- Passwords are checked in the browser with PBKDF2-SHA256 (210,000 rounds, random salt). The plain password is never stored.
- **This is a front door, not a lock.** On a static site the check and the user list ship to the browser, so a technical visitor can get past it. Before anyone outside RPS gets the link, turn on Vercel Deployment Protection (below). For production, move sign-in to a server (for example a Vercel Function plus an identity provider) so the check never reaches the browser.
- Change the demo password before the link is shared. Short dictionary-style passwords can be cracked from the hash.

### Not built yet (by design)

No real back end, PDF proposal or real price book. Quotes and the demo inbox are saved in the browser only, so open the email link on the same browser you use for the pricer.

---

## Editions: one codebase, two products

The same code builds each system. Each Vercel project picks with environment variables:

| Setting | System |
|---|---|
| `VITE_EDITION` not set (or `suite`) | WebWright and Design & Price on one site, sharing quotes. The demo. |
| `VITE_EDITION` = `webwright` | WebWright: the homeowner's designer, the dealer demo site and the enquiry inbox |
| `VITE_EDITION` = `pricer` | Design & Price: the pricer, with the 3D configurator as a feature |
| `VITE_3D` = `off` (with `pricer` or `suite`) | The 3D configurator switched off: Design view, Visionary and the live 3D on proposals are left out. Same app, same code. |

Everything is shared: the catalogue and price engine, the quote, proposals, branding
and help. `src/edition.ts` explains the switches; a build leaves out code it doesn't use.

**WebWright to Design & Price on separate sites:** set `VITE_PRICE_URL` and
`PUBLIC_APP_URL` on the WebWright project to the Design & Price address. Enquiry emails
and the inbox then open the design there as a ready-made quote (the link carries the
whole design).

The frozen demo is the `demo` branch (tag `demo-v1`). Fixes to the demo go there only.

## For Russell: getting it live on Vercel

You need three free accounts: **GitHub**, **Vercel** (sign up *with* your GitHub account) and **VS Code** installed. You also need **Node.js** (LTS version) from nodejs.org, and **Git** from git-scm.com, if they're not already installed.

### 1. Open the project in VS Code

1. Open VS Code → **File → Open Folder…** → choose `FourSeasons\four-seasons-pricer`.
2. If it asks "Do you trust the authors?", choose **Yes**.
3. Open the terminal: **Terminal → New Terminal**.
4. Type `npm install` and press Enter. Wait for it to finish (a minute or two).
5. Type `npm run dev` and press Enter. Ctrl-click the `http://localhost:5173` link to see the pricer in your browser. Press `Ctrl + C` in the terminal to stop it.

### 2. Put it on GitHub

1. In VS Code, click the **Source Control** icon on the left (the branching-lines icon).
2. Click **Publish to GitHub** (or **Initialize Repository** first, then **Publish Branch**).
3. Sign in to GitHub when asked. Choose **Private repository**. Name it `four-seasons-pricer`.

### 3. Deploy on Vercel

1. Go to vercel.com and sign in with GitHub.
2. Click **Add New… → Project**, find `four-seasons-pricer`, and click **Import**.
3. Vercel detects **Vite** automatically. Leave the settings as they are and click **Deploy**.
4. After about a minute you get a live link (for example `four-seasons-pricer.vercel.app`).

### 4. Making changes later

If Vercel shows **Deployment Blocked** ("could not match the commit email to a GitHub account"), add the email you commit with (GitHub → Settings → Emails), verify it, then make a new commit. Redeploying the blocked commit will not work, and you do not need Pro.

Edit files in VS Code, then in **Source Control** type a short message (for example "Update roof prices") and click **Commit**, then **Sync Changes**. Vercel redeploys automatically within a minute.

### 5. Lock the site properly (do this before sharing)

The in-app login keeps casual visitors out, but the real lock is Vercel's. In your Vercel project, open **Settings → Deployment Protection**, then:

- **Free, internal use:** choose **Vercel Authentication** with **All Deployments**. Only people with access to your Vercel team can open the site.
- **Watch out:** protection covers the whole site, including `/demo`, `/design` and `/configurator`. That's fine while you present the demo yourself. A real dealer embed needs production left public, with only preview deployments protected (the **Standard Protection** setting).
- **Sharing with Four Seasons:** **Password Protection** puts a site-wide password in front of everything. It needs the Pro plan and costs $20 a month per protected project (checked October 2026).

### 6. Turn on real enquiry emails (optional)

Without this, enquiries still work: they go to the demo inbox, which the pricer header links to.

1. Sign up at **resend.com** (free tier) with the email address that should receive enquiries.
2. **API Keys → Create API Key**, with sending access. Copy it.
3. In Vercel, open **Settings → Environment Variables** and add:
   - `RESEND_API_KEY`: the key.
   - `ENQUIRY_TO`: where enquiries go. Until you verify a domain, Resend only delivers to your own Resend sign-up address.
   - `ENQUIRY_FROM` (optional, after verifying a domain in Resend), for example `Sunroom designer <enquiries@rpssoftware.co.uk>`.
   - `PUBLIC_APP_URL` (optional): the site address used in email links, for example `https://four-seasons-pricer.vercel.app`.
4. Click **Redeploy**. Send a test enquiry from `/demo`. The inbox shows "Also emailed" when the real email has gone.
