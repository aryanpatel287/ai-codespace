import userModel from '../models/user.model.js';
import { sendResponse } from '../utils/response.utils.js';
import { getCookieOptions, signToken, verifyToken } from '../utils/auth.utils.js';

function sendTokenResponse({ user, message, isRegister }, res) {
    const token = signToken({ _id: user._id.toString() });

    res.cookie('token', token, getCookieOptions());

    return sendResponse({
        res,
        message,
        statusCode: isRegister ? 201 : 200,
        success: true,
    });
}

async function isLoggedIn(req, res) {
    const token = req.cookies?.token;
    if (!token || typeof token !== 'string') return false;

    const decoded = verifyToken(token);
    if (!decoded) {
        res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));
        return false;
    }

    const exists = await userModel.exists({ _id: decoded._id });
    if (!exists) {
        res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));
        return false;
    }

    sendResponse({
        res,
        message: 'User is already logged in',
        success: true,
        statusCode: 200,
    });
    return true;
}

async function getMeController(req, res) {
    const userId = req.user?._id;

    if (!userId) {
        return sendResponse({
            res,
            message: 'Unauthorized access',
            success: false,
            statusCode: 401,
        });
    }

    const user = await userModel.findById(userId);

    if (!user) {
        res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));
        return sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 404,
        });
    }

    return sendResponse({
        res,
        message: 'User found',
        success: true,
        statusCode: 200,
        user,
    });
}

async function registerUserController(req, res) {
    if (await isLoggedIn(req, res)) {
        return;
    }

    const { email, password, firstName, lastName } = req.body ?? {};

    if (!email || !password || !firstName || !lastName) {
        return sendResponse({
            res,
            message: 'email, password, first and last name is required',
            success: false,
            statusCode: 400,
        });
    }

    const isUserAlreadyExist = await userModel.findOne({ email });

    if (isUserAlreadyExist) {
        return sendResponse({
            res,
            message: 'User already exist',
            success: false,
            statusCode: 409,
        });
    }

    const user = await userModel.create({ email, password, firstName, lastName });

    return sendTokenResponse(
        {
            isRegister: true,
            message: 'User Registered Successfully',
            user,
        },
        res,
    );
}

async function loginUserController(req, res) {
    if (await isLoggedIn(req, res)) {
        return;
    }

    const { email, password } = req.body ?? {};

    if (!email || !password) {
        return sendResponse({
            res,
            statusCode: 400,
            message: 'Email and password is required',
            success: false,
        });
    }

    const user = await userModel.findOne({ email }).select('+password');

    if (!user || !user.password) {
        return sendResponse({
            res,
            statusCode: 401,
            message: 'Invalid credentials',
            success: false,
        });
    }

    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
        return sendResponse({
            res,
            statusCode: 401,
            message: 'Invalid credentials',
            success: false,
        });
    }

    return sendTokenResponse(
        { user, message: 'User logged in successfully', isRegister: false },
        res,
    );
}

function logoutController(req, res) {
    res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));

    return sendResponse({
        res,
        message: 'User logged out successfully',
        success: true,
        statusCode: 200,
    });
}

async function updatePassword(req, res) {
    const userId = req.user?._id;
    const { currentPassword, newPassword, confirmPassword } = req.body ?? {};

    if (!userId) {
        return sendResponse({
            res,
            message: 'Unauthorized access',
            success: false,
            statusCode: 401,
        });
    }

    if (!newPassword || !confirmPassword) {
        return sendResponse({
            res,
            message: 'New password and confirmation are required',
            success: false,
            statusCode: 400,
        });
    }

    if (newPassword !== confirmPassword) {
        return sendResponse({
            res,
            message: 'Passwords do not match',
            success: false,
            statusCode: 400,
        });
    }

    const user = await userModel.findById(userId).select('+password');

    if (!user) {
        res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));
        return sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 404,
        });
    }

    if (user.password) {
        if (!currentPassword) {
            return sendResponse({
                res,
                message: 'Current password is required',
                success: false,
                statusCode: 400,
            });
        }

        const isCurrentMatch = await user.comparePassword(currentPassword);
        if (!isCurrentMatch) {
            return sendResponse({
                res,
                message: 'Current password is incorrect',
                success: false,
                statusCode: 401,
            });
        }
    }

    user.password = newPassword;
    await user.save();

    return sendResponse({
        res,
        message: 'Password updated successfully',
        success: true,
        statusCode: 200,
    });
}

export {
    getMeController,
    registerUserController,
    loginUserController,
    logoutController,
    updatePassword,
};
