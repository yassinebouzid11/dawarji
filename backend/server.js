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
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/commandes', commandeRoutes);
app.use('/api/ventes', venteRoutes);
app.use('/api/depenses', depenseRoutes);
app.use('/api/produits', produitRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/audit',    auditRoutes);
app.use('/api/reports',  reportRoutes);
app.use('/api/notifications', notificationRoutes);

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