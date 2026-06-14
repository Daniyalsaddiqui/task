/**
 * SOLUTION (Backend Problem 2): Centralized structured logging utility.
 * - Dev: human-readable console output
 * - Production: JSON logs for log aggregation tools
 * - Strips sensitive fields (passwords, tokens) before logging
 */

const LOG_LEVELS = {
  error: 0,
  warn: 1,
  info: 2,
};

const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'authorization',
  'secret',
  'apikey',
  'api_key',
  'jwt',
  'accesstoken',
  'refreshtoken',
]);

const currentLevel = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'info');

const shouldLog = (level) => LOG_LEVELS[level] <= LOG_LEVELS[currentLevel];

const sanitizeValue = (key, value) => {
  if (SENSITIVE_KEYS.has(String(key).toLowerCase())) {
    return '[REDACTED]';
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return sanitizeObject(value);
  }

  return value;
};

const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;

  return Object.entries(obj).reduce((acc, [key, value]) => {
    acc[key] = sanitizeValue(key, value);
    return acc;
  }, Array.isArray(obj) ? [] : {});
};

const buildEntry = (level, message, meta = {}) => ({
  timestamp: new Date().toISOString(),
  level,
  message,
  ...sanitizeObject(meta),
});

const write = (level, message, meta = {}) => {
  if (!shouldLog(level)) return;

  const entry = buildEntry(level, message, meta);

  if (process.env.NODE_ENV === 'production') {
    const output = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    output(JSON.stringify(entry));
    return;
  }

  const prefix = `[${entry.timestamp}] ${level.toUpperCase()}`;
  const context = Object.keys(meta).length ? sanitizeObject(meta) : '';

  if (level === 'error') {
    console.error(prefix, message, context);
  } else if (level === 'warn') {
    console.warn(prefix, message, context);
  } else {
    console.log(prefix, message, context);
  }
};

const logError = (message, meta = {}) => write('error', message, meta);
const logWarn = (message, meta = {}) => write('warn', message, meta);
const logInfo = (message, meta = {}) => write('info', message, meta);

const logRequestError = (err, req) => {
  logError(err.message || 'Unhandled error', {
    stack: err.stack,
    userId: req.user?.id || null,
    path: req.originalUrl || req.url,
    method: req.method,
    statusCode: err.statusCode || 500,
  });
};

module.exports = {
  logError,
  logWarn,
  logInfo,
  logRequestError,
};
