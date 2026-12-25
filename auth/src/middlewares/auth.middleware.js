import { verifyToken } from '../utils/auth.utils.js';
import { sendResponse } from '../utils/response.utils.js';

export const protectRoute = async (req, res, next) => {
    const token = req.cookies?.token;

    if (!token) {
        return await sendResponse({
            res,
            message: 'Unauthorized access',
            success: false,
            statusCode: 401,
        });
    }

    const decoded = await verifyToken(token);

    if (!decoded) {
        return await sendResponse({
            res,
            message: 'Unauthorized access',
            success: false,
            statusCode: 401,
        });
    }

    req.user = decoded;
    next();
};
