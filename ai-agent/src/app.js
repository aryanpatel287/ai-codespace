import express from 'express';
import morgan from 'morgan';
import { geminiAgent, groqAgent, bedrockAgent } from './agents/code.agents.js';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: 'true' }));
app.use(morgan('dev'));

app.get('/api/ai/healthz', (req, res) => {
    res.status(200).json({ message: 'Ai Agent is running', status: 'ok' });
});

app.post('/api/ai/invoke', async (req, res) => {
    try {
        const { message, projectId } = req.body;

        if (!message || !projectId) {
            return res.status(400).json({ message: 'Both message and projectId are required' });
        }

        let response;
        try {
            response = await geminiAgent.invoke(
                {
                    messages: [
                        {
                            role: 'user',
                            content: message,
                        },
                    ],
                },
                {
                    context: {
                        projectId,
                    },
                },
            );
            res.status(200).json({ message: 'Success', data: response });
        } catch (error) {
            console.log('Error in gemini');
            throw error;
        }
    } catch (error) {
        console.error('Error getting response:', error);
        res.status(500).json({ message: 'Internal Server Error', error: error.message });
    }
});

export default app;
