# FS-03: Next.js Cashier & Staff Frontend Plan (Official shadcn/ui Standard)

Architecture and UI plan for the **NGInternet** Cashier & Admin web application (`web/`), built with **Next.js (App Router, TypeScript)** and **official shadcn/ui** conventions.

---

## 1. Goals & Non-Goals

### Goals
- Deliver a fast, keyboard-friendly LAN Cashier & Admin console to monitor workstations in real time, manage member wallets, process guest/prepaid sessions, handle F&B orders, and reconcile shifts.
- Follow **official `shadcn/ui` standards** (`ui.shadcn.com`): `new-york` style, Tailwind CSS v4 CSS-first `@theme inline`, official `Sidebar` shell, `Sonner` toasts, `TanStack Table` Data Tables, `Chart` (`Recharts`), and `Command` (`cmdk`).
- Hydrate initial state via Next.js Server Components (`@supabase/ssr`), stay live via **Supabase Realtime**, and execute privileged actions through the **Rust Control API**.

### Non-Goals
- Direct PostgreSQL queries from browser components or bundling `SERVICE_ROLE_KEY`.
- Exposing a player-facing public portal in this phase (staff/admin only).

---

## 2. Official shadcn/ui & Stack Configuration

### Core Dependencies (`web/package.json`)
- **Framework:** `next` (App Router), `react`, `typescript` (`strict: true`).
- **Styling & UI:** Tailwind CSS v4 (`@import "tailwindcss";`, `@import "tw-animate-css";`, `@import "shadcn/tailwind.css";`) initialized via `npx shadcn@latest init`.
- **Official `components.json` convention:**
  - `"style": "new-york"` (`default` style is deprecated upstream).
  - `"rsc": true`, `"tsx": true`, `"tailwind": { "config": "", "css": "src/app/globals.css", "baseColor": "zinc", "cssVariables": true }`.
  - Icons: `lucide-react`.
- **Key Official Primitives (`npx shadcn@latest add ...`):**
  - Layout & Navigation: `sidebar`, `breadcrumb`, `separator`, `sheet`, `command`.
  - Data Display: `card`, `badge`, `table` (+ `@tanstack/react-table`), `chart` (+ `recharts`), `tabs`, `avatar`, `skeleton`.
  - Forms & Overlays: `button`, `input`, `label`, `select`, `dialog`, `alert-dialog`, `dropdown-menu`, `textarea`, `switch`.
  - Feedback: `sonner` (`<Toaster />` in root layout — replacing deprecated `toast`).
- **Validation & Data:** `zod`, `react-hook-form`, `@hookform/resolvers`, `@supabase/supabase-js`, `@supabase/ssr`.

---

## 3. Application Shell & Route Architecture

```text
web/src/app/
├── layout.tsx                   # Root HTML, Inter/Geist font, ThemeProvider, <Toaster /> (Sonner)
├── globals.css                  # Tailwind v4 @import + shadcn/ui OKLCH CSS variables
├── login/
│   └── page.tsx                 # Official login-01 centered Card auth (Supabase GoTrue)
└── (dashboard)/
    ├── layout.tsx               # Official SidebarProvider + <AppSidebar /> + <SidebarInset /> + Header
    ├── page.tsx                 # Redirects to /floor
    ├── floor/
    │   └── page.tsx             # Live Floor Map (Real-time machine grid & quick actions)
    ├── members/
    │   └── page.tsx             # Members Data Table, Top-up Dialog & Ledger Sheet
    ├── orders/
    │   └── page.tsx             # F&B POS & Live Kitchen Order Queue
    ├── shifts/
    │   └── page.tsx             # Open/Close Shift & Cash Reconciliation
    ├── reports/
    │   └── page.tsx             # Admin-only Revenue & Occupancy Charts (shadcn Chart)
    └── settings/
        └── page.tsx             # Admin-only Rate Plans, Machine Pairing & Staff Management
```

### App Shell Details (Official `Sidebar` Pattern)
- **`<AppSidebar />`**: Uses `SidebarHeader` (Branch selector / NGInternet logo), `SidebarContent` (`SidebarGroup` for Operations: Floor Map, Members, F&B Orders, Shifts; Management group for Admin only: Reports, Settings), `SidebarFooter` (Current cashier badge + role + Sign Out).
- **Sticky Top Header inside `<SidebarInset />`**:
  - `<SidebarTrigger />` + `<Breadcrumb />`
  - **Active Shift Status Pill** (warns cashier if no `OPEN` shift exists)
  - **Rust Core & Realtime Connection Indicator** (green/amber/red badge)
  - **Quick Command Trigger** (`Ctrl+K` `<CommandDialog />` to jump to `MAY-XX`, search member, or open Top-Up modal)
  - **Dark/Light Mode Toggle** (`next-themes` class `.dark`)

---

## 4. Key Screen Workflows

