# Final Public Website Report (working audit)

The public route table is in `frontend/src/router.tsx`. Existing routes include Home, Properties, About, Contact, Soil Information, Construction Guide, Land Buying Guide, Approvals, Unauthorized and 404. A dedicated Gallery, property-detail page, Privacy Policy and Terms page are not currently routed.

The public `/schemes` route now redirects to `/properties`. `GET /api/v1/membership/schemes` now requires an ADMIN or SUPER_ADMIN role. Test evidence: anonymous request returns 401; CUSTOMER returns 403; ADMIN is allowed (18-test backend suite passes).

The active public route/page/home-component/content-data scan now returns no legacy joining-fee, referral, payout-example, or 1:2 scheme strings. However, the SPA is still a single 2,036.49 kB JS chunk and a scan found legacy financial and referral strings from authenticated portal modules in the emitted asset. This is a remaining public-content exposure risk; therefore the restriction is not marked complete. Authenticated internal data must be reviewed separately, and no public page/API claim is made for it.

No browser visual inspection, full content/SEO/Tamil/Hindi scan, enquiry journey, tablet/mobile test or reference screenshot comparison was completed. Business sector claims and regulatory approval claims need confirmation against original company materials; the archive contains extracted PDF text but no original PDF.
