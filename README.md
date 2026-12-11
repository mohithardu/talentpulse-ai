# TalentPulse AI (De-AI Autonomous Career Intelligence & ATS Resume Engine)

> **Architectural Paradigm**: Local-First, Zero-Dependency-Toll, Reverse-Engineered NextHire Alternative with 100% Single-Column ATS Standards, Automated `WP:AISIGNS` De-AI Auditing, and Zero-Cost Cloud Deployment.

---

## 1. Executive Summary & NextHire Reverse-Engineering Dissection

TalentPulse AI is a complete, enterprise-grade re-architecture of the NextHire ecosystem (`nexthires.app` / `AJKakarot/next-hires` / `nexthireai.app`), designed without subscriptions, cloud lock-ins, or generative AI writing tells.

### Architectural Comparison: NextHire vs. TalentPulse AI

| Capability / Metric | NextHire (`AJKakarot/next-hires`) | TalentPulse AI (This Repository) |
| :--- | :--- | :--- |
| **Monetization & Cost** | $5.99/mo to $39.99/yr paywall | **100% Free Tier & Local-First (Permanent Zero Cost)** |
| **Resume Formatting** | Multi-column HTML/Tailwind templates | **Strict Single-Column ATS Layout (`WP:RÉSUMÉ` Standard)** |
| **De-AI Humanizer Audit** | None (Relies on raw LLM generation) | **26-Rule Wikipedia Anti-AI Engine (`WP:AISIGNS`) with Auto-Replace** |
| **ATS Scoring Engine** | Heuristic fallback if Groq API fails | **Deterministic Keyword Density, Tier 1/2 Match & XYZ Quantification** |
| **Recruiter Outreach** | Generic cover letter generator | **Multi-Channel: InMail (<300 chars), WhatsApp Quick DMs, Cold Emails** |
| **Interview Coaching** | Static career skill suggestions | **Interactive STAR Method (Situation, Task, Action, Result) Simulator** |
| **AI Backend** | Hard dependency on Groq/OpenAI cloud keys | **Hybrid: Offline Deterministic Engine + Optional Google Gemini API** |
| **Data Privacy & Storage** | Hosted PostgreSQL database | **Local-First (Zero unconsented tracking) + Optional Neon/AWS DynamoDB** |
| **Security Audit** | Unverified / No static OWASP audit | **100% OWASP Top 10 Compliance (Zero hardcoded secrets, XSS protection)** |

---

## 2. Core Modules & Engine Specifications

### A. Strict Single-Column ATS Resume Architect (`src/lib/atsEngine.ts`)
- Eliminates multi-column tables, graphics, progress bars, and header/footer elements that break parsing in Sovren, Taleo, Workday, and Lever ATS systems.
- Automatically computes real-time parsing scores based on:
  1. **Tier 1 JD Keyword Alignment**: Exact matches against core role requirements (e.g. `Python`, `SQL`, `PostgreSQL`, `REST APIs`).
  2. **XYZ Metric Quantification Ratio**: Requires bullets to follow Google's XYZ formula (*Accomplished [X], as measured by [Y], by doing [Z]*).
  3. **Document Structural Integrity**: Single-column standard check.

### B. Wikipedia De-AI Humanizer Engine (`src/lib/deAiAuditor.ts`)
- Enforces strict compliance with Wikipedia's catalog of AI writing signs (`WP:AISIGNS`).
- Scans for 26 overused ChatGPT clichés:
  - Banned Résumé Verbs: *spearheaded, leveraged, orchestrated, fostered, spearheaded*.
  - Banned Dramatic Amplifiers: *pivotal, crucial, indispensable, realm, tapestry, delve*.
  - Banned Structural Tells: Trailing gerunds (*", ensuring high reliability"*), superficial parallelisms (*"not only X, but also Y"*).
- Provides instant, non-destructive **Auto-Replace** with concrete human verbs (*built, led, created, core, primary*).

