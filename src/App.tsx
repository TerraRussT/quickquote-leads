import { BrowserRouter, Navigate, Route, Routes } from "react-router"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { RequireAuth } from "@/components/require-auth"
import { LoginPage } from "@/pages/login-page"
import { ConfiguratorPage } from "@/pages/configurator-page"
import { DemoDealerPage } from "@/pages/demo-dealer-page"
import { DesignPage } from "@/pages/design-page"
import { ProposalPage } from "@/pages/proposal-page"
import { ProposalTemplatePage } from "@/pages/proposal-template-page"
import { SendProposalPage } from "@/pages/send-proposal-page"
import { InboxPage } from "@/pages/inbox-page"
import { ImportPage } from "@/pages/import-page"
import { QuotesPage } from "@/pages/quotes-page"
import { QuoteLayout } from "@/pages/quote-layout"
import { CustomerStep } from "@/pages/steps/customer-step"
import { RoomStep } from "@/pages/steps/room-step"
import { WallsStep } from "@/pages/steps/walls-step"
import { RoofStep } from "@/pages/steps/roof-step"
import { SiteStep } from "@/pages/steps/site-step"
import { ReviewStep } from "@/pages/steps/review-step"
import { DesignViewPage } from "@/pages/design-view-page"
import { EDITION } from "@/edition"
import * as React from "react"

// the Equinox visualizer (and its 3D engine) only loads when it's opened
const EquinoxPage = React.lazy(() => import("@/pages/designer-page"))

/**
 * Routes
 *   /login                 sign in (public)
 *   /demo                  pretend dealer website; "Design yours" opens /design (public)
 *   /design                the designer, full screen (public)
 *   /p/:token              a customer proposal: 3D model, terms, sign (public)
 *   /proposal-template     dealer sets up the proposal
 *   /quote/:id/proposal    preview and send a proposal, watch its status
 *   /equinox               the Equinox louvered roof visualizer (public); /equinox/embed for an iframe
 *   /configurator          the embeddable website configurator (public, used in an iframe)
 *   /inbox                 dealer's demo inbox of website enquiries
 *   /import#e=...          opens a website enquiry as a quote
 *   /                      quote list
 *   /quote/:id/:step       Price view: one step of a quote (customer, room, walls, roof, site, review)
 *   /quote/:id/design      Design view: the same quote in the 3D configurator (loads Babylon.js on demand)
 */
export function App() {
  // Equinox edition: the louvered roof visualizer on its own, at any address
  if (__IS_EQUINOX__)
    return (
      <React.Suspense fallback={null}>
        <EquinoxPage />
      </React.Suspense>
    )
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          {__HAS_PRICE__ && <Route path="/p/:token" element={<ProposalPage />} />}
          {/* Equinox louvered roof visualizer (public) */}
          <Route path="/equinox" element={<React.Suspense fallback={null}><EquinoxPage /></React.Suspense>} />
          <Route path="/equinox/embed" element={<React.Suspense fallback={null}><EquinoxPage embedded /></React.Suspense>} />
          {/* Package 1: WebWright */}
          {__HAS_WEBWRIGHT__ && <Route path="/demo" element={<DemoDealerPage />} />}
          {__HAS_WEBWRIGHT__ && <Route path="/design" element={<DesignPage />} />}
          {__HAS_WEBWRIGHT__ && <Route path="/configurator" element={<ConfiguratorPage />} />}
          <Route element={<RequireAuth />}>
            {EDITION === "webwright" ? <Route path="/" element={<Navigate to="/inbox" replace />} /> : <Route path="/" element={<QuotesPage />} />}
            {__HAS_WEBWRIGHT__ && <Route path="/inbox" element={<InboxPage />} />}
            {/* an enquiry link opens as a quote wherever Price is (it carries the whole design) */}
            {__HAS_PRICE__ && <Route path="/import" element={<ImportPage />} />}
            {__HAS_PRICE__ && <Route path="/proposal-template" element={<ProposalTemplatePage />} />}
            {__HAS_PRICE__ && <Route path="/quote/:id/proposal" element={<SendProposalPage />} />}
            {/* the 3D configurator: a feature of the pricer, switched on per customer */}
            {__HAS_DESIGN__ && <Route path="/quote/:id/design" element={<DesignViewPage />} />}
            {__HAS_PRICE__ && (
              <Route path="/quote/:id" element={<QuoteLayout />}>
                <Route index element={<Navigate to="customer" replace />} />
                <Route path="customer" element={<CustomerStep />} />
                <Route path="room" element={<RoomStep />} />
                <Route path="walls" element={<WallsStep />} />
                <Route path="roof" element={<RoofStep />} />
                <Route path="site" element={<SiteStep />} />
                <Route path="review" element={<ReviewStep />} />
              </Route>
            )}
          </Route>
          <Route path="*" element={<Navigate to={EDITION === "webwright" ? "/demo" : "/"} replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </ThemeProvider>
  )
}
