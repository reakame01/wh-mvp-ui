# Warehouse MVP UI

Web client for the Warehouse MVP API. The API is the showcase. This app stays a straightforward operations console.

## Stack

| Concern | Choice |
|---------|--------|
| App | Next.js 16 (App Router, TypeScript) |
| Server state | TanStack Query, provided in `src/components/providers.tsx` |
| Client state | Zustand. Add a store under `src/stores/` when a screen needs one |
| Styling | Tailwind CSS v4 |
| Components | shadcn/ui (`base-nova`) in `src/components/ui/` |
| Icons | Lucide |
| Forms | React Hook Form + Zod, with `@hookform/resolvers/zod` |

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
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 3001 |

## Environment

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_API_BASE_URL` | API origin, default `http://localhost:3000` |

Do not commit `.env.local`.

## Where new UI goes

- Routes: `src/app/`
- Shared client providers: `src/components/providers.tsx`
- shadcn components: add with `npx shadcn@latest add <name>`
- API reads and writes: TanStack Query hooks next to the feature
- Form schema: a Zod schema beside the form, passed through `zodResolver`
