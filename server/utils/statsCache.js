
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const cache = new Map();

const buildKey = (userId, role) => `${role}:${userId}`;

const getCachedStats = (userId, role) => {
  const key = buildKey(userId, role);
  const entry = cache.get(key);

  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return entry.data;
};

const setCachedStats = (userId, role, stats) => {
  const key = buildKey(userId, role);
  cache.set(key, {
    data: stats,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
};

const clearStatsCache = () => {
  cache.clear();
};

module.exports = {
  getCachedStats,
  setCachedStats,
  clearStatsCache,
};
