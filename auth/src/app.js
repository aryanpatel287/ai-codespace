import express from 'express';
import morgan from 'morgan';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import cookieParser from 'cookie-parser';
import env from './config/env.config.js';
import authRouter from './routes/auth.routes.js';
import { sendResponse } from './utils/response.utils.js';
import { globalAuthLimiter } from './config/ratelimit.config.js';

const app = express();

app.set('trust proxy', 1);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined'));
app.use(cookieParser());

passport.use(
    new GoogleStrategy(
        {
            clientID: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
            callbackURL: '/api/auth/google/callback',
        },
        (accessToken, refreshToken, profile, done) => {
            return done(null, profile);
        },
    ),
);

app.get('/api/status/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', globalAuthLimiter, authRouter);

app.use((req, res) => {
    return sendResponse({
        res,
        message: 'Route not found',
        success: false,
        statusCode: 404,
    });
});

app.use((err, req, res, _next) => {
    if (res.headersSent) {
        return;
    }

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return sendResponse({
            res,
            message: 'Invalid JSON payload',
            success: false,
            statusCode: 400,
        });
    }

    if (err?.code === 11000) {
        return sendResponse({
            res,
            message: 'User already exist',
            success: false,
            statusCode: 409,
        });
    }

    if (err?.name === 'ValidationError' || err?.name === 'CastError') {
        return sendResponse({
            res,
            message: err.message,
            success: false,
            statusCode: 400,
        });
    }

    console.error('Unhandled auth service error:', err);

    return sendResponse({
        res,
        message: 'Internal server error',
        success: false,
        statusCode: 500,
        error: env.NODE_ENV === 'production' ? null : err.message,
    });
});

export default app;
