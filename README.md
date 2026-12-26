# 1. Saarthi - Autonomous AI Career Orchestration Platform

**Saarthi** is an AI-driven career orchestration platform built with Next.js 16, React 19, TypeScript, AWS Bedrock, Groq, Clerk, and Neon PostgreSQL. It empowers job seekers, students, and software engineers with neural resume building and ATS analysis, an AI career mentorship chat, personalized learning roadmaps, an AI writing studio, and a unified career profile dashboard.

---

## 2. Problem Statement

Job seekers and early-career engineers often struggle with fragmented career tools - separate apps for resume building, ATS keyword checking, cover letter writing, career guidance, and learning path planning. Existing tools rarely share context across a candidate's profile, lack real-time AI feedback, and do not provide durable cloud archiving of career artifacts.

**Saarthi** solves this by unifying profile management, AI-assisted resume architecture, ATS scoring, career mentorship, roadmap generation, and document writing into a single context-aware workspace backed by multi-tier LLM resilience.

---

## 3. Key Features

### Neural Resume Architect & ATS Analyzer
- **Dynamic Multi-Pane Workspace**: Built with `react-resizable-panels` for fluid multi-column editing, live diagnostics, and instant preview.
- **ATS Deep Breakdown**: Real-time scoring across Resume Quality, Projects Strength, Skills Coverage, and Experience Impact with actionable suggestions.
- **Multi-Format Export & Cloud Storage**: Export resumes as PDF (`jspdf`, `jspdf-autotable`) or DOCX (`docx`), with AWS S3 and PostgreSQL persistence.

### AI Career Chat & Mentorship (Hybrid RAG)
- **Conversational Career Coach**: Context-aware guidance powered by AWS Bedrock (`amazon.nova-pro-v1:0`, `amazon.nova-lite-v1:0`) and Groq (`llama-3.1-8b-instant`).
- **Continuous RAG Knowledge Sync**: Incrementally indexes the user's profile, analyzed/built resumes, and past chat history into `user_knowledge_chunks` using SHA-256 content hashing and hybrid retrieval (AWS Bedrock Titan Embed v2 `amazon.titan-embed-text-v2:0` + lexical fallback).
- **Shareable Chat Sessions**: Generate public read-only links for saved career conversations via `shared_chats`.

### Personalized Learning Roadmaps
- **Dynamic Roadmap Generator**: Custom step-by-step skill and milestone roadmaps tailored to target tech roles, enriched with YouTube Data API resources.
- **Roadmap History**: Save, revisit, and manage previously generated roadmaps.

### AI Writing Studio & Cover Letter Generator
- **Multi-Document Composer**: Generate tailored cover letters, statements of purpose (SOP), motivation letters, and proposals.
- **Document Archive**: Store and manage generated documents in PostgreSQL (`writing_studio_docs` and `cover_letters`).

### Unified Saarthi Profile & AI Insights
- **Structured Career Profile**: Track education, work experience, projects, skills, achievements, professional links, and career goals.
- **Job Readiness Scoring**: Automated profile completion percentage, ATS score, keyword strength, project impact, and improvement plans.

---

## Visual Architecture

### System Architecture
```mermaid
graph TD
    User((User)) --> NextJS[Next.js 16 App]
    subgraph Frontend
        NextJS --> Tailwind[Tailwind CSS]
        NextJS --> Radix[shadcn/ui]
    end
    subgraph Auth
        NextJS --> Clerk[Clerk Auth]
    end
    subgraph "AI Core"
        NextJS --> Groq[Groq LPU Inference]
        NextJS --> Inngest[Inngest Workflows]
    end
    subgraph Data
        NextJS --> Drizzle[Drizzle ORM]
        Drizzle --> Neon[Neon PostgreSQL]
    end
```

