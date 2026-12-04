# Backend - AI Smart Recruitment API

## Overview

This is the Express.js backend API for the AI Smart Recruitment HR automation platform. It provides RESTful endpoints for managing candidates, jobs, applications, interviews, and recruitment analytics.

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis
- **Authentication**: JWT (JSON Web Tokens)
- **Validation**: Zod
- **Password Hashing**: bcryptjs

## Project Structure

```
backend/
├── src/
│   ├── config/          # Configuration files
│   │   └── index.ts     # Environment variables & config
│   ├── controllers/     # Request handlers
│   │   ├── auth.controller.ts
│   │   └── candidate.controller.ts
│   ├── services/        # Business logic
│   │   ├── auth.service.ts
│   │   └── candidate.service.ts
│   ├── middleware/      # Custom middleware
│   │   └── auth.ts      # JWT authentication
│   ├── routes/          # API routes
│   │   ├── auth.routes.ts
│   │   └── candidate.routes.ts
│   ├── utils/           # Utility functions
│   └── index.ts         # Express app entry point
├── prisma/
│   ├── schema.prisma    # Database schema
│   └── seed.ts          # Database seeding
├── tests/               # Test files
├── .env.example         # Environment variables template
├── package.json
├── tsconfig.json
└── README.md
```

## Getting Started

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Setup

```bash
cp ../.env.example .env.local
```

Edit `.env.local` with your configuration:

```env
DATABASE_URL=postgresql://recruitment:recruitment_dev@localhost:5432/ai_recruitment
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key-here
JWT_EXPIRE=7d
OPENAI_API_KEY=sk-...
HUGGINGFACE_API_KEY=hf_...
```

### 3. Database Setup

```bash
# Run migrations
npm run db:migrate

# Seed sample data (optional)
npm run db:seed

# Open Prisma Studio to view data
npm run db:studio
```

### 4. Start Development Server

```bash
npm run dev
```

Server runs on `http://localhost:3001`

## API Endpoints

### Authentication

```
POST   /api/auth/register      - Create new account
POST   /api/auth/login         - Login user
GET    /api/auth/me            - Get current user (protected)
```

### Candidates

```
GET    /api/candidates         - List candidates (paginated)
GET    /api/candidates/:id     - Get candidate details
POST   /api/candidates         - Create candidate
PUT    /api/candidates/:id     - Update candidate
DELETE /api/candidates/:id     - Delete candidate
GET    /api/candidates/search  - Search candidates
```

### Jobs (Coming Phase 2)

```
GET    /api/jobs               - List jobs
GET    /api/jobs/:id           - Get job details
POST   /api/jobs               - Create job posting
PUT    /api/jobs/:id           - Update job
DELETE /api/jobs/:id           - Delete job
```

### Applications (Coming Phase 2)

```
GET    /api/applications       - List applications
POST   /api/applications       - Submit application
GET    /api/applications/:id   - Get application details
PUT    /api/applications/:id   - Update application status
```

### Interviews (Coming Phase 2)

```
GET    /api/interviews         - List interviews
POST   /api/interviews         - Schedule interview
PUT    /api/interviews/:id     - Update interview
GET    /api/interviews/:id/feedback - Get interview feedback
```

## Request/Response Examples

### Register

**Request:**
```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePassword123",
  "firstName": "John",
  "lastName": "Doe",
  "role": "RECRUITER"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "clm4z5p3q0000",
      "email": "john@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "RECRUITER"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Create Candidate

**Request:**
```bash
POST /api/candidates
Authorization: Bearer <token>
Content-Type: application/json

