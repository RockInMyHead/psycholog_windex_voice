const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { generalLimiter, aiLimiter, paymentLimiter, authLimiter, uploadLimiter } = require('./middlewares/rateLimit');
const axios = require('axios');
const https = require('https');
const fs = require('fs');
const path = require('path');
const cookieParser = require('cookie-parser');
const { HttpsProxyAgent } = require('https-proxy-agent');
const multer = require('multer');
const FormData = require('form-data');
const OpenAI = require('openai');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const WebSocket = require('ws');
require('dotenv').config();

// Debug: check if OpenAI key is loaded
console.log('OpenAI API key loaded:', process.env.OPENAI_API_KEY ? 'YES (' + process.env.OPENAI_API_KEY.substring(0, 10) + '...)' : 'NO');
console.log('All env vars with OPENAI:', Object.keys(process.env).filter(k => k.includes('OPENAI')));

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegPath);

// Configure Multer for memory storage
const upload = multer({ storage: multer.memoryStorage() });

// Import database services
const { userService, chatService, audioCallService, meditationService, quoteService, userStatsService, subscriptionService, memoryService, userProfileService, accessService, sessionService, _ensureUserPasswordColumn, db, schema, sqlite } = require('./database');
const logger = require('./logger');

// Import middlewares
const requestIdMiddleware = require('./middlewares/requestId');
const errorHandler = require('./middlewares/errorHandler');
const metrics = require('./metrics');
const { validateBody } = require('./middlewares/validate');

// Import validation schemas
const {
  chatMessageSchema,
  audioTranscriptionSchema,
  audioSpeechSchema,
  paymentCreateSchema
} = require('./validators/schemas');

// Import module routes
const walletRoutes = require('./modules/wallet/wallet.routes');
const subscriptionsRoutes = require('./modules/subscriptions/subscriptions.routes');
const paymentsRoutes = require('./modules/payments/payments.routes');
const chatRoutes = require('./modules/chat/chat.routes');
const memoryRoutes = require('./modules/memory/memory.routes');
const audioCallsRoutes = require('./modules/audioCalls/audioCalls.routes');
const voiceSessionsRoutes = require('./modules/voice-sessions/voice-sessions.routes');
const audioRoutes = require('./modules/audio/audio.routes');
const usersRoutes = require('./modules/users/users.routes');
const profilesRoutes = require('./modules/profiles/profiles.routes');
const quotesRoutes = require('./modules/quotes/quotes.routes');
const meditationsRoutes = require('./modules/meditations/meditations.routes');
const statsRoutes = require('./modules/stats/stats.routes');
const accessRoutes = require('./modules/access/access.routes');

// Audio conversion function
const convertAudioToWav = (inputBuffer, inputFormat) => {
  return new Promise((resolve, reject) => {
    const tempInputPath = path.join(__dirname, `temp_input_${Date.now()}.${inputFormat}`);
    const tempOutputPath = path.join(__dirname, `temp_output_${Date.now()}.wav`);

    console.log(`[FFMPEG] Starting conversion: ${inputFormat} -> WAV`);
    console.log(`[FFMPEG] Input file: ${tempInputPath}, size: ${inputBuffer.length} bytes`);
    console.log(`[FFMPEG] Output file: ${tempOutputPath}`);

    try {
      // Write input buffer to temp file
      fs.writeFileSync(tempInputPath, inputBuffer);
      console.log(`[FFMPEG] Input file written successfully`);
    } catch (writeError) {
      console.log(`[FFMPEG] Failed to write input file: ${writeError.message}`);
      reject(writeError);
      return;
    }

    // Special handling for webm files
    const ffmpegCommand = ffmpeg(tempInputPath);

    if (inputFormat === 'webm') {
      console.log(`[FFMPEG] Using webm-specific settings`);
      ffmpegCommand
        .inputOptions(['-f', 'webm']) // Force webm format
        .toFormat('wav')
        .audioCodec('pcm_s16le')
        .audioChannels(1)
        .audioFrequency(16000);
    } else {
      ffmpegCommand
        .inputFormat(inputFormat)
        .toFormat('wav')
        .audioCodec('pcm_s16le')
        .audioChannels(1)
        .audioFrequency(16000);
    }

    ffmpegCommand
      .on('start', (commandLine) => {
        console.log(`[FFMPEG] Spawned FFmpeg with command: ${commandLine}`);
      })
      .on('progress', (progress) => {
        console.log(`[FFMPEG] Processing: ${progress.percent}% done`);
      })
      .on('end', () => {
        console.log(`[FFMPEG] Conversion completed successfully`);
        try {
          const outputBuffer = fs.readFileSync(tempOutputPath);
          console.log(`[FFMPEG] Output file read: ${outputBuffer.length} bytes`);

          // Clean up temp files
          fs.unlinkSync(tempInputPath);
          fs.unlinkSync(tempOutputPath);
          console.log(`[FFMPEG] Temp files cleaned up`);

          resolve(outputBuffer);
        } catch (error) {
          console.log(`[FFMPEG] Failed to read output file: ${error.message}`);
          reject(error);
        }
      })
      .on('error', (err) => {
        console.log(`[FFMPEG] Conversion failed: ${err.message}`);

        // Clean up temp files on error
        try {
          if (fs.existsSync(tempInputPath)) fs.unlinkSync(tempInputPath);
          if (fs.existsSync(tempOutputPath)) fs.unlinkSync(tempOutputPath);
          console.log(`[FFMPEG] Temp files cleaned up after error`);
        } catch (cleanupError) {
          console.log(`[FFMPEG] Failed to cleanup temp files: ${cleanupError.message}`);
        }
        reject(err);
      })
      .save(tempOutputPath);
  });
};

