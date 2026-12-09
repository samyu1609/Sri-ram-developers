# SRI Ram City portal: UI guide

Everything in the logged-in portal is built from `src/components/portal/*`.
Import only from the barrel: `import { PageShell, DataTable, ... } from '@/components/portal'`.
The public site (`pages/public`, `components/home`, `MainLayout`, auth pages) does not use this kit.

## 1. Tokens

Single source of truth: CSS variables in `src/index.css` (`:root`, stored as RGB channels so
opacity modifiers work) exposed through `tailwind.config.js`. JS-only places (SVG attributes,
charts, print HTML) use `src/config/theme.ts` (`BRAND`, `SEMANTIC`, `CHART_PALETTE`).

| Token | Value | Use |
|---|---|---|
| `brand-950` | `#022c22` | banner start, sidebar deepest |
| `brand-900` | `#064e3b` | banner mid, primary hover |
| `brand-800` | `#065f46` | primary button, table header text, links |
| `brand-700` | `#047857` | banner end, active nav text |
| `brand-500` | `#10b981` | accents, success, focus ring, banner bottom border |
| `brand-50`  | `#ecfdf5` | tinted bg, hover rows, auto-filled fields |
| `page` | `#f4faf6` | page background (`bg-page`) |
| `card` / `line` | `#fff` / `#e2e8f0` | cards / default border (`bg-card`, `border-line`) |

Semantic (not brand): view `#2563eb`, edit `#0f172a`, delete `#ef4444`, pending = amber, danger = rose, info = blue.

Rules: never write a brand hex in a component (`bg-[#065f46]` is wrong, `bg-brand-800` is right).
`navy-*` / `gold-*` are legacy aliases (public site only) and will be removed in Phase 6. Do not use them.
Card = `portal-card` (16px radius, 1px `line` border, `shadow-card`). Page gap 24px, grid gap 14px, field gap 16px.

## 2. Components

| Component | Purpose |
|---|---|
| `PageShell` | page wrapper (max width, 24px rhythm, fade-in) |
| `ModuleBanner` | emerald title card: icon, title, subtitle, search toggle, PDF / Excel / Print, `+ New` |
| `KpiGrid` | clickable KPI cards. `accent` = brand / blue / amber / rose / slate / teal / violet |
| `FilterBar`, `FilterSelect`, `FilterDate` | search + filters + Clear (collapsible via `open`; `hideSearch` for filter-only bars; `FilterSelect` "All" has value `""`) |
| `BulkActionBar` | only visible while rows are selected |
| `DataTable<T>` | THE table: typed columns, sticky header, zebra, checkbox column, actions column, sort, totals row, skeleton / empty / error |
| `RowActions` (+ `ViewButton`, `EditButton`, `DeleteButton`, `ApproveButton`) | icon-only, 34px, fixed order View, Edit, Delete, Approve |
| `Pagination` | rows per page + page buttons |
| `FormHeader` + `FormActions` | form strip: back circle, icon, title, Date, Ref No + the four standard buttons |
| `FormSection`, `Field`, `FieldInput` / `FieldSelect` / `FieldTextarea` | form body |
| `Modal`, `ModalFooter` | the only modal (sizes sm / md / lg / xl / full, bottom sheet on phones) |
| `ConfirmModal` | the only confirm dialog, `type` = delete / warning / success / error / info / save / update / approve / reject / logout |
| `StatusBadge` | one status to colour map |
| `Button` | primary / secondary / outline / ghost / danger / accent, sizes sm 32 / md 36 / lg 44px |
| `EmptyState`, `LoadingState`, `ErrorState`, `Skeleton` | states |

Old paths (`components/ui`, `components/common`, `components/enterprise`) still work as thin
re-exports during migration. Do not add new code against them.

## 3. List page template (same order on every module)

