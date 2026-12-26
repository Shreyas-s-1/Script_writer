import { createClient } from 'redis';

const redis = process.env.REDIS_URL
  ? createClient({ url: process.env.REDIS_URL })
  : null;

let redisReady = false;

if (redis) {
  redis.on('error', (error) => {
    redisReady = false;
    console.error('Redis unavailable:', error.message);
  });
  redis.on('ready', () => {
    redisReady = true;
  });
  redis.connect().catch(() => {});
}

export async function cacheGet(key) {
  if (!redisReady) return null;
  const value = await redis.get(key);
  return value ? JSON.parse(value) : null;
}

export async function cacheSet(key, value, ttlSeconds = 30) {
  if (!redisReady) return;
  await redis.set(key, JSON.stringify(value), { EX: ttlSeconds });
}

export async function cacheDelete(...keys) {
  if (!redisReady || keys.length === 0) return;
  await redis.del(keys);
}

export function isRedisReady() {
  return redisReady;
}
