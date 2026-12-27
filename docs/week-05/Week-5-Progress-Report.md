## Weekly Progress Report

**Project:** Business Craft Guide — Software Requirements Specification  
**Milestone:** Week 5 of 12 · Project Scaffolding & Core Auth Layer  
**Course:** Project 1 (Lab), Software Engineering Technology, Punjab Tianjin University of Technology

### 1. Work Completed This Week

- Organized the codebase into a React/Vite client, an Express API, and shared project scripts. Root scripts provide development, test, lint, build, and packaging entry points.
- Connected the API to MongoDB through Mongoose. Startup creates and checks required indexes and initializes reference data. Readiness reports database and signing-key state.
- Implemented account registration and email verification, sign-in, Google sign-in, password reset, role-aware route protection, and administrative second-step verification.
- Implemented short-lived access tokens and rotating refresh sessions. Session records support individual-session revocation, global sign-out, and token-version invalidation.
- Applied Zod request validation, authentication and role middleware, and rate limits to sign-in and verification endpoints.

### 2. Evidence & Technical Verification

**Detailed evidence PDF:** [Week 5 — Project Scaffolding & Core Authentication](https://drive.google.com/file/d/REPLACE_WITH_YOUR_PDF_FILE_ID/view) *(sample link — replace after uploading)*

- **Scaffolding:** `package.json`, `client/`, `server/`, `scripts/`, and Docker configuration document the project structure and startup paths.
- **Database:** `server/src/config/db.js` connects Mongoose, migrates the mentor slot index, initializes model indexes, and performs non-destructive reference-data upserts. `/api/ready` checks database connectivity and signing-key configuration.
- **Authentication:** `server/src/routes/auth.js` and `server/src/middleware/auth.js` implement registration, verification, sign-in, refresh rotation, logout, and role checks. `server/src/models/User.js` stores roles and sessions.
- **Automated evidence:** The project includes unit and integration suites. The local client suite passed 34 tests. Server unit tests passed 188 tests in the isolated run. The panel integration test exercises email verification, session rotation and revocation, and one-time admin login confirmation using simulated services.
- **Repository workflow:** The supplied project folder contains Git metadata, but no commit history or configured remote was available to verify branch protection. Add a repository link or screenshot of branch rules if required by the rubric.

### 3. Challenges & Technical Solutions

- **Keeping sessions revocable:** A signed token alone cannot provide reliable individual session revocation. The implementation associates session identifiers and hashed refresh tokens with the user, rotates refresh tokens, and checks the stored session and token version.
- **Protecting administrative sign-in:** Admin access can require a separate one-time confirmation challenge. Integration tests verify that concurrent submissions of the same code produce at most one successful session.
- **Making database startup repeatable:** Startup waits for model indexes and uses set-on-insert reference-data updates. This avoids overwriting existing reference data while preparing a new environment.
- **Separating environment secrets:** Configuration is read from environment variables and checked by the environment validation script. Production startup rejects missing or weak signing secrets.

### 4. Next Week Plan

- Implement the Week 6 roadmap module: four-stage task progression, prerequisite enforcement, progress persistence, and founder business-plan PDF export.
- Connect roadmap tasks to authenticated user records and verify that one account cannot read or update another account’s progress.
- Add focused tests for prerequisite blocking, valid stage progression, saved answers, and PDF generation.
- Review the roadmap screen at mobile and desktop widths and record test results against the Week 2 SRS requirements.
