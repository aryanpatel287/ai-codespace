import { body, validationResult } from 'express-validator';
import { sendResponse } from '../utils/response.utils.js';

function validateRequest(req, res, next) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return sendResponse({
            res,
            error: errors.array().map((err) => ({
                path: err.path,
                message: err.msg,
            })),
            success: false,
            message: 'Invalid request body',
            statusCode: 400,
        });
    }

    next();
}

const emailField = () =>
    body('email')
        .exists({ values: 'null' })
        .withMessage('Email is required')
        .bail()
        .isString()
        .withMessage('Email must be a string')
        .bail()
        .trim()
        .notEmpty()
        .withMessage('Email is required')
        .bail()
        .isEmail()
        .withMessage('Please provide a valid email');

const nameField = (field, label) =>
    body(field)
        .exists({ values: 'null' })
        .withMessage(`${label} is required`)
        .bail()
        .isString()
        .withMessage(`${label} must be a string`)
        .bail()
        .trim()
        .notEmpty()
        .withMessage(`${label} is required`)
        .bail()
        .isLength({ min: 3 })
        .withMessage(`${label} must be at least 3 characters long`);

const newPasswordField = (field, label = 'Password') =>
    body(field)
        .exists({ values: 'null' })
        .withMessage(`${label} is required`)
        .bail()
        .isString()
        .withMessage(`${label} must be a string`)
        .bail()
        .notEmpty()
        .withMessage(`${label} is required`)
        .bail()
        .isLength({ min: 8, max: 72 })
        .withMessage(`${label} must be between 8 and 72 characters long`);

export const validateRegister = [
    emailField(),
    newPasswordField('password'),
    nameField('firstName', 'First name'),
    nameField('lastName', 'Last name'),
    validateRequest,
];

export const validateLogin = [
    emailField(),
    body('password')
        .exists({ values: 'null' })
        .withMessage('Password is required')
        .bail()
        .isString()
        .withMessage('Password must be a string')
        .bail()
        .notEmpty()
        .withMessage('Password is required'),
    validateRequest,
];

export const validateUpdatePassword = [
    body('currentPassword').optional().isString().withMessage('Current password must be a string'),
    newPasswordField('newPassword', 'New password'),
    body('confirmPassword')
        .exists({ values: 'null' })
        .withMessage('Confirm password is required')
        .bail()
        .isString()
        .withMessage('Confirm password must be a string')
        .bail()
        .notEmpty()
        .withMessage('Confirm password is required')
        .bail()
        .custom((value, { req }) => value === req.body?.newPassword)
        .withMessage('Passwords do not match'),
    validateRequest,
];

export const validateForgotPassword = [emailField(), validateRequest];

export const validateResetPassword = [
    body('token')
        .exists({ values: 'null' })
        .withMessage('Reset token is required')
        .bail()
        .isString()
        .withMessage('Reset token must be a string')
        .bail()
        .trim()
        .notEmpty()
        .withMessage('Reset token is required'),
    newPasswordField('newPassword', 'New password'),
    body('confirmPassword')
        .exists({ values: 'null' })
        .withMessage('Confirm password is required')
        .bail()
        .isString()
        .withMessage('Confirm password must be a string')
        .bail()
        .notEmpty()
        .withMessage('Confirm password is required')
        .bail()
        .custom((value, { req }) => value === req.body?.newPassword)
        .withMessage('Passwords do not match'),
    validateRequest,
];
