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

### AI Career Chat & Mentorship
- **Conversational Career Coach**: Context-aware guidance powered by AWS Bedrock (`amazon.nova-pro-v1:0`, `amazon.nova-lite-v1:0`) and Groq (`llama-3.1-8b-instant`).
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

## Tech Stack & Infrastructure

### Frontend & Core
- **Framework**: [Next.js 16 (App Router)](https://nextjs.org/)
- **Runtime**: React 19, TypeScript 5
- **Styling & UI**: Tailwind CSS v4, Framer Motion, Radix UI Primitives, Lucide Icons

### Backend, AI & Data Layer
- **Auth**: [Clerk Authentication](https://clerk.dev/)
- **AI Inference**: Groq LLM API Key
- **Cloud Storage**: AWS S3 Bucket Integration
- **Database**: Neon PostgreSQL with Drizzle ORM
- **Background Orchestration**: [Inngest Functions](https://www.inngest.com/)

---

## Docker Support & Local Development

Saarthi includes a production-grade multi-stage `Dockerfile` (Node.js 22 Alpine, standalone server output, non-root user) and a local `docker-compose.yml` environment.

### 1. Build Production Docker Image
```bash
docker build -t saarthi .
```

### 2. Run Container Locally
```bash
docker run --env-file .env -p 3000:3000 saarthi
```
- **Application**: [http://localhost:3000](http://localhost:3000)
- **Healthcheck**: [http://localhost:3000/api/health](http://localhost:3000/api/health)

### 3. Run Development Stack (App + PostgreSQL)
```bash
docker compose up --build
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- Git & Docker (optional)
- API Keys for Clerk, Neon Postgres, Groq, AWS Bedrock/S3, and Inngest

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/divysaxena24/Saarthi.git
   cd Saarthi
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure Environment Variables**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```

4. **Run Development Server**
   ```bash
   npm run dev
   ```

---

## CI/CD Pipeline

Continuous Integration is managed via GitHub Actions ([.github/workflows/docker.yml](file:///d:/DIVY/webDev/Projects/Saarthi/.github/workflows/docker.yml)):
- **TypeScript Check**: `npx tsc --noEmit`
- **Next.js Production Build**: `npm run build`
- **Docker Image Build Verification**: `docker build` using GitHub Actions GHA cache.

---

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

---

## License
Licensed under the MIT License.
