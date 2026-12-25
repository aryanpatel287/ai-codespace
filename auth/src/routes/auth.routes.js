import { Router } from 'express';
import {
    getMeController,
    loginUserController,
    registerUserController,
    logoutController,
    updatePassword,
} from '../controllers/auth.controllers.js';
import { validateRegister, validateLogin } from '../validators/auth.validators.js';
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
 * @route GET /api/auth/me
 * @desc Get the currently logged-in user's information
 * @access Private
 */
authRouter.get('/me', protectRoute, getMeController);

/**
 * @route POST /api/auth/logout
 * @desc Logout the currently logged-in user
 * @access Private
 */
authRouter.post('/logout', protectRoute, logoutController);

/**
 * @route PUT /api/auth/update-password
 * @desc Update the password of the currently logged-in user
 * @access Private
 * @body { email: string, newPassword: string, confirmPassword: string }
 */
authRouter.put('/update-password', protectRoute, updatePassword);

export default authRouter;
