import jwt from 'jsonwebtoken';
import env from '../config/env.config.js';

export async function verifyToken(token) {
    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);
        return decoded;
    } catch (error) {
        return null;
    }
}
