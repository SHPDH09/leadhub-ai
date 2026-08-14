import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { config } from './config/index.js';
import authRoutes from './routes/auth.js';
import farmerRoutes from './routes/farmers.js';
import benefitRoutes from './routes/benefits.js';
import notificationRoutes from './routes/notifications.js';
import documentRoutes from './routes/documents.js';
import adminRoutes from './routes/admin.js';
import locationRoutes from './routes/locations.js';
import assistantRoutes from './routes/assistant.js';
import { expireBenefits } from './services/matchingService.js';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(express.json({ limit: '1mb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Too many requests' },
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many auth requests' },
});
app.use('/api/auth/', authLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Farmer Benefit Card API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/farmers', farmerRoutes);
app.use('/api/benefits', benefitRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/assistant', assistantRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Run benefit expiry check every hour
setInterval(async () => {
  try {
    const count = await expireBenefits();
    if (count > 0) console.log(`Expired ${count} benefits`);
  } catch (err) {
    console.error('Benefit expiry job failed:', err);
  }
}, 60 * 60 * 1000);

export default app;
