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

        res.writeHead(200, {
            'content-type': 'text/event-stream',
            'cache-control': 'no-cache',
            connection: 'keep-alive',
        });

        if (!message || !projectId) {
            return res.status(400).json({ message: 'Both message and projectId are required' });
        }

        const response = await bedrockAgent.stream(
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
                streamMode: 'custom',
            },
        );

        for await (const chunk of response) {
            res.write('data: ' + JSON.stringify(chunk) + '\n\n');
        }

        res.flushHeaders();
    } catch (error) {
        console.error('Error getting response:', error);
        res.status(500).json({ message: 'Internal Server Error', error: error.message });
    } finally {
        res.end();
    }
});

export default app;
