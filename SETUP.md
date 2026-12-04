# AI Smart Recruitment - Getting Started Guide

## Quick Start

### Prerequisites
- Node.js 18+ 
- PostgreSQL 14+
- Redis 7+
- Docker & Docker Compose (optional)
- Git

### Installation Steps

1. **Clone & Setup**
```bash
cd "C:\Users\ASUS\Desktop\AI Smart Recruitment"
npm install
```

2. **Environment Configuration**
```bash
cp .env.example .env.local
# Edit .env.local with your values
```

3. **Start Services**
```bash
# Using Docker Compose
docker-compose up -d

# OR manually start PostgreSQL and Redis
```

4. **Run Development**
```bash
npm run dev
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- MinIO (S3): http://localhost:9000

---

## Project Structure

```
ai-smart-recruitment/
├── backend/                    # Node.js/Express API
│   ├── src/
│   │   ├── controllers/       # Route handlers
│   │   ├── services/          # Business logic
│   │   ├── models/            # Data models (Prisma)
│   │   ├── middleware/        # Custom middleware
│   │   ├── routes/            # API routes
│   │   ├── utils/             # Helper functions
│   │   └── index.ts           # Entry point
│   ├── prisma/
│   │   └── schema.prisma      # Database schema
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                   # Next.js React app
│   ├── app/
│   │   ├── page.tsx           # Home page
│   │   ├── (dashboard)/       # Dashboard pages
│   │   ├── (auth)/            # Auth pages
│   │   └── api/               # API routes
│   ├── components/
│   │   ├── ui/                # Reusable UI components
│   │   ├── layout/            # Layout components
│   │   └── features/          # Feature-specific components
│   ├── lib/
│   │   ├── api.ts             # API client
│   │   ├── auth.ts            # Auth utilities
│   │   └── hooks/             # Custom React hooks
│   ├── styles/
│   │   └── globals.css        # Global styles
│   ├── package.json
│   └── tsconfig.json
│
├── shared/                     # Shared types & utilities
│   ├── types/
│   │   ├── candidate.ts
│   │   ├── job.ts
│   │   ├── interview.ts
│   │   └── user.ts
│   ├── schemas/               # Validation schemas
│   └── package.json
│
├── docker-compose.yml         # Local development services
├── .env.example               # Environment variables template
├── package.json               # Root package.json (monorepo)
├── PROJECT_GUIDE.md           # Project overview
├── SETUP.md                   # This file
└── README.md                  # Main documentation
```

---

## Database Setup

### Initialize Database

1. **Run Migrations**
```bash
npm run db:migrate
```

2. **Seed Sample Data (Optional)**
```bash
npm run db:seed
```

### Database Schema Overview

Key tables:
- `users` - System users and HR team members
- `candidates` - Candidate profiles
- `jobs` - Job postings
- `applications` - Candidate applications
- `interviews` - Interview schedules and feedback
- `screening_results` - Resume analysis results
- `analytics` - Recruitment metrics

---

## Development Workflow

### Running Locally

**Terminal 1 - Backend**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend**
```bash
cd frontend
npm run dev
```

Or use the root command:
```bash
npm run dev  # Runs both concurrently
```

### Building for Production

```bash
npm run build
```

This will build both frontend and backend.

### Running Tests

```bash
# All tests
npm run test

# Backend only
npm run test:backend

# Frontend only
npm run test:frontend
```

### Linting & Code Quality

```bash
# Lint all code
npm run lint

# Backend
npm run lint:backend

# Frontend
npm run lint:frontend
```

---

## API Endpoints (Phase 1)

### Health Check
```
GET /api/health
```

### Authentication
```
POST   /api/auth/register      - Create new account
POST   /api/auth/login         - Login user
POST   /api/auth/logout        - Logout user
POST   /api/auth/refresh       - Refresh JWT token
GET    /api/auth/me            - Get current user
```

### Candidates
```
GET    /api/candidates         - List candidates (paginated)
POST   /api/candidates         - Create candidate
GET    /api/candidates/:id     - Get candidate details
PUT    /api/candidates/:id     - Update candidate
DELETE /api/candidates/:id     - Delete candidate
```

### Jobs
```
GET    /api/jobs               - List jobs
POST   /api/jobs               - Create job posting
GET    /api/jobs/:id           - Get job details
PUT    /api/jobs/:id           - Update job
```

### Applications
```
GET    /api/jobs/:jobId/applications     - List applications for job
POST   /api/candidates/:id/apply         - Submit application
GET    /api/applications/:id             - Get application details
PUT    /api/applications/:id/status      - Update application status
```

---

## Key Technologies

### Frontend Stack
- **Next.js 14** - React framework with built-in routing
- **TypeScript** - Type safety
- **Tailwind CSS** - Utility-first styling
- **Shadcn UI** - High-quality component library
- **React Query** - Data fetching & caching
- **Zustand** - State management
- **Zod** - Runtime type validation

### Backend Stack
- **Express.js** - Web framework
- **TypeScript** - Type safety
- **Prisma** - ORM & migrations
- **PostgreSQL** - Primary database
- **Redis** - Caching & sessions
- **Bull MQ** - Job queue for async tasks
- **JWT** - Authentication

### AI/ML Integration
- **OpenAI API** - For NLP tasks
- **Hugging Face** - For embeddings and models
- **Resume Parser** - PDF/text extraction

---

## Environment Variables

Key variables to configure in `.env.local`:

```
# Database
DATABASE_URL=postgresql://recruitment:recruitment_dev@localhost:5432/ai_recruitment
REDIS_URL=redis://localhost:6379

# API Keys
OPENAI_API_KEY=sk-...
HUGGINGFACE_API_KEY=hf_...

# Authentication
JWT_SECRET=your-very-secret-key-change-in-production
JWT_EXPIRE=7d

# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# File Storage
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin
AWS_REGION=us-east-1
AWS_S3_ENDPOINT=http://localhost:9000
AWS_BUCKET_NAME=recruitment-uploads

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:3001/api

# Environment
NODE_ENV=development
LOG_LEVEL=debug
```

---

## Docker Commands

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# Rebuild images
docker-compose build

# Access PostgreSQL
docker-compose exec postgres psql -U recruitment -d ai_recruitment

# Access Redis
docker-compose exec redis redis-cli
```

---

## Troubleshooting

### Port Already in Use
```bash
# Find process using port 3000
lsof -i :3000
kill -9 <PID>
```

### Database Connection Issues
1. Check PostgreSQL is running: `docker-compose ps`
2. Verify DATABASE_URL in .env.local
3. Run migrations: `npm run db:migrate`

### Build Errors
```bash
# Clear cache and reinstall
rm -rf node_modules
npm install

# Clear Next.js cache
cd frontend && rm -rf .next
```

---

## Next Steps

1. **Set up development environment** following Quick Start above
2. **Review PROJECT_GUIDE.md** for feature overview
3. **Check backend/README.md** for API documentation
4. **Check frontend/README.md** for UI component guidelines
5. **Start with Phase 1 features**:
   - User authentication
   - Candidate management
   - Basic job posting
   - Resume upload

---

## Getting Help

- Check existing GitHub issues
- Review API documentation at `/api/docs`
- Run tests to validate setup: `npm run test`
- Check logs: `npm run dev` to see console output

---

**Last Updated**: 2026-09-27
**Version**: 0.1.0 (Setup Phase)
