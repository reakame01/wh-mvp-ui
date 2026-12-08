# Warehouse MVP UI

Web client for the Warehouse MVP API. The API is the showcase. This app stays a straightforward operations console.

## Stack

| Concern | What the app uses |
|---------|-------------------|
| App | Next.js 16 (App Router, TypeScript), React 19 |
| API calls | `fetch` in `src/lib/api/*`, through the `/backend` rewrite |
| Session | Zustand persist store in `src/stores/session-store.ts` |
| Styling | Tailwind CSS v4 (`light-*` tokens) |
| Shared UI | `src/components/ui/` — button, toast, status badge, confirm dialog |
| Icons | Lucide |
| Sign-in form | React Hook Form for the inputs, Zod `safeParse` for the values |

`QueryClientProvider` is mounted in `src/components/providers.tsx`. Screens do not call `useQuery` or `useMutation`. They call the modules in `src/lib/api` and keep the response in component state. `npm test` runs the unit tests for those behavior modules. `npm run test:cov` fails unless their line and branch coverage is above 80%. `npm run lint` and `npm run typecheck` still run as well.

## Run locally

The API listens on port 3000. This app listens on port 3001.

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3001.

| Script | What it does |
|--------|----------------|
| `npm run dev` | Dev server on port 3001 |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests (Vitest, no browser) |
| `npm run test:cov` | The same tests with the coverage gate |
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 3001 |

## Environment

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_API_BASE_URL` | API origin, default `http://localhost:3000`. The browser calls `/backend/*`; `next.config.ts` rewrites that to this origin |

Do not commit `.env.local`.

Sign in at http://localhost:3001/sign-in. With no `next` query, a successful sign-in opens `/`. A `next` value that is a single-slash path, and is not `/sign-in`, is used instead.

Seeded API admin (local/demo only): `admin@warehouse.local` / `ChangeMeAdmin123!`.

## Screens

The shell is in `src/components/shell/`. A route is open to every signed-in role unless `ROUTE_PERMISSIONS` names a code. Today that is only `/audit-log` (`audit:read`, Manager and Admin) and `/users` (`users:write`, Admin).

| Route | What it does |
|-------|----------------|
| `/` | Dashboard from `GET /dashboard/summary`. The top-bar warehouse is the filter. All warehouses omits `warehouseId` |
| `/stock/balances` | On-hand, reserved, and available. `lowStock` and `productId` come from the query |
| `/stock/movements` | Ledger list. `movementId` opens the movement drawer |
| `/stock/adjustments` | Post `quantityDelta` or `countedQuantity`, and reverse one adjustment |
| `/purchase-orders`, `/purchase-orders/new`, `/purchase-orders/[id]` | Draft, submit, cancel, and open a receipt |
| `/goods-receipts`, `/goods-receipts/[id]` | Receipts posted against purchase orders |
| `/sales-orders`, `/sales-orders/new`, `/sales-orders/[id]` | Draft through ship, including allocate, pick, and the pick list |
| `/transfers`, `/transfers/new`, `/transfers/[id]` | Draft, dispatch, receive, and cancel |
| `/products`, `/categories`, `/warehouses`, `/suppliers`, `/customers` | Master data lists and edit drawers |
| `/audit-log` | Audit list and before/after drawer |
| `/users` | Create a user |
| `/sign-in` | Email and password |

Purchase-order counts on the dashboard stay company-wide. Sales-order links add `warehouseId` only when a warehouse is selected. Transfer links send `trStatus` and do not send a warehouse.
