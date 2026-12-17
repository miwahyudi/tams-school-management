# TAMS — Teacher Administration Management System

**Version:** 2.3  
**Project Status:** Phase 0 — Pending Technical Validation  
**Development:** Google AI Studio + Google Antigravity  
**Source Code Repository:** GitHub

## 1. Overview

TAMS (Teacher Administration Management System) is a web-based school administration and learning management application designed to streamline teacher administration, student records, curriculum planning, assessments, report generation, and academic documentation.

The system aims to integrate essential academic and administrative workflows into a single application, reducing repetitive administrative work and improving data consistency.

TAMS is initially designed for one educational institution and one education level per installation.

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

- **SUPER_ADMIN:** Platform-level administration and technical management. No access to institutional academic data.
- **ADMINISTRATOR:** Institutional system and administrative data management.
- **KEPALA_SEKOLAH:** Institutional monitoring and authorized academic oversight.
- **GURU:** Learning planning, teaching administration, assessment, and student reporting according to assigned permissions.

Each account has one role.

## 6. Project Status

| Phase | Status |
|---|---|
| Framework and Architecture | Approved |
| Phase 0 — Technical Validation | Pending |
| Phase 1 — Initial Foundation | Not Started |
| Subsequent Development Phases | Not Started |

The project is not yet considered technically validated or production-ready.

Phase 0 must verify authentication, server-side security, Firestore access, Google Drive integration, XLSX processing, service quotas, deployment eligibility, and the development synchronization workflow.

## 7. Development Workflow

The development toolchain is:

1. **Google AI Studio:** Initial project scaffolding, prototyping, and preview.
2. **Google Antigravity:** Local implementation, debugging, refactoring, and testing.
3. **GitHub:** Canonical source code, version control, and synchronization.

All code changes must be reviewed before merging or deployment.

Avoid simultaneous editing of the same files across development environments.

## 8. Project Documentation

The following documents govern the project:

- `TAMS_MASTER_FRAMEWORK_v2.3.md` — System requirements, architecture, and approved decisions.
- `TAMS_DECISION_LOG_v2.3.md` — Record of architectural and product decisions.
- `TAMS_CHANGELOG_v2.3.md` — History of project changes.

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
**Framework Baseline:** v2.3  
**Repository Status:** Initial Development Setup
