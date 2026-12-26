import userModel from '../models/user.model.js';
import { sendResponse } from '../utils/response.utils.js';
import { registrationEmailTemplate, forgotPasswordEmailTemplate } from '../utils/email.utils.js';
import { getCookieOptions, signToken, verifyToken } from '../utils/auth.utils.js';
import { sendEmail } from '../mail/mail.service.js';
import env from '../config/env.config.js';
import crypto from 'node:crypto';
import redis from '../config/cache.config.js';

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

    const rawToken = crypto.randomBytes(32).toString('hex');

    const verificationLink = `${req.protocol}://${env.SERVER_URL}/api/auth/verify-email?token=${rawToken}`;

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await redis.set(
        `emailVerification:${tokenHash}`,
        JSON.stringify({ _id: user._id, email: user.email }),
        'EX',
        24 * 60 * 60, // 24 hours in seconds
    );

    await sendEmail({
        to: user.email,
        subject: 'Verify your email',
        html: registrationEmailTemplate(user.firstName, verificationLink),
    });

    return sendResponse({
        res,
        message: 'User registered successfully. Please check your email to verify your account.',
        statusCode: 201,
        success: true,
    });
}

async function verifyEmailController(req, res) {
    const { token } = req.query;

    if (!token || typeof token !== 'string') {
        return sendResponse({
            res,
            message: 'Verification token is invalid or missing',
            success: false,
            statusCode: 400,
        });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const key = `emailVerification:${tokenHash}`;
    const userDataString = await redis.getdel(key);

    if (!userDataString) {
        return sendResponse({
            res,
            message: 'Invalid or expired verification token',
            success: false,
            statusCode: 400,
        });
    }

    let userData;
    try {
        userData = JSON.parse(userDataString);
    } catch {
        return sendResponse({
            res,
            message: 'Invalid verification token payload',
            success: false,
            statusCode: 400,
        });
    }
    const user = await userModel.findOne({ _id: userData._id, email: userData.email });

    if (!user) {
        return sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 404,
        });
    }

    if (user.isEmailVerified) {
        return sendResponse({
            res,
            message: 'Email is already verified',
            success: true,
            statusCode: 200,
        });
    }

    user.isEmailVerified = true;
    await user.save({ validateModifiedOnly: true });

    return await sendTokenResponse(
        { user, message: 'Email verified successfully', isRegister: false },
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

async function forgotPasswordController(req, res) {
    const { email } = req.body ?? {};

    if (!email) {
        return sendResponse({
            res,
            message: 'Email is required',
            success: false,
            statusCode: 400,
        });
    }

    const user = await userModel.findOne({ email });

    if (!user) {
        return sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 404,
        });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');

    const resetLink = `${req.protocol}://${env.SERVER_URL}/reset-password?token=${rawToken}`;

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await redis.set(
        `passwordReset:${tokenHash}`,
        JSON.stringify({ _id: user._id, email: user.email }),
        'EX',
        60 * 60, // 1 hour in seconds
    );

    await sendEmail({
        to: user.email,
        subject: 'Password Reset Request',
        html: forgotPasswordEmailTemplate(user.firstName, resetLink),
    });

    return sendResponse({
        res,
        message: 'Password reset email sent successfully',
        success: true,
        statusCode: 200,
    });
}

async function resetPasswordController(req, res) {
    const { token } = req.query;

    if (!token || typeof token !== 'string') {
        return sendResponse({
            res,
            message: 'Token is invalid or missing',
            success: false,
            statusCode: 400,
        });
    }
    const { newPassword, confirmPassword } = req.body ?? {};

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

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const userDataString = await redis.getdel(`passwordReset:${tokenHash}`);

    const userData = JSON.parse(userDataString);

    if (!userData) {
        return sendResponse({
            res,
            message: 'Invalid or expired token',
            success: false,
            statusCode: 400,
        });
    }

    const user = await userModel
        .findOne({ _id: userData._id, email: userData.email })
        .select('+password');

    if (!user) {
        return sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 404,
        });
    }

    user.password = newPassword;
    await user.save();

    return sendResponse({
        res,
        message: 'Password reset successfully',
        success: true,
        statusCode: 200,
    });
}

async function updatePasswordController(req, res) {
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
    updatePasswordController,
    verifyEmailController,
    resetPasswordController,
    forgotPasswordController,
};