// Alternative conversion function specifically for webm files
const convertAudioToWavAlternative = (inputBuffer) => {
  return new Promise((resolve, reject) => {
    const tempInputPath = path.join(__dirname, `temp_alt_input_${Date.now()}.webm`);
    const tempOutputPath = path.join(__dirname, `temp_alt_output_${Date.now()}.wav`);

    console.log(`[FFMPEG-ALT] Starting alternative webm->wav conversion`);
    console.log(`[FFMPEG-ALT] Input: ${tempInputPath}, Output: ${tempOutputPath}`);

    try {
      fs.writeFileSync(tempInputPath, inputBuffer);
      console.log(`[FFMPEG-ALT] Input file written`);
    } catch (writeError) {
      console.log(`[FFMPEG-ALT] Failed to write input: ${writeError.message}`);
      reject(writeError);
      return;
    }

    // Try with different FFmpeg options for webm
    ffmpeg(tempInputPath)
      .inputOptions(['-f', 'matroska,webm', '-err_detect', 'ignore_err']) // More permissive webm parsing
      .toFormat('wav')
      .audioCodec('pcm_s16le')
      .audioChannels(1)
      .audioFrequency(16000)
      .outputOptions(['-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1']) // Explicit output options
      .on('start', (commandLine) => {
        console.log(`[FFMPEG-ALT] Command: ${commandLine}`);
      })
      .on('end', () => {
        console.log(`[FFMPEG-ALT] Alternative conversion successful`);
        try {
          const outputBuffer = fs.readFileSync(tempOutputPath);
          console.log(`[FFMPEG-ALT] Output file read: ${outputBuffer.length} bytes`);

          fs.unlinkSync(tempInputPath);
          fs.unlinkSync(tempOutputPath);
          console.log(`[FFMPEG-ALT] Temp files cleaned up`);

          resolve(outputBuffer);
        } catch (error) {
          console.log(`[FFMPEG-ALT] Failed to read output: ${error.message}`);
          reject(error);
        }
      })
      .on('error', (err) => {
        console.log(`[FFMPEG-ALT] Alternative conversion failed: ${err.message}`);

        try {
          if (fs.existsSync(tempInputPath)) fs.unlinkSync(tempInputPath);
          if (fs.existsSync(tempOutputPath)) fs.unlinkSync(tempOutputPath);
          console.log(`[FFMPEG-ALT] Temp files cleaned up after error`);
        } catch (cleanupError) {
          console.log(`[FFMPEG-ALT] Failed to cleanup: ${cleanupError.message}`);
        }
        reject(err);
      })
      .save(tempOutputPath);
  });
};

// Initialize database function
async function initializeDatabase() {
  try {
    logger.info('DB', 'Initializing database...');

    // Create tables if they don't exist
    const createTablesSQL = `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        avatar TEXT,
        password_hash TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        message_count INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        content TEXT NOT NULL,
        role TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        FOREIGN KEY (session_id) REFERENCES chat_sessions(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS audio_calls (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        duration INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'completed',
        notes TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS meditation_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        meditation_title TEXT NOT NULL,
        duration INTEGER NOT NULL,
        completed_at INTEGER NOT NULL,
        rating INTEGER,
        notes TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS quotes (
        id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        author TEXT NOT NULL,
        category TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS quote_views (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        quote_id TEXT NOT NULL,
        viewed_at INTEGER NOT NULL,
        liked INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (quote_id) REFERENCES quotes(id)
      );

      CREATE TABLE IF NOT EXISTS user_stats (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        total_chat_sessions INTEGER NOT NULL DEFAULT 0,
        total_audio_calls INTEGER NOT NULL DEFAULT 0,
        total_meditation_minutes INTEGER NOT NULL DEFAULT 0,
        total_quotes_viewed INTEGER NOT NULL DEFAULT 0,
        last_activity INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS subscriptions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        plan TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        yookassa_payment_id TEXT,
        started_at INTEGER NOT NULL,
        expires_at INTEGER,
        auto_renew INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        audio_sessions_limit INTEGER,
        audio_sessions_used INTEGER DEFAULT 0,
        last_audio_reset_at INTEGER,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS wallets (
        user_id TEXT PRIMARY KEY,
        balance INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS wallet_transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        meta TEXT,
        idempotency_key TEXT UNIQUE,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS conversation_history (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        session_id TEXT,
        session_type TEXT NOT NULL,
        user_message TEXT NOT NULL,
        assistant_message TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS user_profiles (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        personality_traits TEXT,
        communication_style TEXT,
        current_concerns TEXT,
        emotional_state TEXT,
        stress_triggers TEXT,
        interests TEXT,
        dislikes TEXT,
        "values" TEXT,
        work_life TEXT,
        relationships TEXT,
        family TEXT,
        health TEXT,
        discussed_topics TEXT,
        recurring_themes TEXT,
        session_count INTEGER DEFAULT 0,
        last_session_date INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

    `;

    // Execute the SQL to create tables
    sqlite.exec(createTablesSQL);

  // Ensure password_hash column exists for legacy databases
  _ensureUserPasswordColumn();

    // Добавляем новые поля в таблицу subscriptions, если они не существуют
    try {
      sqlite.exec('ALTER TABLE subscriptions ADD COLUMN meditation_access INTEGER DEFAULT 0;');
    } catch (error) {
      // Игнорируем ошибку, если колонка уже существует
      if (!error.message.includes('duplicate column name')) {
        throw error;
      }
    }

    try {
      sqlite.exec('ALTER TABLE subscriptions ADD COLUMN free_sessions_remaining INTEGER DEFAULT 0;');
    } catch (error) {
      // Игнорируем ошибку, если колонка уже существует
      if (!error.message.includes('duplicate column name')) {
        throw error;
      }
    }

    // Create sessions table
    try {
      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          created_at INTEGER NOT NULL,
          last_accessed_at INTEGER NOT NULL,
          ip_address TEXT,
          user_agent TEXT,
          FOREIGN KEY (user_id) REFERENCES users(id)
        );
      `);
    } catch (error) {
      if (!error.message.includes('already exists')) {
        throw error;
      }
    }

    logger.info('DB', 'Database tables created successfully!');

    // Check if quotes already exist
    const existingQuotes = await db.select().from(schema.quotes).limit(1);
    if (existingQuotes.length === 0) {
      // Add default quotes
      const defaultQuotes = [
        { text: "Единственный способ сделать что-то хорошо — полюбить то, что вы делаете.", author: "Стив Джобс", category: "Мотивация" },
        { text: "Жизнь — это то, что происходит с вами, пока вы строите другие планы.", author: "Джон Леннон", category: "Жизнь" },
        { text: "Путь в тысячу миль начинается с первого шага.", author: "Лао-цзы", category: "Начинания" },
        { text: "Не важно, как медленно вы идете, главное — не останавливаться.", author: "Конфуций", category: "Настойчивость" },
        { text: "Счастье — это не цель, а способ жить.", author: "Далай-лама", category: "Счастье" }
      ];

      for (const quote of defaultQuotes) {
        // Generate a proper ID using the same format as createId from @paralleldrive/cuid2
        const quoteId = `quote_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
        await db.insert(schema.quotes).values({
          id: quoteId,
          ...quote,
          createdAt: new Date().getTime(),
        });
      }

      logger.info('DB', 'Default quotes seeded successfully!');
    }

    logger.info('DB', 'Database initialized successfully!');
  } catch (error) {
    logger.error('DB', 'Ошибка initialization', error);
    console.error('Database initialization error details:', error);
    throw error;
  }
}

