import crypto from 'node:crypto';
import mongoose from 'mongoose';
import userModel from '../models/user.model.js';
import { sendResponse } from '../utils/response.utils.js';
import {
    registrationEmailTemplate,
    forgotPasswordEmailTemplate,
    passwordChangedEmailTemplate,
} from '../utils/email.utils.js';
import {
    blacklistToken,
    getCookieOptions,
    hashToken,
    isTokenBlacklisted,
    signToken,
    verifyToken,
} from '../utils/auth.utils.js';
import {
    deleteRedisKey,
    getRedisJSON,
    setCooldown,
    setRedisJSON,
} from '../utils/cache.utils.js';
import { sendEmail } from '../mail/mail.service.js';
import env from '../config/env.config.js';

const EMAIL_VERIFY_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const PASSWORD_RESET_TTL_SECONDS = 15 * 60; // 15 minutes
const EMAIL_COOLDOWN_SECONDS = 60; // 1 minute

const GENERIC_FORGOT_PASSWORD_MSG =
    'If an account with that email exists, a password reset link has been sent.';

async function issueSingleUseToken({ prefix, userPrefix, user, ttlSeconds }) {
    const userKey = `${userPrefix}:${user._id}`;
    const previousHash = await getRedisJSON(userKey);
    if (previousHash) {
        await deleteRedisKey(`${prefix}:${previousHash}`);
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);

    await setRedisJSON(
        `${prefix}:${tokenHash}`,
        { _id: user._id.toString(), email: user.email },
        ttlSeconds,
    );
    await setRedisJSON(userKey, tokenHash, ttlSeconds);

    return rawToken;
}

async function consumeSingleUseToken({ prefix, userPrefix, rawToken }) {
    const tokenHash = hashToken(rawToken);
    const data = await getRedisJSON(`${prefix}:${tokenHash}`, { del: true });

    if (
        !data ||
        typeof data._id !== 'string' ||
        !mongoose.Types.ObjectId.isValid(data._id) ||
        typeof data.email !== 'string'
    ) {
        return null;
    }

    await deleteRedisKey(`${userPrefix}:${data._id}`);
    return data;
}

async function invalidatePendingResetToken(userId) {
    const userKey = `passwordResetUser:${userId}`;
    const oldHash = await getRedisJSON(userKey, { del: true });
    if (oldHash) {
        await deleteRedisKey(`passwordReset:${oldHash}`);
    }
}

async function sendVerificationEmail(user) {
    const rawToken = await issueSingleUseToken({
        prefix: 'emailVerification',
        userPrefix: 'emailVerificationUser',
        user,
        ttlSeconds: EMAIL_VERIFY_TTL_SECONDS,
    });

    const verificationLink = `${env.SERVER_URL}/api/auth/verify-email?token=${rawToken}`;

    await sendEmail({
        to: user.email,
        subject: 'Verify your email',
        html: registrationEmailTemplate(user.firstName, verificationLink),
    });
}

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

    if (await isTokenBlacklisted(token)) {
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
    await sendVerificationEmail(user);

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

    const userData = await consumeSingleUseToken({
        prefix: 'emailVerification',
        userPrefix: 'emailVerificationUser',
        rawToken: token,
    });

    if (!userData) {
        return sendResponse({
            res,
            message: 'Invalid or expired verification token',
            success: false,
            statusCode: 400,
        });
    }

    const user = await userModel.findOneAndUpdate(
        { _id: userData._id, email: userData.email, isEmailVerified: false },
        { $set: { isEmailVerified: true } },
        { returnDocument: 'after' },
    );

    if (!user) {
        return sendResponse({
            res,
            message: 'Invalid, expired, or already used verification token',
            success: false,
            statusCode: 400,
        });
    }

    return sendTokenResponse(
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

    // Verify password BEFORE revealing email verification status.
    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
        return sendResponse({
            res,
            statusCode: 401,
            message: 'Invalid credentials',
            success: false,
        });
    }

    if (!user.isEmailVerified) {
        return sendResponse({
            res,
            statusCode: 403,
            message: 'Email is not verified. Please verify your email before logging in.',
            success: false,
            isEmailVerified: false,
        });
    }

    return sendTokenResponse(
        { user, message: 'User logged in successfully', isRegister: false },
        res,
    );
}

async function logoutController(req, res) {
    const token = req.cookies?.token;

    if (token && typeof token === 'string') {
        const decoded = verifyToken(token);
        if (decoded) {
            await blacklistToken(token, decoded);
        }
    }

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

    if (user) {
        const canSend = await setCooldown(
            `passwordResetCooldown:${user._id}`,
            EMAIL_COOLDOWN_SECONDS,
        );

        if (canSend) {
            const rawToken = await issueSingleUseToken({
                prefix: 'passwordReset',
                userPrefix: 'passwordResetUser',
                user,
                ttlSeconds: PASSWORD_RESET_TTL_SECONDS,
            });

            const resetLink = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;

            await sendEmail({
                to: user.email,
                subject: 'Password Reset Request',
                html: forgotPasswordEmailTemplate(user.firstName, resetLink),
            });
        }
    }

    return sendResponse({
        res,
        message: GENERIC_FORGOT_PASSWORD_MSG,
        success: true,
        statusCode: 200,
    });
}

async function resetPasswordController(req, res) {
    const { token, newPassword, confirmPassword } = req.body ?? {};

    if (!token || typeof token !== 'string') {
        return sendResponse({
            res,
            message: 'Token is invalid or missing',
            success: false,
            statusCode: 400,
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

    const userData = await consumeSingleUseToken({
        prefix: 'passwordReset',
        userPrefix: 'passwordResetUser',
        rawToken: token,
    });

    if (!userData) {
        return sendResponse({
            res,
            message: 'Invalid or expired token',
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

    user.password = newPassword;
    await user.save();

    res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));

    sendEmail({
        to: user.email,
        subject: 'Your password was reset',
        html: passwordChangedEmailTemplate(user.firstName),
    }).catch((err) => console.error('Failed to send password reset confirmation:', err));

    return sendResponse({
        res,
        message: 'Password reset successfully. Please log in with your new password.',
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
    await invalidatePendingResetToken(user._id.toString());

    res.clearCookie('token', getCookieOptions({ includeMaxAge: false }));

    sendEmail({
        to: user.email,
        subject: 'Your password was changed',
        html: passwordChangedEmailTemplate(user.firstName),
    }).catch((err) => console.error('Failed to send password change notification:', err));

    return sendResponse({
        res,
        message: 'Password updated successfully. Please log in again.',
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
