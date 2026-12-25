import { body, validationResult } from 'express-validator';
import { sendResponse } from '../utils/response.utils.js';

async function validateRequest(req, res, next) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return await sendResponse({
            res,
            error: errors.array().map((err) => {
                const path = err.path;
                const message = err.msg;
                return { path, message };
            }),
            success: false,
            message: 'Invalid request body',
            statusCode: 400,
        });
    }

    next();
}

export const validateRegister = [
    body('email').notEmpty().isEmail().withMessage('Please provide a valid email'),
    body('password')
        .notEmpty()
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters long'),
    body('firstName')
        .notEmpty()
        .isLength({ min: 3 })
        .withMessage('First name must be at least 3 characters long'),
    body('lastName')
        .notEmpty()
        .isLength({ min: 3 })
        .withMessage('Last name must be at least 3 characters long'),

    validateRequest,
];

export const validateLogin = [
    body('email').notEmpty().isEmail().withMessage('Please provide a valid email'),
    body('password')
        .notEmpty()
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters long'),

    validateRequest,
];
