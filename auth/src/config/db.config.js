import mongoose from 'mongoose';
import env from './env.config.js';

export const connectToDatabase = async () => {
    try {
        await mongoose.connect(env.AUTH_MONGO_URI);
        console.log('Connected to MongoDB');
    } catch (error) {
        console.error('Error connecting to MongoDB:', error);
        process.exit(1);
    }
};