### User Flow
```mermaid
graph LR
    Start([Landing Page]) --> Auth{Auth Required?}
    Auth -- Yes --> Login[Clerk Sign-In/Up]
    Login --> Dashboard[Main Dashboard]
    Auth -- No --> Dashboard
    
    Dashboard --> RB[Resume Architect]
    RB --> RB_Action[Build / Preview / Download]
    
    Dashboard --> AC[AI Career Chat]
    AC --> AC_Action[Direct Guidance / History]
    
    Dashboard --> AB[AI Agent Builder]
    AB --> AB_Action[Visual Workflow]
    
    Dashboard --> Hist[Neural Archive]
    Hist --> Hist_Action[View Saved Docs/Chats]
```

---

## 5. Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework & Runtime** | Next.js 16 (App Router), React 19, TypeScript 5 | Full-stack SSR/RSC web application, API routes, and Server Actions |
| **Styling & UI** | Tailwind CSS v4, Radix UI (`shadcn/ui`), Framer Motion, Lucide React | Responsive dark-mode UI, accessible primitives, animations, and icons |
| **Authentication** | Clerk (`@clerk/nextjs`) | User authentication, session management, and route protection via `middleware.ts` |
| **AI Inference** | AWS Bedrock (`amazon.nova-pro-v1:0`, `amazon.nova-lite-v1:0`, `meta.llama3-8b-instruct-v1:0`, `amazon.titan-embed-text-v2:0`), Groq SDK (`llama-3.1-8b-instant`) | Career chat, RAG embeddings, resume analysis, roadmap generation, and writing studio completions |
| **Background Workflows** | Inngest (`inngest`, `@inngest/agent-kit`) | Event-driven background orchestration and asynchronous workflows |
| **Database & ORM** | Neon PostgreSQL (`@neondatabase/serverless`), Drizzle ORM (`drizzle-orm`, `drizzle-kit`) | Serverless PostgreSQL persistence and type-safe schema management |
| **Storage & External APIs** | AWS S3 (`@aws-sdk/client-s3`), Supabase (`@supabase/supabase-js`), YouTube Data API (`googleapis`) | Cloud file storage, auxiliary services, and roadmap video recommendations |
| **Document Parsing & Export** | `pdf-parse`, `pdf-parse-fork`, `jspdf`, `jspdf-autotable`, `docx`, `file-saver` | Resume PDF text extraction and PDF/DOCX document generation |
| **Validation & Forms** | Zod v4, React Hook Form, `@hookform/resolvers` | Environment validation (`lib/env.ts`), API input validation, and form handling |
| **DevOps & CI/CD** | Docker, Docker Compose, GitHub Actions, AWS Amplify | Multi-stage standalone builds, local Postgres stack, CI typecheck, and deployment |

---

## 6. Ideal GitHub Repository Structure

