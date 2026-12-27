# Test report — unit, static-analysis and regression testing

## Advisor language selection

A later run passed 171 server and 29 client unit tests, database integration, both Chrome journeys, release build, lint and formatting checks. With an isolated founder account and no real business profile, Chrome submitted the same English tutoring question to Groq in Urdu, Roman Urdu and English. Each response used the chosen language. Auto answered an Urdu question in Urdu. The browser retained Urdu after a mobile reload. Separate checks covered switching from the floating chat, asking the previous question again, rejecting unsupported language values and returning localized offline guidance. The live sample covered four requests on one provider. It does not guarantee translation quality for every question.

## Follow-up on admin access, advice and document editing

The follow-up run passed 168 server unit tests, 29 client unit tests, the legacy checks, database integration tests, both Chrome journeys, lint, formatting, the release build and API schema parsing. Simulated mail exercised the admin code, resend cooldown, incorrect code handling and simultaneous submissions. Only one simultaneous confirmation created a session. A revoked browser lost both access and refresh rights. A separate browser stayed signed in.

The Studio test exported a bilingual PDF, checked literal markup, formatting, right-to-left text and restoring a draft. The Roadmap test switched between the original and an edited copy. An initial contrast issue in the editor hint was fixed. The final automated Studio sample reported no accessibility violations. The printed bilingual sample was visually checked. Mocked advisor requests verified the Groq model and reasoning settings. A disposable configuration test checked secret-file permissions, validation, preservation of unrelated values and refusal to replace an existing key. Real email delivery remains unverified. The later language run above tested Groq.

## 19 December 2026 — accounts, safety and founder review

The release build was tested locally with disposable MongoDB databases, synthetic accounts and headless Chrome. Browser tests blocked external traffic. The server used simulated mail delivery. The package checks queried the npm advisory registry separately.

| Check | Observed result |
| --- | --- |
| Server unit tests | 167 passed, 0 failed |
| Client unit tests | 29 passed, 0 failed |
| Existing calculation and service tests | Passed |
| API and database integration | Passed, including role transitions, account isolation, survey privacy, stale writes and one-time verification |
| Simultaneous requests | One replacement code accepted per cooldown and one session issued per code. A small batch of 20 authenticated reads completed locally. |
| Chrome account journeys | Member, Founder, Consultant, Admin and Mentor sign-in passed. Mentor registration used simulated email confirmation. Approval and working-hour updates passed. |
| Founder dashboard | A zero baseline projected 25 points for a viable model. The printed PDF retained the recorded score. Export failure, missing summary and retry were exercised. |
| Browser safety and privacy | A harmless HTML formatting sample stayed literal while supported Markdown rendered. Cross-tab sign-out passed. Mocked cache checks excluded API, private and survey records. |
| Venture Studio | Financial models, Excel export, anonymous research, inventory, plans, document sharing, mobile and dark Urdu right-to-left views passed. Automated accessibility checks reported no violations on the sampled Studio views. |
| Production dependencies | npm reported zero known advisories for both production dependency trees at check time. |
| Static checks | Production build, ESLint, Prettier and OpenAPI YAML parsing passed. |

### Scope and limits

The application uses MongoDB through Mongoose. The database checks covered field validation, plain query values, object shape, pagination and access controls. SQL-specific testing did not apply to the reviewed data layer. The browser checks verified text handling and response headers. These are defensive regression tests. No live exploitation, independent penetration test, sustained load test or complete accessibility certification was performed.

Payments, video meetings, live email, external AI and WhatsApp delivery require separate staging verification. The test runs did not deploy changes, change a live account or backfill older verification records. Local timing is not a production capacity estimate.

### Repeatable checks

Use a disposable local database with a name containing `test`, synthetic credentials and no live provider configuration. Run `npm run test:all`, `npm run lint`, `npm run format:check` and `npm run build --prefix client`. Use a fresh test database for each browser suite, then run `npm run test:panels:browser --prefix client` and `npm run test:studio:browser --prefix client`. Run `npm audit --omit=dev` separately in the client and server folders to check current advisories.

## Regression cycle 3 — 15 Dec 2026

**Scope:** root, `server/`, and `client/` regression commands.

