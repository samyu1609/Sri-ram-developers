# PROJECT AUDIT – Sri Ram City Home Developers

- **Frontend:** React + TypeScript + Vite (`frontend/src/`), Tailwind CSS (emerald green brand theme `#022c22` → `#064e3b` / `#065f46`), `@/components/portal` (21 components), `RoleGuard` (`src/routes/RoleGuard.tsx`), `router.tsx` (69+ routes).
- **Backend:** FastAPI + SQLAlchemy + Pydantic v2 (`backend/app/`), 19+ API endpoint modules under `/api/v1/*`, JWT auth (`HS256`).
- **Database:** PostgreSQL 18.6 (`sriramcity_db`), SQLAlchemy models in `backend/app/models/`, sequences `leader_id_seq` and `member_id_seq`.
- **Compliance Status:** Recruitment-linked payouts and unapproved stage benefits are **DISABLED** pending written legal & financial approval.
