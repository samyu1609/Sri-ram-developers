# Final Four Portal Report (working audit)

Route groups and current guards are in `frontend/src/router.tsx`:

- Admin: `/admin/*`, guard `ADMIN`.
- Leader: `/leader/*`, guard `LEADER`/`RERA_AGENT` or `ADMIN`; dashboard reads only `/referrals/partners/me`.
- Member: `/member/*`, guard `MEMBER`/`CUSTOMER` or `ADMIN`, with dashboard/profile/land/payments routes.
- Staff: `/staff/*`, guard `STAFF` or `ADMIN`; role is seeded with operational permissions.

Backend roles and guarded routes are established, but four-portal completion is not achieved. The router uses a shared role-aware `PortalLayout` shell with role-specific menus; this is not a distinct interaction model for each role, and requested page sets are incomplete. Member, Staff and Director menus/routes exclude legacy network pages, and admin retains legacy modules for review. The backend suite passes 19 tests and the frontend production build passes; browser journeys and the complete per-endpoint authorization matrix have not been run.
