# Portafy Development Setup

## 🚀 Quick Start

### Prerequisites
- Node.js 20+ 
- pnpm package manager
- PostgreSQL database (Neon or local)

### Installation

1. **Clone and install dependencies:**
```bash
cd portafy
pnpm install
```

2. **Environment Configuration:**
   - Server environment file is already configured at `apps/server/.env`
   - Web environment file is already configured at `apps/web/.env`
   - Database is already connected to Neon PostgreSQL

3. **Database Setup:**
```bash
# Generate and apply database migrations
pnpm db:generate
pnpm db:push

# Seed initial data (templates)
pnpm run --filter server db:seed
```

4. **Start Development Servers:**
```bash
# Start both server and web applications
pnpm dev

# Or start individual apps:
pnpm dev:server  # Runs on http://localhost:3000
pnpm dev:web     # Runs on http://localhost:3001
```

## 📁 Project Structure

```
portafy/
├── apps/
│   ├── server/          # Next.js API server (Backend)
│   │   ├── src/
│   │   │   ├── app/     # Next.js app router
│   │   │   ├── db/      # Database schema & connection
│   │   │   ├── lib/     # Auth, oRPC, utilities
│   │   │   └── routers/ # API route handlers
│   │   └── drizzle.config.ts
│   └── web/             # Next.js frontend (Client)
│       ├── src/
│       │   ├── app/     # Next.js pages
│       │   ├── components/ # React components
│       │   ├── lib/     # Client utilities
│       │   └── utils/   # Client API utilities
└── packages/            # Shared packages (future)
```

## 🛠️ Available Scripts

### Root Level
- `pnpm dev` - Start all development servers
- `pnpm build` - Build all applications
- `pnpm dev:server` - Start server only (port 3002)
- `pnpm dev:web` - Start web only (port 3001)

### Database (Server)
- `pnpm db:push` - Push schema to database
- `pnpm db:studio` - Open Drizzle Studio
- `pnpm db:generate` - Generate migrations
- `pnpm db:migrate` - Run migrations
- `pnpm run --filter server db:seed` - Seed templates

## 🗃️ Database Schema

### Core Tables
- **user** - User accounts and profiles
- **user_subscription** - Subscription management  
- **resume** - Resume data and metadata
- **cover_letter** - Cover letter data
- **portfolio** - Portfolio sites
- **template** - Resume/portfolio templates
- **export_history** - Download tracking
- **ai_usage** - AI feature usage tracking

### Authentication Tables (Better Auth)
- **session** - User sessions
- **account** - OAuth accounts
- **verification** - Email verification

## 🔧 Development Features Configured

### ✅ Completed Setup
- [x] Monorepo with Turbo
- [x] Next.js 15 with Turbopack
- [x] Better Auth with email/password
- [x] Drizzle ORM with PostgreSQL (Neon)
- [x] oRPC for type-safe APIs
- [x] Database schema for core features
- [x] Basic API routes (resume, user, template)
- [x] Environment configuration
- [x] Development workflow

### 🔄 Next Development Steps
1. **Frontend Components**
   - Create resume builder form components
   - Build dashboard layout
   - Add authentication UI

2. **Templates System**
   - Design resume templates
   - Build template renderer
   - Add template selection UI

3. **PDF Generation**
   - Integrate PDF library
   - Create export functionality
   - Add download management

4. **AI Integration**
   - Add Gemini API integration
   - Build content generation features
   - Add keyword optimization

5. **Subscription System**
   - Integrate payment provider
   - Add plan restrictions
   - Build billing UI

## 🌐 API Endpoints

The server exposes the following oRPC routes:

### Public Routes
- `healthCheck()` - Health check
- `template.list()` - Get available templates
- `template.get(id)` - Get specific template

### Protected Routes (require authentication)
- `user.profile()` - Get user profile
- `user.subscription()` - Get subscription status
- `resume.list()` - Get user's resumes
- `resume.create()` - Create new resume
- `resume.update()` - Update resume
- `resume.delete()` - Delete resume

## 🔐 Authentication

Better Auth is configured with:
- Email/password authentication
- Session management
- Social login support (Google, GitHub) - ready to enable
- Secure session tokens

## 📊 Database Access

- **Drizzle Studio**: `pnpm db:studio` - Visual database browser
- **Direct SQL**: Available through Neon dashboard
- **Migrations**: Auto-generated from schema changes

## 🚨 Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Check `DATABASE_URL` in `apps/server/.env`
   - Ensure Neon database is accessible

2. **CORS Errors**
   - Verify `CORS_ORIGIN` matches web app URL
   - Check both apps are running on correct ports

3. **Build Errors**
   - Run `pnpm install` to ensure dependencies
   - Check TypeScript errors with `pnpm check-types`

### Development Tips

- Use Drizzle Studio to inspect database changes
- Check browser console for API errors
- Use VS Code tasks to start development servers
- Monitor both server (3002) and web (3001) console outputs

## 📋 Environment Variables

### Server (.env)
```bash
DATABASE_URL=postgresql://...          # Neon PostgreSQL URL
BETTER_AUTH_SECRET=...                # Auth secret key
BETTER_AUTH_URL=http://localhost:3002 # Auth base URL
CORS_ORIGIN=http://localhost:3001     # Frontend URL
```

### Web (.env)
```bash
NEXT_PUBLIC_SERVER_URL=http://localhost:3002  # Backend URL
NEXT_PUBLIC_APP_URL=http://localhost:3001     # Frontend URL
NEXT_PUBLIC_APP_NAME=Portafy                  # App name
```
