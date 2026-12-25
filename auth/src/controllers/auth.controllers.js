import userModel from '../models/user.model.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { sendResponse } from '../utils/response.utils.js';
import env from '../config/env.config.js';

async function sendTokenResponse({ user, message, isRegister }, res) {
    const token = jwt.sign(
        {
            _id: user._id,
        },
        env.JWT_SECRET,
        { expiresIn: '7d' },
    );

    const cookieOptions = {
        httpOnly: true,
        secure: true,
        sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    };

    res.cookie('token', token, cookieOptions);

    await sendResponse({
        res,
        message,
        statusCode: isRegister ? 201 : 200,
        success: true,
    });
}

async function getMeController(req, res) {
    const userId = req.user._id;

    if (!userId) {
        return await sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 400,
            error: 'User ID is missing in the request',
        });
    }

    const user = await userModel.findById(userId);

    if (!user) {
        return await sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 404,
        });
    }

    return await sendResponse({
        res,
        message: 'User found',
        success: true,
        statusCode: 200,
        user,
    });
}

async function isLoggedIn(req, res) {
    const token = req.cookies?.token;

    try {
        if (token && jwt.verify(token, env.JWT_SECRET)) {
            return sendResponse({
                res,
                message: 'User is already logged in',
                success: true,
                statusCode: 200,
            });
        }
    } catch (error) {
        return false;
    }

    return false;
}

async function registerUserController(req, res) {
    if (await isLoggedIn(req, res)) {
        return;
    }

    const { email, password, firstName, lastName } = req.body;

    if (!email || !password || !firstName || !lastName) {
        return await sendResponse({
            message: 'email, password, first and last name is required',
            success: false,
            statusCode: 400,
            res,
        });
    }

    const isUserAlreadyExist = await userModel.findOne({ email });

    if (isUserAlreadyExist) {
        return await sendResponse({
            res,
            message: 'User already exist',
            success: false,
            statusCode: 409,
        });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await userModel.create({ email, password: passwordHash, firstName, lastName });

    return await sendTokenResponse(
        {
            isRegister: true,
            message: 'User Registered Successfully',
            user: { email: user.email, _id: user._id },
        },
        res,
    );
}

async function loginUserController(req, res) {
    if (await isLoggedIn(req, res)) {
        return;
    }

    const { email, password } = req.body;

    if (!email || !password) {
        return await sendResponse({
            res,
            statusCode: 400,
            message: 'Email and password is required',
            success: false,
        });
    }

    const user = await userModel.findOne({ email }).select('+password');

    if (!user || !user.password) {
        return await sendResponse({
            res,
            statusCode: 401,
            message: 'Invalid credentials',
            success: false,
        });
    }

    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
        return await sendResponse({
            res,
            statusCode: 401,
            message: 'Invalid credentials',
            success: false,
        });
    }

    return await sendTokenResponse(
        { user, message: 'User logged in successfully', isRegister: false },
        res,
    );
}

async function logoutController(req, res) {
    if (!req.cookies?.token) {
        return await sendResponse({
            res,
            message: 'User is not logged in',
            success: false,
            statusCode: 400,
        });
    }

    res.clearCookie('token', {
        httpOnly: true,
        secure: true,
        sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    });

    return await sendResponse({
        res,
        message: 'User logged out successfully',
        success: true,
        statusCode: 200,
    });
}

async function updatePassword(req, res) {
    const { email, newPassword, confirmPassword } = req.body;

    if (!email || !newPassword || !confirmPassword) {
        return await sendResponse({
            res,
            message: 'Email and password are required',
            success: false,
            statusCode: 400,
        });
    }

    if (newPassword !== confirmPassword) {
        return await sendResponse({
            res,
            message: 'Passwords do not match',
            success: false,
            statusCode: 400,
        });
    }

    const user = await userModel.findOne({ email }).select('+password');

    if (!user) {
        return await sendResponse({
            res,
            message: 'User not found',
            success: false,
            statusCode: 404,
        });
    }

    user.password = newPassword;
    await user.save();

    return await sendResponse({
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
