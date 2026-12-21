import 'dotenv/config';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRouter } from './routes/auth';
import { shopRouter } from './routes/shop';
import { uploadRouter, uploadsRouter } from './routes/upload';
import { ensureShopSchema } from './services/shop-service';

const app = new Hono();

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// CORS middleware (reflect origin when credentials are enabled)
app.use(
  '*',
  cors({
    origin: (origin) => {
      if (!origin) return origin;
      if (allowedOrigins.length === 0) return origin;
      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return origin;
      return '';
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }),
);

// Ensure additive schema columns exist on startup (non-blocking if DB is temporarily unavailable)
ensureShopSchema().catch((err) => {
  console.warn('Warning: could not verify shop schema on startup:', err?.message ?? err);
});

// Health check endpoints
app.get('/', (c) => {
  return c.json({ status: 'ok', message: 'Server is running' });
});
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.route('/api/auth', authRouter);
app.route('/api/shop', shopRouter);
app.route('/api/upload', uploadRouter);
app.route('/api/uploads', uploadsRouter);

// 404 handler
app.notFound((c) => {
  return c.json({ success: false, error: 'Not Found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error('Server error:', err);
  return c.json({ success: false, error: 'Internal Server Error' }, 500);
});

export default app;
