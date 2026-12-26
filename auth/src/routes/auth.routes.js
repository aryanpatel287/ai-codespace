import { Router } from 'express';
import {
    getMeController,
    loginUserController,
    registerUserController,
    logoutController,
    updatePasswordController,
    verifyEmailController,
    forgotPasswordController,
    resetPasswordController,
} from '../controllers/auth.controllers.js';
import {
    validateRegister,
    validateLogin,
    validateUpdatePassword,
    validateForgotPassword,
    validateResetPassword,
} from '../validators/auth.validators.js';
import {
    emailActionLimiter,
    loginLimiter,
    registerLimiter,
} from '../config/ratelimit.config.js';
import { protectRoute } from '../middlewares/auth.middleware.js';

const authRouter = Router();

/**
 * @route POST /api/auth/register
 * @desc Register a new user
 * @access Public
 * @body { email: string, password: string, firstName: string, lastName: string }
 */
authRouter.post('/register', registerLimiter, validateRegister, registerUserController);

/**
 * @route POST /api/auth/login
 * @desc Login a user
 * @access Public
 * @body { email: string, password: string }
 */
authRouter.post('/login', loginLimiter, validateLogin, loginUserController);

/**
 * @route GET /api/auth/verify-email
 * @desc Verify a user's email
 * @access Public
 * @query { token: string }
 */
authRouter.get('/verify-email', verifyEmailController);

/**
 * @route GET /api/auth/me
 * @desc Get the currently logged-in user's information
 * @access Private
 */
authRouter.get('/me', protectRoute, getMeController);

/**
 * @route POST /api/auth/logout
 * @desc Blacklist active token (if valid) and clear auth cookie (idempotent)
 * @access Public
 */
authRouter.post('/logout', logoutController);

/**
 * @route PUT /api/auth/update-password
 * @desc Update the password of the currently logged-in user
 * @access Private
 * @body { currentPassword?: string, newPassword: string, confirmPassword: string }
 */
authRouter.put('/update-password', protectRoute, validateUpdatePassword, updatePasswordController);

/**
 * @route POST /api/auth/forgot-password
 * @desc Email reset password link
 * @access Public
 * @body { email: string }
 */
authRouter.post(
    '/forgot-password',
    emailActionLimiter,
    validateForgotPassword,
    forgotPasswordController,
);

/**
 * @route POST /api/auth/reset-password
 * @desc Reset the password of a user
 * @access Public
 * @body { token: string, newPassword: string, confirmPassword: string }
 */
authRouter.post(
    '/reset-password',
    emailActionLimiter,
    validateResetPassword,
    resetPasswordController,
);

export default authRouter;