{
  "firstName": "Jane",
  "lastName": "Smith",
  "email": "jane@example.com",
  "phone": "+1-555-123-4567",
  "location": "San Francisco, CA",
  "skills": ["React", "Node.js", "TypeScript", "PostgreSQL"],
  "experience": 5
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "cnd_123456",
    "firstName": "Jane",
    "lastName": "Smith",
    "email": "jane@example.com",
    "phone": "+1-555-123-4567",
    "location": "San Francisco, CA",
    "skills": ["React", "Node.js", "TypeScript", "PostgreSQL"],
    "experience": 5,
    "status": "NEW",
    "score": null,
    "createdAt": "2026-09-27T19:53:43.422Z",
    "updatedAt": "2026-09-27T19:53:43.422Z"
  }
}
```

### Get Candidates (Paginated)

**Request:**
```bash
GET /api/candidates?page=1&limit=10&status=NEW
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "candidates": [
      {
        "id": "cnd_123456",
        "firstName": "Jane",
        "lastName": "Smith",
        "email": "jane@example.com",
        "status": "NEW",
        "createdAt": "2026-09-27T19:53:43.422Z",
        "creator": {
          "firstName": "John",
          "lastName": "Doe",
          "email": "john@example.com"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "pages": 1
    }
  }
}
```

## Authentication

All protected endpoints require a Bearer token in the `Authorization` header:

```
Authorization: Bearer <your-jwt-token>
```

Tokens expire based on `JWT_EXPIRE` environment variable (default: 7 days).

## Error Handling

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Error message",
  "details": []  // Optional validation details
}
```

HTTP Status Codes:
- `200` - OK
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized
- `404` - Not Found
- `500` - Internal Server Error

## Database Schema

### Users
- Manages system users (recruiters, HR managers, interviewers)
- Password stored as bcrypt hash
- Role-based access control

### Candidates
- Candidate profiles with resume and skills
- Tracks application status
- AI-calculated candidate score

### Jobs
- Job postings with requirements and skills
- Department and level classification
- Salary range and posting dates

### Applications
- Candidate applications to jobs
- Tracks application status through pipeline
- Links candidate to job

### Interviews
- Interview scheduling and feedback
- Multiple interview types (phone, technical, behavioral, etc.)
- Interviewer feedback scores

### Screening Results
- AI resume screening results
- Skill matching analysis
- Candidate-job compatibility scores

## Testing

```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run with coverage
npm run test:coverage
```

## Linting & Code Quality

```bash
# Lint code
npm run lint

# Format code
npm run format
```

## Building for Production

```bash
# Build TypeScript
npm run build

# Start production server
npm start
```

## Database Migrations

```bash
# Create new migration
npm run db:migrate -- --name migration_name

# Reset database (WARNING: deletes all data)
npm run db:reset
```

## Troubleshooting

### Database Connection Error

```
Error: Can't reach database server at `localhost:5432`
```

**Solution:**
1. Ensure PostgreSQL is running: `docker-compose up -d postgres`
2. Check DATABASE_URL in `.env.local`
3. Verify credentials match docker-compose.yml

### Redis Connection Error

```
Error: connect ECONNREFUSED 127.0.0.1:6379
```

**Solution:**
1. Start Redis: `docker-compose up -d redis`
2. Check REDIS_URL in `.env.local`

### JWT Errors

```
Error: Invalid or expired token
```

**Solution:**
1. Ensure JWT_SECRET is set in `.env.local`
2. Check token expiration in Authorization header
3. Re-login to get a new token

## Next Steps (Phase 2)

- [ ] Job endpoints (create, list, update, delete)
- [ ] Application endpoints
- [ ] Interview scheduling
- [ ] Resume parsing & AI screening
- [ ] Email notifications
- [ ] File upload (S3/MinIO)
- [ ] Analytics endpoints
- [ ] Webhook support
- [ ] Pagination improvements
- [ ] Advanced search & filtering

## Contributing

1. Follow TypeScript strict mode
2. Use Zod for request validation
3. Add error handling for all operations
4. Write tests for new features
5. Use meaningful commit messages

## License

MIT

---

**Last Updated**: 2026-09-27
**Version**: 0.1.0
