import { config } from 'dotenv';
config();

function validateEnv() {
    const requiredEnvVars = [
        'JWT_SECRET',
        'AUTH_MONGO_URI',
        'GOOGLE_CLIENT_ID',
        'GOOGLE_CLIENT_SECRET',
        'NODE_ENV',
    ];
    const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);

    if (missingEnvVars.length > 0) {
        throw new Error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
    }
}

validateEnv();

const env = {
    PORT: process.env.PORT || 3000,
    AUTH_MONGO_URI: process.env.AUTH_MONGO_URI,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    JWT_SECRET: process.env.JWT_SECRET,
    NODE_ENV: process.env.NODE_ENV || 'development',
};

export default env;