const app = express();
const PORT = process.env.PORT || 1033;
// USE_HTTPS should be explicitly set, not auto-enabled in production
// In production, SSL is usually handled by Nginx reverse proxy, not Node.js
const USE_HTTPS = process.env.USE_HTTPS === 'true';

// Trust proxy for proper IP detection behind nginx/reverse proxy
app.set('trust proxy', 1);

// API versioning
const API_VERSION = 'v1';
const API_PREFIX = `/api/${API_VERSION}`;

// Helper for session cookie with proper flags for ngrok/https
function setSessionCookie(req, res, sessionId) {
  // For ngrok / reverse proxy req.secure may be false — check x-forwarded-proto
  const xfProto = (req.headers['x-forwarded-proto'] || '').toString();
  const isHttps = req.secure || xfProto === 'https';

  res.cookie('sessionId', sessionId, {
    httpOnly: true,
    secure: isHttps,                 // ngrok => true
    sameSite: isHttps ? 'none' : 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    path: '/',
  });
}

/**
 * Хелпер для стандартизированного успешного ответа API
 * @param {Object} res - Express response object
 * @param {any} data - Данные для ответа
 * @param {number} status - HTTP статус (по умолчанию 200)
 */
function sendSuccess(res, data, status = 200) {
  const requestId = res.req.requestId;
  res.status(status).json({
    ok: true,
    data,
    requestId
  });
}

// CORS Configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
  : ['http://localhost:5173', 'http://localhost:8000', 'http://localhost:3000']; // Default for development

// Helper function for origin validation
function isAllowedOrigin(origin) {
  if (!origin) return true; // Allow requests with no origin (mobile apps, etc.)

  // TEMPORARY: Allow all localhost origins for testing
  if (origin.startsWith('http://localhost:')) return true;

  // Exact match
  if (allowedOrigins.includes(origin)) return true;

  // In development, allow ngrok domains
  if (process.env.NODE_ENV === 'development') {
    if (/^https:\/\/[a-z0-9-]+\.ngrok-free\.dev$/i.test(origin)) return true;
    if (/^https:\/\/[a-z0-9-]+\.ngrok\.io$/i.test(origin)) return true;
  }

  return false;
}

