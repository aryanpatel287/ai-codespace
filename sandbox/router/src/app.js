import express from 'express';
import morgan from 'morgan';
import { createProxyMiddleware } from 'http-proxy-middleware';

const app = express();
app.use(morgan('dev'));

app.get('/api/status/healthz', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.get('/api/status/readyz', (req, res) => {
    res.status(200).json({ status: 'ready' });
});

export const proxyMiddleware = createProxyMiddleware({
    router: (req) => {
        const host = req.headers.host || '';
        const [sandboxId, subdomainType] = host.split('.');
        if (subdomainType === 'agent') {
            return `http://sandbox-service-${sandboxId}:3000`;
        }
        return `http://sandbox-service-${sandboxId}`;
    },
    changeOrigin: true,
    ws: true,
});

app.use(proxyMiddleware);
export default app;
