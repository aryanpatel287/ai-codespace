import app from './src/app.js';
import env from './src/config/env.config.js';
import { connectToDatabase } from './src/config/db.config.js';

connectToDatabase();

app.listen(env.PORT, () => {
    console.log(`Auth Server is running on port ${env.PORT}`);
});