```text
Saarthi/
├── .github/
│   └── workflows/
│       └── docker.yml              # CI workflow: typecheck & Docker image build
├── app/
│   ├── (auth)/                     # Clerk sign-in & sign-up catch-all routes
│   ├── (routes)/                   # Shared authenticated routes (ai-tools, history, share)
│   ├── _components/                # App-level header & shared shell components
│   ├── actions/                    # Next.js Server Actions (chat, history, profile, roadmap, writing)
│   ├── ai-tools/                   # Feature pages (ai-chat, cover-letter, resume-analyzer, resume-builder, roadmap, writing-studio)
│   ├── api/                        # Route Handlers (REST endpoints, healthcheck, Inngest webhook)
│   ├── dashboard/                  # Main dashboard & unified Saarthi profile pages
│   ├── privacy/ & terms/           # Legal pages
│   ├── globals.css                 # Tailwind v4 global styles & theme tokens
│   ├── layout.tsx                  # Root layout with Clerk & theme providers
│   ├── page.tsx                    # Public landing page
│   ├── provider.tsx                # Client context providers
│   ├── robots.ts & sitemap.ts      # SEO metadata routes
├── components/
│   ├── auth/                       # Session tracking components
│   ├── chat/                       # Career chat UI & history sidebar
│   ├── layout/                     # DashboardLayout, Sidebar, Footer, LandingPage
│   ├── resume/                     # ResumePreview & ResumeTemplates
│   ├── saarthi-profile/            # Profile sections (AIInsights, CareerGoals, Onboarding, etc.)
│   └── ui/                         # Reusable shadcn/ui Radix primitives
├── configs/
│   └── models.json                 # Model configuration metadata
├── hooks/
│   └── use-mobile.ts               # Responsive viewport hook
├── inngest/
│   ├── client.ts                   # Inngest client instance
│   └── functions.ts                # Background workflow definitions
├── lib/
│   ├── ai/                         # Bedrock/Groq clients, model constants, RAG pipeline, assistant utilities
│   ├── db/                         # Drizzle DB connection, schema.ts, query helpers, Supabase client
│   ├── env.ts                      # Zod-validated environment configuration
│   ├── rate-limit.ts               # Sliding-window in-memory API rate limiter
│   └── utils.ts                    # Shared className & formatting helpers
├── public/                         # Static SVG/PNG logos and assets
├── types/                          # Global TypeScript types & module declarations
├── .dockerignore                   # Docker build exclusions
├── .env.example                    # Safe environment variable template
├── .gitignore                      # Git ignore rules
├── amplify.yml                     # AWS Amplify build specification
├── components.json                 # shadcn/ui configuration
├── docker-compose.yml              # Local app + PostgreSQL 16 development stack
├── Dockerfile                      # Multi-stage Node 22 standalone production image
├── drizzle.config.ts               # Drizzle Kit migration configuration
├── middleware.ts                   # Clerk authentication & public route matcher
├── next.config.ts                  # Next.js standalone output & external packages config
├── package.json                    # Dependencies & npm scripts
├── tsconfig.json                   # TypeScript compiler configuration
└── README.md                       # Project documentation
```

### What Each Key File Contains

| File | Responsibility & Contents |
| :--- | :--- |
| `package.json` | Project metadata, scripts (`dev`, `build`, `start`, `lint`), and runtime/dev dependencies. |
| `next.config.ts` | Enables `output: "standalone"` for Docker and configures `serverExternalPackages: ["pdf-parse"]`. |
| `middleware.ts` | Configures `clerkMiddleware` to protect private routes while whitelisting `/`, `/privacy`, `/terms`, `/api/health`, `/api/ai-career-chat-agent/public-chat`, `/sign-in`, and `/sign-up`. |
| `drizzle.config.ts` | Points `drizzle-kit` to `./lib/db/schema.ts` and `NEXT_PUBLIC_NEON_DB_CONNECTION_STRING` for PostgreSQL migrations. |
| `lib/db/schema.ts` | Defines all 17 Drizzle ORM PostgreSQL tables (`users`, `resumes`, `user_profiles`, `user_knowledge_chunks`, etc.) and relational mappings. |
| `lib/db/db.tsx` | Initializes the Neon serverless SQL client and Drizzle ORM instance. |
| `lib/ai/models.ts` | Centralizes model IDs (`amazon.nova-pro-v1:0`, `amazon.nova-lite-v1:0`, `meta.llama3-8b-instruct-v1:0`, `llama-3.1-8b-instant`). |
| `lib/ai/groq.ts` | Instantiates AWS Bedrock Runtime (`BedrockRuntimeClient`) and lazy-loaded Groq SDK (`groq`) with `generateGroqCompletion()`. |
| `lib/ai/rag.ts` | Implements chunking, AWS Bedrock Titan v2 embeddings (with lexical fallback), incremental `syncUserKnowledgeBase()`, and `retrieveRagContext()`. |
| `lib/env.ts` | Validates required server environment variables at startup using Zod (`serverEnvSchema`). |
| `lib/rate-limit.ts` | Implements sliding-window in-memory rate limiting (`AI_RATE_LIMIT`, `READ_RATE_LIMIT`, `DEFAULT_CONFIG`). |
| `inngest/client.ts` & `inngest/functions.ts` | Configures the Inngest client and registers background event functions. |
| `Dockerfile` | Multi-stage Alpine build (`deps`, `builder`, `runner`) producing a non-root standalone Next.js server on port 3000. |
| `docker-compose.yml` | Orchestrates the `saarthi` app container alongside a `postgres:16-alpine` service with healthchecks. |
| `amplify.yml` | AWS Amplify CI/CD build spec that writes runtime environment variables into `.env.production` before `npm run build`. |
| `.github/workflows/docker.yml` | GitHub Actions workflow running `npm ci`, `npx tsc --noEmit`, and Docker Buildx verification on push/PR. |
| `.env.example` | Safe template listing all required and optional environment variables without secrets. |