| Check | Result |
| --- | --- |
| Server unit suite | 142 / 142 passed |
| Legacy server scripts | 4 / 4 passed |
| Server route integration suite | passed |
| Client unit suite | 13 / 13 passed |
| Root test:all | passed |
| ESLint | 0 problems |
| Prettier check | all checked files formatted |
| Client production build | passed |
| Production dependency audit | 0 vulnerabilities |

Commands:

```bash
npm run test:all
npm run lint
npm run format:check
npm run build --prefix client
npm audit --omit=dev
```

Cycles: 13 Dec 2026 (cycle 1) and 14 Dec 2026 (cycle 2) · Scope: `server/` and `client/`.

**Result:** 130 automated unit tests (124 server, 6 client), the 4 pre-existing unit scripts, ESLint (0 problems),
Prettier (all files formatted), the client production build and a 17-check headless browser smoke test all pass.
Against the original code, 31 of the server unit tests fail, each tied to a defect below. The MongoDB integration
suite (`src/tests/routes.integration.test.js`) was not run because no MongoDB server was available in the test
environment; run it before release.

## How to run

| Where | Command | Needs |
| --- | --- | --- |
| `server/` | `npm run test:unit` | Nothing (models are stubbed) |
| `server/` | `npm run test:legacy` | Nothing |
| `server/` | `npm run test:integration` | `MONGO_URI` to a disposable database |
| `server/` | `npm test` | All of the above |
| `client/` | `npm test` | Nothing |
| root | `npm run lint` / `npm run format:check` | Nothing |

All scripts work in cmd.exe, PowerShell and POSIX shells.

## Suites

| Suite | File | Tests |
| --- | --- | --- |
| Utilities | `server/src/tests/unit/utils.unit.test.js` | 27 |
| Middleware | `server/src/tests/unit/middleware.unit.test.js` | 22 |
| Services | `server/src/tests/unit/services.unit.test.js` | 30 |
| Routes (Supertest, full Express stack) | `server/src/tests/unit/routes.unit.test.js` | 45 |
| Client library | `client/tests/lib.unit.test.mjs` | 6 |

## Defects fixed

| ID | Severity | Defect | Test |
| --- | --- | --- | --- |
| BUG-01 | High | Password-change, email-change and ticket-reply emails had empty bodies; name unescaped | UT-MAIL-02, UT-RT-15 |
| BUG-02 | High | Reminder de-duplication ignored the deadline (duplicate `$or` key) | UT-MAIL-06 |
| BUG-03 | High | One-time codes stored in clear text in email log and returned by `/compliance/notifications` | UT-MAIL-07, UT-RT-16 |
| BUG-04 | High | Admin-created master tasks never matched any roadmap intake | UT-RT-22 |
| BUG-05 | Medium | First roadmap load did not copy prerequisites | UT-RT-21 |
| BUG-06 | Medium | Intake default entity type failed validation | UT-VAL-06 |
| BUG-07 | Medium | Reminder worker ignored statutory-reminder opt-out | UT-WRK-02 |
| BUG-08 | Medium | Payout ledger fee, paid-out date and mentor email wrong | UT-RT-28 |
| BUG-09 | Medium | Rescheduling a paid booking changed the amount charged | UT-RT-29 |
| BUG-10 | Medium | Expired hold could be rescheduled back into a slot | UT-RT-30 |
| BUG-11 | Medium | Dashboard exposed region-wide CapEx models to mentors | UT-RT-27 |
| BUG-12 | Medium | AI quota race; revoked tokens got signed-in quota | UT-RT-34..36 |
| BUG-13 | Medium | Unhandled async errors in 3 routes | UT-RT-09, UT-RT-19 |
| BUG-14 | Low | Mongoose validation/cast errors returned 500 | UT-RT-08 |
| BUG-15 | Low | Audit entries lost IP and user agent | UT-RT-18 |
| BUG-16 | Low | Regex/operator injection in admin searches; bad dates → 500 | UT-ESC-03, UT-RT-17, UT-RT-20 |
| BUG-17 | Low | Email-change address not normalised | UT-VAL-05 |
| BUG-18 | Low | 29 February yearly deadlines unresolved | UT-DATE-07 |
| BUG-19 | Low | Client labelled every zone "PKT" | UT-CLI-04 |
| BUG-20 | Low | Consultant CapEx visibility wrong | UT-RT-27b |
| BUG-21 | Low | Past one-time deadlines accepted | UT-RT-38 |
| BUG-22 | Low | Deadline `active` accepted strings | UT-RT-39 |
| BUG-23 | Low | `npm test` failed on Windows shells | script run |
| BUG-24 | High | Changing password or email revoked the current session too, signing the user out right after success | UT-RT-15b, UT-RT-15c |
| BUG-25 | Medium | Compliance reminder heading inserted the deadline title and agency as raw HTML | UT-MAIL-04b |
| BUG-26 | High | Server crashed at start-up with `NODE_ENV=development` (logger needed uninstalled `pino-pretty`) | manual start-up check |
| BUG-27 | Low | Profile accepted any text as a time zone | UT-RT-15d |
| BUG-28 | High | Client: "Download Styled Plan" in Toolkits crashed (`plan` undefined) and named the PDF `.html` | browser smoke test, ESLint `no-undef` |
| BUG-29 | High | Agenda v6 installed but code uses v5 API: job queue never started, so pre-call briefs, email retries and the retry sweeper never ran | UT-QUE-01, start-up check |
| BUG-30 | Low | Any client-supplied `X-Request-Id` was echoed into logs and headers | UT-RT-03b |
| BUG-31 | Medium | Landing-page AI sandbox sent a paid AI request on every page load, using one of the guest's 5 daily questions | browser smoke test (advisor calls on `/`: 1 → 0) |
| BUG-32 | Medium | Four client screens called hard-coded `/api/...` paths, breaking deployments with a separate API domain (`VITE_API_URL`) and skipping token refresh | code review, build |
| BUG-33 | Low | Profile name change did not update the header until reload | code review |
| BUG-34 | High (security) | react-router-dom 6 ReDoS advisory (GHSA-x8j4-g9rr-8j87) | `npm audit`: 0 client vulnerabilities after upgrade to 7.18 |