### 4.1 Live Floor Map (`/floor`)
- **KPI Strip:** Total PCs, In Use, Available (`LOCKED`), Offline/Disconnected, Pending F&B Orders.
- **Filter Bar:** Zone Tabs (`All`, `Standard`, `VIP`, `Tournament`) + status filter + quick search.
- **Machine Card Grid:** Each card displays `code` (`MAY-01`), semantic status `Badge` (`IN_USE` emerald, `LOCKED` slate, `OFFLINE` muted, `DISCONNECTED` amber/red), active player name or `Guest`, elapsed time, remaining balance, and quick `<DropdownMenu />` actions:
  - *When `LOCKED`:* Open Guest Session, Wake-on-LAN (if `OFFLINE`), Maintenance Toggle.
  - *When `IN_USE`:* Top-Up Member, Transfer Machine (`<Dialog>` picker), Send Message, Create F&B Order, Force Close / Lock, Shutdown/Restart (behind `<AlertDialog>` confirmation).
- **Detail `<Sheet>`:** Clicking a card opens a right-side `<Sheet>` with live session metrics, recent transactions for that session, and quick action buttons.

### 4.2 Members & Wallet Ledger (`/members`)
- **TanStack Data Table (`@tanstack/react-table`):** Search by `username` / `phone`, filter by tier/lock status, paginated rows showing `main_balance_vnd`, `bonus_balance_vnd`, and active session badge.
- **Top-Up `<Dialog>`:** Quick-amount chips (`10k`, `20k`, `50k`, `100k`, `200k`) + optional bonus VNĐ + note; generates a fresh `Idempotency-Key` UUID per modal submission and disables submit until confirmed by Rust Control API.
- **Ledger `<Sheet>`:** Displays immutable `wallet_transactions` timeline for the selected member.

### 4.3 F&B POS & Order Queue (`/orders`)
- **Two-column responsive layout:**
  - **Left:** Product catalog grid grouped by category (`FOOD`, `DRINK`, `COMBO`) with stock counts and 1-click add-to-cart.
  - **Right:** Two tabs — *Active POS Cart* (assign to Machine/Member/Cash + submit via Rust `/orders`) and *Live Order Queue* (`PENDING` → `PREPARING` → `DELIVERED` cards updated via Supabase Realtime with `sonner` alert on new workstation orders).

### 4.4 Shift Reconciliation (`/shifts`)
- **Open Shift Card:** Entering `opening_cash_vnd` starts an active shift.
- **Close Shift Summary:** Shows system-tallied cash top-ups + cash F&B + cash guest sessions = `expected_cash_vnd`; cashier enters `actual_cash_vnd` and sees real-time surplus/shortage variance before confirming via `<AlertDialog>`.

---

## 5. Data Flow, Realtime & Security Rules

1. **SSR Hydration + Realtime Sync:**
   - Server Components fetch initial `machines`, `sessions`, `orders`, and `shifts` via `@supabase/ssr` (enforcing cookie-based auth in `middleware.ts`).
   - Client Realtime Store subscribes to `postgres_changes` on `machines`, `sessions`, `orders`, and `shifts`, plus automatically refreshes when the browser tab regains focus (`visibilitychange`).
2. **Rust Control API Client (`src/lib/rust-api.ts`):**
   - Attaches the current Supabase session `access_token` (`Bearer <jwt>`) and `Idempotency-Key` header on all state-mutating endpoints (`/machines/*/wol`, `/sessions/*`, `/members/*/topup`, `/orders/*`, `/shifts/*`).
   - Never simulates wallet math optimistically; waits for confirmed server response and surfaces errors via `sonner`.
3. **Role Gating:**
   - Both Next.js UI navigation and Rust Control API enforce `admin` vs `cashier` roles from `app_metadata` / `staff_profiles`.

---

## 6. Planned Directory Structure (`web/`)

```text
web/
├── components.json
├── package.json
├── next.config.ts
└── src/
    ├── app/                     # App Router routes (login, dashboard/*)
    ├── components/
    │   ├── ui/                  # Untouched official shadcn/ui primitives
    │   ├── layout/              # AppSidebar, Header, CommandMenu, ThemeToggle
    │   ├── floor/               # MachineCard, MachineGrid, MachineDetailSheet, TransferDialog
    │   ├── members/             # MembersTable, TopUpDialog, LedgerSheet, CreateMemberDialog
    │   ├── orders/              # ProductCatalog, PosCart, LiveOrderQueue
    │   └── shifts/              # ShiftStatusBanner, CloseShiftDialog, ShiftHistoryTable
    ├── hooks/                   # useRealtimeFloor, useRealtimeOrders, useRustCommand
    ├── lib/
    │   ├── supabase/            # client.ts, server.ts, middleware.ts
    │   ├── rust-api.ts          # Typed Control API client with Idempotency-Key
    │   ├── format.ts            # VND currency & duration formatters
    │   └── utils.ts             # Official cn() helper
    └── types/                   # Zod schemas & generated Supabase DB types
```

---

## 7. Implementation Checklist

- [ ] Scaffold `web/` with `create-next-app` (TypeScript, Tailwind v4, App Router, `src/`).
- [ ] Initialize official `shadcn@latest` (`new-york`, `zinc`, CSS variables) and install core primitives (`sidebar`, `sonner`, `table`, `dialog`, `sheet`, `command`, `chart`).
- [ ] Configure `@supabase/ssr` auth middleware and `/login` page.
- [ ] Implement Live Floor Map + Realtime hook wired to `FS-01` tables and `FS-02` Rust Control API.
- [ ] Implement Members & Top-Up workflow, F&B POS Queue, and Shift Reconciliation.
- [ ] Add Playwright / Vitest tests for role guards, top-up idempotency UI lock, and Realtime state updates.
