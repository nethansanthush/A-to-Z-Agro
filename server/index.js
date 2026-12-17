import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config, ROOT_DIR, getActiveDbEngine, getActiveStorageEngine } from './config.js';
import { initSchema } from './db.js';
import { seedDatabase } from './seed.js';
import { attachAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import otpRoutes from './routes/otp.js';
import publicRoutes from './routes/public.js';
import producerRoutes from './routes/producer.js';
import adminRoutes from './routes/admin.js';

export async function createApp() {
  await initSchema();
  await seedDatabase();

  const app = express();
  // Trust Render / reverse-proxy X-Forwarded-For headers for accurate rate-limiting & secure cookies
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(attachAuth);

  // Rate limiting for sensitive endpoints
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication requests. Please wait a few minutes.' },
  });

  const otpLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many verification code requests. Please try again shortly.' },
  });

  app.use('/api/auth/login', authLimiter);
  app.use('/api/otp', otpLimiter);

  // Static uploaded images (served safely without executing scripts)
  app.use(
    '/uploads',
    express.static(config.uploadsDir, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/otp', otpRoutes);
  app.use('/api', publicRoutes);
  app.use('/api', producerRoutes);
  app.use('/api/admin', adminRoutes);

  // Serve production frontend build if dist/ exists
  const distDir = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));

    // Provide static Open Graph & title metadata specifically for social/messaging previews of /install
    app.get('/install', (req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      try {
        const html = fs.readFileSync(indexPath, 'utf8');
        const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
          .split(',')[0]
          .trim()
          .toLowerCase();
        const proto = rawProto === 'http' ? 'http' : 'https';
        const host = String(req.get('host') || '').replace(/[^a-zA-Z0-9.:-]/g, '');
        const origin = host ? `${proto}://${host}` : '';
        const ogUrl = origin ? `${origin}/install` : '/install';
        const ogImage = origin ? `${origin}/assets/logo.jpg` : '/assets/logo.jpg';
        const installMeta = [
          `<meta property="og:type" content="website" />`,
          `<meta property="og:site_name" content="A to Z Agro" />`,
          `<meta property="og:title" content="A to Z Agro — Install App" />`,
          `<meta property="og:description" content="Install A to Z Agro on your device for quick and easy access." />`,
          `<meta property="og:url" content="${ogUrl}" />`,
          `<meta property="og:image" content="${ogImage}" />`,
          `<meta name="twitter:card" content="summary" />`,
          `<meta name="twitter:title" content="A to Z Agro — Install App" />`,
          `<meta name="twitter:description" content="Install A to Z Agro on your device for quick and easy access." />`,
          `<meta name="twitter:image" content="${ogImage}" />`,
        ].join('\n    ');

        const customizedHtml = html
          .replace(/<title>.*?<\/title>/i, '<title>A to Z Agro — Install App</title>')
          .replace('</head>', `    ${installMeta}\n  </head>`);
        return res.type('html').send(customizedHtml);
      } catch {
        return res.sendFile(indexPath);
      }
    });

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Global error handler
  app.use((err, _req, res, _next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const app = await createApp();
  app.listen(config.port, () => {
    console.log(
      `A to Z Agro API & Server listening on http://localhost:${config.port} (${config.nodeEnv}, db=${getActiveDbEngine()}, storage=${getActiveStorageEngine()})`
    );
  });
}
