# TAMS — Teacher Administration Management System

**Version:** 2.4  
**Project Status:** Phase 0 — HOLD (Technical Validation & O-13 Decision Pending)  
**Development:** Google AI Studio + Google Antigravity  
**Source Code Repository:** GitHub

## 1. Overview

TAMS (Teacher Administration Management System) is a web-based school administration and learning management application designed to streamline teacher administration, student records, curriculum planning, assessments, report generation, and academic documentation.

The system aims to integrate essential academic and administrative workflows into a single application, reducing repetitive administrative work and improving data consistency.

TAMS is initially designed for one educational institution and one education level per installation, with an initial configurable capacity of 100 registered accounts per institution (managed by `SUPER_ADMIN` per D-49) and a load-testing target of up to 50 concurrent users.

## 2. Core Modules

The planned system includes:

- School and Academic Configuration
- Teacher and Student Management
- Academic Groups and Class Assignments
- Curriculum and Regulation Management
- Learning Objectives (TP) Management
- Learning Planning and Documentation
- Assessment and Rubric Management
- Student Learning Reports
- Student Academic History
- Graduation Administration
- Document Generation and Management
- Audit Trail and Data Backup

Module implementation will follow the approved TAMS Master Framework and development phases.

## 3. Technology Stack

| Component | Technology |
|---|---|
| Initial Development | Google AI Studio Build |
| Local Development | Google Antigravity |
| Source Code Management | GitHub |
| Frontend | React |
| Backend | Node.js |
| Runtime / Deployment | Google Cloud Run Starter Tier |
| Database | Cloud Firestore |
| Authentication | Firebase Authentication |
| Document Storage | Google Drive API (`drive.file`) |
| Document Generation | Node.js npm libraries |

Technical feasibility and service eligibility must be verified during Phase 0.

## 4. Development Principles

TAMS follows these principles:

1. No paid runtime AI model or AI API dependency.
2. No Google Apps Script.
3. Cloud Firestore is the primary operational database.
4. Server-side authorization and data access.
5. Role-based access control (RBAC).
6. Academic data protection and auditability.
7. Human validation for important academic decisions.
8. Development must follow the approved Master Framework.
9. GitHub is the canonical source code repository.

AI agents may assist during development, but AI models are not part of the application's operational runtime.

## 5. User Roles

TAMS defines four roles:

- **SUPER_ADMIN:** Platform-level administration, institution registry, account capacity management (default 100 accounts/institution, configurable per D-49), and Administrator provisioning. Strictly prohibited from accessing institutional academic or student data (D-46).
- **ADMINISTRATOR:** Institutional system and administrative data management.
- **KEPALA_SEKOLAH:** Institutional monitoring and authorized academic oversight.
- **GURU:** Learning planning, teaching administration, assessment, and student reporting according to assigned permissions.

Each account has one role.

## 6. Project Status

| Phase | Status |
|---|---|
| Framework and Architecture (v2.4) | Approved (O-13 Open) |
| Phase 0 — Technical Validation & PoC | Blocked / HOLD (O-13 & Live Browser Tests Pending) |
| Phase 1 — Initial Foundation (Auth, RBAC, API, Firestore, Backup) | Blocked (Pending Phase 0 & O-13) |
| Phase 2–4 — Master Data, Students, Curriculum | In Progress (Local UI Prototype Only — Not Verified) |
| Phase 5–10 — Drive Engine, RPM, Assessment, Report Cards, Graduation, Hardening | Not Started (PoC / Mock UI Only) |

The project is not yet considered technically validated or production-ready. Real student data must not be entered until Phase 0 passes, O-13 is resolved, and Phase 1 security/backup gates are verified.

Phase 0 must verify authentication, server-side security, Firestore access, O-13 platform registry & tenant isolation, 100-account capacity control & 50-concurrent-user load behavior, Google Drive (`drive.file`) integration, XLSX processing, service quotas, deployment eligibility, and the development synchronization workflow.

## 7. Development Workflow

The development toolchain is:

1. **Google AI Studio:** Initial project scaffolding, prototyping, and preview.
2. **Google Antigravity:** Local implementation, debugging, refactoring, and testing.
3. **GitHub:** Canonical source code, version control, and synchronization.

All code changes must be reviewed before merging or deployment.

Avoid simultaneous editing of the same files across development environments.

## 8. Project Documentation

The following documents govern the project:

- `docs/governance/TAMS_MASTER_FRAMEWORK_v2.4.md` — System requirements, architecture, and approved decisions (v2.4 baseline).
- `docs/governance/TAMS_DECISION_LOG_v2.4.md` — Record of architectural and product decisions (`A-17`–`A-56`, `D-38`–`D-49`, and open issues `O-02`–`O-13`).
- `docs/governance/TAMS_CHANGELOG_v2.4.md` — History of project governance revisions.

Technical audit and architecture validation reports:

- `docs/PHASE_0_POC_REPORT.md` — Phase 0 feasibility & PoC audit report.
- `docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md` — O-13 cross-project architecture decision analysis (Alternatives A, B, and C).
- `docs/TAMS_PROJECT_AUDIT_AND_STATUS_REPORT.md` — Comprehensive project log, governance compliance, and implementation status audit report.

The Master Framework is the primary project baseline.

Any proposed changes to approved architecture or requirements must be reviewed and approved before implementation.

## 9. Security

Security requirements include:

- Server-side authentication and authorization.
- Role-based access control.
- Institutional data isolation.
- Protection of student academic records.
- Audit trails for sensitive operations.
- No exposure of credentials, API keys, private keys, or secrets in source code.

The SUPER_ADMIN role must not access institutional academic or student records.

## 10. Important Notice

This repository represents an application under development.

The approved framework defines the intended system architecture and requirements. It does not establish that all technical components have been successfully implemented or validated.

Production deployment must wait until the mandatory technical validation is completed.

---

**Project:** TAMS — Teacher Administration Management System  
**Framework Baseline:** v2.4  
**Repository Status:** Phase 0 HOLD — Technical Validation & O-13 Decision Pending
