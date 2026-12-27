## Weekly Progress Report

**Project:** Business Craft Guide — Software Requirements Specification  
**Milestone:** Week 3 of 12 · High-Level Architecture & Cloud Topology  
**Course:** Project 1 (Lab), Software Engineering Technology, Punjab Tianjin University of Technology

### 1. Work Completed This Week

- Documented the three tiers of the application. The React client collects a founder’s inputs, the Express API validates them and calculates feasibility, and MongoDB stores the saved plan.
- Produced a Level 0 context diagram showing who exchanges data with the system. Decomposed it at Level 1 into seven processes covering accounts, roadmap, finance, advice, compliance, mentorship, and administration.
- Mapped eight logical data stores to implementation records and identified where identity, email, AI, payment, and meeting providers cross the system boundary.
- Drew the proposed cloud topology and compared it with the local Docker Compose configuration. Traced a founder’s feasibility preview through saving and reopening the plan.

### 2. Evidence & Technical Verification

**Detailed evidence PDF:** [Week 3 — Architecture, Data Flows & Cloud Topology](https://drive.google.com/file/d/REPLACE_WITH_YOUR_PDF_FILE_ID/view) *(sample link — replace before submission)*

- **Diagrams:** PDF pages 2–4 contain the three-tier diagram and both DFDs. Pages 5–6 document ownership, trust boundaries, and cloud deployment.
- **API and database:** In an isolated local test, readiness returned HTTP 200. An anonymous preview returned 401. An authenticated preview returned 200 and created zero saved plans. Saving returned 201. Reopening returned 200 and reproduced the same PKR 256,235 investment recorded in MongoDB.
- **Calculations:** All 34 client tests passed. A separate server test reproduced PKR 1,715,000 in monthly garment sales from 3,500 units of capacity, 70% utilization, and PKR 700 per unit. Page 7 records the test inputs, results, and source files.

### 3. Challenges & Technical Solutions

- **Reconciling the draft with the API.** The earlier diagram used a versioned route prefix. Checking the Express mounts and Nginx proxy established the implemented prefix as `/api`. The revised diagrams and endpoint trace use that prefix.
- **Separating a forecast from a stored decision.** A preview and a save display similar figures. Checking the database before saving established which request creates the plan and confirmed that reopening preserves the result.
- **Defining the hosting boundary.** The local stack exposes Nginx on port 8080 and keeps MongoDB internal. The cloud diagram identifies which connections would need configuring for a separately hosted client, API, and database.

### 4. Next Week Plan

- Build the Week 4 entity-relationship diagram from the eight logical stores. Show ownership and cardinality for users, tasks, feasibility plans, mentor profiles, and bookings.
- Specify the preview, save, and retrieve API contracts with request fields, validation rules, response examples, and role restrictions.
- Draft six wireframes covering public calculators, founder roadmap, feasibility lab, AI advisor, compliance/grants, and mentor booking. Link each screen action to its API operation and data owner.
