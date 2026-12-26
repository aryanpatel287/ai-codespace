import { config } from 'dotenv';
config();

function validateEnv() {
    const isDev = process.env.NODE_ENV === 'development';

    const requiredEnvVars = [
        'JWT_SECRET',
        'AUTH_MONGO_URI',
        'GOOGLE_CLIENT_ID',
        'GOOGLE_CLIENT_SECRET',
        'NODE_ENV',
        'SERVER_URL',
        'CLIENT_URL',
        'REDIS_HOST',
        'REDIS_PORT',
        ...(isDev
            ? ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GOOGLE_USER']
            : ['RESEND_API_KEY', 'RESEND_USER', 'REDIS_PASSWORD']),
    ];

    const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);

    if (missingEnvVars.length > 0) {
        throw new Error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
    }

    const redisPort = Number(process.env.REDIS_PORT);
    if (!Number.isInteger(redisPort) || redisPort < 1 || redisPort > 65535) {
        throw new Error('REDIS_PORT must be a valid integer between 1 and 65535');
    }
}

validateEnv();

const env = {
    PORT: process.env.PORT || 3000,
    SERVER_URL: process.env.SERVER_URL.replace(/\/+$/, ''),
    CLIENT_URL: process.env.CLIENT_URL.replace(/\/+$/, ''),
    AUTH_MONGO_URI: process.env.AUTH_MONGO_URI,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_USER: process.env.GOOGLE_USER,
    JWT_SECRET: process.env.JWT_SECRET,
    NODE_ENV: process.env.NODE_ENV,
    GMAIL_CLIENT_ID: process.env.GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET: process.env.GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN: process.env.GMAIL_REFRESH_TOKEN,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_USER: process.env.RESEND_USER,
    REDIS_HOST: process.env.REDIS_HOST,
    REDIS_PORT: Number(process.env.REDIS_PORT),
    REDIS_PASSWORD: process.env.REDIS_PASSWORD,
};

export default env;