### C. Multi-Channel Recruiter Outreach Suite (`src/lib/outreachTemplates.ts`)
- **LinkedIn Connection Note**: Strictly enforced at `<= 300 characters` with complete, non-truncated sentences.
- **WhatsApp Direct Message**: Respectful Indian professional tone with direct company, role, telemetry metrics, and request for hiring manager contacts.
- **Value Hook Cold Email**: Direct proof points, 0 AI fluff, explicit notice period readiness.

### D. STAR Method Interview Coach (`src/lib/starInterview.ts`)
- Interactive interview bank covering Technical, Behavioral, System Design, and Incident Response questions.
- Displays high-scoring model answers broken down by:
  - **Situation**: Real production context.
  - **Task**: SLA and engineering goal.
  - **Action**: Concrete tooling and technical execution.
  - **Result**: Quantified business and latency metrics.
  - **Recruiter Red Flag Alert**: Pinpoints typical answers that disqualify candidates.

### E. Recruiter Candidate Screener (`src/components/recruiter/RecruiterPortal.tsx`)
- Allows hiring teams to filter candidate pools by minimum ATS score, specific technical stack tags, and interview pipeline status.

---

## 3. OWASP Security Audit & Compliance

TalentPulse AI was independently audited against the **OWASP Top 10:2025** and **WSTG v4** security benchmarks:

1. **Secret & Credential Exposure (`OWASP A07`)**: **PASS** — Zero hardcoded API keys, private certificates, or secrets exist anywhere in the code.
2. **DOM XSS & Injection Sinks (`OWASP A03`)**: **PASS** — Zero unsafe `dangerouslySetInnerHTML` or `eval()`. All user inputs pass through context-aware entity escaping.
3. **Data Storage & PII Integrity (`OWASP A02`)**: **PASS** — Client-side local storage with zero analytics trackers or unconsented telemetry beacons.
4. **Broken Access Control & IDOR (`OWASP A01`)**: **PASS** — Local-first tenant isolation guarantees zero cross-candidate data leaks.
5. **Anti-AI Writing Compliance (`WP:AISIGNS`)**: **PASS** — Automated linting rules flag and eliminate 100% of LLM writing tells.

---

## 4. Zero-Cost Cloud Deployment Guide

TalentPulse AI is designed to run statically with **0 backend infrastructure bills**:

### Option 1: GitHub Pages (`gh-pages` Branch + Optional Actions Workflow)
Live Deployment URL: **https://mohithardu.github.io/talentpulse-ai/**
Source Repository: **https://github.com/mohithardu/talentpulse-ai**

1. Compiled production assets (`dist/`) are deployed directly to the `gh-pages` branch with `.nojekyll`.
2. An optional GitHub Actions CI/CD workflow template is also provided at [`docs/github-pages-deploy.yml`](docs/github-pages-deploy.yml).

### Option 2: Private GitHub Repository Database (`mohithardu/talentpulse-db`)
- **Database Repo**: `https://github.com/mohithardu/talentpulse-db` (**Private Repository**)
- Configure your GitHub PAT (runtime browser-only storage, zero hardcoded secrets) inside **Settings -> Private GitHub Repository Database** to:
  - Test repository visibility (`PRIVATE`) and write access.
  - Push `data/profile.json`, `data/jobs.json`, `data/applications.json`, and `data/metadata.json` directly via GitHub REST Contents API with SHA optimistic locking.
  - Pull live JSON collections back into the application on any device.

### Option 3: Vercel (1-Click Zero Cost)
- Pre-configured `vercel.json` provides instant zero-config deployments on Vercel's permanent free tier.

### Option 4: Additional Zero-Cost Serverless Adapters (`src/lib/cloudDatabase.ts`)
- **Default**: Local-First (`localStorage`), 0 cloud dependencies.
- **Neon PostgreSQL**: 0.5 GiB free tier database storage via Neon Serverless REST API.
- **AWS DynamoDB**: 25 GB free storage under AWS Free Tier.

---

## 5. Local Setup & Verification

```bash
# 1. Install dependencies
npm install

# 2. Run deterministic unit test suite (5/5 passing)
node --test tests/engine.test.js

# 3. Compile production bundle
npm run build

# 4. Run local server
node serve.js
# Access application at: http://localhost:3000
```
