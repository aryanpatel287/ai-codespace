import redis from '../config/cache.config.js';

export async function setRedisJSON(key, value, ttlSeconds) {
    return redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
}

/**
 * Fetch a JSON value from Redis.
 * Set `del: true` to atomically fetch and delete via GETDEL.
 */
export async function getRedisJSON(key, { del = false } = {}) {
    const raw = del ? await redis.getdel(key) : await redis.get(key);
    if (!raw) return null;

    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

/**
 * Acquire a cooldown lock key for `ttlSeconds`.
 * Returns true if set (caller may proceed), false if already cooling down.
 */
export async function setCooldown(key, ttlSeconds) {
    const result = await redis.set(key, '1', 'EX', ttlSeconds, 'NX');
    return result === 'OK';
}

export async function deleteRedisKey(key) {
    return redis.del(key);
}
