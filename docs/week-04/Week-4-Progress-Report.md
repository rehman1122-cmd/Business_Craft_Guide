## Weekly Progress Report

**Project:** Business Craft Guide — Software Requirements Specification  
**Milestone:** Week 4 of 12 · Database Modeling & UI Wireframes  
**Course:** Project 1 (Lab), Software Engineering Technology, Punjab Tianjin University of Technology

### 1. Work Completed This Week

- Mapped the application’s persistent entities from the implementation: users and sessions, business profiles, roadmap tasks, saved feasibility models, templates and regions, mentor profiles and bookings, reviews, compliance records, advisor usage, and Venture Studio workspaces, entries, surveys, and reminders.
- Documented key relationship and ownership rules. Saved feasibility models belong to users and reference a region and template. Roadmap progress belongs to users and refers to master tasks. Booking records connect a founder and mentor profile. Studio workspaces have an owner and optional members.
- Defined REST API contracts using implemented routes and validation. The specification covers feasibility preview/save/retrieve, roadmap intake and progress, advisor requests, compliance data, and mentor discovery and booking.
- Mapped six primary screens to existing application pages: public calculators, founder roadmap, feasibility lab, AI advisor, compliance and grants, and mentor booking. Recorded the principal user action, API boundary, and data involved for each.

### 2. Evidence & Technical Verification

**Detailed evidence PDF:** [Week 4 — Database Model, API Contracts & Screen Specifications](https://drive.google.com/file/d/REPLACE_WITH_YOUR_PDF_FILE_ID/view) *(sample link — replace after uploading)*

- **Database model:** The PDF includes a conceptual ERD and relationship notes derived from the Mongoose models in `server/src/models/`. The diagram describes the implemented data shape and ownership. It is not a MongoDB export or a claim that a relational database is in use.
- **API contracts:** The PDF lists method, route, access expectation, request shape, response behavior, and source route for the selected workflows. Routes use the implemented `/api` prefix.
- **Screen evidence:** The six screen specifications map to the current React page/component structure. They describe views and flows visible in the application and are not represented as separately captured design-tool mockups.
- **Code evidence:** Relevant source includes `server/src/models/`, `server/src/routes/`, `client/src/pages/`, and `client/src/App.jsx`.

### 3. Challenges & Technical Solutions

- **Modeling MongoDB relationships:** Documents use references for ownership and connections while some nested activity is embedded. The ERD therefore labels itself conceptual and notes where the implementation embeds records, such as Studio entries and survey responses.
- **Distinguishing route contracts by access:** Public reads, authenticated operations, and administrator-only actions have different guards. The contract table calls out these access expectations from the route definitions and middleware.
- **Keeping wireframes aligned with the product:** The six views follow the implemented route and page structure. This makes the design traceable to the application while leaving room for later usability changes.

### 4. Next Week Plan

- Establish the project repository and branch workflow, protect the main branch, and document the directory structure and development setup.
- Implement and verify the core authentication layer, including account registration, sign-in, role-aware access, session lifecycle, and secure handling of user credentials.
- Connect the application to the development database and confirm that the chosen models and ownership rules support isolated user data.
- Add automated checks for authentication, database connectivity, and protected routes, then record the results for the Week 5 review.

### SRS Module Coverage

The Week 4 PDF’s ERD, contracts, and screens cover the seven functional modules defined in the Week 2 SRS: authentication and RBAC; the four-stage roadmap and PDF export; CapEx and public calculators; the AI advisor; compliance and grant tracking; mentor discovery and booking; and admin governance and audit logging. The six wireframes group related functions into the six primary views required by the Week 4 milestone. JazzCash and Zoom appear only at the mentorship integration boundary.

**Evidence note:** The detailed PDF is a source-derived design pack. The ERD and contracts reflect the current implementation, and the six wireframes are authored design drafts. They are not screenshots of separately created design-tool files.
