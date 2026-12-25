import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import env from '../config/env.config.js';

export const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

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

export function getCookieOptions({ includeMaxAge = true } = {}) {
    const options = {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        // Use 'none' only if frontend and auth live on different registrable sites.
        sameSite: 'lax',
    };

    if (includeMaxAge) {
        options.maxAge = COOKIE_MAX_AGE_MS;
    }

    return options;
}
