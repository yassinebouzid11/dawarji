require('dotenv').config();
const http = require('http');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const { initSocket } = require('./src/socket');

const authRoutes = require('./src/routes/auth');
const userRoutes = require('./src/routes/users');
const clientRoutes = require('./src/routes/clients');
const commandeRoutes = require('./src/routes/commandes');
const venteRoutes = require('./src/routes/ventes');
const depenseRoutes = require('./src/routes/depenses');
const produitRoutes = require('./src/routes/produits');
const companyRoutes = require('./src/routes/companies');
const dashboardRoutes = require('./src/routes/dashboard');
const auditRoutes     = require('./src/routes/audit');
const reportRoutes    = require('./src/routes/reports');
const notificationRoutes = require('./src/routes/notifications');
const subscriptionRoutes = require('./src/routes/subscriptions');
const paymentRoutes      = require('./src/routes/payments');
const creditRoutes       = require('./src/routes/credit');
const forecastRoutes     = require('./src/routes/forecast');
const { authenticate } = require('./src/middlewares/auth');
const { requireActiveSubscription } = require('./src/middlewares/subscription');
const { runLifecycleTick } = require('./src/services/subscriptionService');
const { purgeOldLogs } = require('./src/services/auditService');
 
const { errorHandler } = require('./src/middlewares/errorHandler');

const app = express();
const prisma = new PrismaClient();
 
// Security middleware
app.use(helmet());
app.use(cors());
app.set('trust proxy', 1);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
// Auth is open (login). Everything else runs through [authenticate, requireActiveSubscription].
// The subscription middleware self-allow-lists /api/notifications and /api/subscription/me so
// blocked tenants can still log in, see why, and read their notifications.
const gate = [authenticate, requireActiveSubscription];

app.use('/api/auth', authRoutes);
app.use('/api/users', gate, userRoutes);
app.use('/api/clients', gate, clientRoutes);
app.use('/api/commandes', gate, commandeRoutes);
app.use('/api/ventes', gate, venteRoutes);
app.use('/api/depenses', gate, depenseRoutes);
app.use('/api/produits', gate, produitRoutes);
app.use('/api/companies', gate, companyRoutes);
app.use('/api/dashboard', gate, dashboardRoutes);
app.use('/api/audit',    gate, auditRoutes);
app.use('/api/reports',  gate, reportRoutes);
app.use('/api/notifications', gate, notificationRoutes);
app.use('/api/subscription',  gate, subscriptionRoutes);
app.use('/api/payments',      gate, paymentRoutes);
app.use('/api/credit',        gate, creditRoutes);
app.use('/api/forecast',      gate, forecastRoutes);

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
const schedulePurge = () => {
  const now  = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 2, 0, 0);
  const UntilNext = next - now;
  setTimeout(async () => {
    await purgeOldLogs();
    setInterval(purgeOldLogs, TWENTY_FOUR_HOURS);
  }, UntilNext);
  console.log(`[AuditLog] Purge scheduled — next run in ${Math.round(UntilNext / 60000)} minutes`);
};
schedulePurge();

// Subscription lifecycle tick — transitions statuses and fires expiry warnings.
// Runs once shortly after boot (catches anything that lapsed while we were down),
// then daily at 03:00 local time.
const scheduleSubscriptionTick = () => {
  setTimeout(() => {
    runLifecycleTick().catch(err => console.error('[Subscription] tick failed:', err.message));
  }, 30 * 1000);

  const now  = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 3, 0, 0);
  const UntilNext = next - now;
  setTimeout(async () => {
    await runLifecycleTick().catch(err => console.error('[Subscription] tick failed:', err.message));
    setInterval(
      () => runLifecycleTick().catch(err => console.error('[Subscription] tick failed:', err.message)),
      TWENTY_FOUR_HOURS,
    );
  }, UntilNext);
  console.log(`[Subscription] Lifecycle tick scheduled — next run in ${Math.round(UntilNext / 60000)} minutes`);
};
scheduleSubscriptionTick();

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Server is running' });
});

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 5000;

const httpServer = http.createServer(app);
initSocket(httpServer);

httpServer.listen(PORT, () => {
  console.log(`Server is running on port ${PORT} (HTTP + Socket.IO)`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});