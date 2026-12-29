import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import * as store from './db/store.js';
import api from './routes.js';
import admin from './admin-routes.js';
import { adminBlog, publicBlog } from './blog-routes.js';
import { adminReviews, publicReviews } from './review-routes.js';
import { bootstrapAdmin } from './auth.js';
import authRoutes from './auth-routes.js';
import chat from './chat-routes.js';
import { rateLimit } from './rate-limit.js';

const app = express();
const port = process.env.PORT || 4000;
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
const production = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  });
  if (production) res.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  if (req.path.startsWith('/api/')) res.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  if (req.path.startsWith('/api/admin') || req.path.startsWith('/api/auth')) res.set('Cache-Control', 'no-store');
  next();
});

const configured = (process.env.CORS_ORIGIN ?? '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
const origins = configured.length ? configured : production ? ['https://nastown.com', 'https://www.nastown.com'] : true;
app.use(cors({ origin: origins, maxAge: 600 }));
app.use('/api', rateLimit({ windowMs: 5 * 60 * 1000, max: 600 }));
app.use('/api/admin/blog', express.json({ limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', authRoutes);
app.use('/api/admin', adminBlog);
app.use('/api/admin', adminReviews);
app.use('/api/admin', admin);
app.use('/api', publicBlog);
app.use('/api', publicReviews);
app.use('/api', chat);
app.use('/api', api);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1h', index: false, redirect: false }));
  app.get(/^\/(?!api\/).*/, (req, res) => {
    const page = path.join(clientDist, req.path, 'index.html');
    const own = page.startsWith(clientDist + path.sep) && fs.existsSync(page);
    res.sendFile(own ? page : path.join(clientDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side.' });
});

await store.init();
await bootstrapAdmin();
app.listen(port, () => console.log(`[server] NASTOWN API on http://localhost:${port}`));