```tsx
<PageShell>
  <ModuleBanner icon={<Users />} title={pt('portal.customers.title', 'Customers')} subtitle="..."
    searchOpen={searchOpen} onToggleSearch={() => setSearchOpen(v => !v)}
    onPdfReport={...} onExcelExport={...} onPrintReport={...}
    primaryAction={{ label: pt('portal.customers.new', 'New Customer'), onClick: goToCreate }} />
  <KpiGrid items={kpis} />                       {/* onClick on a card filters the list */}
  <FilterBar open={searchOpen} search={q} onSearchChange={setQ} onClear={reset}>
    <FilterSelect label="Status" value={status} onChange={setStatus} allLabel="All" options={...} />
  </FilterBar>
  <BulkActionBar count={selected.length} onClear={() => setSelected([])} onDelete={askBulkDelete} />
  <DataTable<Customer> columns={columns} rows={pageRows} rowKey={(r) => r.id}
    selectable selectedKeys={selected} onSelectionChange={setSelected}
    actions={(r) => <RowActions onView={...} onEdit={...} onDelete={() => askDelete(r)} />}
    footer={<Pagination currentPage={page} totalItems={total} pageSize={size}
      onPageChange={setPage} onPageSizeChange={setSize} />} />
  <ConfirmModal isOpen={!!target} type="delete" itemName={target?.name}
    onConfirm={() => remove(target!)} onClose={() => setTarget(null)} />
</PageShell>
```

Column rules: numbers / currency `align: 'right'` (`formatINR`), dates `DD/MM/YYYY`, status via `StatusBadge`,
long text `wrap: true`, secondary columns `hideBelow: 'md'`. The table scrolls inside its card, never the page.

## 4. Form page template

```tsx
<PageShell>
  <FormHeader icon={<UserPlus />} title="New Customer" refNo={refNo} onBack={backToList}
    actions={<FormActions busy={saving} onSave={save} onDraftPrint={draftPrint}
                          onSavePrint={savePrint} onSaveNew={saveNew} />} />
  <FormSection title="Personal" icon={<User />}>
    <Field label="Full name" required error={errors.name}><FieldInput value=... onChange=... /></Field>
    <Field label="Customer ID"><FieldInput value={id} variant="readonly" /></Field>   {/* slate-100 */}
    <Field label="Age"><FieldInput value={age} variant="auto" readOnly /></Field>      {/* brand-50 */}
  </FormSection>
</PageShell>
```

The four buttons are always `Save | Draft & Print | Save & Print | Save & New`.
Shortcuts: `Ctrl+S` save, `Ctrl+Enter` save & print, `Ctrl+Shift+Enter` draft & print.
Use a route-level form for big forms, `Modal` only for 1 to 6 field quick edits.

## 4b. Gotchas

- Tailwind cannot see class names assembled at runtime (`` `action-btn-${v}` `` was purged from the CSS).
  Write full class names in a lookup object, or add them to `safelist` in `tailwind.config.js`.
- Labels use the `portal-label` class so `uppercase tracking-*` is switched off for Tamil / Hindi.
- Always give long text `min-w-0` + `truncate` + `title`, or `wrap`.

## 5. Language

`usePt()` returns `pt(key, englishFallback)`. A missing key returns the English text, never the raw key.
Keys are namespaced: `portal.common.*`, `portal.status.*`, `portal.confirm.*`, `portal.<module>.*`.
Components already call `pt()` with English defaults; the en / ta / hi dictionaries are filled in Phase 5.

---

## Phase 2: Shell, navigation and language switcher

**Single source of truth: `src/config/modules.ts`.** Every module is declared once (id, label key, page title key,
lucide icon, KPI accent, sidebar group, per-role route). The sidebar, the header title/breadcrumb and (Phase 3+)
banners, dashboard shortcuts and global search read from it.

- Add a module: add an entry to `MODULES`, list its id in `ROLE_MENU[role]`, add `portal.module.<id>` and
  `portal.title.<id>` rows to `src/i18n/portalMessages.ts`.
- Helpers: `getNavSections(role)`, `getModuleByPath(pathname)`, `getRoleHome(role)`, `modulePath(role, id)`.
- Sidebar groups: Overview, People & Network, Land & Sales, Finance, Compliance, System (empty groups are hidden per role).

**Shell** (`layout/PortalShell.tsx`, used by `AdminPortalLayout` and `AdminLayout`): fixed `h-dvh` viewport,
sidebar + header + one scrolling `<main>`. Collapsed state persists in `localStorage`. Mobile sidebar is a drawer
(backdrop, ESC and route change close it). `<html lang>` follows the selected language.

**Language**: `usePt()` (`components/portal/i18n.ts`) looks up `LanguageContext` first, then `i18n/portalMessages.ts`,
then the English fallback you pass. Supports `{n}` placeholders: `pt('portal.header.unread', '{n} unread', { n: 3 })`.
`LanguageSwitcher` (light) is in the header. Tamil/Hindi headings do not use uppercase or letter-spacing.
