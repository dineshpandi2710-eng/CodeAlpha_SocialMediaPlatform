require('dotenv').config();

const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');

const { connectDB, disconnectDB } = require('./config/db');
const { authenticateSocket } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { seedIfEmpty } = require('./utils/seedData');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const postRoutes = require('./routes/postRoutes');
const commentRoutes = require('./routes/commentRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

// Ensure a JWT secret exists in development (warn clearly; require explicit secret in production)
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ FATAL: JWT_SECRET must be set in production environment.');
    process.exit(1);
  } else {
    process.env.JWT_SECRET = 'codealpha_dev_jwt_secret_change_in_env';
    console.warn('⚠️  JWT_SECRET not found in .env; using a temporary development secret.');
  }
}

function createApp() {
  const app = express();

  const allowedOrigin = process.env.CLIENT_URL || '*';

  // Security headers (relaxed CSP only to allow Google Fonts, Socket.io, and uploaded images)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
          objectSrc: ["'none'"],
        },
      },
    })
  );

  app.use(
    cors({
      origin: allowedOrigin === '*' ? true : allowedOrigin,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Rate limiters
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'test' ? 1000 : 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many authentication attempts. Please try again shortly.',
    },
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'test' ? 5000 : 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Rate limit exceeded. Please slow down and try again.',
    },
  });

  // Static files (uploaded media & frontend public assets)
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
  app.use(express.static(path.join(__dirname, 'public')));

  // API health endpoint
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      status: 'ok',
      app: 'PulseLoop — CodeAlpha Social Media Platform',
      timestamp: new Date().toISOString(),
    });
  });

  // API routes
  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/users', apiLimiter, userRoutes);
  app.use('/api/posts', apiLimiter, postRoutes);
  app.use('/api/comments', apiLimiter, commentRoutes);
  app.use('/api/notifications', apiLimiter, notificationRoutes);

  // Clean frontend page routes
  const publicDir = path.join(__dirname, 'public');
  const pageMap = {
    '/': 'index.html',
    '/feed': 'index.html',
    '/login': 'login.html',
    '/register': 'register.html',
    '/create': 'create.html',
    '/profile': 'profile.html',
    '/profile/:username': 'profile.html',
    '/search': 'search.html',
    '/notifications': 'notifications.html',
  };

  Object.entries(pageMap).forEach(([route, file]) => {
    app.get(route, (_req, res) => {
      res.sendFile(path.join(publicDir, file));
    });
  });

  // 404 for unknown API routes
  app.use('/api/*', notFound);

  // Fallback for unknown non-API GET routes
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
      return res.status(404).sendFile(path.join(publicDir, 'index.html'));
    }
    return next();
  });

  app.use(errorHandler);
  return app;
}

function attachSocketIO(httpServer, app) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || true,
      credentials: true,
    },
  });

  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);

    socket.on('disconnect', () => {
      // Room cleanup is handled automatically by Socket.io
    });
  });

  app.set('io', io);
  return io;
}

async function startServer() {
  try {
    await connectDB();

    if (String(process.env.AUTO_SEED_DEMO || 'true').toLowerCase() === 'true') {
      await seedIfEmpty();
    }

    const app = createApp();
    const httpServer = http.createServer(app);
    attachSocketIO(httpServer, app);

    const PORT = Number(process.env.PORT) || 5000;
    httpServer.listen(PORT, () => {
      console.log('');
      console.log('🚀 PulseLoop (CodeAlpha Social Media Platform) is running!');
      console.log(`   URL: http://localhost:${PORT}`);
      console.log(`   API: http://localhost:${PORT}/api/health`);
      console.log('');
    });

    const gracefulShutdown = async (signal) => {
      console.log(`\n${signal} received. Shutting down gracefully...`);
      httpServer.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    console.error('💡 Tip: Make sure MongoDB is running, update MONGODB_URI in .env, or set USE_IN_MEMORY_DB=true for a quick demo.');
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, attachSocketIO };