---

## 7. Project Structure (Folder Explanation)

- **`app/`**: Next.js 16 App Router directory containing pages, layouts, Server Actions (`app/actions/`), and backend API Route Handlers (`app/api/`).
  - **`app/(auth)/`**: Clerk-hosted authentication catch-all pages (`/sign-in`, `/sign-up`).
  - **`app/(routes)/`**: Route group for shared tools overview, neural history archive, and public shared chat links (`/share/[chatId]`).
  - **`app/ai-tools/`**: Dedicated interactive workspaces for `ai-chat`, `cover-letter`, `resume-analyzer`, `resume-builder`, `roadmap`, and `writing-studio`.
  - **`app/dashboard/`**: Authenticated user dashboard, profile management (`/dashboard/profile`), and Clerk account settings.
- **`components/`**: Modular React components organized by domain (`chat/`, `layout/`, `resume/`, `saarthi-profile/`, `auth/`) plus `ui/` for `shadcn/ui` primitives.
- **`lib/`**: Core server and shared utilities, split into `ai/` (LLM clients and model registry), `db/` (Drizzle schema, profile/history queries, Supabase client), `env.ts`, `rate-limit.ts`, and `utils.ts`.
- **`inngest/`**: Event-driven workflow client and background function definitions.
- **`configs/`**: Static JSON configuration files such as `models.json`.
- **`hooks/`**: Custom React hooks (`use-mobile.ts`).
- **`types/`**: Shared TypeScript interfaces and ambient `.d.ts` declarations (`lucide.d.ts`, `pdf-parse-fork.d.ts`).
- **`public/`**: Static assets served directly by Next.js.

---

## 8. Installation & Setup

### Prerequisites
- **Node.js**: v20+ (Node.js 22 Alpine is used in Docker and CI)
- **Package Manager**: `npm`
- **Database**: Neon PostgreSQL (or local PostgreSQL 16 via Docker Compose)
- **Accounts & Keys**: Clerk, Groq, AWS (Bedrock & S3), YouTube Data API, and Inngest

