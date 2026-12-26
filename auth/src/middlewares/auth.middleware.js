import { getCookieOptions, isTokenBlacklisted, verifyToken } from '../utils/auth.utils.js';
import { sendResponse } from '../utils/response.utils.js';

export async function protectRoute(req, res, next) {
    const token = req.cookies?.token;

    if (!token || typeof token !== 'string') {
        return sendResponse({
            res,
            message: 'Unauthorized access',
            success: false,
            statusCode: 401,
        });
    }

    const decoded = verifyToken(token);

    if (!decoded) {
        res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));
        return sendResponse({
            res,
            message: 'Unauthorized access',
            success: false,
            statusCode: 401,
        });
    }

    const blacklisted = await isTokenBlacklisted(token);
    if (blacklisted) {
        res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));
        return sendResponse({
            res,
            message: 'Unauthorized access',
            success: false,
            statusCode: 401,
        });
    }

    req.user = { _id: decoded._id };
    next();
}
