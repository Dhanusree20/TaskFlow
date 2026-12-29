import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import connectDB, { getDatabaseStatus } from './config/db.js';
import { checkSupabaseHealth } from './config/supabase.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

const normalizeOrigin = (url = '') => url.trim().replace(/\/+$/, '');
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

// Trust Render / reverse-proxy TLS headers for secure cookies
app.set('trust proxy', 1);

// Security and parsing middleware
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'TaskFlow API is running',
    health: '/api/health',
  });
});

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

const startServer = async () => {
  await connectDB();
  const supabaseStatus = await checkSupabaseHealth();

  const server = app.listen(PORT, () => {
    console.log(
      `[TaskFlow Server] Running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT} (mongodb: ${getDatabaseStatus()}, supabase: ${supabaseStatus})`
    );
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[TaskFlow Server] Port ${PORT} is already in use. Exiting duplicate instance.`);
      process.exit(1);
    }
    console.error(`[TaskFlow Server] Startup error: ${error.message}`);
    process.exit(1);
  });
};

startServer();