### Local Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/divysaxena24/Saarthi.git
   cd Saarthi
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Populate `.env` with your credentials (see [Environment Variables](#9-environment-variables)).

4. **Push database schema with Drizzle Kit**
   ```bash
   npx drizzle-kit push
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

### Docker & Docker Compose Setup

Saarthi includes a multi-stage `Dockerfile` (Node.js 22 Alpine, standalone output, non-root `nextjs` user) and `docker-compose.yml` (app + `postgres:16-alpine`).

- **Build and run the production image**
  ```bash
  docker build -t saarthi .
  docker run --env-file .env -p 3000:3000 saarthi
  ```
- **Run full stack with local PostgreSQL**
  ```bash
  docker compose up --build
  ```
- **Healthcheck endpoint**: `GET http://localhost:3000/api/health`

---

## 9. Environment Variables

Configure these variables in `.env` (refer to `.env.example` and `lib/env.ts`):

| Variable | Required | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_NEON_DB_CONNECTION_STRING` | Yes | PostgreSQL connection string for Neon / Postgres (validated in `lib/env.ts`). |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk frontend publishable key. |
| `CLERK_SECRET_KEY` | Yes | Clerk backend secret key. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Yes | Sign-in route path (`/sign-in`). |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Yes | Sign-up route path (`/sign-up`). |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Yes | Post-sign-in fallback redirect (`/`). |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Yes | Post-sign-up fallback redirect (`/`). |
| `GROQ_API_KEY` | Yes | Groq API key for fast LLM inference (validated in `lib/env.ts`). |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL (validated in `lib/env.ts`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (validated in `lib/env.ts`). |
| `MY_AWS_REGION` | Yes | AWS region for Bedrock and S3 (e.g. `us-east-1`). |
| `MY_AWS_ACCESS_KEY_ID` | Yes | AWS IAM access key ID for Bedrock & S3. |
| `MY_AWS_SECRET_ACCESS_KEY` | Yes | AWS IAM secret access key for Bedrock & S3. |
| `MY_AWS_S3_BUCKET_NAME` | Yes | S3 bucket name for resume/document archiving. |
| `YOUTUBE_API_KEY` | Recommended | YouTube Data API v3 key for roadmap video recommendations. |
| `INNGEST_SIGNING_KEY` | Recommended | Inngest signing key (`local.dev` for local development). |
| `INNGEST_SERVER_HOST` | Recommended | Inngest dev server host (`http://127.0.0.1:8288`). |
| `BROWSERBASE_API_KEY` | Optional | Browserbase API key for cloud Playwright automation. |
| `BROWSERBASE_PROJECT_ID` | Optional | Browserbase project ID. |

---

## 10. API Documentation

All API routes live under `app/api/` and are protected by Clerk (`middleware.ts`) unless explicitly marked public.

| Endpoint | Methods | Auth | Description |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | Returns `{ status: "ok", timestamp }` for container/load-balancer healthchecks. |
| `/api/user` | `POST` | Protected | Syncs or creates the authenticated Clerk user record in `users`. |
| `/api/profile` | `GET`, `POST`, `PATCH` | Protected | Fetches, creates, or updates the unified Saarthi profile, skills, projects, and goals, and syncs the RAG knowledge base. |
| `/api/ai-career-chat-agent` | `POST` | Protected | Retrieves always-on profile + RAG context (profile, resumes, past chats) and generates AI career coach responses via Bedrock/Groq. |
| `/api/ai-career-chat-agent/history` | `GET`, `POST`, `DELETE` | Protected | Lists, saves, or deletes chat conversation history (`chat_history`) and syncs new messages to the RAG index. |
| `/api/ai-career-chat-agent/share` | `GET`, `POST` | Protected | Creates or retrieves a shareable chat link (`shared_chats`). |
| `/api/ai-career-chat-agent/public-chat` | `GET` | Public | Fetches read-only shared chat messages for `/share/[chatId]`. |
| `/api/resume-builder` | `GET`, `POST`, `DELETE` | Protected | Retrieves, saves/updates, or deletes structured resumes (`resumes`). |
| `/api/resume-analyzer` | `POST` | Protected | Parses uploaded resume PDFs, runs AI ATS/skill analysis, and updates the RAG knowledge base. |
| `/api/resume-analyzer/history` | `GET`, `DELETE` | Protected | Lists or deletes saved resume analyses (`resume_analysis`). |
| `/api/roadmap` | `POST` | Protected | Generates a personalized learning roadmap with milestone & video resources. |
| `/api/roadmap/history` | `GET`, `DELETE` | Protected | Lists or deletes saved roadmaps (`roadmaps`). |
| `/api/writing-studio` | `POST` | Protected | Generates cover letters, SOPs, motivation letters, and proposals. |
| `/api/writing-studio/history` | `GET`, `DELETE` | Protected | Lists or deletes writing studio documents (`writing_studio_docs`). |
| `/api/cover-letter` | `POST` | Protected | Generates a tailored cover letter from job description and user details. |
| `/api/cover-letter/history` | `GET`, `DELETE` | Protected | Lists or deletes saved cover letters (`cover_letters`). |
| `/api/assistant/extract` | `POST` | Protected | Extracts structured career data from user input/context. |
| `/api/inngest` | `GET`, `POST`, `PUT` | Webhook | Serves Inngest background workflow functions. |

---

## 11. Database Schema

The PostgreSQL schema is defined in `lib/db/schema.ts` using Drizzle ORM (`drizzle-orm/pg-core`) and consists of 17 tables:

### Core & Feature Tables
- **`users`**: Stores registered users (`id`, `name`, `email` unique).
- **`chat_history`**: Stores AI career chat messages (`id`, `chatId`, `chatTitle`, `userEmail`, `role`, `content`, `createdAt`).
- **`shared_chats`**: Tracks publicly shared chat IDs (`id`, `chatId` unique, `createdAt`).
- **`user_knowledge_chunks`**: Stores RAG chunks and embeddings (`id`, `userEmail`, `sourceType`, `sourceId`, `chunkIndex`, `content`, `embedding`, `contentHash`, `createdAt`, `updatedAt`).
- **`resumes`**: Stores built resumes (`id`, `userEmail`, `resumeName`, `resumeData`, `createdAt`, `updatedAt`).
- **`resume_analysis`**: Stores uploaded resume text, optional job description, and JSON ATS analysis (`id`, `userEmail`, `resumeText`, `jobDescription`, `analysisData`, `resumeName`, `createdAt`).
- **`roadmaps`**: Stores generated learning roadmaps (`id`, `userEmail`, `targetField`, `roadmapData`, `createdAt`).
- **`cover_letters`**: Stores generated cover letters (`id`, `userEmail`, `jobDescription`, `userDetails`, `coverLetter`, `createdAt`).
- **`writing_studio_docs`**: Stores Writing Studio outputs (`id`, `userEmail`, `docType`, `context`, `userDetails`, `generatedContent`, `createdAt`).

### Saarthi Profile & Relations
`user_profiles` (`userEmail` unique) acts as the central profile hub with Drizzle `relations`:
- **One-to-Many**:
  - `professional_links` (`platform`, `url`)
  - `user_skills` (`category`, `skillName`)
  - `user_projects` (`title`, `techStack`, `description`, `links`)
  - `user_education` (`institution`, `degree`, `fieldOfStudy`, `cgpa`, `startDate`, `endDate`, `description`)
  - `user_experience` (`company`, `role`, `location`, `startDate`, `endDate`, `description`)
  - `user_achievements` (`title`, `description`)
- **One-to-One**:
  - `career_goals` (`targetRole`, `preferredDomain`, `targetCompanies`)
  - `profile_insights` (`jobReadinessScore`, `breakdown`, `atsScore`, `keywordStrength`, `projectImpact`, `suggestions`, `sectionAnalysis`, `improvementPlan`, `updatedAt`)

---

## 12. Testing

The repository currently validates code quality and build integrity through TypeScript typechecking, ESLint, and production/Docker builds (a dedicated unit/E2E test runner is not yet configured in `package.json`):

```bash
# TypeScript typecheck (also run in GitHub Actions CI)
npx tsc --noEmit

# ESLint check
npm run lint

# Production Next.js build verification
npm run build
```

You can also verify the running server healthcheck:
```bash
curl http://localhost:3000/api/health
```

---

## 13. Deployment

- **Live Link**: Not publicly listed in this repository; configure your production URL after deploying to AWS Amplify or your container host.
- **AWS Amplify**: Configured via `amplify.yml`, which injects environment variables into `.env.production` and builds `.next` artifacts.
- **Docker / Container Hosting**: Use the multi-stage `Dockerfile` (`output: "standalone"` on port `3000`).
- **GitHub Actions CI**: `.github/workflows/docker.yml` runs `npx tsc --noEmit` and verifies the Docker image build (`saarthi:latest`) on pushes and PRs to `main`, `master`, and `develop`.

---

## 14. Future Improvements

- **Automated Test Suite**: Add Vitest/Jest unit tests for AI utilities and API routes, plus Playwright end-to-end tests for core user flows.
- **Distributed Rate Limiting**: Replace the in-memory sliding-window limiter (`lib/rate-limit.ts`) with Redis/Upstash for multi-instance production deployments.
- **Real-Time Mock Interview Room**: Expand AI career mentorship with live voice/STT interview simulations and automated scorecard feedback.
- **Expanded Inngest Workflows**: Offload heavy resume parsing, S3 archiving, and profile insight recalculations to background Inngest jobs.

---

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

---

## License
Licensed under the MIT License.
