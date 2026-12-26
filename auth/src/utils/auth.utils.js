import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import env from '../config/env.config.js';
import redis from '../config/cache.config.js';

export const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const BLACKLIST_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export function hashToken(rawToken) {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signToken(payload, { expiresIn = '7d' } = {}) {
    return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
}

export function verifyToken(token) {
    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);

        if (
            !decoded ||
            typeof decoded !== 'object' ||
            typeof decoded._id !== 'string' ||
            !mongoose.Types.ObjectId.isValid(decoded._id)
        ) {
            return null;
        }

        return decoded;
    } catch {
        return null;
    }
}

export async function blacklistToken(token, decoded = null) {
    const tokenHash = hashToken(token);
    const nowSec = Math.floor(Date.now() / 1000);
    const remainingSec =
        typeof decoded?.exp === 'number'
            ? Math.min(BLACKLIST_TTL_SECONDS, decoded.exp - nowSec)
            : BLACKLIST_TTL_SECONDS;

    if (remainingSec <= 0) return;

    await redis.set(`blacklist:token:${tokenHash}`, '1', 'EX', remainingSec);
}

export async function isTokenBlacklisted(token) {
    const tokenHash = hashToken(token);
    const exists = await redis.exists(`blacklist:token:${tokenHash}`);
    return exists === 1;
}

export function getCookieOptions({ includeMaxAge = true } = {}) {
    const options = {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
    };

    if (includeMaxAge) {
        options.maxAge = COOKIE_MAX_AGE_MS;
    }

    return options;
}