## Static analysis and clean-up (cycle 2)

| Item | Before | After |
| --- | --- | --- |
| ESLint problems (server / client) | 32 / 127 | 0 / 0 |
| Files not Prettier-formatted (server / client) | 62 / 41 | 0 / 0 |
| Unused imports and variables removed | 121 | — |
| `console.*` calls in server runtime code | 70 | 0 (structured Pino logger; no email addresses in log lines) |
| Duplicate helper (`escapeHtml` copy in roadmap routes) | 1 | 0 |
| `npm audit`, client | 1 high | 0 |
| `npm audit`, server (production) | 2 critical | 2 critical: MongoDB driver advisories fixable only by Mongoose 9 (breaking); see open issue |

## Regression results

| Check | Result |
| --- | --- |
| Server unit suite, final code | 124 / 124 passed |
| Same suite on cycle-1 code | 119 passed, 5 failed (exactly the cycle-2 regression tests) |
| Same suite on original code | 93 passed, 31 failed (all defect-linked) |
| Client unit suite, final / original | 6 / 6, 5 / 6 |
| Browser smoke test (12 public routes, 4 protected redirects, Toolkits download) | final 17 / 17; cycle-1 build 16 / 17 plus an AI call on landing |
| Pre-existing unit scripts | 4 / 4 passed |
| Repeat runs | 3 × 118 passed (cycle 1); suite re-run after every cycle-2 change |
| Syntax check, server sources | 72 / 72 |
| Module import check | 55 / 55 |
| Client production build | OK, largest chunk 372.9 KB (104.0 KB gzip) |
| ESLint and Prettier | 0 problems, all files formatted |
| Routes vs OpenAPI | 93 routes, 18 documented, 0 phantom |

The full requirements, defect details and open issues are in the SRS (BCG-SRS-2026-002).

## Open issues

- MongoDB driver advisories (GHSA-qmhq-mh7j-xr7c, GHSA-77w5-j825-v4qm, GHSA-c5cf-gf4q-92vj) need Mongoose 9, a breaking
  upgrade that must be verified against a real database with the integration suite.
- Integration suite not run in this environment (no MongoDB).
- Other items: SRS Appendix B.
