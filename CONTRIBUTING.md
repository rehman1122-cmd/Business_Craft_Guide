# Contributing to Business Craft Guide

Thank you for contributing to Business Craft Guide. Please follow the guidelines below so changes stay maintainable, secure, and consistent across client and server.

---

## Repository Layout

- `client/` — React 18 + Vite + Tailwind CSS + Recharts frontend
- `server/` — Node.js + Express + MongoDB/Mongoose + JWT API server
- `docs/` — Operational, integration setup, and demo walkthrough guides
- `.github/workflows/` — CI checks (`server-test`, `client-build`, `audit`)

---

## Local Development Workflow

```bash
npm run install:all
cp server/.env.example server/.env   # Never commit server/.env
npm run check:env --prefix server
npm run seed
npm run dev
```

Before opening a pull request or finishing a change, verify both tests and client production compilation:

```bash
npm run lint            # ESLint, server and client (must report 0 problems)
npm run format:check    # Prettier, server and client
npm run test:unit --prefix server   # unit tests, no database needed
npm test                # server unit + legacy + MongoDB integration suites (needs MONGO_URI)
npm test --prefix client
npm run build --prefix client
```

Code style is enforced by `.editorconfig`, `.prettierrc.json` (no semicolons, single quotes, 120 columns)
and the `eslint.config.js` file in each package. Run `npm run format --prefix server` or
`npm run format --prefix client` to apply it. Server code logs through `src/config/logger.js` (Pino),
never `console.log`, and never logs email addresses, codes or tokens.

---

## Security & Environment Hygiene

1. **Never read, log, print, or commit `server/.env`**. Only add new configuration keys (with comments and safe defaults or empty values) to `server/.env.example`.
2. **Never hardcode secrets** or personal API keys in source files or tests. Test secrets must look clearly non-production (and startup blocks placeholder `JWT_SECRET` in `NODE_ENV=production`).
3. **Never bypass integration gates**: Keep consultation bookings disabled unless real payment, meeting, terms URL, and manual payout configuration are explicitly active.
4. **Never fabricate metrics, reviews, or legal claims**: Mark planning benchmarks explicitly as illustrative targets and attach `[REVIEW WITH A LAWYER]` to draft legal text.

---

## Backend Conventions (`server/src/`)

- **Schema Registration**: Eagerly import every new Mongoose model in `server/src/index.js` so `.populate()` never throws `MissingSchemaError`.
- **Route Ordering**: Declare static or named routes (e.g., `/admin/audit-logs`, `/deadlines/admin`) before parameterized `:id` routes so Express does not capture literal path segments as ObjectIds.
- **Input Validation**: Validate request `body`, `query`, and `params` with `zod` schemas in `server/src/middleware/validate.js`. Return clear `400` responses without stack traces.
- **Audit Logging**: Record sensitive mutations (roadmap generation, answers saved, task completions, bookings/refunds, role changes, account deletions) to `AuditLog`.
- **Logging**: Use the structured Pino logger (`server/src/config/logger.js`) instead of raw `console.log` in request handlers, ensuring sensitive fields are never logged.
- **Roadmap Curriculum Edits**: When modifying `MasterTask` prerequisites, validate acyclicity with `detectCycleInTasks()` (`server/src/utils/dagValidator.js`). Keep `UserTask` snapshotted per user on intake.

---

## Frontend Conventions (`client/src/`)

- **Visual System**: Preserve the green `pine` / `moss` / `sand` / `brass` design tokens and verify full dark mode support (`dark:` utility classes).
- **Zero Emojis**: Do not add emoji characters to UI copy, JSX, comments, logs, or markdown documentation. Use `lucide-react` icons or clean typography instead.
- **SEO & Indexing**: Wrap every page component with `<Seo />` (`client/src/components/Seo.jsx`). Pass `noindex` on authenticated `/app/*` pages and error pages so search crawlers index only public landing, calculator, and trust pages.
- **HTML Sanitization**: Always run markdown/HTML strings through `DOMPurify.sanitize()` before passing to `dangerouslySetInnerHTML`.

---

## Pull Request Checklist

- [ ] `npm run lint` and `npm run format:check` report no problems
- [ ] `npm test` passes with zero failures (no skipped or weakened assertions)
- [ ] `npm run build --prefix client` completes with zero errors
- [ ] No real secrets, tokens, or edits in `.env`
- [ ] New environment variables documented in `server/.env.example`
- [ ] Zero emojis in changed files
- [ ] New API endpoints documented in `server/src/config/openapi.yaml` if applicable
