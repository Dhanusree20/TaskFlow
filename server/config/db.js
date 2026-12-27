import dns from 'node:dns';
import mongoose from 'mongoose';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const DB_NAME = 'taskflow';
const LOOPBACK_DNS = new Set(['127.0.0.1', '::1']);

const sanitizeErrorMessage = (message = '') =>
  String(message).replace(/mongodb(\+srv)?:\/\/\S+/gi, '[REDACTED_URI]');

const ensureSrvDnsServers = (mongoUri) => {
  if (!mongoUri.startsWith('mongodb+srv://')) return;

  const currentServers = dns.getServers();
  const onlyLoopback =
    currentServers.length === 0 || currentServers.every((server) => LOOPBACK_DNS.has(server));

  if (onlyLoopback) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    console.warn(
      '[Database] Loopback-only DNS detected for mongodb+srv; using public DNS resolvers (8.8.8.8, 1.1.1.1).'
    );
  }
};

export const getDatabaseStatus = () => DB_STATES[mongoose.connection.readyState] || 'unknown';

let listenersRegistered = false;

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('disconnected', () => {
    console.warn('[Database] MongoDB disconnected.');
  });

  mongoose.connection.on('error', (error) => {
    console.error(`[Database] MongoDB runtime error: ${sanitizeErrorMessage(error.message)}`);
  });
};

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri || !mongoUri.trim()) {
    console.warn(
      '[Database] MONGODB_URI is not set in server/.env. Starting server without a database connection.'
    );
    return null;
  }

  const trimmedUri = mongoUri.trim();
  ensureSrvDnsServers(trimmedUri);
  registerConnectionListeners();

  try {
    const conn = await mongoose.connect(trimmedUri, {
      dbName: DB_NAME,
      serverSelectionTimeoutMS: 10000,
    });

    console.log(
      `[Database] MongoDB Atlas connected successfully (host: ${conn.connection.host}, db: ${conn.connection.name})`
    );
    return conn;
  } catch (error) {
    console.error(
      `[Database] MongoDB connection failed: ${sanitizeErrorMessage(error.message)}`
    );
    return null;
  }
};

export default connectDB;
