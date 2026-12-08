import express, { Express, Request, Response } from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import config from '@config/index';
import AnalyticsWebSocketManager from './websocket/analytics.websocket';
import authRoutes from '@routes/auth.routes';
import candidateRoutes from '@routes/candidate.routes';
import jobRoutes from '@routes/job.routes';
import applicationRoutes from '@routes/application.routes';
import interviewRoutes from '@routes/interview.routes';
import screeningRoutes from '@routes/screening.routes';
import analyticsRoutes from '@routes/analytics.routes';
import offerRoutes from '@routes/offer.routes';
import communicationRoutes from '@routes/communication.routes';
import onboardingRoutes from '@routes/onboarding.routes';
import adminRoutes from '@routes/admin.routes';
import notificationRoutes from '@routes/notification.routes';
import publicRoutes from '@routes/public.routes';
import assessmentRoutes from '@routes/assessment.routes';
import slaReminderService from '@services/slaReminder.service';

const app: Express = express();

const allowedOrigins = config.CORS_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Health check route
app.get('/api/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.NODE_ENV,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/screening', screeningRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/communications', communicationRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/assessments', assessmentRoutes);

// 404 handler
app.use('*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

// Error handler
app.use((err: any, req: Request, res: Response) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error',
  });
});

const PORT = config.PORT;
const httpServer = http.createServer(app);
export const analyticsWsManager = new AnalyticsWebSocketManager(httpServer);

httpServer.listen(PORT, () => {
  console.log(`
    🚀 AI Smart Recruitment API Server is running!

    📍 URL: http://localhost:${PORT}
    🌍 Environment: ${config.NODE_ENV}

    📚 Registered Endpoints:
    - GET  /api/health
    - Authentication: /api/auth (register, login, me)
    - Candidates: /api/candidates (CRUD, filters, resume upload)
    - Job Postings: /api/jobs (CRUD, status, search)
    - Applications: /api/applications (apply, list, update stage)
    - Interviews: /api/interviews (schedule, list, feedback)
    - AI Screening: /api/screening (screen, screen-all, scores)
    - Analytics: /api/analytics/dashboard
    - Onboarding: /api/onboarding (plans, tasks, mentor, welcome)
    - Public Careers: /api/public/jobs
    - Assessments: /api/assessments
  `);

  slaReminderService.startScheduler();
});

export default app;
