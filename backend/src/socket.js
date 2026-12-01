const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io = null;


const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.query?.token;
    if (!token) return next(new Error('No token provided'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded; // { id, name, email, role, companyId }
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { id, companyId } = socket.user;
    socket.join(`user:${id}`);
    if (companyId) socket.join(`company:${companyId}`);

    socket.on('disconnect', () => { /* rooms auto-cleaned */ });
  });

  return io;
};

const getIO = () => io;

/** Emit an event to a single user's room. No-op if socket server not ready. */
const emitToUser = (userId, event, payload) => {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
};

/** Emit an event to many users (one room each). */
const emitToUsers = (userIds, event, payload) => {
  if (!io || !userIds?.length) return;
  for (const uid of userIds) io.to(`user:${uid}`).emit(event, payload);
};

module.exports = { initSocket, getIO, emitToUser, emitToUsers };
