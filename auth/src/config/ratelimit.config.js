import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import redis from './cache.config.js';

const createRedisStore = (prefix) =>
    new RedisStore({
        sendCommand: (command, ...args) => redis.call(command, ...args),
        prefix,
    });

const createLimiter = ({ prefix, windowMs, limit, message }) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        passOnStoreError: false,
        store: createRedisStore(prefix),
        handler: (req, res) => {
            return res.status(429).json({
                message,
                success: false,
                error: null,
            });
        },
    });

export const globalAuthLimiter = createLimiter({
    prefix: 'rl:global:',
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 100,
    message: 'Too many requests, please try again later.',
});

export const loginLimiter = createLimiter({
    prefix: 'rl:login:',
    windowMs: 10 * 60 * 1000, // 10 minutes
    limit: 5,
    message: 'Too many login attempts, please try again later.',
});

export const registerLimiter = createLimiter({
    prefix: 'rl:register:',
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 5,
    message: 'Too many registration attempts, please try again later.',
});

export const emailActionLimiter = createLimiter({
    prefix: 'rl:email:',
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 5,
    message: 'Too many requests, please try again later.',
});
