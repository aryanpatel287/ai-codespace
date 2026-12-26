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
} from '../validators/auth.validators.js';
import { protectRoute } from '../middlewares/auth.middleware.js';

const authRouter = Router();

/**
 * @route POST /api/auth/register
 * @desc Register a new user
 * @access Public
 * @body { email: string, password: string, firstName: string, lastName: string }
 */
authRouter.post('/register', validateRegister, registerUserController);

/**
 * @route POST /api/auth/login
 * @desc Login a user
 * @access Public
 * @body { email: string, password: string }
 */
authRouter.post('/login', validateLogin, loginUserController);

/**
 * @route POST /api/auth/verify-email/token=?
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
 * @desc Clear auth cookie (idempotent so expired/invalid cookies can also be cleared)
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
authRouter.post('/forgot-password', validateForgotPassword, forgotPasswordController);

/**
 * @route POST /api/auth/reset-password
 * @desc Reset the password of a user
 * @access Public
 * @query { token: string }
 * @body { newPassword: string, confirmPassword: string }
 */
authRouter.post('/reset-password', validateUpdatePassword, resetPasswordController);

export default authRouter;
