# 🧾 Product Requirements Document (PRD) – Portafy

## ✅ Summary
Portafy is an AI-powered SaaS platform that helps users generate job-winning resumes, cover letters, and personal portfolios. It offers a clean interface, smart templates, and tailored outputs optimized for ATS systems and human recruiters. The app has a freemium model with tiered subscriptions.

## 🎯 Target Users
- Students and recent graduates and work seekers
- Junior developers and early-career professionals
- Freelancers or bootcamp grads creating their first job-seeking toolkit

## 💡 Core Features

### 1. Authentication
- Sign up / login (email + password)
- Social logins (Google, GitHub, Facebook)
- User roles: free, pro, premium
- Can access the free without signup or login but won't save the created files

### 2. Resume Builder
- Fill-in form for experience, skills, education, etc. via specific questions that can generate an actual job application worthy and pass resume scanning software with crafted resumes for specific job type or companies
- Smart AI suggestions (tone, phrasing, keyword optimization)
- Multiple templates (free and premium)
- Export as PDF (free has some limitations; premium can store generated resumes and access to specific job resume crafting feature)

### 3. Cover Letter Generator
- AI-generated based on resume + job post
- Editable, downloadable (PDF or text)
- Premium access only

### 4. Portfolio Generator
- Auto-generate web portfolio with resume data
- Free on portafy.site/username
- Premium can link custom domain (e.g., johndoe.dev)

### 5. User Dashboard
- Manage resumes, cover letters, and portfolios
- View download/export history
- Plan and billing overview

### 6. Subscription & Billing
#### Plans:
- **Free** – Limited resumes, basic template
- **Pro** – Many resumes, many cover letters, storage of created resumes
- **Premium** – Unlimited everything with all features, custom domains, priority AI generation
- Integration with Stripe or LemonSqueezy (TBD)(later)

## 🧠 AI Features
- Resume section autocompletion from minimal user input
- Cover letter based on job title/description
- Auto keyword injection from job listings (optional future feature)

## 🛠️ Tech Stack
- **Frontend**: Next.js (from Better T3)
- **Backend**: oRPC with Next.js API routes
- **Database**: PostgreSQL (via Neon), ORM: Drizzle
- **Auth**: Better Auth (or next-auth if needed later)
- **AI**: Later to choose with Gemini preferences
- **PDF Rendering**: react-pdf, html2pdf or similar
- **Hosting**: Vercel + Neon + storage for files

## 🧪 Milestones (Suggested Breakdown)

### Milestone 1 – MVP (Free resume builder)
- Auth system
- Resume form + template rendering
- PDF export with watermark
- Basic dashboard
- Launch to early users

### Milestone 2 – AI + Cover Letters
- AI-powered resume autofill
- Cover letter generation
- Subscriptions (Pro & Premium plans)

### Milestone 3 – Portfolios
- Static portfolio page generator
- Custom domain support (Premium)
- Public sharing

### Milestone 4 – Polish & Growth
- Better UI with shadcn/ui
- Analytics & feedback loop
- Referral system, shareable templates

---

## Development Notes

### Current Project Structure
The project is set up as a monorepo using:
- **Package Manager**: pnpm with workspace configuration
- **Build Tool**: Turbo for monorepo management
- **Main App**: Located in `apps/server/` (Next.js application)
- **Auth**: Better Auth configured
- **Database**: Drizzle ORM with auth schema already set up
- **API**: oRPC for type-safe API routes

### Next Steps for Development
1. Set up database schema for resumes, cover letters, and portfolios
2. Implement subscription/billing schema
3. Create UI components using shadcn/ui
4. Build resume builder form and templates
5. Integrate PDF generation
6. Set up AI integration for content generation
7. Implement subscription logic and billing
### Sites for documentation
#fetch https://nextjs.org/docs
#fetch https://orpc.unnoq.com/docs/getting-started
#fetch https://orm.drizzle.team/docs/overview
#fetch https://neon.com/docs/guides/drizzle
#fetch https://www.better-auth.com/docs
#fetch https://nextjs.org/docs/app/api-reference/turbopack
#fetch https://pnpm.io/pnpm-cli
#fetch https://nextjs.org/docs
#fetch https://orpc.unnoq.com/docs/getting-started
#fetch https://orm.drizzle.team/docs/overview
#fetch https://neon.com/docs/guides/drizzle
#fetch https://www.better-auth.com/docs
#fetch https://nextjs.org/docs/app/api-reference/turbopack
#fetch https://pnpm.io/pnpm-cli
folllow the web documentation and start implementing the first featur