// CORS middleware (TEMPORARY: allow all for testing)
app.use(cors({
  origin: true, // Allow all origins for testing
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Handle preflight OPTIONS requests
app.options('*', cors({
  origin: function (origin, callback) {
    callback(null, isAllowedOrigin(origin));
  },
  credentials: true
}));

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"], // Allow inline scripts for now
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.openai.com"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false, // Disable for audio/video
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// Rate limiting
if (process.env.NODE_ENV !== 'development') {
  app.use('/api', generalLimiter); // General limit for all API routes
  // app.use('/api/chat', aiLimiter); // Strict limit for chat/AI operations - temporarily disabled
  app.use('/api/audio', aiLimiter); // Strict limit for audio operations
  app.use('/api/payments', paymentLimiter); // Strict limit for payments
  app.use('/api/auth', authLimiter); // Strict limit for auth operations
} else {
  console.log('[Server] Rate limiting disabled in development mode');
}

app.use(express.json());
app.use(cookieParser());

// Request ID middleware (должен быть самым первым)
// Request ID middleware (генерация requestId)
app.use(requestIdMiddleware);

// HTTP request logging middleware
app.use((req, res, next) => {
  console.log(`[GLOBAL] ${req.method} ${req.path} from ${req.ip}`);
  const startTime = Date.now();

  // Логируем входящий запрос
  logger.structuredLog('info', 'http', 'Request received', req);

  // Перехватываем завершение ответа
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const level = res.statusCode >= 400 ? 'warn' : 'info';

    logger.structuredLog(level, 'http', 'Request completed', req, {
      status: res.statusCode,
      durationMs: duration,
      contentLength: res.get('Content-Length')
    });
  });

  next();
});

// Metrics middleware
app.use(metrics.middleware);

// API versioning middleware disabled - using direct /api paths
// app.use('/api', (req, res, next) => {
//   // Skip if already using /api/v1/*
//   if (req.path.startsWith(`/${API_VERSION}`)) {
//     return next();
//   }
//
//   // Redirect to v1 for backward compatibility
//   const newPath = `/${API_VERSION}${req.path}`;
//   console.log(`[${req.requestId}] API redirect: ${req.path} -> ${newPath}`);
//   req.url = newPath;
//   next();
// });

// Session middleware - check and refresh session on each request
const sessionMiddleware = async (req, res, next) => {
  const sessionId = req.cookies?.sessionId;
  
  if (sessionId) {
    try {
      const session = await sessionService.getSession(sessionId);
      if (session) {
        // Session is valid, attach user to request
        req.session = session;
        req.userId = session.userId;
        req.user = { id: session.userId };
        
        // Update last accessed time
        await sessionService.touchSession(sessionId);
      } else {
        // Session expired or invalid, clear cookie
        res.clearCookie('sessionId');
      }
    } catch (error) {
      console.error(`[${req.requestId}] [Session Middleware] Error checking session:`, error);
      res.clearCookie('sessionId');
    }
  }
  
  next();
};

// Apply session middleware to all routes
app.use(sessionMiddleware);

// Proxy configuration
const proxyConfig = {
  host: process.env.PROXY_HOST || '185.68.186.158',
  port: process.env.PROXY_PORT || 8000,
  username: process.env.PROXY_USERNAME || '7BwWCS',
  password: process.env.PROXY_PASSWORD || 'BBBvb6'
};

const useProxy = process.env.USE_PROXY === 'true';

// Initialize OpenAI client (after proxy flags are defined)
const openai = new OpenAI({
  apiKey: process.env.VITE_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
  ...(useProxy ? {
    httpAgent: new HttpsProxyAgent(`http://${encodeURIComponent(proxyConfig.username)}:${encodeURIComponent(proxyConfig.password)}@${proxyConfig.host}:${proxyConfig.port}`)
  } : {})
});

// Create axios instance with proxy
const createAxiosInstance = () => {
  let agent = undefined;

  if (useProxy) {
    // HttpsProxyAgent requires a full URL string with authentication
    const proxyUrl = `http://${encodeURIComponent(proxyConfig.username)}:${encodeURIComponent(proxyConfig.password)}@${proxyConfig.host}:${proxyConfig.port}`;
    agent = new HttpsProxyAgent(proxyUrl);
    logger.debug('PROXY', `Using proxy: ${proxyConfig.host}:${proxyConfig.port}`);
  } else {
    logger.debug('PROXY', 'Direct connection to OpenAI (no proxy)');
  }

  const instance = axios.create({
    httpsAgent: agent,
    headers: {
      'Authorization': `Bearer ${process.env.VITE_OPENAI_API_KEY || process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
      'X-Forwarded-For': 'client'
    },
    timeout: 5000
  });

  // Add response interceptor for debugging
  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      logger.error('AXIOS', `Request failed: ${error.config?.method?.toUpperCase()} ${error.config?.url}`, {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        proxyUsed: useProxy
      });
      return Promise.reject(error);
    }
  );

  return instance;
};

// Mount module routes
app.use('/api/wallet', walletRoutes);
app.use('/api/subscriptions', subscriptionsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/memory', memoryRoutes);
app.use('/api/audio-calls', audioCallsRoutes);
app.use('/api/voice-sessions', voiceSessionsRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/user-profiles', profilesRoutes);
app.use('/api/quotes', quotesRoutes);
app.use('/api/meditations', meditationsRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/access', accessRoutes);

// Chat completions endpoint
app.post('/api/chat/completions', async (req, res) => {
  try {
    const axiosInstance = createAxiosInstance();

    const body = req.body || {};
    const msgCount = Array.isArray(body.messages) ? body.messages.length : 0;
    const model = body.model || 'unknown';

    logger.debug('CHAT', `Sending chat completion | model=${model} | messages=${msgCount} | max_tokens=${body.max_tokens || 'default'} | temperature=${body.temperature ?? 'default'}`);

    const response = await axiosInstance.post('https://api.openai.com/v1/chat/completions', body, {
      timeout: 30000 // allow longer for audio/TTS use-cases
    });
    res.json(response.data);
  } catch (error) {
    logger.error('CHAT', `Chat completion failed: ${error.message}`, {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      proxyUsed: useProxy,
      requestSummary: {
        model: req.body?.model,
        messages: Array.isArray(req.body?.messages) ? req.body.messages.length : 0,
        max_tokens: req.body?.max_tokens,
        temperature: req.body?.temperature
      }
    });

    logger.openai.error('chat completion', error);
    res.status(error.response?.status || 500).json({
      error: error.response?.data || { message: error.message }
    });
  }
});



// Models endpoint
app.get('/api/models', async (req, res) => {
  try {
    const axiosInstance = createAxiosInstance();
    const response = await axiosInstance.get('https://api.openai.com/v1/models');
    res.json(response.data);
  } catch (error) {
    logger.openai.error('models request', error);
    res.status(error.response?.status || 500).json({
      error: error.response?.data || { message: error.message }
    });
  }
});

// Test OpenAI transcription endpoint
app.post('/api/test-transcription', upload.single('file'), async (req, res) => {
  let convertedBuffer = null;

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    logger.info('TEST', `Testing transcription with file: ${req.file.originalname}, size: ${req.file.size}, type: ${req.file.mimetype}`);

    const axiosInstance = createAxiosInstance();

    let audioBuffer = req.file.buffer;
    let filename = 'test.mp4';
    let mimetype = 'audio/mp4';

    // Convert MP4 to WAV for testing
    if (req.file.mimetype === 'audio/mp4') {
      logger.info('TEST', 'Converting MP4 to WAV for testing...');
      try {
        convertedBuffer = await convertAudioToWav(req.file.buffer, 'mp4');
        audioBuffer = convertedBuffer;
        filename = 'test.wav';
        mimetype = 'audio/wav';
        logger.info('TEST', `Conversion successful: ${convertedBuffer.length} bytes`);
      } catch (conversionError) {
        logger.warn('TEST', `MP4 conversion failed: ${conversionError.message}`);
        // Continue with original
      }
    }

    // Create test form data
    const testFormData = new FormData();
    testFormData.append('file', audioBuffer, {
      filename: filename,
      contentType: mimetype
    });
    testFormData.append('model', 'whisper-1');
    testFormData.append('language', 'ru');

    logger.info('TEST', `Sending test request to OpenAI with ${mimetype}...`);

    const response = await axiosInstance.post('https://api.openai.com/v1/audio/transcriptions', testFormData, {
      headers: {
        ...testFormData.getHeaders(),
        'Content-Type': undefined
      },
      timeout: 30000
    });

    logger.info('TEST', 'Test successful!');
    res.json({
      success: true,
      transcription: response.data,
      fileInfo: {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        converted: convertedBuffer !== null,
        finalType: mimetype
      }
    });

  } catch (error) {
    logger.error('TEST', `Test failed: ${error.message}`, {
      status: error.response?.status,
      data: error.response?.data,
      proxyUsed: useProxy,
      converted: convertedBuffer !== null
    });

    res.status(500).json({
      success: false,
      error: error.message,
      details: error.response?.data,
      proxyUsed: useProxy,
      converted: convertedBuffer !== null
    });
  }
});

// Database API endpoints
function sanitizeUser(user) {
  if (!user) return user;
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

// Auth endpoints
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body || {};

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, name, and password are required' });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const existingUser = await userService.getUserByEmail(email);
    if (existingUser && existingUser.passwordHash) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    let user = existingUser;
    if (existingUser && !existingUser.passwordHash) {
      user = await userService.setPassword(existingUser.id, password);
      if (name && name !== existingUser.name) {
        user = await userService.updateUser(existingUser.id, { name });
      }
    } else {
      user = await userService.createUser(email, name, password);
    }

    // ✅ CREATE 3-DAY TRIAL SUBSCRIPTION for new users
    if (!existingUser) {
      try {
        const { subscriptionService } = require('./database');
        const subscriptionId = await subscriptionService.createSubscription(user.id, 'trial_3_days', null);
        console.log('3-day trial subscription created for new user:', user.id, 'subscription:', subscriptionId);
      } catch (error) {
        console.error('Error creating trial subscription for new user:', error);
        // Don't fail registration if subscription creation fails
      }
    }

    // ✅ CREATE SESSION (autologin)
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent');
    const session = await sessionService.createSession(user.id, ipAddress, userAgent);

    // ✅ SET COOKIE with proper flags for ngrok/https
    setSessionCookie(req, res, session.sessionId);

    return res.status(existingUser ? 200 : 201).json({
      user: sanitizeUser(user),
      sessionId: session.sessionId
    });

  } catch (error) {
    console.error('[Auth] Error registering user:', error);
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await userService.verifyCredentials(email, password);
    if (!user) {
      const existingUser = await userService.getUserByEmail(email);
      if (existingUser && !existingUser.passwordHash) {
        return res.status(400).json({ error: 'Account does not have a password set. Please register again to set one.' });
      }
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Create session for logged in user
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent');
    const session = await sessionService.createSession(user.id, ipAddress, userAgent);

    // Set HTTP-only cookie with session ID
    res.cookie('sessionId', session.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });

    res.json({ 
      user: sanitizeUser(user),
      sessionId: session.sessionId 
    });
  } catch (error) {
    console.error('[Auth] Error during login:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const sessionId = req.cookies?.sessionId;
    if (sessionId) {
      await sessionService.deleteSession(sessionId);
    }
    res.clearCookie('sessionId');
    res.status(204).send();
  } catch (error) {
    console.error('[Auth] Error during logout:', error);
    res.status(500).json({ error: error.message });
  }
});

// Session endpoints
app.get('/api/auth/session', async (req, res) => {
  console.log('[DEBUG] /api/auth/session route hit');
  try {
    const sessionId = req.cookies?.sessionId;
    if (!sessionId) {
      return res.status(401).json({ error: 'No session found' });
    }

    let session;
    try {
      session = await sessionService.getSession(sessionId);
    } catch (e) {
      // Любая ошибка чтения сессии => считаем сессию невалидной
      console.error(`[${req.requestId}] getSession failed:`, e);
      res.clearCookie('sessionId');
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    if (!session) {
      res.clearCookie('sessionId');
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    // Update last accessed time
    try {
      await sessionService.touchSession(sessionId);
    } catch (e) {
      console.error(`[${req.requestId}] touchSession failed:`, e);
      // Не критично, продолжаем
    }

    // Get user data
    const user = await userService.getUserById(session.userId);
    if (!user) {
      // User not found - session is invalid, clean it up
      await sessionService.deleteSession(sessionId);
      res.clearCookie('sessionId');
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    res.json({
      user: sanitizeUser(user),
      session: {
        sessionId: session.sessionId ?? session.id,
        expiresAt: session.expiresAt
      }
    });
  } catch (error) {
    console.error(`[${req.requestId}] /api/auth/session fatal:`, error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/auth/sessions', async (req, res) => {
  try {
    const sessionId = req.cookies?.sessionId;
    if (!sessionId) {
      return res.status(401).json({ error: 'No session found' });
    }

    const session = await sessionService.getSession(sessionId);
    if (!session) {
      res.clearCookie('sessionId');
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    const sessions = await sessionService.getUserSessions(session.userId);
    res.json({ sessions });
  } catch (error) {
    console.error('[Session] Error getting sessions:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/auth/sessions/:sessionId', async (req, res) => {
  try {
    const currentSessionId = req.cookies?.sessionId;
    const { sessionId } = req.params;

    if (!currentSessionId) {
      return res.status(401).json({ error: 'No session found' });
    }

    const currentSession = await sessionService.getSession(currentSessionId);
    if (!currentSession) {
      res.clearCookie('sessionId');
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    // Get the session to delete
    const sessionToDelete = await sessionService.getSession(sessionId);
    if (!sessionToDelete) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Make sure user can only delete their own sessions
    if (sessionToDelete.userId !== currentSession.userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await sessionService.deleteSession(sessionId);
    res.status(204).send();
  } catch (error) {
    console.error('[Session] Error deleting session:', error);
    res.status(500).json({ error: error.message });
  }
});


// User endpoints
app.post('/api/users', async (req, res) => {
  try {
    const { email, name } = req.body;
    const user = await userService.getOrCreateUser(email, name);
    res.json(sanitizeUser(user));
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await userService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(sanitizeUser(user));
  } catch (error) {
    console.error('Error getting user:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await userService.updateUser(userId, req.body);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(sanitizeUser(user));
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: error.message });
  }
});

// Chat endpoints
app.post('/api/chat/sessions', async (req, res) => {
  try {
    const { userId, title } = req.body;
    const session = await chatService.createChatSession(userId, title);
    res.json(session);
  } catch (error) {
    console.error('Error creating chat session:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/chat/sessions/:sessionId/end', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await chatService.endChatSession(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (error) {
    console.error('Error ending chat session:', error);
    res.status(500).json({ error: error.message });
  }
});

// Chat routes are handled by chat.routes.js


// Meditation endpoints
app.post('/api/meditations', async (req, res) => {
  try {
    const { userId, meditationTitle, duration, rating, notes } = req.body;
    const session = await meditationService.createMeditationSession(userId, meditationTitle, duration, rating, notes);
    res.json(session);
  } catch (error) {
    console.error('Error creating meditation session:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/users/:userId/meditations', async (req, res) => {
  try {
    const { userId } = req.params;
    const limit = parseInt(req.query.limit) || 20;
    const sessions = await meditationService.getUserMeditationSessions(userId, limit);
    res.json(sessions);
  } catch (error) {
    console.error('Error getting user meditation sessions:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/users/:userId/meditations/stats', async (req, res) => {
  try {
    const { userId } = req.params;
    const stats = await meditationService.getUserMeditationStats(userId);
    res.json(stats);
  } catch (error) {
    console.error('Error getting user meditation stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// Wallet routes moved to modules/wallet/wallet.routes.js

app.get('/api/users/:userId/subscription', async (req, res) => {
  try {
    const { userId } = req.params;
    const subscription = await subscriptionService.getUserSubscription(userId);
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    res.json(subscription);
  } catch (error) {
    console.error('Error getting user subscription:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/users/:userId/audio-session-info', async (req, res) => {
  try {
    const { userId } = req.params;
    const info = await subscriptionService.getAudioSessionInfo(userId);
    res.json(info);
  } catch (error) {
    console.error('Error getting audio session info:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/users/:userId/record-audio-session', async (req, res) => {
  try {
    const { userId } = req.params;
    const result = await subscriptionService.recordAudioSession(userId);
    res.json(result);
  } catch (error) {
    console.error('Error recording audio session:', error);
    res.status(500).json({ error: error.message });
  }
});

// Memory endpoints
app.get('/api/memory/:userId/:type', async (req, res) => {
  try {
    const { userId, type } = req.params;
    const memory = await memoryService.getMemory(userId, type);
    res.json({ memory });
  } catch (error) {
    console.error('Error getting memory:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/memory/:userId/:type/append', async (req, res) => {
  try {
    const { userId, type } = req.params;
    const { sessionId, userMessage, assistantMessage } = req.body;
    const updatedMemory = await memoryService.appendMemory(userId, type, sessionId, userMessage, assistantMessage);
    res.json({ memory: updatedMemory });
  } catch (error) {
    console.error('Error appending memory:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/memory/:userId/:type', async (req, res) => {
  try {
    const { userId, type } = req.params;
    await memoryService.clearMemory(userId, type);
    res.json({ success: true });
  } catch (error) {
    console.error('Error clearing memory:', error);
    res.status(500).json({ error: error.message });
  }
});

// User Profile endpoints - структурированная память психолога
app.get('/api/user-profiles/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const profile = await userProfileService.getUserProfile(userId);
    res.json({ profile });
  } catch (error) {
    console.error('Error getting user profile:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/user-profiles/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const updates = req.body;
    const updatedProfile = await userProfileService.updateUserProfile(userId, updates);
    res.json({ profile: updatedProfile });
  } catch (error) {
    console.error('Error updating user profile:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/user-profiles/:userId/increment-session', async (req, res) => {
  try {
    const { userId } = req.params;
    const updatedProfile = await userProfileService.incrementSessionCount(userId);
    res.json({ profile: updatedProfile });
  } catch (error) {
    console.error('Error incrementing session count:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/user-profiles/:userId/add-topic', async (req, res) => {
  try {
    const { userId } = req.params;
    const { topic } = req.body;
    const updatedProfile = await userProfileService.addDiscussedTopic(userId, topic);
    res.json({ profile: updatedProfile });
  } catch (error) {
    console.error('Error adding discussed topic:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/user-profiles/:userId/emotional-state', async (req, res) => {
  try {
    const { userId } = req.params;
    const { emotionalState } = req.body;
    const updatedProfile = await userProfileService.updateEmotionalState(userId, emotionalState);
    res.json({ profile: updatedProfile });
  } catch (error) {
    console.error('Error updating emotional state:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/user-profiles/:userId/concerns', async (req, res) => {
  try {
    const { userId } = req.params;
    const { concerns } = req.body;
    const updatedProfile = await userProfileService.updateCurrentConcerns(userId, concerns);
    res.json({ profile: updatedProfile });
  } catch (error) {
    console.error('Error updating current concerns:', error);
    res.status(500).json({ error: error.message });
  }
});

// Payment routes moved to modules/payments/payments.routes.js

// Payment routes moved to modules/payments/payments.routes.js

// Access control endpoints
app.get('/api/users/:userId/audio-access', async (req, res) => {
  try {
    const { userId } = req.params;
    const access = await accessService.checkAudioAccess(userId);
    res.json(access);
  } catch (error) {
    console.error('Error checking audio access:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/users/:userId/meditation-access', async (req, res) => {
  try {
    const { userId } = req.params;
    const access = await accessService.checkMeditationAccess(userId);
    res.json(access);
  } catch (error) {
    console.error('Error checking meditation access:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/users/:userId/use-audio-session', async (req, res) => {
  try {
    const { userId } = req.params;
    const success = await accessService.useAudioSession(userId);
    res.json({ success });
  } catch (error) {
    console.error('Error using audio session:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/users/:userId/create-free-trial', async (req, res) => {
  try {
    const { userId } = req.params;
    const subscriptionId = await subscriptionService.createFreeTrialForNewUser(userId);

    if (subscriptionId) {
      res.json({ success: true, subscriptionId });
    } else {
      res.json({ success: false, reason: 'already_has_subscription' });
    }
  } catch (error) {
    console.error('Error creating free trial:', error);
    res.status(500).json({ error: error.message });
  }
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Psycholog API Server',
    status: 'running',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      openai: {
        chat: 'POST /api/chat/completions',
        transcription: 'POST /api/audio/transcriptions',
        speech: 'POST /api/audio/speech',
        models: 'GET /api/models'
      },
      users: 'GET /api/users/:userId',
      chat: 'POST /api/chat/sessions',
      audioCalls: 'POST /api/audio-calls',
      meditations: 'POST /api/meditations',
      quotes: 'GET /api/quotes',
      subscriptions: 'POST /api/subscriptions',
      wallet: {
        get: 'GET /api/wallet?userId=',
        topup: 'POST /api/wallet/topup',
        debit: 'POST /api/wallet/debit'
      }
    }
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Readiness check
app.get('/ready', async (req, res) => {
  try {
    // Проверяем подключение к БД
    const { db } = require('./db');
    await db.execute('SELECT 1');

    // Проверяем критические переменные окружения
    const requiredEnvVars = ['OPENAI_API_KEY'];
    const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

    if (missingVars.length > 0) {
      return res.status(503).json({
        status: 'not ready',
        reason: `Missing environment variables: ${missingVars.join(', ')}`
      });
    }

    res.json({
      status: 'ready',
      timestamp: new Date().toISOString(),
      db: 'connected',
      env: 'configured'
    });
  } catch (error) {
    logger.structuredLog('error', 'health', 'Readiness check failed', req, {
      error: error.message
    });

    res.status(503).json({
      status: 'not ready',
      reason: 'Database connection failed',
      timestamp: new Date().toISOString()
    });
  }
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  try {
    const metricsData = await metrics.getMetrics();
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.send(metricsData);
  } catch (error) {
    logger.structuredLog('error', 'metrics', 'Failed to collect metrics', req, {
      error: error.message
    });
    res.status(500).send('Error collecting metrics');
  }
});

// Error handling middleware (должен быть самым последним)
app.use(errorHandler);

// WebSocket proxy for Voice API
// allowlist для upstream (строго ограничить)
const ALLOWED_UPSTREAM_HOSTS = new Set([
  "176.109.109.217",
  // добавьте ваши домены/хосты
]);

function isAllowedUpstream(upstreamUrl) {
  try {
    const u = new URL(upstreamUrl);
    if (!(u.protocol === "ws:" || u.protocol === "wss:")) return false;
    if (!ALLOWED_UPSTREAM_HOSTS.has(u.hostname)) return false;
    // при желании — фиксируйте порт
    return true;
  } catch {
    return false;
  }
}

function normalizeUpstream(upstreamUrl) {
  try {
    const u = new URL(upstreamUrl);

    // STT backend принимает WS на любом пути, главное чтобы был token в query
    // НЕ меняем pathname - оставляем как есть (/v1/voice/ws или /)

    // Если upstream - это внешний IP этого же сервера, заменяем на localhost
    // Это необходимо из-за NAT (сервер не может подключиться к своему внешнему IP)
    if (u.hostname === '176.109.109.217') {
      u.hostname = '127.0.0.1';
    }

    return u.toString();
  } catch (e) {
    return upstreamUrl;
  }
}

function handleVoiceProxy(clientWs, req) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const token = url.searchParams.get("token");
  const upstream = url.searchParams.get("upstream");
  const sid = url.searchParams.get("sid");
  const agent = url.searchParams.get("agent");

  console.log("[VOICE-WS] client connected", { sid, agent, hasToken: !!token, upstream });

  if (!token || !upstream) {
    console.error("[VOICE-WS] Missing token or upstream");
    try { clientWs.close(1008, "Missing token/upstream"); } catch {}
    return;
  }

  // 1. Проверяем ИСХОДНЫЙ upstream (без модификаций) - безопасность ДО трансформаций
  if (!isAllowedUpstream(upstream)) {
    console.error("[VOICE-WS] Upstream not allowed:", upstream);
    try { clientWs.close(1008, "Bad upstream"); } catch {}
    return;
  }

  // 2. После проверки — нормализуем
  const upstreamNorm = normalizeUpstream(upstream);
  
  // 3. Добавляем token в query параметры (STT backend ожидает token в URL, не в headers)
  const upstreamUrl = new URL(upstreamNorm);
  upstreamUrl.searchParams.set("token", token);
  const upstreamWithToken = upstreamUrl.toString();
  
  console.log("[VOICE-WS] upstreamNorm:", upstreamNorm);
  console.log("[VOICE-WS] upstreamWithToken:", upstreamWithToken);

  let upstreamWs;
  let opened = false;

  // Таймаут на подключение к upstream (7 секунд)
  const connectTimeout = setTimeout(() => {
    if (!opened) {
      console.error("[VOICE-WS] upstream connect timeout");
      try { clientWs.close(1011, "Upstream connect timeout"); } catch {}
      try { upstreamWs?.terminate?.(); } catch {}
    }
  }, 7000);

  // Открываем upstream WS к STT (токен в URL query параметрах)
  upstreamWs = new WebSocket(upstreamWithToken, {
    handshakeTimeout: 7000,
  });

  // Настройки бинарного режима
  upstreamWs.binaryType = "arraybuffer";
  clientWs.binaryType = "arraybuffer";

  const closeSafe = (ws, code, reason) => {
    try { if (ws.readyState === WebSocket.OPEN) ws.close(code, reason); } catch {}
  };

  upstreamWs.on("open", () => {
    opened = true;
    clearTimeout(connectTimeout);
    console.log("[VOICE-WS] upstream OPEN", { upstream });
  });

  upstreamWs.on("message", (data, isBinary) => {
    // Прокидываем upstream -> client
    if (clientWs.readyState === WebSocket.OPEN) {
      try {
        // Логируем только текстовые сообщения для отладки
        if (!isBinary) {
          try {
            const msg = JSON.parse(data.toString());
            console.log("[VOICE-WS] upstream->client:", msg.event || msg.type || 'message');
          } catch {}
        } else {
          console.log("[VOICE-WS] upstream->client: binary data", data.length, "bytes");
        }
        clientWs.send(data, { binary: isBinary });
      } catch (e) {
        console.error("[VOICE-WS] Failed to send to client:", e.message);
      }
    }
  });

  clientWs.on("message", (data, isBinary) => {
    // Прокидываем client -> upstream
    if (upstreamWs.readyState === WebSocket.OPEN) {
      try {
        // Логируем только текстовые сообщения для отладки
        if (!isBinary) {
          try {
            const msg = JSON.parse(data.toString());
            console.log("[VOICE-WS] client->upstream:", msg.config ? 'config' : msg.chat || 'message');
          } catch {}
        } else {
          console.log("[VOICE-WS] client->upstream: binary data", data.length, "bytes");
        }
        upstreamWs.send(data, { binary: isBinary });
      } catch (e) {
        console.error("[VOICE-WS] Failed to send to upstream:", e.message);
      }
    }
  });

  upstreamWs.on("close", (code, reason) => {
    console.warn("[VOICE-WS] upstream CLOSE", code, reason?.toString());
    closeSafe(clientWs, code || 1011, reason?.toString() || "Upstream closed");
  });

  clientWs.on("close", (code, reason) => {
    console.warn("[VOICE-WS] client CLOSE", code, reason?.toString());
    closeSafe(upstreamWs, code || 1000, reason?.toString() || "Client closed");
  });

  upstreamWs.on("error", (e) => {
    console.error("[VOICE-WS] upstream ERROR", e?.message || e);
    closeSafe(clientWs, 1011, "Upstream error");
  });

  clientWs.on("error", (e) => {
    console.error("[VOICE-WS] client ERROR", e?.message || e);
    closeSafe(upstreamWs, 1011, "Client error");
  });
}

function setupWebSocketProxy(server) {
  const wss = new WebSocket.Server({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === "/voice-ws") {
      wss.handleUpgrade(req, socket, head, (ws) => handleVoiceProxy(ws, req));
      return;
    }
    socket.destroy();
  });

  console.log('[WS Proxy] WebSocket proxy configured to handle /voice-ws upgrades with upstream validation');
}

// Initialize database before starting server
initializeDatabase().then(() => {
  let server;

  if (USE_HTTPS) {
    // Start HTTPS server
    const httpsOptions = {
      key: fs.readFileSync(path.join(__dirname, 'key.pem')),
      cert: fs.readFileSync(path.join(__dirname, 'cert.pem'))
    };

    server = https.createServer(httpsOptions, app);
    server.listen(PORT, '0.0.0.0', () => {
      logger.server.started(PORT, 'HTTPS');
      if (useProxy) {
        logger.info('SERVER', `Proxy enabled: ${proxyConfig.host}:${proxyConfig.port}`);
      }
    });
  } else {
    // Start HTTP server
    server = app.listen(PORT, '0.0.0.0', () => {
      logger.server.started(PORT, 'HTTP');
      if (useProxy) {
        logger.info('SERVER', `Proxy enabled: ${proxyConfig.host}:${proxyConfig.port}`);
      }
    });
  }

  // Setup WebSocket proxy
  setupWebSocketProxy(server);
}).catch((error) => {
  logger.error('DB', 'Ошибка initialization', error);
  logger.error('SERVER', 'Ошибка сервера', error);
  console.error('Database initialization error details:', error);
  process.exit(1);
});


